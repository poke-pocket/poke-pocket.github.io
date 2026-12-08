import {
  SURVIVOR_SKILLS,
  type PokemonType18,
  type SurvivorSkillId,
  type SurvivorSkillMeta,
} from '../../../src/data/survivorsTactics';
import type { WorldDestructionRecoverySpeed } from '../../../src/world3d/worldDestructionState3D';
import {
  DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D,
  type SkillEffectIntensityConfig3D,
} from '../../../src/world3d/worldSkillInteraction3D';
import {
  DEFAULT_MAX_VFX_ORBS,
  getSkillPersistentDurationSec3D,
} from '../../../src/world3d/physicalSkillVfx3D';
import {
  resolveMoveStyleProfile3D,
  resolveSkillEntityLabelsZh,
} from '../../../src/world3d/moveVisualSignature3D';
import {
  COMBAT_LAB_BIOME_OPTIONS,
  COMBAT_LAB_FEATURED_SKILL_IDS,
  DEFAULT_COMBAT_LAB_SEED,
  type CombatLabBiomeChoice,
  type CombatLabComboId,
  type CombatLabController,
  type CombatLabTelemetry,
} from './combatDestructionShowcase';

export interface CombatLabPanelHandle {
  element: HTMLElement;
  attachController: (controller: CombatLabController | null) => void;
  updateTelemetry: (t: CombatLabTelemetry) => void;
  setVisible: (visible: boolean) => void;
  getSelectedSkillId: () => SurvivorSkillId;
  isClickToCastEnabled: () => boolean;
  getWorldOptions: () => { biome: CombatLabBiomeChoice; seed: { ox: number; oz: number } | null };
}

type LabTabId = 'skills' | 'combos' | 'world';

const COMBO_BUTTONS: readonly { id: CombatLabComboId; label: string; tip: string }[] = [
  { id: 'tunnel_bore', label: '🔦⛰️ 穿山隧道（加农光炮打穿山体）', tip: '自动瞄准附近山坡发射「加农光炮」，打穿真实可步入的 3D 隧道' },
  { id: 'fire_tornado', label: '🌪️🔥 火龙卷（喷射火焰 + 龙卷风）', tip: '密林坡地先放「喷射火焰」，再放持续 5.5s 强吸力「龙卷风」卷起火龙卷' },
  { id: 'steam_burst', label: '💨 蒸汽爆裂（水炮 + 喷射火焰）', tip: '「水炮」与「喷射火焰」粒子对撞瞬间汽化' },
  { id: 'frost_shatter', label: '❄️🥊 冰脆碎岩（急冻光线 + 近身战）', tip: '先用「急冻光线」冻脆巨石，再用「近身战」触发 ×1.55 粉碎' },
  { id: 'wet_shock', label: '💧⚡ 湿地感电（水炮 + 十万伏特）', tip: '「水炮」浸湿地表，再用「十万伏特」连锁跳电' },
  { id: 'quake_water', label: '⛰️🌊 地震断层（板块起伏 + 渗水）', tip: '低洼水岸连环「地震」：随机板块抬升沉降 + 锯齿断层引水' },
];

const RECOVERY_MODES: readonly { id: WorldDestructionRecoverySpeed; label: string }[] = [
  { id: 'slow', label: '缓慢' },
  { id: 'normal', label: '标准' },
  { id: 'fast', label: '快速' },
  { id: 'permanent', label: '永久' },
];

type SkillFilterId = 'featured' | 'status' | PokemonType18;

const SKILL_TYPE_FILTERS: readonly { id: SkillFilterId; label: string; color?: string }[] = [
  { id: 'featured', label: '精选' },
  { id: 'status', label: '变化', color: '#74c0fc' },
  { id: 'fire', label: '火', color: '#ff6b24' },
  { id: 'water', label: '水', color: '#228be6' },
  { id: 'grass', label: '草', color: '#40c057' },
  { id: 'electric', label: '电', color: '#fcc419' },
  { id: 'ice', label: '冰', color: '#22b8cf' },
  { id: 'ground', label: '地', color: '#d98a3c' },
  { id: 'rock', label: '岩', color: '#a68a64' },
  { id: 'flying', label: '飞', color: '#74c0fc' },
  { id: 'poison', label: '毒', color: '#ae3ec9' },
  { id: 'bug', label: '虫', color: '#82c91e' },
  { id: 'ghost', label: '幽', color: '#7950f2' },
  { id: 'dark', label: '恶', color: '#c92a6a' },
  { id: 'psychic', label: '超', color: '#f06595' },
  { id: 'dragon', label: '龙', color: '#4c6ef5' },
  { id: 'steel', label: '钢', color: '#94a3b8' },
  { id: 'fairy', label: '妖', color: '#f783ac' },
  { id: 'fighting', label: '格', color: '#e03131' },
  { id: 'normal', label: '般', color: '#ced4da' },
];

const FEATURED_SET = new Set<string>(COMBAT_LAB_FEATURED_SKILL_IDS);
const ICONIC_STATUS_SET = new Set<string>([
  'rain_dance',
  'sunny_day',
  'sandstorm',
  'snowscape',
  'hail',
  'swords_dance',
  'dragon_dance',
  'calm_mind',
  'nasty_plot',
  'protect',
  'light_screen',
  'reflect',
  'iron_defense',
  'heal_bell',
  'synthesis',
  'recover',
  'roost',
  'will_o_wisp',
  'thunder_wave',
  'toxic',
  'tailwind',
]);
const SEARCH_ALIAS_MAP: Record<string, string[]> = {
  '祈雨': ['求雨', 'rain_dance'],
  '放晴': ['大晴天', 'sunny_day'],
  '下雪': ['雪景', '冰雹', 'snowscape', 'hail'],
  '龙舞': ['龙之舞', 'dragon_dance'],
  '铁壁': ['iron_defense'],
};
const ALL_DEX_MOVES: SurvivorSkillMeta[] = Object.values(SURVIVOR_SKILLS).sort((a, b) => {
  const aIconic = ICONIC_STATUS_SET.has(a.id) ? 1 : 0;
  const bIconic = ICONIC_STATUS_SET.has(b.id) ? 1 : 0;
  const aStyle = resolveMoveStyleProfile3D(a).subStyle !== 'default' ? 1 : 0;
  const bStyle = resolveMoveStyleProfile3D(b).subStyle !== 'default' ? 1 : 0;
  const aFeat = FEATURED_SET.has(a.id) ? 1 : 0;
  const bFeat = FEATURED_SET.has(b.id) ? 1 : 0;
  if (aFeat !== bFeat) return bFeat - aFeat;
  if (aIconic !== bIconic) return bIconic - aIconic;
  if (aStyle !== bStyle) return bStyle - aStyle;
  return (b.rawPower || 0) - (a.rawPower || 0);
});

const FEATURED_MOVES: SurvivorSkillMeta[] = COMBAT_LAB_FEATURED_SKILL_IDS
  .map((id) => SURVIVOR_SKILLS[id])
  .filter((s): s is SurvivorSkillMeta => Boolean(s));

const VALID_TABS = new Set<LabTabId>(['skills', 'combos', 'world']);
const VALID_FILTERS = new Set<SkillFilterId>(SKILL_TYPE_FILTERS.map((f) => f.id));
const VALID_BIOMES = new Set<CombatLabBiomeChoice>(COMBAT_LAB_BIOME_OPTIONS.map((b) => b.id));
const VALID_RECOVERY = new Set<WorldDestructionRecoverySpeed>(RECOVERY_MODES.map((r) => r.id));

const INTENSITY_URL_KEYS: readonly {
  param: string;
  key: keyof SkillEffectIntensityConfig3D;
  min: number;
}[] = [
  { param: 'terrain', key: 'terrainIntensity', min: 0 },
  { param: 'scale', key: 'scaleMultiplier', min: 0.1 },
  { param: 'particle', key: 'particleIntensity', min: 0 },
  { param: 'weather', key: 'weatherIntensity', min: 0 },
  { param: 'prop', key: 'propDamageMultiplier', min: 0 },
  { param: 'charge', key: 'chargeMultiplier', min: 0.1 },
  { param: 'ecount', key: 'entityCountMultiplier', min: 0.1 },
  { param: 'edensity', key: 'entityDensityMultiplier', min: 0.2 },
  { param: 'esize', key: 'entitySizeMultiplier', min: 0.2 },
];

const COMBAT_LAB_URL_PARAM_KEYS = [
  'skill',
  'filter',
  'q',
  'tab',
  'aim',
  'collapsed',
  'drawer',
  'biome',
  'seed',
  'rec',
  'maxOrbs',
  ...INTENSITY_URL_KEYS.map((e) => e.param),
] as const;

export interface CombatLabUrlState {
  skill: SurvivorSkillId;
  filter: SkillFilterId;
  q: string;
  tab: LabTabId;
  aim: boolean;
  collapsed: boolean;
  drawer: boolean;
  biome: CombatLabBiomeChoice;
  seed: { ox: number; oz: number } | null;
  rec: WorldDestructionRecoverySpeed;
  maxOrbs: number;
  effectConfig: SkillEffectIntensityConfig3D;
}

function formatCompactNumber(v: number): string {
  const rounded = Math.round(v * 100) / 100;
  return String(rounded);
}

function isDefaultSeed(seed: { ox: number; oz: number } | null): boolean {
  return !seed || (seed.ox === DEFAULT_COMBAT_LAB_SEED.ox && seed.oz === DEFAULT_COMBAT_LAB_SEED.oz);
}

export function parseCombatLabUrlState(search: string | URLSearchParams): CombatLabUrlState {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;

  const rawSkill = params.get('skill');
  const skill: SurvivorSkillId =
    rawSkill && Object.prototype.hasOwnProperty.call(SURVIVOR_SKILLS, rawSkill)
      ? (rawSkill as SurvivorSkillId)
      : 'earthquake';

  const rawFilter = params.get('filter') as SkillFilterId | null;
  const filter: SkillFilterId = rawFilter && VALID_FILTERS.has(rawFilter) ? rawFilter : 'featured';

  const q = (params.get('q') ?? '').slice(0, 64);

  const rawTab = params.get('tab') as LabTabId | null;
  const tab: LabTabId = rawTab && VALID_TABS.has(rawTab) ? rawTab : 'skills';

  const rawAim = params.get('aim');
  const aim = rawAim !== '0' && rawAim !== 'false';

  const rawCollapsed = params.get('collapsed');
  const collapsed = rawCollapsed === '1' || rawCollapsed === 'true';

  const rawDrawer = params.get('drawer');
  const drawer = rawDrawer !== '0' && rawDrawer !== 'false';

  const rawBiome = params.get('biome') as CombatLabBiomeChoice | null;
  const biome: CombatLabBiomeChoice = rawBiome && VALID_BIOMES.has(rawBiome) ? rawBiome : 'auto';

  let seed: { ox: number; oz: number } | null = null;
  const rawSeed = params.get('seed');
  if (rawSeed) {
    const parts = rawSeed.split(',');
    if (parts.length === 2) {
      const ox = Number(parts[0]);
      const oz = Number(parts[1]);
      if (Number.isFinite(ox) && Number.isFinite(oz) && Math.abs(ox) < 1000000 && Math.abs(oz) < 1000000) {
        seed = { ox: Math.trunc(ox), oz: Math.trunc(oz) };
      }
    }
  }

  const rawRec = params.get('rec') as WorldDestructionRecoverySpeed | null;
  const rec: WorldDestructionRecoverySpeed = rawRec && VALID_RECOVERY.has(rawRec) ? rawRec : 'normal';

  const rawMaxOrbs = params.get('maxOrbs');
  const parsedMaxOrbs = rawMaxOrbs !== null && rawMaxOrbs !== '' ? Number(rawMaxOrbs) : NaN;
  const maxOrbs =
    Number.isFinite(parsedMaxOrbs) && parsedMaxOrbs >= 40 && parsedMaxOrbs <= 2000
      ? Math.round(parsedMaxOrbs)
      : DEFAULT_MAX_VFX_ORBS;

  const effectConfig: SkillEffectIntensityConfig3D = { ...DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D };
  for (const entry of INTENSITY_URL_KEYS) {
    const raw = params.get(entry.param);
    if (raw === null || raw === '') continue;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= entry.min) {
      effectConfig[entry.key] = Math.round(parsed * 100) / 100;
    }
  }

  return {
    skill,
    filter,
    q,
    tab,
    aim,
    collapsed,
    drawer,
    biome,
    seed,
    rec,
    maxOrbs,
    effectConfig,
  };
}

export function applyCombatLabUrlStateToParams(params: URLSearchParams, state: CombatLabUrlState): void {
  const setOrDelete = (key: string, value: string | null) => {
    if (value === null || value === '') params.delete(key);
    else params.set(key, value);
  };

  setOrDelete('skill', state.skill !== 'earthquake' ? state.skill : null);
  setOrDelete('filter', state.filter !== 'featured' ? state.filter : null);
  const trimmedQ = state.q.trim();
  setOrDelete('q', trimmedQ ? trimmedQ : null);
  setOrDelete('tab', state.tab !== 'skills' ? state.tab : null);
  setOrDelete('aim', !state.aim ? '0' : null);
  setOrDelete('collapsed', state.collapsed ? '1' : null);
  setOrDelete('drawer', !state.drawer ? '0' : null);
  setOrDelete('biome', state.biome !== 'auto' ? state.biome : null);
  setOrDelete('seed', !isDefaultSeed(state.seed) && state.seed ? `${state.seed.ox},${state.seed.oz}` : null);
  setOrDelete('rec', state.rec !== 'normal' ? state.rec : null);
  setOrDelete('maxOrbs', state.maxOrbs !== DEFAULT_MAX_VFX_ORBS ? String(Math.round(state.maxOrbs)) : null);

  for (const entry of INTENSITY_URL_KEYS) {
    const val = state.effectConfig[entry.key];
    const defVal = DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D[entry.key];
    setOrDelete(entry.param, Math.abs(val - defVal) >= 0.005 ? formatCompactNumber(val) : null);
  }
}

export function clearCombatLabUrlParams(params: URLSearchParams): void {
  for (const key of COMBAT_LAB_URL_PARAM_KEYS) {
    params.delete(key);
  }
}

/**
 * Compact bottom-left GBA pixel-art Combat & Terrain Destruction Deck (`tools/world-demo/?scene=combat-lab`).
 * Features zero-scroll 3-tab navigation (`招式` / `连招` / `地形`), direct Click-on-Ground casting,
 * `1`–`6` & `F` hotkeys while walking with `WASD`, full URL query persistence, and a 1-click utility footer!
 */
export function createCombatLabPanel(
  viewport: HTMLElement,
  opts?: { onOpenDirector?: () => void },
): CombatLabPanelHandle {
  const initialState = parseCombatLabUrlState(typeof window !== 'undefined' ? window.location.search : '');

  let controller: CombatLabController | null = null;
  let collapsed = initialState.collapsed;
  let activeTab: LabTabId = initialState.tab;
  let selectedSkillId: SurvivorSkillId = initialState.skill;
  let activeFilter: SkillFilterId = initialState.filter;
  let searchQuery = initialState.q;
  let selectedBiome: CombatLabBiomeChoice = initialState.biome;
  let currentWorldSeed: { ox: number; oz: number } | null = initialState.seed;
  let selectedRecoverySpeed: WorldDestructionRecoverySpeed = initialState.rec;
  let clickToCast = initialState.aim;
  let drawerOpen = initialState.drawer;
  let maxOrbBudget = initialState.maxOrbs;
  let currentConfig: SkillEffectIntensityConfig3D = { ...initialState.effectConfig };
  let visibleMoveList: SurvivorSkillMeta[] = FEATURED_MOVES;
  let panelVisible = false;
  let pendingUrlSyncTimer: number | null = null;

  const getUrlStateSnapshot = (): CombatLabUrlState => ({
    skill: selectedSkillId,
    filter: activeFilter,
    q: searchQuery,
    tab: activeTab,
    aim: clickToCast,
    collapsed,
    drawer: drawerOpen,
    biome: selectedBiome,
    seed: currentWorldSeed,
    rec: selectedRecoverySpeed,
    maxOrbs: maxOrbBudget,
    effectConfig: currentConfig,
  });

  const writeUrlNow = () => {
    if (pendingUrlSyncTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(pendingUrlSyncTimer);
      pendingUrlSyncTimer = null;
    }
    if (!panelVisible || typeof window === 'undefined' || !window.history?.replaceState) return;
    const url = new URL(window.location.href);
    const before = url.searchParams.toString();
    applyCombatLabUrlStateToParams(url.searchParams, getUrlStateSnapshot());
    if (url.searchParams.toString() !== before) {
      window.history.replaceState(window.history.state, '', url);
    }
  };

  const scheduleUrlSync = (immediate = true) => {
    if (!panelVisible || typeof window === 'undefined') return;
    if (immediate) {
      writeUrlNow();
      return;
    }
    if (pendingUrlSyncTimer !== null) window.clearTimeout(pendingUrlSyncTimer);
    pendingUrlSyncTimer = window.setTimeout(() => {
      pendingUrlSyncTimer = null;
      writeUrlNow();
    }, 120);
  };

  if (typeof window !== 'undefined') {
    const flushPendingSync = () => {
      if (pendingUrlSyncTimer !== null) writeUrlNow();
    };
    window.addEventListener('pagehide', flushPendingSync);
    window.addEventListener('beforeunload', flushPendingSync);
  }

  const dock = document.createElement('div');
  dock.className = 'combat-lab-dock is-fill-left';
  dock.hidden = true;

  const panel = document.createElement('aside');
  panel.className = 'combat-lab-panel';
  panel.setAttribute('aria-label', '战斗与地形破坏控制台');

  panel.innerHTML = `
    <div class="clab-head">
      <div class="clab-head-title">
        <strong>⚔️ 试验台</strong>
        <span class="clab-active-pill" id="clab-active-pill">大地岩震</span>
        <span class="clab-scale-pill" id="clab-scale-pill" hidden>1.0×</span>
      </div>
      <div class="clab-head-actions">
        <button type="button" class="clab-toggle is-cinema" id="clab-open-director" title="进入🎬宣传片导演片场（大木博士来电剧情 + 6镜电影运镜 + 慢放顿帧 + 一键导出60fps宣传片）">🎬 拍片</button>
        <button type="button" class="clab-toggle is-aim active" id="clab-aim-toggle" title="开启后左键点击或长按 3D 地面即可定点蓄力施法（拖动仍可旋转视角）">🎯 点地:开</button>
        <button type="button" class="clab-toggle" id="clab-open-drawer" title="展开技能强度面板" hidden>强度</button>
        <button type="button" class="clab-toggle" id="clab-collapse" aria-expanded="true">收起</button>
      </div>
    </div>
    <div class="clab-tabs" role="tablist">
      <button type="button" class="clab-tab active" data-tab="skills" role="tab" aria-selected="true">⚔️ 招式 (1-6/F)</button>
      <button type="button" class="clab-tab" data-tab="combos" role="tab" aria-selected="false">⚡ 元素连招</button>
      <button type="button" class="clab-tab" data-tab="world" role="tab" aria-selected="false">🌍 地形 & 恢复</button>
    </div>
    <div class="clab-body">
      <div class="clab-pane" data-pane="skills">
        <input type="search" class="clab-search" id="clab-search" placeholder="🔍 搜全图鉴 865 招式（大字爆炎 / 咬碎 / 淘金潮 / 求雨）" autocomplete="off" />
        <div class="clab-type-bar" id="clab-type-bar" role="group" aria-label="按属性筛选招式"></div>
        <div class="clab-grid is-skills" id="clab-skill-row"></div>
      </div>

      <div class="clab-pane" data-pane="combos" hidden>
        <div class="clab-col" id="clab-combo-row"></div>
      </div>

      <div class="clab-pane" data-pane="world" hidden>
        <div class="clab-sec">
          <div class="clab-sec-head">
            <span class="clab-sec-title">范围 / 威力倍率（叠加长按蓄力）</span>
            <strong class="clab-range-val" id="clab-scale-val">1.0×</strong>
          </div>
          <input type="range" class="clab-range" id="clab-scale-slider" min="0.6" max="2.5" step="0.1" value="1.0" aria-label="技能范围与威力倍率" />
          <div class="clab-row" id="clab-scale-presets">
            <button type="button" class="clab-btn is-mini" data-scale="0.8">0.8× 小</button>
            <button type="button" class="clab-btn is-mini active" data-scale="1.0">1.0× 标准</button>
            <button type="button" class="clab-btn is-mini" data-scale="1.6">1.6× 大型</button>
            <button type="button" class="clab-btn is-mini" data-scale="2.2">2.2× 巨兽</button>
          </div>
        </div>
        <div class="clab-sec">
          <div class="clab-sec-title">无限随机地形地貌偏好（复用主游戏地形引擎）</div>
          <div class="clab-grid is-weather" id="clab-biome-row"></div>
          <button type="button" class="clab-btn is-accent" id="clab-reroll">🎲 换一批随机地形</button>
        </div>
        <div class="clab-sec">
          <div class="clab-sec-title">自然恢复速度（雪融 / 水蒸 / 树苗再生）</div>
          <div class="clab-row" id="clab-rec-row"></div>
        </div>
      </div>
    </div>
    <div class="clab-footer" id="clab-footer">
      <button type="button" class="clab-foot-btn is-blue" id="clab-quick-reroll" title="随机生成新地形">🎲 换地形</button>
      <button type="button" class="clab-foot-btn is-blue" id="clab-ff60" title="时间快进 +60 秒观察天气恢复">⏩ +60s</button>
      <button type="button" class="clab-foot-btn is-green" id="clab-reset" title="复原当前地形破坏、雪层与水面">🌿 复原</button>
    </div>
  `;

  const bodyEl = panel.querySelector('.clab-body') as HTMLElement;
  const tabsEl = panel.querySelector('.clab-tabs') as HTMLElement;
  const footerEl = panel.querySelector('#clab-footer') as HTMLElement;
  const collapseBtn = panel.querySelector('#clab-collapse') as HTMLButtonElement;
  const openDirectorBtn = panel.querySelector('#clab-open-director') as HTMLButtonElement | null;
  if (openDirectorBtn && opts?.onOpenDirector) {
    openDirectorBtn.addEventListener('click', () => opts.onOpenDirector?.());
  }
  const openDrawerBtn = panel.querySelector('#clab-open-drawer') as HTMLButtonElement;
  const aimToggleBtn = panel.querySelector('#clab-aim-toggle') as HTMLButtonElement;
  const activePillEl = panel.querySelector('#clab-active-pill') as HTMLElement;
  const scalePillEl = panel.querySelector('#clab-scale-pill') as HTMLElement;
  const scaleSliderEl = panel.querySelector('#clab-scale-slider') as HTMLInputElement;
  const scaleValEl = panel.querySelector('#clab-scale-val') as HTMLElement;
  const scalePresetBtns = Array.from(panel.querySelectorAll<HTMLButtonElement>('#clab-scale-presets [data-scale]'));
  const biomeRow = panel.querySelector('#clab-biome-row') as HTMLElement;
  const comboRow = panel.querySelector('#clab-combo-row') as HTMLElement;
  const searchInput = panel.querySelector('#clab-search') as HTMLInputElement;
  const typeBar = panel.querySelector('#clab-type-bar') as HTMLElement;
  const skillRow = panel.querySelector('#clab-skill-row') as HTMLElement;
  const recRow = panel.querySelector('#clab-rec-row') as HTMLElement;

  let syncEntitySliderLabels: (() => void) | null = null;
  const syncSelectedSkillPill = () => {
    const sk = SURVIVOR_SKILLS[selectedSkillId];
    activePillEl.textContent = sk ? sk.name : selectedSkillId;
    skillRow.querySelectorAll('.is-skill').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.skillId === selectedSkillId);
    });
    syncEntitySliderLabels?.();
  };

  const setActiveTab = (tab: LabTabId, syncUrl = true) => {
    activeTab = tab;
    panel.querySelectorAll<HTMLButtonElement>('.clab-tab').forEach((btn) => {
      const on = btn.dataset.tab === activeTab;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    panel.querySelectorAll<HTMLElement>('.clab-pane').forEach((pane) => {
      pane.hidden = pane.dataset.pane !== activeTab;
    });
    if (syncUrl) scheduleUrlSync(true);
  };

  panel.querySelectorAll<HTMLButtonElement>('.clab-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.tab as LabTabId | undefined;
      if (next) setActiveTab(next, true);
    });
  });

  let syncDrawerVisibility: (() => void) | null = null;
  const applyCollapsedUi = () => {
    bodyEl.hidden = collapsed;
    tabsEl.hidden = collapsed;
    footerEl.hidden = collapsed;
    panel.classList.toggle('is-collapsed', collapsed);
    dock.classList.toggle('is-panel-collapsed', collapsed);
    collapseBtn.textContent = collapsed ? '展开' : '收起';
    collapseBtn.setAttribute('aria-expanded', String(!collapsed));
    syncDrawerVisibility?.();
  };

  collapseBtn.addEventListener('click', () => {
    collapsed = !collapsed;
    applyCollapsedUi();
    scheduleUrlSync(true);
  });

  const applyAimUi = () => {
    aimToggleBtn.classList.toggle('active', clickToCast);
    aimToggleBtn.textContent = clickToCast ? '🎯 点地:开' : '🎯 点地:关';
  };

  aimToggleBtn.addEventListener('click', () => {
    clickToCast = !clickToCast;
    applyAimUi();
    scheduleUrlSync(true);
  });

  const applyScaleUi = (val: number, pushToController: boolean, urlSyncMode: 'none' | 'debounced' | 'immediate' = 'none') => {
    const clean = Number.isFinite(val) ? Math.max(0.1, Math.round(val * 100) / 100) : 1.0;
    const sliderMax = Math.max(2.5, Math.ceil(clean * 1.25));
    scaleSliderEl.max = String(sliderMax);
    scaleSliderEl.value = String(clean);
    scaleValEl.textContent = `${clean % 1 === 0 ? clean.toFixed(1) : clean}×`;
    scalePillEl.textContent = `${clean % 1 === 0 ? clean.toFixed(1) : clean}×`;
    scalePillEl.hidden = Math.abs(clean - 1.0) < 0.05;
    scalePresetBtns.forEach((btn) => {
      btn.classList.toggle('active', Math.abs(Number(btn.dataset.scale) - clean) < 0.05);
    });
    if (pushToController) {
      controller?.setScaleMultiplier(clean);
    }
    syncRightScaleFromLeft?.(clean);
    if (urlSyncMode !== 'none') scheduleUrlSync(urlSyncMode === 'immediate');
  };
  let syncRightScaleFromLeft: ((v: number) => void) | null = null;
  scaleSliderEl.addEventListener('input', () => applyScaleUi(Number(scaleSliderEl.value), true, 'debounced'));
  scalePresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyScaleUi(Number(btn.dataset.scale), true, 'immediate'));
  });

  // Random procedural world biome selector & reroll button
  const biomeButtons: HTMLButtonElement[] = [];
  COMBAT_LAB_BIOME_OPTIONS.forEach((b) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `clab-btn is-mini ${b.id === selectedBiome ? 'active' : ''}`;
    btn.dataset.biome = b.id;
    btn.textContent = b.label;
    btn.addEventListener('click', () => {
      selectedBiome = b.id;
      biomeButtons.forEach((el) => el.classList.toggle('active', el.dataset.biome === selectedBiome));
      controller?.rerollWorld(selectedBiome);
      scheduleUrlSync(true);
    });
    biomeButtons.push(btn);
    biomeRow.appendChild(btn);
  });

  const triggerReroll = () => {
    controller?.rerollWorld(selectedBiome);
    scheduleUrlSync(true);
  };
  (panel.querySelector('#clab-reroll') as HTMLButtonElement).addEventListener('click', triggerReroll);
  (panel.querySelector('#clab-quick-reroll') as HTMLButtonElement).addEventListener('click', triggerReroll);

  // Combo buttons
  COMBO_BUTTONS.forEach((combo) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'clab-btn is-combo';
    btn.title = combo.tip;
    btn.textContent = combo.label;
    btn.addEventListener('click', () => {
      controller?.runCombo(combo.id);
    });
    comboRow.appendChild(btn);
  });

  const typeFilterBtns: HTMLButtonElement[] = [];
  SKILL_TYPE_FILTERS.forEach((tf) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `clab-type-chip ${tf.id === activeFilter ? 'active' : ''}`;
    btn.dataset.filter = tf.id;
    btn.textContent = tf.label;
    if (tf.color) btn.style.borderBottomColor = tf.color;
    btn.addEventListener('click', () => {
      activeFilter = tf.id;
      typeFilterBtns.forEach((b) => b.classList.toggle('active', b.dataset.filter === activeFilter));
      renderSkillButtons(searchInput.value);
      scheduleUrlSync(true);
    });
    typeFilterBtns.push(btn);
    typeBar.appendChild(btn);
  });

  const renderSkillButtons = (query = '') => {
    const q = query.trim().toLowerCase();
    const filterPool =
      activeFilter === 'featured'
        ? ALL_DEX_MOVES
        : activeFilter === 'status'
          ? ALL_DEX_MOVES.filter((sk) => sk.damageClass === 'status' || sk.category === 'support')
          : ALL_DEX_MOVES.filter((sk) => sk.pokemonType === activeFilter);

    let list: SurvivorSkillMeta[];
    if (q) {
      const terms = [q, ...(SEARCH_ALIAS_MAP[q] ?? [])];
      const matchesQuery = (sk: SurvivorSkillMeta) => {
        const st = resolveMoveStyleProfile3D(sk);
        const hayName = sk.name.toLowerCase();
        const hayType = sk.typeLabel.toLowerCase();
        const hayPoke = sk.pokemonType.toLowerCase();
        const hayId = sk.id.toLowerCase();
        const hayTag = st.styleTagZh.toLowerCase();
        return terms.some(
          (t) =>
            hayName.includes(t) ||
            hayType.includes(t) ||
            hayPoke.includes(t) ||
            hayId.includes(t) ||
            hayTag.includes(t),
        );
      };
      const scoped = filterPool.filter(matchesQuery);
      // Respect active type/status chip first; fall back to full 865-move dex if scoped has 0 hits
      const poolResult = scoped.length > 0 || activeFilter === 'featured' ? scoped : ALL_DEX_MOVES.filter(matchesQuery);
      // Prioritize direct name/id hits ahead of style-tag substring hits
      list = poolResult
        .sort((a, b) => {
          const aName = terms.some((t) => a.name.toLowerCase().includes(t) || a.id.toLowerCase().includes(t)) ? 1 : 0;
          const bName = terms.some((t) => b.name.toLowerCase().includes(t) || b.id.toLowerCase().includes(t)) ? 1 : 0;
          return bName - aName;
        })
        .slice(0, 48);
    } else if (activeFilter === 'featured') {
      list = FEATURED_MOVES;
    } else {
      list = filterPool.slice(0, 96);
    }
    visibleMoveList = list;

    skillRow.innerHTML = '';
    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'clab-empty';
      empty.textContent = '未找到匹配招式';
      skillRow.appendChild(empty);
      return;
    }

    list.forEach((sk, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `clab-btn is-skill ${sk.id === selectedSkillId ? 'active' : ''}`;
      btn.style.borderLeftColor = sk.color;
      btn.dataset.skillId = sk.id;
      const st = resolveMoveStyleProfile3D(sk);
      btn.title = `${sk.name}（${sk.typeLabel}${st.styleTagZh ? ` · ${st.styleTagZh}` : ''} · 威力 ${sk.rawPower || '变化'}）${idx < 6 ? ` · 快捷键 ${idx + 1}` : ''}`;

      const ico = document.createElement('img');
      ico.src = sk.sprite;
      ico.alt = sk.name;
      ico.className = 'clab-sk-ico';

      const textWrap = document.createElement('span');
      textWrap.className = 'clab-sk-text';
      const nameEl = document.createElement('strong');
      nameEl.textContent = sk.name;
      const metaEl = document.createElement('small');
      const sustainSec = getSkillPersistentDurationSec3D(sk.id);
      metaEl.textContent = sustainSec
        ? `${sk.typeLabel} · 持续${sustainSec.toFixed(1)}s`
        : st.styleTagZh
          ? `${sk.typeLabel} · ${st.styleTagZh}`
          : `${sk.typeLabel} · ${sk.rawPower > 0 ? sk.rawPower : sk.tag}`;
      if (sustainSec) metaEl.classList.add('is-sustain');
      textWrap.append(nameEl, metaEl);

      btn.append(ico, textWrap);
      if (idx < 6) {
        const keyBadge = document.createElement('kbd');
        keyBadge.className = 'clab-key';
        keyBadge.textContent = String(idx + 1);
        btn.append(keyBadge);
      }

      btn.addEventListener('click', () => {
        selectedSkillId = sk.id;
        syncSelectedSkillPill();
        scheduleUrlSync(true);
        controller?.castRealSkill(sk.id);
      });
      skillRow.appendChild(btn);
    });
  };

  searchInput.value = searchQuery;
  renderSkillButtons(searchQuery);
  syncSelectedSkillPill();
  setActiveTab(activeTab, false);
  applyCollapsedUi();
  applyAimUi();

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    renderSkillButtons(searchQuery);
    scheduleUrlSync(false);
  });

  // Recovery speed buttons
  const recButtons: HTMLButtonElement[] = [];
  RECOVERY_MODES.forEach((rm) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `clab-btn is-mini ${rm.id === selectedRecoverySpeed ? 'active' : ''}`;
    btn.dataset.rec = rm.id;
    btn.textContent = rm.label;
    btn.addEventListener('click', () => {
      selectedRecoverySpeed = rm.id;
      recButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      controller?.setRecoverySpeed(rm.id);
      scheduleUrlSync(true);
    });
    recButtons.push(btn);
    recRow.appendChild(btn);
  });

  (panel.querySelector('#clab-ff60') as HTMLButtonElement).addEventListener('click', () => {
    controller?.fastForwardRecovery(60);
  });
  (panel.querySelector('#clab-reset') as HTMLButtonElement).addEventListener('click', () => {
    controller?.resetArena();
  });

  // Keyboard hotkeys while walking around (`1`-`6` cast top 6 moves, `F` casts selected move!)
  window.addEventListener('keydown', (event) => {
    if (!panelVisible || !controller) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '6') {
      const idx = Number(key) - 1;
      const move = visibleMoveList[idx];
      if (move) {
        event.preventDefault();
        selectedSkillId = move.id;
        syncSelectedSkillPill();
        scheduleUrlSync(true);
        controller.castRealSkill(move.id);
      }
    } else if (key === 'f') {
      event.preventDefault();
      controller.castRealSkill(selectedSkillId);
    }
  });

  dock.appendChild(panel);

  // Horizontal side drawer attached directly to the RIGHT edge of `试验台` — expands & collapses rightward, with UNBOUNDED intensity inputs!
  const drawerWrap = document.createElement('div');
  drawerWrap.className = 'combat-lab-drawer';

  const intensityPanel = document.createElement('aside');
  intensityPanel.className = 'combat-lab-intensity-panel';
  intensityPanel.setAttribute('aria-label', '技能效果强度配置面板');

  const INTENSITY_PRESETS: readonly { id: string; label: string; cfg: SkillEffectIntensityConfig3D }[] = [
    {
      id: 'gentle',
      label: '柔和',
      cfg: {
        terrainIntensity: 0.5,
        scaleMultiplier: 0.8,
        particleIntensity: 0.6,
        weatherIntensity: 0.5,
        propDamageMultiplier: 0.6,
        chargeMultiplier: 1.0,
        entityCountMultiplier: 0.7,
        entityDensityMultiplier: 0.8,
        entitySizeMultiplier: 0.8,
      },
    },
    { id: 'standard', label: '标准', cfg: { ...DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D } },
    {
      id: 'heavy',
      label: '剧烈',
      cfg: {
        terrainIntensity: 2.0,
        scaleMultiplier: 1.8,
        particleIntensity: 1.8,
        weatherIntensity: 1.5,
        propDamageMultiplier: 2.0,
        chargeMultiplier: 1.5,
        entityCountMultiplier: 1.6,
        entityDensityMultiplier: 1.3,
        entitySizeMultiplier: 1.3,
      },
    },
    {
      id: 'cataclysm',
      label: '灾变',
      cfg: {
        terrainIntensity: 4.0,
        scaleMultiplier: 3.0,
        particleIntensity: 3.0,
        weatherIntensity: 2.5,
        propDamageMultiplier: 5.0,
        chargeMultiplier: 2.5,
        entityCountMultiplier: 2.5,
        entityDensityMultiplier: 1.6,
        entitySizeMultiplier: 1.6,
      },
    },
  ];

  const SLIDER_SPECS: readonly {
    key: keyof SkillEffectIntensityConfig3D;
    label: string;
    min: number;
    defaultSliderMax: number;
    step: number;
    zeroLabel?: string;
    isEntity?: boolean;
  }[] = [
    { key: 'terrainIntensity', label: '地形破坏 / 填埋', min: 0, defaultSliderMax: 5.0, step: 0.1, zeroLabel: '关闭' },
    { key: 'scaleMultiplier', label: '范围与特效规模', min: 0.1, defaultSliderMax: 5.0, step: 0.1 },
    { key: 'particleIntensity', label: '粒子与碎屑数量', min: 0, defaultSliderMax: 5.0, step: 0.1, zeroLabel: '关闭' },
    { key: 'weatherIntensity', label: '天气气象联动', min: 0, defaultSliderMax: 4.0, step: 0.1, zeroLabel: '关闭' },
    { key: 'propDamageMultiplier', label: '树木 / 巨石破坏', min: 0, defaultSliderMax: 6.0, step: 0.1, zeroLabel: '无敌' },
    { key: 'chargeMultiplier', label: '点击蓄力倍率', min: 0.1, defaultSliderMax: 5.0, step: 0.1 },
    { key: 'entityCountMultiplier', label: '实体数量', min: 0.1, defaultSliderMax: 5.0, step: 0.1, isEntity: true },
    { key: 'entityDensityMultiplier', label: '分布密度', min: 0.2, defaultSliderMax: 4.0, step: 0.1, isEntity: true },
    { key: 'entitySizeMultiplier', label: '实体大小', min: 0.2, defaultSliderMax: 4.0, step: 0.1, isEntity: true },
  ];

  intensityPanel.innerHTML = `
    <div class="clab-head">
      <div class="clab-head-title">
        <strong>🎚️ 技能强度</strong>
        <span class="clab-unbounded-tag" title="支持任意输入无上限倍率">无上限</span>
      </div>
      <div class="clab-head-actions">
        <button type="button" class="clab-toggle" id="clab-int-reset" title="恢复全部强度为标准 1.0×">重置</button>
        <button type="button" class="clab-toggle" id="clab-int-collapse" aria-expanded="true" title="向左折叠强度抽屉">◀ 折叠</button>
      </div>
    </div>
    <div class="clab-stats is-single-line" id="clab-stats" title="实时战场状态">无限随机地形 · 形变 0 · 球 0/240 · 晴朗 24°C</div>
    <div class="clab-int-body" id="clab-int-body">
      <div class="clab-log" id="clab-log">左键点地施法 · 长按地面蓄力放大 · 拖动转视角 · 1~6/F 放招！</div>
      <div class="clab-row" id="clab-int-presets"></div>
      <div class="clab-col" id="clab-int-sliders"></div>
    </div>
  `;

  const statsEl = intensityPanel.querySelector('#clab-stats') as HTMLElement;
  const logEl = intensityPanel.querySelector('#clab-log') as HTMLElement;
  const intCollapseBtn = intensityPanel.querySelector('#clab-int-collapse') as HTMLButtonElement;
  const intResetBtn = intensityPanel.querySelector('#clab-int-reset') as HTMLButtonElement;
  const intPresetsRow = intensityPanel.querySelector('#clab-int-presets') as HTMLElement;
  const intSlidersCol = intensityPanel.querySelector('#clab-int-sliders') as HTMLElement;

  syncDrawerVisibility = () => {
    const showDrawer = !collapsed && drawerOpen;
    drawerWrap.hidden = !showDrawer;
    intensityPanel.hidden = !showDrawer;
    drawerWrap.classList.toggle('is-open', showDrawer);
    intCollapseBtn.setAttribute('aria-expanded', String(showDrawer));
    openDrawerBtn.hidden = collapsed || drawerOpen;
  };

  const setDrawerOpen = (open: boolean, syncUrl = true) => {
    drawerOpen = open;
    syncDrawerVisibility?.();
    if (syncUrl) scheduleUrlSync(true);
  };
  openDrawerBtn.addEventListener('click', () => setDrawerOpen(true, true));

  const presetBtns: { id: string; cfg: SkillEffectIntensityConfig3D; btn: HTMLButtonElement }[] = [];
  const sliderMap = new Map<
    keyof SkillEffectIntensityConfig3D,
    { labelEl: HTMLSpanElement; rangeInput: HTMLInputElement; numInput: HTMLInputElement; defaultSliderMax: number; zeroLabel?: string }
  >();

  const syncIntensityUi = (
    cfg: SkillEffectIntensityConfig3D,
    pushToController: boolean,
    skipNumKey?: keyof SkillEffectIntensityConfig3D,
    urlSyncMode: 'none' | 'debounced' | 'immediate' = 'none',
  ) => {
    currentConfig = { ...cfg };
    for (const [key, entry] of sliderMap) {
      const v = currentConfig[key];
      const dynMax = Math.max(entry.defaultSliderMax, Math.ceil(v * 1.25));
      entry.rangeInput.max = String(dynMax);
      entry.rangeInput.value = String(v);
      if (skipNumKey !== key) {
        entry.numInput.value = Number.isInteger(v) ? v.toFixed(1) : String(v);
      }
      entry.numInput.classList.toggle('is-muted', Boolean(entry.zeroLabel && v <= 0.01));
    }
    for (const p of presetBtns) {
      const match = SLIDER_SPECS.every((sp) => Math.abs(currentConfig[sp.key] - p.cfg[sp.key]) < 0.05);
      p.btn.classList.toggle('active', match);
    }
    applyScaleUi(currentConfig.scaleMultiplier, false, 'none');
    if (pushToController) {
      controller?.setEffectConfig(currentConfig);
    }
    if (urlSyncMode !== 'none') scheduleUrlSync(urlSyncMode === 'immediate');
  };

  syncRightScaleFromLeft = (nextScale: number) => {
    if (Math.abs(currentConfig.scaleMultiplier - nextScale) < 0.02) return;
    currentConfig = { ...currentConfig, scaleMultiplier: nextScale };
    const entry = sliderMap.get('scaleMultiplier');
    if (entry) {
      entry.rangeInput.max = String(Math.max(entry.defaultSliderMax, Math.ceil(nextScale * 1.25)));
      entry.rangeInput.value = String(nextScale);
      entry.numInput.value = Number.isInteger(nextScale) ? nextScale.toFixed(1) : String(nextScale);
    }
    for (const p of presetBtns) {
      const match = SLIDER_SPECS.every((sp) => Math.abs(currentConfig[sp.key] - p.cfg[sp.key]) < 0.05);
      p.btn.classList.toggle('active', match);
    }
  };

  INTENSITY_PRESETS.forEach((pr) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `clab-btn is-mini ${pr.id === 'standard' ? 'active' : ''}`;
    btn.dataset.preset = pr.id;
    btn.textContent = pr.label;
    btn.addEventListener('click', () => syncIntensityUi(pr.cfg, true, undefined, 'immediate'));
    presetBtns.push({ id: pr.id, cfg: pr.cfg, btn });
    intPresetsRow.appendChild(btn);
  });

  let entityHeaderEl: HTMLDivElement | null = null;
  SLIDER_SPECS.forEach((sp) => {
    if (sp.isEntity && !entityHeaderEl) {
      entityHeaderEl = document.createElement('div');
      entityHeaderEl.className = 'clab-entity-head';
      entityHeaderEl.id = 'clab-entity-head';
      entityHeaderEl.textContent = '🎯 招式实体配置';
      intSlidersCol.appendChild(entityHeaderEl);
    }
    const wrap = document.createElement('div');
    wrap.className = sp.isEntity ? 'clab-int-item is-entity' : 'clab-int-item';
    const head = document.createElement('div');
    head.className = 'clab-sec-head';
    const lbl = document.createElement('span');
    lbl.className = 'clab-sec-title';
    lbl.textContent = sp.label;

    const numWrap = document.createElement('label');
    numWrap.className = 'clab-num-wrap';
    const numInput = document.createElement('input');
    numInput.type = 'number';
    numInput.className = 'clab-num-input';
    numInput.min = String(sp.min);
    numInput.step = String(sp.step);
    // Intentionally NO `max` attribute — user can type any arbitrarily large intensity (e.g. 10, 50, 100)!
    numInput.value = currentConfig[sp.key].toFixed(1);
    numInput.setAttribute('aria-label', `${sp.label}数值`);
    const unit = document.createElement('span');
    unit.className = 'clab-num-unit';
    unit.textContent = '×';
    numWrap.append(numInput, unit);
    head.append(lbl, numWrap);

    const rangeInput = document.createElement('input');
    rangeInput.type = 'range';
    rangeInput.className = 'clab-range';
    rangeInput.min = String(sp.min);
    rangeInput.max = String(sp.defaultSliderMax);
    rangeInput.step = String(sp.step);
    rangeInput.value = currentConfig[sp.key].toFixed(1);
    rangeInput.setAttribute('aria-label', sp.label);

    rangeInput.addEventListener('input', () => {
      const next = { ...currentConfig, [sp.key]: Math.max(sp.min, Number(rangeInput.value) || 0) };
      syncIntensityUi(next, true, undefined, 'debounced');
    });
    numInput.addEventListener('input', () => {
      const parsed = Number(numInput.value);
      if (!Number.isFinite(parsed) || parsed < sp.min) return;
      const next = { ...currentConfig, [sp.key]: parsed };
      syncIntensityUi(next, true, sp.key, 'debounced');
    });
    numInput.addEventListener('blur', () => {
      const parsed = Number(numInput.value);
      const valid = Number.isFinite(parsed) ? Math.max(sp.min, parsed) : currentConfig[sp.key];
      const next = { ...currentConfig, [sp.key]: valid };
      syncIntensityUi(next, true, undefined, 'immediate');
    });

    wrap.append(head, rangeInput);
    intSlidersCol.appendChild(wrap);
    sliderMap.set(sp.key, { labelEl: lbl, rangeInput, numInput, defaultSliderMax: sp.defaultSliderMax, zeroLabel: sp.zeroLabel });
  });

  syncEntitySliderLabels = () => {
    const sk = SURVIVOR_SKILLS[selectedSkillId];
    const labels = resolveSkillEntityLabelsZh(sk ?? { id: selectedSkillId, pokemonType: 'normal' });
    if (entityHeaderEl) {
      entityHeaderEl.textContent = `🎯 招式实体 · ${labels.noun}`;
    }
    const updateEntryLabel = (key: keyof SkillEffectIntensityConfig3D, text: string) => {
      const e = sliderMap.get(key);
      if (!e) return;
      e.labelEl.textContent = text;
      e.rangeInput.setAttribute('aria-label', text);
      e.numInput.setAttribute('aria-label', `${text}数值`);
    };
    updateEntryLabel('entityCountMultiplier', labels.countLabel);
    updateEntryLabel('entityDensityMultiplier', labels.densityLabel);
    updateEntryLabel('entitySizeMultiplier', labels.sizeLabel);
  };
  syncEntitySliderLabels();

  // Dedicated Max Orb Cap & Crowd-Accelerated Decay control inside `技能强度` drawer!
  const orbWrap = document.createElement('div');
  orbWrap.className = 'clab-int-item';
  const orbHead = document.createElement('div');
  orbHead.className = 'clab-sec-head';
  const orbLblWrap = document.createElement('span');
  orbLblWrap.className = 'clab-sec-title';
  orbLblWrap.textContent = '最大球体上限';
  const orbLiveTag = document.createElement('span');
  orbLiveTag.className = 'clab-orb-live';
  orbLiveTag.id = 'clab-orb-live';
  orbLiveTag.textContent = `0/${maxOrbBudget}`;
  const orbNumWrap = document.createElement('label');
  orbNumWrap.className = 'clab-num-wrap';
  const orbNumInput = document.createElement('input');
  orbNumInput.type = 'number';
  orbNumInput.className = 'clab-num-input';
  orbNumInput.min = '40';
  orbNumInput.max = '2000';
  orbNumInput.step = '20';
  orbNumInput.value = String(maxOrbBudget);
  orbNumInput.setAttribute('aria-label', '最大球体上限数值');
  const orbUnit = document.createElement('span');
  orbUnit.className = 'clab-num-unit';
  orbUnit.textContent = '球';
  orbNumWrap.append(orbNumInput, orbUnit);
  orbHead.append(orbLblWrap, orbLiveTag, orbNumWrap);

  const orbRangeInput = document.createElement('input');
  orbRangeInput.type = 'range';
  orbRangeInput.className = 'clab-range';
  orbRangeInput.min = '60';
  orbRangeInput.max = '800';
  orbRangeInput.step = '20';
  orbRangeInput.value = String(maxOrbBudget);
  orbRangeInput.setAttribute('aria-label', '最大球体上限');
  orbWrap.append(orbHead, orbRangeInput);
  intSlidersCol.appendChild(orbWrap);

  const applyMaxOrbUi = (
    val: number,
    pushToController: boolean,
    skipNum = false,
    urlSyncMode: 'none' | 'debounced' | 'immediate' = 'none',
  ) => {
    const clean = Number.isFinite(val) ? Math.max(40, Math.min(2000, Math.round(val))) : DEFAULT_MAX_VFX_ORBS;
    maxOrbBudget = clean;
    orbRangeInput.max = String(Math.max(800, Math.ceil(clean * 1.2)));
    orbRangeInput.value = String(clean);
    if (!skipNum) orbNumInput.value = String(clean);
    if (pushToController) controller?.setMaxOrbBudget(clean);
    if (urlSyncMode !== 'none') scheduleUrlSync(urlSyncMode === 'immediate');
  };
  orbRangeInput.addEventListener('input', () => applyMaxOrbUi(Number(orbRangeInput.value), true, false, 'debounced'));
  orbNumInput.addEventListener('input', () => {
    const parsed = Number(orbNumInput.value);
    if (!Number.isFinite(parsed) || parsed < 40) return;
    applyMaxOrbUi(parsed, true, true, 'debounced');
  });
  orbNumInput.addEventListener('blur', () => {
    const parsed = Number(orbNumInput.value);
    applyMaxOrbUi(Number.isFinite(parsed) ? parsed : maxOrbBudget, true, false, 'immediate');
  });

  intResetBtn.addEventListener('click', () => {
    controller?.resetEffectConfig();
    applyMaxOrbUi(DEFAULT_MAX_VFX_ORBS, true, false, 'none');
    syncIntensityUi(DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D, false, undefined, 'immediate');
  });

  intCollapseBtn.addEventListener('click', () => setDrawerOpen(false, true));

  drawerWrap.append(intensityPanel);
  setDrawerOpen(drawerOpen, false);
  syncIntensityUi(currentConfig, false, undefined, 'none');
  dock.appendChild(drawerWrap);
  viewport.appendChild(dock);

  // Dynamically align left Combat Lab panel top, left edge & exact width directly to `#demo-scene-options` above it!
  const syncDockTopGap = () => {
    if (typeof window === 'undefined') return;
    const selectorEl = viewport.querySelector('.demo-scene-selector') as HTMLElement | null;
    if (!selectorEl) {
      dock.style.setProperty('--clab-top', '14px');
      dock.style.setProperty('--clab-left', '16px');
      return;
    }
    const vpRect = viewport.getBoundingClientRect();
    const selRect = selectorEl.getBoundingClientRect();
    const optEl = (selectorEl.querySelector('#demo-scene-options') as HTMLElement | null) ?? selectorEl;
    const optRect = optEl.getBoundingClientRect();
    const relBottom = Math.round(selRect.bottom - vpRect.top + 10);
    const maxTop = Math.max(14, Math.round(vpRect.height - 230));
    const clampedTop = Math.max(14, Math.min(maxTop, relBottom));
    dock.style.setProperty('--clab-top', `${clampedTop}px`);
    if (optRect.width >= 200) {
      dock.style.setProperty('--clab-left', `${Math.max(8, Math.round(optRect.left - vpRect.left))}px`);
      dock.style.setProperty('--clab-width', `${Math.round(optRect.width)}px`);
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', syncDockTopGap);
    window.addEventListener('demo-scene-layout-change', syncDockTopGap);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncDockTopGap);
      const sel = viewport.querySelector('.demo-scene-selector');
      if (sel) ro.observe(sel);
      ro.observe(viewport);
    }
    window.requestAnimationFrame(syncDockTopGap);
  }

  const updateTelemetry = (t: CombatLabTelemetry) => {
    const decaySuffix = t.orbDecayRate > 1.15 ? ` ×${t.orbDecayRate.toFixed(1)}速` : '';
    const fullText = `${t.worldBiomeLabel} ${t.worldSeedLabel} · 形变 ${t.craters} · 树 ${t.intactTrees}/${t.totalTrees} · 石 ${t.intactRocks}/${t.totalRocks} · 球 ${t.activeOrbs}/${t.maxOrbBudget}${decaySuffix} · 粒子 ${t.activeParticles} · ${t.weatherLabel} ${t.tempC}°C`;
    statsEl.textContent = `${t.worldBiomeLabel} · 坑${t.craters} · 树${t.intactTrees} · 石${t.intactRocks} · 球${t.activeOrbs}/${t.maxOrbBudget}${decaySuffix} · ${t.weatherLabel}${t.tempC}°C`;
    statsEl.title = fullText;
    orbLiveTag.textContent = `${t.activeOrbs}/${t.maxOrbBudget}${decaySuffix}`;
    orbLiveTag.classList.toggle('is-crowded', t.orbDecayRate > 1.15);
    logEl.textContent = t.lastLog;
    if (
      t.worldSeed &&
      (!currentWorldSeed || currentWorldSeed.ox !== t.worldSeed.ox || currentWorldSeed.oz !== t.worldSeed.oz)
    ) {
      currentWorldSeed = { ox: t.worldSeed.ox, oz: t.worldSeed.oz };
      scheduleUrlSync(true);
    }
  };

  return {
    element: dock,
    attachController(next) {
      controller = next;
      if (next) {
        next.setRecoverySpeed(selectedRecoverySpeed);
        next.setEffectConfig(currentConfig);
        next.setMaxOrbBudget(maxOrbBudget);
        currentWorldSeed = next.getWorldSeed();
        syncIntensityUi(next.getEffectConfig(), false, undefined, 'none');
        applyMaxOrbUi(next.getMaxOrbBudget(), false, false, 'none');
        updateTelemetry(next.getTelemetry());
      }
    },
    updateTelemetry,
    setVisible(visible) {
      const wasVisible = panelVisible;
      panelVisible = visible;
      dock.hidden = !visible;
      if (visible) {
        syncDockTopGap();
        scheduleUrlSync(true);
        const activeBtn = skillRow.querySelector<HTMLElement>('.is-skill.active');
        if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
          activeBtn.scrollIntoView({ block: 'nearest' });
        }
      } else if (wasVisible && typeof window !== 'undefined' && window.history?.replaceState) {
        if (pendingUrlSyncTimer !== null) {
          window.clearTimeout(pendingUrlSyncTimer);
          pendingUrlSyncTimer = null;
        }
        const url = new URL(window.location.href);
        const before = url.searchParams.toString();
        clearCombatLabUrlParams(url.searchParams);
        if (url.searchParams.toString() !== before) {
          window.history.replaceState(window.history.state, '', url);
        }
      }
    },
    getSelectedSkillId() {
      return selectedSkillId;
    },
    isClickToCastEnabled() {
      return clickToCast;
    },
    getWorldOptions() {
      return {
        biome: selectedBiome,
        seed: currentWorldSeed ? { ox: currentWorldSeed.ox, oz: currentWorldSeed.oz } : null,
      };
    },
  };
}
