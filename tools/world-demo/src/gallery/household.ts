import {furnishingSample} from '../seededFurnishing';

/** All dimensions below fit within the furnished bays in unit-plan.json. */
export const defaultHouseholdOptions = {
  interiorSeed: 17, eastBedShare: .5, furnitureSize: .65, woodWarmth: .5, storageDensity: .85, applianceDensity: .7, decorDensity: .7, gamingDeskShare: .25, floorTowerShare: .5,
};
export type HouseholdOptions = typeof defaultHouseholdOptions;

export function resolveHouseholdOptions(input:Partial<HouseholdOptions> = {}):HouseholdOptions {
  function fraction(key:Exclude<keyof HouseholdOptions,'interiorSeed'>) {
    const value=input[key];
    return typeof value==='number' && Number.isFinite(value) ? Math.min(1,Math.max(0,value)) : defaultHouseholdOptions[key];
  }
  const seed=input.interiorSeed;
  return {
    interiorSeed: typeof seed==='number' && Number.isInteger(seed) && seed>=0 && seed<=0xffffffff ? seed : defaultHouseholdOptions.interiorSeed,
    eastBedShare:fraction('eastBedShare'), furnitureSize:fraction('furnitureSize'), woodWarmth:fraction('woodWarmth'),
    storageDensity:fraction('storageDensity'), applianceDensity:fraction('applianceDensity'), decorDensity:fraction('decorDensity'), gamingDeskShare:fraction('gamingDeskShare'),
    floorTowerShare:fraction('floorTowerShare'),
  };
}

const woods=[0xbeb7a9,0xcbbfa8,0xd3b78e,0xb28b65,0x946b50,0x795640];
const fabrics=['#748c82','#5a7887','#b38c73','#aca47a','#98829a','#b5ada0','#66758b','#a36c5a'];
const quilts=['indigo','moss','flax','clay','azure','mint'] as const;
const appliances=['kettle','rice-cooker','coffee-maker','toaster'] as const;

// Named samples do not consume a sequence. Adding a picture, for instance,
// cannot change which refrigerator finish an existing resident owns.
export function furnishHousehold(room:string, options:HouseholdOptions) {
  function sample(feature:string){
    return furnishingSample(room,feature,options.interiorSeed);
  }
  function choice<T>(key:string,values:readonly T[]) {return values[Math.floor(sample(key)*values.length)]}
  const size=options.furnitureSize, electronics=options.applianceDensity, decor=options.decorDensity;
  const woodIndex=Math.round((options.woodWarmth*.7+sample('timber')*.3)*(woods.length-1));
  return {
    coatRack:sample('coat storage')<options.storageDensity ? choice('coat rack',['pegs','stand'] as const) : null,
    bookTiers:sample('book storage')<options.storageDensity ? 2+Math.floor(sample('case tiers')*3) : 0,
    hamper:sample('laundry basket')<options.storageDensity,
    sofaPillow:sample('sofa pillow')<decor,
    wood:woods[woodIndex], fabric:choice('upholstery',fabrics), quilt:choice('quilt',quilts),
    weave:choice('quilt weave',['stripes','check','border'] as const), timberArms:sample('sofa arms')<.52,
    eastBed:sample('bed wall')<options.eastBedShare, platformBed:sample('bed frame')<.48, singleBed:sample('bed width')<.44,
    bedsideNorth:sample('bedside table end')<.5, sofaOffset:(sample('sofa position')-.5)*.48,
    fridge:choice('enamel',[0xe5e5dc,0xb4c3be,0xbdbfc3,0xd6c6b6]),
    sofaLength:3.12+size*.40+sample('sofa width')*.32,
    tableLength:1.40+size*.48+sample('table length')*.27, tableWidth:.88+size*.16+sample('table width')*.14,
    tableHeight:.64+sample('table height')*.20, ovalTable:sample('table shape')<.52, trestle:sample('table base')<.48,
    desk:sample('computer ownership')<electronics ? choice('computer',['monitor','laptop'] as const) : 'writing' as const,
    floorTower:sample('computer tower')<options.floorTowerShare,
    deskFrame:{
      style:1-sample('gaming desk')<=options.gamingDeskShare ? 'gaming' as const : choice('office frame',['studio','trestle'] as const),
      finish:choice('desk accent',['ink','mist','ice'] as const),
    },
    deskChair:{
      frame:choice('desk chair construction',['mesh','bentwood','sling'] as const),
      finish:choice('chair upholstery',['slate','flax','moss','saddle'] as const),
      arms:sample('chair arms')<.68, highBack:sample('chair back')>.45,
    },
    deskWidth:2.94+size*.12+sample('desk length')*.36,
    deskDepth:1.35+size*.045+sample('desk depth')*.24,
    deskPlant:sample('desk plant')<decor*.84,
    deskPens:sample('desk stationery')<decor ? choice('pen storage',['cup','loose'] as const) : null,
    deskFigure:sample('desk collectible')<decor*.63 ? choice('collectible model',['fox','robot'] as const) : null,
    deskAngle:(sample('desk object angle')-.5)*.56,
    countertop:sample('worktop ownership')<electronics ? choice('worktop appliance',appliances) : null,
    microwave:sample('microwave ownership')<electronics,
    tableSetting:sample('table dressing')<decor ? choice('table objects',['books','tea','plant'] as const) : null,
    wall:sample('wall dressing')<decor ? choice('wall object',['print','shelf','textile'] as const) : null,
    bedsidePrint:sample('headboard print')<decor*.85, rug:sample('rug')<decor,
    stripes:1+Math.floor(sample('weave')*5), motif:sample('print motif'),
    bookCount:2+Math.floor(sample('books')*5), pottery:choice('ceramics',[0xc6b08d,0x60847f,0xb57f68,0xe0daca]),
  };
}
export type Household = ReturnType<typeof furnishHousehold>;
