export const entranceSignStyles={brass:'铜字门楣',opal:'乳白灯箱',pier:'柱面竖牌'} as const;
export type EntranceSignStyle=keyof typeof entranceSignStyles;

// Plan metres, origin at the northwest corner. +z points toward the main street.
export interface GlassTowerOptions {
  officeFloors: number;
  entranceSign: EntranceSignStyle;
  arcadeEntranceText: string;
  officeLayout: 'studio' | 'meeting';
}
export const defaultGlassTowerOptions: Readonly<GlassTowerOptions> = {officeFloors: 3, officeLayout: 'studio',entranceSign:'brass',arcadeEntranceText:'汐岸商廊'};
export const arcadeTextLimit=40;
export function resolveArcadeText(value:unknown){
  const line=typeof value==='string'?value.trim().replace(/\s+/gu,' '):'';
  return Array.from(line).slice(0,arcadeTextLimit).join('').trimEnd()||defaultGlassTowerOptions.arcadeEntranceText;
}
export const officeFloorRange = {min: 1, max: 6, step: 1} as const;
export function resolveOptions(value: Partial<GlassTowerOptions>): GlassTowerOptions {
  const n = value.officeFloors;
  return {
    arcadeEntranceText:resolveArcadeText(value.arcadeEntranceText),
    entranceSign: value.entranceSign && Object.prototype.hasOwnProperty.call(entranceSignStyles,value.entranceSign)?value.entranceSign:'brass',
    officeFloors: typeof n === 'number' && Number.isFinite(n) ? Math.max(1, Math.min(6, Math.round(n))) : 3,
    officeLayout: value.officeLayout === 'meeting' ? 'meeting' : 'studio',
  };
}

export const width = 32, depth = 36, officeFront = 33.6;
export const terracePaving = {columns:28, rows:4, drainWidth:.085, edgeStrip:.14};
// South street entries line up with the west gallery, tower axis and east gallery.
export const streetEntries=[
  {name:'西廊街口',x:34.5,width:3.2},
  {name:'南街主入口',x:50,width:6.8},
  {name:'东廊街口',x:65.5,width:3.2},
] as const;
export const streetApronDepth=4; // metres from doorway to the back edge of the sidewalk
export const shaftWidth=2.9, shaftFront=4.05;
export const liftBank=Array.from({length:4},(_,i)=>({x:.12+(i+.5)*shaftWidth,z:2.1,letter:'ABCD'[i]}));
export const westWC=23.8,suiteLength=6.8;
export const stair = {left: 27.2, right: 31.6, start: 16.8, run: 3.6, landing: 1.7};

export const floorY = (index: number) => index === 0 ? 0 : 4.4 + (index - 1) * 3.6;
export type Wall = [x: number, z: number, X: number, Z: number];
export type Door = {label: string; x: number; z: number; w: number; kind: 'glass'|'staff'|'wc'|'meeting'|'print'|'pantry'; axis?: 'z'; pocket?: 1|-1};
type ItemKind = 'table'|'meeting'|'whiteboard'|'chair'|'sofa'|'outdoorBench'|'reception'|'espresso'|'copier'|'bookIsland'|'stock'|'plant'|'display'|'pantryCounter'|'windowSofa';
export type Item = [kind: ItemKind, x: number, z: number, w: number, d: number, angle?: number];
type Note = [text: string, x: number, z: number];

export function floorPlan(floor: number, layout: GlassTowerOptions['officeLayout']) {
  const office = floor >= 2, front = office ? officeFront : depth;
  const loadingX=width/2+3.1, entranceX=width/2;
  const walls:Wall[]=[[0,0,0,front],[width,0,width,front]];
  const doors:Door[]=[],items:Item[]=[],notes:Note[]=[];
  const stations:{x:number;z:number;angle:0|180;id:string}[]=[];
  function wallDoor(x:number,z:number,length:number,axis:'x'|'z',d:Door){
    const along=axis==='x',middle=along?d.x:d.z,start=along?x:z;
    const first=middle-d.w/2,end=middle+d.w/2;
    if(along)walls.push([start,z,first,z],[end,z,start+length,z]);
    else walls.push([x,start,x,first],[x,end,x,start+length]);
    doors.push({...d,axis:along?undefined:'z'});
  }
  if(!floor)wallDoor(0,0,width,'x',{label:'收货入口',x:loadingX,z:0,w:2,kind:'staff',pocket:-1});
  else walls.push([0,0,width,0]);
  if(!floor||floor===2)wallDoor(0,front,width,'x',{label:floor?'露台入口':'大堂入口',x:entranceX,z:front,w:3.6,kind:'glass'});
  else walls.push([0,front,width,front]);
  const exteriorCount=walls.length;

  // A continuous jamb line combines the four shafts, accessible WC and stockroom.
  // The shaft front and the adjoining room fronts meet at the same depth.
  for(const {x} of liftBank){
    const left=x-shaftWidth/2,right=x+shaftWidth/2;
    if(x!==liftBank[0].x)walls.push([left,0,left,shaftFront]);
    walls.push([left,shaftFront,x-.80,shaftFront],[x+.80,shaftFront,right,shaftFront]);
  }
  const wcWest=liftBank[liftBank.length-1].x+shaftWidth/2;
  walls.push([wcWest,0,wcWest,shaftFront],[14.8,0,14.8,shaftFront],[21.7,0,21.7,shaftFront]);
  wallDoor(wcWest,shaftFront,14.8-wcWest,'x',{label:'无障碍卫生间',kind:'wc',x:13.0,z:shaftFront,w:1.4,pocket:1});
  wallDoor(14.8,shaftFront,21.7-14.8,'x',{label:floor?'物料间':'收货间',kind:'staff',x:20.35,z:shaftFront,w:1.60,pocket:-1});
  const serviceEnd=office?7.6:14.25;
  const enclosedEnd=office?serviceEnd:9.2;
  wallDoor(19,shaftFront,enclosedEnd-shaftFront,'z',{label:'员工通道',kind:'staff',x:19,z:5.95,w:1.45});
  walls.push([21.7,shaftFront,21.7,serviceEnd],[19,serviceEnd,21.7,serviceEnd]);
  if(!office)walls.push([19,13.2,19,serviceEnd]);
  items.push(['stock',21.7-.07-.315,2.15,2.8,.63,-90],['stock',14.8+.07+.325,2.15,2.8,.65,90]);
  const restricted:[number,number,number,number][]=[[14.87,.1,21.63,shaftFront],[19.07,shaftFront,21.63,serviceEnd]];
  const concealed:[number,number,number,number][]=[restricted[0],[19.07,shaftFront,21.63,enclosedEnd-.05]];
  const suites=[{name:'女卫生间',north:0},{name:'男卫生间',north:suiteLength}];
  for(const {name,north} of suites){
    wallDoor(westWC,north,suiteLength,'z',{label:name,kind:'wc',x:westWC,z:north+1.36,w:1.5,pocket:1});
    walls.push([westWC,north+suiteLength,width,north+suiteLength]);
    notes.push([name,27.0,north+3.9]);
  }
  notes.push(['无障碍卫生间',13.25,2.65],['客梯 A–D',6.2,2.2],['候梯厅',9.7,6.5],
    [floor?'物料间':'后场收货',18,2.7],['折返楼梯',29.4,18.7]);
  if(floor<2){
    items.push([floor?'reception':'espresso',19,11.2,.86,4]);
    if(!floor){
      items.push(['reception',4.6,10.3,4,.88],['chair',4.6,9.05,.62,.65,180]);
      notes.push(['接待',4.7,11.5],['入口大堂',16,29.0],['咖啡',17.65,12.8]);
    }else{
      for(const x of [2,4.85,7.7])items.push(['bookIsland',x,12.8,4.8,.80,90],['bookIsland',x,19.1,4.8,.80,90]);
      items.push(['display',12.2,13.1,2.5,1.05],['display',12.2,9.5,2.5,1.05]);
      notes.push(['书廊',4.2,8.7],['选物展台',12.2,11.3],['收银',17.55,12.8],['阅读',24,28.6]);
    }
    for(const x of [5.2,24.4])for(const z of [25.9,31.5]){
      items.push(['sofa',x-1.35,z,2.55,.86,-90],['sofa',x+1.35,z,2.55,.86,90],
        ['table',x,z,.76,1.3],['plant',x+3.40,z,1,.76]);
    }
    for(const z of [17.65,21.0]){
      items.push(['table',22.2,z,1.45,.84],['chair',22.2,z+.98,.58,.62],['chair',22.2,z-.98,.58,.62,180]);
      if(!floor)items.push(['display',5.5,z,2.5,1.05]);
    }
  }else{
    // Visit all shared rooms from the west circulation spine without walking through desks.
    const rooms=[{name:'大会议室',north:9,south:15.8,seats:10},{name:'项目会议室',north:15.8,south:21.35,seats:6},
      {name:'文印室',north:21.35,south:25.8,seats:0},
      ...(layout==='meeting'?[{name:'研讨室',north:25.8,south:29.7,seats:4},{name:'洽谈室',north:29.7,south:front,seats:4}]
        :[{name:'洽谈室',north:25.8,south:front,seats:4}])];
    for(const room of rooms){
      const mid=(room.north+room.south)/2,doorZ=mid;
      walls.push([0,room.north,8,room.north]);
      wallDoor(8,room.north,room.south-room.north,'z',{label:room.name,kind:room.seats?'meeting':'print',x:8,z:doorZ,w:1.35});
      notes.push([room.name,4.1,mid+.4]);
      if(room.seats){
        const n=room.seats/2,w=Math.max(1.7,n*.88);
        const narrow=room.south-room.north<4;
        // In the shallow rooms seats back onto the long east/west aisles.
        // Moving the tabletop south leaves a full crossover aisle at the north end.
        const tableZ=mid+(narrow?.34:0);
        items.push(['meeting',3.9,tableZ,w,1.04,narrow?90:0],
          ['whiteboard',3.9,room.north+.095,2.2,.05]);
        for(let j=0;j<n;j++){
          const lateral=(j-(n-1)/2)*.89;
          if(narrow)items.push(['chair',3.9+.96,tableZ+lateral,.58,.58,90],['chair',3.9-.96,tableZ+lateral,.58,.58,-90]);
          else items.push(['chair',3.9+lateral,tableZ-.96,.58,.58,180],['chair',3.9+lateral,tableZ+.96,.58,.58,0]);
        }
      }else{
        items.push(['copier',2.8,room.north+.54,3.8,.88,0],['stock',.41,mid+.75,1.65,.64,90]);
      }
    }
    // A pair of three-person benches faces across each shared screen; end aisles
    // feed the main north/south route and the escape stair independently.
    for(const [row,z] of [17.8,25.4].entries()){
      for(const [bank,firstX] of [12.7,21.05].entries()){
        for(let col=0;col<3;col++)for(const angle of [0,180] as const){
          stations.push({x:firstX+col*1.60,z:z+(angle?-.39:.39),angle,
            id:`tower-${floor+1}-desk-${row}-${bank}-${col}-${angle}`});
        }
        items.push(['plant',firstX+4.53,z,.80,1.54]);
      }
    }
    items.push(['table',13.4,10.6,2.2,.94],['chair',13,11.52,.60,.63],['chair',14,11.52,.60,.63],
      ['chair',13,9.68,.60,.63,180],['chair',14,9.68,.60,.63,180],
      ['sofa',29.0,28.2,2.35,.85],['table',29,27.15,1.15,.58],['plant',31.15,28.1,.73,.73]);
    // Group plumbing and appliances on the solid wall, leaving the glazed south face for seating.
    const west=19.2,east=26.6,north=28.55;
    walls.push([west,north,west,front],[east,north,east,front]);
    wallDoor(west,north,east-west,'x',{label:'茶水间',kind:'pantry',x:20.6,z:north,w:1.45,pocket:1});
    items.push(['pantryCounter',23.87,north+.47,4.84,.78],
      ['table',23.55,31.75,1.48,.70],['chair',22.37,31.75,.58,.60,-90],['chair',24.73,31.75,.58,.60,90],
      ['windowSofa',12.30,32.99,2.72,.85],['table',12.30,30.75,1.30,.62],['plant',14.34,32.85,.68,.72]);
    notes.push(['茶水间',22.9,30.38],['窗边休息区',12.25,29.4]);
    notes.push(['团队工位',17.8,22.1],['协作桌',13.4,12.2]);
    if(floor===2){
      items.push(['plant',1.4,front+.58,1.9,.68],['plant',width-1.4,front+.58,1.9,.68],['outdoorBench',5.2,front+.49,2.5,.55,180]);
      notes.push(['公共露台',width/2,front+1.53]);
    }
  }
  return {front,walls,exteriorCount,doors,items,notes,suites,stations,restricted,concealed};
}
