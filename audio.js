// すべて WebAudio で合成する効果音
export class Sound {
  constructor() { this.vol = .8; this.loops = {}; }
  start() { if (this.c) { this.c.resume(); return; } const K = window.AudioContext || window.webkitAudioContext; if (!K) return; const c = this.c = new K(); this.out = c.createGain(); this.out.gain.value = this.vol; const cp = c.createDynamicsCompressor(); this.out.connect(cp).connect(c.destination);
    const n = c.sampleRate*2, b = this.nb = c.createBuffer(1,n,c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random()*2-1;
    const L = c.sampleRate*2.2|0, ir = c.createBuffer(2,L,c.sampleRate); for (let q = 0; q < 2; q++) { const e = ir.getChannelData(q); let lp = 0; for (let i = 0; i < L; i++) { const t = i/L; lp += ((Math.random()*2-1)-lp)*(.75-.6*t); e[i] = lp*Math.pow(1-t,3.2); } } this.rv = c.createConvolver(); this.rv.buffer = ir; const g = c.createGain(); g.gain.value = .55; this.rv.connect(g).connect(this.out);
    this.loop('room',{ f: 110, q: .4, g: .1 }); this.loop('vent',{ f: 620, q: .5, g: .014 }); this.hum = this.osc('hum',100,.006); this.osc('hum2',200,.004); this.osc('vend',118,0); this.loop('train',{ f: 90, q: .5, g: 0 }); this.loop('dark',{ f: 48, q: 1.5, g: 0 }); }
  setVol(v) { this.vol = v; if (this.out) this.out.gain.value = v; }
  loop(k, o) { const c = this.c, s = c.createBufferSource(); s.buffer = this.nb; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.f; f.Q.value = o.q; const g = c.createGain(); g.gain.value = o.g; s.connect(f).connect(g); g.connect(this.out); s.start(); this.loops[k] = { g, f, base: o.g }; }
  osc(k, f, v) { const c = this.c, o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const l = c.createBiquadFilter(); l.frequency.value = 700; const g = c.createGain(); g.gain.value = v; o.connect(l).connect(g).connect(this.out); o.start(); this.loops[k] = { g, f: l, base: v }; }
  level(k, v, t = .15) { const l = this.loops[k]; if (l) l.g.gain.setTargetAtTime(v,this.c.currentTime,t); }
  noise(dur, f0, f1, v, type = 'bandpass', q = 1, wet = .5, pan = 0, at = 0) { if (!this.c) return; const c = this.c, t = c.currentTime+at, s = c.createBufferSource(); s.buffer = this.nb; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur); const g = c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.004); g.gain.exponentialRampToValueAtTime(.0001,t+dur); let o = s.connect(f).connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1,Math.min(1,pan)); o = o.connect(p); } o.connect(this.out); if (wet) { const w = c.createGain(); w.gain.value = wet; o.connect(w).connect(this.rv); } s.start(t,Math.random()); s.stop(t+dur+.05); }
  tone(f, dur, v, type = 'sine', at = 0, wet = .6) { if (!this.c) return; const c = this.c, t = c.currentTime+at, o = c.createOscillator(); o.type = type; o.frequency.value = f; const g = c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.01); g.gain.exponentialRampToValueAtTime(.0001,t+dur); o.connect(g); g.connect(this.out); const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.rv); o.start(t); o.stop(t+dur+.05); }
  step(run, wet) { const v = run ? .3 : .2, p = Math.random()*.2; this.noise(.05,1700+p*900,500,v,'bandpass',1.1,.45); this.noise(.09,190,80,v*1.5,'lowpass',1,.3,0,.004); this.noise(.05,2600,1200,v*.25,'bandpass',2,.4,0,.07); if (wet) this.noise(.16,900,2600,v*.6,'bandpass',2.5,.5,0,.02); }
  far(v, pan) { this.noise(.06,900,380,v,'bandpass',1.2,1.4,pan); this.noise(.09,150,80,v,'lowpass',1,1.2,pan); }
  mop(v, pan) { this.noise(.55,700,1500,v*.12,'bandpass',1.4,.5,pan); }
  good() { [[659,0],[988,.14]].forEach(([f,a]) => this.tone(f,1.1,.07,'sine',a)); }
  bad() { this.tone(98,1.6,.16,'triangle'); this.tone(103.5,1.6,.14,'triangle'); }
  hit() { this.noise(.9,300,40,.9,'lowpass',1,1); this.tone(61,1.4,.4,'sawtooth'); }
  ring() { for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) this.tone(i%2?1180:1320,.06,.05,'triangle',k*.75+i*.05,.9); }
  relay() { this.noise(.05,2400,600,.4,'bandpass',2,1); this.noise(.3,120,50,.6,'lowpass',1,1); }
  chime() { [523.3,784,698.5,587.3,659.3,1046.5].forEach((f,i) => { this.tone(f,1.3,.09,'sine',i*.27,.8); this.tone(f*2,.7,.02,'sine',i*.27,.8); }); }
  doors() { this.noise(1.3,1800,700,.13,'bandpass',.8,.5); this.tone(880,.35,.06,'sine',.1); this.tone(698,.5,.06,'sine',.4); }
}
