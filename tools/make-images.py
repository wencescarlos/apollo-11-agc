"""Dibuja el icono, las pantallas de arranque para iPhone y iPad y la portada para compartir, a partir del propio simulador.
Uso: npm run dev en otra terminal y python3 tools/make-images.py http://localhost:8080 [ruta de Chrome]   (necesita playwright y Pillow)"""
import base64, io, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright
URL = sys.argv[1]; CHROME = sys.argv[2] if len(sys.argv) > 2 else None
PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public'); OUT = PUB + '/img/'; os.makedirs(OUT, exist_ok=True)
FONT = base64.b64encode(open(PUB + '/fonts/jost-latin-wght-normal.woff2', 'rb').read()).decode()
CSS = f"@font-face{{font-family:Jost;src:url(data:font/woff2;base64,{FONT}) format('woff2');font-weight:100 900}}*{{margin:0;box-sizing:border-box}}body{{overflow:hidden;font-family:Jost}}"
# Los dos unos del DSKY, con el corte en bisel de sus segmentos, sobre el horizonte lunar
ONE = '<path d="M28 1.2L25.8 23.6 21.6 20.2 23.3 5.6ZM25.5 26.4L23.3 48.8 19.3 44.2 21.1 29.4Z"/>'
def icon(size, scale=1, round=False):
    r = ' rx="14"' if round else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="{size}" height="{size}"><defs><clipPath id="c"><rect width="64" height="64"{r}/></clipPath><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d6cd"/><stop offset=".35" stop-color="#8f8c85"/><stop offset="1" stop-color="#5b5954"/></linearGradient></defs><g clip-path="url(#c)"><rect width="64" height="64" fill="#0b0f0d"/><g transform="translate(32 32) scale({scale}) translate(-32 -32)"><circle cx="32" cy="102" r="51" fill="url(#m)"/><g fill="#55534e" opacity=".55"><ellipse cx="19" cy="57" rx="5" ry="1.7"/><ellipse cx="41" cy="60.5" rx="6.5" ry="2"/><ellipse cx="36" cy="53.6" rx="2.6" ry=".8"/><ellipse cx="51" cy="56.4" rx="2.4" ry=".8"/></g><g fill="#8dfa7c" stroke="#8dfa7c" stroke-width="2.2"><g transform="translate(6.6 9.6) scale(.74)">{ONE}</g><g transform="translate(23.2 9.6) scale(.74)">{ONE}</g></g></g></g></svg>'''
open(PUB + '/icon.svg', 'w').write(icon(64, 1, True))
PHONES = [(430, 932, 3), (440, 956, 3), (420, 912, 3), (402, 874, 3), (393, 852, 3), (428, 926, 3), (390, 844, 3), (375, 812, 3), (414, 896, 3), (414, 896, 2), (414, 736, 3), (375, 667, 2), (744, 1133, 2), (768, 1024, 2), (810, 1080, 2), (820, 1180, 2), (834, 1194, 2), (834, 1210, 2), (1024, 1366, 2), (1032, 1376, 2)]
RUN = "([t,dt])=>{const a=__app,c=a.craft;a.setSpeed(0);const e=c.t+t;while(c.t<e){c.advance(dt);a.crew&&a.crew.tick(dt)}}"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    def shot(html, w, h, name, colors=0):
        g = b.new_page(viewport={'width': w, 'height': h}); g.set_content(f'<style>{CSS}</style>{html}'); g.evaluate('document.fonts.ready'); g.wait_for_timeout(150); im = Image.open(io.BytesIO(g.screenshot())).convert('RGB'); g.close()
        (im.quantize(colors) if colors else im).save(OUT + name, optimize=True) if name.endswith('png') else im.save(OUT + name, quality=86, optimize=True, progressive=True)
    for n, s, k in [('icon-180.png', 180, 1), ('icon-192.png', 192, 1), ('icon-512.png', 512, 1), ('maskable-512.png', 512, .8)]: shot(icon(s, k), s, s, n)
    links = []
    for w, h, d in PHONES:
        W, H, i = w * d, h * d, round(w * d * .26); n = f'start-{W}x{H}.png'
        shot(f'<div style="width:100vw;height:100vh;background:#4d5453;display:grid;place-content:center"><div style="border-radius:22%;overflow:hidden;width:{i}px;height:{i}px">{icon(i)}</div></div>', W, H, n, 48)
        links.append(f'<link rel="apple-touch-startup-image" media="(device-width:{w}px) and (device-height:{h}px) and (-webkit-device-pixel-ratio:{d}) and (orientation:portrait)" href="img/{n}">')
    # portada
    g = b.new_page(viewport={'width': 1200, 'height': 1500}); g.goto(URL + '/#p64'); g.wait_for_function("window.__app&&__app.craft&&__app.view&&__app.view.r", timeout=60000)
    g.add_style_tag(content='.viewbox{position:fixed!important;inset:0 0 auto 0;width:1200px!important;height:630px!important;max-height:none!important;aspect-ratio:auto!important;z-index:99}.viewbox>:not(#gl){opacity:0!important}')
    g.wait_for_timeout(2500); g.evaluate("()=>{const v=__app.view;v.mode='outside';v.az=.72;v.el=.1;v.zoom=.84;v.touched=true}"); g.evaluate(RUN, [118, .05]); g.evaluate("__app.setSpeed(1)"); g.wait_for_timeout(5000); g.evaluate("__app.setSpeed(0)"); g.wait_for_timeout(500)
    sc = base64.b64encode(g.screenshot(clip={'x': 0, 'y': 0, 'width': 1200, 'height': 630})).decode(); g.close()
    q = b.new_page(viewport={'width': 430, 'height': 1400}, device_scale_factor=2); q.goto(URL + '/#p64'); q.wait_for_function("window.__app&&__app.craft"); q.evaluate(RUN, [118, .05]); q.wait_for_timeout(900); ds = base64.b64encode(q.locator('#el').screenshot()).decode(); q.close()
    shot(f'''<div style="position:relative;width:1200px;height:630px;background:#000;color:#fff"><img src="data:image/png;base64,{sc}" style="position:absolute;left:270px;top:0;width:1200px"><div style="position:absolute;inset:0;background:linear-gradient(90deg,#000 24%,#000c 38%,#0000 58%)"></div>
<div style="position:absolute;left:64px;top:50px;font-size:104px;font-weight:600;line-height:1;letter-spacing:-.01em">Apollo 11</div><div style="position:absolute;left:68px;top:166px;font-size:33px;line-height:1.25;width:480px">Pilota la misión con el software original de 1969</div>
<img src="data:image/png;base64,{ds}" style="position:absolute;left:68px;bottom:52px;height:276px;border-radius:9px;box-shadow:0 0 0 7px #8f9693,0 14px 40px #000"></div>''', 1200, 630, 'portada.jpg')
    # imágenes del menú de inicio: apaisada, con la nave a la derecha, y vertical
    for n, w, h, z, box in [('inicio.jpg', 2700, 1080, .78, (60, 0, 1980, 1080)), ('inicio-v.jpg', 1100, 1000, .8, (0, 0, 1100, 1000))]:
        g = b.new_page(viewport={'width': w, 'height': h + 600}); g.goto(URL + '/#p64'); g.wait_for_function("window.__app&&__app.craft&&__app.view&&__app.view.r", timeout=90000)
        g.add_style_tag(content='.viewbox{position:fixed!important;inset:0 0 auto 0;width:%dpx!important;height:%dpx!important;max-height:none!important;aspect-ratio:auto!important;z-index:99}.viewbox>:not(#gl){opacity:0!important}' % (w, h))
        g.wait_for_timeout(2500); g.evaluate("z=>{const v=__app.view;v.mode='outside';v.az=.72;v.el=.1;v.zoom=z;v.touched=true}", z); g.evaluate(RUN, [118, .05]); g.evaluate("__app.setSpeed(1)"); g.wait_for_timeout(7000); g.evaluate("__app.setSpeed(0)"); g.wait_for_timeout(1500)
        Image.open(io.BytesIO(g.screenshot(clip={'x': 0, 'y': 0, 'width': w, 'height': h}))).convert('RGB').crop(box).save(OUT + n, quality=84, optimize=True, progressive=True); g.close()
    b.close()
# escribe las pantallas de arranque en la página
import re
h = open(PUB + '/index.html').read(); h = re.sub(r'<!-- arranque -->.*?<!-- /arranque -->', lambda m: '<!-- arranque -->\n' + '\n'.join(links) + '\n<!-- /arranque -->', h, flags=re.S); open(PUB + '/index.html', 'w').write(h)
