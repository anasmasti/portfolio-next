import sharp from "sharp";
import { fileURLToPath } from "node:url";

// Sample on a sphere so the mineral deposits and impact basins cross the UV seam.
const surfaces = {
  projects: { seed: 19, kind: "copper" },
  skills: { seed: 38, kind: "basalt" },
  contact: { seed: 57, kind: "ice" },
  writing: { seed: 77, kind: "strata" },
  "icy-contact": { seed: 103, kind: "ice" },
  youtube: { seed: 93, kind: "ice" },
};
const clamp = n => Math.min(1, Math.max(0, n));
const smooth = n => { const t = clamp(n); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
function noise(x, y, z, seed) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z);
  const u = smooth(x-a), v = smooth(y-b), w = smooth(z-c);
  function hash(i, j, k) {
    let n = Math.imul(i,374761393) + Math.imul(j,668265263) + Math.imul(k,1274126177) + seed;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  const layer = k => mix(mix(hash(a,b,k),hash(a+1,b,k),u),mix(hash(a,b+1,k),hash(a+1,b+1,k),u),v);
  return mix(layer(c),layer(c+1),w);
}

const low = [78, 76, 94], high = [218, 213, 219];
for (const [id, {seed, kind}] of Object.entries(surfaces)) {
  const width = 512, height = 256;
  const pixels = Buffer.alloc(width * height * 3);
  let state = seed;
  const random = () => ((state = (Math.imul(state,1664525) + 1013904223) >>> 0) / 4294967296);
  const craters = Array.from({length:80}, (_, i) => {
    const y = random()*2-1, az = random()*Math.PI*2, r = Math.sqrt(1-y*y);
    return {x:r*Math.cos(az),y,z:r*Math.sin(az),radius:i < 4 ? .18 + random()*.13 : .018 + random()**2*.12};
  });
  function sample(x,y,z) {
    const octave = f => noise(x*f,y*f,z*f,seed);
    const broad = octave(2.8), grain = octave(13), fine = octave(48);
    const field = broad*.68 + octave(6)*.32;
    let deposit = smooth((field-.32)*2.9);
    if (kind === "strata") deposit = .55*deposit + .45*smooth(.5+.55*Math.sin(y*18+x*7+broad*9));
    if (kind === "ice") deposit = .82*deposit + .18*(1-smooth(Math.abs(field-.5)*27));
    if (kind === "volcanic") deposit = .6*deposit + .4*(1-smooth(Math.abs(field-.48)*15));
    let relief = .86 + .18*grain + .13*fine;
    for (const c of craters) {
      const d2 = 2*(1-x*c.x-y*c.y-z*c.z)/(c.radius*c.radius);
      if (d2 > 1.7) continue;
      const d = Math.sqrt(Math.max(0,d2));
      relief += .17*(1-smooth(Math.abs(d-1)*6))-.24*(1-smooth(d));
    }
    return low.map((v,i)=>Math.round(255*clamp(relief*mix(v,high[i],deposit)/255)));
  }
  for(let j=0;j<height;j++) for(let i=0;i<width;i++){
    const lat = Math.PI*(.5-(j+.5)/height), lon = 2*Math.PI*(i+.5)/width;
    pixels.set(sample(-Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon)),3*(j*width+i));
  }
  const asset = name => fileURLToPath(new URL("../public/images/"+name,import.meta.url));
  await sharp(pixels,{raw:{width,height,channels:3}}).webp({quality:82}).toFile(asset("moon-"+id+".webp"));
  const size=80, disc=Buffer.alloc(size*size*4);
  for(let j=0;j<size;j++) for(let i=0;i<size;i++){
    const x=(i+.5)*2/size-1,y=1-(j+.5)*2/size,r=x*x+y*y;
    if(r>=1)continue;
    const z=Math.sqrt(1-r), brightness=.16+Math.max(0,-.65*x+.46*y+.60*z);
    const rgb=sample(x,y,z).map(v=>Math.min(255,v*brightness));
    disc.set([...rgb,Math.round(255*clamp((1-r)*size*.45))],4*(j*size+i));
  }
  await sharp(disc,{raw:{width:size,height:size,channels:4}}).webp({quality:85}).toFile(asset("moon-"+id+"-disc.webp"));
}
