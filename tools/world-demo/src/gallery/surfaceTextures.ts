import {DataTexture,LinearMipmapLinearFilter,NearestFilter,RepeatWrapping} from 'three';

// Neutral, seamless colour modulation. The finish inherits each resident's palette.
function makeTile(size:number,value:(x:number,y:number)=>number){
  const pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,shade=Math.round(value(x,y));
    pixels[i]=pixels[i+1]=pixels[i+2]=shade;pixels[i+3]=255;
  }
  const map=new DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=NearestFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

export const oakVeneer=makeTile(64,(x,y)=>{
  const wave=y*Math.PI/32, grain=x+.92*Math.sin(wave+x*.07)+.52*Math.cos(2*wave+x*.13);
  const growth=Math.cos(grain*Math.PI/4);
  const pore=(x*29+Math.floor(y/3)*11)%37===0?12:0;
  return 232+8*Math.sin(grain*Math.PI/16)-(growth>.76?28:0)-pore;
});
export const worktopStone=makeTile(64,(x,y)=>{
  const hash=Math.imul(x+47,0x45d9f3b)^Math.imul(y+23,0x27d4eb2d);
  const speck=(hash^(hash>>>16))>>>0;
  return speck%17===0?189:speck%8===0?219:speck%4===0?250:235;
});
export const upholsteryWeave=makeTile(32,(x,y)=>{
  const stitch=(x+(y>>1))%4;
  return stitch===0?199:stitch===1?242:224;
});
upholsteryWeave.repeat.set(4,4);
