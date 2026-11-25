/* Figures and interactions of the first-person shooter blog post. Plain script, no build step, works from disk
 * (except the two iframes, the game and the 3D view, which need the folder served over http).
 *
 * Needs, in this order:  models/model-data.js  js/blog.js
 *
 * Every widget is a function that fills an empty container:   FpsBlog.mountLive('fps-live')  etc.
 * On DOMContentLoaded every container with one of the default ids (FpsBlog.DEFAULT_IDS) is mounted
 * automatically; put  <div id="fps-live"></div>  in the page and it appears. See README.md.
 */
(function () {
  'use strict';
  const MODEL = window.FPS_MODEL, FIG = window.FPS_FIG;
  const NS = 'http://www.w3.org/2000/svg';
  const css = getComputedStyle(document.documentElement);
  const V = (n, d) => (css.getPropertyValue(n).trim() || d);
  const INK = V('--ink', '#1b1d21'), INK2 = V('--ink2', '#4a4f57'), DIM = V('--dim', '#6b7079'),
    FAINT = V('--faint', '#9aa0a8'), RULE = V('--rule', '#e4e6ea'), ACC = V('--accent', '#0f6e63');
  const S1 = '#2b5fae', S2 = '#c2531b', S3 = '#0b8f7d', S4 = '#b07a10', S5 = '#7a3fe0';
  const M = MODEL.model, GW = M.grid[0], GH = M.grid[1], SW = M.screen[0], SH = M.screen[1];
  const MX = M.map.x, MY = M.map.y, MS = M.map.size, T = M.T;
  const CHN = MODEL.channels.list.map(c => c.name), CHI = {}; CHN.forEach((n, i) => { CHI[n] = i; });
  const GROUP_COL = { alive: '#9aa0a8', 'screen layout': '#39a0e6', 'map layout': '#d9a91a', keys: S5, 'shared registers': S3,
    'map state': S4, report: S1, 'pixel latch': S2, colour: '#d0261f' };
  const PART_COL = { clock: '#7a7f88', keys: S5, movement: S3, reach: '#39a0e6', enemies: '#d0261f', 'line of fire': S4,
    doors: S1, report: '#1f3f7a', screen: S2, hud: '#b4436c', 'map drawing': '#9aa0a8' };
  const HEAD = ['north', 'east', 'south', 'west'], DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const fmt = v => {
    if (typeof v !== 'number' || !isFinite(v)) return String(v);
    if (Number.isInteger(v)) return v.toLocaleString('en-US');
    const a = Math.abs(v);
    if (a >= 1000) return Math.round(v).toLocaleString('en-US');
    if (a >= 10) return v.toFixed(1).replace(/\.0$/, '');
    return (+v.toPrecision(3)).toString();
  };

  // ---------------------------------------------------------------- styles (scoped to .fp)
  const STYLE = `
.fp { font: 13px/1.45 var(--sans, -apple-system, "Helvetica Neue", Arial, sans-serif); color: ${INK}; }
.fp * { box-sizing: border-box; }
.fp .fp-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; }
.fp .fp-sp { flex: 1; }
.fp button.fp-b { font-weight: 500; font-size: 12.5px; line-height: 1; font-family: inherit; border: 1px solid ${RULE}; background: #fff; color: ${INK}; border-radius: 8px; padding: 7px 10px; cursor: pointer; }
.fp button.fp-b:hover { border-color: ${FAINT}; }
.fp button.fp-b.on { background: ${INK}; border-color: ${INK}; color: #fff; }
.fp button.fp-b.acc { background: ${ACC}; border-color: ${ACC}; color: #fff; }
.fp .fp-seg { display: inline-flex; flex-wrap: wrap; border: 1px solid ${RULE}; border-radius: 8px; overflow: hidden; }
.fp .fp-seg button { font-weight: 500; font-size: 12px; line-height: 1; font-family: inherit; border: 0; border-right: 1px solid ${RULE}; background: #fff; padding: 7px 9px; cursor: pointer; color: ${INK2}; }
.fp .fp-seg button:last-child { border-right: 0; }
.fp .fp-seg button.on { background: ${ACC}; color: #fff; }
.fp select.fp-sel { font-size: 12.5px; font-family: inherit; border: 1px solid ${RULE}; border-radius: 8px; padding: 5px 7px; background: #fff; color: ${INK}; max-width: 100%; }
.fp label.fp-l { font-size: 12px; color: ${DIM}; display: inline-flex; gap: 6px; align-items: center; }
.fp input[type=range] { accent-color: ${ACC}; }
.fp canvas.fp-px, .fp img.fp-px { width: 100%; display: block; image-rendering: pixelated; image-rendering: crisp-edges; border-radius: 10px; border: 1px solid #25272b; background: #000; }
.fp .fp-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: ${INK2}; margin-top: 8px; }
.fp .fp-legend i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; border: 1px solid rgba(0,0,0,.08); }
.fp-tip { position: fixed; pointer-events: none; z-index: 60; background: #fff; border: 1px solid ${RULE}; border-radius: 8px; box-shadow: 0 6px 22px rgba(0,0,0,.12); padding: 8px 11px; font: 12.5px/1.45 var(--sans, -apple-system, "Helvetica Neue", Arial, sans-serif); color: ${INK}; max-width: 360px; display: none; }
.fp-tip b { font-weight: 650; } .fp-tip .d { color: ${DIM}; } .fp-tip code { font: 11.5px var(--mono, ui-monospace, Menlo, monospace); }
.fp svg { display: block; width: 100%; height: auto; overflow: visible; }
.fp svg text { font-family: inherit; }
.fp .fp-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; align-items: start; }
.fp .fp-grid2.w { grid-template-columns: 1.35fr 1fr; }
@media (max-width: 760px) { .fp .fp-grid2, .fp .fp-grid2.w { grid-template-columns: 1fr; } }
.fp .fp-t { font-weight: 700; font-size: 13px; line-height: 1.3; margin: 0 0 2px; }
.fp .fp-s { font-size: 12px; color: ${DIM}; margin: 0 0 8px; }
.fp .fp-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-top: 12px; }
.fp .fp-tiles div { background: #fff; border: 1px solid ${RULE}; border-radius: 10px; padding: 10px 12px; font-size: 12px; color: ${DIM}; }
.fp .fp-tiles b { display: block; font-weight: 700; font-size: 22px; line-height: 1.2; color: ${INK}; }
.fp .fp-say { background: #f7f8fa; border: 1px solid ${RULE}; border-radius: 8px; padding: 8px 10px; font-size: 12.5px; color: ${INK2}; min-height: 42px; }
.fp .fp-mono { font: 12px/1.5 var(--mono, ui-monospace, Menlo, monospace); }
.fp .fp-strip { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; }
.fp .fp-strip figure { margin: 0; flex: 0 0 132px; font-size: 11px; color: ${DIM}; text-align: center; cursor: pointer; }
.fp .fp-strip figure img { width: 132px; image-rendering: pixelated; border-radius: 6px; border: 2px solid transparent; display: block; }
.fp .fp-strip figure.on img { border-color: ${ACC}; }
/* iframes: the game and the 3D view */
.fp.fp-frame { position: relative; border-radius: 14px; overflow: hidden; border: 1px solid #25272b; background: #0c0d0f; height: 720px; }
.fp.fp-frame iframe { width: 100%; height: 100%; border: 0; display: block; }
.fp.fp-frame .cover { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; color: #d9d6cf; font-size: 14px; background: #0c0d0f; cursor: pointer; overflow: hidden; }
.fp.fp-frame .cover .poster { position: absolute; inset: -24px; background: #0c0d0f center / cover no-repeat; filter: blur(7px) saturate(1.1); opacity: .9; transition: filter .3s, opacity .3s; image-rendering: pixelated; }
.fp.fp-frame .cover .poster.sharp { inset: 0; filter: blur(2.5px) saturate(1.05); background-size: contain; }
.fp.fp-frame .cover:hover .poster { filter: blur(4px) saturate(1.15); opacity: 1; }
.fp.fp-frame .cover:hover .poster.sharp { filter: blur(1px); }
.fp.fp-frame .cover .card { position: relative; background: rgba(12,13,15,.72); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); border: 1px solid rgba(255,255,255,.12); border-radius: 18px; padding: 24px 30px 18px; box-shadow: 0 18px 50px rgba(0,0,0,.45); max-width: calc(100% - 40px); }
.fp.fp-frame .cover b { display: block; font-size: 22px; color: #fff; margin-bottom: 6px; }
.fp.fp-frame .cover span.go { display: inline-block; margin-top: 14px; background: #39e6b0; color: #0c0d0f; font-weight: 700; border-radius: 8px; padding: 8px 14px; }
.fp.fp-frame .cover:hover span.go { background: #5ff0c3; }
@media (max-width: 760px) { .fp.fp-frame { height: 600px; } }
`;
  function injectStyle() {
    if (document.getElementById('fp-style')) return;
    const s = document.createElement('style'); s.id = 'fp-style'; s.textContent = STYLE; document.head.appendChild(s);
  }

  // ---------------------------------------------------------------- small DOM / SVG helpers
  function h(tag, attrs, parent, html) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k === 'style') e.style.cssText = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (html !== undefined) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  function s(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function root(id, cls) {
    injectStyle();
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) throw new Error('FpsBlog: no element #' + id);
    el.innerHTML = '';
    el.classList.add('fp');
    if (cls) cls.split(' ').forEach(c => el.classList.add(c));
    return el;
  }
  let tipEl = null;
  function tip(e, html) {
    if (!tipEl) { injectStyle(); tipEl = h('div', { class: 'fp-tip' }, document.body); }
    tipEl.innerHTML = html; tipEl.style.display = 'block';
    const w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 16;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14;
    if (y + hh > innerHeight - 8) y = e.clientY - hh - 14;
    tipEl.style.left = Math.max(8, x) + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
  }
  const untip = () => { if (tipEl) tipEl.style.display = 'none'; };
  function hover(el, html) {
    el.addEventListener('mousemove', e => { const t = typeof html === 'function' ? html(e) : html; if (t) tip(e, t); else untip(); });
    el.addEventListener('mouseleave', untip);
  }
  function seg(parent, items, value, onChange) {
    const box = h('div', { class: 'fp-seg' }, parent);
    items.forEach(([v, label, title]) => {
      const b = h('button', title ? { title } : null, box, label);
      if (v === value) b.classList.add('on');
      b.onclick = () => { box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); onChange(v); };
    });
    return box;
  }
  function legend(parent, items) {
    const l = h('div', { class: 'fp-legend' }, parent);
    items.forEach(([col, txt]) => h('span', null, l, '<i style="background:' + col + '"></i>' + txt));
    return l;
  }
  const lin = (d0, d1, r0, r1) => v => r0 + (v - d0) / (d1 - d0) * (r1 - r0);
  const logs = (d0, d1, r0, r1) => v => r0 + (Math.log10(v) - Math.log10(d0)) / (Math.log10(d1) - Math.log10(d0)) * (r1 - r0);
  function niceTicks(lo, hi, n) {
    const span = hi - lo, raw = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(m => span / m <= (n || 5)) || 10 * mag;
    const out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(+v.toFixed(10));
    return out;
  }
  function axes(svg, o) {
    const g = s('g', null, svg);
    (o.yt || []).forEach(v => {
      const y = o.ys(v);
      s('line', { x1: o.x0, x2: o.x1, y1: y, y2: y, stroke: '#eef0f3' }, g);
      s('text', { x: o.x0 - 6, y: y + 3.5, 'text-anchor': 'end', 'font-size': 10.5, fill: DIM }, g, (o.yf || fmt)(v));
    });
    (o.xt || []).forEach(v => {
      const x = o.xs(v);
      s('line', { x1: x, x2: x, y1: o.y1, y2: o.y1 + 4, stroke: FAINT }, g);
      s('text', { x, y: o.y1 + 16, 'text-anchor': 'middle', 'font-size': 10.5, fill: DIM }, g, (o.xf || fmt)(v));
    });
    s('line', { x1: o.x0, x2: o.x1, y1: o.y1, y2: o.y1, stroke: FAINT }, g);
    if (o.xl) s('text', { x: (o.x0 + o.x1) / 2, y: o.y1 + 33, 'text-anchor': 'middle', 'font-size': 11.5, fill: INK2 }, g, o.xl);
    if (o.yl) s('text', { x: 12, y: (o.y0 + o.y1) / 2, transform: 'rotate(-90 12 ' + (o.y0 + o.y1) / 2 + ')', 'text-anchor': 'middle', 'font-size': 11.5, fill: INK2 }, g, o.yl);
    return g;
  }
  const pathD = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  function visible(el, cb) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { threshold: 0.05 }).observe(el);
  }
  function pxImg(parent, src, style) { const im = h('img', { class: 'fp-px', src, alt: '', style: style || '' }, parent); return im; }
  function slider(parent, max, value, onInput) {
    const r = h('input', { type: 'range', min: 0, max, value, step: 1, style: 'flex:1;min-width:140px' }, parent);
    r.oninput = () => onInput(+r.value); return r;
  }

  // ---------------------------------------------------------------- the recorded state (the article's figure data; not used by the demo page)
  function decodeState(enc) {
    const N = GW * GH;
    return enc.map(c => {
      const a = new Float32Array(N);
      if (typeof c === 'number') { a.fill(c); return a; }
      const [lo, hi, b64] = c, bin = atob(b64);
      for (let i = 0; i < N; i++) a[i] = lo + bin.charCodeAt(i) / 255 * (hi - lo);
      return a;
    });
  }
  let SNAP = null, SETTLED = null;
  const snap = () => SNAP || (SNAP = decodeState(FIG.snap.state));
  const settled = () => SETTLED || (SETTLED = decodeState(FIG.settled.state));
  const groupOf = name => MODEL.channels.list[CHI[name]].group;

  // a sequential ramp (dark blue -> light), and a diverging one for negative values
  const RAMP = ['#0b1020', '#1b3a6b', '#2b5fae', '#5d9be0', '#bfe0ff', '#fff6cf'].map(x => [1, 3, 5].map(i => parseInt(x.substr(i, 2), 16)));
  function ramp(t) {
    t = Math.max(0, Math.min(1, t)) * (RAMP.length - 1);
    const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i;
    return [0, 1, 2].map(k => Math.round(RAMP[i][k] + (RAMP[i + 1][k] - RAMP[i][k]) * f));
  }
  function paintRGB(cv, st) {
    cv.width = GW; cv.height = GH;
    const ctx = cv.getContext('2d'), id = ctx.createImageData(GW, GH), px = id.data, R = st[CHI.R], G = st[CHI.G], B = st[CHI.B];
    for (let i = 0; i < GW * GH; i++) { px[i * 4] = R[i] * 255; px[i * 4 + 1] = G[i] * 255; px[i * 4 + 2] = B[i] * 255; px[i * 4 + 3] = 255; }
    ctx.putImageData(id, 0, 0);
  }
  function paintChannel(cv, a) {
    cv.width = GW; cv.height = GH;
    let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const ctx = cv.getContext('2d'), id = ctx.createImageData(GW, GH), px = id.data, span = hi - lo || 1;
    for (let i = 0; i < GW * GH; i++) { const c = hi === lo ? (hi ? [93, 155, 224] : [11, 16, 32]) : ramp((a[i] - lo) / span); px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255; }
    ctx.putImageData(id, 0, 0);
    return [lo, hi];
  }

  // what a cell of the sheet is, in words
  const LEVEL = FIG && FIG.level;   // FIG holds the recorded data of the article's figures; the demo page does not use it
  function regionOf(y, x) {
    if (y < SH) return 'screen';
    if (y >= MY && y < MY + MS && x >= MX && x < MX + MS) return 'map';
    if (y >= SH + 5 && y <= SH + 9 && x >= 1 && x <= 16) return 'hud';
    return 'filler';
  }
  function describeCell(st, y, x) {
    const i = y * GW + x, v = n => st[CHI[n]][i], r = regionOf(y, x);
    let t = '<b>cell x ' + x + ', y ' + y + '</b> · ';
    if (r === 'screen') {
      const sxb = Math.round(v('SXB')), yb = Math.round(v('YB'));
      t += 'a <b>screen pixel</b><br><span class="d">It stores where it is in the perspective picture: inside ' + (sxb - 1) + ' of the 4 wall planes across (SXB ' + sxb + '), ' + (yb - 1) + ' down (YB ' + yb + '), ' + (v('LEFT') > .5 ? 'left' : 'right') + ' half' + (v('DIAG') > .5 ? ', in the side-wall wedge' : '') + (v('ENR') > .5 ? ', inside the enemy sprite up to depth ' + (Math.round(v('ENR')) - 1) : '') + (v('GUN') > 0 ? ', part of the gun' : '') + (v('MUZ') > .5 ? ', the muzzle' : '') + '.</span>';
      const lat = ['WSH', 'DSH', 'ESP', 'DARK'].filter(m => v(m) > 1e-3).map(m => m + ' ' + fmt(v(m)));
      t += '<br>latched: <b>' + (lat.join(', ') || 'nothing (fog)') + '</b>';
    } else if (r === 'map') {
      const ry = y - MY, rx = x - MX, ch = LEVEL[ry][rx];
      const what = v('PL') > .5 ? 'the player' : v('EN') > .5 ? 'an enemy' : ch === '#' ? 'wall' : ch === 'D' ? (v('DO') > .5 ? 'an open door' : 'a closed door') : 'floor';
      t += 'a <b>map cell</b> (row ' + ry + ', col ' + rx + '): <b>' + what + '</b>';
      const flags = ['REACH', 'B1', 'B2', 'B3', 'P0', 'P1', 'P2', 'P3', 'BITE'].filter(n => v(n) > .5);
      if (flags.length) t += '<br><span class="d">flags: ' + flags.join(' ') + '</span>';
    } else if (r === 'hud') {
      t += 'the <b>HUD</b> strip under the screen' + (v('HUDT') > 0 ? ': pip slot ' + Math.floor(v('HUDT')) + ', lit while HP > ' + Math.floor(v('HUDT')) : '');
    } else t += 'a <b>filler</b> cell: it keeps the shared registers like every other cell, and shows black';
    t += '<br><span class="d">shared registers here: CLK ' + fmt(v('CLK')) + ', HP ' + fmt(v('HP')) + ', heading ' + HEAD[[0, 1, 2, 3].find(k => v('H' + k) > .5)] + '</span>';
    return t;
  }

  // the map as SVG: walls, doors, reach flood, pointers, line of fire, enemies, player
  function drawMap(svg, tk, mp, opts) {
    opts = opts || {};
    svg.innerHTML = '';
    const c = 20, R = (y, x, a) => s('rect', Object.assign({ x: x * c, y: y * c, width: c, height: c }, a), svg);
    svg.setAttribute('viewBox', '0 0 ' + MS * c + ' ' + MS * c);
    const reach = new Set((mp.REACH || []).map(p => p.join(','))), fire = new Set([].concat(mp.B1 || [], mp.B2 || [], mp.B3 || []).map(p => p.join(',')));
    const open = new Set((tk.DO || []).map(p => p.join(',')));
    for (let y = 0; y < MS; y++) for (let x = 0; x < MS; x++) {
      const ch = LEVEL[y][x], k = y + ',' + x;
      let f = ch === '#' ? '#2a2e36' : '#f4f5f7';
      if (ch !== '#' && reach.has(k) && opts.reach !== false) f = '#d8ecf9';
      if (fire.has(k)) f = '#cfeedd';
      R(y, x, { fill: f, stroke: ch === '#' ? '#2a2e36' : '#e6e8ec', 'stroke-width': .5 });
      if (ch === 'D') R(y, x, { fill: open.has(k) ? 'none' : '#3f74c9', stroke: '#3f74c9', 'stroke-width': 2.5, x: x * c + 2, y: y * c + 2, width: c - 4, height: c - 4, rx: 2 });
      const p = mp.ptr ? mp.ptr[y * MS + x] : '.';
      if (opts.pointers !== false && p !== '.' && ch !== '#') {
        const [dy, dx] = DIRS[+p], cx = x * c + c / 2, cy = y * c + c / 2;
        s('line', { x1: cx - dx * 5, y1: cy - dy * 5, x2: cx + dx * 6, y2: cy + dy * 6, stroke: '#5d9be0', 'stroke-width': 1.6, 'marker-end': '' }, svg);
        s('circle', { cx: cx + dx * 6, cy: cy + dy * 6, r: 1.8, fill: '#5d9be0' }, svg);
      }
    }
    (tk.EN || []).forEach(([y, x]) => s('circle', { cx: x * c + c / 2, cy: y * c + c / 2, r: 7, fill: '#d0261f', stroke: '#fff', 'stroke-width': 1.5 }, svg));
    if (tk.PL) {
      const [y, x] = tk.PL, cx = x * c + c / 2, cy = y * c + c / 2, a = [0, 90, 180, 270][tk.H];
      s('path', { d: 'M0,-8 L6.5,6 L0,3 L-6.5,6 Z', transform: 'translate(' + cx + ',' + cy + ') rotate(' + a + ')', fill: '#16a34a', stroke: '#fff', 'stroke-width': 1.3 }, svg);
    }
    return svg;
  }
  const MAP_LEGEND = [['#2a2e36', 'wall'], ['#3f74c9', 'door (outline: open)'], ['#16a34a', 'player, pointing where it faces'], ['#d0261f', 'enemy'],
    ['#d8ecf9', 'reached by the flood (arrows: each cell\'s pointer)'], ['#cfeedd', 'line of fire B1 B2 B3']];
  function tickText(tk) {
    const d = (tk.EN_DEPTH || []).filter(x => x !== null && x !== undefined);
    return '<b>' + (tk.label || '') + '</b>' + (tk.keys ? ' (key ' + tk.keys + ' held for 12 steps)' : '') + ' · HP <b>' + tk.HP + '</b> · facing <b>' + HEAD[tk.H] + '</b> · enemies <b>' + tk.EN.length + '</b>' +
      (d.length ? ' · nearest in view at depth <b>' + Math.min(...d) + '</b>' : '') + (tk.DO.length ? ' · door open at ' + tk.DO.map(p => '(' + p + ')').join(' ') : '');
  }

  // =====================================================================================================
  // 1. the live game (iframe)   mountLive(id, {src: 'game.html', poster: '../assets/game_poster.png', height, map: true})
  // =====================================================================================================
  function mountLive(id, opts) {
    opts = opts || {};
    const el = root(id, 'fp-frame');
    if (opts.height) el.style.height = opts.height + 'px';
    const poster = opts.poster === undefined ? '../assets/game_poster.png' : opts.poster;
    const cover = h('div', { class: 'cover' }, el, (poster ? '<div class="poster sharp" style="background-image:url(' + poster + ')"></div>' : '') +
      '<div class="card"><b>Play the automaton</b>A first-person shooter that is one neural cellular automaton.<br>' + fmt(M.nonzero) + ' non-zero weights; the page only writes which keys are held.' +
      '<br><span class="go">▶ Load the game</span><div style="font-size:12px;opacity:.6;margin-top:10px">W A S D move · Q E turn · F fire · runs TensorFlow.js in this tab</div></div>');
    let frame = null;
    cover.onclick = () => {
      const src = (opts.src || 'game.html') + '?autoplay=1' + (opts.map === false ? '&map=0' : '') + (opts.speed ? '&speed=' + opts.speed : '');
      frame = h('iframe', { src, title: 'first-person shooter automaton', allow: 'fullscreen' });
      el.appendChild(frame); cover.remove();
      frame.addEventListener('load', () => { try { frame.contentWindow.focus(); } catch (e) { /* cross-origin */ } });
    };
    visible(el, on => { if (frame && !on) frame.contentWindow.postMessage({ fps: 'pause' }, '*'); });
    return { post: m => frame && frame.contentWindow.postMessage(m, '*') };
  }

  // =====================================================================================================
  // 2. the sheet: regions and any channel as a heat map   mountSheet(id)
  // =====================================================================================================
  function mountSheet(id) {
    const el = root(id);
    h('div', { class: 'fp-t' }, el, 'The sheet: ' + GW + ' × ' + GH + ' cells, ' + M.channels + ' channels each');
    h('div', { class: 'fp-s' }, el, 'One recorded state of the chase (tick ' + FIG.snap.tick + ', count ' + FIG.snap.clk + ' of the period: the report has flooded the sheet and the next step latches it; an enemy is one cell ahead). Hover a cell to see what it holds; pick a channel to see it on every cell.');
    const bar = h('div', { class: 'fp-bar', style: 'margin:0 0 10px' }, el);
    let which = 'snap', ch = 'rgb';
    seg(bar, [['snap', 'chase, count ' + FIG.snap.clk], ['settled', 'start, after one period']], which, v => { which = v; paint(); });
    const sel = h('select', { class: 'fp-sel' }, bar);
    h('option', { value: 'rgb' }, sel, 'R G B (what the page draws)');
    MODEL.channels.groups.forEach(g => {
      const og = h('optgroup', { label: g.name + ' (' + g.n + ')' }, sel);
      g.channels.forEach(n => h('option', { value: n }, og, n + '  (#' + CHI[n] + ')'));
    });
    sel.onchange = () => { ch = sel.value; paint(); };
    const grid = h('div', { class: 'fp-grid2 w' }, el);
    const left = h('div', { style: 'position:relative' }, grid);
    const cv = h('canvas', { class: 'fp-px', style: 'cursor:crosshair' }, left);
    const ov = s('svg', { viewBox: '0 0 ' + GW + ' ' + GH, style: 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none' }, left);
    const regs = [['screen', 0, 0, SW, SH, '#39e6b0'], ['map', MX, MY, MS, MS, '#f2c94c'], ['hud', 1, SH + 5, 16, 5, '#ff7b72']];
    const rr = regs.map(([n, x, y, w, hh, c]) => s('rect', { x: x + .05, y: y + .05, width: w - .1, height: hh - .1, fill: 'none', stroke: c, 'stroke-width': .3, opacity: .25 }, ov));
    const side = h('div', null, grid);
    const info = h('div', { class: 'fp-say' }, side);
    const scale = h('div', { class: 'fp-s', style: 'margin-top:8px' }, side);
    // channel groups as a clickable bar
    h('div', { class: 'fp-t', style: 'margin-top:12px' }, side, 'The ' + M.channels + ' channels');
    const gb = s('svg', { viewBox: '0 0 400 26' }, side);
    let x0 = 0;
    MODEL.channels.groups.forEach(g => {
      const w = g.n / M.channels * 400, r = s('rect', { x: x0 + .5, y: 2, width: w - 1, height: 20, rx: 3, fill: GROUP_COL[g.name], style: 'cursor:pointer' }, gb);
      if (w > 22) s('text', { x: x0 + w / 2, y: 16, 'text-anchor': 'middle', 'font-size': 10, fill: '#fff', 'font-weight': 600, 'pointer-events': 'none' }, gb, g.n);
      hover(r, '<b>' + g.name + '</b> · ' + g.n + ' channels<br><span class="d">' + g.text + '</span><br><code>' + g.channels.join(' ') + '</code>');
      r.addEventListener('click', () => { sel.value = g.channels[0]; ch = g.channels[0]; paint(); });
      x0 += w;
    });
    legend(side, MODEL.channels.groups.map(g => [GROUP_COL[g.name], g.name + ' ' + g.n]));
    const st = () => which === 'snap' ? snap() : settled();
    function paint() {
      const S = st();
      if (ch === 'rgb') { paintRGB(cv, S); scale.innerHTML = 'Channels R G B as colours. ' + MODEL.channels.never_written.length + ' channels are never written by the weights (the layout, the level and the keys).'; }
      else {
        const [lo, hi] = paintChannel(cv, S[CHI[ch]]), g = groupOf(ch);
        const by = MODEL.parts.written_by[ch];
        scale.innerHTML = '<b>' + ch + '</b> · group <b>' + g + '</b> · range ' + fmt(lo) + ' to ' + fmt(hi) + (lo === hi ? ' (the same on every cell)' : ' (dark → light)') + '<br>' +
          (by ? 'written by: ' + by.join(', ') : 'never written by the weights');
      }
      info.innerHTML = 'Hover the sheet.';
    }
    cv.addEventListener('mousemove', e => {
      const r = cv.getBoundingClientRect(), x = Math.min(GW - 1, Math.floor((e.clientX - r.left) / r.width * GW)), y = Math.min(GH - 1, Math.floor((e.clientY - r.top) / r.height * GH));
      const S = st(), reg = regionOf(y, x);
      rr.forEach((q, i) => q.setAttribute('opacity', regs[i][0] === reg ? 1 : .25));
      info.innerHTML = describeCell(S, y, x) + (ch !== 'rgb' ? '<br>' + ch + ' here: <b>' + fmt(+S[CHI[ch]][y * GW + x].toFixed(3)) + '</b>' : '');
    });
    cv.addEventListener('mouseleave', () => rr.forEach(q => q.setAttribute('opacity', .25)));
    paint();
  }

  // =====================================================================================================
  // 3. the period: what happens on which count   mountTick(id)
  // =====================================================================================================
  function mountTick(id) {
    const el = root(id);
    const Sc = MODEL.schedule, P = FIG.period, rows = P.rows;
    h('div', { class: 'fp-t' }, el, 'One tick is ' + T + ' steps: every cell counts them in its CLK register');
    h('div', { class: 'fp-s' }, el, 'Recorded while walking (chase route, tick ' + P.tick + ', key ' + P.keys + ' held for the first ' + Sc.hold + ' steps). Drag the step: the report floods out from the map block, the pixels latch it on count ' + Sc.latch + ', and the world moves on count ' + Sc.tick + '.');
    const svg = s('svg', { viewBox: '0 0 700 250' }, el);
    const X0 = 110, X1 = 690, xs = lin(-0.5, T - 0.5, X0, X1), cw = (X1 - X0) / T;
    const lanes = [['keys held', c => c < Sc.hold, S5], ['reach flood', c => c < Sc.REACH, '#39a0e6'], ['report said', c => c >= Sc.EMIT0 && c <= T - 3, S1],
      ['report floods', c => c <= T - 2, '#9cb8e6'], ['latch', c => c === Sc.latch, S4], ['tick: world moves', c => c === Sc.tick, S2]];
    lanes.forEach(([nm, f, col], i) => {
      const y = 6 + i * 17;
      s('text', { x: X0 - 8, y: y + 11, 'text-anchor': 'end', 'font-size': 10.5, fill: INK2 }, svg, nm);
      for (let c = 0; c < T; c++) if (f(c)) s('rect', { x: xs(c) - cw / 2 + .6, y, width: cw - 1.2, height: 13, rx: 2, fill: col }, svg);
    });
    const Y0 = 118, Y1 = 220, ys = lin(0, GW * GH, Y1, Y0);
    axes(svg, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs, ys, xt: niceTicks(0, T - 1, 13), yt: [0, 1000, 2000, 3000], xl: 'count (CLK) the step reads' });
    s('path', { d: pathD(rows.map((r, i) => [xs(i), ys(r.report_cells)])), fill: 'none', stroke: S1, 'stroke-width': 2 }, svg);
    s('path', { d: pathD(rows.map((r, i) => [xs(i), ys(r.reach * 20)])), fill: 'none', stroke: '#39a0e6', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, svg);
    s('text', { x: X0 + 4, y: Y0 - 4, 'font-size': 10, fill: DIM }, svg, 'cells holding a report bit (solid), map cells reached × 20 (dashed)');
    const cur = s('rect', { y: 4, height: Y1 - 2, width: cw, fill: ACC, opacity: .12 }, svg);
    const bar = h('div', { class: 'fp-bar' }, el);
    const play = h('button', { class: 'fp-b acc' }, bar, '▶ Play');
    const lab = h('span', { class: 'fp-l fp-mono', style: 'min-width:120px' }, bar);
    const sl = slider(bar, T - 1, 0, v => show(v));
    const grid = h('div', { class: 'fp-grid2', style: 'margin-top:10px;max-width:760px' }, el);
    const a = h('div', null, grid), b = h('div', null, grid);
    h('div', { class: 'fp-s' }, a, 'R G B after this step');
    const im1 = pxImg(a, P.frames[0]);
    h('div', { class: 'fp-s' }, b, 'cells holding any of the 29 report bits (light blue)');
    const im2 = pxImg(b, P.cover[0]);
    const say = h('div', { class: 'fp-say', style: 'margin-top:10px' }, el);
    let i0 = 0, timer = null;
    function show(i) {
      i0 = i; sl.value = i; im1.src = P.frames[i]; im2.src = P.cover[i];
      cur.setAttribute('x', xs(i) - cw / 2);
      const r = rows[i], does = Sc.rows[i].does;
      lab.textContent = 'step ' + (i + 1) + ' · count ' + i;
      const parts = [];
      if (i < Sc.hold) parts.push('the key register K' + P.keys + ' is 1 on every cell; Q' + P.keys + ' remembers it until the tick');
      if (does.includes('reach')) parts.push('the reach flood spreads one cell through open floor (' + r.reach + ' map cells reached, ' + r.pointers + ' pointers)');
      if (does.includes('emit')) parts.push('the player\'s cell and the chain say what they see');
      if (r.report_cells) parts.push(r.report_cells + ' of ' + GW * GH + ' cells hold a report bit (it moves 1 cell and ' + M.FAR + ' cells per step)');
      if (does.includes('latch')) parts.push('<b>latch</b>: every pixel turns the report into wall, door, enemy or darkness');
      if (does.includes('tick')) parts.push('<b>tick</b>: heading, player, doors, enemies (every ' + M.ENEMY_EVERY + 'rd tick), the shot and the bite move; the report and the flood are wiped');
      say.innerHTML = parts.join('; ') + '.';
    }
    play.onclick = () => {
      if (timer) { clearInterval(timer); timer = null; play.textContent = '▶ Play'; return; }
      play.textContent = '❚❚ Pause';
      timer = setInterval(() => show((i0 + 1) % T), 260);
    };
    hover(svg, e => {
      const r = svg.getBoundingClientRect(), xx = (e.clientX - r.left) / r.width * 700;
      if (xx < X0) return '';
      const i = Math.max(0, Math.min(T - 1, Math.round((xx - X0) / cw - .5)));
      return '<b>count ' + i + '</b>: ' + Sc.rows[i].does.join(', ') + '<br>report cells ' + rows[i].report_cells + ' · reached ' + rows[i].reach;
    });
    svg.addEventListener('click', e => { const r = svg.getBoundingClientRect(), xx = (e.clientX - r.left) / r.width * 700; if (xx >= X0) show(Math.max(0, Math.min(T - 1, Math.round((xx - X0) / cw - .5)))); });
    show(12);
  }

  // =====================================================================================================
  // 4. the filmstrip: recorded play, the screen with the map beside it   mountFilmstrip(id, {route})
  // =====================================================================================================
  function mountFilmstrip(id, opts) {
    opts = opts || {};
    const el = root(id);
    let route = opts.route || 'chase', t = 0, timer = null;
    h('div', { class: 'fp-t' }, el, 'Recorded play, one frame per tick');
    h('div', { class: 'fp-s' }, el, 'The sheet after every tick of two scripted routes, run in NumPy with the same weights. Left: what the page draws (the map block under the screen is drawn by the weights too). Right: the same state read out as a map.');
    const bar = h('div', { class: 'fp-bar', style: 'margin:0 0 10px' }, el);
    seg(bar, [['chase', 'chase: enemies, shot, death'], ['door', 'door']], route, v => { route = v; t = 0; build(); });
    const play = h('button', { class: 'fp-b acc' }, bar, '▶ Play');
    const lab = h('span', { class: 'fp-l fp-mono' }, bar);
    let sl = null; const slBox = h('div', { class: 'fp-bar', style: 'margin:0 0 10px' }, el);
    const grid = h('div', { class: 'fp-grid2 w' }, el);
    const a = h('div', { style: 'position:relative' }, grid), b = h('div', null, grid);
    const im = pxImg(a, '');
    const midBtn = h('button', { class: 'fp-b', style: 'position:absolute;right:8px;top:8px;display:none' }, a, 'show mid-tick (F held)');
    const map = s('svg', { style: 'border-radius:10px;border:1px solid ' + RULE }, b);
    legend(b, MAP_LEGEND);
    const say = h('div', { class: 'fp-say', style: 'margin-top:10px' }, el);
    const strip = h('div', { class: 'fp-strip', style: 'margin-top:10px' }, el);
    let showMid = false;
    midBtn.onclick = () => { showMid = !showMid; midBtn.classList.toggle('on', showMid); show(t); };
    function build() {
      const Rt = FIG.routes[route];
      slBox.innerHTML = ''; sl = slider(slBox, Rt.ticks.length - 1, t, v => show(v));
      strip.innerHTML = '';
      FIG.moments.filter(m => m.route === route && m.tick !== null).forEach(m => {
        const f = h('figure', null, strip, '');
        h('img', { src: m.mid ? Rt.mid[m.tick] : Rt.frames[m.tick], alt: '' }, f);
        h('div', null, f, m.what.replace(/ \(.*\)/, '') + '<br>tick ' + m.tick);
        f.onclick = () => { showMid = !!m.mid; midBtn.classList.toggle('on', showMid); show(m.tick); };
      });
      show(t);
    }
    function show(i) {
      const Rt = FIG.routes[route]; t = i; sl.value = i;
      const tk = Rt.ticks[i], hasMid = Rt.mid[i] !== undefined;
      midBtn.style.display = hasMid && tk.keys.indexOf('F') >= 0 ? 'block' : 'none';
      im.src = hasMid && showMid && tk.keys.indexOf('F') >= 0 ? Rt.mid[i] : Rt.frames[i];
      drawMap(map, tk, Rt.maps[i]);
      lab.textContent = 'tick ' + i + ' / ' + (Rt.ticks.length - 1);
      say.innerHTML = tickText(tk) + '<br><span style="color:' + DIM + '">The screen shows the state of the previous tick: it is latched on count ' + MODEL.schedule.latch + ', before the world moves on count ' + MODEL.schedule.tick + '.</span>';
      [...strip.children].forEach((f, k) => f.classList.toggle('on', FIG.moments.filter(m => m.route === route && m.tick !== null)[k].tick === i));
    }
    play.onclick = () => {
      if (timer) { clearInterval(timer); timer = null; play.textContent = '▶ Play'; return; }
      play.textContent = '❚❚ Pause';
      timer = setInterval(() => { const n = FIG.routes[route].ticks.length; show((t + 1) % n); }, 220);
    };
    visible(el, on => { if (!on && timer) play.onclick(); });
    build();
  }

  // =====================================================================================================
  // 5. the chase: enemy distance per tick, HP, the reach flood   mountChase(id)
  // =====================================================================================================
  function mountChase(id) {
    const el = root(id);
    const Cz = FIG.chase, Rt = FIG.routes.chase, n = Cz.tick.length;
    h('div', { class: 'fp-t' }, el, 'The chase: each enemy walks the shortest way to the player, one cell every ' + M.ENEMY_EVERY + ' ticks');
    h('div', { class: 'fp-s' }, el, 'Walking distance from each enemy to the player (breadth-first search, computed here only to measure). An enemy moves only while it is inside the reach flood, ' + M.REACH + ' cells from the player through open floor; it steps to the neighbour its cell\'s pointer names. Hover for the flood at that tick.');
    const grid = h('div', { class: 'fp-grid2 w' }, el);
    const a = h('div', null, grid), b = h('div', null, grid);
    const svg = s('svg', { viewBox: '0 0 640 330' }, a);
    const X0 = 50, X1 = 630, xs = lin(0, n - 1, X0, X1);
    const Y0 = 8, Y1 = 200, maxD = Math.max(...Cz.tracks.flatMap(t => t.dist.filter(v => v !== null))) + 1, ys = lin(0, maxD, Y1, Y0);
    axes(svg, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs, ys, xt: [], yt: niceTicks(0, maxD, 5), yl: 'distance (cells)' });
    s('line', { x1: X0, x2: X1, y1: ys(M.REACH), y2: ys(M.REACH), stroke: FAINT, 'stroke-dasharray': '5 4' }, svg);
    s('text', { x: X1, y: ys(M.REACH) - 4, 'text-anchor': 'end', 'font-size': 10, fill: DIM }, svg, 'reach ' + M.REACH);
    const cols = [S1, S2, S4];
    Cz.tracks.forEach((tr, k) => {
      let segs = [], cur = [];
      tr.dist.forEach((v, i) => { if (v === null) { if (cur.length) segs.push(cur); cur = []; } else { if (cur.length) cur.push([xs(i), ys(cur[cur.length - 1][2])]); cur.push([xs(i), ys(v), v]); } });
      if (cur.length) segs.push(cur);
      segs.forEach(sg => s('path', { d: pathD(sg), fill: 'none', stroke: cols[k % 3], 'stroke-width': 2.2 }, svg));
    });
    Cz.kills.forEach(k => { s('line', { x1: xs(k), x2: xs(k), y1: Y0, y2: 300, stroke: S3, 'stroke-width': 1.2 }, svg); s('text', { x: xs(k) + 3, y: Y0 + 10, 'font-size': 10, fill: S3 }, svg, 'shot'); });
    // HP
    const H0 = 232, H1 = 300, hs = lin(0, M.HP0, H1, H0);
    s('text', { x: X0 - 8, y: (H0 + H1) / 2 + 3, 'text-anchor': 'end', 'font-size': 10.5, fill: INK2 }, svg, 'HP');
    s('path', { d: pathD(Cz.hp.flatMap((v, i) => i ? [[xs(i), hs(Cz.hp[i - 1])], [xs(i), hs(v)]] : [[xs(i), hs(v)]])), fill: 'none', stroke: '#d0261f', 'stroke-width': 2 }, svg);
    Cz.bites.forEach(k => s('circle', { cx: xs(k), cy: hs(Cz.hp[k]), r: 3, fill: '#d0261f' }, svg));
    axes(svg, { x0: X0, x1: X1, y0: H0, y1: H1, xs, ys: hs, xt: niceTicks(0, n - 1, 8), yt: [0, M.HP0], xl: 'tick' });
    const curL = s('line', { y1: Y0, y2: H1, stroke: INK, opacity: 0 }, svg);
    legend(a, Cz.tracks.map((tr, k) => [cols[k % 3], 'enemy from (' + tr.start.join(', ') + ')']).concat([['#d0261f', 'HP (dots: bites)']]));
    const map = s('svg', { style: 'border-radius:10px;border:1px solid ' + RULE }, b);
    const say = h('div', { class: 'fp-say', style: 'margin-top:8px' }, b);
    function show(i) {
      drawMap(map, Rt.ticks[i], Rt.maps[i]);
      curL.setAttribute('x1', xs(i)); curL.setAttribute('x2', xs(i)); curL.setAttribute('opacity', .35);
      say.innerHTML = '<b>tick ' + i + '</b> · ' + Rt.ticks[i].reach + ' map cells reached by the flood · distances ' + Cz.tracks.map(t => t.dist[i] === null ? '–' : t.dist[i]).join(', ') + ' · HP ' + Cz.hp[i];
    }
    svg.addEventListener('mousemove', e => { const r = svg.getBoundingClientRect(), xx = (e.clientX - r.left) / r.width * 640; show(Math.max(0, Math.min(n - 1, Math.round((xx - X0) / (X1 - X0) * (n - 1))))); });
    show(Math.min(n - 1, (Cz.kills[0] || 40) - 6));
    h('div', { class: 'fp-tiles' }, el,
      '<div><b>' + M.REACH + '</b>cells: how far the reach flood spreads from the player, on counts 0–' + (M.REACH - 1) + ' of every period</div>' +
      '<div><b>1 / ' + M.ENEMY_EVERY + '</b>enemies step on every ' + M.ENEMY_EVERY + 'rd tick, and bite on it when next to the player</div>' +
      '<div><b>' + Cz.bites.length + ' bites</b>from ' + M.HP0 + ' HP to dead at tick ' + Cz.death_tick + '; one shot removed the first enemy (tick ' + Cz.kills[0] + ')</div>');
  }

  // =====================================================================================================
  // 6. depth and shading   mountDepth(id)
  // =====================================================================================================
  function mountDepth(id) {
    const el = root(id);
    const Dp = MODEL.depth, D = Dp.D, S = settled();
    h('div', { class: 'fp-t' }, el, 'Perspective is stored in the pixels; brightness falls off with depth');
    h('div', { class: 'fp-s' }, el, 'Each screen pixel starts with numbers saying which of the ' + D + ' nested wall planes it falls inside (half-sizes ' + Dp.S_PLANE.map(fmt).join(', ') + ' pixels) and whether it is in the side-wall wedge. On the latch count, a wall facing you at depth k gets brightness FRONT[k], a side wall SIDE[k], the wall seen through a side opening RECESS[k]. Hover the picture.');
    const grid = h('div', { class: 'fp-grid2' }, el);
    const a = h('div', null, grid), b = h('div', null, grid);
    let mode = 'front';
    const bar = h('div', { class: 'fp-bar', style: 'margin:0 0 8px' }, a);
    seg(bar, [['front', 'facing wall at each depth'], ['side', 'side walls'], ['recess', 'side openings']], mode, v => { mode = v; paint(); });
    const cv = h('canvas', { class: 'fp-px', style: 'cursor:crosshair' }, a);
    const sxb = S[CHI.SXB], yb = S[CHI.YB], diag = S[CHI.DIAG];
    const bandOf = i => { const x = Math.round(sxb[i]) - 1, y = Math.round(yb[i]) - 1; return [x, y]; };   // planes inside, across and down
    const WALL = Dp.wall_rgb;
    function shade(i) {
      // bx, by: how many of the nested planes the pixel is inside, across and down (SXB - 1, YB - 1)
      const [bx, by] = bandOf(i), wedge = diag[i] > .5;
      const yy = Math.floor(i / GW) - (SH - 1) / 2, fog = .2 + .8 * Math.abs(yy) / (SH / 2);
      const fogc = (yy > 0 ? Dp.fog_floor : Dp.fog_ceiling).map(c => c * fog);
      const wall = v => WALL.map(c => c * v);
      if (mode === 'front') { const k = Math.min(bx, by) - 1; return k >= 0 ? wall(Dp.FRONT[k]) : fogc; }     // the wall plane at depth k
      if (bx >= D) return [0, 0, 0];                                                                        // past the last plane: dark
      if (!wedge) return fogc;
      if (mode === 'side') return wall(Dp.SIDE[bx]);                                                        // band bx of the side wall
      return by >= bx + 1 ? wall(Dp.RECESS[bx]) : fogc;                                                     // a side opening at depth bx
    }
    function paint() {
      cv.width = SW; cv.height = SH;
      const ctx = cv.getContext('2d'), id = ctx.createImageData(SW, SH), px = id.data;
      for (let i = 0; i < SW * SH; i++) { const c = shade(i); px[i * 4] = c[0] * 255; px[i * 4 + 1] = c[1] * 255; px[i * 4 + 2] = c[2] * 255; px[i * 4 + 3] = 255; }
      ctx.putImageData(id, 0, 0);
    }
    hover(cv, e => {
      const r = cv.getBoundingClientRect(), x = Math.min(SW - 1, Math.floor((e.clientX - r.left) / r.width * SW)), y = Math.min(SH - 1, Math.floor((e.clientY - r.top) / r.height * SH)), i = y * GW + x;
      const [bx, by] = bandOf(i), k = Math.min(bx, by);
      return '<b>pixel ' + x + ', ' + y + '</b><br>SXB ' + (bx + 1) + ', YB ' + (by + 1) + (diag[i] > .5 ? ', side wedge' : '') + '<br>' +
        (k >= 1 ? 'inside the wall plane of depth ' + (k - 1) + ': a facing wall there has brightness ' + Dp.FRONT[k - 1] : 'outside every wall plane: floor, ceiling or a side wall') +
        (diag[i] > .5 && bx < D ? '<br>a side wall in band ' + bx + ': brightness ' + Dp.SIDE[bx] + ', recess ' + Dp.RECESS[bx] : '');
    });
    h('div', { class: 'fp-s', style: 'margin-top:6px' }, a, 'Drawn here in the page from the stored layout channels (SXB, YB, DIAG) and the three arrays: each square is a wall plane with the brightness it gets at its depth. The frames below are the automaton\'s own.');
    // the three arrays
    const svg = s('svg', { viewBox: '0 0 360 220' }, b);
    const X0 = 46, X1 = 345, Y0 = 10, Y1 = 180, xs = lin(-.3, D - .7, X0, X1), ys = lin(0, 1, Y1, Y0);
    axes(svg, { x0: X0, x1: X1, y0: Y0, y1: Y1, xs, ys, xt: [0, 1, 2, 3], yt: [0, .25, .5, .75, 1], xl: 'depth (cells ahead)', yl: 'brightness' });
    [['FRONT', S1], ['SIDE', S2], ['RECESS', S4]].forEach(([nm, c]) => {
      s('path', { d: pathD(Dp[nm].map((v, k) => [xs(k), ys(v)])), fill: 'none', stroke: c, 'stroke-width': 2.2 }, svg);
      Dp[nm].forEach((v, k) => { const p = s('circle', { cx: xs(k), cy: ys(v), r: 4.5, fill: c, stroke: '#fff', 'stroke-width': 1.5 }, svg); hover(p, '<b>' + nm + '[' + k + '] = ' + v + '</b><br><span class="d">' + { FRONT: 'a wall facing you', SIDE: 'a side wall', RECESS: 'the wall seen through a side opening' }[nm] + ' at depth ' + k + '</span>'); });
    });
    legend(b, [[S1, 'FRONT ' + Dp.FRONT.join(' ')], [S2, 'SIDE ' + Dp.SIDE.join(' ')], [S4, 'RECESS ' + Dp.RECESS.join(' ')]]);
    // the automaton's own frames: enemy at depths 3..0, closed door at depths 3..1
    h('div', { class: 'fp-t', style: 'margin-top:14px' }, el, 'The automaton\'s frames at each depth');
    const strip = h('div', { class: 'fp-strip' }, el);
    FIG.moments.filter(m => /depth/.test(m.what) && m.tick !== null).forEach(m => {
      const f = h('figure', null, strip);
      h('img', { src: FIG.routes[m.route].frames[m.tick], alt: '' }, f);
      h('div', null, f, m.what);
    });
    paint();
  }

  // =====================================================================================================
  // 7. sparsity   mountSparsity(id)
  // =====================================================================================================
  function mountSparsity(id) {
    const el = root(id);
    const Sp = MODEL.sparsity, E = Sp.exported, P = MODEL.parts;
    const names = ['Wc', 'Wn', 'Wd', 'b1', 'W2', 'b2', 'W3', 'b3'];
    const desc = { Wc: 'own cell, all 84 channels → 276 units', Wn: '3×3 neighbours, ' + (Sp.split.nb[1] - Sp.split.nb[0]) + ' channels → ' + Sp.split.Hn + ' units', Wd: '3×3 dilated by ' + M.FAR + ', ' + (Sp.split.far[1] - Sp.split.far[0]) + ' report channels → ' + Sp.split.Hf, b1: 'layer-1 biases', W2: '1×1, 276 → 247', b2: 'layer-2 biases', W3: '1×1, 247 → 83', b3: 'output biases' };
    h('div', { class: 'fp-t' }, el, fmt(Sp.nonzero) + ' non-zero numbers out of ' + fmt(Sp.total_exported) + ' in weights.bin');
    const svg = s('svg', { viewBox: '0 0 700 ' + (names.length * 30 + 30) }, el);
    const X0 = 290, X1 = 610, xs = logs(1, 100000, X0, X1);
    [1, 10, 100, 1000, 10000, 100000].forEach(v => { s('line', { x1: xs(v), x2: xs(v), y1: 0, y2: names.length * 30, stroke: '#eef0f3' }, svg); s('text', { x: xs(v), y: names.length * 30 + 16, 'text-anchor': 'middle', 'font-size': 10.5, fill: DIM }, svg, fmt(v)); });
    names.forEach((k, i) => {
      const y = i * 30 + 5, t = E[k];
      s('text', { x: X0 - 10, y: y + 14, 'text-anchor': 'end', 'font-size': 11.5, fill: INK }, svg, k + '  ' + desc[k]);
      s('rect', { x: X0, y, width: xs(t.size) - X0, height: 19, rx: 4, fill: '#eef0f3' }, svg);
      if (t.nonzero) s('rect', { x: X0, y, width: Math.max(3, xs(t.nonzero) - X0), height: 19, rx: 4, fill: S1 }, svg);
      s('text', { x: xs(t.size) + 8, y: y + 14, 'font-size': 11, fill: INK2 }, svg, fmt(t.nonzero) + ' / ' + fmt(t.size));
      hover(s('rect', { x: 0, y, width: 700, height: 21, fill: 'transparent' }, svg), '<b>' + k + '</b> (' + t.shape.join(' × ') + ')<br>' + fmt(t.nonzero) + ' of ' + fmt(t.size) + ' non-zero (' + (100 * t.nonzero / t.size).toFixed(2) + '%)');
    });
    h('div', { class: 'fp-s' }, el, 'Blue: non-zero; grey: all numbers in the tensor (log scale). The page evaluates the first layer in these three pieces so it does not multiply blocks of zeros; as one dense network with the same units (both 3×3 kernels over all 84 channels) it would be ' + fmt(Sp.total_dense_same_units) + ' numbers, ' + (100 * Sp.nonzero / Sp.total_dense_same_units).toFixed(2) + '% non-zero. ' + Sp.units.L1 + ' of ' + Sp.capacity.H1 + ' first-layer and ' + Sp.units.L2 + ' of ' + Sp.capacity.H2 + ' second-layer units are used (' + Sp.units.L1_dead.length + ' first-layer units are read by nothing). The non-zero weights take ' + Sp.distinct_values + ' distinct values.');
    h('div', { class: 'fp-t', style: 'margin-top:14px' }, el, 'The ' + fmt(Sp.nonzero) + ' by program part');
    const order = P.order.filter(p => P.per_part[p]).sort((a, b) => P.per_part[b] - P.per_part[a]);
    const sv2 = s('svg', { viewBox: '0 0 700 40' }, el);
    let x = 0; const tot = order.reduce((a, p) => a + P.per_part[p], 0);
    order.forEach(p => {
      const w = P.per_part[p] / tot * 700, d = P.detail[p];
      const r = s('rect', { x: x + .5, y: 4, width: Math.max(1, w - 1), height: 28, rx: 4, fill: PART_COL[p] }, sv2);
      if (w > 56) s('text', { x: x + w / 2, y: 22, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#fff', 'font-weight': 600, 'pointer-events': 'none' }, sv2, p + ' ' + P.per_part[p]);
      hover(r, '<b>' + p + '</b>: ' + P.per_part[p] + ' non-zero numbers<br><span class="d">' + P.text[p] + '</span><br>' + d.units1 + ' first-layer units (' + d.W1 + ' 3×3 weights' + (d.W1d ? ', ' + d.W1d + ' dilated' : '') + ', ' + d.b1 + ' biases), ' + d.units2 + ' second-layer units (' + d.W2 + ' + ' + d.b2 + ' biases in, ' + d.W3 + ' out)');
      x += w;
    });
    legend(el, order.map(p => [PART_COL[p], p + ' (' + P.per_part[p] + ')']));
    h('div', { class: 'fp-s', style: 'margin-top:6px' }, el, 'Each first-layer unit and each second-layer unit is counted with the part of doom3d.build() that created it. The report is the largest part: 29 channels, each with its own flood detector and its own sources at four depths.');
  }

  // =====================================================================================================
  // 8. the 3D network visualisation (iframe, loads on click)   mountViz(id, {src, poster})
  // =====================================================================================================
  function mountViz(id, opts) {
    opts = opts || {};
    const el = root(id, 'fp-frame');
    const poster = opts.poster === undefined ? '../assets/viz_cover.jpg' : opts.poster;
    const cover = h('div', { class: 'cover' }, el, (poster ? '<div class="poster" style="background-image:url(' + poster + ')"></div>' : '') +
      '<div class="card"><b>Inside one cell, in 3D</b>The ' + MODEL.sparsity.units.L1 + ' + ' + MODEL.sparsity.units.L2 + ' units, the ' + fmt(M.nonzero) + ' non-zero weights,<br>and the game playing itself beside them.<br><span class="go">▶ Load the network</span><div style="font-size:12px;opacity:.6;margin-top:10px">loads three.js from jsDelivr</div></div>');
    cover.onclick = () => { const f = h('iframe', { src: opts.src || '../viz/index.html', title: 'first-person shooter automaton network', loading: 'lazy' }); el.appendChild(f); cover.remove(); };
  }

  // ---------------------------------------------------------------- registry and auto-mount
  const DEFAULT_IDS = {
    'fps-live': mountLive, 'fig-sheet': mountSheet, 'fig-tick': mountTick, 'fig-filmstrip': mountFilmstrip,
    'fig-chase': mountChase, 'fig-depth': mountDepth, 'fig-sparsity': mountSparsity, 'fps-viz': mountViz,
  };
  window.FpsBlog = { mountLive, mountSheet, mountTick, mountFilmstrip, mountChase, mountDepth, mountSparsity, mountViz, DEFAULT_IDS };
  function auto() {
    Object.keys(DEFAULT_IDS).forEach(k => {
      const e = document.getElementById(k);
      if (e && !e.dataset.fpManual && !e.classList.contains('fp')) {
        try { DEFAULT_IDS[k](k); } catch (err) { console.error('FpsBlog: ' + k, err); }
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
