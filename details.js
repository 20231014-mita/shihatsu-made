// ホームの細部：巾木・金具・配管・乗車位置・売店・線路まわり
import * as THREE from './vendor/three.module.min.js';
import * as S from './shell.js?v=3';
import * as X from './textures.js?v=3';
import { M, prop, lit } from './world.js?v=3';
export function details(w) {
  const { H, L } = S, st = M.steel, dk = M.dark, wh = M.white, g = new THREE.Group(), B = (...a) => g.add(w.box(...a));
  const cyl = (r, l, m, x, y, z, ax = 'x', n = 14) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r,r,l,n), m); if (ax === 'x') c.rotation.z = Math.PI/2; if (ax === 'z') c.rotation.x = Math.PI/2; c.position.set(x,y,z); return c; };
  const decal = (map, o = {}) => prop(0xffffff,.6,0,{ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, ...o });
  const sign = (tw, th, bg, items) => prop(0xffffff,.45,0,{ map: X.label(tw,th,bg,items) });
  // 巾木と壁の見切り
  const base = prop(0x2e3331,.35), lr = L+4.45, ll = L-5.55; // 駅務室の扉の右側・左側の長さ
  B(lr,.11,.018,base,L-lr/2,.055,2.991); B(ll,.11,.018,base,-L+ll/2,.055,2.991);
  for (const s of [-1,1]) { B(.018,.11,2.5,base,s*(L-.009),.055,-1.75); B(.018,.11,.7,base,s*(L-.009),.055,2.65); }
  B(lr,.035,.012,st,L-lr/2,1.2,2.994); B(ll,.035,.012,st,-L+ll/2,1.2,2.994);
  // 通路の開口部の枠
  for (const s of [-1,1]) { for (const z of [-.5,2.3]) B(.05,S.HC,.05,st,s*L,S.HC/2,z); B(.05,.05,2.85,st,s*L,S.HC,.9); }
  // 柱：角の保護材と台座（柱ごとのグループに入れる）
  w.cols.forEach((c, i) => { const x = S.COLS[i], a = S.COLS_W, k = new THREE.Group(); for (const sx of [-1,1]) for (const sz of [-1,1]) k.add(w.box(.045,1.35,.045,st,x+sx*(a-.018),.79,S.COLZ+sz*(a-.018),.006)); k.add(w.box(2*a+.03,.12,2*a+.03,base,x,.06,S.COLZ,.006));
    if (i === 1 || i === 4) { k.add(w.box(.17,.24,.09,prop(0xe3ab14,.4),x,1.32,S.COLZ+a+.045,.012)); k.add(cyl(.045,.03,prop(0xc42a1e,.3),x,1.34,S.COLZ+a+.1,'z',24)); k.add(w.plane(.3,.2,sign(300,200,'#c42a1e',[['列車非常停止',150,62,42,'#fff'],['ボタン',150,118,42,'#fff'],['危険なときに押す',150,166,26,'#fff','center',500]]),x,1.56,S.COLZ+a+.004)); k.userData.stop = true; }
    w.merge(k); c.add(k); });
  // 天井：配管・スプリンクラー・感知器・空調・点検口
  const pipe = prop(0xc3bfae,.5), red = prop(0x9a3226,.5); g.add(cyl(.028,2*L,pipe,0,H-.32,2.86),cyl(.018,2*L,pipe,0,H-.40,2.88),cyl(.035,2*L,red,0,H-.33,-2.7)); B(2*L,.05,.2,prop(0x8f928c,.5,.4),0,H-.36,-2.42);
  for (let x = -20; x <= 20; x += 2) { B(.03,.17,.06,st,x,H-.33,2.93); B(.012,.34,.012,st,x,H-.17,-2.33); B(.012,.34,.012,st,x,H-.17,-2.51); B(.012,.3,.012,st,x,H-.15,-2.7); }
  const chr = prop(0xd6d6d0,.25,.7); for (const c of [-19,-14,-7,0,7,14,19]) { for (const z of [.4,-1.75]) { g.add(cyl(.03,.012,chr,c+1.1,H-.007,z,'y',18),cyl(.009,.05,chr,c+1.1,H-.035,z,'y',8),cyl(.02,.004,chr,c+1.1,H-.062,z,'y',14)); } g.add(cyl(.055,.035,wh,c-1.15,H-.018,.4,'y',24),cyl(.032,.02,wh,c-1.15,H-.045,.4,'y',20)); }
  for (const c of [-14,-7,7,14]) { B(.62,.02,.62,wh,c+.1,H-.008,2.35,.006); for (let i = 0; i < 7; i++) B(.54,.012,.02,dk,c+.1,H-.02,2.35-.23+i*.077); B(.46,.008,.46,st,c-2.4,H-.003,.4); B(.43,.01,.43,wh,c-2.4,H-.004,.4); }
  // 床：伸縮目地・点検口・排水溝
  for (const x of [-12.0,0,12.0]) B(.035,.004,6,st,x,.001,0); for (const [x,z] of [[-15.6,1.2],[8.4,1.15]]) { B(.62,.004,.62,st,x,.0015,z); B(.585,.004,.585,prop(0x8a877c,.4),x,.0025,z); B(.07,.004,.02,dk,x-.2,.0035,z); B(.07,.004,.02,dk,x+.2,.0035,z); }
  // 壁の設備：AED・消火器・分電盤・売店
  const on = (x, f) => { const o = new THREE.Group(); o.position.set(x,0,3); o.rotation.y = Math.PI; f(o); g.add(o); };
  on(-7.22, o => { o.add(w.box(.4,.52,.17,wh,0,1.32,.085,.015),w.box(.32,.3,.012,prop(0x1e2526,.08),0,1.25,.172),w.plane(.4,.17,sign(400,170,'#c42a1e',[['AED',200,90,120,'#fff','center',800]]),0,1.69,.004)); const h = w.plane(.13,.13,sign(130,130,'#f1f0e8',[['♥',65,72,100,'#c42a1e']]),0,1.24,.18); o.add(h); });
  on(-12.22, o => { const r = prop(0xb22a1f,.28,.1); const c = cyl(.075,.4,r,0,.3,.12,'y',24); o.add(c); const top = new THREE.Mesh(new THREE.SphereGeometry(.075,20,8,0,7,0,1.57), r); top.position.set(0,.5,.12); o.add(top,w.box(.05,.06,.05,dk,0,.6,.12),w.box(.03,.02,.13,dk,0,.64,.15),w.box(.2,.05,.2,dk,0,.065,.12,.01),w.plane(.1,.13,wh,0,.32,.1965),w.plane(.12,.36,sign(120,360,'#c42a1e',[['消',60,64,76,'#fff'],['火',60,178,76,'#fff'],['器',60,292,76,'#fff']]),0,1.05,.004)); });
  on(1.5, o => { const p = prop(0xb9bbae,.42,.1); o.add(w.box(.78,1.5,.05,p,0,1.1,.02,.006)); for (const s of [-.19,.19]) o.add(w.box(.365,1.42,.012,p,s,1.1,.05,.003)); o.add(w.box(.025,.12,.02,st,.04,1.1,.062,.005),w.plane(.2,.07,sign(200,70,'#f1f0e8',[['電灯分電盤',100,36,32,X.INK]]),-.2,1.68,.058)); });
  on(15.5, o => { const sm = X.shutter(); const m = prop(0xffffff,.5,.35,sm); const p = w.plane(2.6,2.4,m,0,1.2,.012); p.geometry.attributes.uv.array.forEach((v,i,a) => a[i] = v*(i%2 ? 2.4 : 2.6)); o.add(p); for (const s of [-1,1]) o.add(w.box(.07,2.45,.09,st,s*1.33,1.225,.03)); o.add(w.box(2.6,.07,.06,st,0,.035,.03),w.box(2.8,.42,.28,prop(0x20302f,.4),0,2.65,.14,.012));
    o.add(w.plane(2.7,.36,lit(X.label(1350,180,'#20302f',[['売店  ふくろう堂',675,92,104,'#f1f0e8','center',800]]),.55),0,2.65,.2815)); const n = w.plane(.36,.5,sign(360,500,'#f4f2ea',[['本日の営業は',180,120,44,X.INK],['終了しました',180,184,44,X.INK],['営業時間',180,300,30,'#4a5552'],['6:30 – 21:00',180,360,46,'#b8431a','center',800]]),.3,1.45,.035); n.rotation.z = -.02; o.add(n,w.box(.12,.025,.03,dk,0,.32,.03)); });
  for (const x of [-16.9,-8.1,2.1,9.9]) on(x, o => o.add(w.box(.12,.075,.012,st,0,.32,.006,.003),w.box(.035,.03,.004,dk,-.025,.32,.0135),w.box(.035,.03,.004,dk,.025,.32,.0135)));
  // 水じみ
  const sm = [X.stain(0),X.stain(1)].map(t => decal(t,{ roughness: .35 })); [[-17.0,1.1,2.3],[-12.6,1.3,2.9],[-5.9,.9,1.7],[2.55,1.4,2.8],[7.3,1.1,2.2],[10.2,.9,1.5],[19.3,1.5,2.9]].forEach(([x,ww,h],i) => g.add(w.plane(ww,h,sm[i%2],x,H-h/2-.02,2.99,Math.PI)));
  // 乗車位置
  for (let i = 0; i < 9; i++) { const m = decal(X.boarding(i < 5 ? 1 : 2, i%5+1)), p = new THREE.Mesh(new THREE.PlaneGeometry(1.0,.78), m), x = -19.2+i*4.8; p.rotation.x = -Math.PI/2; p.position.set(x,.0045,-1.66); p.userData.keep = true; g.add(p); }
  // 点字ブロックの内側の線（同じ異変で一緒に消える）
  w.tac.add(w.box(2*L,.05,.008,prop(0xc9952a,.55),0,-.2,.002));
  // 線路まわり：壁柱・剛体架線・ダクト・締結具・信号・停止位置
  const conc = prop(0x4c4a44,.9), rust = prop(0x4a3a2e,.8,.3); for (const x of S.RIBS) { B(.32,5.15,.2,conc,x,1.42,-6.9); B(.05,.22,.22,rust,x,3.2,-6.78); }
  B(53,.4,.7,prop(0x6d706b,.55,.5),0,3.65,-6.25); for (let x = -25; x <= 25; x += 2.5) B(.04,.43,.73,rust,x,3.65,-6.25);
  B(53,.075,.035,prop(0x9a9386,.4,.8),0,3.55,-4.5); B(53,.02,.02,prop(0xa0623a,.35,.9),0,3.5,-4.5); const ins = prop(0x5a2f22,.3); for (let x = -25; x <= 25; x += 3.1) { g.add(cyl(.045,.2,ins,x,3.72,-4.5,'y',12),cyl(.07,.02,ins,x,3.7,-4.5,'y',12),cyl(.07,.02,ins,x,3.76,-4.5,'y',12)); B(.3,.03,.14,rust,x,3.84,-4.5); B(.03,.16,.03,rust,x,3.92,-4.5); }
  B(53,.1,.32,prop(0x37342f,.95),0,-1.1,-6.5); g.add(cyl(.05,42,rust,0,-.35,-3.06),cyl(.03,42,dk,0,-.52,-3.05));
  const nx = 76, fm = new THREE.InstancedMesh(new THREE.BoxGeometry(.11,.035,.2), rust, nx*2), mt = new THREE.Matrix4(); for (let i = 0; i < nx; i++) [-3.97,-5.03].forEach((z,k) => fm.setMatrixAt(i*2+k, mt.setPosition(-26.2+i*.7,-1.062,z))); w.plat.add(fm);
  { const x = 22.4, z = -6.62; B(.05,2.0,.05,dk,x,1.0,z); B(.2,.56,.16,dk,x,2.05,z,.02); const c = (y,r,q,b) => { const m = new THREE.Mesh(new THREE.CircleGeometry(.06,20), new THREE.MeshBasicMaterial({ color: new THREE.Color(r,q,b) })); m.rotation.y = -Math.PI/2; m.position.set(x-.103,y,z); g.add(m); }; c(2.2,.02,.05,.02); c(2.05,.06,.045,.01); c(1.9,5,.18,.08); }
  { const m = sign(256,256,'#e3ab14',[['2',128,138,200,X.INK,'center',800]]); for (const x of [20.4]) { g.add(w.plane(.34,.34,m,x,2.1,-6.74)); B(.36,.36,.02,dk,x,2.1,-6.755); } }
  for (const x of [-24,24]) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6,1.45,1.05) }); const t = cyl(.014,.5,m,x,2.8,-6.74,'x',8); t.userData.keep = true; g.add(t); B(.6,.05,.07,st,x,2.84,-6.77); }
  // 号車札
  for (const [x,n] of [[-9.6,1],[9.6,2]]) { const m = lit(X.label(300,180,'#f1f0e8',[[String(n),92,96,140,X.LINE,'center',800],['号車',206,102,64,X.INK]]),.9); for (const s of [-1,1]) g.add(w.plane(.45,.27,m,x+s*.026,2.55,-2.2,s*Math.PI/2)); B(.046,.29,.47,dk,x,2.55,-2.2); for (const z of [-2.36,-2.04]) B(.014,.4,.014,st,x,2.88,z); }
  w.plat.add(w.merge(g));
  // 足元のやわらかい影（人物・立て札）
  const sh = new THREE.MeshBasicMaterial({ map: X.shade(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }); w.shadow = (sx, sz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx,sz), sh); m.rotation.x = -Math.PI/2; m.position.y = .007; m.renderOrder = 1; return m; };
  const s1 = w.shadow(.62,.5); s1.position.set(5.5,.007,-.95); w.plat.add(s1);
}
