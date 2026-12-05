import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {PixelIcon} from '../../../src/components/PixelSprite';
import type {SolarDayNightState} from '../../../src/utils/solarDayNight3D';
import './computerDesktop.css';

type Clock=Pick<SolarDayNightState,'localTimeStr'|'sunriseStr'|'sunsetStr'>;
type AppProps={storageKey:string;clock:Clock};
const sessionNotes=new Map<string,string>();
function Notes({storageKey}:AppProps){
  const [text,setText]=useState(()=>{
    if(sessionNotes.has(storageKey))return sessionNotes.get(storageKey)!;
    try{return localStorage.getItem(storageKey)??''}catch{return ''}
  });
  const [temporary,setTemporary]=useState(()=>sessionNotes.has(storageKey));
  return <div className="pc-notes"><textarea autoFocus aria-label="便笺内容" placeholder="写点什么……" value={text} onChange={e=>{
    const value=e.target.value;setText(value);
    try{localStorage.setItem(storageKey,value);sessionNotes.delete(storageKey);setTemporary(false)}
    catch{sessionNotes.set(storageKey,value);setTemporary(true)}
  }}/><small role="status">{temporary?'本次会话已暂存':'自动保存到这台电脑'}</small></div>;
}
function ClockApp({clock}:AppProps){
  return <div className="pc-clock"><time>{clock.localTimeStr}</time><div>日出 {clock.sunriseStr}　日落 {clock.sunsetStr}</div></div>;
}
type Calculation={value:string;held:number|null;op:string;replace:boolean};
const clear:Calculation={value:'0',held:null,op:'',replace:true};
function enter(s:Calculation,key:string):Calculation{
  if(key==='C')return clear;
  if(/[0-9.]/.test(key)){
    if(key==='.'&&!s.replace&&s.value.includes('.'))return s;
    const base=s.replace||s.value==='0'&&key!=='.'?'':s.value;
    if(base.length>=12)return s;
    return {...s,value:(base|| (key==='.'?'0':''))+key,replace:false};
  }
  if(s.value==='错误')return clear;
  const n=Number(s.value),pending=s.held!==null&&!s.replace;
  const v=!pending?n:s.op==='+'?s.held!+n:s.op==='−'?s.held!-n:s.op==='×'?s.held!*n:s.held!/n;
  if(!Number.isFinite(v))return {...clear,value:'错误'};
  return {value:String(Number(v.toPrecision(10))),held:key==='='?null:v,op:key==='='?'':key,replace:true};
}
function Calculator(){
  const [s,set]=useState(clear);
  return <div className="pc-calc" tabIndex={-1} onKeyDown={e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    const aliases:Record<string,string>={'*':'×','/':'÷','-':'−','Enter':'=','Delete':'C','c':'C'};
    const key=aliases[e.key]??e.key;
    if(!/^[0-9.+=×÷−C]$/.test(key))return;
    e.preventDefault();set(last=>enter(last,key));
  }}><output aria-label="计算结果">{s.value}</output>
    {['7','8','9','÷','4','5','6','×','1','2','3','−','0','.','=','+','C'].map(k=>
      <button key={k} onClick={()=>set(last=>enter(last,k))}>{k}</button>)}</div>;
}
const apps=[
  {id:'notes',name:'便笺',icon:'book',View:Notes},
  {id:'clock',name:'时钟',icon:'clock',View:ClockApp},
  {id:'calculator',name:'计算器',icon:'calculator',View:Calculator},
] as const;

function Desktop({name,storageKey,clock,leave}:{name:string;storageKey:string;clock:Clock;leave:()=>void}){
  const [app,setApp]=useState<typeof apps[number]|null>(null);
  const home=useRef<HTMLButtonElement>(null),backButton=useRef<HTMLButtonElement>(null),windowRef=useRef<HTMLElement>(null);
  function back(){if(app)setApp(null);else leave()}
  useEffect(()=>{
    const target=app ? windowRef.current?.querySelector<HTMLElement>('textarea,.pc-calc')??backButton.current : home.current;
    target?.focus({preventScroll:true});
  },[app]);
  return <section className="pc-desktop" onKeyDown={e=>{
    if(e.key==='Escape'&&!e.nativeEvent.isComposing){e.preventDefault();back()}
  }}>
    <header><strong>{app?.name??name}</strong><button type="button" ref={backButton} onClick={back}>{app?'返回桌面':'离开电脑'}</button></header>
    {app?<main ref={windowRef} className="pc-window"><app.View storageKey={storageKey} clock={clock}/></main>:
      <nav aria-label="桌面应用">{apps.map((item,i)=><button type="button" key={item.id} ref={i===0?home:undefined} onClick={()=>setApp(item)}>
        <PixelIcon name={item.icon} size={26}/><span>{item.name}</span></button>)}</nav>}
    <footer><span>桌面</span><time>{clock.localTimeStr}</time></footer>
  </section>;
}

export function createComputerDesktop(cancel:()=>void){
  const dialog=document.createElement('dialog');dialog.className='pc-session';dialog.setAttribute('aria-label','电脑桌面');
  const display=document.createElement('div');display.className='pc-display';
  const leave=document.createElement('button');leave.type='button';leave.className='pc-cancel';leave.textContent='取消入座';leave.onclick=cancel;
  dialog.append(display,leave);document.body.append(dialog);
  const root=createRoot(display);
  let active:{label:string;key:string}|undefined,clock:Clock={localTimeStr:'',sunriseStr:'',sunsetStr:''};
  const render=()=>{if(active)root.render(<Desktop key={active.key} name={active.label} storageKey={'world-demo.desk-note.'+active.key} clock={clock} leave={cancel}/>)};
  dialog.addEventListener('cancel',event=>{event.preventDefault();cancel()});
  dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing){e.preventDefault();cancel()}});
  return {
    begin(){document.body.classList.add('demo-computer-open');display.hidden=true;leave.hidden=false;dialog.showModal();leave.focus()},
    open(label:string,key:string){active={label,key};leave.hidden=true;display.hidden=false;render()},
    clock(value:Clock){clock=value;render()},
    size(width:number,height:number){display.style.width=width+'px';display.style.height=height+'px'},
    hide(){active=undefined;display.hidden=true;leave.hidden=true;root.render(null)},
    close(){active=undefined;root.render(null);dialog.close();document.body.classList.remove('demo-computer-open')},
  };
}
