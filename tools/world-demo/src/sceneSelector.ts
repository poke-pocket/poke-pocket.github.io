import type {SceneCredentials} from './sceneCredentials';
import {createTreeControl} from './treeSettings';
import {createBuildingOptionsControl} from './buildingSettings';

/** Keep scene choices directly available at the left edge of the world. */
export function createSceneSelector(viewport: HTMLElement, list: HTMLElement) {
  const selector = document.createElement('nav');
  selector.className = 'demo-scene-selector';
  selector.setAttribute('aria-label', '选择场景');
  const options = document.createElement('div');
  options.id = 'demo-scene-options'; options.className = 'demo-scene-options';
  const head = document.createElement('div'); head.className = 'demo-scene-head';
  const title = document.createElement('strong'); title.textContent = '切换场景';
  const collapseBtn = document.createElement('button');
  collapseBtn.type = 'button';
  collapseBtn.className = 'demo-scene-collapse';
  collapseBtn.textContent = '收起';
  collapseBtn.setAttribute('aria-expanded', 'true');
  head.append(title, collapseBtn);
  options.appendChild(head);
  const optionsBody = document.createElement('div');
  optionsBody.className = 'demo-scene-options-body';
  options.appendChild(optionsBody);
  function group(label:string){
    const section=document.createElement('div');section.className='demo-scene-group';
    const heading=document.createElement('span');heading.className='demo-scene-group-title';
    heading.textContent=label;section.appendChild(heading);return section;
  }
  const combat=group('战斗与物理'),roads=group('道路与乡村'),buildings=group('建筑'),transit=group('铁路交通');
  for(const button of Array.from(list.querySelectorAll<HTMLButtonElement>('[data-scene]'))){
    const target=button.dataset.group==='combat'?combat:button.dataset.group==='transit'?transit:['architecture','tower','bridged'].includes(button.dataset.scene??'')?buildings:roads;
    target.appendChild(button);
  }
  for (const [id, title, detail, icon] of [
    ['gallery-apartment','日式外廊公寓','单户 · 外廊 · 独立阳台','▦'],
    ['sunken-plaza','下沉商业广场','八家店铺 · 环廊 · 扶梯','▤'],
    ['rural','乡村风车村','坡屋顶 · 风车 · 门廊','⌂'],
    ['medieval','中世纪旅舍','木构 · 坡屋顶 · 塔楼','♜'],
    ['cyberpunk','霓虹未来街','霓虹 · 错层 · 高楼','▥'],
    ['modern','现代庭院街','悬挑 · 庭院 · 玻璃塔','◉'],
  ]) {
    const button=document.createElement('button');button.type='button';button.className='scene';button.dataset.scene=id;
    button.innerHTML=`<span>${icon}</span><span><strong>${title}</strong><small>${detail}</small></span>`;
    buildings.appendChild(button);
  }
  if(combat.querySelector('button'))optionsBody.appendChild(combat);
  optionsBody.append(roads,buildings);
  if(transit.querySelector('button'))optionsBody.appendChild(transit);
  const COLLAPSE_STORAGE_KEY = 'pixel-world-scene-selector-collapsed';
  let scenePanelCollapsed = false;
  try {
    scenePanelCollapsed = window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1';
  } catch {
    scenePanelCollapsed = false;
  }
  const applyScenePanelCollapsed = (next: boolean) => {
    scenePanelCollapsed = next;
    options.classList.toggle('is-collapsed', scenePanelCollapsed);
    optionsBody.hidden = scenePanelCollapsed;
    collapseBtn.textContent = scenePanelCollapsed ? '展开' : '收起';
    collapseBtn.setAttribute('aria-expanded', String(!scenePanelCollapsed));
    try {
      window.localStorage.setItem(COLLAPSE_STORAGE_KEY, scenePanelCollapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event('demo-scene-layout-change'));
  };
  collapseBtn.addEventListener('click', () => applyScenePanelCollapsed(!scenePanelCollapsed));
  applyScenePanelCollapsed(scenePanelCollapsed);
  selector.appendChild(options);
  const settings=document.createElement('details');settings.className='demo-scene-config';
  settings.addEventListener('toggle', () => window.dispatchEvent(new Event('demo-scene-layout-change')));
  const summary=document.createElement('summary');summary.textContent='当前场景配置';settings.appendChild(summary);
  const body=document.createElement('div');body.className='demo-scene-config-body';settings.appendChild(body);
  const buildingSettings=createBuildingOptionsControl();buildingSettings.prepend(createTreeControl());body.appendChild(buildingSettings);
  const credentials=document.createElement('fieldset');
  credentials.className='demo-credential-settings';credentials.hidden=true;body.prepend(credentials);
  let release: (()=>void)|undefined;
  function showCredentials(settings?:SceneCredentials){
    release?.();release=undefined;
    credentials.replaceChildren();credentials.hidden=!settings?.controls.length;
    if(!settings?.controls.length)return;
    const title=document.createElement('legend');title.textContent='模拟持有凭证';credentials.appendChild(title);
    const sync:(()=>void)[]=[];
    for(const control of settings.controls){
      const row=document.createElement('label');row.className='demo-scene-config-row';
      const input=control.choices?document.createElement('select'):document.createElement('input');
      if(input instanceof HTMLSelectElement){
        for(const {value,label} of control.choices!)input.add(new Option(label,value));
        sync.push(()=>{input.value=control.read()});
      }else{
        input.type='checkbox';sync.push(()=>{input.checked=control.read()==='held'});
      }
      input.addEventListener('change',()=>{
        control.write(input instanceof HTMLSelectElement?input.value:input.checked?'held':'');
        window.dispatchEvent(new Event('demo-credential-simulation'));
      });
      row.append(document.createTextNode(control.label),input);credentials.appendChild(row);
    }
    const refresh=()=>sync.forEach(update=>update());
    refresh();settings.addEventListener('change',refresh);
    release=()=>settings.removeEventListener('change',refresh);
  }
  const shared=document.createElement('div');shared.className='demo-scene-shared-options';body.appendChild(shared);
  const sceneControls:Record<string,string[]>={
    network:['roadside-trees','lane-width','sidewalk-width'],city:['roadside-trees','lane-width','sidewalk-width'],complex:['complex-greenery','stop-style','tactile-enabled'],
    parametric:['road-shape','road-lanes','lane-width','sidewalk-width'],tower:['roadside-trees','lane-width','sidewalk-width'],
  };
  const labels:Record<string,string>={'roadside-trees':'显示路边树木','complex-greenery':'显示路边绿化','scale':'模型比例','lane-width':'车道宽度','sidewalk-width':'人行道宽度','road-shape':'道路形状','road-lanes':'双向车道数','stop-style':'站台风格','tactile-enabled':'盲道'};
  const render=(id:string)=>{
    const active=options.querySelector<HTMLButtonElement>(`[data-scene="${id}"]`);
    summary.textContent=`${active?.querySelector('strong')?.textContent??'当前场景'}配置`;
    buildingSettings.querySelectorAll<HTMLElement>('[data-scene-settings]').forEach(card=>{card.hidden=!card.dataset.sceneSettings!.split(' ').includes(id)});
    shared.replaceChildren();
    for(const key of [...(sceneControls[id]??[]),'scale']){
      const original=document.getElementById(key) as HTMLInputElement|HTMLSelectElement|null;if(!original)continue;
      const row=document.createElement('label');row.className='demo-scene-config-row';row.append(document.createTextNode(labels[key]??key));
      const input=original.cloneNode(true) as HTMLInputElement|HTMLSelectElement;input.removeAttribute('id');input.hidden=false;input.setAttribute('aria-label',labels[key]??key);
      if(input instanceof HTMLInputElement&&original instanceof HTMLInputElement&&input.type==='checkbox')input.checked=original.checked;else input.value=original.value;
      for(const eventName of ['input','change'])input.addEventListener(eventName,()=>{if(input instanceof HTMLInputElement&&original instanceof HTMLInputElement&&input.type==='checkbox')original.checked=input.checked;else original.value=input.value;original.dispatchEvent(new Event(eventName,{bubbles:true}))});
      row.appendChild(input);shared.appendChild(row);
    }
  };
  window.addEventListener('demo-scene-change',event=>{showCredentials();render((event as CustomEvent<string>).detail)});
  selector.appendChild(settings);viewport.appendChild(selector);
  list.parentElement?.remove();
  return showCredentials;
}
