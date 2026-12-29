// Compara aea.js con yaAGS instrucción a instrucción. Uso: node test/compare-ags.js ./reference-ags public/roms/fp6.bin 40000000 997
import { AEA, P } from '../public/js/agc/aea.js'; import { readFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const [bin,rom,n,ev]=process.argv.slice(2);const ref=execFileSync(bin,[rom,n,ev],{maxBuffer:1e9}).toString().split('\n').filter(l=>/^\d+ |^MEM/.test(l));
const c=new AEA(readFileSync(rom));let h=0,r=12345,li=0;c.onOutput=(t,d)=>{h=(Math.imul(h,31)+t*7+d)>>>0;if(t===0o40&&!(d&0o10))c.o[16]|=0o10};const R=()=>r=(Math.imul(r,1103515245)+12345)>>>0;
for(let k=0;k<+n;k++){c.step();if(k%97===0){R();const p=((r>>>16)&0xffff)%6,q=((r>>>8)%59)-29;c.i[9+p]=(c.i[9+p]+(32+q)*0o100)&0o377700}
if(k%5003===0){R();c.i[(r>>>16)%3]=(r>>>5)&0o377774}if(k%40009===0){R();c.i[4]=0o377777&~(((r>>>12)&0o77)<<9)}
if(k%+ev===0){const s=[k,c.pc.toString(8),c.a.toString(8),c.q.toString(8),c.x.toString(8),c.ov,c.halt,c.cycle,h].join(' ');if(s!==ref[li]){console.log('DISTINTO en',k,'\n js ',s,'\n ref',ref[li],'inst',c.m[+('0o'+ref[li-1].split(' ')[1])].toString(8));process.exit(1)}li++}}
let m=0;for(const x of c.m)m=(Math.imul(m,31)+x)>>>0;console.log(n,'instrucciones iguales',ref.at(-1),'MEM '+m,'fallos de tiempo',c.faults,(c.cycle/1024000).toFixed(1)+' s')
