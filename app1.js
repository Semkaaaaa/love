/* ============================================================
   НОВОГОДНЯЯ ОТКРЫТКА  «для тебя»
   Сцена: «редактор» wish.ts + сердечко из букв -> ёлка,
   золотая спираль-гирлянда -> звезда -> финальный текст.
   Всё редактируется в блоках CFG и S ниже.
   ============================================================ */

const W = 1080, H = 1920, CX = 540;

const CFG = {
  // текст, который печатается сверху
  topText: "для тебя",
  // из этих букв собирается сердце и «ореол» вокруг него
  words: "я тебя люблю",
  // финальные строки (на первой строке справа дорисуется сердечко)
  wish: [
    "с новым годом, малявка)"
  ],
  firstLineHeart: true,
  // код в «редакторе» — можно менять строки, но тогда поправьте S.lineAt
  code: [
    'const words = "я тебя люблю"',
    'const heart = fill(words)',
    'const fir = grow(heart)',
    'for (const branch of fir) {',
    '  await branch.unfold()',
    '}',
    'const light = fir.glow()',
    'light.spiralTo(fir.top)',
    'await heart.pause()',
    'heart.shine()',
    'return heart.wish()'
  ]
};

// Тайминги (секунды от начала)
const S = {
  typeTop: [0.05, 0.40],
  lineAt:  [0.35, 1.25, 2.35, 2.95, 3.40, 4.95, 5.30, 5.70, 8.35, 9.45, 10.85],
  heartIn: 0.38,
  haloIn:  0.95,
  morph:   [2.40, 4.05],
  spiral:  [5.65, 8.35],
  starIn:  8.35,
  shine:   [9.45, 10.80],
  fadeUI:  [11.40, 12.00],
  shrink:  [11.45, 12.40],
  starOut: [12.75, 13.15],
  heartBack: [12.80, 13.20],
  caption: [13.45, 13.63, 13.81],
  end: 19.6
};
const TOTAL = S.end;

/* ---------------- утилиты ---------------- */
const $ = s => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, v) => clamp((v - a) / (b - a));
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeInCubic = t => t * t * t;
const easeInOutCubic = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOutBack = (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261231);

/* ---------------- DOM ---------------- */
const canvas = $('#stage');
const ctx = canvas.getContext('2d');
const frameEl = $('#frame');
const hud = $('#hud');

// Масштабируем сцену 1080×1920 под экран и центрируем.
// visualViewport учитывает адресную строку/панели мобильного браузера и поворот экрана.
function resize() {
  const vv = window.visualViewport;
  const vw = vv ? vv.width : innerWidth;
  const vh = vv ? vv.height : innerHeight;
  const ox = vv ? vv.offsetLeft : 0, oy = vv ? vv.offsetTop : 0;
  const k = Math.min(vw / W, vh / H);
  const x = ox + (vw - W * k) / 2;
  const y = oy + (vh - H * k) / 2;
  frameEl.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 150));
if (window.visualViewport) {
  visualViewport.addEventListener('resize', resize);
  visualViewport.addEventListener('scroll', resize);
}
// на телефоне адресная строка прячется/появляется при прокрутке — досчитываем размер
addEventListener('load', resize);
setTimeout(resize, 300);
resize();

/* ============================================================
   HUD / УПРАВЛЕНИЕ
   ============================================================ */
const params = new URLSearchParams(location.search);
let freeze = params.has('freeze');
let T = parseFloat(params.get('t')) || 0;
let paused = freeze;

if (freeze) hud.style.display = 'none';

let hudTimer = 0;
function wakeHud() {
  hud.classList.remove('dim');
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => hud.classList.add('dim'), 2600);
}
addEventListener('mousemove', wakeHud);
addEventListener('touchstart', wakeHud, { passive: true });
addEventListener('pointerdown', wakeHud, { passive: true });
wakeHud();

function replay() { T = 0; paused = false; snapPending = true; }
$('#btnReplay').onclick = replay;

// «Во весь экран»: клавиша F на ПК и кнопка ⛶ на телефоне
function toggleFullscreen() {
  const el = document.documentElement;
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  try {
    if (!fsEl) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) { const p = req.call(el); if (p && p.catch) p.catch(() => {}); }
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
  } catch (e) {}
}
const btnFs = $('#btnFs');
if (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) {
  btnFs.onclick = toggleFullscreen;
} else {
  btnFs.style.display = 'none';
}

// долгое нажатие на телефоне не вызывает контекстное меню поверх открытки
frameEl.addEventListener('contextmenu', e => e.preventDefault());

addEventListener('keydown', e => {
  if (e.code === 'Space') { paused = !paused; snapPending = true; e.preventDefault(); }
  if (e.code === 'KeyR') replay();
  if (e.code === 'KeyF') toggleFullscreen();
  if (e.code === 'KeyH') {
    hud.style.display = hud.style.display === 'none' ? 'flex' : 'none';
  }
});

/* ============================================================
   ГЛАВНЫЙ ЦИКЛ
   ============================================================ */
let lastNow = performance.now();
let snapPending = true;

function renderFrame() {
  drawWish(T);
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (!paused) {
    T += dt;
    renderFrame();
    snapPending = false;
  } else if (snapPending) {
    renderFrame();
    snapPending = false;
  }
  requestAnimationFrame(tick);
}

/* ============================================================
   СЦЕНА 2: WISH.TS — сердечко из букв -> ёлка, гирлянда, звезда
   ============================================================ */
const FONT_MONO = 'Consolas, "Cascadia Mono", "Courier New", monospace';
const FONT_SANS = '"Segoe UI", Roboto, Arial, sans-serif';

const TREE = { yTop: 362, yBot: 1326, R: 390 };
const HEART_G = { cx: 540, cy: 846, halfW: 230, halfH: 178 };
const TOPPER = { x: 540, y: 294 };
const PIVOT_Y = 840, FINAL_SCALE = 0.925, FINAL_DY = -58;

/* ---------- палитры и алфавиты «глифов» ---------- */
const PAL_TREE  = ['#0f6b4c', '#1c9a67', '#35c98a', '#8af0c2', '#e6fff4', '#ffd98a']; // 0..4 зелёные/белые, 5 золото
const PAL_HEART = ['#9a1640', '#d62b5c', '#ff5288', '#ffd6e6'];
const PAL_HALO  = ['#1a765a', '#2eb386', '#6fe2b3'];
const TREE_CHARS  = [..."01ёлкановыйгодснегзвезда{}()=+*/<>"];
const HEART_CHARS = [..."ятебялюблю"];
const HALO_CHARS  = [..."ятебялюблюёлкановыйгодснегзвезда"];

const SPR = {};
function makeSpr(ch, color, fontPx, fam, blur) {
  const cw = Math.ceil(fontPx * 1.52), chh = Math.ceil(fontPx * 1.62);
  const c = document.createElement('canvas'); c.width = cw; c.height = chh;
  const g = c.getContext('2d');
  g.font = `700 ${fontPx}px ${fam || FONT_MONO}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = blur != null ? blur : Math.max(4, fontPx * 0.34);
  g.fillStyle = color;
  g.fillText(ch, cw / 2, chh / 2 + fontPx * 0.04);
  g.shadowBlur = 0;
  g.fillText(ch, cw / 2, chh / 2 + fontPx * 0.04);
  return c;
}
(function buildGlyphSprites() {
  SPR.tree  = PAL_TREE.map(col => TREE_CHARS.map(ch => makeSpr(ch, col, 20)));
  SPR.heart = PAL_HEART.map(col => HEART_CHARS.map(ch => makeSpr(ch, col, 18, null, 4.2)));
  SPR.halo  = PAL_HALO.map(col => HALO_CHARS.map(ch => makeSpr(ch, col, 16, null, 4.6)));
})();

function radialSprite(size, stops) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [p, col] of stops) gr.addColorStop(p, col);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return c;
}
const GLOW = {
  red:   radialSprite(256, [[0, 'rgba(255,95,135,0.85)'], [0.35, 'rgba(255,40,90,0.35)'], [0.7, 'rgba(200,0,50,0.08)'], [1, 'rgba(0,0,0,0)']]),
  warm:  radialSprite(256, [[0, 'rgba(255,250,230,1)'], [0.16, 'rgba(255,220,130,0.75)'], [0.42, 'rgba(255,160,55,0.28)'], [0.75, 'rgba(255,120,20,0.07)'], [1, 'rgba(0,0,0,0)']]),
  gold:  radialSprite(64,  [[0, 'rgba(255,246,210,0.95)'], [0.25, 'rgba(255,205,100,0.6)'], [0.6, 'rgba(255,150,40,0.18)'], [1, 'rgba(255,130,0,0)']]),
  spark: radialSprite(64,  [[0, 'rgba(255,255,245,1)'], [0.3, 'rgba(255,240,200,0.6)'], [0.65, 'rgba(255,210,120,0.14)'], [1, 'rgba(0,0,0,0)']]),
  white: radialSprite(64,  [[0, 'rgba(255,255,250,0.95)'], [0.35, 'rgba(220,255,240,0.45)'], [0.7, 'rgba(160,255,220,0.1)'], [1, 'rgba(0,0,0,0)']])
};

/* ---------- геометрия ёлки ---------- */
// Ярусы: r0..r1 — строки сетки (0 — верхушка, TREE_ROWS — низ),
// f0..f1 — доля максимального радиуса в начале и в конце яруса.
// Ярусы идут подряд и одинаковы по высоте (по 13 строк, нижний — 12):
// каждый начинается уже и к низу плавно расширяется (юбка).
const TREE_ROWS = 76;
const TIERS = [
  { r0:  0, r1: 12, f0: 0.020, f1: 0.280 },
  { r0: 13, r1: 25, f0: 0.100, f1: 0.460 },
  { r0: 26, r1: 38, f0: 0.180, f1: 0.630 },
  { r0: 39, r1: 51, f0: 0.280, f1: 0.780 },
  { r0: 52, r1: 64, f0: 0.400, f1: 0.900 },
  { r0: 65, r1: 76, f0: 0.530, f1: 1.000 }
];
const TREE_FLARE = 1.18;   // выпуклость яруса: сначала растёт медленнее, к низу — сильнее
const TREE_SAG = 19;       // на сколько пикселей провисают края яруса к низу

function tierHalfWidth(tr, u) {
  return TREE.R * (tr.f0 + (tr.f1 - tr.f0) * Math.pow(u, TREE_FLARE));
}
// Внешний контур ёлки для гирлянды: гладкая кривая через нижние кромки ярусов.
// Без ступенек и без «выпирания» за силуэт — спираль идёт плавно.
function treeRadiusAt(y) {
  const Ht = TREE.yBot - TREE.yTop;
  const r = clamp((y - TREE.yTop) / Ht) * TREE_ROWS;
  let pr = 0, pf = TIERS[0].f0;
  for (const tr of TIERS) {
    if (r <= tr.r1) return TREE.R * (pf + (tr.f1 - pf) * (r - pr) / (tr.r1 - pr));
    pr = tr.r1; pf = tr.f1;
  }
  return TREE.R * pf;
}

function buildTreeTargets() {
  const out = [];
  const sx = 11.4, Ht = TREE.yBot - TREE.yTop, sy = Ht / TREE_ROWS;
  TIERS.forEach((tr, ti) => {
    const rows = tr.r1 - tr.r0;
    for (let row = tr.r0; row <= tr.r1; row++) {
      const u = (row - tr.r0) / rows;
      const hw = tierHalfWidth(tr, u);
      const n = Math.max(1, Math.round(hw / sx));   // столбцов в каждой половине (строго симметрично)
      for (let side = -1; side <= 1; side += 2) {
        for (let c = 0; c < n; c++) {
          const edge = (c + 0.5) / n;               // 0 — центр, 1 — край яруса
          const x = CX + side * edge * n * sx + (rnd() - 0.5) * 1.4;
          // края яруса мягко провисают вниз (одинаково с обеих сторон)
          const sag = TREE_SAG * Math.pow(edge, 1.7) * Math.pow(u, 1.4);
          const y = TREE.yTop + row * sy + sag + (rnd() - 0.5) * 2.2;
          const r = rnd();
          // «снег» — плотной полосой по нижней кромке каждого яруса, гуще у краёв
          const skirt = Math.pow(clamp((u - 0.60) / 0.36), 1.3);
          const snowP = 0.022 + 0.58 * skirt * (0.55 + 0.45 * edge);
          const goldP = 0.022;
          let ci;
          if (r < snowP) ci = 4;
          else if (r < snowP + goldP) ci = 5;
          else {
            const q = clamp((r - snowP - goldP) / (1 - snowP - goldP) + 0.30 * (1 - u));
            ci = q < 0.36 ? 0 : q < 0.70 ? 1 : q < 0.92 ? 2 : 3;
          }
          out.push({
            x, y, ci,
            chi: Math.floor(rnd() * TREE_CHARS.length),
            tier: ti, t: row / TREE_ROWS, lt: u, edge,
            ph: rnd() * Math.PI * 2,
            tw: 1.1 + rnd() * 2.4
          });
        }
      }
    }
  });
  return out;
}

/* ---------- сердечко из букв ---------- */
// Симметричная сетка относительно CX, без случайного разброса — край сердца ровный.
function buildHeartPoints() {
  const pts = [];
  const sx = 11.8, sy = 13.0;
  const nx = Math.floor(HEART_G.halfW / sx);   // столбцов в каждой половине
  const ny = Math.floor(HEART_G.halfH / sy);   // строк в каждой половине
  for (let ry = -ny; ry < ny; ry++) {
    const py = HEART_G.cy + (ry + 0.5) * sy;
    for (let rx = -nx; rx < nx; rx++) {
      const px = HEART_G.cx + (rx + 0.5) * sx;
      const hx = (px - HEART_G.cx) / HEART_G.halfW * 1.138;
      const hy = (HEART_G.cy - py) / HEART_G.halfH * 1.117 + 0.119;
      const a = hx * hx + hy * hy - 1;
      if (a * a * a - hx * hx * hy * hy * hy > 0) continue;
      const hl = Math.exp(-(Math.pow((hx + 0.42) / 0.44, 2) + Math.pow((hy - 0.62) / 0.40, 2)));
      const v = 0.30 + 0.42 * clamp((hy + 1) / 2.234) + 0.72 * hl + (rnd() - 0.5) * 0.22;
      const ci = v < 0.46 ? 0 : v < 0.70 ? 1 : v < 1.00 ? 2 : 3;
      const rowN = clamp((py - (HEART_G.cy - HEART_G.halfH)) / (2 * HEART_G.halfH));
      pts.push({
        x: px, y: py, ci,
        chi: Math.floor(rnd() * HEART_CHARS.length),
        d: 0.02 + rowN * 0.40 + rnd() * 0.10,
        ph: rnd() * Math.PI * 2, tw: 1.0 + rnd() * 2.0
      });
    }
  }
  return pts;
}

/* ---------- зелёный «ореол» в форме сердца вокруг сердца ---------- */
// Неявная функция сердца: <= 0 внутри контура. s — масштаб относительно красного сердца.
function heartField(px, py, s) {
  const hx = (px - HEART_G.cx) / (HEART_G.halfW * s) * 1.138;
  const hy = (HEART_G.cy - py) / (HEART_G.halfH * s) * 1.117 + 0.119;
  const a = hx * hx + hy * hy - 1;
  return a * a * a - hx * hx * hy * hy * hy;
}
function buildHaloPoints(n) {
  const pts = [];
  const sIn = 1.085, sOut = 1.42;  // кольцо-сердце: от 1.085 до 1.42 размера красного сердца
  let guard = 0;
  while (pts.length < n && guard++ < n * 120) {
    const x = HEART_G.cx + (rnd() * 2 - 1) * HEART_G.halfW * sOut;
    const y = HEART_G.cy + (rnd() * 2 - 1) * HEART_G.halfH * sOut;
    if (heartField(x, y, sOut) > 0) continue;   // снаружи внешнего сердца
    if (heartField(x, y, sIn) <= 0) continue;   // внутри внутреннего (там уже красное сердце)
    const ci = rnd() < 0.30 ? 0 : rnd() < 0.55 ? 1 : 2;
    const ddx = HEART_G.cx - x, ddy = HEART_G.cy - y;
    const dl = Math.hypot(ddx, ddy) || 1;
    pts.push({
      x, y, ci,
      chi: Math.floor(rnd() * HALO_CHARS.length),
      sc: 0.78 + rnd() * 0.34,
      d: rnd() * 0.34,
      ix: ddx / dl, iy: ddy / dl,
      ph: rnd() * Math.PI * 2, tw: 1.3 + rnd() * 2.6,
      dr: (rnd() - 0.5) * 0.35
    });
  }
  return pts;
}

/* ---------- сборка частиц ---------- */
const treeTargets = buildTreeTargets();
const heartPts = buildHeartPoints();
const haloPts = buildHaloPoints(clamp(treeTargets.length - heartPts.length, 80, 480));
const extraPts = [];

(function assignTargets() {
  const order = treeTargets.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const M0 = S.morph[0], Ht = TREE.yBot - TREE.yTop;
  let k = 0;
  const nextTarget = () => treeTargets[order[(k++) % order.length]];
  heartPts.forEach(p => {
    p.tree = nextTarget();
    p.ts = M0 + p.tree.tier * 0.105 + rnd() * 0.16;
    p.bend = rnd() * 2 - 1;
  });
  haloPts.forEach(p => {
    p.tree = nextTarget();
    p.ts = M0 + 0.04 + p.tree.tier * 0.105 + rnd() * 0.16;
    p.bend = rnd() * 2 - 1;
  });
  const extraN = Math.max(0, treeTargets.length - heartPts.length - haloPts.length);
  for (let i = 0; i < extraN; i++) {
    const tr = nextTarget();
    extraPts.push({
      tree: tr,
      sx: CX + (rnd() * 2 - 1) * 32,
      sy: TREE.yTop + (TIERS[tr.tier].r0 / TREE_ROWS) * Ht + (rnd() - 0.5) * 20,
      ts: M0 + 0.02 + tr.tier * 0.105 + rnd() * 0.16,
      bend: rnd() * 2 - 1
    });
  }
})();

/* ---------- золотая спираль-гирлянда ---------- */
const GAR = (function buildGarland() {
  const N = 460, turns = 2.16;
  const yBot = 1322, yTop = 342;
  const theta0 = Math.PI - 0.22;
  const raw = [];
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const theta = theta0 - u * Math.PI * 2 * turns;
    const y = yBot - u * (yBot - yTop);
    raw.push({ theta, y, R: treeRadiusAt(y) });
  }
  // сглаживаем радиус, чтобы спираль плавно обвивала ярусы без изломов
  const W = 22;
  const arr = [];
  for (let i = 0; i < N; i++) {
    let s = 0, ws = 0;
    for (let k = -W; k <= W; k++) {
      const j = clamp(i + k, 0, N - 1);
      const w = 1 - Math.abs(k) / (W + 1);
      s += raw[j].R * w; ws += w;
    }
    const R = (s / ws) * 1.035 + 3;
    const r = raw[i];
    arr.push({
      x: CX + R * Math.cos(r.theta),
      y: r.y,
      u: i / (N - 1),
      depth: Math.sin(r.theta),
      front: 0.5 + 0.5 * Math.sin(r.theta),
      ph: rnd() * Math.PI * 2
    });
  }
  return arr;
})();

/* ---------- точки для сердечка-верхушки (как LED-матрица) ---------- */
// Симметричная сетка относительно центра (столбцы/строки парами ±), без сдвигов —
// силуэт сердечка ровный: два «ушка» сверху, выемка по центру, острый низ.
const TOPPER_DOTS = (function buildTopperDots() {
  const dots = [], step = 6.8, halfW = 54, halfH = 48;
  const nx = Math.floor(halfW / step), ny = Math.floor(halfH / step);
  for (let ry = -ny; ry < ny; ry++) {
    for (let rx = -nx; rx < nx; rx++) {
      const gx = (rx + 0.5) * step, gy = (ry + 0.5) * step;
      const hx = gx / halfW * 1.138;
      const hy = 0.119 - gy / halfH * 1.117;
      const a = hx * hx + hy * hy - 1;
      if (a * a * a - hx * hx * hy * hy * hy > 0) continue;
      const hl = Math.exp(-(Math.pow((hx + 0.42) / 0.44, 2) + Math.pow((hy - 0.62) / 0.40, 2)));
      const v = 0.34 + 0.42 * clamp((hy + 1) / 2.234) + 0.66 * hl;
      const col = v < 0.50 ? '#b3163f' : v < 0.74 ? '#e02c5e' : v < 1.02 ? '#ff5b8a' : '#ffe0ec';
      dots.push({ x: gx, y: gy, col });
    }
  }
  return dots;
})();

/* ---------- отрисовка частиц ---------- */
function drawGlyph(set, ci, chi, x, y, a, sc) {
  const spr = SPR[set][ci][chi];
  ctx.globalAlpha = a;
  if (sc && sc !== 1) {
    const w = spr.width * sc, h = spr.height * sc;
    ctx.drawImage(spr, x - w / 2, y - h / 2, w, h);
  } else {
    ctx.drawImage(spr, x - spr.width / 2, y - spr.height / 2);
  }
}
function heartPos(hp, t) {
  const pulse = 1 + 0.03 * Math.sin((t - 1.3) * Math.PI * 2 / 0.85) * smoothstep(1.3, 1.85, t);
  return [HEART_G.cx + (hp.x - HEART_G.cx) * pulse, HEART_G.cy + (hp.y - HEART_G.cy) * pulse];
}
function haloPos(hp, t) {
  const r = 1 + 0.015 * Math.sin(t * 1.5 + hp.ph);
  const rot = Math.sin(t * 0.6 + hp.ph) * 0.022 + t * hp.dr * 0.05;
  const dx = (hp.x - HEART_G.cx) * r, dy = (hp.y - HEART_G.cy) * r;
  const c = Math.cos(rot), s = Math.sin(rot);
  return [HEART_G.cx + dx * c - dy * s, HEART_G.cy + dx * s + dy * c];
}
function flight(sx, sy, tr, ts, t, bend) {
  const m = clamp((t - ts) / 0.62);
  const e = easeInOutCubic(m);
  const tx = tr.x, ty = tr.y;
  const bx = (sx + tx) / 2 + bend * 95;
  const by = (sy + ty) / 2 - 30 - Math.abs(bend) * 120;
  const u = 1 - e;
  return [u * u * sx + 2 * u * e * bx + e * e * tx, u * u * sy + 2 * u * e * by + e * e * ty, m];
}

function drawTreePoint(tr, t, waveY, waveFade) {
  const a = 0.80 + 0.20 * Math.sin(t * tr.tw + tr.ph);
  drawGlyph('tree', tr.ci, tr.chi, tr.x, tr.y, a);
  if (waveFade > 0) {
    const d = (tr.y - waveY) / 74;
    if (d > -2.4 && d < 2.4) {
      const boost = Math.exp(-d * d) * waveFade;
      if (boost > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = boost * 0.8;
        ctx.drawImage(GLOW.spark, tr.x - 17, tr.y - 17, 34, 34);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }
}

function drawParticles(t) {
  ctx.globalCompositeOperation = 'source-over';
  const shineActive = t >= S.shine[0] && t <= S.shine[1];
  const sq = clamp((t - S.shine[0]) / (S.shine[1] - S.shine[0]));
  const waveY = shineActive ? lerp(TREE.yTop - 30, TREE.yBot + 140, easeInOutCubic(sq)) : -1e9;
  const waveFade = shineActive ? (1 - 0.35 * sq) : 0;

  for (const hp of heartPts) {
    const tr = hp.tree, te = hp.ts + 0.62;
    if (t < hp.ts) {
      const l0 = S.heartIn + hp.d;
      if (t < l0) continue;
      const e = easeOutCubic(clamp((t - l0) / 0.45));
      const [tx, ty] = heartPos(hp, t);
      const a = clamp((t - l0) / 0.16) * (0.86 + 0.14 * Math.sin(t * hp.tw + hp.ph));
      drawGlyph('heart', hp.ci, hp.chi, tx, ty - (1 - e) * 26, a);
    } else if (t < te) {
      const [sx, sy] = heartPos(hp, hp.ts);
      const [x, y, m] = flight(sx, sy, tr, hp.ts, t, hp.bend);
      drawGlyph('tree', tr.ci, tr.chi, x, y, Math.min(1, m * 5));
    } else {
      drawTreePoint(tr, t, waveY, waveFade);
    }
  }

  for (const hp of haloPts) {
    const tr = hp.tree, te = hp.ts + 0.62;
    if (t < hp.ts) {
      const l0 = S.haloIn + hp.d;
      if (t < l0) continue;
      const e = easeOutCubic(clamp((t - l0) / 0.60));
      const [tx, ty] = haloPos(hp, t);
      const fl = 0.5 + 0.5 * Math.sin(t * hp.tw + hp.ph);
      const a = clamp((t - l0) / 0.25) * (0.52 + 0.48 * fl);
      drawGlyph('halo', hp.ci, hp.chi, tx + hp.ix * 20 * (1 - e), ty + hp.iy * 20 * (1 - e), a, hp.sc);
    } else if (t < te) {
      const [sx, sy] = haloPos(hp, hp.ts);
      const [x, y, m] = flight(sx, sy, tr, hp.ts, t, hp.bend);
      drawGlyph('tree', tr.ci, tr.chi, x, y, Math.min(1, m * 5));
    } else {
      drawTreePoint(tr, t, waveY, waveFade);
    }
  }

  for (const ep of extraPts) {
    const tr = ep.tree, te = ep.ts + 0.62;
    if (t < ep.ts) continue;
    if (t < te) {
      const [x, y, m] = flight(ep.sx, ep.sy, tr, ep.ts, t, ep.bend);
      drawGlyph('tree', tr.ci, tr.chi, x, y, Math.min(1, m * 5));
    } else {
      drawTreePoint(tr, t, waveY, waveFade);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/* ---------- гирлянда ---------- */
// back=true — дальняя сторона (рисуется ПОД ёлкой), back=false — ближняя (ПОВЕРХ)
function drawGarland(t, back) {
  const g0 = S.spiral[0], g1 = S.spiral[1];
  if (t < g0) return;
  const prog = clamp((t - g0) / (g1 - g0));
  const last = Math.floor(prog * (GAR.length - 1));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i <= last; i++) {
    const s = GAR[i];
    if ((s.depth < 0) !== back) continue;
    const shimmer = 0.88 + 0.12 * Math.sin(t * 1.8 + s.u * 26 + s.ph * 0.2);
    const front = s.front;
    const a = (0.42 + 0.58 * front) * shimmer;
    const gs = 26 + 24 * front;
    ctx.globalAlpha = a * 0.75;
    ctx.drawImage(GLOW.gold, s.x - gs / 2, s.y - gs / 2, gs, gs);
    ctx.globalAlpha = Math.min(1, a * 1.1);
    ctx.fillStyle = '#fff2c0';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 1.6 + 1.8 * front, 0, 6.2832);
    ctx.fill();
  }
  if (prog > 0 && prog < 1 && last >= 0) {
    const s = GAR[last];
    if ((s.depth < 0) === back) {
      ctx.globalAlpha = 0.95;
      ctx.drawImage(GLOW.gold, s.x - 60, s.y - 60, 120, 120);
      ctx.drawImage(GLOW.spark, s.x - 34, s.y - 34, 68, 68);
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/* ---------- верхушка: сердечко и звезда ---------- */
function drawTopperHeart(alpha, scale) {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.translate(TOPPER.x, TOPPER.y);
  ctx.scale(scale, scale);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * 0.85;
  ctx.drawImage(GLOW.red, -165, -165, 330, 330);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;
  for (const d of TOPPER_DOTS) {
    ctx.fillStyle = d.col;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(d.x - 2.6, d.y - 2.6, 5.2, 5.2, 1.6);
    else ctx.rect(d.x - 2.6, d.y - 2.6, 5.2, 5.2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawStar(x, y, s, alpha) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.drawImage(GLOW.warm, x - 170 * s, y - 170 * s, 340 * s, 340 * s);
  // лучи
  ctx.globalAlpha = alpha * 0.5;
  let g = ctx.createLinearGradient(x, y - 150 * s, x, y + 150 * s);
  g.addColorStop(0, 'rgba(255,200,100,0)');
  g.addColorStop(0.5, 'rgba(255,240,200,0.85)');
  g.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x - 7 * s, y - 150 * s); ctx.lineTo(x + 7 * s, y - 150 * s); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 7 * s, y + 150 * s); ctx.lineTo(x + 7 * s, y + 150 * s); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  g = ctx.createLinearGradient(x - 112 * s, y, x + 112 * s, y);
  g.addColorStop(0, 'rgba(255,190,90,0)');
  g.addColorStop(0.5, 'rgba(255,235,180,0.7)');
  g.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x - 112 * s, y - 5 * s); ctx.lineTo(x - 112 * s, y + 5 * s); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 112 * s, y - 5 * s); ctx.lineTo(x + 112 * s, y + 5 * s); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  // тело звезды
  ctx.globalAlpha = alpha;
  const Rv = 98 * s, Rh = 68 * s, k = 0.085;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, Rv);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, '#fff4cf');
  grad.addColorStop(0.75, '#ffcf7a');
  grad.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y - Rv);
  ctx.quadraticCurveTo(x + Rh * k, y - Rv * k, x + Rh, y);
  ctx.quadraticCurveTo(x + Rh * k, y + Rv * k, x, y + Rv);
  ctx.quadraticCurveTo(x - Rh * k, y + Rv * k, x - Rh, y);
  ctx.quadraticCurveTo(x - Rh * k, y - Rv * k, x, y - Rv);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = alpha * 0.9;
  ctx.drawImage(GLOW.spark, x - 44 * s, y - 44 * s, 88 * s, 88 * s);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function hash01(i) { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
function drawBurst(t, t0, x, y, n, dist, seed) {
  const q = (t - t0) / 0.95;
  if (q <= 0 || q >= 1) return;
  const e = easeOutCubic(q);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = seed + i / n * Math.PI * 2 + hash01(i + seed) * 0.5;
    const d = (0.35 + 0.65 * hash01(i * 3.7 + seed)) * dist;
    const px = x + Math.cos(a) * d * e, py = y + Math.sin(a) * d * e;
    const sz = 9 + 13 * (1 - q);
    ctx.globalAlpha = (1 - q) * 0.95;
    ctx.drawImage(GLOW.spark, px - sz / 2, py - sz / 2, sz, sz);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawToppers(t) {
  const aIn = inv(S.morph[0] + 0.05, S.morph[0] + 0.42, t);
  let heartA = aIn * (1 - inv(S.starIn, S.starIn + 0.22, t));
  const starA = inv(S.starIn, S.starIn + 0.22, t) * (1 - inv(S.starOut[0], S.starOut[1], t));
  const back = inv(S.heartBack[0], S.heartBack[1], t);
  heartA = Math.max(heartA, back);

  if (heartA > 0.002) {
    let sc = 1 + 0.035 * Math.sin(t * 3.6);
    if (t < S.morph[0] + 0.6) sc *= 0.5 + 0.5 * easeOutBack(inv(S.morph[0] + 0.05, S.morph[0] + 0.55, t));
    const bp = inv(S.heartBack[0], S.heartBack[1], t);
    if (bp > 0 && bp < 1) sc *= 0.55 + 0.45 * easeOutBack(bp) + 0.14 * Math.sin(bp * Math.PI);
    drawTopperHeart(heartA, sc);
    drawBurst(t, S.heartBack[0], TOPPER.x, TOPPER.y, 12, 150, 1.3);
  }
  if (starA > 0.002) {
    const pop = easeOutBack(clamp((t - S.starIn) / 0.34));
    const sc = (0.22 + 0.78 * pop) * (1 + 0.055 * Math.sin(t * 6.2));
    const bright = 0.86 + 0.14 * Math.sin(t * 7.3 + 1.2);
    drawStar(TOPPER.x, TOPPER.y - 8, sc, starA * bright);
    drawBurst(t, S.starIn, TOPPER.x, TOPPER.y - 8, 14, 150, 0.4);
  }
}

/* ---------- тексты и «редактор кода» ---------- */
const PANEL = { x: 72, y: 1508, w: 936, h: 352, head: 64, lh: 41, vis: 6 };
const CODE_COL = { kw: '#c678dd', fn: '#61afef', prop: '#e5c07b', str: '#98c379', num: '#d19a66', pun: '#9aa4b2', id: '#e6e9ef' };

function tokenizeCode(line) {
  const re = /("(?:[^"\\]|\\.)*")|(\s+)|([A-Za-zА-Яа-яЁё_$][A-Za-zА-Яа-яЁё0-9_$]*)|(\d+)|([^\sA-Za-zА-Яа-яЁё0-9_$"]+)/g;
  const toks = []; let m, prev = '';
  while ((m = re.exec(line))) {
    if (m[1] !== undefined) { toks.push({ t: m[1], c: CODE_COL.str }); prev = '"'; }
    else if (m[2] !== undefined) { toks.push({ t: m[2], c: null }); }
    else if (m[3] !== undefined) {
      const word = m[3];
      const rest = line.slice(re.lastIndex);
      const nextCh = (rest.match(/^\s*(.)/) || [])[1] || '';
      let c;
      if (/^(const|let|var|for|of|in|await|return|function|if|else|new|async)$/.test(word)) c = CODE_COL.kw;
      else if (nextCh === '(') c = CODE_COL.fn;
      else if (prev === '.') c = CODE_COL.prop;
      else c = CODE_COL.id;
      toks.push({ t: word, c });
      prev = word.slice(-1);
    }
    else if (m[4] !== undefined) { toks.push({ t: m[4], c: CODE_COL.num }); prev = m[4]; }
    else { toks.push({ t: m[5], c: CODE_COL.pun }); prev = m[5].slice(-1); }
  }
  return toks;
}
const CODE_TOK = CFG.code.map(tokenizeCode);

function activeLineAt(t) {
  let a = -1;
  const n = Math.min(S.lineAt.length, CFG.code.length);
  for (let i = 0; i < n; i++) if (t >= S.lineAt[i]) a = i;
  return a;
}
function linesTarget(a) { return clamp(a - 2, 0, Math.max(0, CFG.code.length - PANEL.vis)); }
function panelScrollAt(t) {
  const a = activeLineAt(t);
  if (a <= 0) return 0;
  let s = 0, cur = linesTarget(0);
  for (let i = 1; i <= a; i++) {
    const nxt = linesTarget(i);
    s += (nxt - cur) * easeInOutCubic(clamp((t - S.lineAt[i]) / 0.34));
    cur = nxt;
  }
  return s;
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else {
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
}

function drawPanel(t) {
  const fin = clamp(t / 0.35);
  const fout = easeInOutCubic(inv(S.fadeUI[0], S.fadeUI[1], t));
  const alpha = easeOutCubic(fin) * (1 - fout);
  if (alpha <= 0.002) return;
  const yOff = (1 - easeOutCubic(fin)) * 40 + fout * 26;
  const { x, y, w, h, head, lh, vis } = PANEL;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, yOff);

  rr(x, y, w, h, 30); ctx.fillStyle = '#0b0e13'; ctx.fill();
  rr(x + 0.75, y + 0.75, w - 1.5, h - 1.5, 30); ctx.strokeStyle = 'rgba(255,255,255,0.085)'; ctx.lineWidth = 1.5; ctx.stroke();

  // «светофор»
  const dots = [['#ff5f57', 44], ['#febc2e', 78], ['#28c840', 112]];
  for (const [col, dx] of dots) {
    ctx.beginPath(); ctx.arc(x + dx, y + 33, 8.5, 0, 6.2832); ctx.fillStyle = col; ctx.fill();
  }
  ctx.fillStyle = '#7b8695';
  ctx.font = `500 25px ${FONT_MONO}`;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText('wish.ts', x + 156, y + 35);

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(x + 1, y + head, w - 2, 1.5);

  // строки кода
  const scroll = panelScrollAt(t);
  const active = activeLineAt(t);
  const bodyTop = y + head + 9;
  const codeX = x + 112;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 2, y + head + 2, w - 4, h - head - 4); ctx.clip();
  ctx.font = `400 27px ${FONT_MONO}`;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < CFG.code.length; i++) {
    const k = i - scroll;
    if (k < -0.6 || k > vis - 0.4) continue;
    const cy = bodyTop + k * lh + lh / 2;
    const isActive = i === active;
    if (isActive) {
      rr(x + 14, cy - lh / 2 + 1.5, w - 28, lh - 3, 10);
      ctx.fillStyle = 'rgba(70,220,155,0.105)'; ctx.fill();
      rr(x + 14, cy - lh / 2 + 2.5, 5, lh - 5, 2.5);
      ctx.fillStyle = '#3ee08f'; ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = isActive ? '#a9c1d9' : '#4a5361';
    ctx.fillText(String(i + 1), x + 86, cy + 1);
    ctx.textAlign = 'left';
    let tx = codeX;
    for (const tok of CODE_TOK[i]) {
      if (tok.c) { ctx.fillStyle = tok.c; ctx.fillText(tok.t, tx, cy + 1); }
      tx += ctx.measureText(tok.t).width;
    }
  }
  ctx.restore();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawTopText(t) {
  const fo = easeInOutCubic(inv(S.fadeUI[0], S.fadeUI[1], t));
  const aOut = 1 - fo;
  if (aOut <= 0.002) return;
  const tp = clamp((t - S.typeTop[0]) / (S.typeTop[1] - S.typeTop[0]));
  const n = Math.floor(tp * CFG.topText.length + 0.0001);
  const txt = CFG.topText.slice(0, n);
  const a = aOut * clamp(t / 0.12);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = '#f4f4f4';
  ctx.font = `500 46px ${FONT_SANS}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const fullW = ctx.measureText(CFG.topText).width;
  const x0 = CX - fullW / 2, y = 146 - fo * 18;
  ctx.fillText(txt, x0, y);
  const wNow = ctx.measureText(txt).width;
  const blink = t < S.typeTop[1] + 0.15 || (t % 1.05) < 0.58;
  if (blink && a > 0.05) {
    ctx.fillStyle = 'rgba(244,244,244,0.92)';
    ctx.fillRect(x0 + wNow + 5, y - 41, 4, 50);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawHeartIcon(cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(255,60,90,0.75)'; ctx.shadowBlur = 16;
  const g = ctx.createLinearGradient(0, -24, 0, 24);
  g.addColorStop(0, '#ff6b81'); g.addColorStop(0.5, '#ff385c'); g.addColorStop(1, '#e01846');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.bezierCurveTo(-30, 2, -28, -24, -11, -24);
  ctx.bezierCurveTo(-4, -24, 0, -18, 0, -13);
  ctx.bezierCurveTo(0, -18, 4, -24, 11, -24);
  ctx.bezierCurveTo(28, -24, 30, 2, 0, 22);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCaption(t) {
  if (t < S.caption[0]) return;
  const lines = CFG.wish;
  ctx.save();
  ctx.font = `600 59px ${FONT_SANS}`;
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const baseY = lines.length === 1 ? 1462 : 1408, LH = 73;
  for (let i = 0; i < lines.length; i++) {
    const t0 = S.caption[Math.min(i, S.caption.length - 1)];
    const p = easeOutCubic(clamp((t - t0) / 0.5));
    if (p <= 0) continue;
    const y = baseY + i * LH + (1 - p) * 24;
    ctx.globalAlpha = p;
    ctx.fillStyle = '#f3f3f3';
    if (i === 0 && CFG.firstLineHeart) {
      const txt = lines[i];
      const tw = ctx.measureText(txt).width;
      const hw = 62, gap = 16;
      const x0 = CX - (tw + gap + hw) / 2;
      ctx.fillText(txt, x0, y);
      drawHeartIcon(x0 + tw + gap + hw / 2, y - 21, 1.06);
    } else {
      const tw = ctx.measureText(lines[i]).width;
      ctx.fillText(lines[i], CX - tw / 2, y);
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/* ---------- кадр сцены 2 ---------- */
function drawWish(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  if (t < 0) return;

  ctx.save();
  const sk = easeInOutCubic(inv(S.shrink[0], S.shrink[1], t));
  const sc = lerp(1, FINAL_SCALE, sk), dy = lerp(0, FINAL_DY, sk);
  ctx.translate(CX, PIVOT_Y + dy);
  ctx.scale(sc, sc);
  ctx.translate(-CX, -PIVOT_Y);
  drawGarland(t, true);
  drawParticles(t);
  drawGarland(t, false);
  drawToppers(t);
  ctx.restore();

  drawTopText(t);
  drawCaption(t);
  drawPanel(t);
  ctx.globalAlpha = 1;
}

/* ---------- поехали ---------- */
console.log('[wish] tree:', treeTargets.length, 'heart:', heartPts.length, 'halo:', haloPts.length, 'extra:', extraPts.length);
if (new URLSearchParams(location.search).has('debug')) {
  document.title = `tree:${treeTargets.length} heart:${heartPts.length} halo:${haloPts.length} extra:${extraPts.length}`;
}
requestAnimationFrame(tick);



