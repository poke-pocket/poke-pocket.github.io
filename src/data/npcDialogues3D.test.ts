import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ARCHETYPE_SPECIAL_SERVICE,
  FACILITY_ACTION_LINES,
  FACILITY_CHAT_LINES,
  NPC_SPECIAL_SERVICE_META,
  SPECIAL_SERVICE_COACH_TIPS,
  SPECIAL_SERVICE_FORTUNES,
  SPECIAL_SERVICE_PHOTOS,
  SPECIAL_SERVICE_SNACKS,
  STANDING_CITIZEN_ARCHETYPES,
  STREET_CITIZEN_ARCHETYPES,
  WALKING_CITIZEN_ARCHETYPES,
  buildArchetypeProfileById,
  buildStreetCitizenProfile,
  isStandingOnlyArchetype,
  pickIndoorWelcomeGreeting,
  pickNpcAskDirectionLine,
  pickNpcBattleLine,
  pickNpcChatLine,
  pickSoloMusing,
  pickStreetPairBanter,
} from './npcDialogues3D';
import {
  buildInteractActionsForTarget,
  splitSpeechIntoBubblePages,
} from '../components/arena3d/ArenaTownSocialAndBusOverlay';

describe('rich role-based NPC dialogue engine, 292-character Kanto+Hoenn+Sinnoh roster & role services', () => {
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

  it('covers 100% of all 292 non-player GBA FireRed, Emerald & NDS Platinum pixel-art sprites on disk with crisp single-page lines', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const peopleDir = path.join(publicDir, 'sprites', 'people');
    const diskSprites = fs
      .readdirSync(peopleDir)
      .filter((f) => f.endsWith('.png') && f !== 'red_normal.png')
      .sort();

    expect(diskSprites.length).toBe(292);
    expect(STREET_CITIZEN_ARCHETYPES.length).toBe(292);

    const seenIds = new Set<string>();
    const coveredFiles = new Set<string>();
    const seenSoloLines = new Set<string>();

    for (const arch of STREET_CITIZEN_ARCHETYPES) {
      expect(seenIds.has(arch.archetypeId)).toBe(false);
      seenIds.add(arch.archetypeId);
      const absPng = path.join(publicDir, arch.sprite.slice(1));
      expect(fs.existsSync(absPng)).toBe(true);

      // Verify every PNG has valid GBA 16px-frame (48..160 x 16|32) or NDS Platinum 32px-frame (384 x 32) dimensions
      const hdr = fs.readFileSync(absPng).subarray(16, 24);
      const width = hdr.readUInt32BE(0);
      const height = hdr.readUInt32BE(4);
      const isGbaStrip = (height === 16 || height === 32) && width % 16 === 0 && width >= 48 && width <= 160;
      const isPlatinumStrip = height === 32 && width === 384;
      expect(isGbaStrip || isPlatinumStrip).toBe(true);
      // Every walking citizen archetype must have native 9/10/12-col artist-drawn walk frames (>= 144px wide);
      // 3/4-col sprites (< 144px) must be classified as standing-only so they never fake-slice limbs or skate!
      if (width < 144) {
        expect(isStandingOnlyArchetype(arch.archetypeId)).toBe(true);
      } else {
        expect(isStandingOnlyArchetype(arch.archetypeId)).toBe(false);
      }

      coveredFiles.add(path.basename(arch.sprite));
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

    // Every single non-Red PNG on disk must have a dedicated configured archetype!
    for (const file of diskSprites) {
      expect(coveredFiles.has(file)).toBe(true);
    }
    expect(WALKING_CITIZEN_ARCHETYPES.length + STANDING_CITIZEN_ARCHETYPES.length).toBe(292);
    expect(WALKING_CITIZEN_ARCHETYPES.length).toBe(256);
    expect(STANDING_CITIZEN_ARCHETYPES.length).toBe(36);
    // Verify Kanto, Hoenn & Sinnoh sprites are interleaved right from index 0 so every city shows all 3 regions!
    expect(WALKING_CITIZEN_ARCHETYPES.slice(0, 12).some((a) => a.archetypeId.startsWith('pt_'))).toBe(true);
    expect(WALKING_CITIZEN_ARCHETYPES.slice(0, 12).some((a) => a.archetypeId.startsWith('em_'))).toBe(true);
    expect(
      WALKING_CITIZEN_ARCHETYPES.slice(0, 12).some(
        (a) => !a.archetypeId.startsWith('em_') && !a.archetypeId.startsWith('pt_'),
      ),
    ).toBe(true);
    expect(STANDING_CITIZEN_ARCHETYPES.slice(0, 10).some((a) => a.archetypeId.startsWith('em_'))).toBe(true);
    expect(seenSoloLines.size).toBeGreaterThanOrEqual(1650);
  });

  it('wires all 10 role-specific special services with valid icons, action menus, and single-page responses', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const allServiceIds = Object.keys(NPC_SPECIAL_SERVICE_META) as (keyof typeof NPC_SPECIAL_SERVICE_META)[];
    expect(allServiceIds.length).toBe(10);

    const assignedServices = new Set(Object.values(ARCHETYPE_SPECIAL_SERVICE));
    for (const svcId of allServiceIds) {
      expect(assignedServices.has(svcId)).toBe(true);
      const meta = NPC_SPECIAL_SERVICE_META[svcId];
      expect(meta.actionId.startsWith('svc_')).toBe(true);
      expect(fs.existsSync(path.join(publicDir, meta.icon.slice(1)))).toBe(true);
    }

    // Verify a courier NPC exposes mystery_delivery right at the top of its action menu!
    const courierProf = buildArchetypeProfileById('shanghai', '上海', 'mg_deliveryman', 'test_c');
    expect(courierProf.specialService).toBe('mystery_delivery');
    const menu = buildInteractActionsForTarget(
      {
        id: courierProf.id,
        townName: '上海',
        kind: 'npc_chat',
        label: courierProf.name,
        hint: '',
        npcProfile: courierProf,
        x: 0,
        z: 0,
        radius: 3,
      },
      null,
    );
    expect(menu.actions[0].id).toBe('svc_mystery_delivery');
    expect(menu.actions.some((a) => a.id === 'chat')).toBe(true);
    expect(menu.actions.some((a) => a.id === 'battle')).toBe(true);

    for (const line of [
      ...SPECIAL_SERVICE_COACH_TIPS,
      ...SPECIAL_SERVICE_FORTUNES.map((f) => f.text),
      ...SPECIAL_SERVICE_SNACKS,
      ...SPECIAL_SERVICE_PHOTOS,
    ]) {
      expect(splitSpeechIntoBubblePages(line, 64).length).toBe(1);
    }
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
