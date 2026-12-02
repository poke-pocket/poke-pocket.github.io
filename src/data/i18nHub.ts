/**
 * Hub / modal UI strings for EN & JA.
 *
 * Usage: `H(lang, '超级伤药')` or `H(lang, '{n} 金币', { n: 15 })`
 * - The Chinese source string is the lookup key (so zh output is always byte-identical).
 */
import type { AppLang } from './i18n';
import { DICT as RUN_MODALS } from './i18nHubDicts/runModals';

export interface HubEntry {
  en: string;
  ja: string;
}
export type HubDict = Record<string, HubEntry>;
export type HubParams = Record<string, string | number | undefined | null>;

export const HUB_DICT: HubDict = {
  ...RUN_MODALS,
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

export function hasHan(s: string): boolean {
  return /[\u3400-\u9fff]/.test(s);
}
