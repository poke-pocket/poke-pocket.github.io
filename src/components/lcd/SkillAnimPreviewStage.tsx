import React, { useEffect, useState } from 'react';
import {
  SURVIVOR_SKILLS,
  type PokemonType18,
  type SurvivorSkillId,
} from '../../data/survivorsTactics';
import type { SpeciesId } from '../../types/pet';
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

export const SkillAnimPreviewStage: React.FC<SkillAnimPreviewStageProps> = ({
  skillId,
  casterSpecies,
}) => {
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
  const isHeavyImpact = !isSelfSupport && !isStatus && (sk.rawPower >= 95 || isBeam || isSky);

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
      ? '+HP 治愈'
      : beh === 'team_def_screen'
        ? '🛡️ 护盾减伤'
        : beh === 'taunt_guard'
          ? '🎯 援护嘲讽'
          : beh === 'team_speed_buff'
            ? '💨 顺风加速'
            : beh === 'team_atk_buff' || beh === 'ally_boost'
              ? '⚔️ 全队增幅'
              : sk.ailment === 'sleep'
                ? '💤 沉睡'
                : sk.ailment === 'paralyze'
                  ? '⚡ 麻痹'
                  : sk.ailment === 'burn'
                    ? '🔥 灼伤'
                    : sk.ailment === 'poison'
                      ? '☠️ 剧毒'
                      : sk.ailment === 'freeze'
                        ? '❄️ 冰冻'
                        : sk.ailment === 'weaken'
                          ? '🔻 破防'
                          : isDrain
                            ? '💚 吸取回血'
                            : sk.rawPower > 0
                              ? `-${Math.round(sk.rawPower * 0.85)}`
                              : 'HIT!';

  return (
    <div
      className="skill-preview-stage"
      style={{ '--sk-color': sk.color } as React.CSSProperties}
    >
      <div className="skill-preview-hud">
        <span className="skill-preview-label">🎬 招式动画实景演示 · {sk.tag}</span>
        <button
          type="button"
          className="skill-preview-replay"
          onClick={() => {
            sound.play(pickPreviewSfx(sk.pokemonType, sk.behavior));
            setPlaySeq((n) => n + 1);
          }}
        >
          ▶ 重播
        </button>
      </div>

      {/* Animated Mini GBA Battlefield Stage (re-mounts cleanly on playSeq!) */}
      <div
        key={`${skillId}_${playSeq}`}
        className={`skill-preview-arena${isHeavyImpact ? ' is-heavy-shake' : ''}`}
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

        {isBeam && (
          <div className="skill-prev-beam">
            <div className="skill-prev-beam-core" />
            <div className="skill-prev-beam-ring r1" />
            <div className="skill-prev-beam-ring r2" />
            <div className="skill-prev-beam-ring r3" />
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
          <div className="skill-prev-lob">
            <PixelItemImg src={sk.sprite} size={22} />
          </div>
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
      </div>
    </div>
  );
};
