import {createBuildingOptionsControl} from './buildingSettings';

/** Keep scene choices directly available at the left edge of the world. */
export function createSceneSelector(viewport: HTMLElement, list: HTMLElement): void {
  const selector = document.createElement('nav');
  selector.className = 'demo-scene-selector';
  selector.setAttribute('aria-label', '选择场景');
  const options = document.createElement('div');
  options.id = 'demo-scene-options'; options.className = 'demo-scene-options';
  const title = document.createElement('strong'); title.textContent = '切换场景'; options.appendChild(title);
  const roadGroup = document.createElement('div'), buildingGroup = document.createElement('div');
  roadGroup.className = buildingGroup.className = 'demo-scene-group';
  const roadTitle = document.createElement('span'); roadTitle.className = 'demo-scene-group-title'; roadTitle.textContent = '道路与乡村'; roadGroup.appendChild(roadTitle);
  const buildingTitle = document.createElement('span'); buildingTitle.className = 'demo-scene-group-title'; buildingTitle.textContent = '建筑'; buildingGroup.appendChild(buildingTitle);
  const gallery = document.createElement('button');
  gallery.type = 'button'; gallery.className = 'scene'; gallery.dataset.scene = 'gallery-apartment';
  gallery.innerHTML = '<span>▦</span><span><strong>日式外廊公寓</strong><small>室外走廊 · 住户</small></span>';
  list.appendChild(gallery);
  const sunken = document.createElement('button');
  sunken.type = 'button'; sunken.className = 'scene'; sunken.dataset.scene = 'sunken-plaza';
  sunken.innerHTML = '<span>▤</span><span><strong>下沉商业广场</strong><small>台阶 · 庭院 · 商铺</small></span>';
  list.appendChild(sunken);
  for (const [id, title, detail, icon] of [
    ['rural','乡村风车村','坡屋顶 · 风车 · 门廊','⌂'],
    ['medieval','中世纪旅舍','木构 · 坡屋顶 · 塔楼','♜'],
    ['cyberpunk','霓虹未来街','霓虹 · 错层 · 高楼','▥'],
    ['modern','现代庭院街','悬挑 · 庭院 · 玻璃塔','◉'],
  ]) {
    const button=document.createElement('button');button.type='button';button.className='scene';button.dataset.scene=id;
    button.innerHTML=`<span>${icon}</span><span><strong>${title}</strong><small>${detail}</small></span>`;
    list.appendChild(button);
  }
  for (const button of Array.from(list.querySelectorAll<HTMLButtonElement>('[data-scene]'))) {
    const buildings = ['architecture', 'tower', 'bridged', 'gallery-apartment', 'sunken-plaza', 'rural', 'medieval', 'cyberpunk', 'modern'].includes(button.dataset.scene ?? '');
    (buildings ? buildingGroup : roadGroup).appendChild(button);
  }
  options.append(roadGroup, buildingGroup); selector.appendChild(options);
  const settings=document.createElement('details');settings.className='demo-scene-config';
  const summary=document.createElement('summary');summary.textContent='当前场景配置';settings.appendChild(summary);
  const body=document.createElement('div');body.className='demo-scene-config-body';settings.appendChild(body);
  const buildingSettings=createBuildingOptionsControl();body.appendChild(buildingSettings);
  const shared=document.createElement('div');shared.className='demo-scene-shared-options';body.appendChild(shared);
  const sceneControls:Record<string,string[]>={
    network:['lane-width','sidewalk-width'],city:['lane-width','sidewalk-width'],complex:['stop-style','tactile-enabled'],
    parametric:['road-shape','road-lanes','lane-width','sidewalk-width'],tower:['lane-width','sidewalk-width'],
  };
  const labels:Record<string,string>={'scale':'模型比例','lane-width':'车道宽度','sidewalk-width':'人行道宽度','road-shape':'道路形状','road-lanes':'双向车道数','stop-style':'站台风格','tactile-enabled':'盲道'};
  const render=(id:string)=>{
    const active=options.querySelector<HTMLButtonElement>(`[data-scene="${id}"]`);
    summary.textContent=`${active?.querySelector('strong')?.textContent??'当前场景'}配置`;
    buildingSettings.querySelectorAll<HTMLElement>('[data-scene-settings]').forEach(card=>{card.hidden=!card.dataset.sceneSettings!.split(' ').includes(id)});
    shared.replaceChildren();
    for(const key of [...(sceneControls[id]??[]),'scale']){
      const original=document.getElementById(key) as HTMLInputElement|HTMLSelectElement|null;if(!original)continue;
      const row=document.createElement('label');row.className='demo-scene-config-row';row.append(document.createTextNode(labels[key]??key));
      const input=original.cloneNode(true) as HTMLInputElement|HTMLSelectElement;input.removeAttribute('id');input.setAttribute('aria-label',labels[key]??key);
      if(input instanceof HTMLInputElement&&original instanceof HTMLInputElement&&input.type==='checkbox')input.checked=original.checked;else input.value=original.value;
      for(const eventName of ['input','change'])input.addEventListener(eventName,()=>{if(input instanceof HTMLInputElement&&original instanceof HTMLInputElement&&input.type==='checkbox')original.checked=input.checked;else original.value=input.value;original.dispatchEvent(new Event(eventName,{bubbles:true}))});
      row.appendChild(input);shared.appendChild(row);
    }
  };
  window.addEventListener('demo-scene-change',event=>render((event as CustomEvent<string>).detail));
  selector.appendChild(settings);viewport.appendChild(selector);
  list.parentElement?.remove();
}
