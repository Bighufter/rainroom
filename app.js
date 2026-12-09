// Rainroom app: direction B from design/project/Instrument.dc.html, wired to the sound engine in audio.js.
const $ = (id) => document.getElementById(id);
const SURFS = [['tent', 'Tent'], ['zinc', 'Tin roof'], ['glass', 'Window'], ['leaves', 'Leaves'], ['umbrella', 'Umbrella'], ['pond', 'Pond']];
const TIMES = [0, 15, 30, 60, 90]; // sleep timer steps in minutes; 0 is off
const FREQ_TFREQ = [0, 20, 65]; // Never / Sometimes / Often, as the engine's 0..100 (6 strikes a minute at 100)
const BFT = ['Calm', 'Light air', 'Light breeze', 'Gentle breeze', 'Moderate breeze', 'Fresh breeze', 'Strong breeze', 'Near gale', 'Gale', 'Strong gale'];
// What each surface shows, day and night alike: a photo, a painted texture or a video; the rest is drawn in CSS.
const NIGHT_PHOTO = { umbrella: 'media/umbrella-1.jpg' };
const NIGHT_ART = { leaves: 2 }; // paint.js variant
const VIDEO = { pond: true };

const st = { i: 3, playing: false, rain: 63, size: 72, wind: 4, storm: 58, freq: 1, dark: null, timer: 0, favs: [] };
try { Object.assign(st, JSON.parse(localStorage.getItem('rainroom') || '{}'), { playing: false, timer: 0 }); } catch (e) { /* first visit */ }
st.favs = Array.from({ length: 5 }, (_, n) => (Array.isArray(st.favs) && st.favs[n]) || null); // five slots; empty is null
const save = () => { try { const { playing, timer, ...keep } = st; localStorage.setItem('rainroom', JSON.stringify(keep)); } catch (e) { /* private mode */ } };
const sysDark = matchMedia('(prefers-color-scheme: dark)');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDark = () => st.dark ?? sysDark.matches;
const kind = () => SURFS[st.i][0];

/* ---------- surfaces, drawn in CSS (Surface.dc.html) ---------- */
function surfaceHTML(kind, w, h, o = {}) {
  const m = Math.min(w, h), sc = m / 300, area = Math.min(3, (w * h) / 90000);
  let seed = { tent: 11, zinc: 23, glass: 37, leaves: 51, umbrella: 67, pond: 83 }[kind] || 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const px = (v) => Math.max(1, Math.round(v * 10) / 10);
  const p = Math.max(5, 36 * sc), zy = (o.seam ?? 56) / 100;
  const BG = {
    tent: 'repeating-linear-gradient(0deg, rgba(0,0,0,.10) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(255,255,255,.07) 0 1px, transparent 1px 3px), radial-gradient(120% 90% at 30% 20%, #a6956b, #6a5c3f)',
    zinc: `linear-gradient(180deg, rgba(255,255,255,.10), rgba(0,0,0,.28)), repeating-linear-gradient(90deg, #66737a 0, #a9b5ba ${p * .25}px, #cdd5d8 ${p * .33}px, #8b989d ${p * .55}px, #55626a ${p * .83}px, #66737a ${p}px)`,
    glass: 'radial-gradient(circle at 22% 30%, rgba(255,196,120,.45), transparent 16%), radial-gradient(circle at 72% 58%, rgba(150,185,255,.30), transparent 20%), radial-gradient(circle at 48% 84%, rgba(255,170,90,.28), transparent 14%), radial-gradient(circle at 85% 18%, rgba(255,220,160,.25), transparent 10%), linear-gradient(160deg, #18212a, #0b1015)',
    leaves: 'radial-gradient(120% 100% at 50% 40%, #24432c, #0e1e14)',
    umbrella: 'repeating-linear-gradient(45deg, rgba(255,255,255,.025) 0 2px, transparent 2px 14px), radial-gradient(circle at 50% 50%, #263236, #0d1215 75%)',
    pond: 'radial-gradient(120% 90% at 30% 20%, #2b4b56, #0e1d23 70%)'
  };
  const bead = 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.95) 0 14%, rgba(215,232,242,.4) 34%, rgba(255,255,255,.06) 64%)';
  const lens = 'radial-gradient(circle at 40% 35%, rgba(255,255,255,.75) 0 10%, rgba(180,200,220,.18) 40%, rgba(255,255,255,.05) 70%)';
  const abs = 'position:absolute;';
  const drop = (x, y, s, glassy) => `<i style="${abs}left:${x}%;top:${y}%;width:${px(s)}px;height:${px(s)}px;margin:${-px(s) / 2}px 0 0 ${-px(s) / 2}px;border-radius:50%;background:${glassy ? lens : bead};box-shadow:${glassy ? '0 2px 3px rgba(0,0,0,.6)' : '0 1px 2px rgba(0,0,0,.45)'}"></i>`;
  const ring = (x, y, s, a) => `<i style="${abs}left:${x}%;top:${y}%;width:${px(s)}px;height:${px(s)}px;margin:${-px(s) / 2}px 0 0 ${-px(s) / 2}px;border-radius:50%;border:1px solid rgba(225,238,245,${a});box-sizing:border-box"></i>`;
  const D = m * .9;
  const at = () => {
    if (kind !== 'umbrella') return [r() * 100, r() * 100];
    const a = r() * 6.283, d = Math.sqrt(r()) * .47 * D;
    return [50 + (Math.cos(a) * d / w) * 100, 50 + (Math.sin(a) * d / h) * 100];
  };
  let html = '';
  if (kind === 'tent') html += `<i style="${abs}left:0;right:0;top:${px(h * .46)}px;height:${px(6 * sc)}px;background:linear-gradient(rgba(0,0,0,.28),rgba(0,0,0,.05));box-shadow:0 1px 0 rgba(255,240,210,.18)"></i><i style="${abs}left:0;right:0;top:${px(h * .46 + 3 * sc)}px;height:1px;background:repeating-linear-gradient(90deg,rgba(255,236,196,.55) 0 5px,transparent 5px 10px)"></i>`;
  if (kind === 'zinc') { // the upper sheet's lower edge, screwed on every other ridge
    const zs = px(8 * sc), zr = px(4 * sc);
    html += `<i style="${abs}left:0;right:0;top:${px(h * zy)}px;height:${px(7 * sc)}px;background:linear-gradient(rgba(0,0,0,.5),rgba(0,0,0,0));box-shadow:0 -1px 0 rgba(255,255,255,.4)"></i><i style="${abs}left:0;right:0;top:${px(h * zy - 13 * sc)}px;height:${zs}px;background:radial-gradient(circle ${zr}px at ${zr}px 50%,#eef2f3 0 22%,#a3abb0 45%,#6b7379 80%,rgba(0,0,0,.5) 92%,transparent 100%) ${px(p * .33 - 4 * sc)}px 0/${px(p * 2)}px ${zs}px repeat-x"></i>`;
  }
  if (kind === 'leaves') for (let n = 0; n < Math.round(26 * area + 8); n++) {
    const lw = (44 + r() * 46) * sc, hue = Math.round(92 + r() * 38), l = Math.round(18 + r() * 14);
    html += `<i style="${abs}left:${r() * 104 - 2}%;top:${r() * 104 - 2}%;width:${px(lw)}px;height:${px(lw * .52)}px;margin:${-px(lw * .26)}px 0 0 ${-px(lw) / 2}px;border-radius:0 80% 0 80%;background:linear-gradient(135deg,hsl(${hue} 44% ${l + 8}%),hsl(${hue} 50% ${l}%));transform:rotate(${Math.round(r() * 360)}deg);box-shadow:0 3px 8px rgba(0,0,0,.35)"></i>`;
  }
  if (kind === 'umbrella') html += `<i style="${abs}left:${(w - D) / 2}px;top:${(h - D) / 2}px;width:${px(D)}px;height:${px(D)}px;border-radius:50%;background:radial-gradient(circle at 42% 36%,rgba(255,255,255,.20),transparent 58%),repeating-conic-gradient(from 22.5deg,rgba(0,0,0,.28) 0 .8deg,transparent .8deg 45deg),repeating-conic-gradient(from 22.5deg,#2e4c45 0 22.5deg,#3b5e56 22.5deg 45deg);box-shadow:0 ${px(14 * sc)}px ${px(36 * sc)}px rgba(0,0,0,.55)"></i><i style="${abs}left:50%;top:50%;width:${px(9 * sc)}px;height:${px(9 * sc)}px;margin:${-px(9 * sc) / 2}px 0 0 ${-px(9 * sc) / 2}px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#efe2c2,#9c8458)"></i>`;
  let wet = '';
  if (kind === 'pond') {
    for (let n = 0; n < 2; n++) { const s = (46 + r() * 26) * sc, rot = Math.round(r() * 360); html += `<i style="${abs}left:${15 + r() * 70}%;top:${15 + r() * 70}%;width:${px(s)}px;height:${px(s)}px;margin:${-px(s) / 2}px 0 0 ${-px(s) / 2}px;border-radius:50%;background:conic-gradient(from ${rot}deg,transparent 0 30deg,#3e6a3c 30deg 360deg);box-shadow:0 2px 6px rgba(0,0,0,.4)"></i>`; }
    for (let n = 0; n < Math.round(6 * area + 3); n++) { const x = r() * 100, y = r() * 100, b = (8 + r() * 26) * sc; [1, 1.8, 2.7].forEach((k, j) => { wet += ring(x, y, b * k, [.55, .32, .15][j]); }); wet += drop(x, y, 2.2 * sc, false); }
  } else if (kind === 'glass') {
    for (let n = 0; n < Math.round(5 * area + 2); n++) { const x = r() * 100, y = r() * 70, sh = (40 + r() * 90) * sc; wet += `<i style="${abs}left:${x}%;top:${y}%;width:${px(2.4 * sc)}px;height:${px(sh)}px;border-radius:2px;background:linear-gradient(rgba(255,255,255,0),rgba(255,255,255,.26))"></i>` + drop(x + (1.2 * sc / w) * 100, y + (sh / h) * 100, 6 * sc, true); }
    for (let n = 0; n < Math.round(22 * area + 6); n++) { const [x, y] = at(); wet += drop(x, y, (4 + r() * 13) * sc, true); }
  } else {
    for (let n = 0; n < Math.round(34 * area + 6); n++) { const [x, y] = at(); wet += drop(x, y, (2.5 + r() * 6) * sc, false); }
    for (let n = 0; n < Math.round(4 * area + 1); n++) { const [x, y] = at(); wet += ring(x, y, (10 + r() * 14) * sc, .5); }
  }
  return `<div style="position:relative;overflow:hidden;width:${w}px;height:${h}px;background:${BG[kind] || BG.zinc}">${html}${o.dry ? '' : wet}<i style="${abs}inset:0;background:radial-gradient(120% 120% at 50% 45%,transparent 55%,rgba(0,0,0,.36))"></i></div>`;
}

/* ---------- painted texture: paint once, reuse everywhere ---------- */
const art = {}; // kind -> offscreen canvas 390x844 css px
function artFor(k) {
  if (!NIGHT_ART[k]) return null;
  if (!art[k]) {
    const d = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas'); c.width = 390 * d; c.height = 844 * d;
    const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); paintSurface(g, 390, 844, k, NIGHT_ART[k]); art[k] = c;
  }
  return art[k];
}
let painting = false;
function artReady(k) { // painting takes ~0.2 s on a Mac, longer on a phone: never inside a tap; the CSS drawing shows meanwhile
  if (!NIGHT_ART[k] || art[k]) return art[k] || null;
  if (!painting) { painting = true; setTimeout(() => { artFor(k); painting = false; renderSurfaces(); neighbours(); }, 60); }
  return null;
}
function drawCover(cv, src, w, h) { // like object-fit: cover
  const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  const s = Math.max(cv.width / src.width, cv.height / src.height), sw = cv.width / s, sh = cv.height / s;
  cv.getContext('2d').drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
}

/* ---------- the three places a surface shows: background, porthole, thumbnail ---------- */
const thumbs = SURFS.map(([k, n], i) => {
  const b = document.createElement('button'); b.setAttribute('aria-pressed', 'false');
  b.innerHTML = `<span class="thumb">${surfaceHTML(k, 40, 40)}${NIGHT_PHOTO[k] ? `<img class="layer fill" src="${NIGHT_PHOTO[k]}" alt="">` : ''}${NIGHT_ART[k] ? '<canvas class="layer" hidden></canvas>' : ''}${VIDEO[k] ? '<video class="layer fill" src="media/pond-loop-720.mp4" poster="media/pond-poster.jpg" muted loop playsinline preload="auto"></video>' : ''}</span><span class="name">${n}</span>`;
  b.addEventListener('click', () => pick(i));
  $('surfaces').append(b); return b;
});
let bgSize = '';
function renderSurfaces() {
  const k = kind(), W = innerWidth, H = innerHeight;
  if (bgSize !== k + W + 'x' + H) { bgSize = k + W + 'x' + H; $('surfaceBg').innerHTML = surfaceHTML(k, W, H, { seam: 18 }); }
  if ($('surfacePort').dataset.k !== k) { $('surfacePort').dataset.k = k; $('surfacePort').innerHTML = surfaceHTML(k, 200, 200, { dry: true }); }
  const photo = NIGHT_PHOTO[k], a = artReady(k), vid = !!VIDEO[k];
  for (const [img, cv, v, w, h] of [[$('photoBg'), $('artBg'), $('videoBg'), W, H], [$('photoPort'), $('artPort'), $('videoPort'), 200, 200]]) {
    img.hidden = !photo; if (photo) img.src = photo;
    cv.hidden = !a; if (a && cv.dataset.key !== k + w + 'x' + h) { cv.dataset.key = k + w + 'x' + h; drawCover(cv, a, w, h); }
    v.hidden = !vid; if (vid) v.play().catch(() => { /* low power mode: the poster shows */ }); else v.pause();
  }
  $('artBg').style.filter = k === 'leaves' ? 'brightness(.75)' : '';
  thumbs.forEach((b, i) => {
    const tk = SURFS[i][0], img = b.querySelector('img'), cv = b.querySelector('canvas'), v = b.querySelector('video');
    b.setAttribute('aria-pressed', String(i === st.i));
    if (cv) { const src = artReady(tk); cv.hidden = !src; if (src && !cv.dataset.done) { cv.dataset.done = 1; drawCover(cv, src, 40, 40); } }
    if (v) v.play().catch(() => {});
  });
}

/* ---------- fit one screen ---------- */
// Down to an iPhone 13 with Safari's bars showing: spacing gives first, then the dial shrinks to 80%; text keeps its size.
// Height is linear in k, so two measurements give the k that fits. Below k = 0 the page scrolls (iPhone SE, landscape).
function fit() {
  const root = document.documentElement.style, main = document.querySelector('main');
  const height = (k) => { root.setProperty('--k', k); root.setProperty('--z', .8 + .2 * k); const p = main.lastElementChild.getBoundingClientRect(); return p.bottom - main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).paddingBottom); };
  const h1 = height(1), h0 = height(0), k = h1 <= innerHeight ? 1 : Math.max(0, (innerHeight - h0) / (h1 - h0));
  height(Math.min(1, k));
}

/* ---------- controls ---------- */
const track = (f) => `linear-gradient(90deg, var(--fill) 0 calc(14px + (100% - 28px) * ${f}), var(--track) 0) center / 100% 4px no-repeat`;
function render() {
  const dark = isDark(), k = kind();
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name=theme-color]').content = dark ? '#0A0A0B' : '#F2F1EE';
  $('mode').setAttribute('aria-checked', String(dark));
  $('night').style.opacity = dark ? 1 : 0; $('day').style.opacity = dark ? 0 : 1;
  const rainWord = st.rain < 15 ? 'Drizzle' : st.rain < 45 ? 'Steady' : st.rain < 80 ? 'Heavy' : 'Downpour';
  $('rainWord').textContent = rainWord; $('rainIn').value = st.rain;
  $('rainIn').setAttribute('aria-valuetext', rainWord);
  const deg = st.rain * 2.7, a = (225 + deg) * Math.PI / 180;
  $('arc').style.background = `conic-gradient(from 225deg, var(--on) 0 ${deg}deg, var(--off) ${deg}deg 270deg, transparent 270deg)`;
  $('dot').style.left = (115 + 112.5 * Math.sin(a) - 9) + 'px'; $('dot').style.top = (115 - 112.5 * Math.cos(a) - 9) + 'px';
  $('play').classList.toggle('on', st.playing); $('play').setAttribute('aria-label', st.playing ? 'Pause' : 'Play');
  $('porthole').setAttribute('aria-label', SURFS[st.i][1] + '. Swipe left or right, or use the arrow keys, to change surface.');
  $('sizeIn').value = st.size; $('sizeIn').style.background = track(st.size / 100); $('sizeWord').textContent = st.size < 30 ? 'Fine' : st.size < 70 ? 'Medium' : 'Large';
  $('windIn').value = st.wind; $('windIn').style.background = track(st.wind / 9); $('windWord').textContent = 'Force ' + st.wind + ' · ' + BFT[st.wind];
  $('stormIn').value = st.storm; $('stormIn').style.background = track(st.storm / 100); $('stormWord').textContent = st.storm < 30 ? 'Far away' : st.storm < 70 ? 'Close' : 'Overhead';
  [...$('freq').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === st.freq)));
  renderTimer(); renderSurfaces(); subtitle(true); renderFavs();
  Object.assign(Engine.S, { surface: k, rain: st.rain, size: st.size, wind: st.wind * 100 / 9, tpow: st.storm, tfreq: FREQ_TFREQ[st.freq] });
}
let lastSub = '';
function subtitle(force) {
  const p = Engine.pending;
  const s = SURFS[st.i][1] + ' · ' + rainPhrase(st.rain) + (p ? ' · thunder in ' + Math.max(1, Math.ceil((p.at - performance.now()) / 1000)) + ' s' : '');
  if (force || s !== lastSub) { lastSub = s; $('subtitle').textContent = s; }
}
const set = (key) => (e) => { st[key] = +e.target.value; save(); render(); };
$('sizeIn').addEventListener('input', set('size'));
$('windIn').addEventListener('input', set('wind'));
$('stormIn').addEventListener('input', set('storm'));
$('rainIn').addEventListener('input', set('rain'));
$('freq').addEventListener('click', (e) => { const i = [...$('freq').children].indexOf(e.target.closest('button')); if (i >= 0) { st.freq = i; save(); render(); } });
$('mode').addEventListener('click', () => { st.dark = !isDark(); save(); render(); });
sysDark.addEventListener('change', render);

// The rain dial turns: drag around the ring, from 225° (lower left) clockwise through 270°.
$('ring').addEventListener('pointerdown', (e) => {
  e.preventDefault(); const el = e.currentTarget; el.setPointerCapture(e.pointerId);
  const turn = (ev) => {
    const r = el.closest('.dial').getBoundingClientRect(), dx = ev.clientX - r.left - r.width / 2, dy = ev.clientY - r.top - r.height / 2; // the outer dial is not zoomed
    let rel = ((Math.atan2(dx, -dy) * 180 / Math.PI) - 225 + 720) % 360; if (rel > 270) rel = rel > 315 ? 0 : 270;
    st.rain = Math.round(rel / 270 * 100); render();
  };
  turn(e); el.onpointermove = turn; el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; save(); };
});

// Swipe the porthole to change surface. The neighbours sit left and right of it inside the strip, so dragging shows the next
// surface coming in, never an empty hole; on release the strip glides over and the neighbour becomes the surface.
const PW = 200; // porthole width in its own (unzoomed) px
let x0 = null, gliding = false;
const slide = (dx, anim) => { $('slide').style.transition = anim && !still ? 'transform .32s cubic-bezier(.2,.8,.2,1)' : 'none'; $('slide').style.transform = `translateX(${dx}px)`; };
function fillPane(el, k, w = PW) { // a still copy of a surface: drawing, photo, painted texture or the video's first frame
  if (el.dataset.k === k && (!NIGHT_ART[k] || el.querySelector('canvas'))) return;
  el.dataset.k = k;
  el.innerHTML = surfaceHTML(k, w, w, { dry: true }) + (NIGHT_PHOTO[k] ? `<img class="layer fill" src="${NIGHT_PHOTO[k]}" alt="">` : '') + (VIDEO[k] ? '<img class="layer fill" src="media/pond-poster.jpg" alt="">' : '');
  const a = artReady(k); if (a) { const c = document.createElement('canvas'); c.className = 'layer'; drawCover(c, a, w, w); el.append(c); }
}
function neighbours() { const n = SURFS.length; fillPane($('prevPane'), SURFS[(st.i + n - 1) % n][0]); fillPane($('nextPane'), SURFS[(st.i + 1) % n][0]); }
function pick(i) { if (i === st.i) return; st.i = i; save(); render(); neighbours(); }
const rainPhrase = (r) => r < 15 ? 'drizzle' : r < 45 ? 'steady rain' : r < 80 ? 'heavy rain' : 'downpour';
function go(step) { // glide to the neighbour, then make it the surface and put the strip back without a jump
  if (gliding) return;
  const i = (st.i + step + SURFS.length) % SURFS.length;
  if (still) { pick(i); return; }
  gliding = true; slide(-step * PW, true);
  setTimeout(() => { pick(i); slide(0, false); gliding = false; }, 320);
}
const zoom = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 1; // finger px to porthole px
$('porthole').addEventListener('pointerdown', (e) => { if (e.target.closest('button') || gliding) return; x0 = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); slide(0, false); });
$('porthole').addEventListener('pointermove', (e) => { if (x0 != null) slide(Math.max(-PW, Math.min(PW, (e.clientX - x0) / zoom())), false); });
$('porthole').addEventListener('pointerup', (e) => { if (x0 == null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); else slide(0, true); });
$('porthole').addEventListener('pointercancel', () => { x0 = null; slide(0, true); });
$('porthole').addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });

/* ---------- favourites: five slots in a sheet from the star ---------- */
// A favourite is the sound of the room: surface, rain, drop size, wind, thunder and how often. Theme and timer stay out.
const FAV_KEYS = ['i', 'rain', 'size', 'wind', 'storm', 'freq'];
const snap = () => Object.fromEntries(FAV_KEYS.map((k) => [k, st[k]]));
const same = (f) => !!f && FAV_KEYS.every((k) => f[k] === st[k]);
const favText = (f) => [SURFS[f.i][1], rainPhrase(f.rain) + ' · wind ' + f.wind + ' · thunder ' + ['never', 'sometimes', 'often'][f.freq]];
let editing = -1, favsDrawn = '';
function renderFavs() {
  const cur = st.favs.findIndex(same);
  $('star').classList.toggle('on', cur >= 0);
  $('star').setAttribute('aria-label', cur >= 0 ? 'Favourites, these settings are favourite ' + (cur + 1) : 'Favourites');
  const key = JSON.stringify(st.favs) + cur + editing; if (key === favsDrawn) return; favsDrawn = key;
  $('favs').innerHTML = st.favs.map((f, n) => f
    ? `<li class="fav${n === cur ? ' current' : ''}${n === editing ? ' editing' : ''}"><button class="use" data-n="${n}"><span class="thumb"></span><span><span class="t">${favText(f)[0]}</span><span class="d">${favText(f)[1]}</span></span></button><button class="more" data-n="${n}" aria-label="Options for favourite ${n + 1}">•••</button><span class="opts"><button class="rep" data-n="${n}">Replace</button><button class="del" data-n="${n}">Delete</button></span></li>`
    : `<li class="fav empty"><button class="use" data-n="${n}"><span class="plus" aria-hidden="true">+</span>Save current settings</button></li>`).join('');
  $('favs').querySelectorAll('.fav:not(.empty) .thumb').forEach((el, j) => fillPane(el, SURFS[st.favs.filter(Boolean)[j].i][0], 40));
}
function openFavs(on) {
  $('sheet').classList.toggle('open', on); $('scrim').classList.toggle('open', on); $('sheet').style.transform = '';
  editing = -1; renderFavs();
  if (on) $('favs').querySelector('button').focus(); else $('star').focus();
}
$('star').addEventListener('click', () => openFavs(true));
$('scrim').addEventListener('click', () => openFavs(false));
$('grab').addEventListener('click', () => { if (!dragged) openFavs(false); dragged = false; }); // a tap or Enter closes; a drag decides on release
$('sheet').addEventListener('keydown', (e) => { if (e.key === 'Escape') openFavs(false); });
$('favs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const n = +b.dataset.n, f = st.favs[n];
  if (b.classList.contains('more')) { editing = n; renderFavs(); $('favs').querySelector('.editing .rep').focus(); return; }
  if (b.classList.contains('rep')) { st.favs[n] = snap(); editing = -1; save(); renderFavs(); return; }
  if (b.classList.contains('del')) { st.favs[n] = null; editing = -1; save(); renderFavs(); return; }
  if (!f) { st.favs[n] = snap(); save(); renderFavs(); return; } // an empty slot keeps what plays now, the sheet stays open to show it
  FAV_KEYS.forEach((k) => { st[k] = f[k]; }); save(); render(); neighbours(); openFavs(false);
});
// Drag the sheet down to close it, from the grab bar.
let gy = null, dragged = false;
$('grab').addEventListener('pointerdown', (e) => { gy = e.clientY; dragged = false; e.currentTarget.setPointerCapture(e.pointerId); $('sheet').style.transition = 'none'; });
$('grab').addEventListener('pointermove', (e) => { if (gy != null) $('sheet').style.transform = `translateY(${Math.max(0, e.clientY - gy)}px)`; });
$('grab').addEventListener('pointerup', (e) => { if (gy == null) return; const d = e.clientY - gy; gy = null; $('sheet').style.transition = ''; dragged = Math.abs(d) > 5; if (d > 60) openFavs(false); else $('sheet').style.transform = ''; });

/* ---------- play, sleep timer, keeping the screen on ---------- */
let lock = null, endAt = 0, leftMs = 0;
async function keepAwake(on) { // iOS stops web audio when the screen locks, so the screen stays on while the rain plays
  try { if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } if (!on && lock) { await lock.release(); lock = null; } } catch (e) { /* not allowed here: the screen may lock */ }
}
async function setPlaying(on) {
  if (on) {
    try { await Engine.start(); } catch (e) { $('subtitle').textContent = 'Sound could not start in this browser'; return; }
    if (TIMES[st.timer]) endAt = Date.now() + leftMs;
  } else { Engine.stop(); if (TIMES[st.timer]) leftMs = Math.max(0, endAt - Date.now()); }
  st.playing = on; keepAwake(on); render();
}
$('play').addEventListener('click', () => setPlaying(!st.playing));
$('timer').addEventListener('click', () => {
  st.timer = (st.timer + 1) % TIMES.length; leftMs = TIMES[st.timer] * 60000; endAt = Date.now() + leftMs; renderTimer();
});
function renderTimer() { // the timer only runs while the rain plays; counted from a clock time, so a throttled page stays right
  const on = TIMES[st.timer] > 0, left = on ? (st.playing ? endAt - Date.now() : leftMs) : 0, mins = Math.max(1, Math.ceil(left / 60000));
  $('timerText').textContent = on ? mins + ' min' : 'Off';
  $('timer').setAttribute('aria-label', 'Sleep timer, ' + (on ? mins + ' minutes left' : 'off') + '. Tap to change');
  if (on && st.playing && left <= 0) { st.timer = 0; setPlaying(false); }
}
setInterval(renderTimer, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (st.playing) { keepAwake(true); Engine.resume().then((ok) => { if (!ok && st.playing) setPlaying(false); }); }
  renderTimer(); renderSurfaces();
});

/* ---------- rain on the window pane (Instrument.dc.html) ---------- */
// Drops land and stay, run together into lopsided blobs, and once heavy enough slide down, swallowing what is
// below and leaving a wet trail. A drop is a few overlapping round lobes; its outline is the edge of their union.
const cv = $('rain'), D = [], trails = [];
let acc = 0, last = 0, seeded = false, drawnDark = null, flash = 0, W = 0, H = 0;
function shape(d) { // recentre on the lobes, then trace their union from the centre out
  if (d.L.length > 8) { d.L.sort((a, b) => a[2] - b[2]); const [p, q] = d.L.splice(0, 2), A = p[2] * p[2] + q[2] * q[2]; d.L.push([(p[0] * p[2] * p[2] + q[0] * q[2] * q[2]) / A, (p[1] * p[2] * p[2] + q[1] * q[2] * q[2]) / A, Math.sqrt(A)]); }
  let A = 0, cx = 0, cy = 0;
  for (const [x, y, r] of d.L) { A += r * r; cx += x * r * r; cy += y * r * r; }
  cx /= A; cy /= A; d.x += cx; d.y += cy; d.L = d.L.map(([x, y, r]) => [x - cx, y - cy, r]);
  d.R = Math.sqrt(A); d.B = Math.max(...d.L.map(([x, y, r]) => Math.hypot(x, y) + r));
  const n = d.R < 2 ? 0 : d.R < 6 ? 16 : 28; d.poly = []; d.top = 0; d.bot = 0;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283, ux = Math.cos(a), uy = Math.sin(a); let t = 0;
    for (const [x, y, r] of d.L) { const p = ux * x + uy * y, q = r * r - (x * x + y * y - p * p); if (q >= 0) t = Math.max(t, p + Math.sqrt(q)); }
    t = (t || d.R) * (1 + .06 * Math.sin(d.seed + i * 2.3) + .04 * Math.sin(d.seed * 3 + i * .9)); // wobble from the seed, so the outline holds still
    d.poly.push([ux * t, uy * t]); d.top = Math.min(d.top, uy * t); d.bot = Math.max(d.bot, uy * t);
  }
  return d;
}
function newDrop(x, y, k) {
  const u = Math.random(), r = (u < .4 ? .5 + Math.random() * 1.1 : u < .74 ? 2 + Math.random() * 3 : 5 + Math.random() * 6) * k;
  const d = { x, y, vy: 0, trail: 0, seed: Math.random() * 100, L: [[0, 0, r]] };
  if (r > 2.5) { let a = Math.random() * 6.283; for (let n = 1 + Math.floor(Math.random() * (r > 5 ? 4 : 2)); n--;) { a += 1 + Math.random() * 2.5; const f = .7 + Math.random() * .5; d.L.push([Math.cos(a) * r * f, Math.sin(a) * r * f, r * (.4 + Math.random() * .5)]); } }
  return shape(d);
}
function touch(o, d, f) { // does any lobe of o overlap any lobe of d
  const dx = d.x - o.x, dy = d.y - o.y, b = (o.B + d.B) * f; if (dx * dx + dy * dy > b * b) return false;
  for (const p of o.L) for (const q of d.L) { const ex = dx + q[0] - p[0], ey = dy + q[1] - p[1], rr = (p[2] + q[2]) * f; if (ex * ex + ey * ey < rr * rr) return true; }
  return false;
}
function merge(o, d) { // the other drop's lobes join, pulled in a little by surface tension; area is kept
  const dx = (d.x - o.x) * .8, dy = (d.y - o.y) * .8;
  for (const [x, y, r] of d.L) o.L.push([x + dx, y + dy, r]);
  shape(o);
}
function land(d) { for (const o of D) if (touch(o, d, .95)) { merge(o, d); return; } D.push(d); }
function outline(g, d, dy, sy, s) { // smooth closed curve through the traced points
  const P = d.poly, n = P.length, X = (i) => d.x + P[i % n][0] * s, Y = (i) => d.y + dy + P[i % n][1] * s * sy;
  g.beginPath(); g.moveTo((X(n - 1) + X(0)) / 2, (Y(n - 1) + Y(0)) / 2);
  for (let i = 0; i < n; i++) g.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2);
  g.closePath();
}
function drawDrop(g, d, dark) {
  const x = d.x, y = d.y, R = d.R, sy = d.vy ? 1.15 : 1;
  if (!d.poly.length) { // tiny bead: dark edge, bright core
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(x, y, R, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x, y + R * .2, R * .6, 0, 6.283); g.fill(); return;
  }
  const top = y + d.top * sy, bot = y + d.bot * sy;
  outline(g, d, R * .16, sy, 1); g.fillStyle = 'rgba(0,0,0,.16)'; g.fill(); // shadow on the glass
  const gr = g.createLinearGradient(0, top, 0, bot); // a drop is a lens: the sky shows up flipped, so dark on top, light below
  gr.addColorStop(0, dark ? 'rgba(0,0,0,.4)' : 'rgba(0,0,0,.24)'); gr.addColorStop(.45, 'rgba(255,255,255,.04)'); gr.addColorStop(1, 'rgba(255,255,255,.4)');
  outline(g, d, 0, sy, 1); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(0,0,0,.36)'; g.lineWidth = Math.max(.7, Math.min(2.4, R * .08)); g.stroke();
  const rim = g.createLinearGradient(0, y, 0, bot); rim.addColorStop(0, 'rgba(255,255,255,0)'); rim.addColorStop(1, 'rgba(255,255,255,.5)');
  outline(g, d, (bot - y) * .12, sy, .78); g.strokeStyle = rim; g.lineWidth = Math.max(.8, Math.min(4, R * .14)); g.stroke(); // bright inner edge along the bottom
  g.beginPath(); g.ellipse(x + d.poly[Math.round(d.poly.length * .625) % d.poly.length][0] * .55, top + (bot - top) * .22, Math.min(5, R * .18), Math.min(3.4, R * .12), -.5, 0, 6.283);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(.05, (now - (last || now)) / 1000)); last = now;
  const strike = Engine.frame(now, dt);
  if (strike) flash = strike.flash * (still ? .25 : .75);
  if (flash > .01) { $('flash').style.opacity = flash; flash *= still ? .85 : .8; } else if (flash) { flash = 0; $('flash').style.opacity = 0; }
  subtitle(false);
  const dpr = Math.min(2, devicePixelRatio || 1), dark = isDark();
  if (W !== innerWidth || H !== innerHeight) { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; drawnDark = null; fit(); renderSurfaces(); }
  const k = .6 + st.size / 100;
  if (!seeded) { seeded = true; for (let n = 0; n < 30 + st.rain * 1.2; n++) land(newDrop(Math.random() * W, Math.random() * H, k)); }
  if (still) { if (drawnDark === dark) return; drawnDark = dark; } // still: draw once, again only when the theme flips
  else {
    if (st.playing && st.rain > 0) {
      acc += dt * (2 + Math.pow(st.rain / 100, 1.3) * 40); // drops per second from the rain dial
      for (; acc >= 1; acc--) land(newDrop(Math.random() * W, Math.random() * H, k));
    }
    for (let n = D.length - 1; n >= 0; n--) {
      const d = D[n];
      if (!d.vy) { if (d.R > 15 * k && Math.random() < dt * .3) d.vy = 20; continue; }
      d.vy = Math.min(40 + d.R * 12, d.vy + dt * (120 + d.R * 12));
      if (Math.random() < dt * 1.5) d.vy *= .2; // stick-slip, like a real drop catching on the glass
      const step = d.vy * dt; d.y += step; d.x += Math.sin(d.y * .05 + d.seed) * .15 + st.wind * 3 * dt; d.trail += step;
      d.L = d.L.map(([x, y, r]) => [x * (1 - dt * 2), y * (1 - dt * 2), r]); shape(d); // a running drop pulls itself round
      trails.push({ x: d.x, y: d.y - d.R * .6, w: d.R * .9, life: 1 });
      if (d.trail > 10 + Math.random() * 14) {
        d.trail = 0;
        if (d.R > 2.5 * k) { const t = newDrop(d.x + (Math.random() - .5) * d.R * .6, d.y - d.R * 1.3, 1); t.L = [[0, 0, d.R * (.12 + Math.random() * .12)]]; D.push(shape(t)); d.L = d.L.map(([x, y, r]) => [x, y, r * .985]); shape(d); }
      }
      for (let m = D.length - 1; m >= 0; m--) { // swallow what lies in its path
        const o = D[m]; if (o === d || o.vy || o.y < d.y - d.R) continue;
        if (touch(d, o, .85)) { merge(d, o); D.splice(m, 1); if (m < n) n--; }
      }
      if (d.y - d.B > H) D.splice(n, 1);
    }
    while (D.length > 300) { const mi = D.findIndex((o) => !o.vy); D.splice(mi < 0 ? 0 : mi, 1); } // the oldest drop on the glass goes, so fine beads keep landing
    for (let n = trails.length - 1; n >= 0; n--) if ((trails[n].life -= dt / 2.5) <= 0) trails.splice(n, 1);
    if (trails.length > 1500) trails.splice(0, trails.length - 1500);
  }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  for (const t of trails) { g.fillStyle = 'rgba(255,255,255,' + .05 * t.life + ')'; g.fillRect(t.x - t.w / 2, t.y - 1.5, t.w, 3); }
  for (const d of D) drawDrop(g, d, dark);
}

render();
neighbours();
fit();
requestAnimationFrame(frame);
setTimeout(() => Object.keys(NIGHT_ART).forEach(artReady), 1500); // paint ahead, so the textured surface is ready before it is chosen
window.Rainroom = { st, Engine }; // for checking from the console
