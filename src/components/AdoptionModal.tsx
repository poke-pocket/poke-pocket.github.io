import React, { useState } from 'react';
import {
  FOOD_CATALOG,
  SPECIES_CATALOG,
  getPokemonCryId,
  pickRandomPetName,
} from '../data/catalog';
import type { SpeciesId } from '../types/pet';
import { type AppLang, trTypeLabel } from '../data/i18n';
import { trItemLabel, trSpeciesName, trSpeciesSummary, trStageName } from '../data/i18nGame';
import { sound } from '../utils/sound';
import { PixelIcon, PixelItemImg, PixelPetSprite } from './PixelSprite';
import '../styles/hub/120-hub-i18n.css';

const STARTER_LIST: SpeciesId[] = ['bulbasaur', 'charmander', 'squirtle', 'pikachu'];

interface AdoptionModalProps {
  lang?: AppLang;
  onChangeLang?: (lang: AppLang) => void;
  isFirstPet: boolean;
  onClose?: () => void;
  onAdopt: (species: SpeciesId, name: string) => void;
}

export const AdoptionModal: React.FC<AdoptionModalProps> = ({
  lang = 'zh',
  onChangeLang,
  isFirstPet,
  onClose,
  onAdopt,
}) => {
  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const [species, setSpecies] = useState<SpeciesId>('pikachu');
  const [name, setName] = useState(() => trSpeciesName(lang, SPECIES_CATALOG.pikachu.defaultName));
  const [step, setStep] = useState<'pick' | 'hatch'>('pick');
  const [taps, setTaps] = useState(0);
  const [shaking, setShaking] = useState(false);

  const selectedMeta = SPECIES_CATALOG[species];
  const selectedNameLoc = trSpeciesName(lang, selectedMeta.title);
  const selectedSummary = trSpeciesSummary(lang, selectedMeta);
  const favFood = FOOD_CATALOG.find((f) => f.id === selectedMeta.favoriteFood);
  const favFoodName = favFood ? trItemLabel(lang, favFood.name, favFood.itemSprite, favFood.id) : '';

  const handleSelectSpecies = (id: SpeciesId) => {
    sound.play('cursor');
    sound.playCry(getPokemonCryId(id, 5));
    setSpecies(id);
    setName(trSpeciesName(lang, SPECIES_CATALOG[id].defaultName));
  };

  const handleRandomName = () => {
    sound.play('cursor');
    const picked = pickRandomPetName(species, [name]);
    setName(lang === 'zh' ? picked : trSpeciesName(lang, selectedMeta.defaultName));
  };

  const handlePokeballTap = () => {
    const next = taps + 1;
    setShaking(true);
    window.setTimeout(() => setShaking(false), 260);
    if (next < 3) {
      sound.play('confirm');
      setTaps(next);
    } else {
      sound.play('hatch');
      window.setTimeout(() => sound.playCry(getPokemonCryId(species, 5)), 320);
      setTaps(3);
      window.setTimeout(() => {
        onAdopt(species, name.trim() || selectedNameLoc);
      }, 650);
    }
  };

  const displayPetName = name.trim() || selectedNameLoc;
  // Final stage may be a shiny/awakened variant of the teen form (e.g. Pikachu → Raichu → Shiny Raichu).
  const adultZh = selectedMeta.stageNames.adult;
  const adultStageLabel =
    lang !== 'zh' && adultZh.startsWith('闪光') && selectedMeta.stageDexNos.adult === selectedMeta.stageDexNos.teen
      ? `${lang === 'ja' ? 'ひかる' : 'Shiny '}${trStageName(lang, selectedMeta, 'teen')}`
      : trStageName(lang, selectedMeta, 'adult');

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="pixel-modal">
        <div className="modal-header">
          <h2 className="inline-icon-row">
            <PixelItemImg src="/sprites/items/poke-ball.png" size={24} />
            <span>
              {isFirstPet
                ? l('大木研究所 · 选择初始搭档宝可梦', "Oak's Lab · Choose Your Starter Pokémon", 'オーキド研究所・最初のパートナー選択')
                : l('收服新的同行宝可梦', 'Adopt a New Partner Pokémon', '新しいパートナーを迎える')}
            </span>
          </h2>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {onChangeLang && (
              <button
                type="button"
                className="adopt-lang-btn"
                aria-label={l('切换界面语言', 'Switch language', '言語を切り替え')}
                onClick={() => {
                  const nextLang: AppLang = lang === 'zh' ? 'en' : lang === 'en' ? 'ja' : 'zh';
                  onChangeLang(nextLang);
                  if (name === trSpeciesName(lang, selectedMeta.defaultName) || name === selectedMeta.defaultName) {
                    setName(trSpeciesName(nextLang, selectedMeta.defaultName));
                  }
                }}
              >
                {lang === 'zh' ? '中文' : lang === 'en' ? 'EN' : '日本語'}
              </button>
            )}
            {!isFirstPet && onClose && (
              <button type="button" className="modal-close-btn" onClick={onClose}>
                ✕
              </button>
            )}
          </div>
        </div>

        {step === 'pick' ? (
          <>
            <p className="modal-subtitle">
              {l(
                '挑选你的初始搭档宝可梦！后续还能去「宝可梦市场」买盲盒抽卡收集全图鉴（共 12 系）！',
                'Pick your starter partner Pokémon! Catch wild Pokémon in 3D or pull gacha boxes later to complete the Pokédex!',
                '最初のパートナーを選ぼう！3D冒険での捕獲やショップガチャで図鑑をコンプリートしよう！',
              )}
            </p>

            <div className="species-grid">
              {STARTER_LIST.map((id) => {
                const meta = SPECIES_CATALOG[id];
                const active = species === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`species-card ${active ? 'is-active' : ''}`}
                    onClick={() => handleSelectSpecies(id)}
                  >
                    <span className="dex-mini">{meta.dexNo}</span>
                    <PixelPetSprite species={id} stage="baby" size={74} />
                    <strong>{trSpeciesName(lang, meta.title)}</strong>
                    <span
                      className="poke-type-pill"
                      style={{ backgroundColor: meta.typeColor }}
                    >
                      <PixelIcon name={meta.typeIcon} size={10} />
                      <span>{trTypeLabel(lang, meta.typeLabel)}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="selected-species-box">
              <div className="selected-preview">
                <PixelPetSprite species={species} stage="baby" size={88} />
              </div>
              <div className="selected-info">
                <div className="info-title">
                  <strong>{selectedNameLoc}</strong>
                  <span className="tag-pill">
                    {selectedMeta.dexNo} {selectedMeta.english}
                  </span>
                </div>
                <p>{selectedSummary.description}</p>
                <div className="fav-line">
                  {l('进化路线：', 'Evolution: ', '進化ルート：')}
                  {trStageName(lang, selectedMeta, 'baby')} → {trStageName(lang, selectedMeta, 'teen')} →{' '}
                  {adultStageLabel} · {l('最爱：', 'Fav: ', '好物：')}
                  <span>{favFoodName}</span>
                </div>
                <div className="name-input-row">
                  <label htmlFor="pet-name-input">{l('搭档昵称', 'Nickname', 'ニックネーム')}</label>
                  <input
                    id="pet-name-input"
                    type="text"
                    maxLength={12}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={l('输入昵称...', 'Enter nickname...', '名前を入力...')}
                  />
                  <button
                    type="button"
                    className="pixel-btn secondary inline-icon-btn"
                    onClick={handleRandomName}
                  >
                    <PixelIcon name="dice" size={14} />
                    <span>{l('随机', 'Random', 'ランダム')}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="pixel-btn primary large"
                onClick={() => {
                  sound.play('confirm');
                  setStep('hatch');
                }}
              >
                {l('拿起精灵球 → 召唤宝可梦！', 'Grab Poké Ball → Summon Partner!', 'ボールを手に取る → パートナー召喚！')}
              </button>
            </div>
          </>
        ) : (
          <div className="hatch-stage">
            <p className="hatch-tip">
              {taps < 3
                ? l(
                    `点击摇晃的精灵球召唤「${displayPetName}」！（还需点击 ${3 - taps} 次）`,
                    `Tap the shaking Poké Ball to summon ${displayPetName}! (${3 - taps} taps left)`,
                    `揺れるボールをタップして「${displayPetName}」を召喚！（あと ${3 - taps} 回）`,
                  )
                : l(`出来吧！「${displayPetName}」！`, `Go! ${displayPetName}!`, `出てこい！「${displayPetName}」！`)}
            </p>

            <button
              type="button"
              className={`pixel-egg-btn ${shaking ? 'is-shaking' : ''}`}
              onClick={handlePokeballTap}
              disabled={taps >= 3}
            >
              {taps < 3 ? (
                <PixelItemImg src="/sprites/items/poke-ball.png" size={96} />
              ) : (
                <div className="hatched-reveal">
                  <PixelPetSprite species={species} stage="baby" size={112} />
                </div>
              )}
            </button>

            <div className="hatch-dots">
              {[0, 1, 2].map((i) => (
                <span key={i} className={`hatch-dot ${taps > i ? 'done' : ''}`} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
