/*  RAKA — "Jangan Menengok ke Belakang"
 *  Animasi horor 2.5D Motion Comic Parallax, 9:16 (1080x1920), HTML5 Canvas.
 *  Satu file JavaScript mandiri: membuat canvas, tombol, audio, dan perekam sendiri.
 *
 *  Cara pakai:  <script src="raka.js"></script>   (di halaman HTML kosong apa pun)
 *  Audio narasi: taruh file "narasi.wav" sejajar dengan raka.js (diputar otomatis),
 *                atau klik tombol "Pilih Audio" lalu pilih file .wav narasi Anda.
 *  Durasi mengikuti audio (62,5 dtk) + 1,5 dtk penutup = 64 dtk.
 *  Semua gerak deterministik berdasar waktu: window.RAKA.render(t).
 */
(() => {
'use strict';
const W = 1080, H = 1920, FPS = 30, DUR = 64.0;
const AUDIO_SRC = 'narasi.wav';

/* ======================= UI ======================= */
const css = `
html,body{margin:0;height:100%;background:#05070c;color:#dfe6f3;font-family:system-ui,sans-serif}
#raka-app{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;height:100%}
#raka-app canvas{height:calc(100vh - 104px);max-height:960px;aspect-ratio:9/16;background:#000;border-radius:10px}
#raka-app .bar{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#raka-app button{background:#1f3f7f;color:#fff;border:0;border-radius:8px;padding:10px 14px;font-size:14px;font-weight:600;cursor:pointer}
#raka-app button:disabled{opacity:.4;cursor:default}
#raka-st{font-size:12px;opacity:.75;min-height:14px;text-align:center}`;
const styleEl = document.createElement('style'); styleEl.textContent = css; document.head.appendChild(styleEl);
document.title = 'Raka — Jangan Menengok ke Belakang';
const app = document.createElement('div'); app.id = 'raka-app';
const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
const bar = document.createElement('div'); bar.className = 'bar';
const mk = (txt, dis) => { const b = document.createElement('button'); b.textContent = txt; b.disabled = !!dis; bar.appendChild(b); return b; };
const bRec = mk('▶ Play & Rekam Otomatis'), bPlay = mk('↻ Ulangi'), bAud = mk('🎧 Pilih Audio'), bDl = mk('⬇ Unduh Video', true);
const st = document.createElement('div'); st.id = 'raka-st';
const fileIn = document.createElement('input'); fileIn.type = 'file'; fileIn.accept = 'audio/*'; fileIn.style.display = 'none';
app.append(cv, bar, st, fileIn); document.body.appendChild(app);
const ctx = cv.getContext('2d');

/* ======================= util ======================= */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (t, s) => Math.sin(t * s) * .5 + Math.sin(t * s * 2.31 + 1.7) * .3 + Math.sin(t * s * 4.7 + .4) * .2;
function kf(t, k) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const a = k[i - 1], b = k[i]; return lerp(a[1], b[1], sm((t - a[0]) / (b[0] - a[0]))); }
  return k[k.length - 1][1];
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
const C = { line: '#141414', skin: '#F4F6F7', cap: '#1F3F7F', capShade: '#162E5C', capEdge: '#14274F', strap: '#2A4F95',
  hoodie: '#38404F', hoodieShade: '#2B313D', shorts: '#1A1A1A' };

/* ======================= naskah & subtitle =======================
 * Waktu dipetakan dari jeda suara pada audio narasi.
 * gaya: 'h' = kalimat peringatan, 'n' = narasi, 'v' = suara hantu (berbisik, melayang) */
const SUB = [
  [0.00, 2.50, 'JANGAN PERNAH', 'MENENGOK KE BELAKANG', 'h'],
  [2.50, 4.95, 'SAAT ADA YANG MEMANGGIL', 'NAMAMU DI TENGAH MALAM!', 'h'],
  [6.10, 7.10, 'MALAM ITU...', '', 'n'],
  [7.50, 9.45, 'RAKA SEDANG BERJALAN', 'SENDIRIAN', 'n'],
  [9.60, 12.35, 'MELEWATI JALAN DESA', 'DI TENGAH PERSAWAHAN', 'n'],
  [13.40, 15.05, 'SUASANA SANGAT', 'SEPI', 'n'],
  [15.60, 18.45, 'HANYA TERDENGAR JANGKRIK', 'DAN ANGIN MALAM', 'n'],
  [19.20, 20.10, 'TIBA-TIBA...', '', 'n'],
  [20.60, 22.85, 'SESEORANG MEMANGGIL', 'NAMANYA DARI BELAKANG', 'n'],
  [24.10, 25.40, 'RAKA...', '', 'v'],
  [26.50, 28.05, 'RAKA BERHENTI', 'DAN MENOLEH', 'n'],
  [28.60, 30.25, 'TAPI TIDAK ADA', 'SIAPA-SIAPA', 'n'],
  [31.00, 32.35, 'DIA KEMBALI', 'BERJALAN', 'n'],
  [33.00, 34.85, 'NAMUN SUARA ITU', 'TERDENGAR LAGI', 'n'],
  [35.40, 37.00, 'KALI INI SEMAKIN', 'DEKAT', 'n'],
  [38.20, 39.30, 'RAKA...', '', 'v'],
  [39.70, 41.10, 'TUNGGU AKU...', '', 'v'],
  [42.00, 43.45, 'RAKA MULAI', 'KETAKUTAN', 'n'],
  [43.70, 45.25, 'DAN MEMPERCEPAT', 'LANGKAHNYA', 'n'],
  [45.90, 47.95, 'SAAT MELEWATI', 'POHON BESAR', 'n'],
  [48.10, 51.00, 'DIA MELIHAT SOSOK HITAM', 'DI TENGAH JALAN', 'n'],
  [51.90, 55.15, 'SOSOK ITU PERLAHAN', 'MENGANGKAT KEPALA...', 'n'],
  [56.30, 59.20, 'KENAPA KAMU MENINGGALKAN', 'AKU DI SINI?', 'v'],
  [60.10, 62.60, 'RAKA LANGSUNG BERLARI', 'TANPA MENOLEH LAGI', 'h']
];

/* ======================= keadaan cerita ======================= */
// kecepatan Raka (px/dtk, + = ke kanan, dunia bergeser ke kiri)
function vel(t) {
  if (t < 25.6) return 240 * sm(t / 1.0) * (1 - sm((t - 24.9) / .7));
  if (t < 30.9) return 0;
  if (t < 41.8) return lerp(240, 300, sm((t - 31.0) / 10)) * sm((t - 30.9) / .9);
  if (t < 50.8) return lerp(300, 520, sm((t - 41.8) / 2.4)) * (1 - sm((t - 49.4) / 1.4));
  if (t < 60.0) return 0;
  return -820 * sm((t - 60.0) / .7);
}
const TN = Math.ceil(DUR * 120) + 2, TS = new Float64Array(TN), TP = new Float64Array(TN);
(() => { let s = 0, p = 0; for (let i = 1; i < TN; i++) { const v = vel((i - .5) / 120); s += v / 120; p += Math.abs(v) * .034 / 120; TS[i] = s; TP[i] = p; } })();
const tab = (T, t) => { const f = clamp(t, 0, DUR) * 120, i = Math.floor(f); return lerp(T[i], T[Math.min(TN - 1, i + 1)], f - i); };
const getS = t => tab(TS, t), getP = t => tab(TP, t);
const SSTOP = getS(50.8), TREE_WX = SSTOP - 1250, FIG_WX = SSTOP + 640, RAKA_X = 360, ROAD_Y = 1585;

function FEAR(t) { return kf(t, [[0, .1], [20, .12], [25, .38], [30, .5], [34, .55], [38.5, .78], [43, .88], [50, .92], [53, 1]]); }
const STARTS = [[24.15, .45], [38.25, .55], [39.75, .75], [48.6, .6], [52.0, .5], [55.0, 1], [56.4, 1], [60.2, 1]];
function STARTLE(t) {
  let k = 0;
  for (const [ts, m] of STARTS) if (t >= ts) k = Math.max(k, m * Math.exp(-(t - ts) * 2.2));
  if (t >= 52.5 && t < 60) k = Math.max(k, .7);
  if (t >= 60) k = 1;
  return k;
}
const PUNCH = [[24.15, .03], [38.25, .035], [39.75, .045], [48.6, .04], [52.0, .04], [55.0, .08], [56.4, .08], [60.2, .09]];
function punch(t) { let z = 0; for (const [ts, m] of PUNCH) if (t >= ts) z += m * Math.exp(-(t - ts) * 7); return z; }
function headYaw(t) {
  if (t >= 60.0) return -1;
  if (t >= 37) return kf(t, [[37, 1], [37.35, .55], [37.9, 1], [38.35, .35], [38.8, 1], [39.8, .3], [40.3, 1], [52, 1]]);
  if (t >= 35.4) return kf(t, [[35.4, 1], [35.9, .45], [36.5, 1]]);
  return kf(t, [[24.9, 1], [25.7, .45], [26.4, .45], [27.0, -1], [30.1, -1], [30.7, 1]]);
}
function bodyYaw(t) { return t < 60 ? 1 : t < 60.1 ? 1 : kf(t, [[60.1, 1], [60.45, -1]]); }
const guardAmt = t => Math.max(sm((t - 25) / .6) * (1 - sm((t - 30.9) / .6)), sm((t - 38) / 1.2) * (1 - sm((t - 42) / .8)), sm((t - 51) / 1.2) * (1 - sm((t - 60) / .15)));

/* ======================= latar ======================= */
function paddy(S, t, f, baseY, gap, hgt, col, seed, lw) {
  const off = S * f, i0 = Math.floor(off / gap) - 1, n = Math.ceil(W / gap) + 3;
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = i0; i < i0 + n; i++) {
    const sx = i * gap + hash(i + seed) * gap * .8 - off, hh = hgt * (.65 + .7 * hash(i * 3 + seed)), sw = Math.sin(t * 1.5 + i * .7) * hh * .12 + noise(t * .6 + i, 1.3) * hh * .08;
    for (let b = -1; b <= 1; b++) { ctx.moveTo(sx + b * 7, baseY); ctx.quadraticCurveTo(sx + b * 10 + sw * .4, baseY - hh * .6, sx + b * 15 + sw, baseY - hh * (b ? .85 : 1)); }
  }
  ctx.stroke();
}
function palm(x, y, sc, t, i) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.strokeStyle = '#05080f'; ctx.lineCap = 'round'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(18, -190, 6 + Math.sin(t * .5 + i) * 3, -380); ctx.stroke();
  ctx.lineWidth = 7;
  for (let k = 0; k < 8; k++) { const a = -Math.PI * (.08 + k * .12), L = 130 + hash(i * 9 + k) * 40, sw = Math.sin(t * 1.1 + k + i) * 5;
    ctx.beginPath(); ctx.moveTo(6, -380); ctx.quadraticCurveTo(6 + Math.cos(a) * L * .5, -380 + Math.sin(a) * L * .5 - 30, 6 + Math.cos(a) * L + sw, -380 + Math.sin(a) * L * .6 + 70); ctx.stroke(); }
  ctx.restore();
}
function drawTree(sx, t) {
  const base = 1500;
  // akar gantung
  ctx.strokeStyle = '#03060a'; ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const rx = sx - 470 + hash(i + 3) * 940, top = 720 + hash(i + 8) * 80, len = 250 + hash(i + 21) * 500, sway = Math.sin(t * .9 + i) * 7 * (len / 600);
    ctx.lineWidth = 3 + hash(i + 40) * 5; ctx.beginPath(); ctx.moveTo(rx, top); ctx.quadraticCurveTo(rx + sway * .4, top + len * .5, rx + sway, top + len); ctx.stroke();
  }
  // batang
  ctx.fillStyle = '#03060a';
  ctx.beginPath(); ctx.moveTo(sx - 230, base); ctx.quadraticCurveTo(sx - 90, base - 70, sx - 80, base - 330);
  ctx.lineTo(sx - 70, 800); ctx.lineTo(sx + 70, 800); ctx.lineTo(sx + 80, base - 330); ctx.quadraticCurveTo(sx + 90, base - 70, sx + 230, base); ctx.closePath(); ctx.fill();
  // tajuk: lingkar terang bulan di tepi, lalu gelap
  for (const pass of [0, 1]) {
    ctx.fillStyle = pass ? '#03060a' : '#1a2848';
    for (let i = 0; i < 22; i++) {
      const cx = sx - 520 + hash(i + 50) * 1040, cy = 470 + hash(i + 70) * 330, r = 130 + hash(i + 90) * 130;
      ctx.beginPath(); ctx.arc(cx + (pass ? 0 : 7), cy + (pass ? 0 : -8), r, 0, 7); ctx.fill();
    }
  }
}
function drawBack(t, S, F) {
  // langit
  let g = ctx.createLinearGradient(0, -300, 0, 1120); g.addColorStop(0, '#04071a'); g.addColorStop(.7, '#0d1838'); g.addColorStop(1, '#1b2c55');
  ctx.fillStyle = g; ctx.fillRect(-400, -400, W + 800, 1520);
  for (let i = 0; i < 80; i++) { const tw = .35 + .65 * Math.abs(Math.sin(t * (.8 + hash(i) * 2) + i)); ctx.fillStyle = 'rgba(225,235,255,' + (tw * .75) + ')'; ctx.fillRect(hash(i + 1) * W, hash(i + 100) * 820, 2 + hash(i + 7) * 2, 2 + hash(i + 7) * 2); }
  // bulan
  const mx = 790, my = 330;
  let rg = ctx.createRadialGradient(mx, my, 60, mx, my, 520); rg.addColorStop(0, 'rgba(190,210,255,.34)'); rg.addColorStop(1, 'rgba(190,210,255,0)');
  ctx.fillStyle = rg; ctx.fillRect(mx - 520, my - 520, 1040, 1040);
  ctx.fillStyle = '#E9EEF8'; ctx.beginPath(); ctx.arc(mx, my, 108, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(150,165,200,.35)'; for (const [dx, dy, r] of [[-30, -20, 22], [34, 24, 28], [-8, 46, 14], [30, -44, 12]]) { ctx.beginPath(); ctx.arc(mx + dx, my + dy, r, 0, 7); ctx.fill(); }
  // awan tipis lewat
  ctx.fillStyle = 'rgba(8,14,34,.55)';
  for (let i = 0; i < 4; i++) { const cx = ((t * (9 + i * 4) + i * 420) % 1700) - 300, cy = 220 + i * 120; ctx.beginPath(); ctx.ellipse(cx, cy, 330, 26 + i * 6, 0, 0, 7); ctx.fill(); }
  // gunung jauh
  const mo = S * .04; ctx.fillStyle = '#0a1226'; ctx.beginPath(); ctx.moveTo(-50, 1200);
  for (let x = -50; x <= W + 50; x += 20) { const u = x + mo; ctx.lineTo(x, 1010 - (Math.sin(u * .004 + 1) * 40 + Math.sin(u * .011 + 2) * 22 + Math.sin(u * .0021) * 50)); }
  ctx.lineTo(W + 50, 1200); ctx.fill();
  // garis pohon & gubuk jauh
  const to = S * .12; ctx.fillStyle = '#060b17';
  ctx.beginPath(); ctx.moveTo(-50, 1180);
  for (let x = -50; x <= W + 50; x += 14) { const u = x + to; ctx.lineTo(x, 1085 - (Math.abs(Math.sin(u * .017)) * 32 + Math.abs(Math.sin(u * .043 + 1)) * 22)); }
  ctx.lineTo(W + 50, 1180); ctx.fill();
  for (let i = Math.floor((to - 200) / 520); i < Math.ceil((to + W + 200) / 520); i++) {
    if (hash(i + 4) < .45) continue;
    const hx = i * 520 + 200 - to, hy = 1130; ctx.fillStyle = '#050911';
    ctx.fillRect(hx, hy - 44, 90, 44); ctx.beginPath(); ctx.moveTo(hx - 12, hy - 44); ctx.lineTo(hx + 45, hy - 90); ctx.lineTo(hx + 102, hy - 44); ctx.fill();
    if (hash(i + 14) > .4) { const fl = .75 + .25 * noise(t + i, 9); ctx.fillStyle = 'rgba(255,200,100,' + fl + ')'; ctx.fillRect(hx + 56, hy - 34, 16, 18); }
  }
  // sawah
  g = ctx.createLinearGradient(0, 1100, 0, 1500); g.addColorStop(0, '#13273a'); g.addColorStop(.35, '#0b1c22'); g.addColorStop(1, '#070f10');
  ctx.fillStyle = g; ctx.fillRect(-400, 1120, W + 800, 400);
  // pantulan bulan di air sawah
  ctx.fillStyle = 'rgba(205,220,255,.16)';
  for (let i = 0; i < 9; i++) { const yy = 1135 + i * 34, w = 24 + i * 12 + Math.sin(t * 2 + i) * 8; ctx.fillRect(mx - S * .03 - w / 2 + Math.sin(t * 1.3 + i * 2) * 10, yy, w, 4); }
  paddy(S, t, .25, 1215, 24, 22, '#10312f', 11, 2);
  for (let i = Math.floor((S * .5 - 600) / 900); i < Math.ceil((S * .5 + W + 300) / 900); i++) palm(i * 900 + 260 + hash(i) * 260 - S * .5, 1320, .75 + hash(i + 5) * .3, t, i);
  paddy(S, t, .5, 1320, 30, 36, '#0b2423', 23, 2.5);
  // kunang-kunang
  for (let i = 0; i < 34; i++) {
    const sx = (((hash(i + 5) * 2600 - S * (.3 + .3 * hash(i + 9))) % 2600) + 2600) % 2600 - 400, sy = 1130 + hash(i + 17) * 330 + Math.sin(t * .8 + i) * 18, pu = .5 + .5 * Math.sin(t * 2.3 + i * 3.1);
    ctx.fillStyle = 'rgba(200,255,140,' + (.12 * pu) + ')'; ctx.beginPath(); ctx.arc(sx, sy, 11, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(230,255,170,' + (.35 + .6 * pu) + ')'; ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, 7); ctx.fill();
  }
  paddy(S, t, .85, 1450, 38, 52, '#071719', 37, 3);
  // jalan tanah
  g = ctx.createLinearGradient(0, 1486, 0, 1650); g.addColorStop(0, '#2a241d'); g.addColorStop(.5, '#17130f'); g.addColorStop(1, '#0b0908');
  ctx.fillStyle = g; ctx.fillRect(-400, 1486, W + 800, 170);
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-400, 1538); ctx.lineTo(W + 400, 1538); ctx.moveTo(-400, 1618); ctx.lineTo(W + 400, 1618); ctx.stroke();
  ctx.fillStyle = 'rgba(120,110,95,.28)';
  for (let i = Math.floor((S - 200) / 46); i < Math.ceil((S + W + 200) / 46); i++) { const px = i * 46 + hash(i) * 30 - S, py = 1500 + hash(i + 3) * 140; ctx.beginPath(); ctx.ellipse(px, py, 3 + hash(i + 9) * 5, 2 + hash(i + 12) * 2, 0, 0, 7); ctx.fill(); }
  paddy(S, t, 1, 1490, 22, 26, '#040a0c', 51, 3);
  // tiang listrik & kabel
  const k0 = Math.floor((S - 1500) / 1100), k1 = Math.ceil((S + W + 1500) / 1100);
  for (let k = k0; k <= k1; k++) {
    const px = k * 1100 + 300 - S, nx = px + 1100;
    ctx.strokeStyle = '#04070c'; ctx.lineWidth = 3;
    for (const dy of [0, 34]) { ctx.beginPath(); ctx.moveTo(px, 790 + dy); ctx.quadraticCurveTo((px + nx) / 2, 860 + dy + Math.sin(t * .8 + k) * 4, nx, 790 + dy); ctx.stroke(); }
    ctx.fillStyle = '#04070c'; ctx.fillRect(px - 8, 780, 16, 720); ctx.fillRect(px - 60, 800, 120, 9); ctx.fillRect(px - 48, 836, 96, 8);
  }
  // pohon besar
  const tsx = TREE_WX - S; if (tsx > -1000 && tsx < W + 1000) drawTree(tsx, t);
}

/* ======================= sosok hitam ======================= */
function drawGhost(t, x, y, s, lift, alpha, boost, glitch) {
  if (alpha <= .01) return;
  ctx.save(); ctx.translate(x + (glitch ? (hash(Math.floor(t * 30)) - .5) * 26 : 0), y); ctx.scale(s, s); ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(0, 0, 150, 24, 0, 0, 7); ctx.fill();
  // asap hitam dari bahu
  for (let i = 0; i < 7; i++) { const fr = ((t * .35 + i / 7) % 1), sx = -90 + hash(i + 2) * 180 + Math.sin(t + i) * 18, sy = -720 - fr * 260;
    ctx.fillStyle = 'rgba(6,8,14,' + (.32 * (1 - fr)) + ')'; ctx.beginPath(); ctx.arc(sx, sy, 24 + fr * 34, 0, 7); ctx.fill(); }
  // badan
  ctx.fillStyle = '#05070c'; ctx.strokeStyle = 'rgba(130,150,190,.34)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-95, -735); ctx.lineTo(95, -735); ctx.lineTo(125, -70);
  for (let i = 5; i >= -5; i--) ctx.lineTo(i * 25, -70 + ((i & 1) ? 46 : 0) + Math.sin(t * 2 + i) * 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // lengan + jari
  ctx.lineCap = 'round'; ctx.strokeStyle = '#05070c'; ctx.lineWidth = 12;
  for (const sg of [-1, 1]) {
    const sw = Math.sin(t * .9 + sg) * 6;
    ctx.beginPath(); ctx.moveTo(sg * 98, -715); ctx.lineTo(sg * 138, -420); ctx.lineTo(sg * 130 + sw, -250); ctx.stroke();
    ctx.lineWidth = 5; for (let f = -1; f <= 1; f++) { ctx.beginPath(); ctx.moveTo(sg * 130 + sw, -250); ctx.lineTo(sg * 130 + sw + f * 10, -190 - Math.abs(f) * 8); ctx.stroke(); } ctx.lineWidth = 12;
  }
  // kepala (menunduk -> terangkat)
  const hx = lerp(14, 0, lift), hy = lerp(-640, -805, lift);
  ctx.fillStyle = '#05070c'; ctx.beginPath(); ctx.moveTo(-95, -735); ctx.quadraticCurveTo(-60, -765, -30, -772); ctx.lineTo(30, -772); ctx.quadraticCurveTo(60, -765, 95, -735); ctx.closePath(); ctx.fill();
  ctx.fillRect(-26, hy, 52, -772 - hy > 0 ? -772 - hy + 20 : 20);
  ctx.fillStyle = '#05070c'; ctx.strokeStyle = 'rgba(130,150,190,.3)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(hx, hy, 62, 0, 7); ctx.fill(); ctx.stroke();
  // rambut panjang tergerai
  ctx.strokeStyle = '#030408'; ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const fr = i / 15, side = fr - .5, spread = lift * side * 150, bx = hx + side * 110, sw = Math.sin(t * 1.4 + i) * 8, end = lerp(-300, -380, hash(i + 4));
    ctx.lineWidth = 7; ctx.globalAlpha = alpha * (Math.abs(side) > .25 ? 1 : 1 - lift * .95);
    ctx.beginPath(); ctx.moveTo(bx * .85, hy - 50); ctx.bezierCurveTo(bx + spread * .3, hy + 30, bx + spread + sw, hy + 160, bx + spread * 1.15 + sw * 1.5, end + (1 - lift) * 100); ctx.stroke();
  }
  ctx.globalAlpha = alpha;
  // mata putih menyala saat kepala terangkat
  const ea = clamp((lift - .55) / .45) * (.7 + .3 * Math.sin(t * 3)), er = 6.5 + boost * 5;
  if (ea > 0) {
    const gl = ctx.createRadialGradient(hx, hy - 3, 2, hx, hy - 3, 70 + boost * 40); gl.addColorStop(0, 'rgba(235,240,255,' + (.28 * ea) + ')'); gl.addColorStop(1, 'rgba(235,240,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(hx - 130, hy - 130, 260, 260);
    ctx.fillStyle = 'rgba(240,243,250,' + ea + ')'; ctx.beginPath(); ctx.ellipse(hx - 20, hy - 3, er, er * 1.5, 0, 0, 7); ctx.ellipse(hx + 20, hy - 3, er, er * 1.5, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}

/* ======================= Raka ======================= */
function drop(x, y, sz) { ctx.beginPath(); ctx.moveTo(x, y - 14 * sz); ctx.bezierCurveTo(x + 10 * sz, y, x + 9 * sz, y + 11 * sz, x, y + 11 * sz); ctx.bezierCurveTo(x - 9 * sz, y + 11 * sz, x - 10 * sz, y, x, y - 14 * sz); ctx.fill(); }
function arm(sx, sy, e, h) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = C.line; ctx.lineWidth = 17; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(e[0], e[1]); ctx.lineTo(h[0], h[1]); ctx.stroke();
  ctx.strokeStyle = C.hoodie; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(e[0], e[1]); ctx.lineTo(h[0], h[1]); ctx.stroke();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(h[0], h[1], 12, 0, 7); ctx.fill();
}
function drawRaka(o) {
  const { t, x, y, s, b, h, ph, amp, fear, k, lean, guard, run } = o;
  const sg = b < 0 ? -1 : 1, ab = Math.abs(b), wS = lerp(1, .62, ab), trem = fear * 2.4 * (1 - run * .5);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(0, 0, 120, 20, 0, 0, 7); ctx.fill();
  // kaki
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const hipY = -200;
  for (const i of [0, 1]) {
    const p = ph + i * Math.PI, sw = Math.sin(p) * amp, side = i ? 1 : -1;
    const fx = side * (32 * (1 - ab) + 6 * ab) + sg * sw * (70 + run * 45) * ab, lift = Math.max(0, Math.cos(p)) * amp * (34 + run * 34);
    const fy = -12 - lift, hx = side * (22 * (1 - ab) + 4 * ab);
    const kx = (hx + fx) / 2 + sg * (8 + run * 26) * ab * amp, ky = (hipY + fy) / 2 - run * lift * .45;
    ctx.strokeStyle = C.line; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.strokeStyle = '#aeb6c6'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.strokeStyle = 'rgba(190,205,235,.5)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(fx + sg * 14 * ab, fy + 2, 28 * (1 - .12 * ab), 14, 0, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = C.shorts; ctx.strokeStyle = C.line; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-64 * wS, -272); ctx.lineTo(64 * wS, -272); ctx.lineTo(72 * wS, -185); ctx.lineTo(-72 * wS, -185); ctx.closePath(); ctx.fill(); ctx.stroke();
  // tubuh atas
  const bob = Math.abs(Math.sin(ph)) * 7 * amp * (1 + run), by = noise(t + 3, 19) * trem * .5;
  ctx.save(); ctx.translate(0, -230 - bob + by); ctx.rotate(sg * lean); ctx.translate(0, 230);
  ctx.fillStyle = C.hoodie; ctx.strokeStyle = C.line; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-72 * wS, -522); ctx.quadraticCurveTo(0, -545, 72 * wS, -522); ctx.lineTo(90 * wS, -262); ctx.lineTo(-90 * wS, -262); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.hoodieShade;
  ctx.beginPath(); ctx.moveTo(30 * wS, -528); ctx.lineTo(72 * wS, -522); ctx.lineTo(90 * wS, -262); ctx.lineTo(44 * wS, -262); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-52 * wS, -528); ctx.quadraticCurveTo(0, -478, 52 * wS, -528); ctx.lineTo(40 * wS, -534); ctx.quadraticCurveTo(0, -505, -40 * wS, -534); ctx.fill();
  ctx.strokeStyle = '#cfd6e4'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-14 * wS + sg * 8 * ab, -492); ctx.lineTo(-16 * wS + sg * 8 * ab, -415); ctx.moveTo(14 * wS + sg * 8 * ab, -492); ctx.lineTo(16 * wS + sg * 8 * ab, -415); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(-50 * wS, -330); ctx.quadraticCurveTo(0, -300, 50 * wS, -330); ctx.stroke();
  // lengan
  for (const i of [0, 1]) {
    const side = i ? 1 : -1, sx = side * (72 * (1 - ab) + 10 * ab), swing = Math.sin(ph + i * Math.PI + Math.PI) * amp;
    let e = [sx + sg * swing * 34 * ab * (1 + run * .6), -395], hd = [sx * 1.1 + sg * swing * 75 * ab * (1 + run * .5), -290 - run * 120 * (.6 + .4 * Math.abs(swing))];
    const e2 = [sx * .7, -400], h2 = [sx * .25 + sg * 8 * ab + noise(t + i * 3, 31) * trem * 2.5, -468 + noise(t + i, 27) * trem * 2.5];
    e = [lerp(e[0], e2[0], guard), lerp(e[1], e2[1], guard)]; hd = [lerp(hd[0], h2[0], guard), lerp(hd[1], h2[1], guard)];
    arm(sx, -505, e, hd);
  }
  // kepala
  const fx = h * 44, ah = Math.abs(h);
  ctx.save(); ctx.translate(h * 8 + noise(t, 33) * trem * .6, -610 + by * .3);
  // visor: hanya terlihat saat kepala menyamping
  const vs = -(h < 0 ? -1 : 1), va = sm((ah - .5) / .35);
  if (va > .01) {
    ctx.fillStyle = C.cap; ctx.strokeStyle = C.line; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(vs * 66, -62); ctx.quadraticCurveTo(vs * (66 + 78 * va), -70, vs * (66 + 100 * va), -34); ctx.quadraticCurveTo(vs * (66 + 100 * va), -16, vs * (66 + 60 * va), -18); ctx.lineTo(vs * 66, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.capShade; ctx.beginPath(); ctx.moveTo(vs * 70, -24); ctx.lineTo(vs * (70 + 90 * va), -22); ctx.quadraticCurveTo(vs * (66 + 90 * va), -15, vs * (66 + 60 * va), -18); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = C.skin; ctx.strokeStyle = C.line; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 90, 0, 7); ctx.fill(); ctx.stroke();
  // rim light bulan
  ctx.strokeStyle = 'rgba(170,195,255,.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 86, -1.2, -.2); ctx.stroke();
  const pr = lerp(5.6, 2.6, Math.max(fear * .6, k * .9));
  for (const sd of [-1, 1]) {
    const ex = sd * 34 * (1 - .45 * ah) + fx, ew = 17 * (1 - .2 * ah);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = C.line; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(ex, 22, ew, 19 + k * 3, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ex + h * 7 + noise(t + sd, 40) * fear * 1.2, 22 + noise(t, 37) * fear, pr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,20,.55)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(ex - ew * .75, 45); ctx.quadraticCurveTo(ex, 52, ex + ew * .75, 45); ctx.stroke();
    const b0 = -6 - 8 * k, io = b0 - 9 * fear, oo = b0 + 3 * fear;
    ctx.strokeStyle = C.line; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ex + sd * ew, oo); ctx.lineTo(ex - sd * ew, io); ctx.stroke();
  }
  ctx.strokeStyle = C.line; ctx.lineWidth = 3.5;
  if (k > .5) { ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.ellipse(fx * .8, 70, 12, 16 * k, 0, 0, 7); ctx.fill(); ctx.stroke(); }
  else { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const px = -16 + i * 4 + fx * .8, py = 66 + Math.sin(i * 1.4 + t * 28) * 3 * fear; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
  if (fear > .55) { ctx.fillStyle = 'rgba(180,214,242,.85)'; drop(80, -10 + ((t * 60) % 46), 1); drop(-78, 6 + (((t + .5) * 52) % 40), .8); }
  // topi baseball biru tua dipakai kebelakang (snapback, celah berambut)
  ctx.save(); ctx.translate(h * 12, 0);
  ctx.fillStyle = C.cap; ctx.strokeStyle = C.line; ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-94, -18); ctx.bezierCurveTo(-102, -135, 102, -135, 94, -18); ctx.quadraticCurveTo(0, -36, -94, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.capShade; ctx.beginPath(); ctx.moveTo(24, -100); ctx.bezierCurveTo(60, -95, 86, -60, 94, -18); ctx.quadraticCurveTo(60, -28, 30, -30); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.capShade; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -100); ctx.lineTo(0, -80); ctx.moveTo(0, -100); ctx.quadraticCurveTo(-52, -80, -62, -26); ctx.moveTo(0, -100); ctx.quadraticCurveTo(52, -80, 62, -26); ctx.stroke();
  ctx.fillStyle = C.capEdge; ctx.beginPath(); ctx.moveTo(-94, -20); ctx.quadraticCurveTo(0, -36, 94, -20); ctx.lineTo(94, -8); ctx.quadraticCurveTo(0, -24, -94, -8); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(fx * .75 - h * 12, 0); ctx.scale(1 - .62 * ah, 1);
  const arch = () => { ctx.beginPath(); ctx.moveTo(-36, -30); ctx.lineTo(-36, -50); ctx.quadraticCurveTo(-36, -80, 0, -80); ctx.quadraticCurveTo(36, -80, 36, -50); ctx.lineTo(36, -30); ctx.closePath(); };
  const ag = ctx.createLinearGradient(0, -80, 0, -30); ag.addColorStop(0, '#07080c'); ag.addColorStop(1, '#15161c');
  ctx.fillStyle = ag; ctx.strokeStyle = C.line; ctx.lineWidth = 3; arch(); ctx.fill(); ctx.stroke();
  ctx.save(); arch(); ctx.clip(); ctx.strokeStyle = '#32323d'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath();
  ctx.moveTo(-30, -32); ctx.quadraticCurveTo(-34, -52, -18, -72); ctx.moveTo(-20, -32); ctx.quadraticCurveTo(-26, -50, -8, -70);
  ctx.moveTo(-8, -32); ctx.quadraticCurveTo(-12, -54, 4, -74); ctx.moveTo(6, -32); ctx.quadraticCurveTo(4, -52, 16, -70);
  ctx.moveTo(18, -32); ctx.quadraticCurveTo(20, -50, 30, -64); ctx.moveTo(28, -32); ctx.quadraticCurveTo(32, -46, 34, -58); ctx.stroke(); ctx.restore();
  ctx.fillStyle = C.strap; ctx.strokeStyle = C.capEdge; ctx.lineWidth = 2.5; rr(-48, -34, 96, 15, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.capEdge; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const hx2 = -35 + i * 10; ctx.moveTo(hx2 + 1.7, -29.5); ctx.arc(hx2, -29.5, 1.7, 0, 7); ctx.moveTo(hx2 + 1.7, -23); ctx.arc(hx2, -23, 1.7, 0, 7); }
  ctx.fill();
  ctx.fillStyle = '#111'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  for (const [tx, tw, th, tl] of [[-24, 8, 15, -3], [-10, 7, 19, 2], [6, 8, 16, -2], [22, 7, 13, 3]]) {
    ctx.beginPath(); ctx.moveTo(tx - tw / 2, -32); ctx.quadraticCurveTo(tx - tw / 2 + tl, -32 - th * .6, tx + tl * 2, -32 - th); ctx.quadraticCurveTo(tx + tw / 2 + tl, -32 - th * .5, tx + tw / 2, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = C.capShade; ctx.beginPath(); ctx.arc(0, -102, 6, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-70, -70); ctx.quadraticCurveTo(-48, -104, -14, -112); ctx.stroke();
  ctx.restore();
  ctx.restore(); // kepala
  ctx.restore(); // tubuh atas
  ctx.restore();
}

/* ======================= overlay & subtitle ======================= */
function drawMist(t, F) {
  for (let j = 0; j < 7; j++) {
    const x = ((j * 260 + t * (16 + j * 5)) % 1600) - 260, y = 1480 + (j % 3) * 62;
    ctx.fillStyle = 'rgba(150,170,210,' + (.045 + .06 * F) + ')'; ctx.beginPath(); ctx.ellipse(x, y, 320, 34 + (j % 2) * 12, 0, 0, 7); ctx.fill();
  }
}
function fitFont(txt, px, maxW, font) { ctx.font = font(px); const w = ctx.measureText(txt).width; return w > maxW ? px * maxW / w : px; }
function drawSub(t, F) {
  for (const [a, b, l1, l2, sty] of SUB) {
    if (t < a || t >= b) continue;
    const age = t - a, left = b - t, p = clamp(age / .16);
    const lines = l2 ? [l1, l2] : [l1], y0 = l2 ? 1722 : 1790;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (sty === 'v') {
      const al = sm(age / .5) * sm(left / .45) * (.8 + .2 * Math.sin(t * 40)), big = lines.length === 1 ? 132 : 92;
      lines.forEach((ln, li) => {
        const f = px => 'italic 800 ' + px + 'px Impact,"Arial Black",sans-serif';
        const px = fitFont(ln, big, 940 - ln.length * 8, f); ctx.font = f(px);
        const sp = 7, ws = [...ln].map(c => ctx.measureText(c).width + sp), tot = ws.reduce((x, y) => x + y, 0);
        for (const [dx, col, am] of [[-9, '#6e9bff', .28], [9, '#ff5b5b', .22], [0, '#e6eeff', 1]]) {
          let cx = W / 2 - tot / 2 + dx;
          [...ln].forEach((c, i) => {
            const wy = Math.sin(t * 3.2 + i * .7 + li) * 8 - (1 - p) * 20;
            ctx.globalAlpha = al * am; ctx.shadowColor = '#8fb4ff'; ctx.shadowBlur = dx ? 0 : 30;
            ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,12,.85)'; if (!dx) ctx.strokeText(c, cx + ws[i] / 2, y0 + li * 104 + wy);
            ctx.fillStyle = col; ctx.fillText(c, cx + ws[i] / 2, y0 + li * 104 + wy); cx += ws[i];
          });
        }
      });
    } else {
      const base = sty === 'h' ? 92 : 84, ease = 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);
      const sc = lerp(.72, 1, clamp(ease, 0, 1.12)) , sh = (sty === 'h' ? 5 : (F > .5 ? (F - .5) * 8 : 0));
      const jx = sh ? (hash(Math.floor(t * 30)) - .5) * sh : 0, jy = sh ? (hash(Math.floor(t * 30) + 9) - .5) * sh : 0;
      ctx.translate(W / 2 + jx, y0 + 52 + jy); ctx.scale(sc, sc); ctx.globalAlpha = p * clamp(left / .12);
      lines.forEach((ln, li) => {
        const f = px => '900 ' + px + 'px Impact,"Arial Black",sans-serif';
        const px = fitFont(ln, base, 960, f); ctx.font = f(px); if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
        const yy = (li - (lines.length - 1) / 2) * 104;
        ctx.lineWidth = 18; ctx.strokeStyle = 'rgba(0,0,0,.92)'; ctx.strokeText(ln, 0, yy);
        const red = li === lines.length - 1 && lines.length > 1;
        ctx.shadowColor = red ? 'rgba(255,40,40,.7)' : 'rgba(0,0,0,0)'; ctx.shadowBlur = red ? 26 : 0;
        ctx.fillStyle = red ? '#ff3b3b' : '#f6f6f6'; ctx.fillText(ln, 0, yy); ctx.shadowBlur = 0;
      });
    }
    ctx.restore();
  }
}

/* ======================= render(t) utama ======================= */
function render(t) {
  t = clamp(t, 0, DUR);
  const S = getS(t), F = FEAR(t), K = STARTLE(t);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);

  // kamera
  const amp = 1 + F * 4.5 + (t >= 55 ? 3 : 0) + (t >= 60 ? 6 : 0);
  const z = 1 + .05 * sm(t / DUR) + .08 * sm((t - 51) / 9) + punch(t);
  const sx = noise(t, 17) * amp, sy = noise(t + 9, 15) * amp, rot = noise(t, 11) * .004 * (amp / 3);
  ctx.save(); ctx.translate(W / 2, 1250); ctx.scale(z, z); ctx.rotate(rot); ctx.translate(-W / 2 + sx, -1250 + sy);

  drawBack(t, S, F);

  // sosok pengikut di belakang Raka (hanya terlihat samar saat ia tidak melihat)
  if (t >= 33.5 && t < 50.8) {
    const f = (t - 33.5) / 17.3, al = (.1 + .2 * f) * (.6 + .4 * Math.abs(noise(t, 7))) * sm((t - 33.5) / 1.2);
    drawGhost(t, lerp(-210, 70, f), 1545, 1.0, 1, al, 0, false);
  }
  // sosok hitam di tengah jalan
  const fx = FIG_WX - S - sm((t - 56.4) / 3.8) * 110;
  if (fx > -400 && fx < W + 400) {
    const lift = sm((t - 52.3) / 2.6), gl = (t >= 55 && t < 55.35) || (t >= 56.4 && t < 56.9) || (t >= 60.2 && t < 60.6);
    drawGhost(t, fx, 1545, 1.02 + .05 * sm((t - 56) / 4), lift, 1, sm((t - 56.3) / .5), gl);
  }

  // Raka
  const v = vel(t), amp2 = clamp(Math.abs(v) / 170, 0, 1), run = clamp((Math.abs(v) - 300) / 400, 0, 1);
  drawRaka({ t, x: RAKA_X + (t >= 60.1 ? 40 * sm((t - 60.1) / .8) : 0), y: ROAD_Y, s: .98, b: bodyYaw(t), h: headYaw(t), ph: getP(t), amp: amp2, fear: F, k: K,
    lean: run * .2, guard: guardAmt(t), run });

  drawMist(t, F);
  // rumput depan (gelap, parallax cepat)
  ctx.fillStyle = '#03060a'; ctx.fillRect(-400, 1650, W + 800, 500);
  paddy(S, t, 1.5, 1665, 44, 100, '#020406', 77, 5);
  ctx.restore();

  // gelap saat awan menutup bulan
  const cl = Math.max(sm((t - 23.5) / .8) * (1 - sm((t - 26) / 1.5)), sm((t - 51) / 1.5) * .8) * .22;
  ctx.fillStyle = 'rgba(2,4,12,' + (cl + F * .08) + ')'; ctx.fillRect(0, 0, W, H);
  // vignette
  const vg = ctx.createRadialGradient(540, 960, 380, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (.82 + F * .08) + ')');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // kilatan putih
  for (const [ts, m] of [[55.0, .6], [56.4, .45], [60.2, .6]]) if (t >= ts && t < ts + .12) { ctx.fillStyle = 'rgba(255,255,255,' + (m * (1 - (t - ts) / .12)) + ')'; ctx.fillRect(0, 0, W, H); }
  // glitch
  if ((t >= 55 && t < 55.35) || (t >= 56.4 && t < 56.9) || (t >= 60.2 && t < 60.6) || (t >= 24.15 && t < 24.3) || (t >= 39.75 && t < 39.9)) {
    const f = Math.floor(t * 30);
    for (let i = 0; i < 6; i++) { const y = Math.floor(hash(f * 7 + i) * (H - 120)), hh = 24 + Math.floor(hash(f * 3 + i + 50) * 90), dx = (hash(f + i * 11) - .5) * 70; ctx.drawImage(cv, 0, y, W, hh, dx, y, W, hh); }
  }
  // penutup: gelap + sepasang mata
  if (t >= 61.8) {
    const a = sm((t - 61.8) / 1.0); ctx.fillStyle = 'rgba(0,0,0,' + a + ')'; ctx.fillRect(0, 0, W, H);
    const e = clamp((t - 62.8) / .5), bl = (t > 63.45 && t < 63.57) ? 0 : 1;
    ctx.fillStyle = 'rgba(238,240,248,' + (e * bl) + ')'; ctx.beginPath(); ctx.ellipse(488, 900, 15, 19, 0, 0, 7); ctx.ellipse(592, 900, 15, 19, 0, 0, 7); ctx.fill();
  }
  if (t < 61.9) drawSub(t, F);
}

/* ======================= pemutar, audio & perekam ======================= */
const aud = new Audio(); aud.preload = 'auto'; aud.src = AUDIO_SRC;
let audioOK = false, endAt = 0;
aud.addEventListener('canplaythrough', () => { audioOK = true; });
aud.addEventListener('error', () => { audioOK = false; });
let raf = 0, t0 = 0, rec = null, chunks = [], blobUrl = null, ext = 'webm', actx = null, adest = null, running = false;

function nowT() {
  if (audioOK) {
    if (!aud.paused && !aud.ended) return aud.currentTime;
    if (aud.ended) { if (!endAt) endAt = performance.now(); return aud.duration + (performance.now() - endAt) / 1000; }
  }
  return (performance.now() - t0) / 1000;
}
function loop() {
  if (!running) return;
  const t = nowT();
  if (t >= DUR) { render(DUR); finish(); return; }
  render(t); raf = requestAnimationFrame(loop);
}
function finish() {
  running = false; try { aud.pause(); } catch (e) { }
  if (rec && rec.state !== 'inactive') rec.stop(); rec = null;
  if (!st.textContent) st.textContent = 'Selesai.';
}
async function start(record) {
  cancelAnimationFrame(raf); running = false; bDl.disabled = true; st.textContent = ''; endAt = 0;
  try { aud.pause(); aud.currentTime = 0; } catch (e) { }
  let tracks = [];
  if (record && window.MediaRecorder) {
    try {
      if (audioOK) {
        if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); const src = actx.createMediaElementSource(aud); adest = actx.createMediaStreamDestination(); src.connect(adest); src.connect(actx.destination); }
        if (actx.state === 'suspended') await actx.resume();
        tracks = adest.stream.getAudioTracks();
      }
      const vs = cv.captureStream(FPS), ms = new MediaStream([...vs.getVideoTracks(), ...tracks]);
      const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'], mime = types.find(x => MediaRecorder.isTypeSupported(x)) || '';
      const r = new MediaRecorder(ms, mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : { videoBitsPerSecond: 6e6 });
      chunks = []; r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => { const type = r.mimeType || mime || 'video/webm'; ext = type.includes('mp4') ? 'mp4' : 'webm'; blobUrl = URL.createObjectURL(new Blob(chunks, { type })); bDl.disabled = false; st.textContent = 'Rekaman selesai (' + ext.toUpperCase() + (tracks.length ? ', dengan audio' : ', tanpa audio') + '). Klik Unduh Video.'; };
      r.start(); rec = r; st.textContent = 'Merekam…';
    } catch (e) { rec = null; st.textContent = 'Perekam tidak didukung browser ini.'; }
  }
  if (audioOK) { try { await aud.play(); } catch (e) { audioOK = false; st.textContent += ' (audio diblokir browser)'; } }
  t0 = performance.now(); running = true; raf = requestAnimationFrame(loop);
}
bRec.onclick = () => start(true);
bPlay.onclick = () => start(false);
bAud.onclick = () => fileIn.click();
fileIn.onchange = () => {
  const f = fileIn.files && fileIn.files[0]; if (!f) return;
  audioOK = false; aud.src = URL.createObjectURL(f); aud.load(); st.textContent = 'Audio dimuat: ' + f.name;
};
bDl.onclick = () => { if (!blobUrl) return; const a = document.createElement('a'); a.href = blobUrl; a.download = 'raka_jangan_menoleh.' + ext; a.click(); };

window.RAKA = { render, DUR, W, H, FPS, SUB };
render(0.5);
})();
