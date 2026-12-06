import {
  SURVIVOR_SKILLS,
  type SurvivorSkillId,
  type SurvivorSkillMeta,
} from '../../../src/data/survivorsTactics';
import type { WorldDestructionRecoverySpeed } from '../../../src/world3d/worldDestructionState3D';
import { getSkillPersistentDurationSec3D } from '../../../src/world3d/physicalSkillVfx3D';
import {
  COMBAT_LAB_BIOME_OPTIONS,
  COMBAT_LAB_FEATURED_SKILL_IDS,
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

const ALL_ATTACK_MOVES: SurvivorSkillMeta[] = Object.values(SURVIVOR_SKILLS)
  .filter((s) => s.category === 'attack' && (s.rawPower >= 35 || s.powerMult >= 0.8))
  .sort((a, b) => (b.rawPower || 0) - (a.rawPower || 0));

const FEATURED_MOVES: SurvivorSkillMeta[] = COMBAT_LAB_FEATURED_SKILL_IDS
  .map((id) => SURVIVOR_SKILLS[id])
  .filter((s): s is SurvivorSkillMeta => Boolean(s));

/**
 * Compact bottom-left GBA pixel-art Combat & Terrain Destruction Deck (`tools/world-demo/?scene=combat-lab`).
 * Features zero-scroll 3-tab navigation (`招式` / `连招` / `地形`), direct Click-on-Ground casting,
 * `1`–`6` & `F` hotkeys while walking with `WASD`, and a 1-click utility footer!
 */
export function createCombatLabPanel(viewport: HTMLElement): CombatLabPanelHandle {
  let controller: CombatLabController | null = null;
  let collapsed = false;
  let activeTab: LabTabId = 'skills';
  let selectedSkillId: SurvivorSkillId = 'earthquake';
  let selectedBiome: CombatLabBiomeChoice = 'auto';
  let clickToCast = true;
  let visibleMoveList: SurvivorSkillMeta[] = FEATURED_MOVES;
  let panelVisible = false;

  const panel = document.createElement('aside');
  panel.className = 'combat-lab-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', '战斗与地形破坏控制台');

  panel.innerHTML = `
    <div class="clab-head">
      <div class="clab-head-title">
        <strong>⚔️ 试验台</strong>
        <span class="clab-active-pill" id="clab-active-pill">大地岩震</span>
        <span class="clab-scale-pill" id="clab-scale-pill" hidden>1.0×</span>
      </div>
      <div class="clab-head-actions">
        <button type="button" class="clab-toggle is-aim active" id="clab-aim-toggle" title="开启后左键点击或长按 3D 地面即可定点蓄力施法（拖动仍可旋转视角）">🎯 点地:开</button>
        <button type="button" class="clab-toggle" id="clab-collapse" aria-expanded="true">收起</button>
      </div>
    </div>
    <div class="clab-stats" id="clab-stats">无限随机地形 · 形变 0 · 粒子 0 · 晴朗 24°C</div>
    <div class="clab-tabs" role="tablist">
      <button type="button" class="clab-tab active" data-tab="skills" role="tab" aria-selected="true">⚔️ 招式 (1-6/F)</button>
      <button type="button" class="clab-tab" data-tab="combos" role="tab" aria-selected="false">⚡ 元素连招</button>
      <button type="button" class="clab-tab" data-tab="world" role="tab" aria-selected="false">🌍 地形 & 恢复</button>
    </div>
    <div class="clab-body">
      <div class="clab-log" id="clab-log">左键点地施法 · 长按地面蓄力放大 · 拖动转视角 · 1~6/F 放招！</div>

      <div class="clab-pane" data-pane="skills">
        <input type="search" class="clab-search" id="clab-search" placeholder="🔍 搜全图鉴招式/属性（地震 / 岩崩 / 暴风雪 / 冲浪）" autocomplete="off" />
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
  const aimToggleBtn = panel.querySelector('#clab-aim-toggle') as HTMLButtonElement;
  const activePillEl = panel.querySelector('#clab-active-pill') as HTMLElement;
  const scalePillEl = panel.querySelector('#clab-scale-pill') as HTMLElement;
  const scaleSliderEl = panel.querySelector('#clab-scale-slider') as HTMLInputElement;
  const scaleValEl = panel.querySelector('#clab-scale-val') as HTMLElement;
  const scalePresetBtns = Array.from(panel.querySelectorAll<HTMLButtonElement>('#clab-scale-presets [data-scale]'));
  const statsEl = panel.querySelector('#clab-stats') as HTMLElement;
  const logEl = panel.querySelector('#clab-log') as HTMLElement;
  const biomeRow = panel.querySelector('#clab-biome-row') as HTMLElement;
  const comboRow = panel.querySelector('#clab-combo-row') as HTMLElement;
  const searchInput = panel.querySelector('#clab-search') as HTMLInputElement;
  const skillRow = panel.querySelector('#clab-skill-row') as HTMLElement;
  const recRow = panel.querySelector('#clab-rec-row') as HTMLElement;

  const syncSelectedSkillPill = () => {
    const sk = SURVIVOR_SKILLS[selectedSkillId];
    activePillEl.textContent = sk ? sk.name : selectedSkillId;
    skillRow.querySelectorAll('.is-skill').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.skillId === selectedSkillId);
    });
  };

  const setActiveTab = (tab: LabTabId) => {
    activeTab = tab;
    panel.querySelectorAll<HTMLButtonElement>('.clab-tab').forEach((btn) => {
      const on = btn.dataset.tab === activeTab;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    panel.querySelectorAll<HTMLElement>('.clab-pane').forEach((pane) => {
      pane.hidden = pane.dataset.pane !== activeTab;
    });
  };

  panel.querySelectorAll<HTMLButtonElement>('.clab-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.tab as LabTabId | undefined;
      if (next) setActiveTab(next);
    });
  });

  collapseBtn.addEventListener('click', () => {
    collapsed = !collapsed;
    bodyEl.hidden = collapsed;
    tabsEl.hidden = collapsed;
    footerEl.hidden = collapsed;
    panel.classList.toggle('is-collapsed', collapsed);
    collapseBtn.textContent = collapsed ? '展开' : '收起';
    collapseBtn.setAttribute('aria-expanded', String(!collapsed));
  });

  aimToggleBtn.addEventListener('click', () => {
    clickToCast = !clickToCast;
    aimToggleBtn.classList.toggle('active', clickToCast);
    aimToggleBtn.textContent = clickToCast ? '🎯 点地:开' : '🎯 点地:关';
  });

  const applyScaleUi = (val: number, pushToController: boolean) => {
    const clamped = Math.max(0.6, Math.min(2.5, Math.round(val * 10) / 10));
    scaleSliderEl.value = clamped.toFixed(1);
    scaleValEl.textContent = `${clamped.toFixed(1)}×`;
    scalePillEl.textContent = `${clamped.toFixed(1)}×`;
    scalePillEl.hidden = Math.abs(clamped - 1.0) < 0.05;
    scalePresetBtns.forEach((btn) => {
      btn.classList.toggle('active', Math.abs(Number(btn.dataset.scale) - clamped) < 0.05);
    });
    if (pushToController) {
      controller?.setScaleMultiplier(clamped);
    }
  };
  scaleSliderEl.addEventListener('input', () => applyScaleUi(Number(scaleSliderEl.value), true));
  scalePresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyScaleUi(Number(btn.dataset.scale), true));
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
    });
    biomeButtons.push(btn);
    biomeRow.appendChild(btn);
  });

  const triggerReroll = () => controller?.rerollWorld(selectedBiome);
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

  const renderSkillButtons = (query = '') => {
    const q = query.trim().toLowerCase();
    const list = q
      ? ALL_ATTACK_MOVES.filter(
          (sk) =>
            sk.name.toLowerCase().includes(q) ||
            sk.typeLabel.toLowerCase().includes(q) ||
            sk.pokemonType.toLowerCase().includes(q) ||
            sk.id.toLowerCase().includes(q),
        ).slice(0, 20)
      : FEATURED_MOVES;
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
      btn.title = `${sk.name}（${sk.typeLabel} · 威力 ${sk.rawPower || '-'}）${idx < 6 ? ` · 快捷键 ${idx + 1}` : ''}`;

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
        controller?.castRealSkill(sk.id);
      });
      skillRow.appendChild(btn);
    });
  };

  renderSkillButtons();
  searchInput.addEventListener('input', () => renderSkillButtons(searchInput.value));

  // Recovery speed buttons
  const recButtons: HTMLButtonElement[] = [];
  RECOVERY_MODES.forEach((rm) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `clab-btn is-mini ${rm.id === 'normal' ? 'active' : ''}`;
    btn.dataset.rec = rm.id;
    btn.textContent = rm.label;
    btn.addEventListener('click', () => {
      recButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      controller?.setRecoverySpeed(rm.id);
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
        controller.castRealSkill(move.id);
      }
    } else if (key === 'f') {
      event.preventDefault();
      controller.castRealSkill(selectedSkillId);
    }
  });

  viewport.appendChild(panel);

  const updateTelemetry = (t: CombatLabTelemetry) => {
    statsEl.textContent = `${t.worldBiomeLabel} ${t.worldSeedLabel} · 形变 ${t.craters} · 树 ${t.intactTrees}/${t.totalTrees} · 石 ${t.intactRocks}/${t.totalRocks} · 粒子 ${t.activeParticles} · ${t.weatherLabel} ${t.tempC}°C`;
    logEl.textContent = t.lastLog;
  };

  return {
    element: panel,
    attachController(next) {
      controller = next;
      if (next) {
        applyScaleUi(next.getScaleMultiplier(), false);
        updateTelemetry(next.getTelemetry());
      }
    },
    updateTelemetry,
    setVisible(visible) {
      panelVisible = visible;
      panel.hidden = !visible;
    },
    getSelectedSkillId() {
      return selectedSkillId;
    },
    isClickToCastEnabled() {
      return clickToCast;
    },
  };
}
