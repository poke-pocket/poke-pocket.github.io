import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FACILITY_ACTION_LINES,
  FACILITY_CHAT_LINES,
  STREET_CITIZEN_ARCHETYPES,
  buildStreetCitizenProfile,
  pickIndoorWelcomeGreeting,
  pickNpcAskDirectionLine,
  pickNpcBattleLine,
  pickNpcChatLine,
  pickSoloMusing,
  pickStreetPairBanter,
} from './npcDialogues3D';
import { splitSpeechIntoBubblePages } from '../components/arena3d/ArenaTownSocialAndBusOverlay';

describe('rich role-based NPC dialogue engine & non-fragmented speech bubbles', () => {
  it('keeps normal single and two-sentence speech lines on 1 single page without unnecessary pagination', () => {
    const typicalLines = [
      '嘿！我刚给搭档喂了新鲜树果，要不要在宽敞的大街上来一场切磋？',
      '久等啦！你的宝可梦已经全部恢复饱满活力，伤药也为你补满咯！祝旅途顺利～',
      '入住登记完成！这是【201 号客房房卡】，请上二楼在 201 门前刷卡进屋休息！',
      '向你致敬！上海市内巡逻一切正常，迷路了随时找我问路！',
      '欢迎光临宝可梦中心！需要恢复体力请到柜台前找我哦～',
    ];
    for (const line of typicalLines) {
      expect(splitSpeechIntoBubblePages(line)).toEqual([line]);
    }

    // Truly long paragraphs (> 60 chars) split into balanced pages instead of tiny 2-char fragments
    const longParagraph =
      '这是第一句比较长的话，用来介绍整座城市的交通网络与路灯照明设计。这是第二句同样很长的话，说明我们可以坐公交去高铁站，或者在商业街和朋友一起逛街吃热拉面！';
    const pages = splitSpeechIntoBubblePages(longParagraph, 56);
    expect(pages.length).toBeGreaterThanOrEqual(2);
    for (const p of pages) {
      expect(p.length).toBeGreaterThan(8);
    }

    // Explicit newline breaks are honored cleanly
    expect(splitSpeechIntoBubblePages('第一段话！\n第二段话！')).toEqual(['第一段话！', '第二段话！']);
  });

  it('provides 16 distinct citizen archetypes with rich unique lines that fit single bubble pages', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    expect(STREET_CITIZEN_ARCHETYPES.length).toBe(16);

    const seenIds = new Set<string>();
    const seenSoloLines = new Set<string>();
    for (const arch of STREET_CITIZEN_ARCHETYPES) {
      expect(seenIds.has(arch.archetypeId)).toBe(false);
      seenIds.add(arch.archetypeId);
      expect(fs.existsSync(path.join(publicDir, arch.sprite.slice(1)))).toBe(true);
      expect(arch.greetings.length).toBeGreaterThanOrEqual(3);
      expect(arch.chatLines.length).toBeGreaterThanOrEqual(6);
      expect(arch.battleLines.length).toBeGreaterThanOrEqual(3);
      expect(arch.askIntros.length).toBeGreaterThanOrEqual(3);
      expect(arch.soloMusings.length).toBeGreaterThanOrEqual(6);

      // Every authored line must display cleanly in a single bubble page (never flipping 2-3 times!)
      for (const s of [...arch.greetings, ...arch.chatLines, ...arch.battleLines]) {
        expect(splitSpeechIntoBubblePages(s, 64).length).toBe(1);
      }
      for (const m of arch.soloMusings) {
        expect(splitSpeechIntoBubblePages(m.text, 52).length).toBe(1);
        seenSoloLines.add(m.text);
      }
    }
    // High diversity across all citizen personas
    expect(seenSoloLines.size).toBeGreaterThanOrEqual(90);
  });

  it('delivers distinct role-matched solo musings, pair banter, battle cries, direction intros, and indoor lines', () => {
    const police = buildStreetCitizenProfile('shanghai', '上海', 7, 0, 'p0');
    const scientist = buildStreetCitizenProfile('shanghai', '上海', 12, 0, 's0');
    const youngster = buildStreetCitizenProfile('shanghai', '上海', 0, 0, 'y0');

    expect(police.archetypeId).toBe('policeman');
    expect(scientist.archetypeId).toBe('scientist');
    expect(youngster.archetypeId).toBe('youngster');

    // Distinct battle cries per role
    expect(pickNpcBattleLine(police, () => 0)).not.toBe(pickNpcBattleLine(scientist, () => 0));

    // Role-matched pair banter between policeman and youngster
    const pair = pickStreetPairBanter(police, youngster, { nightGlow: 0, weatherKind: 'clear' }, () => 0.1);
    expect(pair[0].text.length).toBeGreaterThan(5);
    expect(pair[1].text.length).toBeGreaterThan(5);
    expect(splitSpeechIntoBubblePages(pair[0].text, 52).length).toBe(1);
    expect(splitSpeechIntoBubblePages(pair[1].text, 52).length).toBe(1);

    // Night & rain solo context awareness
    const rainLine = pickSoloMusing(scientist, { nightGlow: 0, weatherKind: 'rain' }, () => 0.05);
    expect(rainLine.text).toMatch(/雨/);
    const nightLine = pickSoloMusing(scientist, { nightGlow: 0.9, weatherKind: 'clear' }, () => 0.05);
    expect(nightLine.text).toMatch(/夜|晚|灯|月/);

    // Direction intro + facility chat cycling + indoor day/night welcomes
    const askLine = pickNpcAskDirectionLine(police, { label: '宝可梦中心', distM: 42 }, () => 0);
    expect(askLine).toContain('宝可梦中心');
    expect(splitSpeechIntoBubblePages(askLine, 64).length).toBe(1);

    const chat0 = pickNpcChatLine(police, undefined, 0);
    const chat1 = pickNpcChatLine(police, undefined, 1);
    const chat2 = pickNpcChatLine(police, undefined, 2);
    expect(new Set([chat0, chat1, chat2]).size).toBe(3);

    for (const kind of ['pokemon_center', 'restaurant', 'poke_mart', 'hotel', 'house'] as const) {
      const dayG = pickIndoorWelcomeGreeting(kind, 0, () => 0);
      const nightG = pickIndoorWelcomeGreeting(kind, 0.95, () => 0);
      expect(dayG.text.length).toBeGreaterThan(5);
      expect(nightG.text.length).toBeGreaterThan(5);
      expect(splitSpeechIntoBubblePages(dayG.text, 52).length).toBe(1);
      expect(splitSpeechIntoBubblePages(nightG.text, 52).length).toBe(1);
    }

    for (const pool of [
      FACILITY_ACTION_LINES.heal,
      FACILITY_ACTION_LINES.dine,
      FACILITY_ACTION_LINES.shop,
      FACILITY_ACTION_LINES.rest,
      FACILITY_ACTION_LINES.hotelCheckout,
      FACILITY_ACTION_LINES.hotelCheckin('201'),
      FACILITY_ACTION_LINES.hotelSwap('202'),
      ...Object.values(FACILITY_CHAT_LINES),
    ]) {
      expect(pool.length).toBeGreaterThanOrEqual(2);
      for (const line of pool) {
        expect(splitSpeechIntoBubblePages(line, 64).length).toBe(1);
      }
    }
  });
});
