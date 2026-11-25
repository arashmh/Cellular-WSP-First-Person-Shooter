<div align="center">

# Cellular Weight-Space Programming
### 3,207 Numbers Run a 3D First Person Shooter

**Arash Moaddel** · **Ashkan Moaddel** · **Nina Uller**
<br>
ibiLAB · Luleå University of Technology

[🌐 **Online demo**](https://cellular-wsp-first-person-shooter.onrender.com) &nbsp;·&nbsp;
[📄 **Article**](https://comp-minds-research.onrender.com/fps/fps.html) &nbsp;·&nbsp;
[🧠 **Network view**](https://cellular-wsp-first-person-shooter.onrender.com/viz/) &nbsp;·&nbsp;
[📝 **Citation**](#-citation)

</div>

---

An AI agent (Claude Fable 5.2, in Claude Code) programmed the weights of a neural cellular automaton directly in weight space, with no training, no data and no gradient descent, and the automaton is a playable first-person shooter. Walk down a shaded corridor, step up to a door and watch it open, turn to face a red enemy that is coming for you, and shoot before it bites. Everything you see and everything that happens is computed by one small network of **3,207 non-zero numbers**, run identically in each of the **3,584 cells** of a 64 × 56 sheet: the game rules and the 3D picture alike. The page writes seven key bits into every cell and copies three colour channels to the canvas; it has no player position, no map, no collision test and no renderer. The rule has the usual neural-cellular-automaton shape (a 3 × 3 convolution, a ReLU, a 1 × 1 layer, another ReLU and a final 1 × 1 layer added to the cell's state) plus one 3 × 3 kernel dilated by four cells, so that news can cross the sheet quickly.

<p align="center"><img src="assets/fps-network-tour.gif" width="100%" alt="Tour of the 3D network view: one cell's network, unit by unit, while the game is played"><br>
<sub><b>Inside one cell.</b> The 3D network view: every unit and weight of the cell's rule, animated while the game is played. <a href="assets/fps-network-tour.mp4">MP4</a></sub></p>

## ✨ Key results

| | |
|---|---|
| 🔢 **Size** | **3,207** non-zero weights and biases of 168,038 numbers in the weight file (84 channels per cell) |
| 🎮 **The game** | movement and turning, collisions, doors, enemies that hunt you along shortest paths, a line of fire, health, and a perspective corridor whose light falls off over four depths |
| ⏱️ **Speed** | **26** steps per game tick, about 0.2 s in the browser |
| 🖼️ **A renderer made of cells** | no ray casting: the cells around the player report what lies ahead, the report floods the sheet in under 26 steps, and every pixel lights itself from a stored perspective layout; two thirds of the weights (**2,181**) draw the picture, **1,026** run the game logic |
| 👾 **Enemies that search** | a breadth-first flood from the player leaves a pointer in every reachable cell, and the enemies walk the pointers: a shortest-path chase in **285** weights |
| 📏 **Comparison** | learned game engines with published sizes range from 381 million to 17 billion parameters (≈119,000× more than this automaton for the smallest) |
| ⚠️ **Limits** | a grid crawler with 90° turns and one action per tick; four cells of view, built for corridors one cell wide; the level and the perspective layout live in the starting picture, not the weights |

Nothing was trained: **0** frames of gameplay, training steps or gradients. Every non-zero weight belongs to a named part of the program: clock, keys, movement, reach, enemies, line of fire, doors, report, screen, HUD and map drawing.

## 🕹️ Demos

| | Page | What it does |
|---|---|---|
| 🧠 | [`viz/`](viz/) | **Inside one cell, in 3D.** The cell's network drawn from its weights (the three first-layer kernels, two hidden layers, outputs and residual update), each unit labelled with the program part it belongs to, beside the sheet it is running. Orbit, zoom, click a node for a plain-language explanation; hold the game's keys to play it from inside. |
| 🎮 | [`fps/`](fps/) | **Play the first-person shooter.** W / S forward and back, A / D sideways, Q / E turn 90°, F fire, P pause. The top 64 × 40 cells are the screen; the 16 × 16 block under it is the level, drawn by its own cells. Step the automaton one step or one tick at a time, or switch the map off. Runs the network with TensorFlow.js in the browser. |

`index.html` is a hub page that links to both.

## 🚀 Run locally

No build step and no dependencies: the pages are static files (TensorFlow.js is included in `js/`; the 3D view loads three.js from jsDelivr). Serve the folder and open the hub:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

The game and the 3D view load binary weight files, so they need to be served over http, not opened from disk.

## 📁 Repository layout

```
.
├── index.html               hub page: links to the two demos
├── js/
│   ├── blog.js              the demo page's game frame (window.FpsBlog)
│   └── tf.min.js            TensorFlow.js (Apache 2.0), which runs the network in the game
├── models/
│   ├── weights.bin          every tensor of the network, float32 (3,207 non-zero of 168,038 numbers)
│   ├── model.json           the layout of weights.bin and the channel map
│   ├── scene.bin            the starting state of the sheet: the level and the perspective layout of every pixel
│   └── model-data.js        channel names, regions and weight counts, for the demo page
├── fps/
│   ├── index.html           demo: play the first-person shooter
│   ├── game.html            the game itself, embedded by index.html
│   └── game.js              writes the held keys into every cell, steps the network, copies R, G, B to the canvas
├── viz/index.html           the 3D network view (three.js)
└── assets/                  the hub's network-view image and game frames, favicon
```

## 👥 Authors

- **Arash Moaddel**, PhD
- **Ashkan Moaddel**, PhD student, Luleå University of Technology
- **Nina Uller**, ibiLAB

The weights, the program and the game were produced by **Claude Fable 5.2** (Anthropic), working as a coding agent in Claude Code, which programmed the weight space directly.

## 📝 Citation

If you use this work, please cite:

```bibtex
@misc{moaddel2026fps,
  title  = {{Cellular Weight-Space Programming: 3,207 Numbers Run a 3D First Person Shooter}},
  author = {Moaddel, Arash and Moaddel, Ashkan and Uller, Nina},
  year   = {2026},
  month  = nov,
  note   = {Blog post, ibiLAB, Copenhagen},
  url    = {https://comp-minds-research.onrender.com/fps/fps.html}
}
```

## 🙏 Acknowledgements

The game runs on [TensorFlow.js](https://www.tensorflow.org/js) (Apache License 2.0). The 3D view uses [three.js](https://threejs.org/).
