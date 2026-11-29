import React from 'react';
import type { PokemonElement } from '../types/pet';
import type { PokemonType18 } from '../data/survivorsTactics';

export interface ActiveSkillVfx {
  seq: number;
  element: PokemonElement;
  pokemonType?: PokemonType18;
  kind: 'damage' | 'buff_atk' | 'buff_def' | 'heal';
  target: 'enemy' | 'player';
  bonusCoins?: boolean;
  isSuperOrCrit?: boolean;
}

const TYPE18_TRAVEL_PALETTE: Record<PokemonType18, { outer: string; core: string; flash: string }> = {
  normal: { outer: '#adb5bd', core: '#ffffff', flash: 'rgba(255,255,255,0.22)' },
  fire: { outer: '#ff5924', core: '#fff3bf', flash: 'rgba(255,107,43,0.26)' },
  water: { outer: '#339af0', core: '#e7f5ff', flash: 'rgba(51,154,240,0.24)' },
  electric: { outer: '#ffd43b', core: '#ffffff', flash: 'rgba(255,224,102,0.28)' },
  grass: { outer: '#40c057', core: '#d8f5a2', flash: 'rgba(64,192,87,0.24)' },
  ice: { outer: '#66d9e8', core: '#ffffff', flash: 'rgba(153,233,242,0.28)' },
  fighting: { outer: '#e03131', core: '#ffe066', flash: 'rgba(224,49,49,0.26)' },
  poison: { outer: '#ae3ec9', core: '#d8f5a2', flash: 'rgba(174,62,201,0.26)' },
  ground: { outer: '#d9822b', core: '#ffe8cc', flash: 'rgba(217,130,43,0.26)' },
  flying: { outer: '#74c0fc', core: '#ffffff', flash: 'rgba(165,216,255,0.24)' },
  psychic: { outer: '#f06595', core: '#ffdeeb', flash: 'rgba(240,101,149,0.26)' },
  bug: { outer: '#94d82d', core: '#f4fce3', flash: 'rgba(148,216,45,0.24)' },
  rock: { outer: '#b07d3b', core: '#ffe8cc', flash: 'rgba(176,125,59,0.26)' },
  ghost: { outer: '#7950f2', core: '#e5dbff', flash: 'rgba(121,80,242,0.26)' },
  dragon: { outer: '#5c7cfa', core: '#ffe066', flash: 'rgba(92,124,250,0.28)' },
  dark: { outer: '#495057', core: '#e599f7', flash: 'rgba(73,80,87,0.32)' },
  steel: { outer: '#868e96', core: '#f8f9fa', flash: 'rgba(206,212,218,0.28)' },
  fairy: { outer: '#ff85c0', core: '#fff0f6', flash: 'rgba(255,133,192,0.26)' },
  stellar: { outer: '#3bc9db', core: '#ffe066', flash: 'rgba(59,201,219,0.28)' },
};

/**
 * Rich pure-pixel-art 18-Type Skill VFX overlay rendered inside BattleArena.
 * Every Pokémon type renders crisp stepped pixel animations + diagonal attacker→target travel bolt
 * + super-effective/crit impact flash (ZERO smooth blur/circles!).
 */
export const BattleSkillVfx: React.FC<{ vfx: ActiveSkillVfx }> = ({ vfx }) => {
  const { element, pokemonType, kind, target, bonusCoins, isSuperOrCrit } = vfx;
  const resolvedType: PokemonType18 = pokemonType ?? element;
  const sideClass = target === 'enemy' ? 'on-enemy' : 'on-player';
  const palette = TYPE18_TRAVEL_PALETTE[resolvedType] ?? TYPE18_TRAVEL_PALETTE.normal;

  // Buff / Heal self-aura animations
  if (kind === 'heal') {
    return (
      <div className={`skill-vfx-layer ${sideClass} vfx-heal`} aria-hidden="true">
        <svg viewBox="0 0 48 48" shapeRendering="crispEdges" className="skill-vfx-svg">
          {/* Rising pixel crosses & emerald sparkles */}
          <g className="vfx-rise-1">
            <rect x="8" y="28" width="6" height="2" fill="#40c057" />
            <rect x="10" y="26" width="2" height="6" fill="#40c057" />
            <rect x="10" y="28" width="2" height="2" fill="#d8f5a2" />
          </g>
          <g className="vfx-rise-2">
            <rect x="30" y="24" width="6" height="2" fill="#51cf66" />
            <rect x="32" y="22" width="2" height="6" fill="#51cf66" />
            <rect x="32" y="24" width="2" height="2" fill="#ffffff" />
          </g>
          <g className="vfx-rise-3">
            <rect x="19" y="18" width="8" height="2" fill="#ff85c0" />
            <rect x="22" y="15" width="2" height="8" fill="#ff85c0" />
            <rect x="22" y="18" width="2" height="2" fill="#fff0f6" />
          </g>
          <rect x="14" y="34" width="2" height="2" fill="#b2f2bb" className="vfx-blink" />
          <rect x="28" y="32" width="2" height="2" fill="#ffe066" className="vfx-blink" />
          <rect x="22" y="36" width="3" height="3" fill="#ffffff" className="vfx-blink" />
          {/* Grounded expanding pixel heal aura ring */}
          <g className="vfx-aura-ring">
            <rect x="8" y="39" width="32" height="2" fill="#40c057" />
            <rect x="4" y="41" width="40" height="3" fill="#8ce99a" />
            <rect x="10" y="44" width="28" height="2" fill="#d8f5a2" />
          </g>
        </svg>
      </div>
    );
  }

  if (kind === 'buff_atk' || kind === 'buff_def') {
    const main = kind === 'buff_atk' ? '#ff5924' : '#339af0';
    const hi = kind === 'buff_atk' ? '#ffe066' : '#a5d8ff';
    return (
      <div className={`skill-vfx-layer ${sideClass} vfx-buff`} aria-hidden="true">
        <svg viewBox="0 0 48 48" shapeRendering="crispEdges" className="skill-vfx-svg">
          {/* Rising pixel chevrons */}
          {[8, 20, 32].map((x, i) => (
            <g key={x} className={`vfx-rise-${i + 1}`}>
              <rect x={x + 2} y="24" width="2" height="2" fill={hi} />
              <rect x={x} y="26" width="6" height="2" fill={main} />
              <rect x={x + 2} y="28" width="2" height="6" fill={main} />
              <rect x={x + 2} y="26" width="2" height="2" fill="#ffffff" />
            </g>
          ))}
          <g className="vfx-aura-ring">
            <rect x="6" y="38" width="36" height="2" fill={main} opacity={0.85} />
            <rect x="4" y="40" width="40" height="3" fill={hi} opacity={0.9} />
            <rect x="10" y="43" width="28" height="2" fill="#ffffff" opacity={0.75} />
          </g>
        </svg>
      </div>
    );
  }

  const renderImpactBody = (): { animClass: string; svg: React.ReactNode } => {
    if (resolvedType === 'electric') {
      return {
        animClass: 'vfx-strike',
        svg: (
          <>
            <rect x="22" y="0" width="6" height="8" fill="#1c1926" />
            <rect x="23" y="0" width="4" height="8" fill="#ffd43b" />
            <rect x="17" y="8" width="9" height="8" fill="#1c1926" />
            <rect x="18" y="8" width="7" height="8" fill="#ffe066" />
            <rect x="20" y="10" width="3" height="6" fill="#ffffff" />
            <rect x="21" y="16" width="10" height="8" fill="#1c1926" />
            <rect x="22" y="16" width="8" height="8" fill="#ffd43b" />
            <rect x="24" y="18" width="3" height="6" fill="#ffffff" />
            <rect x="16" y="24" width="10" height="10" fill="#1c1926" />
            <rect x="17" y="24" width="8" height="10" fill="#ffe066" />
            <rect x="19" y="26" width="3" height="6" fill="#ffffff" />
            <rect x="20" y="34" width="6" height="8" fill="#ffd43b" />
            <rect x="6" y="20" width="4" height="2" fill="#ffe066" className="vfx-blink" />
            <rect x="8" y="18" width="2" height="6" fill="#ffffff" className="vfx-blink" />
            <rect x="36" y="26" width="4" height="2" fill="#ffd43b" className="vfx-blink" />
            <rect x="38" y="24" width="2" height="6" fill="#ffffff" className="vfx-blink" />
            <rect x="10" y="36" width="3" height="3" fill="#ffe066" className="vfx-rise-1" />
            <rect x="34" y="12" width="3" height="3" fill="#ffffff" className="vfx-rise-2" />
          </>
        ),
      };
    }

    if (resolvedType === 'fire') {
      return {
        animClass: 'vfx-burst',
        svg: (
          <>
            <rect x="12" y="14" width="24" height="22" fill="#d9480f" />
            <rect x="16" y="10" width="16" height="28" fill="#ff5924" />
            <rect x="10" y="18" width="28" height="14" fill="#ff5924" />
            <rect x="16" y="16" width="16" height="16" fill="#ffa94d" />
            <rect x="19" y="12" width="10" height="22" fill="#ffd43b" />
            <rect x="20" y="19" width="8" height="10" fill="#fff9db" />
            <rect x="22" y="21" width="4" height="6" fill="#ffffff" />
            <rect x="6" y="12" width="3" height="3" fill="#ff6b6b" className="vfx-rise-1" />
            <rect x="38" y="10" width="3" height="3" fill="#ffd43b" className="vfx-rise-2" />
            <rect x="8" y="34" width="3" height="3" fill="#ffa94d" className="vfx-rise-3" />
            <rect x="36" y="32" width="3" height="3" fill="#ff5924" className="vfx-rise-1" />
          </>
        ),
      };
    }

    if (resolvedType === 'water') {
      return {
        animClass: 'vfx-wave',
        svg: (
          <>
            <rect x="12" y="12" width="24" height="2" fill="#1c7ed6" />
            <rect x="12" y="34" width="24" height="2" fill="#1c7ed6" />
            <rect x="10" y="14" width="2" height="20" fill="#1c7ed6" />
            <rect x="36" y="14" width="2" height="20" fill="#1c7ed6" />
            <rect x="15" y="15" width="18" height="18" fill="#339af0" />
            <rect x="18" y="18" width="12" height="12" fill="#74c0fc" />
            <rect x="21" y="21" width="6" height="6" fill="#e7f5ff" />
            <rect x="6" y="10" width="3" height="4" fill="#74c0fc" className="vfx-rise-1" />
            <rect x="39" y="12" width="3" height="4" fill="#339af0" className="vfx-rise-2" />
            <rect x="7" y="34" width="4" height="3" fill="#a5d8ff" className="vfx-rise-3" />
            <rect x="37" y="33" width="4" height="3" fill="#e7f5ff" className="vfx-rise-1" />
          </>
        ),
      };
    }

    if (resolvedType === 'ice') {
      return {
        animClass: 'vfx-burst',
        svg: (
          <>
            {/* 6-point hexagonal frost crystal + shattering shards */}
            <rect x="22" y="4" width="4" height="40" fill="#15aabf" />
            <rect x="4" y="22" width="40" height="4" fill="#15aabf" />
            <rect x="10" y="10" width="28" height="4" fill="#66d9e8" transform="rotate(45 24 24)" />
            <rect x="10" y="10" width="28" height="4" fill="#99e9f2" transform="rotate(-45 24 24)" />
            <rect x="18" y="18" width="12" height="12" fill="#c5f6fa" />
            <rect x="21" y="21" width="6" height="6" fill="#ffffff" />
            <rect x="7" y="9" width="4" height="4" fill="#e3fafc" className="vfx-blink" />
            <rect x="37" y="9" width="4" height="4" fill="#66d9e8" className="vfx-rise-1" />
            <rect x="8" y="36" width="4" height="4" fill="#99e9f2" className="vfx-rise-2" />
            <rect x="36" y="35" width="4" height="4" fill="#ffffff" className="vfx-blink" />
          </>
        ),
      };
    }

    if (resolvedType === 'grass') {
      return {
        animClass: 'vfx-slash',
        svg: (
          <>
            {[
              [6, 12],
              [20, 18],
              [32, 26],
              [14, 30],
              [28, 8],
            ].map(([lx, ly], idx) => (
              <g key={idx} className={`vfx-rise-${(idx % 3) + 1}`}>
                <rect x={lx + 2} y={ly} width="6" height="2" fill="#2b8a3e" />
                <rect x={lx} y={ly + 2} width="8" height="3" fill="#40c057" />
                <rect x={lx + 2} y={ly + 2} width="4" height="1" fill="#b2f2bb" />
                <rect x={lx + 1} y={ly + 5} width="5" height="2" fill="#2b8a3e" />
              </g>
            ))}
            <rect x="8" y="34" width="6" height="4" fill="#d8f5a2" />
            <rect x="14" y="28" width="6" height="4" fill="#ffffff" />
            <rect x="20" y="22" width="8" height="4" fill="#ffffff" />
            <rect x="28" y="16" width="6" height="4" fill="#d8f5a2" />
          </>
        ),
      };
    }

    if (resolvedType === 'fighting') {
      return {
        animClass: 'vfx-burst',
        svg: (
          <>
            {/* Blazing crimson-gold impact starburst & punch knuckle */}
            <rect x="6" y="21" width="36" height="6" fill="#c92a2a" />
            <rect x="21" y="6" width="6" height="36" fill="#c92a2a" />
            <rect x="12" y="12" width="24" height="24" fill="#ff5924" />
            <rect x="16" y="16" width="16" height="16" fill="#ffd43b" />
            <rect x="20" y="20" width="8" height="8" fill="#ffffff" />
            <rect x="8" y="8" width="5" height="5" fill="#ffe066" className="vfx-blink" />
            <rect x="35" y="8" width="5" height="5" fill="#ff8787" className="vfx-blink" />
            <rect x="8" y="35" width="5" height="5" fill="#ff8787" className="vfx-rise-1" />
            <rect x="35" y="35" width="5" height="5" fill="#ffe066" className="vfx-rise-2" />
          </>
        ),
      };
    }

    if (resolvedType === 'poison') {
      return {
        animClass: 'vfx-burst',
        svg: (
          <>
            {/* Bubbling toxic violet sludge splat + rising acid bubbles */}
            <rect x="12" y="16" width="24" height="18" fill="#5f3dc4" />
            <rect x="16" y="12" width="16" height="26" fill="#9c36b5" />
            <rect x="14" y="18" width="20" height="14" fill="#ae3ec9" />
            <rect x="18" y="20" width="6" height="6" fill="#d8f5a2" className="vfx-rise-1" />
            <rect x="26" y="24" width="5" height="5" fill="#e599f7" className="vfx-rise-2" />
            <rect x="10" y="10" width="6" height="6" fill="#9c36b5" className="vfx-rise-2" />
            <rect x="12" y="12" width="2" height="2" fill="#f3f0ff" className="vfx-rise-2" />
            <rect x="33" y="8" width="7" height="7" fill="#ae3ec9" className="vfx-rise-3" />
            <rect x="35" y="10" width="2" height="2" fill="#d8f5a2" className="vfx-rise-3" />
            <rect x="8" y="34" width="5" height="5" fill="#862e9c" className="vfx-rise-1" />
          </>
        ),
      };
    }

    if (resolvedType === 'ground') {
      return {
        animClass: 'vfx-quake',
        svg: (
          <>
            {/* Erupting jagged earth spikes & dust rocks */}
            <rect x="4" y="34" width="40" height="6" fill="#7f4f24" />
            <rect x="8" y="24" width="8" height="14" fill="#b07d3b" />
            <rect x="10" y="20" width="4" height="6" fill="#e6ccb2" />
            <rect x="19" y="12" width="10" height="26" fill="#9c6644" />
            <rect x="22" y="8" width="4" height="8" fill="#ffe8cc" />
            <rect x="32" y="20" width="8" height="18" fill="#b07d3b" />
            <rect x="34" y="16" width="4" height="6" fill="#e6ccb2" />
            <rect x="12" y="12" width="4" height="4" fill="#ddb892" className="vfx-rise-1" />
            <rect x="34" y="10" width="4" height="4" fill="#ffe8cc" className="vfx-rise-2" />
          </>
        ),
      };
    }

    if (resolvedType === 'rock') {
      return {
        animClass: 'vfx-strike',
        svg: (
          <>
            {/* Crashing angular boulders + impact dust */}
            <rect x="14" y="8" width="18" height="16" fill="#5c4033" />
            <rect x="16" y="10" width="14" height="12" fill="#a67c52" />
            <rect x="18" y="12" width="6" height="4" fill="#e6ccb2" />
            <rect x="8" y="22" width="14" height="12" fill="#6f4e37" />
            <rect x="10" y="24" width="10" height="8" fill="#c19a6b" />
            <rect x="26" y="24" width="14" height="12" fill="#5c4033" />
            <rect x="28" y="26" width="10" height="8" fill="#b07d3b" />
            <rect x="6" y="36" width="6" height="4" fill="#ffe8cc" className="vfx-rise-1" />
            <rect x="36" y="35" width="6" height="4" fill="#ffe8cc" className="vfx-rise-2" />
          </>
        ),
      };
    }

    if (resolvedType === 'flying') {
      return {
        animClass: 'vfx-slash',
        svg: (
          <>
            {/* Twin sweeping wind-blade air crescents */}
            <rect x="6" y="14" width="18" height="4" fill="#4dabf7" />
            <rect x="16" y="10" width="20" height="4" fill="#a5d8ff" />
            <rect x="24" y="6" width="16" height="4" fill="#ffffff" />
            <rect x="8" y="28" width="20" height="4" fill="#74c0fc" />
            <rect x="18" y="24" width="22" height="4" fill="#e7f5ff" />
            <rect x="28" y="20" width="14" height="4" fill="#ffffff" />
            <rect x="10" y="36" width="14" height="3" fill="#a5d8ff" className="vfx-rise-1" />
            <rect x="32" y="34" width="10" height="3" fill="#ffffff" className="vfx-rise-2" />
          </>
        ),
      };
    }

    if (resolvedType === 'bug') {
      return {
        animClass: 'vfx-wave',
        svg: (
          <>
            {/* Expanding neon-lime sonic rings & stinger sparks */}
            <rect x="8" y="8" width="32" height="3" fill="#74b816" />
            <rect x="8" y="37" width="32" height="3" fill="#74b816" />
            <rect x="8" y="11" width="3" height="26" fill="#74b816" />
            <rect x="37" y="11" width="3" height="26" fill="#74b816" />
            <rect x="14" y="14" width="20" height="3" fill="#a9e34b" />
            <rect x="14" y="31" width="20" height="3" fill="#a9e34b" />
            <rect x="14" y="17" width="3" height="14" fill="#a9e34b" />
            <rect x="31" y="17" width="3" height="14" fill="#a9e34b" />
            <rect x="20" y="20" width="8" height="8" fill="#f4fce3" className="vfx-blink" />
            <rect x="4" y="22" width="4" height="4" fill="#d8f5a2" className="vfx-rise-1" />
            <rect x="40" y="22" width="4" height="4" fill="#d8f5a2" className="vfx-rise-2" />
          </>
        ),
      };
    }

    if (resolvedType === 'steel') {
      return {
        animClass: 'vfx-slash',
        svg: (
          <>
            {/* High-gloss chrome flash cannon cross-beam */}
            <rect x="20" y="4" width="8" height="40" fill="#868e96" />
            <rect x="4" y="20" width="40" height="8" fill="#868e96" />
            <rect x="22" y="6" width="4" height="36" fill="#dee2e6" />
            <rect x="6" y="22" width="36" height="4" fill="#dee2e6" />
            <rect x="16" y="16" width="16" height="16" fill="#ffffff" />
            <rect x="19" y="19" width="10" height="10" fill="#a5d8ff" className="vfx-blink" />
            <rect x="8" y="8" width="5" height="5" fill="#ffffff" className="vfx-blink" />
            <rect x="35" y="35" width="5" height="5" fill="#ffffff" className="vfx-blink" />
          </>
        ),
      };
    }

    if (resolvedType === 'ghost') {
      return {
        animClass: 'vfx-burst',
        svg: (
          <>
            {/* Spectral violet phantom orb + orbiting wisps */}
            <rect x="14" y="12" width="20" height="24" fill="#3b0764" />
            <rect x="10" y="16" width="28" height="16" fill="#5f3dc4" />
            <rect x="16" y="16" width="16" height="16" fill="#7950f2" />
            <rect x="19" y="19" width="10" height="10" fill="#d0bfff" />
            <rect x="22" y="22" width="4" height="4" fill="#ffffff" />
            <rect x="6" y="8" width="6" height="6" fill="#7950f2" className="vfx-rise-1" />
            <rect x="8" y="10" width="2" height="2" fill="#ffffff" className="vfx-rise-1" />
            <rect x="36" y="32" width="6" height="6" fill="#9775fa" className="vfx-rise-2" />
            <rect x="38" y="34" width="2" height="2" fill="#ffffff" className="vfx-rise-2" />
          </>
        ),
      };
    }

    if (resolvedType === 'psychic') {
      return {
        animClass: 'vfx-wave',
        svg: (
          <>
            {/* Concentric expanding magenta PSI rings */}
            <rect x="8" y="12" width="32" height="3" fill="#c2255c" />
            <rect x="8" y="33" width="32" height="3" fill="#c2255c" />
            <rect x="6" y="15" width="3" height="18" fill="#c2255c" />
            <rect x="39" y="15" width="3" height="18" fill="#c2255c" />
            <rect x="14" y="16" width="20" height="3" fill="#f06595" />
            <rect x="14" y="29" width="20" height="3" fill="#f06595" />
            <rect x="12" y="19" width="3" height="10" fill="#f06595" />
            <rect x="33" y="19" width="3" height="10" fill="#f06595" />
            <rect x="19" y="19" width="10" height="10" fill="#ffdeeb" className="vfx-blink" />
            <rect x="22" y="22" width="4" height="4" fill="#ffffff" />
          </>
        ),
      };
    }

    if (resolvedType === 'dragon' || resolvedType === 'stellar') {
      return {
        animClass: 'vfx-burst',
        svg: (
          <>
            {/* Royal-blue & molten-gold dragon pulse shockburst */}
            <rect x="10" y="14" width="28" height="20" fill="#364fc7" />
            <rect x="14" y="10" width="20" height="28" fill="#4c6ef5" />
            <rect x="16" y="16" width="16" height="16" fill="#748ffc" />
            <rect x="18" y="18" width="12" height="12" fill="#ffd43b" />
            <rect x="21" y="21" width="6" height="6" fill="#ffffff" />
            <rect x="6" y="6" width="5" height="5" fill="#ffd43b" className="vfx-blink" />
            <rect x="37" y="6" width="5" height="5" fill="#748ffc" className="vfx-rise-1" />
            <rect x="6" y="37" width="5" height="5" fill="#748ffc" className="vfx-rise-2" />
            <rect x="37" y="37" width="5" height="5" fill="#ffd43b" className="vfx-blink" />
          </>
        ),
      };
    }

    if (resolvedType === 'dark') {
      return {
        animClass: 'vfx-slash',
        svg: (
          <>
            {/* Menacing triple obsidian-violet shadow claw marks */}
            {[0, 9, 18].map((off) => (
              <g key={off}>
                <rect x={6 + off} y={8} width="5" height="6" fill="#1c1926" />
                <rect x={9 + off} y={14} width="6" height="7" fill="#343a40" />
                <rect x={12 + off} y={21} width="6" height="7" fill="#7950f2" />
                <rect x={15 + off} y={28} width="5" height="6" fill="#e599f7" />
                <rect x={18 + off} y={34} width="4" height="5" fill="#1c1926" />
              </g>
            ))}
          </>
        ),
      };
    }

    if (resolvedType === 'fairy') {
      return {
        animClass: 'vfx-burst',
        svg: (
          <>
            {[
              [12, 12, '#ff85c0'],
              [28, 10, '#ffe066'],
              [20, 22, '#ffffff'],
              [10, 28, '#fcc2d7'],
              [32, 26, '#ff85c0'],
            ].map(([sx, sy, col], i) => (
              <g key={i} className={`vfx-blink vfx-rise-${(i % 3) + 1}`}>
                <rect x={(sx as number) + 3} y={sy as number} width="2" height="8" fill={col as string} />
                <rect x={sx as number} y={(sy as number) + 3} width="8" height="2" fill={col as string} />
                <rect x={(sx as number) + 3} y={(sy as number) + 3} width="2" height="2" fill="#ffffff" />
              </g>
            ))}
          </>
        ),
      };
    }

    // Normal / Physical impact cross-slash (+ spinning pixel coins for Pay Day / Make It Rain!)
    return {
      animClass: 'vfx-slash',
      svg: (
        <>
          <rect x="8" y="10" width="6" height="4" fill="#1c1926" />
          <rect x="10" y="12" width="6" height="4" fill="#ffffff" />
          <rect x="16" y="18" width="8" height="4" fill="#ffffff" />
          <rect x="24" y="24" width="8" height="4" fill="#ffe066" />
          <rect x="32" y="30" width="6" height="4" fill="#ffffff" />
          <rect x="32" y="12" width="6" height="4" fill="#ffffff" />
          <rect x="24" y="18" width="8" height="4" fill="#ffe066" />
          <rect x="16" y="24" width="8" height="4" fill="#ffffff" />
          <rect x="10" y="30" width="6" height="4" fill="#ffffff" />
          {bonusCoins && (
            <>
              <rect x="12" y="6" width="6" height="6" fill="#fab005" className="vfx-rise-1" />
              <rect x="14" y="8" width="2" height="2" fill="#fff9db" className="vfx-rise-1" />
              <rect x="32" y="8" width="6" height="6" fill="#ffd43b" className="vfx-rise-2" />
              <rect x="34" y="10" width="2" height="2" fill="#ffffff" className="vfx-rise-2" />
            </>
          )}
        </>
      ),
    };
  };

  const renderTravelProjectile = (): React.ReactNode => {
    if (resolvedType === 'electric') {
      return (
        <>
          <rect x="1" y="10" width="6" height="4" fill="#fab005" opacity={0.65} />
          <rect x="6" y="7" width="6" height="4" fill="#ffd43b" />
          <rect x="10" y="11" width="6" height="4" fill="#ffd43b" />
          <rect x="14" y="8" width="8" height="6" fill="#ffe066" />
          <rect x="16" y="10" width="6" height="2" fill="#ffffff" />
          <rect x="8" y="8" width="4" height="2" fill="#ffffff" />
          <rect x="12" y="12" width="4" height="2" fill="#ffffff" />
          <rect x="4" y="5" width="2" height="2" fill="#ffffff" />
          <rect x="12" y="17" width="2" height="2" fill="#ffe066" />
        </>
      );
    }
    if (resolvedType === 'fire') {
      return (
        <>
          <rect x="1" y="9" width="6" height="6" fill="#d9480f" opacity={0.7} />
          <rect x="4" y="6" width="5" height="3" fill="#ff5924" opacity={0.85} />
          <rect x="5" y="15" width="5" height="3" fill="#ff5924" opacity={0.85} />
          <rect x="7" y="7" width="12" height="10" fill="#ff5924" />
          <rect x="10" y="8" width="10" height="8" fill="#ffa94d" />
          <rect x="13" y="9" width="8" height="6" fill="#ffd43b" />
          <rect x="16" y="10" width="5" height="4" fill="#ffffff" />
          <rect x="2" y="11" width="2" height="2" fill="#ffd43b" />
        </>
      );
    }
    if (resolvedType === 'water') {
      return (
        <>
          <rect x="2" y="10" width="6" height="4" fill="#1c7ed6" opacity={0.65} />
          <rect x="7" y="6" width="8" height="12" fill="#339af0" />
          <rect x="12" y="5" width="6" height="14" fill="#74c0fc" />
          <rect x="15" y="7" width="6" height="10" fill="#a5d8ff" />
          <rect x="18" y="9" width="4" height="6" fill="#ffffff" />
          <rect x="4" y="6" width="2" height="2" fill="#a5d8ff" />
          <rect x="5" y="16" width="2" height="2" fill="#e7f5ff" />
        </>
      );
    }
    if (resolvedType === 'ice') {
      return (
        <>
          <rect x="2" y="10" width="6" height="4" fill="#22b8cf" opacity={0.7} />
          <rect x="7" y="8" width="10" height="8" fill="#66d9e8" />
          <rect x="12" y="9" width="8" height="6" fill="#c5f6fa" />
          <rect x="18" y="10" width="4" height="4" fill="#ffffff" />
          <rect x="21" y="11" width="2" height="2" fill="#ffffff" />
          <rect x="9" y="5" width="2" height="3" fill="#e3fafc" />
          <rect x="10" y="16" width="2" height="3" fill="#99e9f2" />
        </>
      );
    }
    if (resolvedType === 'grass' || resolvedType === 'bug') {
      return (
        <>
          <rect x="2" y="11" width="5" height="2" fill={palette.outer} opacity={0.65} />
          <rect x="6" y="8" width="12" height="8" fill={palette.outer} />
          <rect x="10" y="7" width="8" height="10" fill={palette.outer} />
          <rect x="9" y="10" width="10" height="4" fill={palette.core} />
          <rect x="17" y="11" width="5" height="2" fill="#ffffff" />
          <rect x="4" y="6" width="2" height="2" fill={palette.core} />
          <rect x="6" y="17" width="2" height="2" fill={palette.core} />
        </>
      );
    }
    if (resolvedType === 'ghost' || resolvedType === 'dark' || resolvedType === 'poison') {
      return (
        <>
          <rect x="1" y="9" width="6" height="3" fill={palette.outer} opacity={0.55} />
          <rect x="3" y="13" width="6" height="3" fill={palette.outer} opacity={0.65} />
          <rect x="8" y="6" width="12" height="12" fill="#1c1926" />
          <rect x="9" y="7" width="10" height="10" fill={palette.outer} />
          <rect x="12" y="9" width="6" height="6" fill={palette.core} />
          <rect x="15" y="11" width="3" height="2" fill="#ffffff" />
        </>
      );
    }
    if (resolvedType === 'psychic' || resolvedType === 'fairy' || resolvedType === 'stellar') {
      return (
        <>
          <rect x="2" y="11" width="6" height="2" fill={palette.outer} opacity={0.65} />
          <rect x="13" y="4" width="4" height="16" fill={palette.outer} />
          <rect x="7" y="10" width="16" height="4" fill={palette.outer} />
          <rect x="10" y="7" width="10" height="10" fill={palette.core} />
          <rect x="13" y="10" width="4" height="4" fill="#ffffff" />
          <rect x="4" y="6" width="2" height="2" fill="#ffe066" />
          <rect x="5" y="16" width="2" height="2" fill="#ffffff" />
        </>
      );
    }
    if (resolvedType === 'dragon' || resolvedType === 'fighting') {
      return (
        <>
          <rect x="1" y="6" width="8" height="3" fill={palette.outer} opacity={0.7} />
          <rect x="1" y="15" width="8" height="3" fill={palette.outer} opacity={0.7} />
          <rect x="5" y="8" width="15" height="8" fill={palette.outer} />
          <rect x="9" y="6" width="10" height="12" fill={palette.outer} />
          <rect x="10" y="9" width="9" height="6" fill={palette.core} />
          <rect x="14" y="10" width="5" height="4" fill="#ffffff" />
        </>
      );
    }
    if (resolvedType === 'rock' || resolvedType === 'ground') {
      return (
        <>
          <rect x="2" y="10" width="4" height="4" fill="#e6ccb2" opacity={0.6} />
          <rect x="7" y="6" width="12" height="12" fill="#5c4033" />
          <rect x="9" y="7" width="10" height="10" fill={palette.outer} />
          <rect x="11" y="8" width="5" height="4" fill={palette.core} />
          <rect x="4" y="15" width="2" height="2" fill="#e6ccb2" />
        </>
      );
    }
    if (resolvedType === 'steel' || resolvedType === 'flying') {
      return (
        <>
          <rect x="1" y="11" width="8" height="2" fill={palette.outer} opacity={0.6} />
          <rect x="6" y="7" width="10" height="3" fill={palette.outer} />
          <rect x="6" y="14" width="10" height="3" fill={palette.outer} />
          <rect x="9" y="9" width="11" height="6" fill={palette.core} />
          <rect x="15" y="10" width="7" height="4" fill="#ffffff" />
        </>
      );
    }
    return (
      <>
        <rect x="2" y="10" width="8" height="4" fill={palette.outer} opacity={0.55} />
        <rect x="6" y="8" width="12" height="8" fill={palette.outer} />
        <rect x="10" y="10" width="8" height="4" fill={palette.core} />
        <rect x="15" y="11" width="4" height="2" fill="#ffffff" />
      </>
    );
  };

  const { animClass, svg } = renderImpactBody();

  return (
    <>
      {/* Diagonal type-authentic pixel energy projectile zipping from attacker to defender! */}
      <div
        className={`skill-vfx-travel ${target === 'enemy' ? 'to-enemy' : 'to-player'}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className="skill-vfx-svg">
          {renderTravelProjectile()}
        </svg>
      </div>

      {/* Super-effective / Crit elemental impact flash + crisp 8-ray pixel starburst! */}
      {isSuperOrCrit && (
        <>
          <div
            className="skill-vfx-flash"
            style={{ backgroundColor: palette.flash }}
            aria-hidden="true"
          />
          <div className={`skill-vfx-layer ${sideClass} skill-vfx-crit-star`} aria-hidden="true">
            <svg viewBox="0 0 48 48" shapeRendering="crispEdges" className="skill-vfx-svg">
              <rect x="22" y="1" width="4" height="46" fill="#ffe066" />
              <rect x="1" y="22" width="46" height="4" fill="#ffe066" />
              <rect x="7" y="7" width="34" height="4" fill="#ffffff" transform="rotate(45 24 24)" />
              <rect x="7" y="7" width="34" height="4" fill="#ffffff" transform="rotate(-45 24 24)" />
              <rect x="23" y="4" width="2" height="40" fill="#ffffff" />
              <rect x="4" y="23" width="40" height="2" fill="#ffffff" />
              <rect x="19" y="19" width="10" height="10" fill="#ffffff" />
            </svg>
          </div>
        </>
      )}

      {/* Target impact animation */}
      <div className={`skill-vfx-layer ${sideClass} ${animClass}`} aria-hidden="true">
        <svg viewBox="0 0 48 48" shapeRendering="crispEdges" className="skill-vfx-svg">
          {svg}
        </svg>
      </div>
    </>
  );
};
