import { AGC } from '../agc/cpu.js';
import { LunarModule } from './lm.js';
import { CommandModule } from './csm.js';
import { I3 } from './math.js';

export const SCENARIOS = {
  pdi: { rom: 'luminary099', file: 'pdi', craft: 'Eagle', title: 'Descenso motorizado', when: '40 s antes del encendido',
    text: 'El ordenador del Eagle guía los doce minutos de frenado desde 15 km de altura hasta el suelo.' },
  alarm: { rom: 'luminary099', file: 'pdi', craft: 'Eagle', title: 'Descenso con alarmas 1202', when: 'Mismo inicio, radar de encuentro encendido', rr: true,
    text: 'El radar de encuentro roba ciclos a la CPU, como el 20 de julio. El ordenador se satura, reinicia tareas y sigue volando.' },
  p64: { rom: 'luminary099', file: 'p64', craft: 'Eagle', title: 'Últimos 2.300 metros', when: 'Entrada en P64',
    text: 'La nave se endereza y ves el lugar elegido. Puedes dejar que aterrice o tomar tú el control con P66.' },
  early: { rom: 'luminary099', file: 'early', craft: 'Eagle', title: 'Descenso completo', when: '15 min antes del encendido',
    text: 'Desde la maniobra de actitud de P63, con toda la cuenta atrás.' },
  ascent: { rom: 'luminary099', file: 'ascent', craft: 'Eagle', title: 'Despegue desde la Luna', when: '1 min antes del despegue',
    text: 'P12 lleva la etapa de ascenso desde la Base Tranquilidad hasta la órbita.' },
  csm: { rom: 'comanche055', file: 'csm', craft: 'Columbia', title: 'Columbia en órbita lunar', when: 'Collins, solo a bordo',
    text: 'Ordenador del módulo de mando, con Comanche 055, durante el descenso del Eagle.' },
  benchlm: { rom: 'luminary099', file: 'benchlm', craft: 'Banco LM', title: 'Banco de pruebas: Luminary 099', when: 'Recién arrancado, en P00',
    text: 'Ordenador del módulo lunar con la memoria borrable sin datos de misión. Para practicar con el DSKY sin prisas.' },
  benchcm: { rom: 'comanche055', file: 'benchcm', craft: 'Banco CM', title: 'Banco de pruebas: Comanche 055', when: 'Recién arrancado, en P00',
    text: 'Ordenador del módulo de mando con la memoria borrable sin datos de misión.' },
};

const cache = {};
const get = (url, kind) => (cache[url] ??= fetch(url).then((r) => {
  if (!r.ok) throw new Error(`No se pudo cargar ${url} (${r.status})`);
  return kind === 'bin' ? r.arrayBuffer() : r.json();
}).catch((e) => { delete cache[url]; throw e; }));

export function build(id, rope, snap) {
  const s = SCENARIOS[id], agc = new AGC(new Uint8Array(rope));
  let craft;
  if (snap) {
    craft = snap.kind === 'csm' ? CommandModule.restore(agc, snap) : LunarModule.restore(agc, snap);
    craft.crewDone = snap.crewDone || {};
    if (s.rr) craft.rrSteal = true;
  } else {
    craft = new CommandModule(agc, { scenario: 'bench', bench: true, r: [0, 0, 0], v: [0, 0, 0], body: I3(), pipa: s.rom === 'luminary099' ? 0.01 : 0.0585,
      pipaBias: [0, 0, 0], pipaScale: [1, 1, 1] });
    agc.setInput(0o30, 0o41400, 0);              // plataforma encendida, control G&N, temperatura correcta
  }
  return craft;
}
export async function load(id) {
  const s = SCENARIOS[id];
  const [rope, snap] = await Promise.all([get(`roms/${s.rom}.bin`, 'bin'), s.file ? get(`data/${s.file}.json`) : null]);
  return build(id, rope, snap);
}
