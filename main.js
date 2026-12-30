// ゲーム進行：ループ判定・操作・描画・UI
import * as THREE from './vendor/three.module.min.js';
import * as S from './shell.js?v=3';
import * as X from './textures.js?v=3';
import { World, U } from './world.js?v=3';
import { ANOM } from './anomalies.js?v=3';
import { Sound } from './audio.js?v=3';
const $ = i => document.getElementById(i), N = 7, STEP = 40, KEY = 'shihatsu-v1', TOUCH = matchMedia('(pointer:coarse)').matches, CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const save = { found: [], best: null, sens: 1, vol: .8, q: 'auto' }; try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
if (!Array.isArray(save.found)) save.found = []; save.found = [...new Set(save.found)].filter(i => Number.isInteger(i) && i >= 0 && i < ANOM.length); if (!(save.sens >= .3 && save.sens <= 2.5)) save.sens = 1; if (!(save.vol >= 0 && save.vol <= 1)) save.vol = .8; if (!['auto','low','mid','high'].includes(save.q)) save.q = 'auto'; if (!(save.best > 0)) save.best = null;
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const cv = $('view'); let R;
try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); } catch { $('loadmsg').textContent = 'この端末では3D表示（WebGL）を利用できません'; throw new Error('no webgl'); }
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); st.lost = true; document.body.dataset.mode = 'lost'; A.c?.suspend(); });
R.localClippingEnabled = true; R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = true;
const w = new World(R), A = new Sound(), cam = new THREE.PerspectiveCamera(64,1,.05,90); cam.rotation.order = 'YXZ';
// ---- 後処理
const HF = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
const post = { rt: null, b: [] }, fs = new THREE.Mesh(new THREE.PlaneGeometry(2,2)), fsS = new THREE.Scene().add(fs), fsC = new THREE.OrthographicCamera(-1,1,1,-1,0,1); fs.frustumCulled = false;
const sh = (u, f) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + f });
const down = sh({ t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } }, 'uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 s=min(texture2D(t,v+vec2(float(x),float(y))*px).rgb,vec3(9.));c+=s/(1.+th*max(s.r,max(s.g,s.b))*.25);}c/=9.;float l=max(c.r,max(c.g,c.b));if(th>0.)c*=smoothstep(.75,2.2,l);gl_FragColor=vec4(c,1.);}');
const upM = sh({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=(texture2D(t,v+px*vec2(1.,0.)).rgb+texture2D(t,v-px*vec2(1.,0.)).rgb+texture2D(t,v+px*vec2(0.,1.)).rgb+texture2D(t,v-px*vec2(0.,1.)).rgb)*2.;c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v+px*vec2(-1.,1.)).rgb;gl_FragColor=vec4(c/16.,1.);}');
upM.blending = THREE.AdditiveBlending; upM.transparent = true;
const comp = sh({ t: { value: null }, b: { value: null }, tm: { value: 0 }, fade: { value: 0 }, fadeC: { value: new THREE.Color(0) }, ex: { value: 1.0 }, asp: { value: 1 } }, `uniform sampler2D t,b;uniform float tm,fade,ex,asp;uniform vec3 fadeC;
 float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 vec3 aces(vec3 c){mat3 m=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),n=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=m*c;vec3 a=c*(c+.0245786)-.000090537,d=c*(.983729*c+.432951)+.238081;return clamp(n*(a/d),0.,1.);}
 void main(){vec2 d=v-.5;float r=dot(d,d);vec2 o=d*r*.0045;vec3 c=vec3(texture2D(t,v+o).r,texture2D(t,v).g,texture2D(t,v-o).b);c=min(c,vec3(20.))+texture2D(b,v).rgb*.075;c*=ex*(1.-r*.62);c=aces(c*1.28);
 float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,.93);c+=vec3(-.006,.002,.004)*(1.-l);c=mix(c,fadeC,fade);c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+fract(tm)*917.)-.5)*(.045-.02*l)*(1.-fade);gl_FragColor=vec4(c,1.);}`);
const pass = (m, rt, ac = true) => { fs.material = m; R.autoClear = ac; R.setRenderTarget(rt); R.render(fsS,fsC); R.autoClear = true; };
const Q = { low: [.8,.3,0], mid: [1.15,.42,4], high: [1.75,.6,4] }; let qk = save.q === 'auto' ? (TOUCH ? 'mid' : 'high') : save.q, scale = 1;
function resize() { const W = Math.max(2,innerWidth), H = Math.max(2,innerHeight), q = Q[qk], dpr = Math.min(devicePixelRatio || 1, q[0]) * scale; R.setPixelRatio(1); R.setSize(Math.max(2,W*dpr|0),Math.max(2,H*dpr|0),false); const pw = cv.width, ph = cv.height; post.rt?.dispose(); post.b.forEach(b => b.dispose()); post.rt = new THREE.WebGLRenderTarget(pw,ph,{ type: HF, samples: q[2] }); post.b = []; let a = pw, b = ph; for (let i = 0; i < 5; i++) { a = Math.max(2,a>>1); b = Math.max(2,b>>1); post.b.push(new THREE.WebGLRenderTarget(a,b,{ type: HF, depthBuffer: false })); } if (w.rt) w.resize(pw,ph,q[1]); cam.aspect = W/H; cam.fov = W/H < .8 ? 84 : W/H < 1.3 ? 70 : 60; cam.updateProjectionMatrix(); if (st.mode === 'pause' || st.mode === 'rules') st.redraw = true; }
function render(t) {
  if (st.refl !== false) w.renderRefl(cam); R.setRenderTarget(post.rt); R.clear(); R.render(w.scene,cam);
  let src = post.rt; post.b.forEach((b,i) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(.75/src.width,.75/src.height); down.uniforms.th.value = i ? 0 : 1; pass(down,b); src = b; });
  for (let i = post.b.length-1; i > 0; i--) { upM.uniforms.t.value = post.b[i].texture; upM.uniforms.px.value.set(1/post.b[i].width,1/post.b[i].height); pass(upM,post.b[i-1],false); }
  comp.uniforms.t.value = post.rt.texture; comp.uniforms.b.value = post.b[0].texture; comp.uniforms.tm.value = t; pass(comp,null);
}
// ---- 状態
const P = { x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, bob: 0, stepAcc: 0 };
const st = { mode: 'load', stage: 0, mins: 0, armed: false, cur: null, mop: true, queue: [], loops: 0, streakN: 0, miss: 0, t0: 0, final: null, busy: false, fade: null, session: new Set() };
let undo = [], muted = new Set(), blockOff = new Set(), extra = [];
const c = { w, h: w.h, P, st, a: A, v: {}, eye: new THREE.Vector3(), undo: f => undo.push(f), set(o,k,v) { const p = o[k]; o[k] = v; undo.push(() => { o[k] = p; }); }, add(o, par) { (par || w.scene).add(o); undo.push(() => o.removeFromParent()); return o; }, color(m,k) { const p = m.color.clone(); m.color.multiplyScalar(k); undo.push(() => m.color.copy(p)); }, mute(k) { muted.add(k); }, noBlock(i) { blockOff.add(i); }, block(...b) { extra.push(b); }, clock: () => w.setClock(st.mins % 720), tube: null,
  tint(r,g,b) { U.tint.value.setRGB(r,g,b); (c.tube ??= w.tubeMat.color.clone()); w.tubeMat.color.copy(c.tube).multiply(U.tint.value); }, caught() { if (st.busy) return; A.hit(); fail(true); } };
function clearA() { while (undo.length) undo.pop()(); muted = new Set(); blockOff = new Set(); extra = []; c.v = {}; st.cur = null; st.mop = true; }
function pick() { if (st.loops === 0) return null; if (st.streakN >= 2 || Math.random() < .68) { st.streakN = 0; if (!st.queue.length) { const sh = a => a.map(v => [Math.random(),v]).sort((a,b) => a[0]-b[0]).map(v => v[1]); const all = ANOM.map((_,i) => i).filter(i => i !== st.last); st.queue = [...sh(all.filter(i => !save.found.includes(i))), ...sh(all.filter(i => save.found.includes(i)))]; } return st.last = st.queue.shift(); } st.streakN++; return null; }
function setup(force) { clearA(); const end = st.stage >= N; st.mins = st.stage*STEP; w.setClock(st.mins); w.setProgress(st.stage,N,STEP); w.passenger.head.rotation.set(w.h.seatedHead,0,0); w.cleaner.head.rotation.set(.12,0,0);
  if (end) { w.setLED(['始発','まもなく','#ff9c2a','#ff9c2a'],'まもなく　1番線に　始発電車がまいります　黄色い点字ブロックの内側で　お待ちください'); st.final = { s: 0, x: 62 }; w.cleaner.visible = false; w.passenger.visible = true; }
  else { st.final = null; w.cleaner.visible = true; w.tr.visible = false; w.setLED(['始発','4:40'],'本日の運転は終了しました　通り抜けのお客さまは足元にご注意ください'); const i = force !== undefined ? force : pick(); if (i !== null && i >= 0) { st.cur = i; ANOM[i].on(c); } }
  st.loops++; }
function nextGuide() { if (st.final) guide('始発の時刻です。電車が着いて扉が開いたら、乗ってください。',12); else if (st.loops === 2) guide('ここからは異変が起こります。違うところがあれば来た道を戻り、なければ奥へ進みます。',10); }
function toast(ok, sub) { const e = $('ticker'); e.className = ok ? 'ok' : 'ng'; $('tk1').textContent = ok ? '定時運行' : 'やりなおし'; $('tk2').textContent = X.hm(st.stage*STEP); $('tk3').textContent = sub; void e.offsetWidth; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'),4200); }
function record(i) { if (!st.session.has(i)) st.session.add(i); if (!save.found.includes(i)) { save.found.push(i); persist(); return true; } return false; }
function judge(back) { const had = st.cur !== null, right = had === back; const i = st.cur; if (right) { const nw = had && record(i); st.stage++; setup(); A.good(); toast(true, had ? `${nw ? '新しい記録：' : ''}${ANOM[i].n}` : st.stage >= N ? '1番線に始発電車がまいります' : '異常はありませんでした'); } else { st.miss++; st.stage = 0; setup(); A.bad(); toast(false, had ? '異変を見逃しました' : '異変はありませんでした'); } nextGuide(); }
// 暗転・明転：{ to: 目標, sp: 毎秒の速さ, done: 終わったら }
function fade(to, sp, done) { st.fade = { to, sp, done }; }
function tickFade(dt) { const f = st.fade, u = comp.uniforms.fade; if (!f) return; u.value += Math.sign(f.to-u.value)*Math.min(Math.abs(f.to-u.value),f.sp*dt); if (Math.abs(u.value-f.to) < 1e-4) { u.value = f.to; st.fade = null; f.done?.(); } }
function fail() { st.busy = true; const i = st.cur; fade(1,3.2,() => { if (i !== null) record(i); st.miss++; st.stage = 0; spawn(); setup(); toast(false,`${ANOM[i]?.by ?? 'だれか'}に追いつかれました`); fade(0,1.5,() => { st.busy = false; }); }); }
function spawn() { P.x = -26.9; P.z = .9; P.yaw = -Math.PI/2; P.pitch = 0; P.vx = P.vz = 0; st.armed = false; }
// ---- 移動できる範囲
const rA = [[-29.45,-20.6,-.12,1.92],[-29.45,-27.35,-.12,12.72],[-36.5,-27.35,10.68,12.72]], rects = [[-20.7,20.7,-2.55,2.72],...rA,...rA.map(r => [r[0]+S.T[0],r[1]+S.T[0],r[2]+S.T[1],r[3]+S.T[1]])];
function ok(x, z) { let i = rects.some(r => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]); if (!i && st.final?.s === 3 && z < -2.4 && z > -5.6 && Math.abs(x) < 21.3) i = z < -3.4 || w.doorXs.some(d => Math.abs(d-x) < .46); if (!i) return false; const r = .24; for (const b of [...w.blocks,...extra]) { if (b[4] !== undefined && blockOff.has(b[4])) continue; if (x > b[0]-r && x < b[1]+r && z > b[2]-r && z < b[3]+r) return false; } if (!blockOff.has('cl') && w.cleaner.visible && Math.hypot(x-w.cleaner.position.x,z-w.cleaner.position.z) < .55) return false; return true; }
function move(dx, dz) { const n = Math.ceil(Math.hypot(dx,dz)/.08) || 1; for (let i = 0; i < n; i++) { if (ok(P.x+dx/n,P.z)) P.x += dx/n; if (ok(P.x,P.z+dz/n)) P.z += dz/n; } }
// ---- 入力
const keys = {}, joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 }; let runLock = false;
const turn = (dx, dy, k) => { P.yaw -= dx*k*save.sens; P.pitch = Math.max(-1.35,Math.min(1.35,P.pitch-dy*k*save.sens)); };
addEventListener('keydown', e => { if (e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (st.mode === 'rules') { if (st.from === 'pause') show('pause'); else title(); return; } if (st.mode === 'play') pause(); else if (st.mode === 'pause' && !document.querySelector('dialog[open]')) resume(); return; } if (st.mode !== 'play') return; keys[e.code] = 1; if (st.mode === 'play' && /^(Arrow|Space)/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
cv.addEventListener('pointerdown', e => { if (st.mode !== 'play') return; A.start(); if (e.pointerType === 'mouse') { if (document.pointerLockElement !== cv) { try { cv.requestPointerLock()?.catch?.(() => {}); } catch {} } look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; return; }
  try { cv.setPointerCapture(e.pointerId); } catch {} if (e.clientX < innerWidth*.45 && joy.id === null) { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; const j = $('joy'); j.style.left = e.clientX+'px'; j.style.top = e.clientY+'px'; j.classList.add('on'); knob(0,0); } else if (look.id === null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; } });
const knob = (x,y) => { $('knob').style.transform = `translate(${x*44}px,${y*44}px)`; };
addEventListener('pointermove', e => { if (st.mode !== 'play') return; if (document.pointerLockElement === cv) { turn(e.movementX,e.movementY,.0021); return; } if (e.pointerId === joy.id) { let x = (e.clientX-joy.ox)/52, y = (e.clientY-joy.oy)/52; const l = Math.hypot(x,y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; knob(x,y); } else if (e.pointerId === look.id) { turn(e.clientX-look.x,e.clientY-look.y,e.pointerType === 'mouse' ? .003 : .0056); look.x = e.clientX; look.y = e.clientY; } });
const upP = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; $('joy').classList.remove('on'); } if (e.pointerId === look.id) look.id = null; }; addEventListener('pointerup', upP); addEventListener('pointercancel', upP);
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && st.mode === 'play' && !TOUCH && st.locked) pause(); st.locked = !!document.pointerLockElement; });
$('run').onclick = () => { runLock = !runLock; $('run').setAttribute('aria-pressed',runLock); };
// ---- 毎フレーム
let stepT = 0, ledT = 0;
function update(dt, t) {
  const playing = st.mode === 'play' && !st.busy; let fx = 0, fz = 0; if (playing) { fz = (keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y; fx = (keys.KeyD?1:0)-(keys.KeyA?1:0)+joy.x; if (keys.ArrowLeft) P.yaw += dt*1.9; if (keys.ArrowRight) P.yaw -= dt*1.9; }
  const l = Math.hypot(fx,fz); if (l > 1) { fx /= l; fz /= l; } const run = keys.ShiftLeft || keys.ShiftRight || runLock, sp = run ? 4.4 : 2.35, sy = Math.sin(P.yaw), cy = Math.cos(P.yaw); const tx = (-sy*fz+cy*fx)*sp, tz = (-cy*fz-sy*fx)*sp, k = 1-Math.exp(-dt*11); P.vx += (tx-P.vx)*k; P.vz += (tz-P.vz)*k; const ox = P.x, oz = P.z; if (playing) move(P.vx*dt,P.vz*dt); const mv = Math.hypot(P.x-ox,P.z-oz);
  P.bob += mv*2.05; stepT += mv; if (stepT > (run ? 1.15 : .78)) { stepT = 0; A.step(run,U.wet.value > 0); }
  if (P.x > -19.5 && P.x < 19.5) st.armed = true;
  // 連絡通路の中央を越えたら、見えない継ぎ目でつなぐ
  if (P.x < -26 && P.z > S.C[1]) { P.x = 2*S.C[0]-P.x; P.z = 2*S.C[1]-P.z; P.yaw += Math.PI; P.vx *= -1; P.vz *= -1; if (st.armed) { st.armed = false; if (!st.final) judge(true); } }
  else if (P.x > 26 && P.z < S.C[1]+S.T[1]) { P.x -= S.T[0]; P.z -= S.T[1]; if (st.armed) { st.armed = false; if (!st.final) judge(false); } }
  const amp = CALM ? 0 : 1, y = 1.58+Math.sin(P.bob*Math.PI)*.022*amp+Math.sin(t*1.3)*.004*amp; if (st.mode !== 'title' && st.mode !== 'rules') { cam.position.set(P.x+Math.cos(P.yaw)*Math.sin(P.bob*Math.PI/2)*.014*amp,y,P.z-Math.sin(P.yaw)*Math.sin(P.bob*Math.PI/2)*.014*amp); cam.rotation.set(P.pitch,P.yaw,Math.sin(P.bob*Math.PI/2)*.0022*amp); }
  c.eye.copy(cam.position);  w.connA.children[1].visible = cam.position.x < -26; w.connB.children[0].visible = cam.position.x > 26; const pv = !(cam.position.x < -26.9 && cam.position.z > 3.6) && !(cam.position.x > 26.9 && cam.position.z < -1.9); w.plat.visible = pv; w.half.visible = pv;
  // 清掃員のモップがけと、乗客の寝息
  { const k = w.cleaner, f = Math.sin(t*1.9); if (st.mop) { k.up.rotation.y = f*.24; k.up.rotation.x = .05+Math.cos(t*3.8)*.012; if ((c.mt = (c.mt||0)+dt) > 1.65) { c.mt = 0; const d = Math.hypot(P.x-k.position.x,P.z-k.position.z); if (k.visible && d < 14 && Math.abs(P.x) < 24) A.mop(1/(1+d*.3),0); } } w.passenger.up.rotation.x = Math.sin(t*1.1)*.012; }
  if (st.cur !== null && st.mode !== 'title' && st.mode !== 'rules') ANOM[st.cur].upd?.(c,dt,t);
  if (st.final) finale(dt,t); if ((ledT += dt) > .07) { ledT = 0; if (w.plat.visible) w.drawLED(t); }
  if (A.c) { const v = Math.max(0,1-Math.hypot(P.x+10,P.z-2.5)/6); A.level('vend',muted.has('vend') ? 0 : v*.022); A.level('hum',muted.has('hum') ? 0 : .006); A.level('hum2',muted.has('hum') ? 0 : .004); A.level('dark',st.cur !== null && ANOM[st.cur].danger && c.v.go ? .5 : 0); }
}
function finale(dt, t) { const f = st.final, tr = w.tr; f.t = (f.t||0)+dt;
  if (f.s === 0 && P.x > -20) { f.s = 1; f.t = 0; A.chime(); w.trainLit(1); w.setDoors(0); }
  if (f.s === 1) { if (f.t > 2.6) { tr.visible = true; f.x += (0-f.x)*(1-Math.exp(-dt*.75)) - Math.min(f.x,dt*1.2); if (f.x < .02) f.x = 0; tr.position.x = f.x; w.light.position.set(Math.min(26,f.x-22),1.0,-4.4); w.light.intensity = f.x > 6 ? 26*Math.min(1,(62-f.x)/10+.3) : Math.max(0,w.light.intensity-dt*30); A.level('train',Math.min(.9,f.x*.05+.03)); if (f.x === 0) { f.s = 2; f.t = 0; A.level('train',.05); } } }
  if (f.s === 2 && f.t > .8) { if (!f.d) { f.d = 1; A.doors(); } const o = Math.min(1,(f.t-.8)/1.3); w.setDoors(o*o*(3-2*o)); w.light.intensity = 0; if (o === 1) { f.s = 3; w.setLED(['始発','終着','#ff9c2a','#7be05a'],'1番線　始発電車　発車します　ご乗車ください'); } }
  if (f.s === 3 && P.z < -3.75 && !f.e) { f.e = 1; ending(); } }
function ending() { st.mode = 'end'; resetInput(); A.doors(); st.close = 1; comp.uniforms.fadeC.value.setRGB(.93,.9,.82); const s = Math.round((performance.now()-st.t0)/1000); document.exitPointerLock?.();
  st.after = () => { if (save.best === null || s < save.best) save.best = s; persist(); A.level('train',0); A.chime(); const ms = v => `${Math.floor(v/60)}分${String(v%60).padStart(2,'0')}秒`; $('eTime').textContent = ms(s); $('eMiss').textContent = `${st.miss}回`; $('eFound').textContent = `${save.found.length} / ${ANOM.length}`; $('eBest').textContent = ms(save.best); show('end'); }; }
// ---- 画面
function show(m) { st.mode = m; document.body.dataset.mode = m; }
function resetInput() { for (const k in keys) keys[k] = 0; joy.x = joy.y = 0; joy.id = look.id = null; $('joy').classList.remove('on'); P.vx = P.vz = 0; }
function guide(t, sec = 9) { const e = $('guide'); $('guideT').textContent = t; e.classList.add('on'); clearTimeout(guide.t); if (sec) guide.t = setTimeout(() => e.classList.remove('on'),sec*1000); }
const lock = () => { if (!TOUCH) try { cv.requestPointerLock()?.catch?.(() => {}); } catch {} };
function rules(from) { st.from = from; resetInput(); $('go2').textContent = from === 'title' ? '歩きはじめる' : 'もどる'; show('rules'); $('rules').scrollTop = 0; $('go2').focus({ preventScroll: true }); }
function begin() { A.start(); A.setVol(save.vol); Object.assign(st,{ stage: 0, loops: 0, streakN: 0, miss: 0, queue: [], t0: performance.now(), busy: false, fade: null, close: 0, after: null, redraw: false }); st.session.clear(); comp.uniforms.fade.value = 1; comp.uniforms.fadeC.value.setRGB(0,0,0); w.tr.visible = false; w.tr.position.x = 0; w.light.intensity = 0; A.level('train',0); $('ticker').classList.remove('on'); resetInput(); runLock = false; $('run').setAttribute('aria-pressed',false); spawn(); setup(); show('play'); fade(0,1.2); lock(); guide('まずは一周、いつもの様子を覚えてください。この周に異変はありません。奥の連絡通路へ進みましょう。',12); $('help').classList.add('on'); clearTimeout(begin.t); begin.t = setTimeout(() => $('help').classList.remove('on'),9000); }
function pause() { if (st.mode !== 'play') return; st.locked = false; document.exitPointerLock?.(); $('pNow').textContent = X.hm(st.stage*STEP); $('pLeft').textContent = `始発まで あと ${N-st.stage} 区間`; resetInput(); show('pause'); A.c?.suspend(); st.pt = performance.now(); }
function resume() { st.t0 += performance.now()-st.pt; A.c?.resume(); show('play'); lock(); }
function title() { A.c?.resume(); st.fade = null; st.busy = false; st.close = 0; st.after = null; comp.uniforms.fadeC.value.setRGB(0,0,0); $('ticker').classList.remove('on'); $('guide').classList.remove('on'); $('help').classList.remove('on'); resetInput(); spawn(); clearA(); st.stage = 0; st.final = null; st.loops = 0; w.tr.visible = false; w.light.intensity = 0; A.level('train',0); setup(-1); comp.uniforms.fade.value = 0; $('tFound').textContent = `${save.found.length} / ${ANOM.length}`; show('title'); }
function openRec() { const f = $('recList'); f.textContent = ''; ANOM.forEach((a,i) => { const has = save.found.includes(i), li = document.createElement('li'); li.className = has ? 'has' : ''; const n = document.createElement('b'), s = document.createElement('strong'), p = document.createElement('p'); n.textContent = String(i+1).padStart(2,'0'); s.textContent = has ? a.n : '未確認'; p.textContent = has ? a.d : '―'; li.append(n,s,p); f.append(li); }); $('recN').textContent = `${save.found.length} / ${ANOM.length} 件`; $('rec').showModal(); }
$('start').onclick = () => rules('title'); $('go2').onclick = () => { if (st.from === 'title') begin(); else show('pause'); }; $('pRules').onclick = () => rules('pause'); $('reload').onclick = () => location.reload(); $('again').onclick = begin; $('toTitle').onclick = title; $('quit').onclick = title; $('resume').onclick = resume; $('pauseB').onclick = pause; document.querySelectorAll('[data-rec]').forEach(b => b.onclick = openRec); document.querySelectorAll('[data-set]').forEach(b => b.onclick = () => $('set').showModal()); document.querySelectorAll('dialog').forEach(d => { d.querySelector('.close').onclick = () => d.close(); d.addEventListener('click', e => { if (e.target === d) d.close(); }); });
const sens = $('sens'), vol = $('vol'), qual = $('qual'); sens.value = save.sens; vol.value = save.vol; qual.value = save.q; sens.oninput = () => { save.sens = +sens.value; persist(); }; vol.oninput = () => { save.vol = +vol.value; A.setVol(save.vol); persist(); }; qual.onchange = () => { save.q = qual.value; persist(); qk = save.q === 'auto' ? (TOUCH ? 'mid' : 'high') : save.q; scale = 1; resize(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); A.c?.suspend(); } else if (st.mode !== 'pause' && !(st.mode === 'rules' && st.from === 'pause')) A.c?.resume(); }); addEventListener('contextmenu', e => { if (e.target === cv) e.preventDefault(); });
// ---- 起動
addEventListener('gesturestart', e => e.preventDefault());
await w.build(p => { $('bar').style.transform = `scaleX(${p})`; $('pct').textContent = Math.round(p*100)+'%'; });
resize(); addEventListener('resize', resize); w.cleaner.head.rotation.x = .12; title();
let last = performance.now(), slow = 0, fast = 0, T0 = 0; const G = globalThis.__game = { st, P, w, c, setup, ANOM, cam, render, update, begin, tickFade, rules, title, resume, pause, manual: false, U, comp, post, judge, R };
function frame(n) { requestAnimationFrame(frame); if (G.manual) { last = n; return; } const raw = (n-last)/1000; last = n; const dt = Math.min(.05,raw); if (st.lost) return; if (st.mode === 'pause' || (st.mode === 'rules' && st.from === 'pause')) { if (st.redraw) { st.redraw = false; render(T0); } return; } if (st.mode === 'end' && document.body.dataset.mode === 'end') return; T0 += dt; if (st.mode === 'rules') { if (st.redraw) { st.redraw = false; } }
  if (st.mode === 'end' && st.after) { st.close = Math.max(0,st.close-dt); w.setDoors(st.close); if (!st.close && !st.fade && comp.uniforms.fade.value < 1) fade(1,.6,() => { const f = st.after; st.after = null; f(); }); }
  tickFade(dt); if (st.mode === 'end' && !st.after) return; if (st.mode === 'title' || st.mode === 'rules') { const a = CALM ? 0 : T0*.09; cam.position.set(-13.5+Math.sin(a)*2.6,1.62,.9+Math.sin(a*1.4)*.3); cam.rotation.set(-.02,-Math.PI/2-.1+Math.sin(a*.8)*.13,0); } update(dt,T0); render(T0);
  // 重い端末では解像度を自動で下げる
  if (save.q === 'auto' && raw < .5) { if (raw > .042) slow++; else slow = Math.max(0,slow-1); if (slow > 45 && scale > .5) { slow = 0; scale *= .84; resize(); } } }
requestAnimationFrame(frame);
