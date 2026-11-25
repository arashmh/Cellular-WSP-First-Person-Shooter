"use strict";
// The first-person shooter automaton, embedded by fps/index.html (an iframe). The page decides nothing about the game:
//   1. loads the starting picture (scene.bin) into the state, at load and on Restart, and runs one quiet
//      period of T steps so that the first picture is on the screen
//   2. before every step, writes the seven key registers KW KA KS KD KQ KE KF on every cell (1 while held)
//   3. copies channels R, G, B to the canvas
// The level, the player, doors, enemies, the shot, the perspective view, the shading, the health pips and the
// pain tint are all computed by the weights. The readout line under the picture only reads registers.
//
// Embedding: keys reach the game only while it has focus (click the picture). It pauses when it loses focus.
// URL options: ?map=0 (screen only), ?speed=4, ?autoplay=1 (start without the click cover).
// The parent page may post {fps: 'pause'} / {fps: 'play'} / {fps: 'restart'} / {fps: 'map', on: true|false}.

const Q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);

async function main() {
  const meta = await (await fetch('../models/model.json', {cache: 'no-store'})).json();
  const {W, H, C, CH, T} = meta, [MX, MY, MS] = meta.MAP, SH = MY;
  const scene = new Float32Array(await (await fetch('../models/scene.bin', {cache: 'no-store'})).arrayBuffer());
  const wbuf = new Float32Array(await (await fetch('../models/weights.bin', {cache: 'no-store'})).arrayBuffer());
  const KEYS = meta.KEYS.toLowerCase().split('');            // channels KW KA KS KD KQ KE KF, in this order
  const K0 = CH['K' + meta.KEYS[0]], K1 = K0 + KEYS.length;
  const held = new Set();                                    // keys held on the keyboard
  const touch = new Map();                                   // pointerId -> key, for the on-screen buttons

  await tf.ready();
  const state = tf.variable(tf.tensor(scene, [1, H, W, C]));
  let steps = 0;

  // ---- the network: conv3x3 (+ one 3x3 kernel dilated by FAR cells) -> ReLU -> 1x1 -> ReLU -> 1x1, added to
  // the state. The first layer is evaluated in three pieces so blocks of zeros are not multiplied: every unit
  // reads its own cell (Wc), the first Hn units also read neighbours of channels nb (Wn), and the first Hf of
  // those read cells FAR away of channels far (Wd). The same function as the dense tensors.
  const P = {};
  for (const [nm, t] of Object.entries(meta.tensors)) {
    const size = t.shape.reduce((a, b) => a * b, 1);
    P[nm] = tf.tensor(wbuf.subarray(t.offset, t.offset + size), t.shape);
  }
  const {Hf, Hn, H1, FAR} = meta, [n0, n1] = meta.nb, [f0, f1] = meta.far;
  function forward(x) {
    const a = tf.conv2d(x, P.Wc, 1, 'same');
    const b = tf.conv2d(x.slice([0, 0, 0, n0], [1, H, W, n1 - n0]), P.Wn, 1, 'same');
    const d = tf.conv2d(x.slice([0, 0, 0, f0], [1, H, W, f1 - f0]), P.Wd, 1, 'same', 'NHWC', FAR);
    const pre = tf.concat([
      a.slice([0, 0, 0, 0], [1, H, W, Hf]).add(b.slice([0, 0, 0, 0], [1, H, W, Hf])).add(d),
      a.slice([0, 0, 0, Hf], [1, H, W, Hn - Hf]).add(b.slice([0, 0, 0, Hf], [1, H, W, Hn - Hf])),
      a.slice([0, 0, 0, Hn], [1, H, W, H1 - Hn])], 3);
    const h1 = pre.add(P.b1).relu();
    const h2 = tf.conv2d(h1, P.W2, 1, 'same').add(P.b2).relu();
    const upd = tf.conv2d(h2, P.W3, 1, 'same').add(P.b3);
    return tf.concat([x.slice([0, 0, 0, 0], [1, H, W, 1]), x.slice([0, 0, 0, 1], [1, H, W, C - 1]).add(upd)], 3);
  }
  const down = () => { const s = new Set(held); touch.forEach(k => s.add(k)); return s; };
  function step(keys) {
    tf.tidy(() => {
      // the only input: the same seven numbers written on every cell
      const k = tf.tile(tf.tensor(KEYS.map(c => keys.has(c) ? 1 : 0), [1, 1, 1, KEYS.length]), [1, H, W, 1]);
      const x = tf.concat([state.slice([0, 0, 0, 0], [1, H, W, K0]), k, state.slice([0, 0, 0, K1], [1, H, W, C - K1])], 3);
      state.assign(forward(x));
    });
    steps++;
  }
  const quiet = () => { for (let i = 0; i < T; i++) step(new Set()); };
  const restart = () => { tf.tidy(() => state.assign(tf.tensor(scene, [1, H, W, C]))); steps = 0; quiet(); enPrev = null; };

  // ---- drawing: R G B of the sheet, scaled up by a whole number, no smoothing
  const canvas = $('screen'), ctx = canvas.getContext('2d');
  const small = document.createElement('canvas'); small.width = W; small.height = H;
  const sctx = small.getContext('2d'), img = sctx.createImageData(W, H);
  let showMap = Q.get('map') !== '0';
  function fit() {
    const rows = showMap ? H : SH, box = $('stage').getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    const k = Math.max(1, Math.ceil(box.width * dpr / W));
    canvas.width = W * k; canvas.height = rows * k;
    $('stage').style.aspectRatio = W + ' / ' + rows;
    $('mapB').classList.toggle('on', showMap); $('mapB').textContent = showMap ? 'Map: on' : 'Map: off';
  }
  function draw() {
    const rgb = tf.tidy(() => state.slice([0, 0, 0, CH.R], [1, H, W, 3]).dataSync());
    const px = img.data;
    for (let i = 0; i < W * H; i++) {
      px[i * 4] = rgb[i * 3] * 255; px[i * 4 + 1] = rgb[i * 3 + 1] * 255; px[i * 4 + 2] = rgb[i * 3 + 2] * 255; px[i * 4 + 3] = 255;
    }
    sctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const k = canvas.width / W;
    if (showMap) ctx.drawImage(small, 0, 0, W, H, 0, 0, W * k, H * k);
    else {
      ctx.drawImage(small, 0, 0, W, SH, 0, 0, W * k, SH * k);
      // the health pips are drawn by the automaton under the screen; with the map hidden, copy them into the corner
      ctx.globalAlpha = 0.92;
      ctx.drawImage(small, 1, SH + 5, 16, 5, k, (SH - 6) * k, 16 * k, 5 * k);
      ctx.globalAlpha = 1;
    }
  }

  // ---- the readout: registers read off the state (cell 0,0 holds the shared registers; the map block the rest)
  const HEAD = ['north', 'east', 'south', 'west'];
  // "enemies move" lights when an enemy has actually stepped: a map cell holds an enemy that did not hold one at the last
  // readout (a shot only removes one), and it stays lit for one tick. The enemy phase alone only says enemies MAY step
  // this tick; an enemy outside the reach flood, or none left, stays put.
  let enPrev = null, movedAt = -Infinity;
  function readout() {
    const r = tf.tidy(() => state.slice([0, 0, 0, 0], [1, 1, 1, C]).dataSync());
    const m = tf.tidy(() => state.slice([0, MY, MX, CH.DO], [1, MS, MS, 3]).dataSync());   // DO PL EN
    let doors = 0, enemies = 0;
    const en = new Uint8Array(MS * MS);
    for (let i = 0; i < MS * MS; i++) { if (m[i * 3] > .5) doors++; if (m[i * 3 + 2] > .5) { enemies++; en[i] = 1; } }
    if (enPrev && en.some((v, i) => v && !enPrev[i])) movedAt = steps;
    if (!enPrev) movedAt = -Infinity;
    enPrev = en;
    const moved = steps - movedAt < T;
    const hp = Math.round(r[CH.HP]), head = HEAD[[0, 1, 2, 3].find(h => r[CH['H' + h]] > .5)];
    const clk = Math.round(r[CH.CLK]);
    const keys = KEYS.filter(k => down().has(k)).join(' ').toUpperCase();
    $('hp').innerHTML = Array.from({length: meta.HP0 || 5}, (_, i) => '<i class="' + (i < hp ? 'on' : '') + '"></i>').join('');
    // every field is padded to a fixed number of characters (the font is monospaced) and the "enemies move" note only
    // changes visibility, so the centred line keeps its width and nothing in it shifts as the numbers change
    const pad = (v, n) => String(v).padStart(n, ' '), padR = (v, n) => String(v).padEnd(n, ' ');
    $('read').innerHTML =
      '<span><b>' + pad(hp > 0 ? hp + ' HP' : 'dead', 5) + '</b></span>' +
      '<span>facing <b>' + padR(head, 5) + '</b></span>' +
      '<span>enemies <b>' + pad(enemies, 2) + '</b></span>' +
      '<span>doors open <b>' + pad(doors, 2) + '</b></span>' +
      '<span>tick <b>' + pad(Math.floor(steps / T), 6) + '</b> · count <b>' + pad(clk, String(T - 1).length) + '</b>/' + (T - 1) +
      ' · <em style="visibility:' + (moved ? 'visible' : 'hidden') + '">enemies move</em></span>' +
      '<span class="k">keys <b>' + padR(keys || '–', 15) + '</b></span>';
    document.body.classList.toggle('dead', hp <= 0);
  }

  // ---- focus, pause and the cover
  let started = Q.get('autoplay') === '1', paused = false, perFrame = parseInt(Q.get('speed') || '2', 10) || 2;
  $('speed').value = String(perFrame);
  const cover = $('cover');
  const active = () => started && !paused && document.hasFocus();
  function showCover() {
    const c = !started || !document.hasFocus();
    cover.style.display = c ? 'grid' : 'none';
    cover.querySelector('b').textContent = started ? 'Click to continue' : 'Click to play';
    $('pause').textContent = paused ? 'Play' : 'Pause';
  }
  function begin() { started = true; window.focus(); $('stage').focus({preventScroll: true}); showCover(); }
  cover.addEventListener('pointerdown', e => { e.preventDefault(); begin(); });
  window.addEventListener('blur', () => { held.clear(); touch.clear(); refreshPads(); showCover(); });
  window.addEventListener('focus', showCover);

  const MAP = {w: 'w', a: 'a', s: 's', d: 'd', q: 'q', e: 'e', f: 'f', arrowup: 'w', arrowdown: 's', arrowleft: 'q', arrowright: 'e', ' ': 'f'};
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = MAP[e.key.toLowerCase()];
    if (k) { e.preventDefault(); if (!started) begin(); held.add(k); refreshPads(); }
    if (e.key.toLowerCase() === 'p') { paused = !paused; showCover(); }
  });
  window.addEventListener('keyup', e => { const k = MAP[e.key.toLowerCase()]; if (k) { held.delete(k); refreshPads(); } });

  // on-screen keys: hold to press, several at once (multi-touch)
  const pads = [...document.querySelectorAll('[data-key]')];
  function refreshPads() { const s = down(); pads.forEach(b => b.classList.toggle('down', s.has(b.dataset.key))); }
  pads.forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (!started) begin(); else window.focus(); b.setPointerCapture(e.pointerId); touch.set(e.pointerId, b.dataset.key); refreshPads(); });
    const up = e => { touch.delete(e.pointerId); refreshPads(); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });

  $('pause').onclick = () => { paused = !paused; if (!paused && !started) begin(); showCover(); };
  $('step').onclick = () => { paused = true; started = true; step(down()); draw(); readout(); showCover(); };
  $('tick').onclick = () => { paused = true; started = true; for (let i = 0; i < T; i++) step(i < 12 ? down() : new Set()); draw(); readout(); showCover(); };
  $('restart').onclick = () => { restart(); draw(); readout(); };
  $('speed').onchange = () => { perFrame = parseInt($('speed').value, 10); };
  $('mapB').onclick = () => { showMap = !showMap; fit(); draw(); };
  window.addEventListener('resize', () => { fit(); draw(); });
  window.addEventListener('message', e => {
    const m = e.data || {};
    if (m.fps === 'pause') { paused = true; showCover(); }
    else if (m.fps === 'play') { paused = false; showCover(); }
    else if (m.fps === 'restart') { restart(); draw(); readout(); }
    else if (m.fps === 'map') { showMap = !!m.on; fit(); draw(); }
  });

  // ---- the loop
  let rate = 0, rateAt = performance.now(), rateSteps = 0;
  function frame() {
    if (active()) { const s = down(); for (let i = 0; i < perFrame; i++) step(s); rateSteps += perFrame; draw(); }
    const now = performance.now();
    if (now - rateAt > 500) { rate = rateSteps * 1000 / (now - rateAt); rateAt = now; rateSteps = 0; $('rate').textContent = active() ? Math.round(rate) + ' steps/s' : 'paused'; }
    readout();
    requestAnimationFrame(frame);
  }
  restart(); fit(); draw(); readout(); showCover();
  $('loading').remove();
  requestAnimationFrame(frame);

  // a handle for testing: fpsGame.step(26, 'w'); fpsGame.read('PL')
  window.fpsGame = {
    meta, state, restart: () => { restart(); draw(); }, pause: p => { paused = p; showCover(); },
    step: (n, keys = '') => { const s = new Set(keys); for (let i = 0; i < n; i++) step(s); draw(); readout(); },
    read: name => Array.from(tf.tidy(() => state.slice([0, 0, 0, CH[name]], [1, H, W, 1]).dataSync())),
    get steps() { return steps; }, backend: tf.getBackend(),
  };
  document.body.dataset.ready = '1';
}

main().catch(e => {
  const l = $('loading'); if (l) l.textContent = 'Could not start: ' + e.message + ' (serve this folder over http)';
  console.error(e);
});
