import {createBuildingOptionsControl} from './buildingSettings';

export type DemoControlPage = 'roads' | 'vehicles' | 'facilities' | 'buildings';

/** Show exactly one independent page while retaining the original controls and their listeners. */
export function showDemoControlPage(panel: HTMLElement, page: DemoControlPage): void {
  panel.querySelectorAll<HTMLElement>(':scope > [data-demo-page]').forEach(element => {
    element.hidden = element.dataset.demoPage !== page;
  });
  panel.scrollTop = 0;
}

/** Reuse the game's setting-card and slider classes without replacing the road controls. */
export function prepareDemoControls(panel: HTMLElement): void {
  panel.querySelectorAll<HTMLElement>(':scope > .demo-panel, :scope > .demo-environment, :scope > .scale-block')
    .forEach(element => element.classList.add('settings-card'));
  panel.querySelector<HTMLElement>('#scene-list')?.parentElement?.classList.add('settings-card');
  panel.querySelectorAll<HTMLElement>(':scope > details.settings').forEach(details => {
    const card=document.createElement('div');card.className='settings-card';
    details.before(card);card.appendChild(details);
  });
  const lane=panel.querySelector<HTMLElement>('#lane-width')?.closest<HTMLElement>('.scale-block');
  const sidewalk=panel.querySelector<HTMLElement>('#sidewalk-width')?.closest<HTMLElement>('.scale-block');
  if(lane&&sidewalk){const grid=document.createElement('div');grid.className='settings-grid-2';lane.before(grid);grid.append(lane,sidewalk)}
  // Keep the original controls in the light DOM so the existing scene and road
  // generators continue to use the same elements and event handlers.
  const directChild = (selector: string): HTMLElement | null => {
    let element = panel.querySelector<HTMLElement>(selector);
    while (element && element.parentElement !== panel) element = element.parentElement;
    return element;
  };
  // Runtime still reads these controls, but environment settings belong to the game UI.
  const environment = directChild('.demo-environment');
  if (environment) environment.hidden = true;
  const buildingOptions = createBuildingOptionsControl();
  const content: Record<DemoControlPage, (HTMLElement | null)[]> = {
    roads: [directChild('#road-shape'), directChild('#lane-width'), directChild('#stripe-width'), directChild('#download-config')],
    vehicles: [directChild('#vehicles-visible')],
    facilities: [directChild('#stop-style'), directChild('#pavement-color')],
    buildings: [buildingOptions, directChild('#scale'), directChild('.note'), directChild('footer')],
  };
  (Object.keys(content) as DemoControlPage[]).forEach(page => {
    const container = document.createElement('div');
    container.className = 'demo-console-page';
    container.dataset.demoPage = page;
    container.hidden = true;
    content[page].forEach(element => { if (element) container.appendChild(element); });
    // These are independent setting pages; expose their controls immediately.
    container.querySelectorAll('details').forEach(details => { details.open = true; });
    panel.appendChild(container);
  });
  // Use the same cards, segmented options and switches as the game's settings.
  // The original inputs stay in place, so the preview's existing listeners still own state.
  panel.querySelectorAll<HTMLDetailsElement>('.demo-console-page details.settings').forEach(details => {
    const group = details.parentElement!;
    group.classList.remove('settings-card');
    group.classList.add('demo-control-group');
    const grid = document.createElement('div');
    grid.className = 'settings-grid-2';
    Array.from(details.children).forEach(child => {
      if (child.tagName === 'SUMMARY') return;
      const element = child as HTMLElement;
      const card = document.createElement('div');
      card.className = 'settings-card';
      if (element.tagName === 'P' || element.tagName === 'BUTTON') {
        card.classList.add('is-span-2');
        element.classList.add(element.tagName === 'P' ? 'audio-track-hint' : 'lcd-subtab');
      }
      if (element.classList.contains('compact')) {
        const label = element.querySelector('label');
        label?.classList.add('settings-card-head');
        const value = label?.querySelector('b');
        value?.classList.add('vol-pill');
      }
      if (element.classList.contains('setting-row')) {
        element.classList.add('settings-card-head', 'is-stacked');
        const select = element.querySelector('select');
        if (select) {
          select.hidden = true;
          const options = document.createElement('div');
          options.className = 'inline-icon-row';
          for (const option of Array.from(select.options)) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = option.textContent;
            const refresh = () => {
              button.className = `lcd-subtab${select.value === option.value ? ' active' : ''}`;
              button.setAttribute('aria-pressed', String(select.value === option.value));
            };
            button.addEventListener('click', () => {
              if (select.value === option.value) return;
              select.value = option.value;
              select.dispatchEvent(new Event('change', { bubbles: true }));
            });
            select.addEventListener('change', refresh);
            refresh();
            options.appendChild(button);
          }
          element.appendChild(options);
          card.classList.add('is-span-2');
        }
      }
      card.appendChild(element);
      grid.appendChild(card);
    });
    details.appendChild(grid);
  });
  panel.querySelectorAll<HTMLElement>('.demo-console-page .scale-block').forEach(card => {
    card.querySelector('.section-top')?.classList.add('settings-card-head');
    card.querySelector('.section-top strong')?.classList.add('vol-pill');
  });
  panel.querySelectorAll<HTMLButtonElement>('.demo-console-page .scene').forEach(button => button.classList.add('lcd-subtab'));
  panel.querySelectorAll<HTMLInputElement>('input[type="range"]').forEach(input=>{
    input.classList.add('pkb-range','is-amber');
    const refresh=()=>{const min=Number(input.min)||0,max=Number(input.max)||100;input.style.setProperty('--val',`${Math.max(0,Math.min(100,(Number(input.value)-min)/(max-min)*100))}%`)};
    input.addEventListener('input',refresh);refresh();
  });
  panel.querySelectorAll<HTMLInputElement>('label.check input[type="checkbox"]').forEach(input=>{
    const label=input.closest('label')!;
    const description=label.textContent?.trim()||'开关';
    label.classList.add('settings-card-head');
    const toggle=document.createElement('button');toggle.type='button';toggle.setAttribute('role','switch');toggle.setAttribute('aria-label',description);
    input.hidden=true;label.appendChild(toggle);
    const refresh=()=>{toggle.className=`px-switch${input.checked?' is-on':''}`;toggle.textContent=input.checked?'开':'关';toggle.setAttribute('aria-checked',String(input.checked))};
    toggle.addEventListener('click',event=>{event.preventDefault();input.click()});input.addEventListener('change',refresh);refresh();
  });
}
