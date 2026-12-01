import Cocoa
import Foundation

struct PromoScene: Decodable {
    let id: String
    let clip: String
    let start: Double
    let duration: Double
    let tag: String
    let title: String
    let subtitle: String
    let accent: [Double]
    let position: String?
}

struct PromoOutro: Decodable {
    let duration: Double
    let badge: String
    let headline: String
    let subtitle: String
    let url: String
    let cta: String
    let chips: [String]
    let footnote: String
}

struct PromoConfig: Decodable {
    let width: Int
    let height: Int
    let fps: Int
    let lang: String?
    let watermark: String?
    let bgmPath: String?
    let scenes: [PromoScene]
    let outro: PromoOutro
}

guard CommandLine.arguments.count >= 3 else {
    fputs("Usage: swift render_overlays.swift <config.json> <out_dir>\n", stderr)
    exit(1)
}

let configPath = CommandLine.arguments[1]
let outDir = CommandLine.arguments[2]
let data = try Data(contentsOf: URL(fileURLWithPath: configPath))
let config = try JSONDecoder().decode(PromoConfig.self, from: data)

let W = config.width
let H = config.height
let WF = CGFloat(W)
let HF = CGFloat(H)
let isVertical = H > W
let isZh = (config.lang ?? "en") == "zh"

try FileManager.default.createDirectory(atPath: outDir, withIntermediateDirectories: true)

func renderExactCanvas(to path: String, draw: (CGContext) -> Void) {
    guard let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: W,
        pixelsHigh: H,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    ) else {
        fatalError("Failed to allocate NSBitmapImageRep \(W)x\(H)")
    }
    rep.size = NSSize(width: WF, height: HF)

    NSGraphicsContext.saveGraphicsState()
    guard let nsCtx = NSGraphicsContext(bitmapImageRep: rep) else {
        fatalError("Failed to create NSGraphicsContext")
    }
    NSGraphicsContext.current = nsCtx
    let ctx = nsCtx.cgContext
    ctx.setAllowsAntialiasing(true)
    ctx.setShouldAntialias(true)
    ctx.setAllowsFontSmoothing(false)
    ctx.setShouldSmoothFonts(false)
    ctx.clear(CGRect(x: 0, y: 0, width: WF, height: HF))

    draw(ctx)

    nsCtx.flushGraphics()
    NSGraphicsContext.restoreGraphicsState()

    guard let png = rep.representation(using: .png, properties: [:]) else {
        fatalError("Failed to encode PNG: \(path)")
    }
    try! png.write(to: URL(fileURLWithPath: path))
}

func makeColor(_ rgb: [Double], alpha: CGFloat = 1.0) -> NSColor {
    let r = rgb.count > 0 ? CGFloat(rgb[0]) : 1.0
    let g = rgb.count > 1 ? CGFloat(rgb[1]) : 0.85
    let b = rgb.count > 2 ? CGFloat(rgb[2]) : 0.28
    return NSColor(calibratedRed: r, green: g, blue: b, alpha: alpha)
}

func drawCenteredText(_ text: String, font: NSFont, color: NSColor, centerX: CGFloat, y: CGFloat, shadowOffset: CGFloat = 0) {
    let attr: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
    let sz = (text as NSString).size(withAttributes: attr)
    let x = round(centerX - sz.width / 2.0)
    if shadowOffset > 0 {
        let shadowAttr: [NSAttributedString.Key: Any] = [
            .font: font,
            .foregroundColor: NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.06, alpha: 0.94),
        ]
        (text as NSString).draw(at: CGPoint(x: x + shadowOffset, y: y - shadowOffset), withAttributes: shadowAttr)
    }
    (text as NSString).draw(at: CGPoint(x: x, y: y), withAttributes: attr)
}

func drawPixelPokeball(ctx: CGContext, cx: CGFloat, cy: CGFloat, radius: CGFloat) {
    let px = max(4.0, round(radius / 12.0))
    func fillCircle(_ r: CGFloat, _ color: NSColor) {
        ctx.setFillColor(color.cgColor)
        ctx.fillEllipse(in: CGRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2))
    }
    // Hard shadow
    ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.05, alpha: 0.75).cgColor)
    ctx.fillEllipse(in: CGRect(x: cx - radius + px, y: cy - radius - px, width: radius * 2, height: radius * 2))

    // Outer dark outline
    fillCircle(radius, NSColor(calibratedRed: 0.07, green: 0.07, blue: 0.12, alpha: 1.0))

    // Inner clipped hemispheres
    ctx.saveGState()
    ctx.addEllipse(in: CGRect(x: cx - radius + px, y: cy - radius + px, width: (radius - px) * 2, height: (radius - px) * 2))
    ctx.clip()

    // Top red half
    ctx.setFillColor(NSColor(calibratedRed: 0.95, green: 0.25, blue: 0.25, alpha: 1.0).cgColor)
    ctx.fill(CGRect(x: cx - radius, y: cy, width: radius * 2, height: radius))
    // Subtle top highlight
    ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.48, blue: 0.44, alpha: 0.55).cgColor)
    ctx.fillEllipse(in: CGRect(x: cx - radius * 0.55, y: cy + radius * 0.22, width: radius * 0.52, height: radius * 0.34))

    // Bottom cream-white half
    ctx.setFillColor(NSColor(calibratedRed: 0.97, green: 0.97, blue: 0.99, alpha: 1.0).cgColor)
    ctx.fill(CGRect(x: cx - radius, y: cy - radius, width: radius * 2, height: radius))

    // Center dark belt
    let beltH = px * 2.2
    ctx.setFillColor(NSColor(calibratedRed: 0.07, green: 0.07, blue: 0.12, alpha: 1.0).cgColor)
    ctx.fill(CGRect(x: cx - radius, y: cy - beltH / 2, width: radius * 2, height: beltH))
    ctx.restoreGState()

    // Center button
    fillCircle(radius * 0.31, NSColor(calibratedRed: 0.07, green: 0.07, blue: 0.12, alpha: 1.0))
    fillCircle(radius * 0.20, NSColor(calibratedRed: 0.99, green: 0.99, blue: 1.0, alpha: 1.0))
    fillCircle(radius * 0.11, NSColor(calibratedRed: 1.0, green: 0.85, blue: 0.28, alpha: 1.0))
}

func renderSceneOverlay(_ scene: PromoScene) {
    let outPath = "\(outDir)/overlay_\(scene.id).png"
    let accent = makeColor(scene.accent)
    let pos = scene.position ?? "bottom"

    renderExactCanvas(to: outPath) { ctx in
        if isVertical {
            let boxW: CGFloat = WF - 88
            let boxH: CGFloat = 176
            let boxX: CGFloat = 44
            let boxY: CGFloat
            switch pos {
            case "combat_safe":
                // Clear band above MOBA wheel & TikTok/X bottom UI, below 6-Pokémon squad
                boxY = 384
            case "top_mid":
                boxY = HF - 440
            default:
                // Open bottom-center zone (Handheld lower bezel / Hub lower lawn)
                boxY = 148
            }

            // Soft local gradient halo only around the card band so gameplay stays crisp
            let scrimH: CGFloat = boxH + 140
            let scrimY: CGFloat = max(0, boxY - 60)
            let gradColors = [
                NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.09, alpha: 0.0).cgColor,
                NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.09, alpha: 0.44).cgColor,
                NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.09, alpha: 0.0).cgColor,
            ] as CFArray
            let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: gradColors, locations: [0.0, 0.5, 1.0])!
            ctx.drawLinearGradient(grad, start: CGPoint(x: 0, y: scrimY), end: CGPoint(x: 0, y: scrimY + scrimH), options: [])

            // Neo-brutalist hard pixel drop shadow
            ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.05, alpha: 0.94).cgColor)
            ctx.fill(CGRect(x: boxX + 10, y: boxY - 10, width: boxW, height: boxH))

            // Dark navy pixel card fill
            ctx.setFillColor(NSColor(calibratedRed: 0.08, green: 0.10, blue: 0.18, alpha: 0.93).cgColor)
            ctx.fill(CGRect(x: boxX, y: boxY, width: boxW, height: boxH))

            // Left vertical accent bar + crisp pixel border
            ctx.setFillColor(accent.cgColor)
            ctx.fill(CGRect(x: boxX, y: boxY, width: 14, height: boxH))
            ctx.setStrokeColor(accent.cgColor)
            ctx.setLineWidth(5)
            ctx.stroke(CGRect(x: boxX + 2.5, y: boxY + 2.5, width: boxW - 5, height: boxH - 5))

            // Tag pill
            let tagFont = isZh
                ? (NSFont(name: "Hiragino Sans GB W6", size: 22) ?? NSFont.boldSystemFont(ofSize: 22))
                : (NSFont(name: "Menlo-Bold", size: 22) ?? NSFont.boldSystemFont(ofSize: 22))
            let tagAttr: [NSAttributedString.Key: Any] = [
                .font: tagFont,
                .foregroundColor: NSColor(calibratedRed: 0.05, green: 0.06, blue: 0.10, alpha: 1.0),
            ]
            let tagSize = (scene.tag as NSString).size(withAttributes: tagAttr)
            let pillRect = CGRect(x: boxX + 34, y: boxY + boxH - 46, width: tagSize.width + 26, height: 32)
            ctx.setFillColor(accent.cgColor)
            ctx.fill(pillRect)
            (scene.tag as NSString).draw(at: CGPoint(x: pillRect.minX + 13, y: pillRect.minY + (isZh ? 3 : 2)), withAttributes: tagAttr)

            // Main headline (auto-fit font size so it never overflows card width)
            var titleSize: CGFloat = isZh ? 44 : 46
            var titleFont = isZh
                ? NSFont.systemFont(ofSize: titleSize, weight: .heavy)
                : (NSFont(name: "HelveticaNeue-CondensedBlack", size: titleSize) ?? NSFont.systemFont(ofSize: titleSize, weight: .heavy))
            while (scene.title as NSString).size(withAttributes: [.font: titleFont]).width > (boxW - 64) && titleSize > 28 {
                titleSize -= 2
                titleFont = isZh
                    ? NSFont.systemFont(ofSize: titleSize, weight: .heavy)
                    : (NSFont(name: "HelveticaNeue-CondensedBlack", size: titleSize) ?? NSFont.systemFont(ofSize: titleSize, weight: .heavy))
            }
            let titleShadowAttr: [NSAttributedString.Key: Any] = [
                .font: titleFont,
                .foregroundColor: NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.05, alpha: 0.94),
            ]
            let titleAttr: [NSAttributedString.Key: Any] = [
                .font: titleFont,
                .foregroundColor: NSColor.white,
            ]
            (scene.title as NSString).draw(at: CGPoint(x: boxX + 37, y: boxY + 62), withAttributes: titleShadowAttr)
            (scene.title as NSString).draw(at: CGPoint(x: boxX + 34, y: boxY + 65), withAttributes: titleAttr)

            // Subtitle (auto-fit)
            var subSize: CGFloat = 25
            var subFont = isZh
                ? NSFont.systemFont(ofSize: subSize, weight: .semibold)
                : (NSFont(name: "HelveticaNeue-Medium", size: subSize) ?? NSFont.systemFont(ofSize: subSize, weight: .medium))
            while (scene.subtitle as NSString).size(withAttributes: [.font: subFont]).width > (boxW - 64) && subSize > 18 {
                subSize -= 1
                subFont = isZh
                    ? NSFont.systemFont(ofSize: subSize, weight: .semibold)
                    : (NSFont(name: "HelveticaNeue-Medium", size: subSize) ?? NSFont.systemFont(ofSize: subSize, weight: .medium))
            }
            let subAttr: [NSAttributedString.Key: Any] = [
                .font: subFont,
                .foregroundColor: NSColor(calibratedRed: 0.86, green: 0.92, blue: 1.0, alpha: 0.97),
            ]
            (scene.subtitle as NSString).draw(at: CGPoint(x: boxX + 34, y: boxY + 20), withAttributes: subAttr)

            // Compact bottom-left subtle watermark pill (stays off MOBA buttons)
            if let wm = config.watermark, !wm.isEmpty {
                let wmFont = NSFont(name: "Menlo-Bold", size: 20) ?? NSFont.boldSystemFont(ofSize: 20)
                let wmAttr: [NSAttributedString.Key: Any] = [
                    .font: wmFont,
                    .foregroundColor: NSColor.white.withAlphaComponent(0.92),
                ]
                let wmSz = (wm as NSString).size(withAttributes: wmAttr)
                let wmRect = CGRect(x: 44, y: 42, width: wmSz.width + 26, height: 36)
                ctx.setFillColor(NSColor(calibratedRed: 0.05, green: 0.06, blue: 0.12, alpha: 0.78).cgColor)
                ctx.fill(wmRect)
                ctx.setStrokeColor(NSColor(calibratedRed: 1.0, green: 0.86, blue: 0.30, alpha: 0.90).cgColor)
                ctx.setLineWidth(2.5)
                ctx.stroke(wmRect)
                (wm as NSString).draw(at: CGPoint(x: wmRect.minX + 13, y: wmRect.minY + 6), withAttributes: wmAttr)
            }
        } else {
            // Landscape 16:9 layout
            let gradColors = [
                NSColor(calibratedRed: 0.04, green: 0.05, blue: 0.10, alpha: 0.84).cgColor,
                NSColor(calibratedRed: 0.04, green: 0.05, blue: 0.10, alpha: 0.32).cgColor,
                NSColor(calibratedRed: 0.04, green: 0.05, blue: 0.10, alpha: 0.0).cgColor,
            ] as CFArray
            let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: gradColors, locations: [0.0, 0.55, 1.0])!
            ctx.drawLinearGradient(grad, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: 260), options: [])

            let boxX: CGFloat = 56
            let boxY: CGFloat = 46
            let boxW: CGFloat = min(1080, WF - 112)
            let boxH: CGFloat = 152

            ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.05, alpha: 0.92).cgColor)
            ctx.fill(CGRect(x: boxX + 8, y: boxY - 8, width: boxW, height: boxH))
            ctx.setFillColor(NSColor(calibratedRed: 0.08, green: 0.10, blue: 0.18, alpha: 0.92).cgColor)
            ctx.fill(CGRect(x: boxX, y: boxY, width: boxW, height: boxH))
            ctx.setFillColor(accent.cgColor)
            ctx.fill(CGRect(x: boxX, y: boxY, width: 12, height: boxH))
            ctx.setStrokeColor(accent.cgColor)
            ctx.setLineWidth(4)
            ctx.stroke(CGRect(x: boxX + 2, y: boxY + 2, width: boxW - 4, height: boxH - 4))

            let tagFont = isZh
                ? (NSFont(name: "Hiragino Sans GB W6", size: 22) ?? NSFont.boldSystemFont(ofSize: 22))
                : (NSFont(name: "Menlo-Bold", size: 21) ?? NSFont.boldSystemFont(ofSize: 21))
            let tagAttr: [NSAttributedString.Key: Any] = [
                .font: tagFont,
                .foregroundColor: NSColor(calibratedRed: 0.05, green: 0.06, blue: 0.10, alpha: 1.0),
            ]
            let tagSize = (scene.tag as NSString).size(withAttributes: tagAttr)
            let pillRect = CGRect(x: boxX + 30, y: boxY + boxH - 42, width: tagSize.width + 24, height: 30)
            ctx.setFillColor(accent.cgColor)
            ctx.fill(pillRect)
            (scene.tag as NSString).draw(at: CGPoint(x: pillRect.minX + 12, y: pillRect.minY + (isZh ? 3 : 2)), withAttributes: tagAttr)

            let titleFont = isZh
                ? NSFont.systemFont(ofSize: 44, weight: .heavy)
                : (NSFont(name: "HelveticaNeue-CondensedBlack", size: 46) ?? NSFont.systemFont(ofSize: 44, weight: .heavy))
            (scene.title as NSString).draw(at: CGPoint(x: boxX + 33, y: boxY + 49), withAttributes: [.font: titleFont, .foregroundColor: NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.05, alpha: 0.92)])
            (scene.title as NSString).draw(at: CGPoint(x: boxX + 30, y: boxY + 52), withAttributes: [.font: titleFont, .foregroundColor: NSColor.white])

            let subFont = isZh
                ? NSFont.systemFont(ofSize: 25, weight: .semibold)
                : (NSFont(name: "HelveticaNeue-Medium", size: 25) ?? NSFont.systemFont(ofSize: 25, weight: .medium))
            (scene.subtitle as NSString).draw(at: CGPoint(x: boxX + 30, y: boxY + 14), withAttributes: [.font: subFont, .foregroundColor: NSColor(calibratedRed: 0.85, green: 0.91, blue: 1.0, alpha: 0.96)])
        }
    }
}

func renderOutroCard(_ outro: PromoOutro) {
    let outPath = "\(outDir)/outro.png"
    renderExactCanvas(to: outPath) { ctx in
        // Deep retro indigo-sky vertical gradient
        let bgColors = [
            NSColor(calibratedRed: 0.05, green: 0.07, blue: 0.14, alpha: 1.0).cgColor,
            NSColor(calibratedRed: 0.09, green: 0.14, blue: 0.28, alpha: 1.0).cgColor,
            NSColor(calibratedRed: 0.06, green: 0.08, blue: 0.17, alpha: 1.0).cgColor,
        ] as CFArray
        let bgGrad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: bgColors, locations: [0.0, 0.52, 1.0])!
        ctx.drawLinearGradient(bgGrad, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: HF), options: [])

        // Crisp subtle retro pixel dot grid
        ctx.setFillColor(NSColor(calibratedRed: 0.55, green: 0.72, blue: 1.0, alpha: 0.09).cgColor)
        let step: CGFloat = 32
        var gy: CGFloat = 16
        while gy < HF {
            var gx: CGFloat = 16
            while gx < WF {
                ctx.fill(CGRect(x: gx, y: gy, width: 4, height: 4))
                gx += step
            }
            gy += step
        }

        // Warm golden radial glow behind emblem
        let glowCenter = CGPoint(x: WF / 2, y: isVertical ? HF * 0.64 : HF * 0.62)
        let glowColors = [
            NSColor(calibratedRed: 1.0, green: 0.84, blue: 0.30, alpha: 0.24).cgColor,
            NSColor(calibratedRed: 0.36, green: 0.78, blue: 1.0, alpha: 0.08).cgColor,
            NSColor(calibratedRed: 0.05, green: 0.07, blue: 0.14, alpha: 0.0).cgColor,
        ] as CFArray
        let glow = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: glowColors, locations: [0.0, 0.45, 1.0])!
        ctx.drawRadialGradient(glow, startCenter: glowCenter, startRadius: 10, endCenter: glowCenter, endRadius: isVertical ? 520 : 460, options: [])

        // Outer retro frame border
        let margin: CGFloat = isVertical ? 44 : 52
        ctx.setStrokeColor(NSColor(calibratedRed: 1.0, green: 0.85, blue: 0.30, alpha: 0.35).cgColor)
        ctx.setLineWidth(4)
        ctx.stroke(CGRect(x: margin, y: margin, width: WF - margin * 2, height: HF - margin * 2))

        // Corner accent pixels
        ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.85, blue: 0.30, alpha: 0.95).cgColor)
        let cs: CGFloat = 14
        ctx.fill(CGRect(x: margin - 4, y: margin - 4, width: cs, height: cs))
        ctx.fill(CGRect(x: WF - margin - cs + 4, y: margin - 4, width: cs, height: cs))
        ctx.fill(CGRect(x: margin - 4, y: HF - margin - cs + 4, width: cs, height: cs))
        ctx.fill(CGRect(x: WF - margin - cs + 4, y: HF - margin - cs + 4, width: cs, height: cs))

        let cx = WF / 2.0

        // Top badge pill
        let badgeFont = NSFont(name: "Menlo-Bold", size: isVertical ? 26 : 24) ?? NSFont.boldSystemFont(ofSize: 24)
        let badgeAttr: [NSAttributedString.Key: Any] = [
            .font: badgeFont,
            .foregroundColor: NSColor(calibratedRed: 0.06, green: 0.07, blue: 0.12, alpha: 1.0),
        ]
        let badgeSz = (outro.badge as NSString).size(withAttributes: badgeAttr)
        let badgeY = isVertical ? HF * 0.78 : HF * 0.80
        let badgeRect = CGRect(x: cx - (badgeSz.width + 44) / 2, y: badgeY, width: badgeSz.width + 44, height: 46)
        ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.05, alpha: 0.9).cgColor)
        ctx.fill(badgeRect.offsetBy(dx: 6, dy: -6))
        ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.85, blue: 0.28, alpha: 1.0).cgColor)
        ctx.fill(badgeRect)
        (outro.badge as NSString).draw(at: CGPoint(x: badgeRect.minX + 22, y: badgeRect.minY + 8), withAttributes: badgeAttr)

        // Crisp Poké Ball emblem
        drawPixelPokeball(ctx: ctx, cx: cx, cy: isVertical ? HF * 0.64 : HF * 0.64, radius: isVertical ? 94 : 68)

        // Main Brand Title
        let titleFont = isZh
            ? NSFont.systemFont(ofSize: isVertical ? 82 : 76, weight: .black)
            : (NSFont(name: "HelveticaNeue-CondensedBlack", size: isVertical ? 96 : 84) ?? NSFont.systemFont(ofSize: 88, weight: .black))
        drawCenteredText(
            outro.headline,
            font: titleFont,
            color: NSColor(calibratedRed: 1.0, green: 0.91, blue: 0.36, alpha: 1.0),
            centerX: cx,
            y: isVertical ? HF * 0.50 : HF * 0.44,
            shadowOffset: 6
        )

        // Subtitle
        let subFont = isZh
            ? NSFont.systemFont(ofSize: isVertical ? 34 : 30, weight: .bold)
            : (NSFont(name: "HelveticaNeue-Bold", size: isVertical ? 34 : 30) ?? NSFont.boldSystemFont(ofSize: 32))
        drawCenteredText(
            outro.subtitle,
            font: subFont,
            color: NSColor(calibratedRed: 0.90, green: 0.95, blue: 1.0, alpha: 0.98),
            centerX: cx,
            y: isVertical ? HF * 0.44 : HF * 0.35,
            shadowOffset: 3
        )

        // Feature Chips Row
        let chipFont = NSFont(name: "Menlo-Bold", size: isVertical ? 22 : 20) ?? NSFont.boldSystemFont(ofSize: 20)
        let chipAttr: [NSAttributedString.Key: Any] = [
            .font: chipFont,
            .foregroundColor: NSColor(calibratedRed: 0.72, green: 0.92, blue: 1.0, alpha: 1.0),
        ]
        let chipWidths = outro.chips.map { ($0 as NSString).size(withAttributes: chipAttr).width + 32 }
        let chipGap: CGFloat = 18
        let totalChipsW = chipWidths.reduce(0, +) + chipGap * CGFloat(max(0, outro.chips.count - 1))
        var curX = cx - totalChipsW / 2
        let chipY = isVertical ? HF * 0.37 : HF * 0.27
        for (i, chip) in outro.chips.enumerated() {
            let cw = chipWidths[i]
            let cr = CGRect(x: curX, y: chipY, width: cw, height: 42)
            ctx.setFillColor(NSColor(calibratedRed: 0.12, green: 0.16, blue: 0.30, alpha: 0.92).cgColor)
            ctx.fill(cr)
            ctx.setStrokeColor(NSColor(calibratedRed: 0.44, green: 0.78, blue: 1.0, alpha: 0.75).cgColor)
            ctx.setLineWidth(3)
            ctx.stroke(cr)
            (chip as NSString).draw(at: CGPoint(x: cr.minX + 16, y: cr.minY + 8), withAttributes: chipAttr)
            curX += cw + chipGap
        }

        // Big Neo-Brutalist Golden CTA Button + URL Box
        let ctaW: CGFloat = isVertical ? 820 : 760
        let ctaH: CGFloat = isVertical ? 148 : 112
        let ctaX = cx - ctaW / 2
        let ctaY = isVertical ? HF * 0.21 : HF * 0.11

        ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.05, alpha: 0.96).cgColor)
        ctx.fill(CGRect(x: ctaX + 12, y: ctaY - 12, width: ctaW, height: ctaH))

        let btnGradColors = [
            NSColor(calibratedRed: 1.0, green: 0.75, blue: 0.16, alpha: 1.0).cgColor,
            NSColor(calibratedRed: 1.0, green: 0.89, blue: 0.34, alpha: 1.0).cgColor,
        ] as CFArray
        let btnGrad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: btnGradColors, locations: [0.0, 1.0])!
        ctx.saveGState()
        ctx.clip(to: CGRect(x: ctaX, y: ctaY, width: ctaW, height: ctaH))
        ctx.drawLinearGradient(btnGrad, start: CGPoint(x: 0, y: ctaY), end: CGPoint(x: 0, y: ctaY + ctaH), options: [])
        ctx.restoreGState()

        ctx.setStrokeColor(NSColor(calibratedRed: 0.07, green: 0.06, blue: 0.12, alpha: 1.0).cgColor)
        ctx.setLineWidth(6)
        ctx.stroke(CGRect(x: ctaX + 3, y: ctaY + 3, width: ctaW - 6, height: ctaH - 6))

        let ctaFont = isZh
            ? NSFont.systemFont(ofSize: isVertical ? 32 : 28, weight: .heavy)
            : (NSFont(name: "HelveticaNeue-CondensedBlack", size: isVertical ? 34 : 28) ?? NSFont.boldSystemFont(ofSize: 32))
        drawCenteredText(
            outro.cta,
            font: ctaFont,
            color: NSColor(calibratedRed: 0.07, green: 0.07, blue: 0.12, alpha: 1.0),
            centerX: cx,
            y: ctaY + (isVertical ? 84 : 62)
        )

        let urlFont = NSFont(name: "Menlo-Bold", size: isVertical ? 34 : 30) ?? NSFont.boldSystemFont(ofSize: 32)
        drawCenteredText(
            outro.url,
            font: urlFont,
            color: NSColor(calibratedRed: 0.09, green: 0.12, blue: 0.24, alpha: 1.0),
            centerX: cx,
            y: ctaY + (isVertical ? 28 : 18)
        )

        // Footnote
        let footFont = NSFont(name: "HelveticaNeue-Medium", size: isVertical ? 24 : 20) ?? NSFont.systemFont(ofSize: 22)
        drawCenteredText(
            outro.footnote,
            font: footFont,
            color: NSColor(calibratedRed: 0.72, green: 0.80, blue: 0.94, alpha: 0.88),
            centerX: cx,
            y: isVertical ? HF * 0.14 : HF * 0.045
        )
    }
}

for scene in config.scenes {
    renderSceneOverlay(scene)
}
renderOutroCard(config.outro)
print("Rendered \(config.scenes.count) scene overlays + outro into \(outDir) (\(W)x\(H))")
