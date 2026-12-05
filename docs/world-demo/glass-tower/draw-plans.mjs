// Run with node 23+ from the repository root (native TypeScript stripping).
import {writeFileSync} from 'node:fs';
import {floorPlan, width, depth, stair, liftBank, shaftWidth, shaftFront, westWC, suiteLength, floorY, streetApronDepth, streetEntries, terracePaving} from '../../../tools/world-demo/src/glassTower/plan.ts';
const ink='#263f42', paper='#f5f1e7', accent='#a05a38', teal='#387875';
const rect=(x,y,w,h,fill,stroke='none',sw=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const text=(x,y,t,s=13,c=ink,anchor='start')=>`<text x="${x}" y="${y}" font-size="${s}" fill="${c}" text-anchor="${anchor}">${t}</text>`;
const line=(x,y,X,Y,c,sw=1,d='')=>`<path d="M${x} ${y} L${X} ${Y}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-dasharray="${d}"/>`;
let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1210 1530" font-family="PingFang SC, Microsoft YaHei, sans-serif">${rect(0,0,1210,1530,paper)}`;
svg+=text(42,54,'玻璃大楼　/　分层平面',32)+text(43,86,'北向上　·　平面尺寸以米计　·　默认 1F–5F，高层可增至 8F',15)+text(1165,55,'N ↑',22,teal,'end');
const panels=[[0,'studio','01　入口层','南向大堂、接待与咖啡吧，北侧收货。'],[1,'studio','02　商业层','西侧书廊、中部展台、东侧收银与阅读。'],[2,'studio','03–05　办公层','三间会议室、24 个卡座与独立文印室，3F 通露台。'],[2,'meeting','可选　会议套间','西侧四间会议室，24 个卡座与独立文印室。']];
for(const [i,[f,layout,title,sub]] of panels.entries()){
 const col=i%2,row=Math.floor(i/2),ox=62+col*600,oy=185+row*658,S=15;
 const p=floorPlan(f,layout),xx=x=>ox+x*S,zz=z=>oy+z*S;
 svg+=text(ox-18,oy-65,title,22)+text(ox-18,oy-41,sub,14)+text(xx(width/2),oy-10,width.toFixed(2)+' m',12,teal,'middle');
 svg+=rect(ox,oy,width*S,p.front*S,'#fffaf1',ink,1);
 if(f===2){
   svg+=rect(ox,zz(p.front),width*S,(depth-p.front)*S,'#e0ddce',teal,1);
   const {columns,rows,drainWidth,edgeStrip}=terracePaving,drain=depth-edgeStrip-drainWidth;
   for(let j=1;j<rows;j++)svg+=line(ox,zz(p.front+(drain-p.front)*j/rows),xx(width),zz(p.front+(drain-p.front)*j/rows),'#c6c2b5',.5);
   for(let k=1;k<columns;k++)svg+=line(xx(width*k/columns),zz(p.front),xx(width*k/columns),zz(drain),'#c6c2b5',.5);
   svg+=line(ox,zz(drain+drainWidth/2),xx(width),zz(drain+drainWidth/2),'#647b75',1.1);
 }
 if(f===2)svg+=`<path d="M${xx(9.35)} ${zz(4.45)} V${zz(31.7)} H${xx(width/2)} V${zz(depth-1)}" stroke="${teal}" stroke-width="1.4" fill="none" stroke-dasharray="4 4"/>`;
 for(const [x,z,X,Z] of p.restricted)svg+=rect(xx(x),zz(z),(X-x)*S,(Z-z)*S,'#e4d8c7');
 for(const {x,letter} of liftBank){
   svg+=rect(xx(x-shaftWidth/2),oy,shaftWidth*S,shaftFront*S,'#d4e0dc');
   svg+=text(xx(x),zz(1.35),letter,10,teal,'middle');
 }
 // The accessible room has one seated pan and a wall-mounted basin.
 svg+=rect(xx(13.48),zz(.43),.68*S,.75*S,'#d2dfd6',teal,.65)
   +rect(xx(14.07),zz(2.16),.66*S,.78*S,'#c3d8d1',teal,.6);
 for(const {north,name} of p.suites){
   const d=suiteLength/4,X=width-2.12;
   for(let j=0;j<4;j++){
     const z=north+j*d;
     svg+=line(xx(X),zz(z),xx(width),zz(z),ink,1);
     for(const offset of [0,d/2+.54])svg+=line(xx(X),zz(z+offset),xx(X),zz(z+offset+(d-1.08)/2),ink,1);
     svg+=line(xx(X),zz(z+(d-1.08)/2),xx(X),zz(z+(d+1.08)/2),accent,.9,'2 2');
     svg+=rect(xx(width-1.19),zz(z+d/2-.31),.72*S,.62*S,'#d2dfd6',teal,.65);
   }
   if(name.startsWith('男'))for(const x of [26.1,27.45])svg+=rect(xx(x-.29),zz(north+suiteLength-.58),.58*S,.48*S,'#d2dfd6',teal,.65);
   for(const dz of [3.45,4.85])svg+=rect(xx(westWC+.07),zz(north+dz-.41),.66*S,.82*S,'#c3d8d1',teal,.6);
 }
 for(const {x,z,angle} of p.stations){
   const sign=angle===0?1:-1;
   svg+=rect(xx(x-.8),zz(z-.39),1.59*S,.78*S,'#cfb68e',ink,.65)
     +rect(xx(x-.30),zz(z-.18*sign-.035),.60*S,.07*S,ink)
     +rect(xx(x-.26),zz(z+.75*sign-.23),.52*S,.46*S,'#9ab3aa',ink,.55);
 }
 const {left,right,start,run,landing}=stair;
 svg+=rect(xx(left),zz(start),(right-left)*S,(run+landing)*S,'#e1dbca',ink,1);
 for(let j=1;j<=12;j++)svg+=line(xx(left),zz(start+run*j/12),xx(right),zz(start+run*j/12),'#a79981',.8);
 svg+=line(xx((left+right)/2),zz(start),xx((left+right)/2),zz(start+run),ink,1.2);
 svg+=text(xx(left+.6),zz(start+run-.3),'↓',19)+text(xx(right-.9),zz(start+run-.3),'↑',19);
 for(const [j,[x,z,X,Z]] of p.walls.entries())svg+=line(xx(x),zz(z),xx(X),zz(Z),j<p.exteriorCount?teal:ink,3);
 for(const door of p.doors){
   const dx=door.axis==='z'?0:door.w/2,dz=door.axis==='z'?door.w/2:0;
   svg+=line(xx(door.x-dx),zz(door.z-dz),xx(door.x+dx),zz(door.z+dz),accent,2,'4 3');
 }
 for(const [kind,x,z,w,d,angle=0] of p.items){
   const color=kind==='plant'?'#90a788':['sink','toilet','rail'].includes(kind)?'#c6dedd':['chair','sofa','outdoorBench'].includes(kind)?'#9cb6ad':'#d4b68a';
   let mark=rect(-w*S/2,-d*S/2,w*S,d*S,color,ink,.8);
   if(kind==='outdoorBench')mark+=line(-w*S/2,d*.44*S,w*S/2,d*.44*S,ink,2);
   if(kind==='bookIsland'){
     mark+=line(-w*S/2,0,w*S/2,0,ink,.65);
     const bays=Math.ceil(w/1.2);
     for(let bay=1;bay<bays;bay++){
       const sx=w*S*(bay/bays-.5);mark+=line(sx,-d*S/2,sx,d*S/2,ink,.5);
     }
   }
   svg+=`<g transform="translate(${xx(x)} ${zz(z)}) rotate(${-angle})">${mark}</g>`;
 }
 for(const [label,x,z] of p.notes){
   if(label==='客梯 A–D')continue;
   const room=p.doors.find(d=>d.label===label&&d.kind==='meeting');
   const name=label==='无障碍卫生间'?'无障碍厕':label;
   svg+=text(xx(room?2.15:x),zz(room?room.z-1.1:z),name,label==='无障碍卫生间'?9:11,ink,'middle');
 }
 svg+=text(xx(width)+10,zz(p.front/2),p.front.toFixed(1),11,teal);
 svg+=text(ox,zz(depth)+28,`图示楼面 +${floorY(f).toFixed(2)} m`,12);
}
svg+=line(45,1444,1165,1444,ink,1)+text(45,1483,'门洞',15)+line(97,1479,130,1479,accent,3,'4 3')+text(157,1483,'公共客梯门净宽 1.60 m　　主入口 3.60 m　　楼梯双跑各净宽约 2 m',15);
svg+=line(937,1480,1012,1480,teal,4)+text(1024,1485,'5 m',15,teal)+'</svg>';
writeFileSync(new URL('./floor-plans.svg',import.meta.url),svg+'\n');


// Draw the podium directly from the same walls, doors, furniture and working positions
// used for game collisions. A headless Vite load resolves the game's TypeScript assets.
const {createServer}=await import('vite');
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},logLevel:'error'});
try{
  const {buildGlassTower}=await server.ssrLoadModule('/tools/world-demo/src/glassTower.ts');
  const tower=buildGlassTower({officeFloors:1});
  try{
    const {demoColliders,demoDoors,storefrontDoors,demoInteractables,mapAreas}=tower.userData;
    const structure=new Set(tower.userData.getCameraColliders());
    const doors=new Map([...demoDoors,...storefrontDoors].map(d=>[d.collider,d]));
    const f=mapAreas[0].floors[0];
    const x=v=>(v+100)/2,z=v=>(v+76)/2;
    const paper='#f6f3e9',ink='#294847',walk='#f3ecd9',staff='#d2d8ca',shop='#e8eee2',fit='#b3c0ad';
    const lines=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1160 1040" font-family="PingFang SC,Microsoft YaHei,sans-serif">`,
      rect(0,0,1160,1040,paper),text(78,62,'汐岸玻璃大楼 · 首层平面',32),text(78,96,'100 × 76 m　｜　北侧卸货，南侧临街',17),
      text(1078,68,'N ↑',19,ink,'end'),'<g transform="translate(80 160) scale(10)">',rect(0,0,100,76,walk),
      rect(4,6,26,66,shop),rect(70,6,26,66,shop),...streetEntries.map(e=>rect(e.x-e.width/2-.6,76,e.width+1.2,streetApronDepth,walk))];
    for(const r of f.restricted)lines.push(rect(x(r.minX),z(r.minZ),(r.maxX-r.minX)/2,(r.maxZ-r.minZ)/2,staff));
    // The receiving route stays in the shaded staff passages throughout.
    lines.push('<path d="M50 0V2.7H2V52 M50 2.7H98V52 M53 2.7V20" fill="none" stroke="#7b917c" stroke-width=".16" stroke-dasharray=".62 .40"/>');
    for(const c of demoColliders){
      const hw=c.halfW,hd=c.halfD;
      if(hw===undefined||hd===undefined||c.minY>1.4||c.maxY<.22)continue;
      const door=doors.get(c),solid=structure.has(c);
      const fill=door?(door.mode==='staff'?'#947654':'#bd823e'):solid?ink:fit;
      const W=Math.max(hw,solid?.14:.08),D=Math.max(hd,solid?.14:.08);
      lines.push(`<g transform="translate(${x(c.cx)} ${z(c.cz)}) rotate(${-(c.rotY??0)*180/Math.PI})">${rect(-W/2,-D/2,W,D,fill)}</g>`);
    }
    const publicWork=demoInteractables.filter(p=>p.kind==='npc_chat'&&Math.abs(p.y??0)<.05);
    for(const p of publicWork)lines.push(`<circle cx="${x(p.x)}" cy="${z(p.z)}" r=".32" fill="#28756f"/>`);
    for(const l of f.labels.filter(l=>/书局|面包|花房|装备|食堂|集市/.test(l.text))){
      const cx=x(l.x),cz=z(l.z);
      lines.push(rect(cx-4.8,cz-.91,9.6,1.82,paper),text(cx,cz+.46,l.text,1.3,ink,'middle'));
    }
    for(const [cx,cz,label] of [[42,15,'采光中庭'],[50,49.8,'塔楼大堂'],...streetEntries.map(e=>[e.x,74.6,e.name]),
      [50,1.25,'北侧卸货'],[20,3.36,'西侧收货廊'],[81,3.36,'东侧收货廊']]){
      lines.push(text(cx,cz,label,1.2,ink,'middle'));
    }
    for(const [cx,label] of [[6.5,'烘焙间'],[93.5,'食堂后厨']])
      lines.push(`<g transform="translate(${cx} 37) rotate(-90)">${text(0,.3,label,1.12,ink,'middle')}</g>`);
    lines.push('</g>',rect(82,992,24,12,staff),text(115,1004,'员工区域',15),
      rect(233,996,23,4,'#bd823e'),text(267,1004,'公共门',15),
      '<circle cx="382" cy="998" r="4" fill="#28756f"/>',text(395,1004,'店员站位',15),
      line(912,998,1012,998,ink,3),text(1024,1004,'10 m',15),'</svg>');
    writeFileSync(new URL('./podium-plan.svg',import.meta.url),lines.join('\n')+'\n');
  }finally{tower.userData.disposePreview()}
}finally{await server.close()}
