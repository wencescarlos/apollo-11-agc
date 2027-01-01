import { len, dot } from '../sim/math.js';
/*
 * El narrador de los vuelos reales: cuenta lo que se ve cuando no hay grabaciones. Solo mira la nave, y calla en cuanto el vuelo se aparta de la historia,
 * porque entonces hablan las voces ficticias. En el descenso del Apolo 11 no interviene: ahí están los de verdad.
 */
/** V: las voces. past: marca lo que ya ha ocurrido sin decirlo, al empezar o al volver de la cámara rápida. */
export function narrate(V, c, d, past) {
  const id = V.id || '', F = c.flight || 11, m = c.marks || {}, say = (k, on) => { if (!on || V.said.has('g_' + k)) return; if (past) V.said.add('g_' + k); else V.narr(k); };
  V.n0 ??= c.t; if (V.n0 > c.t || V.nid !== id) { V.n0 = c.t; V.nid = id; } const t = c.t - V.n0;
  if (/^(m\d|c\d|t\d)/.test(id)) return;
  if (id === 'csm') { if (!past) say('csm', t > 4); return; } if (id === 'stars') { if (!past) say('stars', t > 4); return; }
  if (c.stage) { lunar(V, c, d, id, F, t, say, past); return; }
  if (c.tank) return;
  if (c.phase === 'launch') {
    const other = F !== 11; if (!past) say('s' + F, other && t > 2 && c.met < -5); if (!other) return;
    say('lup', c.met > (F === 9 || F === 16 ? 14 : 20) && F !== 12 && F !== 17 && F !== 8 && c.met < 60); say('lq', c.met > 78 && F !== 17); say('l2', m.ign2 !== undefined && c.met > m.ign2 + 3); say('lt', m.let !== undefined); say('l3', c.stack === 'S4' && c.engines > 0); say('lo', !!c.ended && c.met > c.ended + 4);
  } else if (c.phase === 'tli') {
    if (!past) say('tli0', t > (F === 11 || F === 10 ? 24 : 3) && m.reign === undefined); if (m.reign !== undefined) { const b = c.met - m.reign; say('tli1', b > (F === 11 && id === 'tli' ? 12 : 1)); say('tli2', b > 110); } say('tli3', !!c.ended && c.met > c.ended + 2);
  } else if (c.phase === 'dock') { if (!past) say('dock0', t > 2 && !c.docked); say('dock1', !c.docked && m.sepT !== undefined && c.t > m.sepT + 22); say('dock2', !!c.docked); }
  else if (c.phase === 'redock') { if (!past) say('red0', t > 2 && !c.docked); say('red1', !!c.docked); }
  else if (c.phase === 'burn') {
    const k = /loi$/.test(id) ? 'loi' : 'tei'; if (!past) say(k + '0', t > 2 && m.sps === undefined); if (m.sps !== undefined && c.thrust > 1000) { say(k + '1', c.met > m.sps + 2); if (k === 'loi') say('loi2', c.met > m.sps + 95); } say(k === 'loi' ? 'loi3' : 'tei2', !!c.ended && c.met > c.ended + 2);
  } else if (c.phase === 'entry') {
    const G = c.gload || 0; V.top = Math.max(V.top && !past ? V.top : 0, G); if (!past) say(F === 13 ? 'e13' : 'e0', t > 3 && G < 0.05); say('e1', m.g05 !== undefined || G > 0.05); say('e2', G > 1.5); say('e3', V.top > 4 && G < 2.4 && !c.chute); say('e4', m.drogue !== undefined); say('e5', !!c.chute?.mt && c.t > c.chute.mt + 9); say('e6', !!c.landed && !c.destroyed && c.t > c.touchdown.t + 2);
    if (c.rec?.S.real) { const { S, T } = c.rec; say('r_over', S.over && T > 9); say('r_up', !S.over && T > 9); say('r_bags', T > S.bag + 2); say('r_flip', S.over && T > S.up + 1); say('r_dawn', !!S.dawn && T > S.up + 120); say('r_swim', T > S.swim + 2); say('r_collar', T > S.collar); say(S.grey ? 'r_grey' : 'r_out', T > S.hatch + 3); say('r_ship', T >= S.ship); say('r_dock', T >= S.dock + 20); say('r_lift', T >= S.lift); say(S.mqf ? 'r_mqf' : 'r_deck', T >= S.deck); }
  }
}
function lunar(V, c, d, id, F, t, say, past) {
  if (c.scenario === 'ascent') { const up = c.liftoff ? c.t - c.liftoff : -1; if (!past) say('as0', t > 2 && up < 0); say('as1', up > 1); say('as2', up > 13); say('as3', up > 130); say('as4', up > 200 && c.thrust === 0); return; }
  if (c.docked) { const b = c.burn; if (!past) say('pc0', t > 3 && b?.on == null); say('pc1', b?.on != null && c.t > b.on + 2); say('pc2', b?.off != null && c.t > b.off + 3); return; }
  if (id === 'early') { if (!past) say('early', t > 3); return; } if (F === 11 || c.scenario !== 'descent') return;
  const h = c.altitude(), p = d.prog; if (!past) say('d0', t > 2 && p === '63' && !c.ignited); if (p === '63') { if (c.thrust > 1000) V.lit ??= c.t; if (V.lit > c.t) V.lit = c.t; const b = V.lit !== undefined && c.ignited ? c.t - V.lit : 0; say('d1', b > 1); say('d2', c.thrust > 30000); if (!past) say('p' + F, b > 75); say('d3', !!(V.sym?.FLAGWRD0 && c.agc.erasable[V.sym.FLAGWRD0 + 11] & 0o200)); // el ordenador ya usa el radar
    say('d4', b > 300 && c.thrust > 0 && c.thrust < 32000 && h < 9000); }
  say('d5', p === '64'); say('d6', p === '66' && !c.landed); say('d7', h < 100 && h > 40 && !c.landed); say('d8', !!c.landed && !!c.touchdown?.ok && c.t > c.touchdown.t + (V.queue.length || V.playing ? 99 : 12));
}
