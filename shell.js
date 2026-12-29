// 駅の「殻」（床・壁・天井・柱）の定義。ベイク用スクリプトとゲーム本体の両方が使う。
// 座標: x=ホームの長手方向 / y=高さ / z=-3がホーム端、z=+3が壁
export const H = 3.1, HC = 2.6, L = 21, TX = 26.5;
export const C = [-28.4, 6.3];            // 連絡通路の回転対称中心 (x,z)
export const T = [56.8, -10.8];           // 通路A→通路Bの平行移動
export const COLS = [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5], COLZ = -1.75, COLS_W = 0.28;
export const DOOR = [-5.45, -4.55, 2.05];
export const DENS = 16, ATLAS_W = 1024;
export const ALB = {
  floor: [.42,.41,.38], teal: [.10,.24,.22], ivory: [.72,.68,.57], ceil: [.55,.55,.51],
  conc: [.26,.25,.23], pit: [.14,.13,.12], far: [.55,.52,.44], cfloor: [.42,.41,.38], beam: [.66,.64,.57], black: [0,0,0], col: [.72,.68,.57]
};
export const quads = [];
const q = (mat, group, o, e1, e2) => quads.push({ mat, group, o, e1, e2 });
const wall = (dir, a0, a1, f, y0, y1, group, split = true, mat) => { // dir = 向き, a0<a1
  const seg = (m, b, t) => {
    if (t - b < 1e-4) return; const w = a1 - a0, h = t - b;
    if (dir === '+z') q(m, group, [a0, b, f], [w,0,0], [0,h,0]);
    if (dir === '-z') q(m, group, [a1, b, f], [-w,0,0], [0,h,0]);
    if (dir === '+x') q(m, group, [f, b, a1], [0,0,-w], [0,h,0]);
    if (dir === '-x') q(m, group, [f, b, a0], [0,0,w], [0,h,0]);
  };
  if (mat) return seg(mat, y0, y1);
  const s = 1.2; if (y0 < s) seg('teal', y0, Math.min(s, y1)); if (y1 > s) seg('ivory', Math.max(s, y0), y1);
};
// ---- ホーム
q('floor', 'plat', [-L,0,3], [2*L,0,0], [0,0,-6]);
q('ceil', 'plat', [-L,H,-3], [2*L,0,0], [0,0,6]);
wall('-z', DOOR[1], L, 3, 0, H, 'plat');
wall('-z', -L, DOOR[0], 3, 0, H, 'plat');
wall('-z', DOOR[0], DOOR[1], 3, DOOR[2], H, 'plat');
for (const [d, x] of [['+x', -L], ['-x', L]]) {
  wall(d, -3, -.5, x, 0, H, 'plat'); wall(d, 2.3, 3, x, 0, H, 'plat'); wall(d, -.5, 2.3, x, HC, H, 'plat');
}
// 天井の梁（柱の位置に下がる）
export const BEAM = [.2, .27];
for (const x of COLS) { const [w, d] = BEAM; q('beam', 'plat', [x-w,H-d,-3], [2*w,0,0], [0,0,6]);
  wall('+x', -3, 3, x+w, H-d, H, 'plat', 0, 'beam'); wall('-x', -3, 3, x-w, H-d, H, 'plat', 0, 'beam'); }
// ---- 線路側
wall('-z', -L, L, -3, -1.15, -.0, 'track', 0, 'conc');
wall('-z', -L, L, -3, H, 4, 'track', 0, 'conc');
wall('-z', -TX, -L, -3, -1.15, 4, 'track', 0, 'conc');
wall('-z', L, TX, -3, -1.15, 4, 'track', 0, 'conc');
q('pit', 'track', [-TX,-1.15,-3], [2*TX,0,0], [0,0,-4]);
q('conc', 'track', [-TX,4,-7], [2*TX,0,0], [0,0,4]);
wall('+z', -TX, TX, -7, -1.15, 0, 'track', 0, 'conc');
wall('+z', -TX, TX, -7, 0, 2.7, 'track', 0, 'far');
wall('+z', -TX, TX, -7, 2.7, 4, 'track', 0, 'conc');
wall('+x', -7, -3, -TX, -1.15, 4, 'track', 0, 'black');
wall('-x', -7, -3, TX, -1.15, 4, 'track', 0, 'black');
// ---- 柱
COLS.forEach((x, i) => { const w = COLS_W, g = 'col' + i;
  wall('+z', x-w, x+w, COLZ+w, 0, H, g); wall('-z', x-w, x+w, COLZ-w, 0, H, g);
  wall('+x', COLZ-w, COLZ+w, x+w, 0, H, g); wall('-x', COLZ-w, COLZ+w, x-w, 0, H, g); });
// ---- 連絡通路の半分（回転・平行移動して4回使う）
q('cfloor', 'conn', [-27,0,2.3], [6,0,0], [0,0,-2.8]);
q('cfloor', 'conn', [-29.8,0,6.3], [2.8,0,0], [0,0,-6.8]);
q('ceil', 'conn', [-27,HC,-.5], [6,0,0], [0,0,2.8]);
q('ceil', 'conn', [-29.8,HC,-.5], [2.8,0,0], [0,0,6.8]);
wall('+z', -29.8, -L, -.5, 0, HC, 'conn'); wall('-z', -27, -L, 2.3, 0, HC, 'conn');
wall('+x', -.5, 6.3, -29.8, 0, HC, 'conn'); wall('-x', 2.3, 6.3, -27, 0, HC, 'conn');
// ---- 照明 [中心x,y,z, 半幅x, 半幅z]
export const TUBES = [];
for (const x of [-19.4, ...[-14,-7,0,7,14].flatMap(c => [c-2.15, c, c+2.15]), 19.4]) for (const z of [-.75, 1.55]) TUBES.push([x, H-.03, z, .6, .075]);
export const CTUBES = [[-25.2,HC-.03,.9,.6,.075],[-22.6,HC-.03,.9,.6,.075],[-28.4,HC-.03,.9,.075,.6],[-28.4,HC-.03,3.2,.075,.6],[-28.4,HC-.03,5.4,.075,.6]];
// ---- 影と間接光に効く設備 [x0,y0,z0,x1,y1,z1, 反射率]
export const BOXES = [
  [-10.62,.02,2.27,-9.38,1.86,3, .5], [-9.2,0,2.55,-8.55,.95,3, .3], [-18.45,0,2.72,-17.55,1.45,3, .35],
  [3,.36,2.3,5.4,.46,2.85, .25], [3,.5,2.85,5.4,.95,2.95, .25], [3.1,0,2.45,3.2,.36,2.8,.2],[5.2,0,2.45,5.3,.36,2.8,.2],
  [10.9,0,2.4,13.7,1.95,3, .4], [17.1,.9,2.78,17.6,1.7,3, .3],
  [-13.06,2.4,-.9,-12.94,2.78,1.7, .3], [-.08,2.32,-.8,.08,2.78,1.6, .08], [12.94,2.4,-.9,13.06,2.78,1.7, .3], [7.4,2.28,-.02,7.6,2.8,.82, .3],
];
export const RIBS = [-25,-22,-18.4,-11.6,-4.9,4.9,11.6,18.4,22,25];
for (const x of RIBS) BOXES.push([x-.16,-1.15,-7,x+.16,4,-6.8, .3]);
BOXES.push([-26.5,3.45,-6.6,26.5,3.85,-5.9, .3], [-7.45,1.05,2.8,-7.0,1.6,3, .5], [-12.35,.05,2.78,-12.1,.62,3, .2], [14.1,2.45,2.72,16.9,2.85,3, .4], [5.38,0,-1.08,5.62,.6,-.82, .3]);
// ---- アトラス配置
export let ATLAS_H = 0;
{ const order = quads.map((_, i) => i); const len = v => Math.hypot(...v);
  for (const k of quads) { k.pw = Math.max(4, Math.round(len(k.e1)*DENS)); k.ph = Math.max(4, Math.round(len(k.e2)*DENS)); }
  order.sort((a, b) => quads[b].ph - quads[a].ph || quads[b].pw - quads[a].pw);
  const shelves = []; let y = 0;
  for (const i of order) { const k = quads[i], w = k.pw + 4, h = k.ph + 4;
    let s = shelves.find(s => s.h >= h && s.x + w <= ATLAS_W);
    if (!s) { s = { x: 0, y, h }; y += h; shelves.push(s); }
    k.px = s.x + 2; k.py = s.y + 2; s.x += w; }
  ATLAS_H = y; }
