// 宵ノ森駅の3D空間：殻・設備・人物・電車・映り込み・後処理
import * as THREE from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import * as S from './shell.js?v=3';
import * as X from './textures.js?v=3';
import { PEOPLE } from './people.js?v=3';
import { details } from './details.js?v=3';
const { H, HC, L, C, T } = S;
export const U = { tint: { value: new THREE.Color(1,1,1) }, noise: { value: null }, refl: { value: null }, reflRes: { value: new THREE.Vector2(1,1) }, time: { value: 0 }, wet: { value: 0 } };
export const LAYER_REFL = 3, LAYER_CAM = 2;
const mats = {}; export { mats as M };

// ---- 標準マテリアルに「駅の光」を足す
function patch(m, kind) {
  m.onBeforeCompile = s => {
    s.uniforms.uTint = U.tint; s.uniforms.uNoise = U.noise; s.uniforms.uRefl = U.refl; s.uniforms.uRR = U.reflRes; s.uniforms.uWet = U.wet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vLP; varying float vSg;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wpp = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wpp = instanceMatrix*wpp;
      #endif
      vWP = (modelMatrix*wpp).xyz; vLP = position; vSg = modelMatrix[0][0] < 0. ? -1. : 1.;`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vLP; varying float vSg; uniform vec3 uTint; uniform sampler2D uNoise,uRefl; uniform vec2 uRR; uniform float uWet;');
    // 箱形に補正した環境反射
    f = f.replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
      if (abs(vWP.x) < 21. && vWP.z > -7.1 && vWP.z < 3.1) { vec3 iv = 1./(reflectVec+vec3(1e-5)); vec3 a=(vec3(21.,3.1,3.)-vWP)*iv, b=(vec3(-21.,0.,-7.)-vWP)*iv; vec3 mx=max(a,b); float dd=max(min(mx.x,min(mx.y,mx.z)),0.); reflectVec = normalize(vWP+reflectVec*dd-vec3(0.,1.5,0.)); } else if (abs(vWP.x) > 21.05) reflectVec.xz *= vSg; // 通路は回転しても見え方を揃える`));
    if (kind !== 'prop') {
      f = f.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', ''));
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 gq = vec2(vLP.x+vLP.z, vLP.y);
        vec3 g1 = texture2D(uNoise, vLP.xz*.043+vLP.y*.11).rgb, g2 = texture2D(uNoise, gq*vec2(.31,.045)).rgb;
        float grime = ${kind === 'floor' ? '.80+.42*g1.r-.16*smoothstep(.5,.75,g1.g)' : '.84+.32*g1.r-.22*smoothstep(.52,.78,g2.g)'}; diffuseColor.rgb *= grime;`);
      f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (g1.g-.5)*.35, .06, 1.);`);
    }
    f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      reflectedLight.indirectDiffuse *= uTint; reflectedLight.indirectSpecular *= uTint;
      ${kind !== 'prop' ? 'float lmL = dot(lightMapTexel.rgb, vec3(.33)); reflectedLight.indirectSpecular *= clamp(lmL*4.5,0.,1.);' : ''}
      ${kind === 'floor' ? 'reflectedLight.indirectSpecular *= 0.;' : ''}`);
    if (kind === 'floor') f = f.replace('#include <opaque_fragment>', `
      { vec2 uv = gl_FragCoord.xy/uRR; uv.x = 1.-uv.x; // 仮想カメラは左右が反転する
         vec3 vd = normalize(vViewPosition); float fr = pow(1.-clamp(dot(vd, normal),0.,1.),4.); fr = mix(.09+uWet*.42,.85,fr); outgoingLight *= 1.-uWet*.62;
        float rg = roughnessFactor*(1.-uWet*.8); vec2 off = (normal.xy-normalize(vNormal).xy)*.09; float an = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283; vec3 acc = vec3(0.); 
        for (int i=0;i<12;i++){ float r = sqrt((float(i)+.5)/12.)*(.003+.11*rg*rg); float a = float(i)*2.39996+an; acc += min(texture2D(uRefl, uv+off+vec2(cos(a),sin(a)*1.9)*r).rgb, vec3(6.)); }
        outgoingLight += acc/12.*fr*(1.-.6*smoothstep(.3,.75,rg))*(1.+uWet*.7); }
      #include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'st-' + kind; return m;
}
export const prop = (color, r = .5, me = 0, o = {}) => patch(new THREE.MeshStandardMaterial({ color, roughness: r, metalness: me, ...o }), 'prop');
export const lit = (map, k = 1, o = {}) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k,k,k), ...o });

export class World {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x000000);
    this.plat = new THREE.Group(); this.connA = new THREE.Group(); this.connB = new THREE.Group(); this.scene.add(this.plat, this.connA, this.connB);
    this.h = {}; this.blocks = []; U.noise.value = X.noiseTex();
  }
  async build(progress) {
    const step = async (p) => { progress(p); await new Promise(r => setTimeout(r)); };
    await step(.1);
    const lm = await new THREE.TextureLoader().loadAsync('./lightmap.webp'); lm.colorSpace = THREE.SRGBColorSpace; lm.channel = 1; lm.generateMipmaps = false; lm.minFilter = THREE.LinearFilter;
    this.lm = lm; await step(.2);
    const maps = X.shellMaps(); await step(.45);
    for (const k of ['teal','ivory','col','far','beam','floor','cfloor','ceil','conc','pit']) {
      const m = new THREE.MeshStandardMaterial({ ...maps[k], lightMap: lm, lightMapIntensity: Math.PI*4.6, metalness: 0 }); mats[k] = patch(m, k === 'floor' || k === 'cfloor' ? 'floor' : 'shell'); m.normalScale.setScalar(k === 'floor' || k === 'cfloor' ? .35 : .8); }
    mats.black = new THREE.MeshBasicMaterial({ color: 0 });
    this.shell(); await step(.55); this.fixtures(); this.furniture(); details(this); await step(.68); this.signs(); await step(.8); this.people(); this.train(); await step(.92);
    this.light = new THREE.PointLight(0xfff2d8, 0, 18, 1.6); this.light.position.set(0,1.4,-4.5); this.scene.add(this.light);
    this.initRefl(); this.bakeEnv(); progress(1);
  }
  geo(list) { const g = new THREE.BufferGeometry(), P = [], N = [], UV = [], U1 = [], I = [];
    for (const k of list) { const w = Math.hypot(...k.e1), h = Math.hypot(...k.e2), n = new THREE.Vector3().crossVectors(new THREE.Vector3(...k.e1), new THREE.Vector3(...k.e2)).normalize(), b = P.length/3;
      for (const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) { for (let a = 0; a < 3; a++) P.push(k.o[a]+k.e1[a]*u+k.e2[a]*v); N.push(n.x,n.y,n.z); UV.push(u*w,v*h); U1.push((k.px+u*k.pw)/S.ATLAS_W, (k.py+v*k.ph)/S.ATLAS_H); }
      I.push(b,b+1,b+2,b,b+2,b+3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV,2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(U1,2)); g.setIndex(I); return g; }
  shell() {
    const by = {}; for (const k of S.quads) ((by[k.group] ??= {})[k.mat] ??= []).push(k);
    this.half = new THREE.Group(); this.cols = [];
    for (const g in by) { const grp = g === 'conn' ? this.half : new THREE.Group(); for (const m in by[g]) { const ms = new THREE.Mesh(this.geo(by[g][m]), mats[m]); ms.userData.keep = true; grp.add(ms); } if (g !== 'conn') this.plat.add(grp); if (g.startsWith('col')) this.cols.push(grp); }
  }
  box(w,h,d,m,x,y,z,r = 0) { const g = r ? new RoundedBoxGeometry(w,h,d,2,r) : new THREE.BoxGeometry(w,h,d); const o = new THREE.Mesh(g, m); o.position.set(x,y,z); return o; }
  plane(w,h,m,x,y,z,ry = 0) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w,h), m); o.position.set(x,y,z); o.rotation.y = ry; return o; }
  // 同じ材質の静的メッシュを結合して描画回数を減らす
  merge(group) { group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), by = new Map(); const rm = [];
    group.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.keep) { let a = o, k = false; while (a && a !== group) { if (a.userData.keep) k = true; a = a.parent; } if (k) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const n in g.attributes) if (!['position','normal','uv'].includes(n)) g.deleteAttribute(n); g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); (by.get(o.material) ?? by.set(o.material, []).get(o.material)).push(g); rm.push(o); } });
    rm.forEach(o => o.removeFromParent()); for (const [m, l] of by) group.add(new THREE.Mesh(mergeGeometries(l), m)); return group; }
  fixtures() {
    this.tubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2,5.0,4.45) }); this.tubeMatC = this.tubeMat; const hs = mats.hs = prop(0xb9b9b0,.45,.1);
    const g = new THREE.Group(), add = (grp, t) => { const lx = t[3] > t[4]; const w = lx ? 1.3 : .24, d = lx ? .24 : 1.3; grp.add(this.box(w,.05,d,hs,t[0],t[1]+.005,t[2]));
      for (const s of [-.055,.055]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,1.18,10), this.tubeMat); c.rotation[lx?'z':'x'] = Math.PI/2; c.position.set(t[0]+(lx?0:s), t[1]-.045, t[2]+(lx?s:0)); grp.add(c); }
      for (const s of [-.61,.61]) grp.add(this.box(lx?.04:.17,.06,lx?.17:.04,hs,t[0]+(lx?s:0),t[1]-.03,t[2]+(lx?0:s))); };
    S.TUBES.forEach(t => add(g,t)); S.CTUBES.forEach(t => add(this.half,t)); this.plat.add(this.merge(g));
    // 点字ブロックとホーム端
    const tm = X.tactile(); mats.tac = prop(0xffffff,.6,0,{ ...tm, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); for (const k of ['map','normalMap','roughnessMap']) tm[k].repeat.set(1,1);
    const strip = (x0, z0, x1, z1, w = .3) => { const dx = x1-x0, dz = z1-z0, l = Math.hypot(dx,dz), g = new THREE.PlaneGeometry(l,w); g.attributes.uv.array.forEach((v,i,a) => a[i] = i%2 ? v : v*l/w); const m = new THREE.Mesh(g, mats.tac); m.rotation.set(-Math.PI/2,0,-Math.atan2(dz,dx)); m.position.set((x0+x1)/2,.004,(z0+z1)/2); return m; }; this.strip = strip;
    this.tac = strip(-L,-2.3,L,-2.3); this.plat.add(this.tac);
    const edge = prop(0xc9c6ba,.7); this.plat.add(this.box(2*L,.05,.14,edge,0,-.021,-2.94)); this.plat.add(this.box(2*L,.035,.05,prop(0x222222,.8),0,-.06,-3.01));
    // レール・まくらぎ・ケーブル
    const rail = new THREE.Group(), st = prop(0x8b8378,.28,.9), rust = prop(0x3d2f26,.8,.3); for (const z of [-3.97,-5.03]) { rail.add(this.box(53,.02,.065,st,0,-.99,z)); rail.add(this.box(53,.12,.03,rust,0,-1.05,z)); rail.add(this.box(53,.02,.13,rust,0,-1.12,z)); }
    const cab = prop(0x1c1e20,.6); for (let i = 0; i < 5; i++) { const p = []; for (let x = -26.4; x <= 26.5; x += .5) p.push(new THREE.Vector3(x,3.0+i*.085-.028*Math.abs(Math.sin((x+26)*Math.PI/2))-(i%2)*.006,-6.93+.012*(i%2))); rail.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),160,.016+.005*(i%3),6), cab)); } for (let x = -26; x < 27; x += 2) rail.add(this.box(.05,.42,.06,rust,x,3.13,-6.96)); this.plat.add(this.merge(rail));
    const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(.24,.08,2.2), prop(0x4a4741,.95), 76), mt = new THREE.Matrix4(); for (let i = 0; i < 76; i++) sl.setMatrixAt(i, mt.setPosition(-26.2+i*.7,-1.12,-4.5)); this.plat.add(sl);
  }
  onWall(x, y = 0) { const g = new THREE.Group(); g.position.set(x,y,3); g.rotation.y = Math.PI; this.plat.add(g); return g; }
  furniture() {
    const steel = mats.steel = prop(0xa9adad,.32,.85), dark = mats.dark = prop(0x1a1d1e,.5), white = mats.white = prop(0xd8d8d0,.45), h = this.h;
    // ポスター枠
    h.posters = []; [-15.9,-14.9,-13.9,-2.7,-1.6,-.5].forEach((x,i) => { const g = this.onWall(x,1.52); g.add(this.box(.79,1.09,.03,steel,0,0,.015,.008)); const p = this.plane(.73,1.03,prop(0xffffff,.55,0,{ map: X.poster(i) }),0,0,.032); g.add(p); h.posters.push(p); });
    // 消火栓
    { const g = this.onWall(-18), r = new THREE.Group(); r.add(this.box(.9,1.45,.27,prop(0xb8b7ac,.4),0,.725,.135,.02)); r.add(this.box(.82,.86,.012,white,0,.5,.274,.004)); r.add(this.box(.03,.14,.03,steel,.33,.55,.29,.008)); r.add(this.plane(.62,.17,prop(0xffffff,.5,0,{ map: X.label(620,170,'#b9b8ad',[['消 火 栓',310,88,104,'#b3261e']]) }),0,.74,.2815)); r.add(this.box(.82,.4,.012,white,0,1.2,.274,.004)); r.add(new THREE.Mesh(new THREE.TorusGeometry(.06,.012,8,24),prop(0xa3231c,.4))); r.children.at(-1).position.set(.22,1.2,.29); g.add(this.merge(r));
      h.lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2,.12,.06) }); const l = new THREE.Mesh(new THREE.SphereGeometry(.052,20,12,0,7,0,1.6), h.lampMat); l.rotation.x = Math.PI/2; l.position.set(-.18,1.2,.28); g.add(l); }
    this.vending(); this.door();
    // ベンチ
    { const g = this.onWall(4.2), b = new THREE.Group(), seat = mats.seat = prop(0x3d8f88,.42); for (let i = 0; i < 4; i++) { const x = -.9+i*.6; b.add(this.box(.52,.05,.44,seat,x,.435,.38,.022)); const k = this.box(.52,.42,.04,seat,x,.72,.13,.018); k.rotation.x = -.13; b.add(k); } b.add(this.box(2.4,.05,.05,steel,0,.385,.36)); for (const x of [-.95,.95]) { b.add(this.box(.05,.4,.05,steel,x,.2,.36)); b.add(this.box(.07,.03,.5,steel,x,.015,.34)); } h.bench = this.merge(b); g.add(b); this.benchG = g; }
    // 路線図
    { const g = this.onWall(8.6,1.55); g.add(this.box(2.0,1.2,.05,steel,0,0,.025,.01)); h.map = this.plane(1.9,1.1,prop(0xffffff,.5,0,{ map: X.mapBoard(), emissive: 0xffffff, emissiveIntensity: .12 }),0,0,.052); g.add(h.map); }
    this.lockers();
    // 非常電話
    { const g = this.onWall(17.35), r = new THREE.Group(); r.add(this.box(.5,.72,.1,white,0,1.3,.05,.02)); r.add(this.plane(.42,.2,prop(0xffffff,.5,0,{ map: X.label(420,200,'#b3261e',[['駅務室直通',210,64,58,'#fff'],['受話器を上げてください',210,142,32,'#fff','center',500]]) }),0,1.52,.102)); r.add(this.box(.2,.34,.06,dark,-.09,1.18,.12,.02)); r.add(this.box(.12,.12,.02,steel,.13,1.2,.105,.01)); g.add(this.merge(r));
      const hs = new THREE.Group(); hs.add(this.box(.05,.2,.035,dark,0,0,0,.015),this.box(.062,.06,.06,dark,0,.1,-.012,.02),this.box(.062,.06,.06,dark,0,-.1,-.012,.02)); this.merge(hs); hs.position.set(-.09,1.19,.19); h.handset = hs; g.add(hs);
      const pts = [[-.09,1.02,.13],[-.12,.86,.17],[-.02,.78,.16],[.02,1.05,.12]].map(p => new THREE.Vector3(...p)); h.cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.007,6), dark); g.add(h.cord); this.phoneG = g; }
    // ごみ箱
    { const g = this.onWall(-8.88), r = new THREE.Group(); r.add(this.box(.62,.92,.42,prop(0x4d6f86,.5),0,.46,.23,.03)); for (const x of [-.15,.15]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,.02,24), dark); c.rotation.x = Math.PI/2; c.position.set(x,.72,.44); r.add(c); } r.add(this.plane(.5,.12,prop(0xffffff,.5,0,{ map: X.label(500,120,'#f1f0e8',[['びん・かん   PET',250,62,54,X.INK]]) }),0,.52,.4415)); g.add(this.merge(r)); }
    // 防犯カメラ・スピーカー
    h.cams = []; for (const [x,z,ry] of [[-16,2.6,-1.05],[-6.6,2.6,-1.05],[2.2,2.6,-1.05],[18.7,2.6,1.05]]) { const g = new THREE.Group(); g.position.set(x,2.78,z); this.plat.add(g); g.add(this.box(.035,.34,.035,white,0,.16,0,.008)); const c = new THREE.Group(); c.rotation.order = 'YXZ'; c.rotation.set(-.38,ry,0); // レンズは -z 側。ホームの奥・線路側を見下ろす
      c.add(this.box(.11,.11,.28,white,0,0,-.06,.02),this.box(.085,.085,.02,dark,0,0,-.205,.01)); const le = new THREE.Mesh(new THREE.SphereGeometry(.008,8,6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4,.1,.05) })); le.position.set(.035,.03,-.217); c.add(le); c.userData.keep = true; g.add(c); c.userData.base = c.rotation.clone(); h.cams.push(c); }
    { const g = new THREE.Group(); for (const x of [-9,9]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.02,28), white); c.position.set(x,H-.01,.4); g.add(c); } this.plat.add(this.merge(g)); }
    // 清掃中の立て札
    { const g = new THREE.Group(); h.wetMat = prop(0xffffff,.5,0,{ map: X.wetSign() }); for (const s of [1,-1]) { const b = this.box(.012,.62,.3,[h.wetMat,h.wetMat,prop(0xe9b414,.5),prop(0xe9b414,.5),prop(0xe9b414,.5),prop(0xe9b414,.5)],s*.1,.3,0); b.rotation.z = s*.3; g.add(b); } g.position.set(5.5,0,-.95); h.wet = g; this.plat.add(g); this.blocks.push([5.3,5.7,-1.1,-.8],[2.9,5.5,2.0,3,'bench'],[-18.5,-17.5,2.7,3],[17.05,17.65,2.72,3]); }
  }
  vending() {
    const g = this.onWall(-10), h = this.h, r = new THREE.Group(), body = prop(0xb23a2a,.32), st = mats.steel, dk = mats.dark; h.vend = g; h.vBody = body; this.blocks.push([-10.75,-9.3,2.15,3,'vend'],[-9.3,-8.45,2.45,3]);
    r.add(this.box(1.24,.98,.72,body,0,.55,.37,.025)); r.add(this.box(1.24,.08,.72,body,0,1.82,.37,.02)); for (const x of [-.59,.59]) r.add(this.box(.06,.86,.72,body,x,1.4,.37)); r.add(this.box(1.2,.9,.1,dk,0,1.4,.1)); r.add(this.box(1.18,.05,.62,dk,0,.03,.36));
    r.add(this.box(.62,.17,.02,dk,-.18,.3,.732,.01)); r.add(this.box(.3,.42,.015,st,.4,.72,.733,.008)); r.add(this.box(.12,.02,.012,dk,.4,.83,.742)); r.add(this.box(.05,.05,.03,st,.47,.66,.745,.01)); r.add(this.box(.14,.05,.01,dk,.36,.74,.743));
    r.add(this.plane(.66,.2,prop(0xffffff,.4,0,{ map: X.label(660,200,'#b23a2a',[['ふくろう飲料',330,104,92,'#f7f3e4']]) }),-.2,.62,.7315)); g.add(this.merge(r));
    { const li = prop(0xe4e4de,.4); g.add(this.box(.012,.84,.5,li,-.557,1.4,.44),this.box(.012,.84,.5,li,.557,1.4,.44),this.box(1.12,.012,.5,li,0,.985,.44),this.box(1.12,.012,.5,li,0,1.775,.44)); }
    h.vBack = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5,1.58,1.6) }); g.add(this.plane(1.12,.84,h.vBack,0,1.4,.16)); h.shelfMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(.42,.43,.43) });
    // 缶とボトル
    const can = new THREE.LatheGeometry([[0,0],[.028,0],[.031,.008],[.031,.105],[.026,.118],[0,.118]].map(p => new THREE.Vector2(...p)),18), bot = new THREE.LatheGeometry([[0,0],[.03,0],[.032,.01],[.032,.12],[.026,.145],[.013,.165],[.013,.18],[0,.18]].map(p => new THREE.Vector2(...p)),18);
    const lab = X.tex(256,128,(c) => { c.fillStyle = '#fff'; c.fillRect(0,0,256,128); c.fillStyle = '#ffffff'; c.fillRect(0,20,256,60); c.fillStyle = '#00000055'; c.fillRect(0,84,256,6); for (const x of [32,160]) X.text(c,'茶',x+32,50,46,'#1a1a1a','center',800); });
    const mk = (geo,n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: lab, roughness: .3, metalness: .1, emissive: 0xffffff, emissiveMap: lab, emissiveIntensity: .0 }), n); patch(m.material,'prop'); g.add(m); return m; };
    h.cans = mk(can,20); h.bots = mk(bot,10); const pal = [0x2f7d46,0x7a3b1e,0xd8a32a,0x2b5fa8,0xc23b3b,0xe8e4d8,0x5a3a7a,0x1f1f22,0xe2861c,0x4fa3a0], mt = new THREE.Matrix4(); h.canCol = [];
    for (let i = 0; i < 30; i++) { const row = i/10|0, c = i%10, x = -.5+c*.111, y = [1.56,1.29,1.03][row], m = row === 0 ? h.bots : h.cans, k = row === 0 ? c : (row-1)*10+c; mt.makeRotationY(-.6+(i*7%5)*.1).setPosition(x,y,.3); m.setMatrixAt(k,mt); const cc = new THREE.Color(pal[(i*3+row)%10]); m.setColorAt(k,cc); h.canCol.push([m,k,cc]); }
    for (let row = 0; row < 3; row++) g.add(this.box(1.12,.02,.3,h.shelfMat,0,[1.55,1.28,1.02][row],.3));
    const price = p => X.tex(1120,60,(c,w) => { c.fillStyle = '#e8e6dc'; c.fillRect(0,0,w,60); for (let i = 0; i < 10; i++) { X.text(c,typeof p === 'string' ? p : '¥'+[130,150,120,160][(i*3)%4],56+i*111,18,25,'#1b1d1c','center',700); c.fillStyle = '#2f7fd0'; c.fillRect(24+i*111,34,66,20); } }); this.priceTex = price;
    h.price = [0,1,2].map(row => { const p = this.plane(1.12,.06,new THREE.MeshBasicMaterial({ map: price(), color: new THREE.Color(.85,.85,.85) }),0,[1.505,1.235,.985][row],.452); g.add(p); return p; });
    const gl = this.plane(1.14,.88,prop(0xffffff,.05,0,{ transparent: true, opacity: .13 }),0,1.4,.71); g.add(gl);
  }
  door() {
    const h = this.h, x = -5; const mk = (dx) => { const g = this.onWall(dx), fr = new THREE.Group(), pm = mats.doorM ??= prop(0x8d9a96,.42,.15); for (const s of [-.48,.48]) fr.add(this.box(.07,2.1,.14,mats.steel,s,1.05,-.02)); fr.add(this.box(1.03,.07,.14,mats.steel,0,2.085,-.02)); g.add(this.merge(fr));
      const piv = new THREE.Group(); piv.position.set(-.445,0,0); const d = new THREE.Group(); d.add(this.box(.885,2.04,.045,pm,.4425,1.03,0,.006)); d.add(this.box(.34,.56,.05,mats.steel,.4425,1.55,0,.01)); const gm = mats.glassD ??= prop(0x39504e,.25,0,{ emissive: 0x2b3a34, emissiveIntensity: .5 }); d.add(this.box(.3,.52,.056,gm,.4425,1.55,0)); d.add(this.box(.11,.022,.022,mats.steel,.77,1.0,.065,.008)); d.add(this.box(.022,.022,.05,mats.steel,.81,1.0,.04)); d.add(this.box(.045,.16,.012,mats.steel,.81,1.0,.026,.004)); mats.doorL ??= prop(0xffffff,.5,0,{ map: X.label(520,150,'#f1f0e8',[['駅務室',260,54,66,X.INK],['関係者以外 立入禁止',260,118,34,'#b3261e']]) }); d.add(this.plane(.5,.145,mats.doorL,.4425,1.17,.0245)); piv.add(this.merge(d)); g.add(piv); return { g, piv }; };
    this.mkDoor = mk; const d = mk(x); h.door = d; const dk = new THREE.MeshBasicMaterial({ color: 0x020303, side: THREE.BackSide }); const b = this.box(.9,2.05,1.3,dk,0,1.025,-.67); d.g.add(b);
  }
  lockers() {
    const g = this.onWall(12.3), h = this.h, W = 2.8, Ht = 1.95, D = .58, nx = 7, ny = 5, cw = W/nx, ch = (Ht-.1)/ny; this.blocks.push([10.8,13.8,2.3,3]);
    const pm = prop(0x5f7f86,.38,.25), blk = new THREE.MeshBasicMaterial({ color: 0x040505 }); const r = new THREE.Group(); r.add(this.box(W,.08,D,mats.dark,0,.04,D/2)); r.add(this.box(W+.02,.04,D,pm,0,Ht,D/2)); for (const s of [-1,1]) r.add(this.box(.02,Ht,D,pm,s*(W/2),Ht/2,D/2)); r.add(this.box(W,Ht-.1,.02,blk,0,Ht/2,.06)); for (let i = 1; i < nx; i++) r.add(this.box(.02,Ht-.08,D-.02,pm,-W/2+i*cw,Ht/2,D/2-.01)); for (let j = 1; j < ny; j++) r.add(this.box(W,.02,D-.02,pm,0,.08+j*ch,D/2-.01)); g.add(this.merge(r));
    const at = X.tex(1024,1024,(c) => { c.fillStyle = '#a9c0c4'; c.fillRect(0,0,1024,1024); for (let k = 0; k < 35; k++) { const x = (k%7)*146, y = (k/7|0)*200; c.fillStyle = '#f1f0e8'; c.fillRect(x+12,y+14,48,34); X.text(c,String(k+1).padStart(2,'0'),x+36,y+32,28,X.INK,'center',700); c.fillStyle = '#2b2f30'; c.beginPath(); c.arc(x+116,y+100,11,0,7); c.fill(); c.fillStyle = k%6==2 ? '#c43a2a' : '#3c8f57'; c.fillRect(x+108,y+126,16,8); c.fillStyle = '#d9d7cc'; c.fillRect(x+102,y+62,28,16); X.text(c,'¥300',x+116,y+70,11,X.INK,'center',700); } });
    const dm = prop(0xffffff,.36,.2,{ map: at }); const mk = ang => { const l = []; for (let k = 0; k < nx*ny; k++) { const i = k%7, j = k/7|0, a = ang(k), b = new RoundedBoxGeometry(cw-.022,ch-.022,.022,1,.005); const uv = b.attributes.uv, p = b.attributes.position; for (let q = 0; q < uv.count; q++) uv.setXY(q,(i*146+((p.getX(q)/(cw-.022))+.5)*142+2)/1024, 1-((j*200)+(.5-p.getY(q)/(ch-.022))*196+2)/1024); b.translate((cw-.022)/2,0,0); b.rotateY(-a); b.translate(-W/2+i*cw+.011,.08+(ny-1-j+.5)*ch,D); l.push(b); } return mergeGeometries(l); };
    this.lockGeo = mk; h.lockD = new THREE.Mesh(mk(() => 0), dm); g.add(h.lockD); this.lockG = g; this.lockCell = k => [-W/2+((k%7)+.5)*cw,.08+(ny-1-(k/7|0)+.5)*ch];
  }
  signs() {
    const h = this.h, SI = h.signMats = [], sm = t => { const m = lit(t,.95); SI.push(m); return m; };
    const hang = (x,z,w,ht,d,mF,mB,y) => { const g = new THREE.Group(); g.position.set(x,y,z); g.add(this.box(d,ht+.04,w+.04,mats.dark,0,0,0,.012)); const f = this.plane(w,ht,mF,-d/2-.003,0,0,-Math.PI/2), b = this.plane(w,ht,mB,d/2+.003,0,0,Math.PI/2); g.add(f,b); for (const s of [-.4,.4]) g.add(this.box(.02,H-y-ht/2,.02,mats.steel,0,(H-y+ht/2)/2,s*w)); return Object.assign(g,{ f, b }); };
    const dF = sm(X.dirSign()), dB = sm(X.dirSign({ back: 1 })); h.dir = [-13,13].map(x => { const s = hang(x,.4,2.6,.38,.12,dF,dB,2.59); this.plat.add(s); return s; }); h.dF = dF; h.dB = dB;
    // LED発車標
    h.ledC = X.canvas(960,256,()=>{}); h.ledT = new THREE.CanvasTexture(h.ledC); h.ledT.colorSpace = THREE.SRGBColorSpace; h.ledT.anisotropy = 8; const lm = lit(h.ledT,1.9); this.led = hang(0,.4,1.65,.44,.16,lm,lm,2.55); this.plat.add(this.led); this.setLED(['始発','4:40'],'本日の運転は終了しました　通り抜けのお客さまは足元にご注意ください');
    // 時計
    { const g = new THREE.Group(); g.position.set(7.5,2.52,.4); this.plat.add(g); h.clkC = X.canvas(512,512,()=>{}); h.clkT = new THREE.CanvasTexture(h.clkC); h.clkT.colorSpace = THREE.SRGBColorSpace; const m = lit(h.clkT,1.0); g.add(this.box(.12,.56,.56,mats.dark,0,0,0,.03),this.plane(.5,.5,m,-.064,0,0,-Math.PI/2),this.plane(.5,.5,m,.064,0,0,Math.PI/2),this.box(.03,.32,.03,mats.steel,0,.43,0)); }
    // 駅名標（線路の向こう）
    h.nameM = sm(X.nameSign()); for (const x of [-8.4,8.4]) { const g = new THREE.Group(); g.position.set(x,1.35,-6.93); g.add(this.box(2.76,.98,.1,mats.dark,0,0,0,.02),this.plane(2.64,.88,h.nameM,0,0,.053)); this.plat.add(g); }
    h.ads = [-15,0,15].map((x,i) => { const g = new THREE.Group(); g.position.set(x,1.3,-6.93); const p = this.plane(3,1.5,sm(X.adBoard(i)),0,0,.053); g.add(this.box(3.14,1.64,.1,mats.steel,0,0,0,.02),p); this.plat.add(g); return p; });
    // 柱の駅名札
    { const m = prop(0xffffff,.5,0,{ map: X.label(256,512,'#f1f0e8',[...['宵','ノ','森'].map((t,i) => [t,128,80+i*110,96,X.INK]),['T13',128,440,64,X.LINE,'center',800]]) }); this.cols.forEach((g,i) => { const x = S.COLS[i], a = .283; if (i !== 1 && i !== 4) g.add(this.plane(.24,.48,m,x,1.75,S.COLZ+a,0)); g.add(this.plane(.24,.48,m,x-a,1.75,S.COLZ,-Math.PI/2),this.plane(.24,.48,m,x+a,1.75,S.COLZ,Math.PI/2)); this.blocks.push([x-.28,x+.28,S.COLZ-.28,S.COLZ+.28,i]); }); }
    // 連絡通路の設備
    h.prC = X.canvas(1280,256,()=>{}); h.prT = new THREE.CanvasTexture(h.prC); h.prT.colorSpace = THREE.SRGBColorSpace; h.prT.anisotropy = 8; const half = this.half;
    { const g = new THREE.Group(), w = 2.1, ht = .42; g.position.set(-24,2.24,.9); g.add(this.box(.1,ht+.04,w+.04,mats.dark,0,0,0,.012),this.plane(w,ht,lit(h.prT,1.05),-.054,0,0,-Math.PI/2),this.plane(w,ht,lit(X.label(1280,256,'#20302f',[['連絡通路',640,104,100,'#fff'],['Passage',640,196,44,'#cfd8d4','center',500]]),.9),.054,0,0,Math.PI/2)); for (const s of [-.85,.85]) g.add(this.box(.02,.16,.02,mats.steel,0,.29,s)); half.add(g); }
    { const p = this.plane(.92,1.2,prop(0xffffff,.5,0,{ map: X.rules() }),-25.6,1.55,2.262,Math.PI); half.add(this.box(.98,1.26,.03,mats.steel,-25.6,1.55,2.285,.006),p); }
    { const rl = new THREE.Group(), st = mats.steel, bar = (x0,z0,x1,z1) => { const l = Math.hypot(x1-x0,z1-z0), c = new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,l,12), st); c.position.set((x0+x1)/2,.86,(z0+z1)/2); c.rotation.set(0,0,Math.PI/2); if (Math.abs(z1-z0) > .1) c.rotation.set(Math.PI/2,0,0); rl.add(c); }; bar(-29.7,-.42,-21.1,-.42); bar(-29.72,-.42,-29.72,6.3); bar(-26.6,2.22,-26.2,2.22); bar(-25,2.22,-21.1,2.22); bar(-27.08,2.6,-27.08,6.3); for (let x = -29; x < -21; x += 1.5) rl.add(this.box(.02,.02,.09,st,x,.86,-.46)); for (let z = .5; z < 6.3; z += 1.4) rl.add(this.box(.09,.02,.02,st,-29.76,.86,z)); half.add(this.merge(rl)); }
    for (const [x,z,ry,i] of [[-29.78,3.4,Math.PI/2,5],[-27.02,4.4,-Math.PI/2,2]]) { const fr = this.box(.79,1.09,.03,mats.steel,x,1.5,z,.006); fr.rotation.y = ry; half.add(fr, this.plane(.73,1.03,prop(0xffffff,.55,0,{ map: X.poster(i) }),x+Math.sin(ry)*.018,1.5,z,ry)); }
    this.merge(half);
    const place = (g, rot, tr) => { const c = half.clone(); if (rot) { c.rotation.y = Math.PI; c.position.set(2*C[0],0,2*C[1]); } if (tr) { c.position.x += T[0]; c.position.z += T[1]; } g.add(c); };
    place(this.connA,0,0); place(this.connA,1,0); place(this.connB,0,1); place(this.connB,1,1);
  }
  setLED(l1, l2) { this.ledS = [l1, l2]; this.drawLED(0); }
  drawLED(t) { X.drawLED(this.h.ledC.getContext('2d'),960,256,this.ledS[0],this.ledS[1],t); this.h.ledT.needsUpdate = true; }
  setClock(m, o) { X.drawClock(this.h.clkC.getContext('2d'),512,m,o); this.h.clkT.needsUpdate = true; }
  setProgress(s, N, st) { X.drawProgress(this.h.prC.getContext('2d'),1280,256,s,N,st); this.h.prT.needsUpdate = true; }
  // ---- 人物
  people() {
    const dec = (s, K) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new K(a.buffer); }; this.pg = {}; this.pm = {};
    for (const a in PEOPLE) { this.pg[a] = {}; for (const k in PEOPLE[a]) { const d = PEOPLE[a][k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(dec(d.p,Int16Array), v => v/8000),3)); g.setAttribute('normal', new THREE.BufferAttribute(dec(d.m,Int8Array),3,true)); g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(dec(d.c,Uint8Array), v => (v/255)**2.2),3)); g.setIndex(new THREE.BufferAttribute(d.n > 65535 ? dec(d.i,Uint32Array) : dec(d.i,Uint16Array),1)); this.pg[a][k] = [g, this.pm[d.r] ??= prop(0xffffff,d.r,0,{ vertexColors: true })]; } }
    const et = X.tex(256,128,(c) => { c.fillStyle = '#d9d2c8'; c.fillRect(0,0,256,128); const q = c.createRadialGradient(64,64,2,64,64,24); q.addColorStop(0,'#050505'); q.addColorStop(.42,'#070605'); q.addColorStop(.48,'#3a2214'); q.addColorStop(.92,'#22130b'); q.addColorStop(1,'#22130b00'); c.fillStyle = q; c.beginPath(); c.ellipse(64,64,13,24,0,0,7); c.fill(); }); this.eyeM = prop(0xffffff,.12,0,{ map: et }); this.eyeG = new THREE.SphereGeometry(.0131,20,14);
    this.silM = new THREE.MeshBasicMaterial({ color: 0x040505 });
    this.cleaner = this.person('cleaner','headF'); this.cleaner.position.set(7.0,0,-.35); this.cleaner.rotation.y = -Math.PI/2-.35; this.plat.add(this.cleaner); { const q = this.shadow(1.0,.85); q.position.z = .06; this.cleaner.add(q); this.cleaner.shade = q; }
    this.passenger = this.person('seated','headM'); this.passenger.position.set(3.9,-.03,2.62); this.passenger.rotation.y = Math.PI; this.plat.add(this.passenger); this.h.seatedHead = .62; this.passenger.head.rotation.x = .62;
  }
  person(kind, head, sil) {
    const g = new THREE.Group(), up = new THREE.Group(), hd = new THREE.Group(), m = (a,k) => { const [q,t] = this.pg[a][k]; return new THREE.Mesh(q, sil ? this.silM : t); }; g.up = up; g.head = hd; const py = kind === 'seated' ? .55 : .92; up.position.y = py; g.add(up); g.legs = [];
    for (const k in this.pg[kind]) { const o = m(kind,k); if (/^(legL|legR|shoeL|shoeR)$/.test(k)) { const i = k.endsWith('L') ? 0 : 1; if (!g.legs[i]) { g.legs[i] = new THREE.Group(); g.legs[i].position.y = .92; g.add(g.legs[i]); } o.position.y = -.92; g.legs[i].add(o); } else if (/^(legs|shoes)$/.test(k)) g.add(o); else { o.position.y = -py; up.add(o); } }
    for (const k in this.pg[head]) hd.add(m(head,k)); if (!sil) for (const s of [1,-1]) { const e = new THREE.Mesh(this.eyeG, this.eyeM); e.position.set(s*.031,.008,.0605); (g.eyes ??= []).push(e); hd.add(e); }
    // 頭は首の付け根（関節）を軸に回す。首そのものは体側の形状
    const inner = new THREE.Group(); inner.add(...hd.children); inner.position.set(0,.1,.02); hd.add(inner); const [hy,hz] = kind === 'seated' ? [1.135,.075] : [1.5,-.008]; hd.position.set(0,hy-py,hz); hd.rotation.order = 'YXZ'; up.add(hd); g.userData.keep = true; g.sway = 0; return g;
  }
  // 頭を世界座標の点へ向ける
  look(p, tgt, k = 1, lim = 1.35) { const w = p.head.children[0].getWorldPosition(new THREE.Vector3()), q = p.up.getWorldQuaternion(new THREE.Quaternion()).invert(), d = tgt.clone().sub(w).normalize().applyQuaternion(q); const y = Math.max(-lim,Math.min(lim,Math.atan2(d.x,d.z))), x = -Math.asin(Math.max(-1,Math.min(1,d.y))); p.head.rotation.y += (y-p.head.rotation.y)*k; p.head.rotation.x += (x-p.head.rotation.x)*k; }
  // ---- 電車
  train() {
    const tr = this.tr = new THREE.Group(), clip = [new THREE.Plane(new THREE.Vector3(1,0,0),S.TX-.05), new THREE.Plane(new THREE.Vector3(-1,0,0),S.TX-.05)]; const P = (c,r,m,o = {}) => { const q = prop(c,r,m,o); q.clippingPlanes = clip; return q; }, B = (c) => new THREE.MeshBasicMaterial({ color: c, clippingPlanes: clip });
    const bodyM = P(0xc4c8c8,.3,.75), stripe = P(0xd2741a,.4), teal = P(0x1b5f5a,.4), dk = P(0x15181a,.6), inn = this.tInn = P(0xd9d6ca,.6,0,{ emissive: 0xd9d6ca, emissiveIntensity: .42 }), flr = P(0x5a5f62,.7,0,{ emissive: 0x5a5f62, emissiveIntensity: .3 }), seat = P(0x8a3327,.85,0,{ emissive: 0x8a3327, emissiveIntensity: .35 }), pole = P(0xb9bdbd,.25,.9), lamp = this.tLamp = B(new THREE.Color(4,4,3.8)), glass = P(0x223030,.06,0,{ transparent: true, opacity: .22 }); this.tMats = [inn,flr,seat]; glass.depthWrite = false;
    const zN = -3.12, zF = -5.88, zc = (zN+zF)/2, g = new THREE.Group(), n = 9, bl = 4.8, x0 = -21.6, bx = (w,hh,d,m,x,y,z,r) => g.add(this.box(w,hh,d,m,x,y,z,r));
    for (let i = 0; i < n; i++) { const c = x0+(i+.5)*bl; for (const [z,s] of [[zN,1],[zF,-1]]) { for (const q of [-1,1]) { const a = c+q*1.525, w = 1.75; bx(w,.86,.06,bodyM,a,.45,z); bx(w,.7,.06,bodyM,a,2.08,z); bx(w,.13,.066,stripe,a,.76,z); bx(w,.05,.066,teal,a,.64,z); bx(.16,.95,.06,bodyM,a-.795,1.3,z); bx(.16,.95,.06,bodyM,a+.795,1.3,z); bx(.05,.95,.05,bodyM,a,1.3,z); const gp = this.plane(1.5,.88,glass,a,1.3,z,s > 0 ? 0 : Math.PI); g.add(gp); bx(1.7,.09,.46,seat,a,.44,z-s*.27,.03); bx(1.7,.42,.07,seat,a,.72,z-s*.07); bx(.03,1.6,.03,pole,a+q*-.86,1.2,z-s*.48); } bx(1.3,.42,.06,bodyM,c,2.22,z); }
      for (const z of [zc-.45,zc+.45]) bx(4.2,.03,.12,lamp,c,2.28,z); for (const z of [zc-.75,zc+.75]) { bx(4.6,.022,.022,pole,c,1.92,z); for (let k = 0; k < 8; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(.055,.011,6,14), inn); t.position.set(c-2+k*.57,1.68,z); t.rotation.y = 1.2; g.add(t); bx(.012,.2,.02,dk,c-2+k*.57,1.82,z); } } }
    const len = n*bl; bx(len,.08,2.7,flr,0,.0,zc); bx(len,.05,2.7,inn,0,2.33,zc); bx(len,.24,2.6,bodyM,0,2.5,zc,.1); bx(len,.62,2.5,dk,0,-.42,zc); for (let i = 0; i < 8; i++) for (const z of [-3.97,-5.03]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,.12,24), pole); w.rotation.x = Math.PI/2; w.position.set(x0+2+(i>>1)*11.5+(i&1)*2,-.6,z); g.add(w); }
    for (const s of [-1,1]) { const x = s*(len/2); bx(.08,1.1,2.7,bodyM,x,.5,zc); bx(.082,.3,2.7,stripe,x,.72,zc); bx(.08,.35,2.7,bodyM,x,2.4,zc); bx(.06,1.25,2.6,P(0x0b1112,.08),x,1.62,zc); for (const z of [zc-.95,zc+.95]) bx(.1,.14,.3,lamp,x+s*.01,.3,z,.02); }
    this.merge(g); tr.add(g); this.tGlass = glass;
    const dm = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(.64,.9,.05).translate(0,.47,0),new THREE.BoxGeometry(.64,.3,.05).translate(0,1.87,0),new THREE.BoxGeometry(.12,.82,.05).translate(-.26,1.33,0),new THREE.BoxGeometry(.12,.82,.05).translate(.26,1.33,0)]), bodyM, 36), mt = new THREE.Matrix4(); dm.frustumCulled = false; this.setDoors = o => { for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) dm.setMatrixAt(i*4+k, mt.makeTranslation(x0+(i+.5)*bl+(k&1?1:-1)*(.325+(k<2?o*.62:0)),0,k<2?zN-.03:zF+.03)); dm.instanceMatrix.needsUpdate = true; }; this.setDoors(0); tr.add(dm);
    this.doorXs = Array.from({ length: n }, (_, i) => x0+(i+.5)*bl); tr.visible = false; this.scene.add(tr); this.tLen = len;
  }
  trainLit(v) { this.tInn.emissiveIntensity = .42*v; this.tMats[1].emissiveIntensity = .3*v; this.tMats[2].emissiveIntensity = .35*v; const dim = v ? 1 : .12; this.tr.traverse(o => { if (o.material?.isMeshStandardMaterial) { o.material.userData.c ??= o.material.color.clone(); o.material.color.copy(o.material.userData.c).multiplyScalar(dim); } }); this.tLamp.color.setRGB(4*v,4*v,3.8*v); }
  // ---- 環境反射
  bakeEnv() { const pm = new THREE.PMREMGenerator(this.r);  const shoot = p => pm.fromScene(this.scene,0,.05,80,{ size: 256, position: p }).texture; const tc = this.tubeMat.color.clone(); this.tubeMat.color.multiplyScalar(9); U.refl.value = this.black; let e = shoot(new THREE.Vector3(0,1.5,0)); this.scene.environment = e; e = shoot(new THREE.Vector3(0,1.5,0)); this.scene.environment = e; this.tubeMat.color.copy(tc); this.scene.environmentIntensity = 1; }
  // ---- 床の映り込み
  initRefl() { this.rt = new THREE.WebGLRenderTarget(4,4,{ type: THREE.HalfFloatType, samples: 0 }); this.black = new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1); this.black.needsUpdate = true; U.refl.value = this.black; this.vc = new THREE.PerspectiveCamera(); this.floors = []; this.scene.traverse(o => { if (o.isMesh && (o.material === mats.floor || o.material === mats.cfloor || o.material === mats.tac)) this.floors.push(o); }); }
  resize(w, h, k) { this.rt.setSize(Math.max(2,w*k|0), Math.max(2,h*k|0)); U.reflRes.value.set(w,h); }
  renderRefl(cam) {
    const v = this.vc, n = new THREE.Vector3(0,1,0), cp = cam.getWorldPosition(new THREE.Vector3()), m = new THREE.Matrix4().extractRotation(cam.matrixWorld); const look = new THREE.Vector3(0,0,-1).applyMatrix4(m); v.position.set(cp.x,-cp.y,cp.z); v.up.set(0,1,0).applyMatrix4(m); v.up.reflect(n); const t = new THREE.Vector3().copy(cp).add(look); t.y *= -1; v.lookAt(t); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n,new THREE.Vector3(0,.003,0)); pl.applyMatrix4(v.matrixWorldInverse); const cp4 = new THREE.Vector4(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant), pm = v.projectionMatrix, q = new THREE.Vector4((Math.sign(cp4.x)+pm.elements[8])/pm.elements[0],(Math.sign(cp4.y)+pm.elements[9])/pm.elements[5],-1,(1+pm.elements[10])/pm.elements[14]); cp4.multiplyScalar(2/cp4.dot(q)); pm.elements[2] = cp4.x; pm.elements[6] = cp4.y; pm.elements[10] = cp4.z+1; pm.elements[14] = cp4.w;
    v.layers.set(0); v.layers.enable(LAYER_REFL); this.floors.forEach(f => f.visible = false); const old = U.refl.value; U.refl.value = this.black; this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(this.scene,v); this.r.setRenderTarget(null); this.floors.forEach(f => f.visible = true); U.refl.value = this.rt.texture; }
}
