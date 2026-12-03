import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdoptionModal } from '../components/AdoptionModal';
import { TimeEcologyModal } from '../components/TimeEcologyModal';
import { computeSolarDayNight } from '../utils/solarDayNight3D';
import { hasHan, hasSimplifiedChinese } from './i18nHub';

function visibleText(markup: string): string {
  return markup.replace(/<[^>]+>/g, ' ');
}
function attrs(markup: string): string {
  return [...markup.matchAll(/\b(?:title|aria-label|placeholder|alt)="([^"]*)"/g)].map((m) => m[1]).join(' | ');
}

describe('first-screen surfaces render without leaking Chinese in EN/JA', () => {
  it('Adoption modal (Oak’s Lab starter picker)', () => {
    for (const lang of ['en', 'ja'] as const) {
      const markup = renderToStaticMarkup(
        <AdoptionModal lang={lang} onChangeLang={() => {}} isFirstPet onAdopt={() => {}} />,
      );
      const text = visibleText(markup);
      if (lang === 'en') {
        // alt text of the sprite <img>s is owned by PixelSprite.tsx; check visible text + non-alt attributes.
        expect(hasHan(text), text).toBe(false);
        expect(hasHan(attrs(markup.replace(/\balt="[^"]*"/g, ''))), attrs(markup)).toBe(false);
      } else {
        expect(hasSimplifiedChinese(text), text).toBe(false);
      }
    }
  });

  it('Time ecology modal', () => {
    const solar = computeSolarDayNight(31.2, 121.5, Date.parse('2026-06-01T04:00:00Z'));
    for (const lang of ['en', 'ja'] as const) {
      const markup = renderToStaticMarkup(
        <TimeEcologyModal
          lang={lang}
          solar={solar}
          locationName="上海市"
          timeOverride="auto"
          onChangeTimeOverride={() => {}}
          onClose={() => {}}
        />,
      );
      const text = visibleText(markup) + ' ' + attrs(markup);
      if (lang === 'en') expect(hasHan(text), text).toBe(false);
      else expect(hasSimplifiedChinese(text), text).toBe(false);
    }
  });
});
