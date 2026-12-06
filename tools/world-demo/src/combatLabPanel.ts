import type { PokemonType18 } from '../../../src/data/survivorsTactics';
import type { WeatherKind } from '../../../src/utils/weatherSystem';
import type { WorldDestructionRecoverySpeed } from '../../../src/world3d/worldDestructionState3D';
import type {
  CombatLabComboId,
  CombatLabController,
  CombatLabTelemetry,
} from './combatDestructionShowcase';

export interface CombatLabPanelHandle {
  element: HTMLElement;
  attachController: (controller: CombatLabController | null) => void;
  updateTelemetry: (t: CombatLabTelemetry) => void;
  setVisible: (visible: boolean) => void;
  getSelectedSkill: () => { type: PokemonType18; heavy: boolean };
  syncEnvironment: (weather: WeatherKind, tempC: number, timeMode?: 'day' | 'dusk' | 'night') => void;
}

const WEATHER_PRESETS: readonly { id: WeatherKind; tempC: number; label: string }[] = [
  { id: 'clear', tempC: 36, label: '☀️ 烈日 36°C' },
  { id: 'clear', tempC: 24, label: '🌤️ 晴朗 24°C' },
  { id: 'rain', tempC: 18, label: '🌧️ 暴雨 18°C' },
  { id: 'storm', tempC: 16, label: '⛈️ 雷暴 16°C' },
  { id: 'snow', tempC: -6, label: '❄️ 暴雪 -6°C' },
  { id: 'windy', tempC: 20, label: '💨 大风 20°C' },
];

const SKILL_BUTTONS: readonly { type: PokemonType18; label: string; color: string; heavy?: boolean }[] = [
  { type: 'fire', label: '🔥 火·喷射火焰', color: '#ff5a24', heavy: true },
  { type: 'water', label: '🌊 水·水炮', color: '#339af0', heavy: true },
  { type: 'ice', label: '❄️ 冰·急冻光线', color: '#66d9e8' },
  { type: 'electric', label: '⚡ 电·十万伏特', color: '#ffd43b', heavy: true },
  { type: 'rock', label: '🪨 岩·岩崩', color: '#b08968', heavy: true },
  { type: 'ground', label: '⛰️ 地·地震', color: '#d97706', heavy: true },
  { type: 'flying', label: '🌪️ 飞·暴风龙卷', color: '#a5d8ff', heavy: true },
  { type: 'psychic', label: '🔮 超·精神强念', color: '#da77f2', heavy: true },
  { type: 'fighting', label: '🥊 斗·碎岩重击', color: '#e8590c', heavy: true },
  { type: 'dragon', label: '🐉 龙·流星群', color: '#748ffc', heavy: true },
];

const COMBO_BUTTONS: readonly { id: CombatLabComboId; label: string; tip: string }[] = [
  { id: 'fire_tornado', label: '🌪️🔥 火龙卷（风+火）', tip: '北侧密林先喷火再刮暴风卷起火焰' },
  { id: 'steam_burst', label: '💨 蒸汽爆裂（水+火）', tip: '水炮与火焰粒子对撞瞬间汽化' },
  { id: 'frost_shatter', label: '❄️🥊 冰脆碎岩（动态抗性）', tip: '先急冻光线冻脆巨石，再格斗触发 ×1.55 粉碎' },
  { id: 'wet_shock', label: '💧⚡ 湿地感电（水+电）', tip: '水炮浸湿地表与粒子群，雷电连锁跳电' },
  { id: 'quake_water', label: '⛰️🌊 地震断层（板块起伏+渗水）', tip: '东侧低洼连环地震：随机板块抬升沉降 + 锯齿裂缝渗水' },
];

const RECOVERY_MODES: readonly { id: WorldDestructionRecoverySpeed; label: string }[] = [
  { id: 'slow', label: '缓慢' },
  { id: 'normal', label: '标准' },
  { id: 'fast', label: '快速' },
  { id: 'permanent', label: '永久' },
];

/**
 * Collapsible GBA pixel-art laboratory control deck shown in `tools/world-demo/`
 * whenever the user switches to the `combat-lab` scene.
 */
export function createCombatLabPanel(
  viewport: HTMLElement,
  opts: {
    onApplyWeather: (weather: WeatherKind, tempC: number) => void;
    onApplyTimeMode: (mode: 'day' | 'dusk' | 'night') => void;
  },
): CombatLabPanelHandle {
  let controller: CombatLabController | null = null;
  let collapsed = false;
  let selectedSkill: { type: PokemonType18; heavy: boolean } = { type: 'ground', heavy: true };

  const panel = document.createElement('aside');
  panel.className = 'combat-lab-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', '战斗与地形破坏控制台');

  panel.innerHTML = `
    <div class="clab-head">
      <strong>⚔️ 战斗与地形破坏试验台</strong>
      <button type="button" class="clab-toggle" aria-expanded="true">收起</button>
    </div>
    <div class="clab-stats" id="clab-stats">弹坑 0 · 烙印 0 · 树 12/12 · 石 10/10 · 粒子 0</div>
    <div class="clab-body">
      <div class="clab-log" id="clab-log">提示：可直接点技能，或按住 Shift 点击地面任意树木/石头精准定点轰炸！</div>

      <div class="clab-sec">
        <div class="clab-sec-title">1. 实时天气 & 昼夜（联动抗性与恢复速度）</div>
        <div class="clab-grid is-weather" id="clab-weather-row"></div>
        <div class="clab-row is-time" id="clab-time-row">
          <button type="button" class="clab-btn is-mini active" data-time="day">☀️ 白天</button>
          <button type="button" class="clab-btn is-mini" data-time="dusk">🌇 黄昏</button>
          <button type="button" class="clab-btn is-mini" data-time="night">🌙 夜晚</button>
        </div>
      </div>

      <div class="clab-sec">
        <div class="clab-sec-title">2. 一键元素涌现 & 动态抗性连招</div>
        <div class="clab-col" id="clab-combo-row"></div>
      </div>

      <div class="clab-sec">
        <div class="clab-sec-title">3. 单属性真实粒子技能（瞄准最近靶标或前方）</div>
        <div class="clab-grid is-skills" id="clab-skill-row"></div>
      </div>

      <div class="clab-sec">
        <div class="clab-sec-title">4. 自然恢复速度 & 时间快进</div>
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
  const weatherRow = panel.querySelector('#clab-weather-row') as HTMLElement;
  const timeRow = panel.querySelector('#clab-time-row') as HTMLElement;
  const comboRow = panel.querySelector('#clab-combo-row') as HTMLElement;
  const skillRow = panel.querySelector('#clab-skill-row') as HTMLElement;
  const recRow = panel.querySelector('#clab-rec-row') as HTMLElement;

  toggleBtn.addEventListener('click', () => {
    collapsed = !collapsed;
    bodyEl.hidden = collapsed;
    toggleBtn.textContent = collapsed ? '展开' : '收起';
    toggleBtn.setAttribute('aria-expanded', String(!collapsed));
  });

  // Weather buttons
  const weatherButtons: HTMLButtonElement[] = [];
  WEATHER_PRESETS.forEach((preset, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `clab-btn is-mini ${idx === 1 ? 'active' : ''}`;
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      weatherButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      opts.onApplyWeather(preset.id, preset.tempC);
      controller?.setEnvWeather(preset.id, preset.tempC);
    });
    weatherButtons.push(btn);
    weatherRow.appendChild(btn);
  });

  // Time buttons
  timeRow.querySelectorAll<HTMLButtonElement>('[data-time]').forEach((btn) => {
    btn.addEventListener('click', () => {
      timeRow.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const tm = btn.dataset.time as 'day' | 'dusk' | 'night';
      opts.onApplyTimeMode(tm);
      controller?.setTimeMode(tm);
    });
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

  // Skill buttons
  const skillButtons: HTMLButtonElement[] = [];
  SKILL_BUTTONS.forEach((sk) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `clab-btn is-skill ${sk.type === selectedSkill.type ? 'active' : ''}`;
    btn.style.borderLeftColor = sk.color;
    btn.textContent = sk.label;
    btn.addEventListener('click', () => {
      selectedSkill = { type: sk.type, heavy: Boolean(sk.heavy) };
      skillButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      controller?.castSkill(sk.type, undefined, Boolean(sk.heavy));
    });
    skillButtons.push(btn);
    skillRow.appendChild(btn);
  });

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
    statsEl.textContent = `弹坑 ${t.craters} · 烙印 ${t.stamps} · 树 ${t.intactTrees}/${t.totalTrees} · 石 ${t.intactRocks}/${t.totalRocks} · 粒子 ${t.activeParticles} (碎屑 ${t.settledDebris})`;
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
    getSelectedSkill() {
      return selectedSkill;
    },
    syncEnvironment(weather, tempC, timeMode) {
      const idx = WEATHER_PRESETS.findIndex(
        (p) => p.id === weather && (weather !== 'clear' || Math.abs(p.tempC - tempC) <= 6),
      );
      if (idx >= 0) {
        weatherButtons.forEach((b, i) => b.classList.toggle('active', i === idx));
      }
      if (timeMode) {
        timeRow.querySelectorAll<HTMLButtonElement>('[data-time]').forEach((b) => {
          b.classList.toggle('active', b.dataset.time === timeMode);
        });
      }
    },
  };
}
