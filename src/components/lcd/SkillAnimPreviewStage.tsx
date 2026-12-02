import React, { useEffect, useState } from 'react';
import { SPECIES_CATALOG } from '../../data/catalog';
import {
  SURVIVOR_SKILLS,
  type PokemonType18,
  type SurvivorSkillId,
} from '../../data/survivorsTactics';
import type { SpeciesId } from '../../types/pet';
import { type AppLang } from '../../data/i18n';
import { trMoveName, trMoveTag, trSpeciesName } from '../../data/i18nGame';
import { sound, type SfxKind } from '../../utils/sound';
import { BattleSkillVfx } from '../BattleSkillVfx';
import { PixelItemImg, PixelPetSprite } from '../PixelSprite';

function pickPreviewSfx(pt: PokemonType18, beh: string): SfxKind {
  if (beh === 'team_heal') return 'happy';
  if (beh === 'piercing_beam') return 'beam';
  if (beh === 'team_atk_buff' || beh === 'team_speed_buff' || beh === 'team_def_screen' || beh === 'taunt_guard') return 'confirm';
  switch (pt) {
    case 'electric': return 'thunder';
    case 'fire': return 'fireball';
    case 'water': return 'water';
    case 'ice': return 'ice';
    case 'grass':
    case 'flying':
    case 'steel': return 'slash';
    case 'psychic':
    case 'ghost':
    case 'dark':
    case 'poison': return 'psychic';
    case 'fairy': return 'fairy';
    case 'ground':
    case 'rock': return 'quake';
    case 'dragon':
    case 'stellar': return 'beam';
    default: return 'hit';
  }
}

interface SkillAnimPreviewStageProps {
  skillId: SurvivorSkillId;
  casterSpecies?: SpeciesId;
  lang?: AppLang;
}

const DEFAULT_CASTER_BY_TYPE: Record<PokemonType18, SpeciesId> = {
  electric: 'pikachu',
  fire: 'charmander',
  water: 'squirtle',
  grass: 'bulbasaur',
  ice: 'lapras',
  fighting: 'machop',
  poison: 'koffing',
  ground: 'diglett',
  flying: 'pidgey',
  psychic: 'mew',
  bug: 'scyther',
  rock: 'geodude',
  ghost: 'gastly',
  dragon: 'dratini',
  dark: 'meowth',
  steel: 'magnemite',
  fairy: 'jigglypuff',
  normal: 'eevee',
  stellar: 'mew',
};

const TARGET_DUMMY_BY_TYPE: Record<PokemonType18, SpeciesId> = {
  fire: 'bulbasaur',
  water: 'charmander',
  grass: 'squirtle',
  electric: 'pidgey',
  ice: 'dratini',
  fighting: 'geodude',
  poison: 'bulbasaur',
  ground: 'pikachu',
  flying: 'caterpie',
  psychic: 'machop',
  bug: 'abra',
  rock: 'charmander',
  ghost: 'abra',
  dragon: 'dratini',
  dark: 'gastly',
  steel: 'jigglypuff',
  fairy: 'dratini',
  normal: 'rattata',
  stellar: 'mewtwo',
};

const STAGE_ATMOSPHERE_BY_TYPE: Record<PokemonType18, string> = {
  fire: 'linear-gradient(180deg, #ff922b 0%, #ffd8a8 48%, #a64b2a 48%, #7a2e16 100%)',
  water: 'linear-gradient(180deg, #74c0fc 0%, #d0ebff 48%, #339af0 48%, #1971c2 100%)',
  grass: 'linear-gradient(180deg, #b6e3ff 0%, #dcf4ff 48%, #8ce99a 48%, #40c057 100%)',
  electric: 'linear-gradient(180deg, #364fc7 0%, #748ffc 48%, #5c6b73 48%, #343a40 100%)',
  ice: 'linear-gradient(180deg, #a5f3fc 0%, #ecfeff 48%, #99e9f2 48%, #66d9e8 100%)',
  fighting: 'linear-gradient(180deg, #ffa8a8 0%, #ffe3e3 48%, #d9a066 48%, #a66e38 100%)',
  poison: 'linear-gradient(180deg, #5f3dc4 0%, #b197fc 48%, #4a2559 48%, #2e1538 100%)',
  ground: 'linear-gradient(180deg, #ffd8a8 0%, #fff4e6 48%, #d99b52 48%, #a86c28 100%)',
  flying: 'linear-gradient(180deg, #4dabf7 0%, #e7f5ff 52%, #a3df7c 52%, #69db7c 100%)',
  psychic: 'linear-gradient(180deg, #7048e8 0%, #eebefa 48%, #4c2a6b 48%, #2b1742 100%)',
  bug: 'linear-gradient(180deg, #d8f5a2 0%, #f4fce3 48%, #82c91e 48%, #5c940d 100%)',
  rock: 'linear-gradient(180deg, #ced4da 0%, #f1f3f5 48%, #b08968 48%, #7f5539 100%)',
  ghost: 'linear-gradient(180deg, #1b1136 0%, #4c2882 48%, #2c1e4a 48%, #160e29 100%)',
  dragon: 'linear-gradient(180deg, #1c2d6e 0%, #5c7cfa 48%, #2b3a67 48%, #17203d 100%)',
  dark: 'linear-gradient(180deg, #161420 0%, #343a40 48%, #252232 48%, #14121c 100%)',
  steel: 'linear-gradient(180deg, #adb5bd 0%, #f8f9fa 48%, #868e96 48%, #495057 100%)',
  fairy: 'linear-gradient(180deg, #fcc2d7 0%, #fff0f6 48%, #d0bfff 48%, #9775fa 100%)',
  normal: 'linear-gradient(180deg, #b6e3ff 0%, #dcf4ff 48%, #a3df7c 48%, #77c655 100%)',
  stellar: 'linear-gradient(180deg, #182c61 0%, #3bc9db 48%, #2c3e50 48%, #16202a 100%)',
};

export const SkillAnimPreviewStage: React.FC<SkillAnimPreviewStageProps> = ({
  skillId,
  casterSpecies,
  lang = 'zh',
}) => {
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const sk = SURVIVOR_SKILLS[skillId];
  const [playSeq, setPlaySeq] = useState(1);

  // Restart choreography cleanly whenever skillId changes
  useEffect(() => {
    setPlaySeq((n) => n + 1);
  }, [skillId]);

  if (!sk) return null;

  const casterSp = casterSpecies ?? DEFAULT_CASTER_BY_TYPE[sk.pokemonType] ?? 'pikachu';
  const targetSp = TARGET_DUMMY_BY_TYPE[sk.pokemonType] ?? 'rattata';
  const beh = sk.behavior;
  const isSelfSupport =
    beh === 'team_heal' ||
    beh === 'team_atk_buff' ||
    beh === 'team_speed_buff' ||
    beh === 'team_def_screen' ||
    beh === 'taunt_guard' ||
    beh === 'ally_boost';
  const isBeam = beh === 'piercing_beam';
  const isSky = beh === 'sky_strike';
  const isLob = beh === 'splash_bomb';
  const isDash = beh === 'dash_strike';
  const isDrain = beh === 'drain_siphon';
  const isStatus = beh === 'status_control';
  const isNova = beh === 'nova_ring' || beh === 'orbit_guard' || beh === 'debuff_wave';
  const isMulti = beh === 'multi_hit_burst' || beh === 'fan_cone';
  const isOrbitBuff = beh === 'team_atk_buff' || beh === 'ally_boost';
  const isUltBeam = isBeam && sk.rawPower >= 110;
  const isIceFreeze = sk.pokemonType === 'ice' && !isSelfSupport;
  const isHeavyImpact = !isSelfSupport && !isStatus && (sk.rawPower >= 95 || isBeam || isSky);
  const casterName = SPECIES_CATALOG[casterSp]?.defaultName ?? l('伙伴', 'Partner', 'パートナー');
  const stageBg = STAGE_ATMOSPHERE_BY_TYPE[sk.pokemonType] ?? STAGE_ATMOSPHERE_BY_TYPE.normal;

  const vfxKind: 'damage' | 'buff_atk' | 'buff_def' | 'heal' =
    beh === 'team_heal'
      ? 'heal'
      : beh === 'team_def_screen' || beh === 'taunt_guard'
        ? 'buff_def'
        : isSelfSupport
          ? 'buff_atk'
          : 'damage';

  const badgeText =
    beh === 'team_heal'
      ? l('+HP 治愈', '+HP HEAL', '+HP 回復')
      : beh === 'team_def_screen'
        ? l('🛡️ 护盾减伤', '🛡️ Barrier', '🛡️ バリア軽減')
        : beh === 'taunt_guard'
          ? l('🎯 援护嘲讽', '🎯 Taunt Guard', '🎯 挑発ガード')
          : beh === 'team_speed_buff'
            ? l('💨 顺风加速', '💨 Tailwind', '💨 追い風加速')
            : beh === 'team_atk_buff' || beh === 'ally_boost'
              ? l('⚔️ 全队增幅', '⚔️ Squad Buff', '⚔️ 全体強化')
              : sk.ailment === 'sleep'
                ? l('💤 沉睡', '💤 Sleep', '💤 ねむり')
                : sk.ailment === 'paralyze'
                  ? l('⚡ 麻痹', '⚡ Paralyze', '⚡ まひ')
                  : sk.ailment === 'burn'
                    ? l('🔥 灼伤', '🔥 Burn', '🔥 やけど')
                    : sk.ailment === 'poison'
                      ? l('☠️ 剧毒', '☠️ Poison', '☠️ どく')
                      : sk.ailment === 'freeze'
                        ? l('❄️ 冰冻', '❄️ Freeze', '❄️ こおり')
                        : sk.ailment === 'weaken'
                          ? l('🔻 破防', '🔻 Def Break', '🔻 防御低下')
                          : isDrain
                            ? l('💚 吸取回血', '💚 Life Drain', '💚 HP吸収')
                            : sk.rawPower > 0
                              ? `-${Math.round(sk.rawPower * 0.85)}`
                              : 'HIT!';

  return (
    <div
      className="skill-preview-stage"
      style={{ '--sk-color': sk.color } as React.CSSProperties}
    >
      <div className="skill-preview-hud">
        <span className="skill-preview-label">
          {l('🎬 招式动画实景演示', '🎬 Move Preview', '🎬 技アニメーション')} · {trMoveTag(lang, sk.tag)}
        </span>
        <button
          type="button"
          className="skill-preview-replay"
          onClick={() => {
            sound.play(pickPreviewSfx(sk.pokemonType, sk.behavior));
            setPlaySeq((n) => n + 1);
          }}
        >
          {l('▶ 重播', '▶ Replay', '▶ 再生')}
        </button>
      </div>

      {/* Animated Mini GBA Battlefield Stage (re-mounts cleanly on playSeq!) */}
      <div
        key={`${skillId}_${playSeq}`}
        className={`skill-preview-arena${isHeavyImpact ? ' is-heavy-shake' : ''}`}
        style={{ background: stageBg }}
      >
        {/* Soft Pixel Ground Pads */}
        <div className="skill-prev-pad is-left" />
        <div className="skill-prev-pad is-right" />

        {/* Dash Speed Afterimages */}
        {isDash && (
          <>
            <div className="skill-prev-afterimage is-a1">
              <PixelPetSprite species={casterSp} stage="baby" size={44} pose="idle0" useStatic />
            </div>
            <div className="skill-prev-afterimage is-a2">
              <PixelPetSprite species={casterSp} stage="baby" size={44} pose="idle0" useStatic />
            </div>
          </>
        )}

        {/* Caster Sprite */}
        <div
          className={`skill-prev-actor is-caster ${
            isDash ? 'anim-dash' : isSelfSupport ? 'anim-buff' : 'anim-cast'
          }`}
        >
          <PixelPetSprite species={casterSp} stage="baby" size={46} pose="idle0" useStatic />
        </div>

        {/* Target Sprite */}
        <div
          className={`skill-prev-actor is-target ${
            isSelfSupport ? 'is-idle' : 'anim-hit'
          }`}
        >
          <PixelPetSprite species={targetSp} stage="baby" size={42} flipX pose="idle0" useStatic />
        </div>

        {/* Behavior-Specific Pixel VFX Choreography */}
        {isSelfSupport && (
          <>
            <div
              className={`skill-prev-self-aura ${
                beh === 'team_def_screen' || beh === 'taunt_guard' ? 'is-dome' : 'is-column'
              }`}
            />
            {isOrbitBuff && (
              <div className="skill-prev-orbit-blades">
                <span className="skill-prev-blade b1" />
                <span className="skill-prev-blade b2" />
                <span className="skill-prev-blade b3" />
              </div>
            )}
          </>
        )}

        {isUltBeam && <div className="skill-prev-charge-orb" />}

        {isBeam && (
          <div className={`skill-prev-beam${isUltBeam ? ' is-ult-delayed' : ''}`}>
            <div className="skill-prev-beam-core" />
            <div className="skill-prev-beam-ring r1" />
            <div className="skill-prev-beam-ring r2" />
            <div className="skill-prev-beam-ring r3" />
          </div>
        )}

        {isIceFreeze && (
          <div className="skill-prev-ice-cage">
            <span className="ice-spike i1" />
            <span className="ice-spike i2" />
            <span className="ice-spike i3" />
          </div>
        )}

        {isDash && <div className="skill-prev-slash" />}

        {isSky && (
          <>
            <div className="skill-prev-sky-pillar" />
            <div className="skill-prev-sky-drop">
              <PixelItemImg src={sk.sprite} size={28} />
            </div>
            <div className="skill-prev-sky-ring" />
          </>
        )}

        {isLob && (
          <>
            <div className="skill-prev-lob-reticle" />
            <div className="skill-prev-lob">
              <PixelItemImg src={sk.sprite} size={22} />
            </div>
            <div className="skill-prev-hazard-pool" />
          </>
        )}

        {isStatus && (
          <>
            <div className="skill-prev-status-wave w1" />
            <div className="skill-prev-status-wave w2" />
            <div className="skill-prev-status-ring" />
          </>
        )}

        {isNova && (
          <>
            <div className="skill-prev-nova n1" />
            <div className="skill-prev-nova n2" />
            {beh === 'orbit_guard' && (
              <>
                <span className="skill-prev-orbit-mote o1" />
                <span className="skill-prev-orbit-mote o2" />
                <span className="skill-prev-orbit-mote o3" />
              </>
            )}
          </>
        )}

        {isMulti && (
          <>
            <div className="skill-prev-shot s1">
              <PixelItemImg src={sk.sprite} size={18} />
            </div>
            <div className="skill-prev-shot s2">
              <PixelItemImg src={sk.sprite} size={18} />
            </div>
            <div className="skill-prev-shot s3">
              <PixelItemImg src={sk.sprite} size={18} />
            </div>
          </>
        )}

        {!isSelfSupport && !isBeam && !isSky && !isLob && !isDash && !isNova && !isMulti && !isStatus && (
          <div className="skill-prev-homing">
            <PixelItemImg src={sk.sprite} size={22} />
          </div>
        )}

        {/* Curved Return Life-Drain Orbs for Drain Siphon Moves! */}
        {isDrain && (
          <>
            <span className="skill-prev-drain-orb d1" />
            <span className="skill-prev-drain-orb d2" />
            <span className="skill-prev-drain-orb d3" />
          </>
        )}

        {/* Reused Authentic 18-Type Pixel Impact Burst Overlay */}
        <div className={`skill-prev-vfx-wrap ${isSelfSupport ? 'on-left' : 'on-right'}`}>
          <BattleSkillVfx
            vfx={{
              seq: playSeq,
              element: sk.element,
              pokemonType: sk.pokemonType,
              kind: vfxKind,
              target: isSelfSupport ? 'player' : 'enemy',
              isSuperOrCrit: sk.rawPower >= 100,
            }}
          />
        </div>

        {/* Floating Damage / Effect Tag */}
        <div className={`skill-prev-pop ${isSelfSupport ? 'on-left' : 'on-right'}`}>
          {badgeText}
        </div>

        {/* Authentic GBA Mini Battle Caption Ticker */}
        <div className="skill-prev-caption">
          {lang === 'en'
            ? `▶ ${trSpeciesName('en', casterName)} used ${trMoveName('en', skillId, sk.name)}!`
            : lang === 'ja'
              ? `▶ ${trSpeciesName('ja', casterName)} の ${trMoveName('ja', skillId, sk.name)}！`
              : `▶ ${casterName} 使出了「${sk.name}」！`}
        </div>
      </div>
    </div>
  );
};
