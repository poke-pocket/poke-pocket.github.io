import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  POKEDEX_ORDER,
  SPECIES_CATALOG,
  getPokemonCryId,
  getPokemonPhysicalMetrics,
} from '../data/catalog';
import {
  ELEMENT_COLORS,
  ELEMENT_LABELS,
  getSpeciesMoves,
  getTypeMultiplier,
} from '../data/battleMoves';
import { type AppLang, trTypeLabel } from '../data/i18n';
import { trMoveName, trSpeciesSummary, trStageName } from '../data/i18nGame';
import type { GrowthStage, PokemonElement, RarityTier, SpeciesId } from '../types/pet';
import { sound } from '../utils/sound';
import { PixelIcon } from './PixelSprite';

export interface PokedexCollectibleCardProps {
  species: SpeciesId;
  stage: GrowthStage;
  discovered: boolean;
  lang?: AppLang;
  closing?: boolean;
  swapDir?: -1 | 0 | 1;
  swapSeq?: number;
  onSelectStage?: (stage: GrowthStage) => void;
  onStepSpecies?: (delta: -1 | 1) => void;
  onClose?: () => void;
}

interface ElementCardTheme {
  frameGrad: string;
  bodyBg: string;
  artBg: string;
  edgeColor: string;
  accent: string;
  foilTint: string;
}

const ELEMENT_CARD_THEMES: Record<PokemonElement, ElementCardTheme> = {
  grass: {
    frameGrad: 'linear-gradient(135deg, #f6e08a 0%, #d4af37 32%, #fff3b0 54%, #b88c24 82%, #f0d268 100%)',
    bodyBg: 'linear-gradient(155deg, #d8f5a2 0%, #8ce99a 34%, #51cf66 72%, #2b8a3e 100%)',
    artBg: 'radial-gradient(circle at 50% 34%, #fff9db 0%, #b2f2bb 38%, #40c057 76%, #1b5e20 100%)',
    edgeColor: '#1e5628',
    accent: '#2b8a3e',
    foilTint: 'rgba(130, 255, 168, 0.42)',
  },
  fire: {
    frameGrad: 'linear-gradient(135deg, #ffe08a 0%, #e8891e 32%, #fff2be 52%, #b54512 84%, #f5b942 100%)',
    bodyBg: 'linear-gradient(155deg, #ffd8a8 0%, #ff922b 36%, #fa5252 74%, #a61e4d 100%)',
    artBg: 'radial-gradient(circle at 50% 34%, #fff3bf 0%, #ffc078 36%, #f76707 72%, #6e1414 100%)',
    edgeColor: '#7a1c14',
    accent: '#d9480f',
    foilTint: 'rgba(255, 152, 82, 0.44)',
  },
  water: {
    frameGrad: 'linear-gradient(135deg, #e7f5ff 0%, #74c0fc 32%, #ffffff 54%, #339af0 82%, #a5d8ff 100%)',
    bodyBg: 'linear-gradient(155deg, #d0ebff 0%, #74c0fc 36%, #339af0 74%, #1864ab 100%)',
    artBg: 'radial-gradient(circle at 50% 32%, #e7f5ff 0%, #74c0fc 40%, #1c7ed6 75%, #0b2d59 100%)',
    edgeColor: '#0e3c6b',
    accent: '#1864ab',
    foilTint: 'rgba(116, 214, 255, 0.45)',
  },
  electric: {
    frameGrad: 'linear-gradient(135deg, #fff3bf 0%, #fab005 32%, #ffffff 54%, #d98200 84%, #ffe066 100%)',
    bodyBg: 'linear-gradient(155deg, #fff9db 0%, #ffe066 36%, #fcc419 72%, #e67700 100%)',
    artBg: 'radial-gradient(circle at 50% 34%, #ffffff 0%, #fff3bf 38%, #fab005 74%, #5c3c00 100%)',
    edgeColor: '#7d4e00',
    accent: '#d98200',
    foilTint: 'rgba(255, 232, 102, 0.46)',
  },
  psychic: {
    frameGrad: 'linear-gradient(135deg, #ffdeeb 0%, #e599f7 32%, #fff0f6 54%, #9c36b5 82%, #f783ac 100%)',
    bodyBg: 'linear-gradient(155deg, #f3d9fa 0%, #da77f2 38%, #be4bdb 74%, #671b82 100%)',
    artBg: 'radial-gradient(circle at 50% 32%, #fff0f6 0%, #eebefa 38%, #ae3ec9 74%, #2d0b44 100%)',
    edgeColor: '#4a1163',
    accent: '#9c36b5',
    foilTint: 'rgba(238, 148, 255, 0.46)',
  },
  ghost: {
    frameGrad: 'linear-gradient(135deg, #e5dbff 0%, #9775fa 32%, #f3f0ff 54%, #5f3dc4 82%, #b197fc 100%)',
    bodyBg: 'linear-gradient(155deg, #d0bfff 0%, #845ef7 36%, #5f3dc4 74%, #2b1854 100%)',
    artBg: 'radial-gradient(circle at 50% 32%, #e5dbff 0%, #9775fa 38%, #4c2a85 74%, #130926 100%)',
    edgeColor: '#25134a',
    accent: '#5f3dc4',
    foilTint: 'rgba(177, 151, 252, 0.48)',
  },
  dragon: {
    frameGrad: 'linear-gradient(135deg, #ffe8a3 0%, #d4af37 28%, #dbe4ff 52%, #4263eb 80%, #ffd43b 100%)',
    bodyBg: 'linear-gradient(155deg, #dbe4ff 0%, #748ffc 36%, #4263eb 72%, #232c6b 100%)',
    artBg: 'radial-gradient(circle at 50% 32%, #fff9db 0%, #91a7ff 38%, #364fc7 74%, #141942 100%)',
    edgeColor: '#1b2259',
    accent: '#364fc7',
    foilTint: 'rgba(145, 180, 255, 0.48)',
  },
  fairy: {
    frameGrad: 'linear-gradient(135deg, #fff0f6 0%, #faa2c1 32%, #ffffff 54%, #d6336c 84%, #fcc2d7 100%)',
    bodyBg: 'linear-gradient(155deg, #ffdeeb 0%, #faa2c1 38%, #f06595 74%, #a61e4d 100%)',
    artBg: 'radial-gradient(circle at 50% 32%, #ffffff 0%, #ffdeeb 40%, #f06595 76%, #611232 100%)',
    edgeColor: '#75153a',
    accent: '#c2255c',
    foilTint: 'rgba(255, 168, 204, 0.46)',
  },
  normal: {
    frameGrad: 'linear-gradient(135deg, #f8f9fa 0%, #ced4da 32%, #ffffff 54%, #868e96 84%, #e9ecef 100%)',
    bodyBg: 'linear-gradient(155deg, #f8f9fa 0%, #e9ecef 38%, #ced4da 74%, #868e96 100%)',
    artBg: 'radial-gradient(circle at 50% 32%, #ffffff 0%, #e9ecef 42%, #adb5bd 78%, #343a40 100%)',
    edgeColor: '#495057',
    accent: '#495057',
    foilTint: 'rgba(240, 244, 255, 0.44)',
  },
};

const ALL_ELEMENTS: PokemonElement[] = [
  'grass',
  'fire',
  'water',
  'electric',
  'psychic',
  'ghost',
  'dragon',
  'fairy',
  'normal',
];

type CardCorner = 'tl' | 'tr' | 'bl' | 'br';

const CARD_CORNERS: { id: CardCorner; dir: -1 | 1; label: string }[] = [
  { id: 'tl', dir: -1, label: '左上角翻面' },
  { id: 'tr', dir: 1, label: '右上角翻面' },
  { id: 'bl', dir: -1, label: '左下角翻面' },
  { id: 'br', dir: 1, label: '右下角翻面' },
];

function computeCardHp(rarity: RarityTier, stage: GrowthStage): number {
  const rarityBase: Record<RarityTier, number> = {
    R: 70,
    SR: 90,
    SSR: 130,
  };
  const stageBonus = stage === 'adult' ? 80 : stage === 'teen' ? 40 : 0;
  return (rarityBase[rarity] ?? 70) + stageBonus;
}

export const PokedexCollectibleCard: React.FC<PokedexCollectibleCardProps> = ({
  species,
  stage,
  discovered,
  lang = 'zh',
  closing = false,
  swapDir = 0,
  swapSeq = 0,
  onSelectStage,
  onStepSpecies,
  onClose,
}) => {
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const meta = SPECIES_CATALOG[species];
  const cardTheme = ELEMENT_CARD_THEMES[meta.element] ?? ELEMENT_CARD_THEMES.normal;
  const isHoloRare = meta.rarity === 'SR' || meta.rarity === 'SSR';
  const isPrismatic = meta.rarity === 'SSR';

  const stages = useMemo<GrowthStage[]>(() => {
    if (meta.id === 'mew') return ['baby'];
    if (meta.evoLevels.adult === meta.evoLevels.teen) return ['baby', 'teen'];
    return ['baby', 'teen', 'adult'];
  }, [meta.id, meta.evoLevels.adult, meta.evoLevels.teen]);

  const activeStage: GrowthStage = stages.includes(stage) ? stage : 'baby';
  const stageTitle = discovered
    ? trStageName(lang, meta, activeStage)
    : '???';
  const typeLabelText = trTypeLabel(lang, meta.typeLabel);
  const speciesSummary = trSpeciesSummary(lang, meta);
  const stageDexNo = meta.stageDexNos[activeStage];
  const stageCode =
    activeStage === 'adult' ? 'STAGE 2' : activeStage === 'teen' ? 'STAGE 1' : 'BASIC';
  const stageLevel =
    activeStage === 'adult'
      ? meta.evoLevels.adult
      : activeStage === 'teen'
        ? meta.evoLevels.teen
        : 5;

  const metrics = useMemo(
    () => getPokemonPhysicalMetrics(species, activeStage),
    [species, activeStage],
  );
  const moves = useMemo(() => getSpeciesMoves(species).slice(0, 2), [species]);
  const hpVal = computeCardHp(meta.rarity, activeStage);

  const weaknessEl = useMemo(
    () => ALL_ELEMENTS.find((el) => getTypeMultiplier(el, meta.element) > 1.1) ?? null,
    [meta.element],
  );
  const resistEl = useMemo(
    () =>
      ALL_ELEMENTS.find((el) => el !== meta.element && getTypeMultiplier(el, meta.element) < 0.9) ??
      null,
    [meta.element],
  );

  const dexIdx = Math.max(0, POKEDEX_ORDER.indexOf(species));
  const dexRankNum = dexIdx + 1;
  const dexTotalNum = POKEDEX_ORDER.length;

  const [flipDeg, setFlipDeg] = useState(0);
  const [isFlipping, setIsFlipping] = useState(false);
  const [cryAnimKey, setCryAnimKey] = useState(0);
  const [isCrying, setIsCrying] = useState(false);
  const [shineBurst, setShineBurst] = useState(false);
  const [swapClass, setSwapClass] = useState<'is-swap-next' | 'is-swap-prev' | ''>('');
  const cardBoxRef = useRef<HTMLDivElement | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const cryTimerRef = useRef<number | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const swapTimerRef = useRef<number | null>(null);
  const swapRafRef = useRef<number | null>(null);
  const tiltRafRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<{ px: number; py: number } | null>(null);

  const isBackShowing = Math.abs(Math.round(flipDeg / 180)) % 2 === 1;

  // Preload all evolution stage sprites + adjacent Pokédex entries so switching has zero decode hitch!
  useEffect(() => {
    if (typeof Image === 'undefined') return;
    const urls = new Set<string>();
    for (const st of stages) {
      urls.add(meta.stageSprites[st].animated);
    }
    const prevSp = POKEDEX_ORDER[(dexIdx - 1 + dexTotalNum) % dexTotalNum];
    const nextSp = POKEDEX_ORDER[(dexIdx + 1) % dexTotalNum];
    if (prevSp) urls.add(SPECIES_CATALOG[prevSp].stageSprites.baby.animated);
    if (nextSp) urls.add(SPECIES_CATALOG[nextSp].stageSprites.baby.animated);
    urls.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, [dexIdx, dexTotalNum, meta.stageSprites, stages]);

  // Reset card to front face cleanly whenever switching cards
  useEffect(() => {
    setFlipDeg(0);
    setIsFlipping(false);
  }, [species, activeStage]);

  // Crisp pure-GPU directional swap glide when switching between evolution stages or Pokémon
  useEffect(() => {
    if (swapSeq <= 0 || swapDir === 0) return;
    setSwapClass('');
    if (swapTimerRef.current) window.clearTimeout(swapTimerRef.current);
    if (swapRafRef.current) window.cancelAnimationFrame(swapRafRef.current);
    const nextCls = swapDir < 0 ? 'is-swap-prev' : 'is-swap-next';
    swapRafRef.current = window.requestAnimationFrame(() => {
      swapRafRef.current = null;
      setSwapClass(nextCls);
      swapTimerRef.current = window.setTimeout(() => {
        swapTimerRef.current = null;
        setSwapClass('');
      }, 210);
    });
  }, [swapSeq, swapDir]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
      if (cryTimerRef.current) window.clearTimeout(cryTimerRef.current);
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      if (swapTimerRef.current) window.clearTimeout(swapTimerRef.current);
      if (swapRafRef.current) window.cancelAnimationFrame(swapRafRef.current);
      if (tiltRafRef.current) window.cancelAnimationFrame(tiltRafRef.current);
    };
  }, []);

  // Zero-React-Re-render rAF pointer tilt: writes pure GPU transform custom properties directly to DOM!
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardBoxRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    const py = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
    pendingPointerRef.current = { px, py };
    if (tiltRafRef.current !== null) return;
    tiltRafRef.current = window.requestAnimationFrame(() => {
      tiltRafRef.current = null;
      const target = cardBoxRef.current;
      const pt = pendingPointerRef.current;
      if (!target || !pt) return;
      const dx = pt.px - 0.5;
      const dy = pt.py - 0.5;
      const ry = (dx * 22).toFixed(2);
      const rx = (-dy * 18).toFixed(2);
      target.classList.add('is-interacting');
      target.style.setProperty('--card-rx', `${rx}deg`);
      target.style.setProperty('--card-ry', `${ry}deg`);
      target.style.setProperty('--foil-tx', `${(-dx * 110).toFixed(1)}px`);
      target.style.setProperty('--foil-ty', `${(-dy * 110).toFixed(1)}px`);
      target.style.setProperty('--glare-tx', `${(dx * 280).toFixed(1)}px`);
      target.style.setProperty('--glare-ty', `${(dy * 380).toFixed(1)}px`);
      target.style.setProperty('--stars-tx', `${(-dx * 26).toFixed(1)}px`);
      target.style.setProperty('--stars-ty', `${(-dy * 26).toFixed(1)}px`);
    });
  };

  const handlePointerLeave = () => {
    pendingPointerRef.current = null;
    if (tiltRafRef.current !== null) {
      window.cancelAnimationFrame(tiltRafRef.current);
      tiltRafRef.current = null;
    }
    const target = cardBoxRef.current;
    if (!target) return;
    target.classList.remove('is-interacting');
    target.style.setProperty('--card-rx', '2.2deg');
    target.style.setProperty('--card-ry', '-3.8deg');
    target.style.setProperty('--foil-tx', '0px');
    target.style.setProperty('--foil-ty', '0px');
    target.style.setProperty('--glare-tx', '-44px');
    target.style.setProperty('--glare-ty', '-76px');
    target.style.setProperty('--stars-tx', '0px');
    target.style.setProperty('--stars-ty', '0px');
  };

  const triggerPokemonCry = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    if (discovered) {
      sound.playCry(getPokemonCryId(species, stageLevel));
    } else {
      sound.play('cursor');
    }
    setCryAnimKey((k) => k + 1);
    setIsCrying(false);
    setShineBurst(false);
    window.requestAnimationFrame(() => {
      setIsCrying(true);
      setShineBurst(true);
    });
    if (cryTimerRef.current) window.clearTimeout(cryTimerRef.current);
    cryTimerRef.current = window.setTimeout(() => setIsCrying(false), 450);
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setShineBurst(false), 540);
  };

  const triggerCornerFlip = (dir: -1 | 1, e?: React.MouseEvent) => {
    e?.stopPropagation();
    sound.play('cursor');
    setIsFlipping(true);
    setFlipDeg((prev) => prev + dir * 180);
    if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    flipTimerRef.current = window.setTimeout(() => setIsFlipping(false), 440);
  };

  // Space / F shortcut flips card front/back cleanly
  useEffect(() => {
    if (closing) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        e.stopPropagation();
        sound.play('cursor');
        setIsFlipping(true);
        setFlipDeg((prev) => prev + 180);
        if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = window.setTimeout(() => setIsFlipping(false), 440);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [closing]);

  const renderCornerFlipZones = () =>
    CARD_CORNERS.map((corner) => (
      <button
        key={corner.id}
        type="button"
        className={`tcg-corner-flip is-${corner.id}`}
        onClick={(e) => triggerCornerFlip(corner.dir, e)}
        aria-label={l(corner.label, 'Flip Card', 'カードを裏返す')}
        title={l('点击角落翻面', 'Click corner to flip', '角をクリックして裏返す')}
      />
    ));

  return (
    <div
      className={`collectible-card-dock ${closing ? 'is-exiting' : 'is-entering'}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="poke-tcg-scaler">
        <div className={`poke-tcg-swap-wrap ${swapClass}`}>
          <div
            ref={cardBoxRef}
            className={`poke-tcg-scene ${isFlipping ? 'is-flipping' : ''}`}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            style={
              {
                '--card-flip-deg': `${flipDeg}deg`,
                '--card-frame': cardTheme.frameGrad,
                '--card-body': cardTheme.bodyBg,
                '--card-art-bg': cardTheme.artBg,
                '--card-edge': cardTheme.edgeColor,
                '--card-accent': cardTheme.accent,
                '--card-foil-tint': cardTheme.foilTint,
              } as React.CSSProperties
            }
          >
            <div
              className={`poke-tcg-rotator ${isPrismatic ? 'is-prismatic' : isHoloRare ? 'is-holo-rare' : ''} ${shineBurst ? 'is-shine-burst' : ''}`}
            >
              {/* ==================== PHYSICAL FRONT FACE ==================== */}
              <div className={`poke-tcg-face poke-tcg-front ${isBackShowing ? 'is-hidden-face' : ''}`}>
                {/* Metallic Foil Rim + Embossed Cardstock Inner Body */}
                <div className="tcg-inner-stock">
                  {/* Top Header Row: Stage Badge + Name + HP + Element Orb */}
                  <div className="tcg-header-row">
                    <div className="tcg-title-group">
                      <span className={`tcg-stage-chip is-${activeStage}`}>{stageCode}</span>
                      <div className="tcg-name-stack">
                        <strong className="tcg-mon-name">{stageTitle}</strong>
                        <span className="tcg-mon-en">{discovered ? meta.english : 'MYSTERY'}</span>
                      </div>
                    </div>
                    <div className="tcg-hp-orb">
                      <span className="tcg-hp-label">HP</span>
                      <strong className="tcg-hp-val">{discovered ? hpVal : '??'}</strong>
                      <span
                        className="tcg-energy-medallion"
                        style={{ backgroundColor: meta.typeColor }}
                        title={typeLabelText}
                      >
                        <PixelIcon name={meta.typeIcon} size={16} />
                      </span>
                    </div>
                  </div>

                  {/* Gold-Beveled Holographic Artwork Window — Click Center Pokémon to Play Cry! */}
                  <div className={`tcg-art-bevel ${discovered ? '' : 'is-mystery'}`}>
                    <div
                      className="tcg-art-stage"
                      onClick={triggerPokemonCry}
                      role="button"
                      tabIndex={0}
                      title={
                        discovered
                          ? l(`点击「${stageTitle}」听叫声`, `Tap ${stageTitle} to hear cry`, `「${stageTitle}」タップで鳴き声`)
                          : l('尚未收录的神秘精灵', 'Undiscovered Pokémon', '未発見のポケモン')
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          triggerPokemonCry(e);
                        }
                      }}
                    >
                      <span className="tcg-art-halo" aria-hidden="true" />
                      <span className="tcg-art-grid-pattern" aria-hidden="true" />
                      <span className="tcg-art-holo-stars" aria-hidden="true" />
                      {cryAnimKey > 0 && (
                        <span key={cryAnimKey} className="tcg-cry-wave" aria-hidden="true" />
                      )}
                      <img
                        src={meta.stageSprites[activeStage].animated}
                        alt={stageTitle}
                        className={`tcg-art-sprite ${discovered ? '' : 'is-silhouette'} ${isCrying ? 'is-crying' : ''}`}
                        decoding="async"
                        draggable={false}
                      />
                    {!discovered && (
                      <span className="tcg-mystery-q" aria-hidden="true">?</span>
                    )}
                    <span className={`tcg-rarity-foil r-${meta.rarity}`}>
                      {meta.rarity}
                      {isPrismatic ? ' ★' : ''}
                    </span>
                    <span className="tcg-art-dex-stamp">{stageDexNo}</span>
                  </div>
                </div>

                {/* Metallic Physical Spec Ribbon */}
                <div className="tcg-spec-ribbon">
                  <span>{stageDexNo}</span>
                  <span>·</span>
                  <span>{l(`${meta.typeLabel}宝可梦`, `${typeLabelText} Pokémon`, `${typeLabelText}ポケモン`)}</span>
                  <span>·</span>
                  <span>{l('身高', 'HT', '高さ')} {discovered ? `${metrics.heightM}m` : '?.?m'}</span>
                  <span>·</span>
                  <span>{l('体重', 'WT', '重さ')} {discovered ? `${metrics.weightKg}kg` : '?.?kg'}</span>
                </div>

                {/* Signature Trait + Authentic Moves */}
                <div className="tcg-body-panel">
                  <div className="tcg-trait-banner">
                    <span className="tcg-trait-tag">{l('特性', 'Trait', '特性')}</span>
                    <span className="tcg-trait-text">
                      {discovered
                        ? speciesSummary.trait
                        : l('未知生态习性 · 捕获后解锁档案', 'Unknown trait · Catch to unlock', '生態不明・捕獲で解放')}
                    </span>
                  </div>

                  <div className="tcg-moves-list">
                    {moves.map((mv, idx) => {
                      const moveCol = ELEMENT_COLORS[mv.element] ?? meta.typeColor;
                      const energyPips = mv.power >= 65 ? 2 : 1;
                      const mvName = trMoveName(lang, mv.id, mv.name);
                      const mvTypeText = trTypeLabel(lang, ELEMENT_LABELS[mv.element]);
                      const mvDesc =
                        lang === 'zh'
                          ? mv.description
                          : mv.kind === 'heal'
                            ? l('', `Restores user's HP during battle.`, 'バトル中に自分のHPを回復する。')
                            : mv.kind === 'buff_atk'
                              ? l('', `Raises Attack power sharply.`, '自分の攻撃力を大きく上げる。')
                              : mv.kind === 'buff_def'
                                ? l('', `Raises Defense to endure hits.`, '自分の防御力を上げて守りを固める。')
                                : l(
                                    '',
                                    `${mvTypeText}-type attack · Power ${mv.power}${mv.bonusCoins ? ' · Bonus Coins' : ''}`,
                                    `${mvTypeText}タイプの攻撃・威力 ${mv.power}${mv.bonusCoins ? '・コイン獲得' : ''}`,
                                  );
                      return (
                        <div key={mv.id} className="tcg-move-row">
                          <div className="tcg-move-cost">
                            {Array.from({ length: energyPips }).map((_, pi) => (
                              <span
                                key={pi}
                                className="tcg-pip"
                                style={{ backgroundColor: pi === 0 ? moveCol : '#adb5bd' }}
                              />
                            ))}
                          </div>
                          <div className="tcg-move-info">
                            <strong>
                              {discovered
                                ? mvName
                                : idx === 0
                                  ? l('神秘招式 I', 'Mystery Move I', '謎の技 I')
                                  : l('神秘招式 II', 'Mystery Move II', '謎の技 II')}
                            </strong>
                            <small>
                              {discovered
                                ? mvDesc
                                : l('待图鉴收录后揭示招式详情', 'Register in Pokédex to reveal', '図鑑登録で詳細が解放')}
                            </small>
                          </div>
                          <span className="tcg-move-pwr">
                            {discovered
                              ? mv.power > 0
                                ? `${mv.power + (activeStage === 'adult' ? 25 : activeStage === 'teen' ? 10 : 0)}`
                                : l('辅助', 'Status', '変化')
                              : '--'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Weakness / Resistance / Retreat Footer */}
                <div className="tcg-stats-footer">
                  <div className="tcg-stat-cell">
                    <em>{l('弱点', 'Weakness', '弱点')}</em>
                    {weaknessEl ? (
                      <span className="tcg-el-chip" style={{ backgroundColor: ELEMENT_COLORS[weaknessEl] }}>
                        {trTypeLabel(lang, ELEMENT_LABELS[weaknessEl])} ×2
                      </span>
                    ) : (
                      <span>{l('无', 'None', 'なし')}</span>
                    )}
                  </div>
                  <div className="tcg-stat-cell">
                    <em>{l('抵抗', 'Resist', '抵抗力')}</em>
                    {resistEl ? (
                      <span className="tcg-el-chip" style={{ backgroundColor: ELEMENT_COLORS[resistEl] }}>
                        {trTypeLabel(lang, ELEMENT_LABELS[resistEl])} -30
                      </span>
                    ) : (
                      <span>{l('无', 'None', 'なし')}</span>
                    )}
                  </div>
                  <div className="tcg-stat-cell">
                    <em>{l('撤退', 'Retreat', 'にげる')}</em>
                    <span className="tcg-retreat-stars">
                      {activeStage === 'adult' ? '★★' : '★'}
                    </span>
                  </div>
                </div>

                {/* Flavor Lore & Foil Collector Edition Serial */}
                <p className="tcg-flavor-note">
                  {discovered
                    ? speciesSummary.description
                    : l(
                        '在 3D 野外或市场盲盒中邂逅它，点亮这张专属全息珍藏闪卡！',
                        'Encounter it in the 3D Wilds or Mystery Box to illuminate this holographic collector card!',
                        '3D原野やガチャで出会い、このホログラムカードを開放しよう！',
                      )}
                </p>
                <div className="tcg-serial-bar">
                  <span>POKé POCKET · {isPrismatic ? 'PRISM HOLO' : 'COLLECTOR'}</span>
                  <span>
                    {String(dexRankNum).padStart(3, '0')}/{String(dexTotalNum).padStart(3, '0')} ★
                  </span>
                </div>
              </div>

              {/* Dynamic Holographic Foil & Specular Glare Overlays (pure GPU composite!) */}
              <div className="tcg-holo-foil" aria-hidden="true" />
              <div className="tcg-specular-glare" aria-hidden="true" />

              {/* Four Interactive Corner Flip Hit-Zones */}
              {renderCornerFlipZones()}
            </div>

            {/* ==================== PHYSICAL EMBOSSED BACK FACE ==================== */}
            <div className={`poke-tcg-face poke-tcg-back ${!isBackShowing ? 'is-hidden-face' : ''}`}>
              <div className="tcg-back-border">
                <div className="tcg-back-inner">
                  <div className="tcg-back-rays" aria-hidden="true" />
                  <div className="tcg-back-title-top">POKé POCKET</div>
                  <div className="tcg-back-ball" aria-hidden="true">
                    <span className="tcg-ball-top" />
                    <span className="tcg-ball-band" />
                    <span className="tcg-ball-core" />
                  </div>
                  <div className="tcg-back-title-bot">COLLECTOR EDITION</div>
                </div>
              </div>
              <div className="tcg-specular-glare" aria-hidden="true" />

              {/* Four Interactive Corner Flip Hit-Zones on Back Face Too */}
              {renderCornerFlipZones()}
            </div>
          </div>
        </div>
        </div>

        {/* Sleek In-Place Card Switcher Dock (Evolution Stages + Prev/Next Species + Flip/Close) */}
        <div className="tcg-card-controls" role="toolbar" aria-label={l('珍藏卡切换控制', 'Card Controls', 'カード操作')}>
          {stages.length > 1 && onSelectStage && (
            <div className="tcg-stage-pills" role="tablist" aria-label={l('进化阶段卡片', 'Evolution Stages', '進化段階カード')}>
              {stages.map((st) => {
                const isCur = st === activeStage;
                const label = discovered
                  ? trStageName(lang, meta, st)
                  : st === 'baby'
                    ? l('初始', 'Basic', '初期')
                    : st === 'teen'
                      ? l('一阶', 'Stage 1', '1進化')
                      : l('终阶', 'Final', '最終');
                return (
                  <button
                    key={st}
                    type="button"
                    role="tab"
                    aria-selected={isCur}
                    className={`tcg-stage-pill ${isCur ? 'is-active' : ''}`}
                    onClick={() => onSelectStage(st)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="tcg-nav-row">
            {onStepSpecies && (
              <button
                type="button"
                className="tcg-ctrl-btn"
                onClick={() => onStepSpecies(-1)}
                title={l('上一只宝可梦（键盘 ←）', 'Previous Pokémon (←)', '前のポケモン (←)')}
              >
                ‹ {l('上一只', 'Prev', '前へ')}
              </button>
            )}
            <button
              type="button"
              className="tcg-ctrl-btn"
              onClick={(e) => triggerCornerFlip(1, e)}
              title={l('翻转卡面（快捷键 F）', 'Flip Card (F)', '裏返す (F)')}
            >
              {l('翻面', 'Flip', '裏返す')}
            </button>
            {onClose && (
              <button
                type="button"
                className="tcg-ctrl-btn is-close"
                onClick={onClose}
                title={l('收起珍藏卡（Esc）', 'Close Card (Esc)', 'カードを閉じる (Esc)')}
              >
                {l('收起', 'Close', '閉じる')}
              </button>
            )}
            {onStepSpecies && (
              <button
                type="button"
                className="tcg-ctrl-btn"
                onClick={() => onStepSpecies(1)}
                title={l('下一只宝可梦（键盘 →）', 'Next Pokémon (→)', '次のポケモン (→)')}
              >
                {l('下一只', 'Next', '次へ')} ›
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
