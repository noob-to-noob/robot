"""Renders the film to MP4 frame by frame. Run from this folder:

    python tools/render.py                    the whole film, 1080x1920
    python tools/render.py --scene 3          one scene (0..7), the rest are reused
    python tools/render.py --size 540x960     quick draft

Scenes live in out/<size>/, so after an edit you only re-render one.
"""
import argparse, base64, functools, http.server, pathlib, subprocess, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CUTS = [0, 2.2, 3.9, 5.3, 6.4, 7.6, 9.5, 11.7, 14.2]   # same cuts as CUTS in src/film.js
FPS, TAIL = 30, 0.7
X264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', '-color_range', 'tv']


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass


def ffmpeg(*args, **kw):
    return subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', *map(str, args)], **kw)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--size', default='1080x1920'); ap.add_argument('--scene', type=int, choices=range(len(CUTS) - 1)); a = ap.parse_args()
    w, h = map(int, a.size.split('x')); out = ROOT / 'out' / a.size; out.mkdir(parents=True, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    todo = [a.scene] if a.scene is not None else range(len(CUTS) - 1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-swiftshader']); pg = b.new_page()
        pg.on('pageerror', lambda e: print('page error:', e))
        local = ROOT / 'node_modules' / 'three'                      # npm i three@0.180.0 lets it work offline
        if local.exists():
            pg.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', lambda r: r.fulfill(path=str(local / r.request.url.split('three@0.180.0/')[1]), content_type='text/javascript', headers={'access-control-allow-origin': '*'}))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html?w={w}&h={h}&bare'); pg.wait_for_function('window.ready === true', timeout=180000, polling=300)
        for k in todo:
            i0, i1, t0 = round(CUTS[k] * FPS), round(CUTS[k + 1] * FPS), time.time(); tmp = out / f'tmp_{k}.mp4'
            ff = ffmpeg('-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv', *X264, tmp, stdin=subprocess.PIPE)
            for i in range(i0, i1): ff.stdin.write(base64.b64decode(pg.evaluate('t => { film.render(t); return film.jpg(.93) }', i / FPS + .0005)))
            ff.stdin.close()
            if ff.wait(): raise SystemExit(f'ffmpeg failed on scene {k}')
            tmp.replace(out / f'scene_{k}.mp4'); print(f'scene {k}: {i1 - i0} frames, {time.time() - t0:.0f} s', flush=True)
        b.close()
    files = [out / f'scene_{k}.mp4' for k in range(len(CUTS) - 1)]; missing = [f.name for f in files if not f.exists()]
    if missing: return print('not rendered yet:', ', '.join(missing))
    tail = out / 'tail.mp4'; ffmpeg('-f', 'lavfi', '-i', f'color=black:s={w}x{h}:r={FPS}:d={TAIL}', *X264, tail).wait()
    (out / 'list.txt').write_text(''.join(f"file '{f.name}'\n" for f in [*files, tail])); film = out / 'film.mp4'
    if ffmpeg('-f', 'concat', '-safe', 0, '-i', out / 'list.txt', '-i', ROOT / 'sound.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'alimiter=limit=0.88', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', film).wait(): raise SystemExit('joining failed')
    print('done:', film)


if __name__ == '__main__': main()
