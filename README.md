# My spaceship becomes a robot

![My spaceship becomes a robot](cover.jpg)

The ship from №1 falls apart in mid-air and becomes a huge robot. The scene is 784 lines of code, no 3D models inside. An original robot, not affiliated with any toy or movie brand.

**[▶ Open it in your browser](https://noob-to-noob.github.io/robot/)** · [Watch the video](https://youtube.com/shorts/1azIxmvYv-o)

## What I asked

A viewer said “try a transformer”. I said: “I want him to transform in mid-air. Like this: zhoo-zhoo-zhoo! Boom! Ba-boom, boom, boom! Achoo! Transformed.”

## How to use

Press **Play**. Sound on.

To run it on your computer: `python3 -m http.server 8000` in this folder, then open http://localhost:8000 (a double click will not work, browsers block modules from disk). Low on power? Add `?w=540&h=960&aa=0` to the address.

Make an MP4 (needs Python, ffmpeg and Playwright):

```bash
pip install playwright numpy scipy && playwright install chromium
python tools/render.py --size 540x960   # draft
python tools/render.py                  # 1080x1920
```

Want to change something? Scenes, camera and rhythm: `src/film.js`. The robot: `src/robot.js`. The ship: `src/ship.js`. Sound: `tools/sound.py`. Hits are timed twice, in `BEAT` (film.js) and `beats` (sound.py), so move both.

> **Noob note #6.** Can’t explain it? Just make the sounds.

---
**[More things a noob asked an AI to build](https://github.com/noob-to-noob)** · [The channel, AI, Noob to Noob](https://www.youtube.com/@AINoobToNoob) · [New to GitHub? Start here](https://github.com/noob-to-noob/start-here)
