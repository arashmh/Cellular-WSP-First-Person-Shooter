<div align="center">

# Cellular World Models
### Simulating and Rendering a 3D First-Person Game in 3,207 Weights

**Arash Moaddel** · **Ashkan Moaddel** · **Nina Uller**
<br>
ibiLAB · Luleå University of Technology

[🌐 **Online demo**](https://cellular-wsp-first-person-shooter.onrender.com) &nbsp;·&nbsp;
[📄 **Article**](https://comp-minds-research.onrender.com/fps/fps.html) &nbsp;·&nbsp;
[🧠 **Network view**](https://cellular-wsp-first-person-shooter.onrender.com/viz/) &nbsp;·&nbsp;
[📝 **Citation**](#-citation)

</div>

---

A playable Doom-style first-person shooter implemented as one 2D ReLU neural cellular automaton—**3,207 non-zero weights** (out of 168,038 exported parameters; zero training data, zero gradients)—unifies game physics, shortest-path enemy AI, and shaded 3D perspective rendering across **3,584 identical cells** (`64 × 56` sheet, 84 channels per cell). Walk down a shaded corridor, step up to a door and watch it open, turn to face a red enemy coming for you, and shoot before it bites. A human controls the player through **7 key bits** (`W A S D Q E F`) broadcast to every cell, and the page only copies three RGB channels to the display canvas—there is no player position variable, no map array, no collision test, and no separate renderer.

<p align="center"><img src="assets/fps-cellular-world-model-card.gif" width="100%" alt="Cellular World Models: Simulating and Rendering a 3D First-Person Game in 3,207 Weights — animated walkthrough of grid creation, 26-step CA boot, live winning gameplay, and 16×16 internal world model"></p>

<p align="center"><img src="assets/fps-network-tour.gif" width="100%" alt="Tour of the 3D network view: one cell's network, unit by unit, while the game is played"><br>
<sub><b>Inside one cell.</b> The 3D network view: every unit and weight of the cell's rule, animated while the game is played. <a href="assets/fps-network-tour.mp4">MP4</a></sub></p>

## ✨ Key results

| | |
|---|---|
| 🔢 **Architecture** | **3,207 non-zero weights** (`2,975` standard + `232` dilated-4; 168,038 exported, 506,591 dense; 84 channels per cell: 21 static, 63 dynamic). `3,204` active + `3` vestigial dead-end weights (`L1#259, #260`) left intact as an interpretability benchmark |
| ⚡ **Dual-kernel broadcast** | One parallel `3 × 3` kernel dilated by **`FAR = 4`** cuts worst-case broadcast across the `64 × 56` sheet from **54 steps** (`T ≥ 61`) to **15 steps** (`CLK 19`, inside **`T = 26`** — a **3.6× speedup**). Split evaluation (`Wc`, `Wn`, `Wd`) matches dense 2-kernel conv to within **`1.19 × 10⁻⁷`** over 52 steps |
| 🖼️ **Raycast-free 3D** | Four nested perspective planes baked into static coordinates (`SXB, YB, LEFT, DIAG, ENR`) + a **28-bit visibility report** (`FW, FD, FE, LO, LD, RO, RD` × 4 depths). Every pixel computes occlusion via `clear[k]` and latches its shade on `CLK 24` |
| 🎨 **12-weight shader & HUD** | `FRONT`, `SIDE`, and `RECESS` attenuation across 4 depths live in `W3` (**88 fractional floats**), composited with distance fog, weapon silhouette, muzzle flash (`MUZ ∧ KF`), red bite decay (`PAINT`), and global `HP = 0` death tint |
| 🎮 **Local 3 × 3 mechanics** | Atomic `W > S > A > D` handover, shared heading (`H0..H3`), asymmetric proximity doors (`27` weights), 14-cell BFS enemy pursuit with parent pointers (`285` weights), `B1–B3` hitscan beam & queued shots (`105` weights), and `VB` bite broadcast (`70` HUD weights) |
| 🔍 **Weight anatomy** | Only 51 distinct values: **`91.7%` (`2,941`) exact `±1`**, **`97.3%` (`3,119`) exact integers**. **`1,026` weights (`32.0%`)** run game logic; **`2,181` (`68.0%`)** handle visibility, projection, shading, HUD & minimap |
| 📏 **Design-space contrast** | Learned world models (e.g. GameNGen, DIAMOND, Genie) synthesize rich visuals from tens of millions of frames with approximate long-horizon state. This cellular world model trades visual complexity for **zero training, exact persistent state, and infinite horizon** |

Nothing was trained: **0** frames of gameplay, training steps, or gradients. Every non-zero weight belongs to a named module: `clock`, `keys`, `movement`, `reach`, `enemies`, `line of fire`, `doors`, `report`, `screen`, `HUD`, and `map drawing`.

## 🕹️ Demos

| | Page | What it does |
|---|---|---|
| 🧠 | [`viz/`](viz/) | **Inside one cell, in 3D.** All 276 Layer-1 units (274 live + 2 vestigial dead-end units `#259, #260`), 247 Layer-2 units, and all 3,207 non-zero weights drawn directly from `weights.bin`, animated beside the live sheet. Orbit, zoom, click any node for a plain-language explanation, and play from inside. |
| 🎮 | [`fps/`](fps/) | **Play the first-person shooter.** **W / S** forward and back, **A / D** strafe, **Q / E** turn 90°, **F** fire, **P** pause. The top `64 × 40` cells are the 3D screen; the `16 × 16` block beneath it is the live world model drawn by its own cells. Step one step or one tick (26 steps) at a time, or toggle the map off. Runs directly on TensorFlow.js in your browser. |

`index.html` is a hub page that links to both.

## 🚀 Run locally

No build step and no dependencies: the pages are static files (TensorFlow.js is bundled in `js/`; the 3D view loads three.js from jsDelivr). Serve the folder and open the hub:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

The game and the 3D view fetch binary weight files, so they must be served over HTTP rather than opened directly from disk.

## 📁 Repository layout

```
.
├── index.html               hub page: links to the two demos
├── js/
│   ├── blog.js              the demo page's game frame (window.FpsBlog)
│   └── tf.min.js            TensorFlow.js (Apache 2.0), which runs the network in the game
├── models/
│   ├── weights.bin          every tensor of the network, float32 (3,207 non-zero of 168,038 numbers)
│   ├── model.json           layout of weights.bin and the 84-channel map
│   ├── scene.bin            initial state of the sheet: 16×16 level and perspective layout
│   └── model-data.js        channel names, regions, and weight counts for the demo page
├── fps/
│   ├── index.html           demo: play the first-person shooter
│   ├── game.html            the embedded game (TensorFlow.js)
│   └── game.js              writes 7 key bits into every cell, steps the network, copies RGB to canvas
├── viz/index.html           the 3D network view (three.js)
├── assets/                  share card GIF, network-tour GIF/MP4, cover images, favicon
├── llms.txt                 agent-readable summary of the repo and article
├── robots.txt               search & AI crawler allowlist
├── sitemap.xml              XML sitemap
└── CITATION.cff             citation metadata
```

## 👥 Authors

- **Arash Moaddel**, PhD — ibiLAB, Copenhagen
- **Ashkan Moaddel**, PhD student — Luleå University of Technology
- **Nina Uller** — ibiLAB

## 📝 Citation

If you use this work, please cite:

```bibtex
@misc{moaddel2026fps,
  title  = {{Cellular World Models: Simulating and Rendering a 3D First-Person Game in 3,207 Weights}},
  author = {Moaddel, Arash and Moaddel, Ashkan and Uller, Nina},
  year   = {2026},
  month  = dec,
  note   = {comp-minds research, ibiLAB, Copenhagen},
  url    = {https://comp-minds-research.onrender.com/fps/fps.html}
}
```

## 🙏 Acknowledgements

The game runs on [TensorFlow.js](https://www.tensorflow.org/js) (Apache License 2.0). The 3D view uses [three.js](https://threejs.org/).
