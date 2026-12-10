// Rain sound engine, ported from the Regenkamer prototype (../index.html).
// Real recordings per surface: a looping bed plus single drops cut from a sprite; synthesis fills in until they load.
// Thunder is a real recording per distance, arriving after the flash at about 2.9 s per km.
const Engine = (() => {
  const SURF = {
    tent: { f: [280, 700], q: 1, dec: .016, body: [95, 1.2], bed: ['lowpass', 1000, .5], gain: 1.2 },
    zinc: { f: [2400, 5200], q: 16, dec: .22, body: [320, .25], bed: ['bandpass', 3200, .7], gain: 1, mode: 1.47 },
    glass: { f: [900, 2000], q: 2.5, dec: .02, body: null, tone: [1100, 2400], click: 1, bed: ['bandpass', 2200, .9], gain: 1.6 },
    leaves: { f: [1500, 4000], q: 1.2, dec: .012, body: null, bed: ['highpass', 1500, .5], gain: 1 },
    umbrella: { f: [600, 1600], q: 1.5, dec: .02, body: [180, .6], bed: ['bandpass', 1500, .6], gain: 1.2 },
    pond: { f: [700, 1500], q: 4, dec: .05, body: null, tone: [500, 1200], bed: ['lowpass', 1800, .5], gain: 1.3 }
  };
  const S = { surface: 'tent', rain: 63, size: 72, wind: 44, tpow: 58, tfreq: 20 }; // all 0..100, as in the prototype
  let AC = null, out, noise, brown, bedF, bedG, windF, windG, curRate = 0, gust = 0, acc = 0, nextStrike = 0, running = false, pending = null, lastNow = 0;
  const SMP = {}, bedGs = {}, TH = { near: [], mid: [], far: [] };

  const thunderDelay = (km) => km * 2.9;
  const thunderSet = (km) => km < 1.5 ? 'near' : km < 4 ? 'mid' : 'far';
  console.assert(thunderDelay(1) === 2.9 && thunderSet(.3) === 'near' && thunderSet(2) === 'mid' && thunderSet(9) === 'far', 'thunder helpers');

  function slices(b) { // the sprite is drops separated by silence; cut on the silences so encoder delay does not matter
    const d = b.getChannelData(0), sr = b.sampleRate, gap = sr * .05, cuts = []; let st = -1, q = 0;
    for (let i = 0; i < d.length; i++) {
      if (Math.abs(d[i]) > .004) { if (st < 0) st = i; q = 0; } else if (st >= 0 && ++q > gap) { cuts.push([st / sr, (i - q - st) / sr]); st = -1; }
    }
    return cuts.filter((x) => x[1] > .01);
  }
  async function loadSamples() {
    const get = async (f) => AC.decodeAudioData(await (await fetch('audio/' + f)).arrayBuffer());
    await Promise.all([
      ...Object.keys(SURF).map(async (k) => {
        const [bed, drops] = await Promise.all([get('bed-' + k + '.mp3'), get('drops-' + k + '.mp3')]);
        const src = AC.createBufferSource(); src.buffer = bed; src.loop = true; src.loopStart = .3; src.loopEnd = bed.duration - .3; // the loop overlaps 0.3 s at both ends
        const g = AC.createGain(); g.gain.value = 0; src.connect(g).connect(out); src.start(0, .3);
        SMP[k] = { bed: src, drops, cuts: slices(drops) }; bedGs[k] = g;
      }),
      ...['near-1', 'near-2', 'mid-1', 'mid-2', 'far-1', 'far-2'].map(async (n) => TH[n.split('-')[0]].push(await get('thunder-' + n + '.mp3')))
    ]);
  }
  function buf(sec, brownish) {
    const b = AC.createBuffer(1, AC.sampleRate * sec, AC.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brownish) { l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; }
    return b;
  }
  function grains(sec, rate) { // a bed of thousands of tiny ticks, not smooth noise: smooth noise sounds like wind
    const sr = AC.sampleRate, b = AC.createBuffer(2, sr * sec, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let p = 0;
      while (true) {
        p += Math.ceil(-Math.log(1 - Math.random()) * sr / rate); const n = Math.round(sr * (.0015 + Math.random() * .005)); if (p + n >= d.length) break;
        const a = Math.random() ** 3; for (let k = 0; k < n; k++) d[p + k] += (Math.random() * 2 - 1) * a * Math.exp(-k / (n / 5));
      }
    }
    return b;
  }
  function loop(b) { const s = AC.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; }
  function initAudio() {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -8; out = AC.createGain(); out.gain.value = .9; out.connect(comp).connect(AC.destination);
    noise = buf(2, false); brown = buf(4, true);
    bedF = AC.createBiquadFilter(); bedG = AC.createGain(); bedG.gain.value = 0; loop(grains(3, 700)).connect(bedF).connect(bedG).connect(out);
    windF = AC.createBiquadFilter(); windF.type = 'bandpass'; windF.Q.value = .8; windG = AC.createGain(); windG.gain.value = 0; loop(brown).connect(windF).connect(windG).connect(out);
    loadSamples().catch((e) => console.warn('recordings did not load, synthesis stays', e));
  }
  function dropSound(near, pan) { // near 0..1: how close the hit is
    const M = SMP[S.surface];
    if (M && M.cuts.length) {
      const t = AC.currentTime, size = S.size / 100 * (.6 + Math.random() * .8), c = M.cuts[(Math.random() * M.cuts.length) | 0];
      const s = AC.createBufferSource(), g = AC.createGain(), pn = AC.createStereoPanner(); s.buffer = M.drops;
      const pr = S.surface === 'glass' || S.surface === 'pond' ? [1.12, .2] : [1.35, .6]; // short glass drops sound warped when pitched far down
      s.playbackRate.value = Math.max(.75, pr[0] - size * pr[1]) * (.92 + Math.random() * .16); // a fat drop is lower
      g.gain.value = .5 * (.2 + size) * (.2 + near * .8) * Math.min(1, S.rain / 60) ** 1.5 / (1 + curRate / 50); // light rain: single cuts must not stick out above the bed
      pn.pan.value = pan;
      s.connect(g).connect(pn).connect(out); s.start(t, c[0], c[1]); return;
    }
    const P = SURF[S.surface], t = AC.currentTime, size = S.size / 100 * (.6 + Math.random() * .8), amp = .06 * P.gain * (.1 + size ** 1.5 * 1.6) * (.3 + near * .9);
    const f = (P.f[0] + Math.random() * (P.f[1] - P.f[0])) * (1.6 - size * .9) * (.8 + near * .3), dec = P.dec * (.4 + size * 1.4);
    const pn = AC.createStereoPanner(); pn.pan.value = pan; pn.connect(out);
    const s = AC.createBufferSource(); s.buffer = noise;
    const g = AC.createGain(); g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(1e-4, t + dec);
    const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = P.q; s.connect(bp).connect(g).connect(pn);
    if (P.mode) { const b2 = AC.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = f * P.mode; b2.Q.value = P.q; s.connect(b2).connect(g); }
    s.start(t, Math.random() * 1.9, dec + .02);
    if (P.click) { // hard glass: a short bright tick up front
      const c = AC.createBufferSource(), hp = AC.createBiquadFilter(), cg = AC.createGain();
      c.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 3500; cg.gain.setValueAtTime(amp * .7, t); cg.gain.exponentialRampToValueAtTime(1e-4, t + .003);
      c.connect(hp).connect(cg).connect(pn); c.start(t, Math.random() * 1.9, .005);
    }
    if (P.tone) { // a pane resonates: a short falling tone instead of noise
      const o = AC.createOscillator(), og = AC.createGain(), tf = (P.tone[0] + Math.random() * (P.tone[1] - P.tone[0])) * (1.2 - size * .4);
      o.frequency.setValueAtTime(tf * 1.6, t); o.frequency.exponentialRampToValueAtTime(tf, t + .008);
      og.gain.setValueAtTime(amp * .5, t); og.gain.exponentialRampToValueAtTime(1e-4, t + .012); o.connect(og).connect(pn); o.start(t); o.stop(t + .02);
    }
    if (P.body) {
      const o = AC.createOscillator(), og = AC.createGain(), bf = P.body[0] * (1.3 - size * .6);
      o.frequency.setValueAtTime(bf * 1.6, t); o.frequency.exponentialRampToValueAtTime(bf, t + .02);
      og.gain.setValueAtTime(amp * P.body[1] * (.2 + size) * .4, t); og.gain.exponentialRampToValueAtTime(1e-4, t + .07); o.connect(og).connect(pn); o.start(t); o.stop(t + .08);
    }
  }
  function thunderSound(km, pow) {
    const set = TH[thunderSet(km)], t = AC.currentTime + thunderDelay(km);
    if (set.length) {
      const s = AC.createBufferSource(), lp = AC.createBiquadFilter(), g = AC.createGain(), pn = AC.createStereoPanner();
      s.buffer = set[(Math.random() * set.length) | 0]; s.playbackRate.value = .9 + Math.random() * .15; // every clap a little different
      lp.type = 'lowpass'; lp.frequency.value = Math.max(250, 16000 / (1 + km * 1.4)); // far thunder loses its highs
      g.gain.value = Math.min(1.2, pow * 1.6 / (1 + km * .3)); pn.pan.value = Math.random() * .8 - .4;
      s.connect(lp).connect(g).connect(pn).connect(out); s.start(t); return;
    }
    const len = 3 + km * .8 + Math.random() * 2, amp = Math.min(1.4, pow * 2.2 / (1 + km * .45));
    const s = AC.createBufferSource(); s.buffer = brown; s.loop = true;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 90 + 1600 / (1 + km * 1.2);
    const g = AC.createGain(); g.gain.setValueAtTime(1e-4, t);
    let tt = t; g.gain.exponentialRampToValueAtTime(amp, tt += km < 1.5 ? .03 : .25 + km * .08);
    while (tt < t + len - .6) { tt += .3 + Math.random() * .7; g.gain.exponentialRampToValueAtTime(amp * (.25 + Math.random() * .75), tt); } // rolling waves
    g.gain.exponentialRampToValueAtTime(1e-4, t + len);
    s.connect(lp).connect(g).connect(out); s.start(t); s.stop(t + len + .1);
  }

  return {
    S,
    async start() { // call from a tap: iOS only lets audio start inside a user gesture
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // play through the ringer switch, like a music app
      if (!AC) initAudio();
      await AC.resume(); running = true;
    },
    stop() { running = false; setTimeout(() => !running && AC && AC.suspend(), 600); }, // let the beds fade before suspending
    async resume() { // true when the sound runs again; iOS can leave the context suspended or 'interrupted' until the next tap
      if (!running || !AC || AC.state === 'running') return true;
      await Promise.race([AC.resume().catch(() => {}), new Promise((r) => setTimeout(r, 800))]);
      return AC.state === 'running';
    },
    get running() { return running; },
    get pending() { return pending; },
    status() { return { state: AC ? AC.state : 'none', beds: Object.keys(SMP).length, thunder: TH.near.length + TH.mid.length + TH.far.length, rate: Math.round(curRate) }; },
    frame(now, dt) { // returns a lightning strike {km, flash} when one happens this frame
      gust += ((Math.sin(now / 2300) + Math.sin(now / 970) * .6 + 1.6) / 3.2 - gust) * dt * 1.5;
      if (pending && now > pending.at) pending = null;
      if (!AC) return null;
      const w = S.wind / 100, t = AC.currentTime;
      windG.gain.setTargetAtTime(running ? w * w * (.25 + gust * .6) : 0, t, .2); windF.frequency.setTargetAtTime(160 + w * gust * 900, t, .2);
      bedG.gain.setTargetAtTime(running && !SMP[S.surface] ? (S.rain / 100) ** 1.6 * .4 : 0, t, .3);
      for (const k in bedGs) { bedGs[k].gain.setTargetAtTime(running && k === S.surface ? (S.rain / 100) ** 1.1 * 1.1 : 0, t, .25); SMP[k].bed.playbackRate.setTargetAtTime(1.08 - S.size / 100 * .16, t, .3); }
      const b = SURF[S.surface].bed; bedF.type = b[0]; bedF.Q.value = b[2]; bedF.frequency.setTargetAtTime(b[1] * (1.4 - S.size / 100 * .8), t, .2);
      curRate = (S.rain / 100) ** 1.4 * (110 + S.wind * .4 * gust) * (1.6 - S.size / 100 * 1.1); // fine rain = many small drops, fat rain = fewer
      if (now - lastNow > 1000) nextStrike = 0; lastNow = now; // back from another app: plan the next strike anew, no overdue thunder at once
      // iOS can hold the context suspended or 'interrupted' for a while after an app switch: currentTime stands still,
      // and drops scheduled meanwhile would all fire together on resume
      if (!running || AC.state !== 'running') return null;
      acc += curRate * dt; while (acc >= 1) { acc--; dropSound(Math.random(), Math.random() * 2 - 1); }
      let strike = null;
      if (S.tfreq > 0 && now > nextStrike) {
        if (nextStrike) {
          const pow = S.tpow / 100, km = Math.max(.3, (1 - pow) * 9 * (.5 + Math.random()));
          strike = { km, flash: pow * (.6 + Math.random() * .4) / (1 + km * .25) };
          pending = { at: now + thunderDelay(km) * 1000, km }; thunderSound(km, pow);
        }
        nextStrike = now + (-Math.log(1 - Math.random())) * 60000 / (S.tfreq / 100 * 6);
      }
      return strike;
    }
  };
})();
