import {
  SURVIVOR_SKILLS,
  type SurvivorSkillId,
  type SurvivorSkillMeta,
} from '../../../src/data/survivorsTactics';
import type { WorldDestructionRecoverySpeed } from '../../../src/world3d/worldDestructionState3D';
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
}

const COMBO_BUTTONS: readonly { id: CombatLabComboId; label: string; tip: string }[] = [
  { id: 'fire_tornado', label: '🌪️🔥 火龙卷（喷射火焰 + 暴风）', tip: '北侧密林先放「喷射火焰」，再放「暴风」卷起火龙卷' },
  { id: 'steam_burst', label: '💨 蒸汽爆裂（水炮 + 喷射火焰）', tip: '「水炮」与「喷射火焰」粒子对撞瞬间汽化' },
  { id: 'frost_shatter', label: '❄️🥊 冰脆碎岩（急冻光线 + 近身战）', tip: '先用「急冻光线」冻脆巨石，再用「近身战」触发 ×1.55 粉碎' },
  { id: 'wet_shock', label: '💧⚡ 湿地感电（水炮 + 十万伏特）', tip: '「水炮」浸湿地表，再用「十万伏特」连锁跳电' },
  { id: 'quake_water', label: '⛰️🌊 地震断层（板块起伏 + 渗水）', tip: '东侧低洼连环「地震」：随机板块抬升沉降 + 锯齿断层渗水' },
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
 * Collapsible GBA pixel-art Combat & Terrain Destruction Lab deck shown in `tools/world-demo/?scene=combat-lab`.
 * Uses real game moves directly from `SURVIVOR_SKILLS` (900+ national catalog) and syncs weather/time from the top HUD.
 */
export function createCombatLabPanel(viewport: HTMLElement): CombatLabPanelHandle {
  let controller: CombatLabController | null = null;
  let collapsed = false;
  let selectedSkillId: SurvivorSkillId = 'earthquake';
  let selectedBiome: CombatLabBiomeChoice = 'auto';

  const panel = document.createElement('aside');
  panel.className = 'combat-lab-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', '战斗与地形破坏控制台');

  panel.innerHTML = `
    <div class="clab-head">
      <strong>⚔️ 战斗与地形破坏试验台</strong>
      <button type="button" class="clab-toggle" aria-expanded="true">收起</button>
    </div>
    <div class="clab-stats" id="clab-stats">随机地形 · 形变 0 · 树 30/30 · 石 20/20 · 粒子 0 · 晴朗 24°C</div>
    <div class="clab-body">
      <div class="clab-log" id="clab-log">提示：当前为真实随机程序化地形！招式可无限叠加地貌/雪层/水面；按住 Shift 点击地面可定点施法！</div>

      <div class="clab-sec">
        <div class="clab-sec-title">0. 真实随机地形世界（复用主游戏地形引擎）</div>
        <div class="clab-grid is-weather" id="clab-biome-row"></div>
        <div class="clab-row is-actions">
          <button type="button" class="clab-btn is-accent" id="clab-reroll">🎲 换一批随机地形</button>
        </div>
      </div>

      <div class="clab-sec">
        <div class="clab-sec-title">1. 一键元素涌现 & 动态抗性连招</div>
        <div class="clab-col" id="clab-combo-row"></div>
      </div>

      <div class="clab-sec">
        <div class="clab-sec-title">2. 真实招式库（来自主游戏招式表 · 支持搜全图鉴）</div>
        <input type="search" class="clab-search" id="clab-search" placeholder="搜索真实招式或属性（如：地震 / 岩崩 / 火 / 冰）" autocomplete="off" />
        <div class="clab-grid is-skills" id="clab-skill-row"></div>
      </div>

      <div class="clab-sec">
        <div class="clab-sec-title">3. 自然恢复速度 & 时间快进</div>
        <div class="clab-row" id="clab-rec-row"></div>
        <div class="clab-row is-actions">
          <button type="button" class="clab-btn is-accent" id="clab-ff60">⏩ 快进 +60s 观察恢复</button>
          <button type="button" class="clab-btn is-reset" id="clab-reset">🌿 重置试验场</button>
        </div>
      </div>
    </div>
  `;

  const bodyEl = panel.querySelector('.clab-body') as HTMLElement;
  const toggleBtn = panel.querySelector('.clab-toggle') as HTMLButtonElement;
  const statsEl = panel.querySelector('#clab-stats') as HTMLElement;
  const logEl = panel.querySelector('#clab-log') as HTMLElement;
  const biomeRow = panel.querySelector('#clab-biome-row') as HTMLElement;
  const comboRow = panel.querySelector('#clab-combo-row') as HTMLElement;
  const searchInput = panel.querySelector('#clab-search') as HTMLInputElement;
  const skillRow = panel.querySelector('#clab-skill-row') as HTMLElement;
  const recRow = panel.querySelector('#clab-rec-row') as HTMLElement;

  toggleBtn.addEventListener('click', () => {
    collapsed = !collapsed;
    bodyEl.hidden = collapsed;
    toggleBtn.textContent = collapsed ? '展开' : '收起';
    toggleBtn.setAttribute('aria-expanded', String(!collapsed));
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
  (panel.querySelector('#clab-reroll') as HTMLButtonElement).addEventListener('click', () => {
    controller?.rerollWorld(selectedBiome);
  });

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
        ).slice(0, 24)
      : FEATURED_MOVES;

    skillRow.innerHTML = '';
    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'clab-empty';
      empty.textContent = '未找到匹配招式';
      skillRow.appendChild(empty);
      return;
    }

    for (const sk of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `clab-btn is-skill ${sk.id === selectedSkillId ? 'active' : ''}`;
      btn.style.borderLeftColor = sk.color;
      btn.dataset.skillId = sk.id;
      btn.title = `${sk.name}（${sk.typeLabel} · 威力 ${sk.rawPower || '-'}）${sk.desc ? '：' + sk.desc : ''}`;

      const ico = document.createElement('img');
      ico.src = sk.sprite;
      ico.alt = sk.name;
      ico.className = 'clab-sk-ico';

      const textWrap = document.createElement('span');
      textWrap.className = 'clab-sk-text';
      const nameEl = document.createElement('strong');
      nameEl.textContent = sk.name;
      const metaEl = document.createElement('small');
      metaEl.textContent = `${sk.typeLabel} · ${sk.rawPower > 0 ? sk.rawPower : sk.tag}`;
      textWrap.append(nameEl, metaEl);

      btn.append(ico, textWrap);
      btn.addEventListener('click', () => {
        selectedSkillId = sk.id;
        skillRow.querySelectorAll('.is-skill').forEach((b) => {
          b.classList.toggle('active', (b as HTMLElement).dataset.skillId === selectedSkillId);
        });
        controller?.castRealSkill(sk.id);
      });
      skillRow.appendChild(btn);
    }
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

  viewport.appendChild(panel);

  const updateTelemetry = (t: CombatLabTelemetry) => {
    statsEl.textContent = `${t.worldBiomeLabel} ${t.worldSeedLabel} · 形变 ${t.craters} · 树 ${t.intactTrees}/${t.totalTrees} · 石 ${t.intactRocks}/${t.totalRocks} · 粒子 ${t.activeParticles} · ${t.weatherLabel} ${t.tempC}°C`;
    logEl.textContent = t.lastLog;
  };

  return {
    element: panel,
    attachController(next) {
      controller = next;
      if (next) updateTelemetry(next.getTelemetry());
    },
    updateTelemetry,
    setVisible(visible) {
      panel.hidden = !visible;
    },
    getSelectedSkillId() {
      return selectedSkillId;
    },
  };
}
