/**
 * Hub / modal UI strings for EN & JA.
 *
 * Usage: `H(lang, '超级伤药')` or `H(lang, '{n} 金币', { n: 15 })`
 * - The Chinese source string is the lookup key (so zh output is always byte-identical).
 */
import type { AppLang } from './i18n';
import { trSpeciesName, trWorldOverlayText } from './i18nGame';
import { DICT as PLAYING_HUD } from './i18nHubDicts/playingHud';
import { DICT as RUN_MODALS } from './i18nHubDicts/runModals';

export interface HubEntry {
  en: string;
  ja: string;
}
export type HubDict = Record<string, HubEntry>;
export type HubParams = Record<string, string | number | undefined | null>;

export const HUB_DICT: HubDict = {
  ...RUN_MODALS,
  ...PLAYING_HUD,
};

export function fillHubParams(template: string, params?: HubParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => {
    const v = params[k];
    return v === undefined || v === null ? m : String(v);
  });
}

/** Translate a Chinese UI literal (optionally with `{param}` placeholders). */
export function H(lang: AppLang, zh: string, params?: HubParams): string {
  if (lang === 'zh') return fillHubParams(zh, params);
  const entry = HUB_DICT[zh];
  return fillHubParams(entry ? entry[lang] : zh, params);
}

/** Browser-preferred app language: zh* → zh, ja* → ja, otherwise en. */
export function detectBrowserLang(nav?: { language?: string; languages?: readonly string[] }): AppLang {
  const n = nav ?? (typeof navigator !== 'undefined' ? navigator : undefined);
  const raw = (n?.languages && n.languages.length > 0 ? n.languages[0] : n?.language) ?? '';
  const l = raw.toLowerCase();
  if (l.startsWith('zh')) return 'zh';
  if (l.startsWith('ja')) return 'ja';
  return 'en';
}

/** Chars that exist only in simplified Chinese (shared kanji such as 数/体/出 are intentionally excluded). */
const SIMPLIFIED_ONLY = /[们这为说时对开关进样从见现还过动种产车东优刚强战杰妙蛙龙宝应级线图鉴币额费买卖货门间闪电龟让设击兽标达选择决剧业习务则师带连际总负获实录处宽层练认收传发队伍护坠]/;
export function hasSimplifiedChinese(s: string): boolean {
  return SIMPLIFIED_ONLY.test(s);
}

export function hasHan(s: string): boolean {
  return /[\u3400-\u9fff]/.test(s);
}

/**
 * Guardian / boss display names like `沙丘守护者·喷火龙`: translate the species part first,
 * otherwise move-name replacement mangles it (e.g. `喷火` → `Eruption` + `龙`).
 */
export function trGuardianName(lang: AppLang, zh: string): string {
  if (lang === 'zh' || !zh) return zh;
  const idx = Math.max(zh.lastIndexOf('·'), zh.lastIndexOf('・'));
  if (idx < 0) return trSpeciesName(lang, zh) !== zh ? trSpeciesName(lang, zh) : trWorldOverlayText(lang, zh);
  const prefix = zh.slice(0, idx + 1);
  const species = zh.slice(idx + 1).trim();
  const sp = trSpeciesName(lang, species);
  return `${trWorldOverlayText(lang, prefix)}${sp !== species ? sp : trWorldOverlayText(lang, species)}`;
}

/** Floating combat callouts: handles `💥 亡语·名称!` then falls back to the generic world-text translator. */
export function trHudFloatText(lang: AppLang, text: string): string {
  if (lang === 'zh' || !text) return text;
  const m = text.match(/^(\S+)\s*亡语·(.+?)(!?)$/);
  if (m) return `${m[1]} ${H(lang, '亡语')} · ${H(lang, m[2])}${m[3]}`;
  const out = trWorldOverlayText(lang, text);
  // JA has no move-name table: fall back to the English rendering instead of leaking Chinese.
  if (lang === 'ja' && hasSimplifiedChinese(out)) return trWorldOverlayText('en', text);
  return out;
}
