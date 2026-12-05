import { readFileSync, writeFileSync } from 'node:fs';

const path = name => new URL('../' + name, import.meta.url);
const plan = JSON.parse(readFileSync(path('tools/world-demo/src/gallery/unit-plan.json'), 'utf8'));
const save = (name, value) => writeFileSync(path('docs/world-demo/gallery-apartment/' + name), value);
const title = '日式外廊公寓';
const ink = '#2c403b', wood = '#d1af86', mist = '#c3dbd5', sage = '#a8b6a0';
const rect = (x,z,w,d,fill,stroke='none',sw=.06) => `<rect x="${x}" y="${z}" width="${w}" height="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const line = (x,z,X,Z,color=ink,thick=.24,extra='') => `<path d="M${x},${z} L${X},${Z}" fill="none" stroke="${color}" stroke-width="${thick}" ${extra}/>`;
const note = (x,y,s,size,fill=ink,anchor='start') => `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
const p=plan, half=p.width/2, k=p.kitchen, f=p.fittings;
function unit(which, marked=false) {
  let a=rect(-half,p.back,p.width,p.front-p.back,'#f0dfc0');
  for(let z=p.back+.5;z<p.front;z+=1.5) a+=line(-half,z,half,z,'#d6bd98',.025);
  a+=rect(-half,p.livingWall,p.bathEast+half,p.front-p.livingWall,'#e3efea');
  a+=rect(-half,p.livingWall,p.showerEast+half,p.showerFront-p.livingWall,'#b9d5d0');
  a+=rect(p.bathEast,-.95,half-p.bathEast,p.front+.95,'#ddd9c8');
  a+=rect(p.balconyWest,p.back,half-p.balconyWest,p.balconyFront-p.back,'#d2d8ca');
  for(let z=p.back+.6;z<p.balconyFront;z+=.65) a+=line(p.balconyWest,z,half,z,'#b2bbae',.045);
  a+=rect(2.1,-11.53,5.1,4.45,'#d8c8a1');
  const horiz=(z,lo,hi)=>line(lo,z,hi,z), vert=(x,lo,hi)=>line(x,lo,x,hi);
  const window=(x,z,w)=>line(x-w/2,z,x+w/2,z,'#5e9699',.18)+line(x-w/2,z+.09,x+w/2,z+.09,'#f8f3e4',.035);
  const slide=(x,z,w,vertical=false)=>`<g transform="translate(${x} ${z}) rotate(${vertical?90:0})">${line(-w/2,0,w/2,0,'#9b643c',.12)}${line(-w*.25,.23,w*.25,.23,'#9b643c',.04)}${line(w*.25,.23,w*.12,.1,'#9b643c',.06)}</g>`;
  const W=p.windows,D=p.entry,L=p.living,B=p.bath,S=p.shower,T=p.balcony;
  a+=horiz(p.front,-half,W.frontX-W.width/2)+window(W.frontX,p.front,W.width)+horiz(p.front,W.frontX+W.width/2,D.x-D.width/2)+horiz(p.front,D.x+D.width/2,half);
  a+=horiz(p.back,-half,W.backX-W.width/2)+window(W.backX,p.back,W.width)+horiz(p.back,W.backX+W.width/2,p.balconyWest);
  for(const [x,opening] of [[-half,which===0],[half,which===2]]) {
    if(opening) a+=vert(x,p.back,W.sideZ-W.sideWidth/2)+line(x,W.sideZ-W.sideWidth/2,x,W.sideZ+W.sideWidth/2,'#5e9699',.16)+vert(x,W.sideZ+W.sideWidth/2,p.front);
    else a+=vert(x,p.back,p.front);
  }
  a+=vert(p.balconyWest,p.back,p.balconyFront)+line(p.balconyWest,p.back,half,p.back,'#647c72',.13);
  a+=horiz(p.balconyFront,p.balconyWest,T.x-T.width/2)+slide(T.x,p.balconyFront,T.width)+window(T.x+T.width,p.balconyFront,T.width)+horiz(p.balconyFront,T.x+T.width*1.5,half);
  a+=horiz(p.livingWall,-half,L.x-L.width/2)+slide(L.x,p.livingWall,L.width)+horiz(p.livingWall,L.x+L.width/2,half);
  a+=vert(p.bathEast,p.livingWall,B.z-B.width/2)+slide(p.bathEast,B.z,B.width,true)+vert(p.bathEast,B.z+B.width/2,p.front);
  a+=slide(p.showerEast,S.z,S.width,true)+line(p.showerEast,S.z+S.width/2,p.showerEast,p.showerFront,'#699998',.11)+line(-half,p.showerFront,p.showerEast,p.showerFront,'#699998',.11);
  const hinge=D.x-D.width/2+.08,leafW=D.width-.16;
  a+=line(hinge,p.front,hinge,p.front-leafW,'#956d46',.14)+`<path d="M${hinge+leafW} ${p.front} A${leafW} ${leafW} 0 0 0 ${hinge} ${p.front-leafW}" fill="none" stroke="#b09677" stroke-dasharray=".12 .09" stroke-width=".045"/>`;
  for(const [name,[x,z,w,d]] of Object.entries(f)){
    const colors={bed:'#b4c1a4',sofa:sage,condenser:'#b8c0b7',washer:'#e4e9dd',toilet:'#fafbf3',vanity:'#e7e4d4',desk:wood,wardrobe:'#bfab90',shoes:'#bfab90',table:wood,nightstand:wood};
    a+=rect(x-w/2,z-d/2,w,d,colors[name],ink,.055);
    if(name==='bed') a+=rect(x-w/2+.13,z-d/2+.15,.68,d-.30,'#faf3dd')+line(x-w/2+1.12,z-d/2,x-w/2+1.12,z+d/2,'#f4e5c8',.22);
    if(name==='sofa') a+=rect(x+w/2-.3,z-d/2,.3,d,'#7f947a')+line(x-w/2,z,x+w/2-.3,z,'#7f947a',.05);
    if(name==='desk') a+=rect(x-.51,z+.24,1.02,.76,'#999d86',ink,.05);
    if(name==='vanity'||name==='toilet') a+=rect(x-w*.26,z-d*.24,w*.52,d*.48,mist,'#849b95',.05);
    if(name==='condenser')for(let t=-.55;t<.6;t+=.18)a+=line(x-.24,z+t,x+.24,z+t,ink,.035);
    if(name==='washer')a+=rect(x-w*.33,z-d*.42,w*.73,d*.84,'#d3cfbd',ink,.04)+line(x+w*.27,z-.22,x+w*.27,z+.22,ink,.075);
  }
  const west=k.x-k.width/2;
  for(const [lo,hi,color] of [[k.back,k.rangeEnd,'#666f69'],[k.rangeEnd,k.prepEnd,wood],[k.prepEnd,k.sinkEnd,'#d1dbd5'],[k.sinkEnd,k.fridgeEnd,'#eeeee4'],[k.fridgeEnd,k.front,wood]]) a+=rect(west,lo,k.width,hi-lo,color,ink,.045);
  for(const z of [k.back+.57,k.rangeEnd-.57]) a+=`<circle cx="${k.x}" cy="${z}" r=".30" fill="none" stroke="#e5e1cb" stroke-width=".055"/>`;
  a+=rect(k.x-.46,k.prepEnd+.24,.92,k.sinkEnd-k.prepEnd-.48,'#91aba7',ink,.04);
  if(marked){
    const label=(x,z,s)=>note(x,z,s,.45,ink,'middle');
    a+=label(-3.55,-13.78,'北窗书桌')+label(4.35,-15.2,'独立阳台')+label(f.washer[0],-14.72,'洗衣机')+label(-1.0,-10.66,'起居 · 就寝')+label(-5.7,-2.15,'淋浴')+label(-2.3,-.32,'干区')+label(4.1,-3.25,'厨房')+label(3.5,1.95,'玄关');
    a+=`<path d="M3.65 4.9 V.5 Q3.65 -.55 3.0 -1.6 L2.05 -3.1 V-6.65 L1.1 -7.6 V-10.5 Q1.1 -11.8 2.55 -12.2 V-15.5 M2.05 -2.9 H-2.6 V-4.02 H-5.75" fill="none" stroke="#b45d3f" stroke-width=".075" stroke-dasharray=".2 .18"/>`;
  }
  return a;
}
const font='-apple-system,BlinkMacSystemFont,PingFang SC,Microsoft YaHei,sans-serif';
const scale=29, tx=324,ty=635;
let detail=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 860" style="font-family:${font}"><title>单户定位与门洞尺寸</title>${rect(0,0,1000,860,'#f9f7ef')}`;
detail+=note(49,54,'外廊公寓   /   单户设计',18)+note(49,100,'一户平面与通行',36)+note(610,89,'图示中间户 · 北侧朝上',17);
detail+=`<g transform="translate(${tx} ${ty}) scale(${scale})">${rect(-half,p.front,p.width,3.25,'#e1e2d8')}${unit(1,true)}${note(-5.7,5.1,'公共外廊',.45)}</g>`;
detail+=line(106,829,542,829,'#758479',1)+line(106,824,106,834,ink,1)+line(542,824,542,834,ink,1)+note(324,851,'15.00',16,ink,'middle');
detail+=line(77,142,77,722,'#758479',1)+line(71,142,83,142,ink,1)+line(71,722,83,722,ink,1)+`<text transform="translate(62 432) rotate(-90)" text-anchor="middle" fill="${ink}" font-size="16">20.00</text>`;
detail+=note(610,166,'门洞尺寸',22)+note(610,197,'单位为场景单位，量至门洞两侧。',15);
for(const [i,[s,v]] of [['入户平开门','3.20'],['起居障子门','3.20'],['卫浴推拉门','2.70'],['淋浴玻璃门','2.40'],['阳台玻璃门','2.90']].entries()){
  const y=244+i*47;detail+=note(610,y,s,18)+note(925,y,v,19,ink,'end')+line(610,y+15,925,y+15,'#d4d8cb',1);
}
detail+=note(610,539,'材料与动线',22);
for(const [i,[c,s]] of [[wood,'木地板与通顶柜体'],[mist,'瓷砖与淋浴玻璃'],['#c9d0c2','阳台与外廊铺地'],['#b45d3f','步行动线与转向']].entries())detail+=rect(611,571+i*38,24,8,c)+note(648,584+i*38,s,16);
detail+=note(610,765,'层高 5.40　｜　阳台进深 3.65',16)+note(594,795,'推拉门全开时，木扇留柄 0.38，玻璃扇留柄 0.24。',14);
save('unit-plan.svg',detail+'</svg>');

function drawFloor(count,level,units,p,depth) {
  const rect=(x,z,w,d,fill,stroke='none')=>`<rect x="${x}" y="${z}" width="${w}" height="${d}" fill="${fill}" stroke="${stroke}" stroke-width=".11"/>`;
  const text=(x,z,s,h=1)=>`<text x="${x}" y="${z}" text-anchor="middle" font-size="${h}" fill="#344c43" paint-order="stroke" stroke="#f4f2e7" stroke-width=".22">${s}</text>`;
  let s='';const roof=level>count,st=p.stairs;
  const rail=(x,z,w,d)=>rect(x,z,w,d,'#52605a');
  const flight=(x,dir)=>{
    const run=st.end-st.start;
    let out=rect(x-st.width/2,st.start,st.width,run,'#c0b9a5','#8e8f7e');
    for(let i=1;i<st.steps;i++)out+=rect(x-st.width/2,st.start+i*run/st.steps,st.width,.05,'#777d73');
    out+=rail(x-st.width/2-.15,st.start,.14,run);
    if(x===st.outerX)out+=rail(x+st.width/2+.01,st.start,.14,run);
    return out+text(x,-2.5,dir,2.7);
  };
  if(roof){
    s+=rect(-22.7,-17.25,45.4,20.5,'#dccfb8','#445c51')+rect(-34.9,-14,12.2,4,'#d3d9cd','#445c51')+rect(-22.93,-13.3,.49,2.6,'#bd8d65')+text(-11,-11.25,'楼梯间门  →',.88)+text(2,-3,'屋顶平台',1.4);
    s+=rect(st.ladderOpeningEnd,p.back-.24,p.width*1.5-st.ladderOpeningEnd,.18,'#52605a')+flight(st.outerX,'↑')+text(st.ladderX+2.9,p.back+1.5,'后墙爬梯',.75);
  }else{
    for(let i=0;i<3;i++)s+=`<g transform="translate(${(i-1)*p.width} 0)">${units[i]}</g>`+text((i-1)*p.width,-10.8,level+'0'+(i+1),.89);
    s+=rect(-22.5,p.front,45,depth,'#d9dbcc','#7b8e80')+text(0,p.front+depth*.67,'公共外廊',1.1);
    const landingBack=st.start-st.landingDepth,landingWidth=-p.width*1.5-st.landingWest;
    if(level===1)s+=rect(st.innerX-st.width/2,landingBack,st.width,st.landingDepth,'#d3d9cd','#7b8e80')+flight(st.innerX,'↓')+text(st.innerX,-11.7,'地面入口',.79);
    else {
      s+=rect(st.landingWest,p.front,landingWidth,depth,'#c6cabb','#7b8e80')+flight(st.outerX,'↑')+flight(st.innerX,'↓');
      if(level<count)s+=rect(st.landingWest,landingBack,landingWidth,st.landingDepth,'#d3d9cd','#7b8e80')+rail(st.landingWest,landingBack,landingWidth,.18)+rail(st.landingWest,landingBack+.18,.18,st.landingDepth-.18)+text(st.landingWest+landingWidth/2,landingBack+2.5,'半层折返',.83);
      else s+=text(st.outerX,-11.6,'往屋顶',.78);
    }
  }
  for(const side of [-1,1])s+=rect(st.ladderX+side*.96-.07,p.back-.73,.14,.59,'#667674');
  s+=rect(st.ladderX-1.03,p.back-.52,2.06,.17,'#667674');
  return `<svg role="img" aria-label="${roof?'屋顶':level+'F'}俯视图" xmlns="http://www.w3.org/2000/svg" viewBox="-37 -20 62 ${25+depth}" style="width:100%;height:auto"><title>${roof?'屋顶':level+'F'}</title>${s}</svg>`;
}
const units=[0,1,2].map(i=>unit(i));
save('floors.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>${title} · 分层俯视图</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f8f6ed;color:#2c403b;font:16px ${font}}main{max-width:1160px;margin:auto;padding:clamp(20px,4vw,56px)}header,section,footer{border-bottom:1px solid #bdc7b8}header,footer,.controls{display:flex;justify-content:space-between;align-items:center;gap:18px;flex-wrap:wrap}h1{font-size:clamp(28px,4vw,47px);font-weight:600;letter-spacing:-.05em;margin:12px 0 24px}a{color:#386656}button,select{font:inherit;background:#f9f8ef;border:1px solid #99a99b;border-radius:4px;padding:.4em .7em;color:inherit}button[aria-pressed=true]{background:#354e43;color:white}.controls{margin:22px 0}nav{display:flex;flex-wrap:wrap;gap:6px}#drawing{padding-top:12px}#status{font-size:19px;font-weight:600}footer p{line-height:1.65}label{display:inline-flex;align-items:center;gap:10px}@media print{.controls,header a{display:none}main{padding:5mm}}</style>
<main><header><h1>外廊公寓 · 分层俯视</h1><span><a href="unit-plan.svg">单户尺寸图</a>　<a href="unit-concept.png">设计稿</a>　<a href="unit-model.png">实模俯视</a></span></header>
<div class="controls"><label>楼层配置<select id="count">${Array.from({length:9},(_,i)=>`<option>${i+2}</option>`).join('')}</select></label><nav aria-label="显示楼层"></nav></div><section><p id="status" aria-live="polite"></p><div id="drawing"></div></section><footer><p id="desc"></p><p>北 ↑　　每跨 15.00　｜　外廊深 6.40</p></footer></main>
<script>const p=${JSON.stringify(p)}, units=${JSON.stringify(units)},drawFloor=${drawFloor.toString()};let level=1;function show(){const count=Number(document.querySelector('select').value),roof=level>count;document.querySelector('nav').replaceChildren(...Array.from({length:count+1},(_,i)=>{const b=document.createElement('button');b.textContent=i===count?'屋顶':(i+1)+'F';b.setAttribute('aria-pressed',String(level===i+1));b.onclick=()=>{level=i+1;show()};return b}));document.querySelector('#drawing').innerHTML=drawFloor(count,level,units,p,6.4);document.querySelector('#status').textContent=(roof?'屋顶':level+'F')+'　/　标高 '+(p.base+(roof?count:level-1)*p.storey+(roof?p.stairs.roofThickness:0)).toFixed(2);document.querySelector('#desc').textContent=roof?'从外侧梯段登上北平台，向东开门进入屋顶。':level===1?'由西侧地面入口起步，沿内侧梯段向南上至二层外廊。':level===count?'从外廊进入西侧平台，沿外侧梯段向北登上屋顶。':'从外廊向北上半层，在北平台折返，沿内侧梯段向南上至下一层。'}document.querySelector('select').onchange=()=>{level=1;show()};show()</script></html>`);

