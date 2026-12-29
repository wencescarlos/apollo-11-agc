// Red primero; si no hay conexión o tarda, la copia guardada. La lista la escribe tools/make-sw.py.
const V = 'agc-e50c76d562', FILES = ['css/style.css','data/as506.json','data/ascent.json','data/benchcm.json','data/benchlm.json','data/comanche055.map.json','data/comanche055.src.txt','data/comanche055.sym.json','data/comanche055.tm.json','data/csm.json','data/dock.json','data/early.json','data/earth.json','data/entry.json','data/final.json','data/launch.json','data/loi.json','data/luminary099.map.json','data/luminary099.src.txt','data/luminary099.sym.json','data/luminary099.tm.json','data/p64.json','data/pdi.json','data/redock.json','data/rteentry.json','data/stars.json','data/tei.json','data/tli.json','data/tli2.json','fonts/LICENSE-CourierPrime.txt','fonts/LICENSE-Jost.txt','fonts/courier-prime-latin-400-normal.woff2','fonts/courier-prime-latin-700-normal.woff2','fonts/jost-latin-wght-normal.woff2','icon.svg','img/icon-180.png','img/icon-192.png','img/icon-512.png','img/maskable-512.png','./','js/agc/cpu.js','js/agc/dsky.js','js/agc/telemetry.js','js/app.js','js/sim/apollo.js','js/sim/crew.js','js/sim/csm.js','js/sim/earth.js','js/sim/flightcrew.js','js/sim/imu.js','js/sim/lm.js','js/sim/lvdc-equations.js','js/sim/lvdc.js','js/sim/math.js','js/sim/optics.js','js/sim/programs.js','js/sim/saturn.js','js/sim/scenarios.js','js/sim/stars.js','js/sim/uplink.js','js/ui/earthview.js','js/ui/panels.js','js/ui/programs.js','js/ui/reference.js','js/ui/saturn.js','js/ui/sound.js','js/ui/telescope.js','js/ui/view.js','js/ui/view3d.js','js/ui/whatif.js','manifest.webmanifest','roms/comanche055.bin','roms/luminary099.bin','vendor/LICENSE-three.txt','vendor/three.core.min.js','vendor/three.module.min.js'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(V).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'no-cache' })))))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const old = () => caches.match(e.request, { ignoreSearch: true });
  e.respondWith((async () => {
    const net = fetch(e.request); net.catch(() => {});
    const slow = new Promise((r) => setTimeout(r, 4000)), first = await Promise.race([net.catch(() => null), slow]);
    return (first?.ok && first) || (await old()) || net;
  })());
});
