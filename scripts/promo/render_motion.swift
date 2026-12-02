import Cocoa
import Foundation

// ============================================================================
// High-speed 16-core Kinetic Motion Graphics & Transition Renderer (30/60fps)
// Pipes exact top-to-bottom straight RGBA frames directly to stdout for FFmpeg.
// ============================================================================

struct SceneFx: Decodable {
    let kind: String        // "speedlines" | "flash" | "crt" | "pulse_frame"
    let at: Double?
    let duration: Double?
    let color: [Double]?
    let intensity: Double?
}

struct PromoScene: Decodable {
    let id: String
    let clip: String
    let start: Double
    let duration: Double
    let speed: Double?
    let zoomStart: Double?
    let zoomEnd: Double?
    let shakeAt: Double?
    let shakeDur: Double?
    let shakeAmp: Double?
    let tag: String
    let title: String
    let highlight: String?
    let subtitle: String?
    let accent: [Double]
    let position: String?      // "bottom" | "combat_safe" | "top_mid" | "impact_center"
    let style: String?         // "card" | "impact" | "minimal"
    let transitionIn: String?  // "pokeball_iris" | "white_flash" | "whip_left" | "whip_up" | "zoom_burst" | "none"
    let fx: [SceneFx]?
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
    let bpm: Double?
    let lang: String?
    let watermark: String?
    let scenes: [PromoScene]
    let outro: PromoOutro
}

guard CommandLine.arguments.count >= 2 else {
    fputs("Usage: render_motion <config.json> [preview_frame_dir]\n", stderr)
    exit(1)
}

let configPath = CommandLine.arguments[1]
let configData = try Data(contentsOf: URL(fileURLWithPath: configPath))
let config = try JSONDecoder().decode(PromoConfig.self, from: configData)

let W = config.width
let H = config.height
let WF = CGFloat(W)
let HF = CGFloat(H)
let FPS = config.fps
let BPM = config.bpm ?? 140.0
let BEAT_SEC = 60.0 / BPM
let isZh = (config.lang ?? "en") == "zh"

// Precompute exact scene timeline
struct SceneTiming {
    let index: Int
    let scene: PromoScene
    let startTime: Double
    let endTime: Double
}

var timings: [SceneTiming] = []
var accT = 0.0
for (idx, sc) in config.scenes.enumerated() {
    timings.append(SceneTiming(index: idx, scene: sc, startTime: accT, endTime: accT + sc.duration))
    accT += sc.duration
}
let outroStart = accT
let totalDuration = outroStart + config.outro.duration
let totalFrames = Int(round(totalDuration * Double(FPS)))

// ---- Easing helpers ----
@inline(__always)
func clamp01(_ x: Double) -> Double { max(0.0, min(1.0, x)) }

@inline(__always)
func easeOutCubic(_ x: Double) -> Double {
    let u = clamp01(x)
    return 1.0 - pow(1.0 - u, 3.0)
}

@inline(__always)
func easeInOutCubic(_ x: Double) -> Double {
    let u = clamp01(x)
    return u < 0.5 ? 4.0 * u * u * u : 1.0 - pow(-2.0 * u + 2.0, 3.0) / 2.0
}

@inline(__always)
func easeOutBack(_ x: Double, overshoot: Double = 1.9) -> Double {
    let u = clamp01(x)
    let c3 = overshoot + 1.0
    return 1.0 + c3 * pow(u - 1.0, 3.0) + overshoot * pow(u - 1.0, 2.0)
}

func makeRGB(_ rgb: [Double]?, alpha: CGFloat = 1.0) -> NSColor {
    let arr = rgb ?? [1.0, 0.85, 0.28]
    let r = arr.count > 0 ? CGFloat(arr[0]) : 1.0
    let g = arr.count > 1 ? CGFloat(arr[1]) : 0.85
    let b = arr.count > 2 ? CGFloat(arr[2]) : 0.28
    return NSColor(calibratedRed: r, green: g, blue: b, alpha: alpha)
}

// ---- Reusable Drawing Primitives ----

func drawPixelPokeball(ctx: CGContext, cx: CGFloat, cy: CGFloat, radius: CGFloat, angle: CGFloat = 0.0, alpha: CGFloat = 1.0, glow: CGFloat = 0.0) {
    if radius <= 1.0 || alpha <= 0.005 { return }
    ctx.saveGState()
    ctx.setAlpha(alpha)
    ctx.translateBy(x: cx, y: cy)
    if angle != 0 { ctx.rotate(by: angle) }

    if glow > 0.01 {
        let gc = [
            NSColor(calibratedRed: 1.0, green: 0.88, blue: 0.36, alpha: 0.50 * glow).cgColor,
            NSColor(calibratedRed: 1.0, green: 0.42, blue: 0.30, alpha: 0.16 * glow).cgColor,
            NSColor(calibratedRed: 1.0, green: 0.42, blue: 0.30, alpha: 0.0).cgColor,
        ] as CFArray
        let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: gc, locations: [0.0, 0.5, 1.0])!
        ctx.drawRadialGradient(grad, startCenter: .zero, startRadius: radius * 0.3, endCenter: .zero, endRadius: radius * 2.1, options: [])
    }

    let px = max(4.0, round(radius / 11.5))
    func fillCircle(_ r: CGFloat, _ color: NSColor) {
        ctx.setFillColor(color.cgColor)
        ctx.fillEllipse(in: CGRect(x: -r, y: -r, width: r * 2, height: r * 2))
    }

    // Hard drop shadow
    ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.06, alpha: 0.72).cgColor)
    ctx.fillEllipse(in: CGRect(x: -radius + px, y: -radius - px, width: radius * 2, height: radius * 2))

    // Outer dark ring
    fillCircle(radius, NSColor(calibratedRed: 0.06, green: 0.07, blue: 0.12, alpha: 1.0))

    // Inner hemispheres
    ctx.saveGState()
    let ir = max(1.0, radius - px)
    ctx.addEllipse(in: CGRect(x: -ir, y: -ir, width: ir * 2, height: ir * 2))
    ctx.clip()

    // Red top hemisphere
    ctx.setFillColor(NSColor(calibratedRed: 0.96, green: 0.23, blue: 0.24, alpha: 1.0).cgColor)
    ctx.fill(CGRect(x: -radius, y: 0, width: radius * 2, height: radius))
    // Specular shine
    ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.58, blue: 0.54, alpha: 0.65).cgColor)
    ctx.fillEllipse(in: CGRect(x: -radius * 0.56, y: radius * 0.22, width: radius * 0.50, height: radius * 0.30))

    // Cream-white bottom hemisphere
    ctx.setFillColor(NSColor(calibratedRed: 0.98, green: 0.98, blue: 1.0, alpha: 1.0).cgColor)
    ctx.fill(CGRect(x: -radius, y: -radius, width: radius * 2, height: radius))

    // Center black belt
    let beltH = px * 2.2
    ctx.setFillColor(NSColor(calibratedRed: 0.06, green: 0.07, blue: 0.12, alpha: 1.0).cgColor)
    ctx.fill(CGRect(x: -radius, y: -beltH / 2, width: radius * 2, height: beltH))
    ctx.restoreGState()

    // Center button
    fillCircle(radius * 0.31, NSColor(calibratedRed: 0.06, green: 0.07, blue: 0.12, alpha: 1.0))
    fillCircle(radius * 0.20, NSColor(calibratedRed: 0.99, green: 0.99, blue: 1.0, alpha: 1.0))
    fillCircle(radius * 0.11, NSColor(calibratedRed: 1.0, green: 0.86, blue: 0.28, alpha: 1.0))
    ctx.restoreGState()
}

func drawHighlightedText(
    _ text: String,
    highlight: String?,
    font: NSFont,
    baseColor: NSColor,
    highlightColor: NSColor,
    x: CGFloat,
    y: CGFloat,
    shadowOffset: CGFloat = 4.0,
    centered: Bool = false
) {
    let fullAttr = NSMutableAttributedString(
        string: text,
        attributes: [.font: font, .foregroundColor: baseColor]
    )
    if let hl = highlight, !hl.isEmpty {
        let nsStr = text as NSString
        let range = nsStr.range(of: hl, options: .caseInsensitive)
        if range.location != NSNotFound {
            fullAttr.addAttribute(.foregroundColor, value: highlightColor, range: range)
        }
    }
    let sz = fullAttr.size()
    let drawX = centered ? round(x - sz.width / 2.0) : round(x)
    let drawY = round(y)

    if shadowOffset > 0 {
        let shadowAttr = NSAttributedString(
            string: text,
            attributes: [
                .font: font,
                .foregroundColor: NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.06, alpha: 0.95),
            ]
        )
        // Thick arcade outline + hard drop shadow
        let o = max(2.0, shadowOffset * 0.55)
        shadowAttr.draw(at: CGPoint(x: drawX - o, y: drawY))
        shadowAttr.draw(at: CGPoint(x: drawX + o, y: drawY))
        shadowAttr.draw(at: CGPoint(x: drawX, y: drawY - o))
        shadowAttr.draw(at: CGPoint(x: drawX, y: drawY + o))
        shadowAttr.draw(at: CGPoint(x: drawX + shadowOffset, y: drawY - shadowOffset))
    }
    fullAttr.draw(at: CGPoint(x: drawX, y: drawY))
}

func drawSpeedLines(ctx: CGContext, t: Double, alpha: CGFloat, accent: NSColor) {
    if alpha <= 0.01 { return }
    ctx.saveGState()
    let cx = WF * 0.5
    let cy = HF * 0.5
    let maxR = hypot(WF, HF) * 0.62
    let nRays = 44
    let stepSeed = Int(floor(t * 24.0)) // crisp anime 24fps flicker
    for i in 0..<nRays {
        let hash = sin(Double(i * 127 + stepSeed * 31)) * 43758.5453
        let frac = hash - floor(hash)
        let angle = (Double(i) / Double(nRays)) * Double.pi * 2.0 + frac * 0.06
        let innerR = maxR * CGFloat(0.46 + 0.20 * frac)
        let spread = 0.012 + 0.022 * frac
        let p = CGMutablePath()
        p.move(to: CGPoint(x: cx + CGFloat(Foundation.cos(angle)) * innerR, y: cy + CGFloat(Foundation.sin(angle)) * innerR))
        p.addLine(to: CGPoint(x: cx + CGFloat(Foundation.cos(angle - spread)) * maxR, y: cy + CGFloat(Foundation.sin(angle - spread)) * maxR))
        p.addLine(to: CGPoint(x: cx + CGFloat(Foundation.cos(angle + spread)) * maxR, y: cy + CGFloat(Foundation.sin(angle + spread)) * maxR))
        p.closeSubpath()
        let isAccent = (i % 4 == 0)
        let col = isAccent
            ? accent.withAlphaComponent(alpha * 0.55)
            : NSColor(calibratedRed: 1.0, green: 1.0, blue: 1.0, alpha: alpha * 0.68)
        ctx.setFillColor(col.cgColor)
        ctx.addPath(p)
        ctx.fillPath()
    }
    ctx.restoreGState()
}

func drawCRTScanlines(ctx: CGContext, alpha: CGFloat) {
    if alpha <= 0.01 { return }
    ctx.saveGState()
    // Subtle dark retro CRT scanlines + vignette framing
    ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.03, blue: 0.06, alpha: 0.16 * alpha).cgColor)
    var y: CGFloat = 0
    while y < HF {
        ctx.fill(CGRect(x: 0, y: y, width: WF, height: 3))
        y += 8
    }
    let vigColors = [
        NSColor(calibratedRed: 0.02, green: 0.03, blue: 0.06, alpha: 0.0).cgColor,
        NSColor(calibratedRed: 0.02, green: 0.03, blue: 0.06, alpha: 0.45 * alpha).cgColor,
    ] as CFArray
    let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: vigColors, locations: [0.55, 1.0])!
    ctx.drawRadialGradient(
        grad,
        startCenter: CGPoint(x: WF * 0.5, y: HF * 0.5),
        startRadius: WF * 0.30,
        endCenter: CGPoint(x: WF * 0.5, y: HF * 0.5),
        endRadius: HF * 0.68,
        options: [.drawsAfterEndLocation]
    )
    ctx.restoreGState()
}

func drawBeatBrackets(ctx: CGContext, beatPulse: Double, accent: NSColor, alpha: CGFloat) {
    if alpha <= 0.01 { return }
    ctx.saveGState()
    let glowA = alpha * CGFloat(0.28 + 0.48 * beatPulse)
    let inset: CGFloat = 24.0 - CGFloat(beatPulse) * 6.0
    let arm: CGFloat = 46.0
    ctx.setStrokeColor(accent.withAlphaComponent(glowA).cgColor)
    ctx.setLineWidth(5.0)
    // 4 crisp corner viewfinders
    let corners: [(CGFloat, CGFloat, CGFloat, CGFloat)] = [
        (inset, inset, 1, 1),
        (WF - inset, inset, -1, 1),
        (inset, HF - inset, 1, -1),
        (WF - inset, HF - inset, -1, -1),
    ]
    for (x, y, dx, dy) in corners {
        ctx.beginPath()
        ctx.move(to: CGPoint(x: x + dx * arm, y: y))
        ctx.addLine(to: CGPoint(x: x, y: y))
        ctx.addLine(to: CGPoint(x: x, y: y + dy * arm))
        ctx.strokePath()
    }
    ctx.restoreGState()
}

// ---- Signature Cut Transitions (drawn over hard-cut seam at `cutTime`) ----

func drawTransition(ctx: CGContext, kind: String, dtFromCut: Double, accent: NSColor) {
    if kind == "pokeball_iris" {
        // [-0.20s .. +0.26s]: Iconic Poké Ball Shutter closes over old scene, flashes white at 0, explodes open!
        let halfIn = 0.20
        let halfOut = 0.26
        if dtFromCut < -halfIn || dtFromCut > halfOut { return }

        ctx.saveGState()
        if dtFromCut <= 0 {
            let p = easeInOutCubic((dtFromCut + halfIn) / halfIn) // 0 -> 1 (closed)
            let halfH = (HF * 0.52) * CGFloat(p)
            // Top crimson shutter + bottom cream shutter slamming shut
            ctx.setFillColor(NSColor(calibratedRed: 0.90, green: 0.16, blue: 0.20, alpha: 0.98).cgColor)
            ctx.fill(CGRect(x: 0, y: HF - halfH, width: WF, height: halfH + 8))
            ctx.setFillColor(NSColor(calibratedRed: 0.95, green: 0.96, blue: 0.99, alpha: 0.98).cgColor)
            ctx.fill(CGRect(x: 0, y: 0, width: WF, height: halfH + 8))
            // Thick black rim edges
            ctx.setFillColor(NSColor(calibratedRed: 0.05, green: 0.06, blue: 0.10, alpha: 1.0).cgColor)
            ctx.fill(CGRect(x: 0, y: HF - halfH - 18, width: WF, height: 22))
            ctx.fill(CGRect(x: 0, y: halfH - 4, width: WF, height: 22))
            // Center Poké Ball button locking in!
            let btnScale = CGFloat(easeOutBack(p, overshoot: 1.5))
            drawPixelPokeball(ctx: ctx, cx: WF * 0.5, cy: HF * 0.5, radius: 112.0 * btnScale, angle: CGFloat((1.0 - p) * -0.5), alpha: CGFloat(p), glow: CGFloat(p))
        } else {
            let p = easeOutCubic(dtFromCut / halfOut) // 0 -> 1 (open)
            let gap = (HF * 0.56) * CGFloat(p)
            let panelH = max(0, HF * 0.52 - gap)
            if panelH > 1 {
                ctx.setFillColor(NSColor(calibratedRed: 0.90, green: 0.16, blue: 0.20, alpha: 0.98).cgColor)
                ctx.fill(CGRect(x: 0, y: HF - panelH, width: WF, height: panelH + 8))
                ctx.setFillColor(NSColor(calibratedRed: 0.95, green: 0.96, blue: 0.99, alpha: 0.98).cgColor)
                ctx.fill(CGRect(x: 0, y: 0, width: WF, height: panelH + 8))
                ctx.setFillColor(NSColor(calibratedRed: 0.05, green: 0.06, blue: 0.10, alpha: 1.0).cgColor)
                ctx.fill(CGRect(x: 0, y: HF - panelH - 18, width: WF, height: 22))
                ctx.fill(CGRect(x: 0, y: panelH - 4, width: WF, height: 22))
            }
            // Blinding white-gold shockwave burst on exact cut!
            let flashA = CGFloat(max(0.0, 1.0 - p * 1.45))
            if flashA > 0.01 {
                ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.97, blue: 0.86, alpha: flashA * 0.92).cgColor)
                ctx.fill(CGRect(x: 0, y: 0, width: WF, height: HF))
                // Expanding golden ring
                let ringR = 120.0 + CGFloat(p) * 900.0
                ctx.setStrokeColor(NSColor(calibratedRed: 1.0, green: 0.86, blue: 0.30, alpha: flashA).cgColor)
                ctx.setLineWidth(24.0 * flashA)
                ctx.strokeEllipse(in: CGRect(x: WF * 0.5 - ringR, y: HF * 0.5 - ringR, width: ringR * 2, height: ringR * 2))
            }
        }
        ctx.restoreGState()
    } else if kind == "white_flash" || kind == "flash" {
        let halfIn = 0.08
        let halfOut = 0.20
        if dtFromCut < -halfIn || dtFromCut > halfOut { return }
        let a: Double = dtFromCut <= 0
            ? clamp01((dtFromCut + halfIn) / halfIn)
            : 1.0 - easeOutCubic(dtFromCut / halfOut)
        ctx.saveGState()
        ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.98, blue: 0.92, alpha: CGFloat(a * 0.88)).cgColor)
        ctx.fill(CGRect(x: 0, y: 0, width: WF, height: HF))
        if dtFromCut >= 0 {
            let p = dtFromCut / halfOut
            let ringR = 80.0 + CGFloat(easeOutCubic(p)) * 780.0
            ctx.setStrokeColor(accent.withAlphaComponent(CGFloat((1.0 - p) * 0.9)).cgColor)
            ctx.setLineWidth(CGFloat((1.0 - p) * 26.0))
            ctx.strokeEllipse(in: CGRect(x: WF * 0.5 - ringR, y: HF * 0.5 - ringR, width: ringR * 2, height: ringR * 2))
        }
        ctx.restoreGState()
    } else if kind == "whip_left" || kind == "whip_up" {
        let half = 0.14
        if abs(dtFromCut) > half { return }
        let p = (dtFromCut + half) / (half * 2.0) // 0 -> 1
        let intensity = sin(p * Double.pi)
        ctx.saveGState()
        // High-speed diagonal neon slash bars sweeping across screen
        let bars = 7
        for b in 0..<bars {
            let off = Double(b) * 0.08 - 0.24
            let u = p + off
            if kind == "whip_left" {
                let x = WF * CGFloat(1.35 - u * 1.9)
                let bw: CGFloat = (b % 2 == 0) ? 140 : 68
                let col = (b % 2 == 0)
                    ? accent.withAlphaComponent(CGFloat(intensity * 0.72))
                    : NSColor(calibratedRed: 1.0, green: 1.0, blue: 1.0, alpha: CGFloat(intensity * 0.55))
                ctx.setFillColor(col.cgColor)
                let path = CGMutablePath()
                path.move(to: CGPoint(x: x, y: 0))
                path.addLine(to: CGPoint(x: x + bw, y: 0))
                path.addLine(to: CGPoint(x: x + bw - 220, y: HF))
                path.addLine(to: CGPoint(x: x - 220, y: HF))
                path.closeSubpath()
                ctx.addPath(path)
                ctx.fillPath()
            } else {
                let y = HF * CGFloat(-0.3 + u * 1.7)
                let bh: CGFloat = (b % 2 == 0) ? 150 : 72
                let col = (b % 2 == 0)
                    ? accent.withAlphaComponent(CGFloat(intensity * 0.68))
                    : NSColor(calibratedRed: 1.0, green: 1.0, blue: 1.0, alpha: CGFloat(intensity * 0.50))
                ctx.setFillColor(col.cgColor)
                ctx.fill(CGRect(x: 0, y: y, width: WF, height: bh))
            }
        }
        ctx.restoreGState()
    } else if kind == "zoom_burst" {
        let halfIn = 0.06
        let halfOut = 0.22
        if dtFromCut < -halfIn || dtFromCut > halfOut { return }
        let p = dtFromCut <= 0 ? (dtFromCut + halfIn) / halfIn : 1.0 - easeOutCubic(dtFromCut / halfOut)
        drawSpeedLines(ctx: ctx, t: dtFromCut + 10.0, alpha: CGFloat(p * 0.92), accent: accent)
        ctx.saveGState()
        ctx.setFillColor(accent.withAlphaComponent(CGFloat(p * 0.34)).cgColor)
        ctx.fill(CGRect(x: 0, y: 0, width: WF, height: HF))
        ctx.restoreGState()
    }
}

// ---- Kinetic Scene Caption Renderer ----

func drawSceneOverlay(ctx: CGContext, sc: PromoScene, lt: Double, beatPulse: Double) {
    let dur = sc.duration
    let accent = makeRGB(sc.accent)
    let style = sc.style ?? "card"
    let pos = sc.position ?? "bottom"

    // 1. Scene-local visual FX (CRT hook, speedlines, mid-scene flash, beat brackets)
    for fx in sc.fx ?? [] {
        let fxAt = fx.at ?? 0.0
        let fxDur = fx.duration ?? dur
        let fxl = lt - fxAt
        if fxl < 0 || fxl > fxDur { continue }
        let fxCol = fx.color != nil ? makeRGB(fx.color) : accent
        let inten = fx.intensity ?? 1.0
        switch fx.kind {
        case "crt":
            let a = clamp01(1.0 - max(0.0, (fxl - (fxDur - 0.15)) / 0.15))
            drawCRTScanlines(ctx: ctx, alpha: CGFloat(a * inten))
        case "speedlines":
            let fadeIn = clamp01(fxl / 0.08)
            let fadeOut = clamp01((fxDur - fxl) / max(0.12, fxDur * 0.55))
            drawSpeedLines(ctx: ctx, t: lt, alpha: CGFloat(fadeIn * fadeOut * inten), accent: fxCol)
        case "flash":
            let p = fxl / max(0.01, fxDur)
            let a = (1.0 - easeOutCubic(p)) * inten
            ctx.saveGState()
            ctx.setFillColor(fxCol.withAlphaComponent(CGFloat(a * 0.82)).cgColor)
            ctx.fill(CGRect(x: 0, y: 0, width: WF, height: HF))
            ctx.restoreGState()
        case "pulse_frame":
            drawBeatBrackets(ctx: ctx, beatPulse: beatPulse, accent: fxCol, alpha: CGFloat(inten))
        default:
            break
        }
    }

    // 2. Entry / Exit spring motion timing
    let inDur = style == "impact" ? 0.22 : 0.30
    let outDur = 0.14
    let inP = clamp01(lt / inDur)
    let outP = lt > (dur - outDur) ? clamp01((lt - (dur - outDur)) / outDur) : 0.0
    let masterAlpha = CGFloat(easeOutCubic(clamp01(lt / 0.10)) * (1.0 - easeOutCubic(outP)))
    if masterAlpha <= 0.01 { return }

    let springScale = CGFloat(0.84 + 0.16 * easeOutBack(inP, overshoot: style == "impact" ? 2.4 : 1.7))
    let slideY = CGFloat((1.0 - easeOutCubic(inP)) * -44.0 - easeOutCubic(outP) * 32.0)

    if style == "impact" {
        // HIGH-ENERGY VIRAL RAPID-CUT BANNER (no heavy box — bold kinetic slam typography!)
        let bandY: CGFloat = (pos == "impact_center") ? HF * 0.44 : (pos == "combat_safe" ? 410.0 : 210.0)
        ctx.saveGState()
        ctx.setAlpha(masterAlpha)

        // Dynamic dark angled ribbon backdrop
        let ribbonH: CGFloat = 152.0
        let swipeW = WF * CGFloat(easeOutCubic(clamp01(lt / 0.16)))
        let ribbonX = (WF - swipeW) * 0.5
        ctx.setFillColor(NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.09, alpha: 0.80).cgColor)
        let ribbon = CGMutablePath()
        ribbon.move(to: CGPoint(x: ribbonX + 36, y: bandY + slideY))
        ribbon.addLine(to: CGPoint(x: ribbonX + swipeW, y: bandY + slideY))
        ribbon.addLine(to: CGPoint(x: ribbonX + swipeW - 36, y: bandY + ribbonH + slideY))
        ribbon.addLine(to: CGPoint(x: ribbonX, y: bandY + ribbonH + slideY))
        ribbon.closeSubpath()
        ctx.addPath(ribbon)
        ctx.fillPath()

        // Glowing top & bottom accent neon rails
        ctx.setFillColor(accent.cgColor)
        ctx.fill(CGRect(x: ribbonX, y: bandY + ribbonH - 6 + slideY, width: swipeW, height: 6))
        ctx.fill(CGRect(x: ribbonX, y: bandY + slideY, width: swipeW, height: 6))

        // Scale around center of banner
        ctx.translateBy(x: WF * 0.5, y: bandY + ribbonH * 0.5 + slideY)
        ctx.scaleBy(x: springScale, y: springScale)
        ctx.translateBy(x: -WF * 0.5, y: -(bandY + ribbonH * 0.5 + slideY))

        // Tag badge above headline
        let tagFont = NSFont(name: "Menlo-Bold", size: 22) ?? NSFont.boldSystemFont(ofSize: 22)
        let tagAttr: [NSAttributedString.Key: Any] = [.font: tagFont, .foregroundColor: NSColor(calibratedRed: 0.04, green: 0.05, blue: 0.10, alpha: 1.0)]
        let tagSz = (sc.tag as NSString).size(withAttributes: tagAttr)
        let pillR = CGRect(x: WF * 0.5 - (tagSz.width + 32) * 0.5, y: bandY + ribbonH - 22 + slideY, width: tagSz.width + 32, height: 34)
        ctx.setFillColor(accent.cgColor)
        ctx.fill(pillR)
        (sc.tag as NSString).draw(at: CGPoint(x: pillR.minX + 16, y: pillR.minY + 3), withAttributes: tagAttr)

        // Giant condensed impact headline
        var titleSz: CGFloat = 62
        var titleFont = isZh
            ? NSFont.systemFont(ofSize: titleSz, weight: .black)
            : (NSFont(name: "HelveticaNeue-CondensedBlack", size: titleSz) ?? NSFont.systemFont(ofSize: titleSz, weight: .black))
        while (sc.title as NSString).size(withAttributes: [.font: titleFont]).width > (WF - 110) && titleSz > 36 {
            titleSz -= 2
            titleFont = isZh
                ? NSFont.systemFont(ofSize: titleSz, weight: .black)
                : (NSFont(name: "HelveticaNeue-CondensedBlack", size: titleSz) ?? NSFont.systemFont(ofSize: titleSz, weight: .black))
        }
        drawHighlightedText(
            sc.title,
            highlight: sc.highlight,
            font: titleFont,
            baseColor: .white,
            highlightColor: accent,
            x: WF * 0.5,
            y: bandY + 46 + slideY,
            shadowOffset: 5.0,
            centered: true
        )

        if let sub = sc.subtitle, !sub.isEmpty {
            let subFont = NSFont(name: "HelveticaNeue-Bold", size: 24) ?? NSFont.boldSystemFont(ofSize: 24)
            drawHighlightedText(
                sub,
                highlight: nil,
                font: subFont,
                baseColor: NSColor(calibratedRed: 0.88, green: 0.94, blue: 1.0, alpha: 0.96),
                highlightColor: accent,
                x: WF * 0.5,
                y: bandY + 14 + slideY,
                shadowOffset: 2.0,
                centered: true
            )
        }
        ctx.restoreGState()
        return
    }

    // Standard upgraded Neo-Brutalist Kinetic Pixel Card (spring slam-in + glowing accent sweep!)
    let boxW: CGFloat = WF - 84
    let boxH: CGFloat = 178
    let boxX: CGFloat = 42
    let baseBoxY: CGFloat
    switch pos {
    case "combat_safe":
        baseBoxY = 386
    case "top_mid":
        baseBoxY = HF - 440
    default:
        baseBoxY = 148
    }
    let boxY = baseBoxY + slideY

    ctx.saveGState()
    ctx.setAlpha(masterAlpha)

    // Soft local scrim halo
    let scrimH: CGFloat = boxH + 130
    let scrimY: CGFloat = max(0, boxY - 56)
    let gradColors = [
        NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.09, alpha: 0.0).cgColor,
        NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.09, alpha: 0.46).cgColor,
        NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.09, alpha: 0.0).cgColor,
    ] as CFArray
    let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: gradColors, locations: [0.0, 0.5, 1.0])!
    ctx.drawLinearGradient(grad, start: CGPoint(x: 0, y: scrimY), end: CGPoint(x: 0, y: scrimY + scrimH), options: [])

    // Spring pop around card center
    let cardCX = boxX + boxW * 0.5
    let cardCY = boxY + boxH * 0.5
    ctx.translateBy(x: cardCX, y: cardCY)
    ctx.scaleBy(x: springScale, y: springScale)
    ctx.translateBy(x: -cardCX, y: -cardCY)

    // Hard pixel shadow
    ctx.setFillColor(NSColor(calibratedRed: 0.01, green: 0.02, blue: 0.05, alpha: 0.94).cgColor)
    ctx.fill(CGRect(x: boxX + 10, y: boxY - 10, width: boxW, height: boxH))

    // Card dark navy glass fill
    ctx.setFillColor(NSColor(calibratedRed: 0.07, green: 0.09, blue: 0.17, alpha: 0.94).cgColor)
    ctx.fill(CGRect(x: boxX, y: boxY, width: boxW, height: boxH))

    // Animated diagonal sheen sweeping across card on entrance (0.14s..0.56s)
    let sheenP = (lt - 0.14) / 0.42
    if sheenP > 0 && sheenP < 1 {
        ctx.saveGState()
        ctx.clip(to: CGRect(x: boxX, y: boxY, width: boxW, height: boxH))
        let sx = boxX - 180 + CGFloat(sheenP) * (boxW + 360)
        let sp = CGMutablePath()
        sp.move(to: CGPoint(x: sx, y: boxY))
        sp.addLine(to: CGPoint(x: sx + 95, y: boxY))
        sp.addLine(to: CGPoint(x: sx + 165, y: boxY + boxH))
        sp.addLine(to: CGPoint(x: sx + 70, y: boxY + boxH))
        sp.closeSubpath()
        ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 1.0, blue: 1.0, alpha: 0.13).cgColor)
        ctx.addPath(sp)
        ctx.fillPath()
        ctx.restoreGState()
    }

    // Left vertical accent stripe + crisp glowing pixel border (pulses softly on beat)
    ctx.setFillColor(accent.cgColor)
    ctx.fill(CGRect(x: boxX, y: boxY, width: 14, height: boxH))
    ctx.setStrokeColor(accent.withAlphaComponent(CGFloat(0.86 + 0.14 * beatPulse)).cgColor)
    ctx.setLineWidth(5)
    ctx.stroke(CGRect(x: boxX + 2.5, y: boxY + 2.5, width: boxW - 5, height: boxH - 5))

    // Tag pill (pops in at 0.03s)
    let pillP = easeOutBack(clamp01((lt - 0.02) / 0.22), overshoot: 1.6)
    let tagFont = isZh
        ? (NSFont(name: "Hiragino Sans GB W6", size: 22) ?? NSFont.boldSystemFont(ofSize: 22))
        : (NSFont(name: "Menlo-Bold", size: 22) ?? NSFont.boldSystemFont(ofSize: 22))
    let tagAttr: [NSAttributedString.Key: Any] = [
        .font: tagFont,
        .foregroundColor: NSColor(calibratedRed: 0.04, green: 0.05, blue: 0.10, alpha: 1.0),
    ]
    let tagSize = (sc.tag as NSString).size(withAttributes: tagAttr)
    let pillW = (tagSize.width + 26) * CGFloat(max(0.01, pillP))
    let pillRect = CGRect(x: boxX + 34, y: boxY + boxH - 46, width: pillW, height: 32)
    ctx.setFillColor(accent.cgColor)
    ctx.fill(pillRect)
    if pillP > 0.4 {
        (sc.tag as NSString).draw(at: CGPoint(x: pillRect.minX + 13, y: pillRect.minY + (isZh ? 3 : 2)), withAttributes: tagAttr)
    }

    // Kinetic Headline (staggered 0.05s, supports accent highlight word!)
    let headP = easeOutCubic(clamp01((lt - 0.05) / 0.20))
    let headShiftX = CGFloat((1.0 - headP) * -28.0)
    var titleSize: CGFloat = isZh ? 46 : 50
    var titleFont = isZh
        ? NSFont.systemFont(ofSize: titleSize, weight: .heavy)
        : (NSFont(name: "HelveticaNeue-CondensedBlack", size: titleSize) ?? NSFont.systemFont(ofSize: titleSize, weight: .heavy))
    while (sc.title as NSString).size(withAttributes: [.font: titleFont]).width > (boxW - 64) && titleSize > 30 {
        titleSize -= 2
        titleFont = isZh
            ? NSFont.systemFont(ofSize: titleSize, weight: .heavy)
            : (NSFont(name: "HelveticaNeue-CondensedBlack", size: titleSize) ?? NSFont.systemFont(ofSize: titleSize, weight: .heavy))
    }
    ctx.saveGState()
    ctx.setAlpha(masterAlpha * CGFloat(headP))
    drawHighlightedText(
        sc.title,
        highlight: sc.highlight,
        font: titleFont,
        baseColor: .white,
        highlightColor: accent,
        x: boxX + 34 + headShiftX,
        y: boxY + 62,
        shadowOffset: 3.5,
        centered: false
    )
    ctx.restoreGState()

    // Subtitle (staggered 0.11s)
    if let sub = sc.subtitle, !sub.isEmpty {
        let subP = easeOutCubic(clamp01((lt - 0.11) / 0.20))
        var subSize: CGFloat = 25
        var subFont = isZh
            ? NSFont.systemFont(ofSize: subSize, weight: .semibold)
            : (NSFont(name: "HelveticaNeue-Medium", size: subSize) ?? NSFont.systemFont(ofSize: subSize, weight: .medium))
        while (sub as NSString).size(withAttributes: [.font: subFont]).width > (boxW - 64) && subSize > 18 {
            subSize -= 1
            subFont = isZh
                ? NSFont.systemFont(ofSize: subSize, weight: .semibold)
                : (NSFont(name: "HelveticaNeue-Medium", size: subSize) ?? NSFont.systemFont(ofSize: subSize, weight: .medium))
        }
        ctx.saveGState()
        ctx.setAlpha(masterAlpha * CGFloat(subP))
        (sub as NSString).draw(
            at: CGPoint(x: boxX + 34 + CGFloat((1.0 - subP) * -18.0), y: boxY + 20),
            withAttributes: [.font: subFont, .foregroundColor: NSColor(calibratedRed: 0.87, green: 0.93, blue: 1.0, alpha: 0.97)]
        )
        ctx.restoreGState()
    }
    ctx.restoreGState()
}

// ---- Animated Kinetic Outro Card ----

func drawAnimatedOutro(ctx: CGContext, outro: PromoOutro, ot: Double, beatPulse: Double) {
    let dur = outro.duration
    let fadeOut = ot > (dur - 0.42) ? 1.0 - easeInOutCubic((ot - (dur - 0.42)) / 0.42) : 1.0

    // Deep retro indigo-sky vertical gradient
    let bgColors = [
        NSColor(calibratedRed: 0.04, green: 0.06, blue: 0.13, alpha: 1.0).cgColor,
        NSColor(calibratedRed: 0.09, green: 0.14, blue: 0.30, alpha: 1.0).cgColor,
        NSColor(calibratedRed: 0.05, green: 0.07, blue: 0.16, alpha: 1.0).cgColor,
    ] as CFArray
    let bgGrad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: bgColors, locations: [0.0, 0.52, 1.0])!
    ctx.drawLinearGradient(bgGrad, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: HF), options: [])

    // Rotating golden sun-rays behind the Poké Ball emblem
    let cx = WF * 0.5
    let emblemY = HF * 0.65
    ctx.saveGState()
    ctx.translateBy(x: cx, y: emblemY)
    ctx.rotate(by: CGFloat(ot * 0.42))
    let nRays = 16
    for i in 0..<nRays {
        let a0 = (Double(i) / Double(nRays)) * Double.pi * 2.0
        let a1 = a0 + (Double.pi / Double(nRays)) * 0.72
        let r: CGFloat = 1350.0
        let p = CGMutablePath()
        p.move(to: .zero)
        p.addLine(to: CGPoint(x: CGFloat(Foundation.cos(a0)) * r, y: CGFloat(Foundation.sin(a0)) * r))
        p.addLine(to: CGPoint(x: CGFloat(Foundation.cos(a1)) * r, y: CGFloat(Foundation.sin(a1)) * r))
        p.closeSubpath()
        ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.86, blue: 0.32, alpha: 0.055 + 0.025 * CGFloat(beatPulse)).cgColor)
        ctx.addPath(p)
        ctx.fillPath()
    }
    ctx.restoreGState()

    // Drifting sparkling pixel particles floating upward
    for i in 0..<38 {
        let seed = Double(i) * 1.6180339
        let px = CGFloat((sin(seed * 19.3) * 0.5 + 0.5)) * WF
        let speed = 95.0 + Double(i % 5) * 42.0
        let py = CGFloat((Double(i * 67) + ot * speed).truncatingRemainder(dividingBy: Double(HF + 60))) - 30
        let sz: CGFloat = (i % 3 == 0) ? 8.0 : 5.0
        let twinkle = 0.35 + 0.65 * (0.5 + 0.5 * sin(ot * 7.5 + Double(i)))
        let col = (i % 2 == 0)
            ? NSColor(calibratedRed: 1.0, green: 0.90, blue: 0.38, alpha: CGFloat(twinkle * 0.68))
            : NSColor(calibratedRed: 0.42, green: 0.86, blue: 1.0, alpha: CGFloat(twinkle * 0.60))
        ctx.setFillColor(col.cgColor)
        ctx.fill(CGRect(x: px, y: py, width: sz, height: sz))
    }

    // Outer frame border + glowing corner pixels
    let margin: CGFloat = 44
    ctx.setStrokeColor(NSColor(calibratedRed: 1.0, green: 0.85, blue: 0.30, alpha: CGFloat(0.32 + 0.22 * beatPulse)).cgColor)
    ctx.setLineWidth(4)
    ctx.stroke(CGRect(x: margin, y: margin, width: WF - margin * 2, height: HF - margin * 2))
    ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.85, blue: 0.30, alpha: 0.95).cgColor)
    let cs: CGFloat = 14
    ctx.fill(CGRect(x: margin - 4, y: margin - 4, width: cs, height: cs))
    ctx.fill(CGRect(x: WF - margin - cs + 4, y: margin - 4, width: cs, height: cs))
    ctx.fill(CGRect(x: margin - 4, y: HF - margin - cs + 4, width: cs, height: cs))
    ctx.fill(CGRect(x: WF - margin - cs + 4, y: HF - margin - cs + 4, width: cs, height: cs))

    // Top badge pill (slides down)
    let badgeP = easeOutBack(clamp01(ot / 0.34), overshoot: 1.5)
    let badgeFont = NSFont(name: "Menlo-Bold", size: 26) ?? NSFont.boldSystemFont(ofSize: 26)
    let badgeAttr: [NSAttributedString.Key: Any] = [
        .font: badgeFont,
        .foregroundColor: NSColor(calibratedRed: 0.05, green: 0.06, blue: 0.12, alpha: 1.0),
    ]
    let badgeSz = (outro.badge as NSString).size(withAttributes: badgeAttr)
    let badgeY = HF * 0.79 + CGFloat((1.0 - badgeP) * 50.0)
    let badgeRect = CGRect(x: cx - (badgeSz.width + 44) / 2, y: badgeY, width: badgeSz.width + 44, height: 46)
    ctx.saveGState()
    ctx.setAlpha(CGFloat(clamp01(ot / 0.18)))
    ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.05, alpha: 0.9).cgColor)
    ctx.fill(badgeRect.offsetBy(dx: 6, dy: -6))
    ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.86, blue: 0.28, alpha: 1.0).cgColor)
    ctx.fill(badgeRect)
    (outro.badge as NSString).draw(at: CGPoint(x: badgeRect.minX + 22, y: badgeRect.minY + 8), withAttributes: badgeAttr)
    ctx.restoreGState()

    // Bouncing, gently floating Pixel Poké Ball emblem
    let ballPop = easeOutBack(clamp01(ot / 0.42), overshoot: 2.0)
    let floatY = CGFloat(sin(ot * 4.2) * 10.0)
    let tilt = CGFloat(sin(ot * 3.1) * 0.11)
    let ballR = 98.0 * CGFloat(max(0.01, ballPop)) * CGFloat(1.0 + 0.04 * beatPulse)
    drawPixelPokeball(ctx: ctx, cx: cx, cy: emblemY + floatY, radius: ballR, angle: tilt, alpha: 1.0, glow: CGFloat(0.75 + 0.35 * beatPulse))

    // Main Brand Title (slams in at 0.10s)
    let titleP = easeOutBack(clamp01((ot - 0.10) / 0.34), overshoot: 1.6)
    let titleFont = NSFont(name: "HelveticaNeue-CondensedBlack", size: 98) ?? NSFont.systemFont(ofSize: 94, weight: .black)
    ctx.saveGState()
    ctx.setAlpha(CGFloat(clamp01((ot - 0.08) / 0.18)))
    let ty = HF * 0.50
    ctx.translateBy(x: cx, y: ty + 44)
    ctx.scaleBy(x: CGFloat(max(0.01, titleP)), y: CGFloat(max(0.01, titleP)))
    ctx.translateBy(x: -cx, y: -(ty + 44))
    drawHighlightedText(
        outro.headline,
        highlight: "3D",
        font: titleFont,
        baseColor: NSColor(calibratedRed: 1.0, green: 0.92, blue: 0.38, alpha: 1.0),
        highlightColor: NSColor(calibratedRed: 0.40, green: 0.92, blue: 1.0, alpha: 1.0),
        x: cx,
        y: ty,
        shadowOffset: 6.0,
        centered: true
    )
    ctx.restoreGState()

    // Subtitle
    let subP = easeOutCubic(clamp01((ot - 0.22) / 0.28))
    let subFont = NSFont(name: "HelveticaNeue-Bold", size: 34) ?? NSFont.boldSystemFont(ofSize: 34)
    ctx.saveGState()
    ctx.setAlpha(CGFloat(subP))
    drawHighlightedText(
        outro.subtitle,
        highlight: nil,
        font: subFont,
        baseColor: NSColor(calibratedRed: 0.92, green: 0.96, blue: 1.0, alpha: 0.98),
        highlightColor: .white,
        x: cx,
        y: HF * 0.44 - CGFloat((1.0 - subP) * 18.0),
        shadowOffset: 3.0,
        centered: true
    )
    ctx.restoreGState()

    // Staggered popping Feature Chips (1-2-3!)
    let chipFont = NSFont(name: "Menlo-Bold", size: 22) ?? NSFont.boldSystemFont(ofSize: 22)
    let chipAttr: [NSAttributedString.Key: Any] = [
        .font: chipFont,
        .foregroundColor: NSColor(calibratedRed: 0.74, green: 0.94, blue: 1.0, alpha: 1.0),
    ]
    let chipWidths = outro.chips.map { ($0 as NSString).size(withAttributes: chipAttr).width + 32 }
    let chipGap: CGFloat = 18
    let totalChipsW = chipWidths.reduce(0, +) + chipGap * CGFloat(max(0, outro.chips.count - 1))
    var curX = cx - totalChipsW / 2
    let chipY = HF * 0.37
    for (i, chip) in outro.chips.enumerated() {
        let cw = chipWidths[i]
        let cp = easeOutBack(clamp01((ot - (0.30 + Double(i) * 0.08)) / 0.26), overshoot: 1.8)
        let cr = CGRect(x: curX, y: chipY, width: cw, height: 42)
        if cp > 0.01 {
            ctx.saveGState()
            ctx.setAlpha(CGFloat(clamp01((ot - (0.30 + Double(i) * 0.08)) / 0.12)))
            ctx.translateBy(x: cr.midX, y: cr.midY)
            ctx.scaleBy(x: CGFloat(cp), y: CGFloat(cp))
            ctx.translateBy(x: -cr.midX, y: -cr.midY)
            ctx.setFillColor(NSColor(calibratedRed: 0.12, green: 0.17, blue: 0.32, alpha: 0.94).cgColor)
            ctx.fill(cr)
            ctx.setStrokeColor(NSColor(calibratedRed: 0.44, green: 0.80, blue: 1.0, alpha: 0.82).cgColor)
            ctx.setLineWidth(3)
            ctx.stroke(cr)
            (chip as NSString).draw(at: CGPoint(x: cr.minX + 16, y: cr.minY + 8), withAttributes: chipAttr)
            ctx.restoreGState()
        }
        curX += cw + chipGap
    }

    // Big Golden CTA Button with Animated Shimmer Sweep & Beat Pulse
    let ctaPop = easeOutBack(clamp01((ot - 0.38) / 0.34), overshoot: 1.7)
    let ctaPulse = 1.0 + 0.025 * beatPulse
    let ctaW: CGFloat = 830
    let ctaH: CGFloat = 150
    let ctaX = cx - ctaW / 2
    let ctaY = HF * 0.21
    if ctaPop > 0.01 {
        ctx.saveGState()
        ctx.setAlpha(CGFloat(clamp01((ot - 0.36) / 0.16)))
        let sc = CGFloat(ctaPop * ctaPulse)
        ctx.translateBy(x: cx, y: ctaY + ctaH * 0.5)
        ctx.scaleBy(x: sc, y: sc)
        ctx.translateBy(x: -cx, y: -(ctaY + ctaH * 0.5))

        ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.02, blue: 0.05, alpha: 0.96).cgColor)
        ctx.fill(CGRect(x: ctaX + 12, y: ctaY - 12, width: ctaW, height: ctaH))

        let btnGradColors = [
            NSColor(calibratedRed: 1.0, green: 0.74, blue: 0.14, alpha: 1.0).cgColor,
            NSColor(calibratedRed: 1.0, green: 0.90, blue: 0.36, alpha: 1.0).cgColor,
        ] as CFArray
        let btnGrad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: btnGradColors, locations: [0.0, 1.0])!
        ctx.saveGState()
        ctx.clip(to: CGRect(x: ctaX, y: ctaY, width: ctaW, height: ctaH))
        ctx.drawLinearGradient(btnGrad, start: CGPoint(x: 0, y: ctaY), end: CGPoint(x: 0, y: ctaY + ctaH), options: [])

        // Diagonal glossy white light-shine sweeping across CTA button every 1.15s!
        let shineCycle = (ot - 0.55).truncatingRemainder(dividingBy: 1.15)
        if ot > 0.55 && shineCycle >= 0 && shineCycle < 0.45 {
            let sp = shineCycle / 0.45
            let sx = ctaX - 180 + CGFloat(sp) * (ctaW + 360)
            let p = CGMutablePath()
            p.move(to: CGPoint(x: sx, y: ctaY))
            p.addLine(to: CGPoint(x: sx + 110, y: ctaY))
            p.addLine(to: CGPoint(x: sx + 190, y: ctaY + ctaH))
            p.addLine(to: CGPoint(x: sx + 80, y: ctaY + ctaH))
            p.closeSubpath()
            ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 1.0, blue: 1.0, alpha: 0.52).cgColor)
            ctx.addPath(p)
            ctx.fillPath()
        }
        ctx.restoreGState()

        ctx.setStrokeColor(NSColor(calibratedRed: 0.06, green: 0.06, blue: 0.12, alpha: 1.0).cgColor)
        ctx.setLineWidth(6)
        ctx.stroke(CGRect(x: ctaX + 3, y: ctaY + 3, width: ctaW - 6, height: ctaH - 6))

        let ctaFont = NSFont(name: "HelveticaNeue-CondensedBlack", size: 35) ?? NSFont.boldSystemFont(ofSize: 34)
        drawHighlightedText(outro.cta, highlight: nil, font: ctaFont, baseColor: NSColor(calibratedRed: 0.06, green: 0.07, blue: 0.12, alpha: 1.0), highlightColor: .black, x: cx, y: ctaY + 84, shadowOffset: 0, centered: true)

        let urlFont = NSFont(name: "Menlo-Bold", size: 34) ?? NSFont.boldSystemFont(ofSize: 32)
        drawHighlightedText(outro.url, highlight: nil, font: urlFont, baseColor: NSColor(calibratedRed: 0.08, green: 0.11, blue: 0.24, alpha: 1.0), highlightColor: .black, x: cx, y: ctaY + 28, shadowOffset: 0, centered: true)
        ctx.restoreGState()
    }

    // Footnote
    let footP = easeOutCubic(clamp01((ot - 0.55) / 0.25))
    let footFont = NSFont(name: "HelveticaNeue-Medium", size: 24) ?? NSFont.systemFont(ofSize: 22)
    ctx.saveGState()
    ctx.setAlpha(CGFloat(footP))
    drawHighlightedText(outro.footnote, highlight: nil, font: footFont, baseColor: NSColor(calibratedRed: 0.74, green: 0.82, blue: 0.96, alpha: 0.90), highlightColor: .white, x: cx, y: HF * 0.14, shadowOffset: 0, centered: true)
    ctx.restoreGState()

    // Smooth fade to deep black at the very end
    if fadeOut < 0.999 {
        ctx.setFillColor(NSColor(calibratedRed: 0.02, green: 0.03, blue: 0.07, alpha: CGFloat(1.0 - fadeOut)).cgColor)
        ctx.fill(CGRect(x: 0, y: 0, width: WF, height: HF))
    }
}

// ---- Render Single Frame into Straight RGBA Byte Buffer ----

func renderFrameBuffer(frameIdx: Int) -> Data {
    let t = Double(frameIdx) / Double(FPS)
    let beatPhase = (t / BEAT_SEC).truncatingRemainder(dividingBy: 1.0)
    let beatPulse = pow(max(0.0, 1.0 - beatPhase * 2.2), 2.0)

    guard let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: W,
        pixelsHigh: H,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: W * 4,
        bitsPerPixel: 32
    ) else {
        fatalError("Failed to allocate bitmap")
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
    ctx.clear(CGRect(x: 0, y: 0, width: WF, height: HF))

    if t >= outroStart {
        drawAnimatedOutro(ctx: ctx, outro: config.outro, ot: t - outroStart, beatPulse: beatPulse)
    } else {
        // Active scene caption & local FX
        for st in timings {
            if t >= st.startTime && t < st.endTime {
                drawSceneOverlay(ctx: ctx, sc: st.scene, lt: t - st.startTime, beatPulse: beatPulse)
                break
            }
        }

        // Sleek bottom-left subtle watermark pill
        if let wm = config.watermark, !wm.isEmpty {
            let wmFont = NSFont(name: "Menlo-Bold", size: 20) ?? NSFont.boldSystemFont(ofSize: 20)
            let wmAttr: [NSAttributedString.Key: Any] = [
                .font: wmFont,
                .foregroundColor: NSColor.white.withAlphaComponent(0.92),
            ]
            let wmSz = (wm as NSString).size(withAttributes: wmAttr)
            let wmRect = CGRect(x: 42, y: 38, width: wmSz.width + 26, height: 34)
            ctx.setFillColor(NSColor(calibratedRed: 0.05, green: 0.06, blue: 0.12, alpha: 0.78).cgColor)
            ctx.fill(wmRect)
            ctx.setStrokeColor(NSColor(calibratedRed: 1.0, green: 0.86, blue: 0.30, alpha: 0.88).cgColor)
            ctx.setLineWidth(2.5)
            ctx.stroke(wmRect)
            (wm as NSString).draw(at: CGPoint(x: wmRect.minX + 13, y: wmRect.minY + 5), withAttributes: wmAttr)
        }

        // Top neon beat-synced progress bar (very subtle, modern Reels/TikTok feel)
        let prog = CGFloat(clamp01(t / max(0.01, outroStart)))
        ctx.setFillColor(NSColor(calibratedRed: 0.05, green: 0.06, blue: 0.12, alpha: 0.45).cgColor)
        ctx.fill(CGRect(x: 0, y: HF - 8, width: WF, height: 8))
        ctx.setFillColor(NSColor(calibratedRed: 1.0, green: 0.86, blue: 0.30, alpha: CGFloat(0.85 + 0.15 * beatPulse)).cgColor)
        ctx.fill(CGRect(x: 0, y: HF - 8, width: WF * prog, height: 8))
    }

    // Draw cut transitions spanning across scene boundaries (including transition into Outro!)
    for st in timings where st.index > 0 {
        if let trans = st.scene.transitionIn, !trans.isEmpty, trans != "none" {
            let dt = t - st.startTime
            if abs(dt) <= 0.30 {
                drawTransition(ctx: ctx, kind: trans, dtFromCut: dt, accent: makeRGB(st.scene.accent))
            }
        }
    }
    // Signature Poké Ball iris shutter into the animated Outro!
    let dtOutro = t - outroStart
    if abs(dtOutro) <= 0.30 {
        drawTransition(ctx: ctx, kind: "pokeball_iris", dtFromCut: dtOutro, accent: NSColor(calibratedRed: 1.0, green: 0.86, blue: 0.30, alpha: 1.0))
    }

    nsCtx.flushGraphics()
    NSGraphicsContext.restoreGraphicsState()

    // Unpremultiply premultiplied RGBA -> clean straight RGBA so FFmpeg overlay has ZERO dark fringes
    let byteCount = W * H * 4
    var outData = Data(count: byteCount)
    guard let srcPtr = rep.bitmapData else { return outData }
    outData.withUnsafeMutableBytes { dstBuf in
        guard let dst = dstBuf.baseAddress?.assumingMemoryBound(to: UInt8.self) else { return }
        var i = 0
        while i < byteCount {
            let a = srcPtr[i + 3]
            if a == 0 {
                dst[i] = 0
                dst[i + 1] = 0
                dst[i + 2] = 0
                dst[i + 3] = 0
            } else if a == 255 {
                dst[i] = srcPtr[i]
                dst[i + 1] = srcPtr[i + 1]
                dst[i + 2] = srcPtr[i + 2]
                dst[i + 3] = 255
            } else {
                let ia = Int(a)
                dst[i] = UInt8(min(255, (Int(srcPtr[i]) * 255 + ia / 2) / ia))
                dst[i + 1] = UInt8(min(255, (Int(srcPtr[i + 1]) * 255 + ia / 2) / ia))
                dst[i + 2] = UInt8(min(255, (Int(srcPtr[i + 2]) * 255 + ia / 2) / ia))
                dst[i + 3] = a
            }
            i += 4
        }
    }
    return outData
}

// Render in parallel batches of 24 frames across all CPU cores & stream raw RGBA to stdout!
let stdoutHandle = FileHandle.standardOutput
let batchSize = 24
fputs("Rendering \(totalFrames) kinetic overlay frames (\(W)x\(H) @ \(FPS)fps, \(String(format: "%.2f", totalDuration))s)...\n", stderr)

var fStart = 0
while fStart < totalFrames {
    let count = min(batchSize, totalFrames - fStart)
    var batch = Array<Data>(repeating: Data(), count: count)
    batch.withUnsafeMutableBufferPointer { bufPtr in
        DispatchQueue.concurrentPerform(iterations: count) { offset in
            autoreleasepool {
                bufPtr[offset] = renderFrameBuffer(frameIdx: fStart + offset)
            }
        }
    }
    for d in batch {
        stdoutHandle.write(d)
    }
    fStart += count
}
fputs("Finished streaming \(totalFrames) kinetic frames!\n", stderr)
