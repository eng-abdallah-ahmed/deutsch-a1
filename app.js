(function () {
'use strict';
const $ = s => document.querySelector(s);
const app = $('#app');
let D = null, IDX = null, BIN = null;
const blobCache = {};
const store = (() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('a1.v2') || '{}'); } catch (e) {}
  s.done = s.done || []; s.known = s.known || []; s.best = s.best || {}; s.xp = s.xp || 0; s.days = s.days || [];
  return { s, save() { try { localStorage.setItem('a1.v2', JSON.stringify(s)); } catch (e) {} } };
})();
function xp(n) { store.s.xp += n; const d = new Date().toISOString().slice(0, 10); if (!store.s.days.includes(d)) store.s.days.push(d); store.save(); }
function streak() { const set = new Set(store.s.days); let n = 0; const d = new Date(); for (;;) { const k = d.toISOString().slice(0, 10); if (set.has(k)) { n++; d.setDate(d.getDate() - 1); } else if (n === 0) { d.setDate(d.getDate() - 1); const k2 = d.toISOString().slice(0, 10); if (!set.has(k2)) break; } else break; } return n; }
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const gOf = t => { const m = /^(der|die|das)\b/.exec(t); return m ? m[1] : ''; };
const De = t => `<bdi class="de ${gOf(t)}" lang="de">${esc(t)}</bdi>`;
const clean = d => d.split(',')[0].replace(/\s*\(pl\.\)/, '').trim();
const bare = d => clean(d).replace(/^(der|die|das|sich)\s+/, '');
const pic = d => (window.EMOJI[bare(d)] || '');
const shuffle = a => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const norm = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[.!?,]/g, '').replace(/\s+/g, ' ').trim();

// ---------- audio: recorded clips only, the device voice is never used ----------
const PACKS = ['v3', 'v4', 'v5', 'v6'];
const packJob = {};
let player = null;
function loadPack(n) {
  if (!packJob[n]) {
    packJob[n] = (async () => {
      for (let t = 0; t < 3; t++) {
        try {
          const r = await fetch('audio-' + n + '.bin');
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const b = await r.arrayBuffer();
          if (!b || !b.byteLength) throw new Error('empty pack');
          BIN[n] = b;
          return true;
        } catch (e) {
          console.error('pack ' + n + ' try ' + (t + 1) + ' failed', e);
          await new Promise(res => setTimeout(res, 700 * (t + 1)));
        }
      }
      delete packJob[n];
      return false;
    })();
  }
  return packJob[n];
}
let pending = null;
async function loadAudio() {
  try {
    IDX = await fetch('audio-index.json').then(r => r.json());
    BIN = {};
    PACKS.forEach(n => loadPack(n));
    if (pending) { const p = pending; pending = null; play(p.key, p.btn); }
  } catch (e) { console.error('audio index failed', e); }
}
function hasAudio(key) { return !!(IDX && IDX[key]); }
function play(key, btn) {
  if (!IDX) { pending = { key: key, btn: btn }; if (btn) btn.style.opacity = '.45'; return; }
  if (!IDX[key]) return;
  const [g, o, l] = IDX[key];
  const go = () => {
    if (!blobCache[key]) blobCache[key] = URL.createObjectURL(new Blob([BIN[g].slice(o, o + l)], { type: 'audio/mpeg' }));
    if (!player) player = new Audio();
    player.onended = null;
    player.src = blobCache[key]; player.currentTime = 0;
    player.play().catch(e => console.error(e));
    if (btn) btn.style.opacity = '';
  };
  if (BIN[g]) { go(); return; }
  if (btn) btn.style.opacity = '.45';
  loadPack(g).then(ok => { if (ok) go(); else if (btn) btn.style.opacity = ''; });
}
let pq = [];
function playQueue(keys) { pq = keys.filter(k => IDX && IDX[k]); nextQ(); }
function nextQ() {
  const k = pq.shift();
  if (k == null) return;
  play(k);
  if (player) player.onended = () => setTimeout(nextQ, 300);
}
const Pl = (key, cls) => (IDX && !IDX[key]) ? '' : `<button type="button" class="play ${cls || ''}" data-play="${esc(key)}" aria-label="اسمع">🔊</button>`;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-play]');
  if (!b) return;
  const k = b.getAttribute('data-play');
  if (IDX && !IDX[k]) { b.remove(); return; }
  play(k, b);
});

// ---------- shell ----------
const TABS = [['lessons', '📘', 'الدروس'], ['words', '🔤', 'كلمات'], ['practice', '🎯', 'تمارين'], ['stories', '📖', 'قصص'], ['verbs', '🔁', 'أفعال'], ['grammar', '🧩', 'قواعد']];
let tab = (location.hash || '#lessons').slice(1); if (!TABS.some(t => t[0] === tab)) tab = 'lessons';
function renderNav() {
  $('#nav').innerHTML = TABS.map(t => `<button type="button" class="${t[0] === tab ? 'on' : ''}" data-tab="${t[0]}"><span>${t[1]}</span>${t[2]}</button>`).join('');
}
$('#nav').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; history.replaceState(null, '', '#' + tab); window.scrollTo(0, 0); view(); });
function head() {
  const total = D.lessons.length, d = store.s.done.length;
  return `<div class="card"><div class="row" style="margin:0;justify-content:space-between"><div><b>🔥 ${streak()}</b> <span class="small">يوم متتالي</span></div><div><b>⭐ ${store.s.xp}</b> <span class="small">نقطة</span></div><div><b>✅ ${d}/${total}</b> <span class="small">درس</span></div></div><div class="bar"><i style="width:${Math.round(d / total * 100)}%"></i></div></div>`;
}
// ---------- instant paint: remember the last rendered tab so a cold launch paints it at once ----------
let snapT = null;
function saveSnap() {
  clearTimeout(snapT);
  snapT = setTimeout(() => {
    try {
      const h = app.innerHTML;
      if (!h || h.length < 200 || h.length > 200000) return;
      localStorage.setItem('a1.snap', JSON.stringify({ t: tab, h: h, n: $('#nav').innerHTML }));
    } catch (e) { }
  }, 700);
}
function view() { renderNav(); ({ lessons: vLessons, words: vWords, practice: vPractice, stories: vStories, verbs: vVerbs, grammar: vGrammar }[tab])(); saveSnap(); }

// ---------- lessons ----------
let openL = 1;
function vLessons() {
  const L = D.lessons.find(l => l.id === openL);
  const art = `<div class="legend"><span class="der">der = صوت راجل 🔵</span><span class="die">die = صوت ست 🔴</span><span class="das">das = صوت تالت 🟢</span></div>`;
  app.innerHTML = head() + `<div class="card"><h2>اختار درس</h2><div class="chips">${D.lessons.map(l => `<button type="button" class="chip ${l.id === openL ? 'on' : ''}" data-l="${l.id}">${l.id}. ${esc(l.title)}${store.s.done.includes(l.id) ? ' ✓' : ''}</button>`).join('')}</div></div>
  <div class="card"><h2>${L.id}. ${esc(L.title)}</h2>${art}<p>${esc(L.intro)}</p><ul>${L.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
  ${(L.table || []).map(t => `<h3>${esc(t.label)}</h3>${t.rows.map(r => `<div class="tr"><span>${De(r[0])}</span><span class="ar">${/[a-zäöüß]/i.test(r[1]) ? De(r[1]) + ' ' + Pl(r[1], 'sm') : esc(r[1])}</span></div>`).join('')}`).join('')}
  <h3>أمثلة</h3>${L.examples.map(e => `<div class="tr"><div><div>${De(e.de)}</div><div class="ex">${esc(e.ar)}</div></div>${Pl(e.de, 'sm')}</div>`).join('')}
  ${L.tip ? `<div class="note">💡 ${esc(L.tip)}</div>` : ''}
  <div class="row"><button class="btn" data-done="${L.id}" type="button">${store.s.done.includes(L.id) ? 'خلصته ✓ (دوس للإلغاء)' : 'خلصت الدرس ده'}</button>${L.id < D.lessons.length ? `<button class="btn sec" data-next="1" type="button">الدرس اللي بعده</button>` : ''}</div></div>`;
}
app.addEventListener('click', e => {
  const t = e.target;
  let b;
  if ((b = t.closest('[data-l]'))) { openL = +b.dataset.l; vLessons(); window.scrollTo(0, 0); }
  else if ((b = t.closest('[data-done]'))) { const id = +b.dataset.done, s = store.s; if (s.done.includes(id)) s.done = s.done.filter(x => x !== id); else { s.done.push(id); xp(20); } store.save(); vLessons(); }
  else if (t.closest('[data-next]')) { openL++; vLessons(); window.scrollTo(0, 0); }
});

// ---------- words ----------
let wMode = 'cards', wTopic = 'all', wOnlyNew = false, wSeed = 0, wI = 0, wFlip = false, wQuery = '';
let wSrc = 'goethe';
function sentOf(w) { const s = D.sentences[w.id]; return s ? s : null; }
function vWords() {
  const modes = [['cards', 'كروت'], ['dict', 'قاموس جوته A–Z']];
  let h = head() + `<div class="chips" style="margin-bottom:10px">${modes.map(m => `<button type="button" class="chip ${wMode === m[0] ? 'on' : ''}" data-wm="${m[0]}">${m[1]}</button>`).join('')}</div>
  <div class="legend"><span class="der">der = صوت راجل 🔵</span><span class="die">die = صوت ست 🔴</span><span class="das">das = صوت تالت 🟢</span></div>`;
  h += wMode === 'cards' ? cardsHtml() : dictHtml();
  app.innerHTML = h;
  const s = $('#q'); if (s) { s.addEventListener('input', () => { wQuery = s.value; const pos = s.selectionStart; dictList(); }); }
}
let GD = null;
function gKey(x) { return (x.spok || x.de).replace(/^(der\/die|der|die|das|sich|zum) /, '').replace(/\(.*?\)/g, '').toLowerCase().replace(/é/g, 'e').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/[^a-z]/g, ''); }
function gDeck() {
  if (!GD) GD = D.goethe.map((w, i) => ({ id: 'g' + i, de: w.de, ar: w.ar, spok: w.spok, pl: w.pl || '', ex: w.ex || '', exAr: w.exAr || '', topic: (gKey(w)[0] || '#').toUpperCase() }));
  return GD;
}
function srcDeck() { return wSrc === 'goethe' ? gDeck() : D.words; }
function knownCount(src) {
  const ids = store.s.known;
  if (src === 'goethe') return gDeck().filter(w => ids.includes(w.id)).length;
  return D.words.filter(w => ids.includes(w.id)).length;
}
function deck() {
  const src = srcDeck();
  let l = src.filter(w => (wTopic === 'all' || w.topic === wTopic) && (!wOnlyNew || !store.s.known.includes(w.id)));
  return wSeed ? shuffle(l) : l;
}
let curDeck = null;
function cardsHtml() {
  if (!curDeck) curDeck = deck();
  const dk = curDeck, c = dk[Math.min(wI, dk.length - 1)];
  const src = srcDeck();
  const cnt = {};
  if (wSrc === 'goethe') src.forEach(w => { cnt[w.topic] = (cnt[w.topic] || 0) + 1; });
  const chips = wSrc === 'goethe'
    ? `<div class="cbar"><button type="button" class="lt ${wTopic === 'all' ? 'on' : ''}" data-wt="all"><b>${src.length}</b><small>الكل</small></button>` + Object.keys(cnt).sort().map(k => `<button type="button" class="lt ${wTopic === k ? 'on' : ''}" data-wt="${k}"><b>${k}</b><small>${cnt[k]}</small></button>`).join('') + `</div>`
    : `<div class="chips"><button type="button" class="chip ${wTopic === 'all' ? 'on' : ''}" data-wt="all">الكل</button>` + D.topics.map(t => `<button type="button" class="chip ${wTopic === t ? 'on' : ''}" data-wt="${esc(t)}">${esc(t)}</button>`).join('') + `</div>`;
  let h = `<div class="card"><b>${knownCount(wSrc)} من ${src.length} كلمة حفظتها</b>
  <div class="chips" style="margin:8px 0"><button type="button" class="chip ${wSrc === 'goethe' ? 'on' : ''}" data-ws="goethe">كلمات جوته ${gDeck().length}</button><button type="button" class="chip ${wSrc === 'pics' ? 'on' : ''}" data-ws="pics">كروت مصورة ${D.words.length}</button></div>
  ${chips}
  <div class="row"><button class="btn sec" data-wnew="1" type="button">${wOnlyNew ? 'اللي مش حافظه بس ✓' : 'اعرض اللي مش حافظه بس'}</button><button class="btn sec" data-wshuf="1" type="button">اخلط</button></div></div>`;
  if (!c) return h + `<div class="note">كل الكلمات دي حافظها. غير الاختيار فوق.</div>`;
  const s = sentOf(c), p = pic(c.de);
  const ex = c.ex ? [c.ex, c.exAr] : s;
  h += `<div class="card"><div class="small">كارت ${Math.min(wI, dk.length - 1) + 1} من ${dk.length}</div>
  <button type="button" class="flash" data-flip="1">${p ? `<div class="big">${p}</div>` : ''}<div class="small">${esc(c.topic)}</div>${wFlip ? `<div class="m">${esc(c.ar)}</div>` : `<div class="w">${De(clean(c.de))}</div>${c.pl && !/^[–—-]$/.test(c.pl) ? `<div class="small">الجمع: <bdi class="de" lang="de">${esc(c.pl)}</bdi></div>` : ''}`}<div class="small">${wFlip ? 'دوس عشان ترجع للألماني' : 'دوس عشان تشوف المعنى'}</div></button>
  <div class="row">${Pl(c.spok || c.de)} <span class="small">اسمع الكلمة</span></div>
  ${ex ? `<div class="ex" style="margin-top:8px">${De(ex[0])} ${Pl(ex[0], 'sm')}<div>${esc(ex[1])}</div></div>` : ''}
  <div class="row"><button class="btn sec" data-wk="0" type="button">لسه مش حافظها</button><button class="btn" data-wk="1" type="button">حافظها ✓</button></div></div>`;
  return h;
}
function dictRows() {
  const f = wQuery.trim().toLowerCase();
  const keyOf = x => x.spok.replace(/^(der\/die|der|die|das|sich|zum) /, '');
  const sk = x => keyOf(x).replace(/\(.*?\)/g, '').toLowerCase().replace(/é/g, 'e').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/[^a-z]/g, '');
  let l = f ? D.goethe.filter(x => x.de.toLowerCase().includes(f) || x.ar.includes(f)) : D.goethe;
  l = l.slice().sort((a, b) => sk(a) < sk(b) ? -1 : sk(a) > sk(b) ? 1 : 0);
  let out = '', last = '';
  const cnt = {};
  for (const w of l) { const c0 = (sk(w)[0] || '#').toUpperCase(); cnt[c0] = (cnt[c0] || 0) + 1; }
  const bar = Object.keys(cnt).map(k => `<button type="button" class="lt" data-jl="${k}" aria-label="حرف ${k}، ${cnt[k]} كلمة"><b>${k}</b><small>${cnt[k]}</small></button>`).join('');
  for (const w of l) {
    const L = (sk(w)[0] || '#').toUpperCase();
    if (L !== last) { out += `<div class="letter" id="L-${L}">${L} <span class="small">(${cnt[L]})</span></div>`; last = L; }
    const p = pic(w.de);
    out += `<div class="tr" style="flex-wrap:wrap"><span>${p ? `<span class="pic">${p}</span>` : ''}${De(clean(w.de))} ${Pl(w.spok, 'sm')}</span><span class="ar">${esc(w.ar)}</span>${w.ex ? `<div class="ex" style="width:100%">${De(w.ex)} <button class="play sm" type="button" data-play="${esc(w.ex)}" aria-label="اسمع الجملة">🔈</button><div>${esc(w.exAr)}</div></div>` : ''}</div>`;
  }
  return { out, n: l.length, bar };
}
function dictHtml() {
  const r = dictRows();
  return `<div class="card"><h2>قاموس جوته A1 الرسمي</h2><p class="small">العدد الكلي: <b id="dn">${r.n}</b> من ${D.goethe.length} كلمة. 🔊 الكلمة و🔈 الجملة بصوت مسجل حسب الأداة. قائمة الكلمات من <a href="https://www.goethe.de/pro/relaunch/prf/de/A1_SD1_Wortliste_02.pdf" target="_blank" rel="noopener">قائمة معهد جوته الرسمية</a>، والجمل أمثلة أصلية كتبناها للتعلم.</p><input id="q" class="srch" type="search" dir="auto" value="${esc(wQuery)}" placeholder="دور بالألماني أو بالعربي"><div id="lb" class="lbar" dir="ltr" role="navigation" aria-label="فهرس الحروف A–Z">${r.bar}</div><div id="dl">${r.out}</div></div>`;
}
function dictList() { const r = dictRows(); $('#dl').innerHTML = r.out; $('#lb').innerHTML = r.bar; $('#dn').textContent = r.n; }
app.addEventListener('click', e => {
  const t = e.target; let b;
  if ((b = t.closest('[data-jl]'))) { const el = document.getElementById('L-' + b.dataset.jl); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if ((b = t.closest('[data-wm]'))) { wMode = b.dataset.wm; vWords(); }
  else if ((b = t.closest('[data-ws]'))) { wSrc = b.dataset.ws; wTopic = 'all'; wI = 0; wFlip = false; curDeck = null; vWords(); }
  else if ((b = t.closest('[data-wt]'))) { wTopic = b.dataset.wt; wI = 0; wFlip = false; curDeck = null; vWords(); }
  else if (t.closest('[data-wnew]')) { wOnlyNew = !wOnlyNew; wI = 0; curDeck = null; vWords(); }
  else if (t.closest('[data-wshuf]')) { wSeed++; wI = 0; curDeck = null; vWords(); }
  else if (t.closest('[data-flip]')) { wFlip = !wFlip; vWords(); }
  else if ((b = t.closest('[data-wk]'))) {
    const c = curDeck[Math.min(wI, curDeck.length - 1)]; const s = store.s;
    if (b.dataset.wk === '1') { if (!s.known.includes(c.id)) { s.known.push(c.id); xp(2); } } else s.known = s.known.filter(x => x !== c.id);
    store.save(); wFlip = false; wI = wI + 1 >= curDeck.length ? 0 : wI + 1; vWords();
  }
});

// ---------- practice ----------
let pMode = null, pst = null;
function vPractice() {
  if (!pMode) {
    const bests = store.s.best;
    const items = [['quiz', '📝', 'أسئلة الدروس', '10 أسئلة بشرح بعد كل سؤال'], ['exam', '🎓', 'امتحان تجريبي', '20 سؤال زي امتحان جوته'], ['listen', '👂', 'اسمع واختار', 'تسمع كلمة وتختار معناها'], ['dict', '🎧', 'اسمع واكتب', 'تسمع الكلمة وتكتبها بالأداة'], ['type', '⌨️', 'اكتب الكلمة', 'تشوف المعنى والصورة وتكتب الألماني']];
    app.innerHTML = head() + items.map(i => `<button type="button" class="card" style="width:100%;text-align:start;font:inherit;color:inherit" data-pm="${i[0]}"><b>${i[1]} ${i[2]}</b><div class="small">${i[3]}${bests[i[0]] != null ? ` · أحسن نتيجة ${bests[i[0]]}%` : ''}</div></button>`).join('');
    return;
  }
  const f = { quiz: quizView, exam: quizView, listen: listenView, dict: typeView, type: typeView }[pMode]; f();
}
app.addEventListener('click', e => {
  const b = e.target.closest('[data-pm]');
  if (b) { pMode = b.dataset.pm; pst = null; vPractice(); window.scrollTo(0, 0); }
  else if (e.target.closest('[data-pback]')) { pMode = null; pst = null; vPractice(); }
});
const back = `<div class="row" style="margin:0 0 8px"><button class="btn sec" data-pback="1" type="button">← رجوع</button></div>`;
function finish(mode, score, n) {
  const pct = Math.round(score / n * 100);
  if (store.s.best[mode] == null || pct > store.s.best[mode]) store.s.best[mode] = pct;
  xp(score * 2); store.save();
  return `<div class="card"><h2>${score} من ${n} (${pct}%)</h2><p>${pct >= 60 ? 'ممتاز، فوق 60%. ده حد النجاح في جوته.' : 'لسه محتاج مراجعة. جرب تاني.'}</p><div class="row"><button class="btn" data-again="1" type="button">جرب تاني</button></div></div>`;
}
app.addEventListener('click', e => { if (e.target.closest('[data-again]')) { pst = null; vPractice(); } });
function quizView() {
  if (!pst) {
    if (pMode === 'quiz' && !pst) { pst = { stage: 'pick', lesson: 0 }; }
    else { pst = { stage: 'go', items: shuffle(D.quiz).slice(0, 20).map(q => ({ q, order: shuffle([0, 1, 2, 3]) })), n: 0, pick: null, score: 0 }; }
  }
  if (pst.stage === 'pick') {
    app.innerHTML = back + `<div class="card"><h2>أسئلة الدروس</h2><div class="chips"><button type="button" class="chip on" data-ql="0">كل الدروس</button>${D.lessons.map(l => `<button type="button" class="chip" data-ql="${l.id}">${l.id}. ${esc(l.title)}</button>`).join('')}</div></div>`;
    return;
  }
  const P = pst;
  if (P.n >= P.items.length) { app.innerHTML = back + finish(pMode, P.score, P.items.length); return; }
  const it = P.items[P.n], done = P.pick !== null;
  app.innerHTML = back + `<div class="card"><div class="small">سؤال ${P.n + 1} من ${P.items.length}</div><h2>${esc(it.q.q)}</h2><div class="opts">${it.order.map(oi => `<button type="button" class="opt ${!done ? '' : oi === it.q.answer ? 'good' : oi === P.pick ? 'bad' : ''}" ${done ? 'disabled' : ''} data-qa="${oi}">${esc(it.q.options[oi])}</button>`).join('')}</div>${done ? `<div class="note"><b class="${P.pick === it.q.answer ? 'ok' : 'no'}">${P.pick === it.q.answer ? 'صح' : 'غلط'}</b> ${esc(it.q.why)}</div><div class="row"><button class="btn" data-qn="1" type="button">${P.n + 1 === P.items.length ? 'النتيجة' : 'السؤال اللي بعده'}</button></div>` : ''}</div>`;
}
app.addEventListener('click', e => {
  const t = e.target; let b;
  if ((b = t.closest('[data-ql]'))) { const l = +b.dataset.ql; const pool = D.quiz.filter(q => !l || q.lesson === l); pst = { stage: 'go', items: shuffle(pool).slice(0, 10).map(q => ({ q, order: shuffle([0, 1, 2, 3]) })), n: 0, pick: null, score: 0 }; quizView(); }
  else if ((b = t.closest('[data-qa]'))) { const oi = +b.dataset.qa; pst.pick = oi; if (oi === pst.items[pst.n].q.answer) pst.score++; quizView(); }
  else if (t.closest('[data-qn]')) { pst.n++; pst.pick = null; quizView(); window.scrollTo(0, 0); }
});
function pool() { return D.goethe.filter(w => w.ar && hasAudio(w.spok)); }
function listenView() {
  if (!pst) {
    const all = pool(), items = shuffle(all).slice(0, 10).map(w => { const wrong = shuffle(all.filter(x => x.ar !== w.ar)).slice(0, 3).map(x => x.ar); return { w, opts: shuffle([w.ar, ...wrong]) }; });
    pst = { items, n: 0, pick: null, score: 0 };
  }
  const P = pst;
  if (P.n >= P.items.length) { app.innerHTML = back + finish('listen', P.score, P.items.length); return; }
  const it = P.items[P.n], done = P.pick !== null;
  app.innerHTML = back + `<div class="card"><div class="small">سؤال ${P.n + 1} من ${P.items.length}</div><h2>اسمع واختار المعنى</h2><div class="row" style="justify-content:center">${Pl(it.w.spok)}<span class="small">دوس واسمع (اسمع أكتر من مرة)</span></div>${done ? `<div class="big">${pic(it.w.de)}</div><p style="text-align:center">${De(clean(it.w.de))}</p>` : ''}<div class="opts">${it.opts.map((o, i) => `<button type="button" class="opt ${!done ? '' : o === it.w.ar ? 'good' : i === P.pick ? 'bad' : ''}" ${done ? 'disabled' : ''} data-la="${i}">${esc(o)}</button>`).join('')}</div>${done ? `<div class="row"><button class="btn" data-ln="1" type="button">${P.n + 1 === P.items.length ? 'النتيجة' : 'اللي بعده'}</button></div>` : ''}</div>`;
  if (!done && !P.played) { P.played = true; }
}
app.addEventListener('click', e => {
  const t = e.target; let b;
  if (pMode !== 'listen') return;
  if ((b = t.closest('[data-la]'))) { const i = +b.dataset.la, it = pst.items[pst.n]; pst.pick = i; if (it.opts[i] === it.w.ar) pst.score++; listenView(); }
  else if (t.closest('[data-ln]')) { pst.n++; pst.pick = null; listenView(); }
});
function typeView() {
  if (!pst) {
    const l = shuffle(pool().filter(w => clean(w.de).length <= 24)).slice(0, 10);
    pst = { items: l, n: 0, score: 0, res: null };
  }
  const P = pst;
  if (P.n >= P.items.length) { app.innerHTML = back + finish(pMode, P.score, P.items.length); return; }
  const w = P.items[P.n], target = clean(w.de), dict = pMode === 'dict';
  const keys = ['ä', 'ö', 'ü', 'ß'].map(c => `<button type="button" data-ch="${c}">${c}</button>`).join('');
  app.innerHTML = back + `<div class="card"><div class="small">كلمة ${P.n + 1} من ${P.items.length}</div><h2>${dict ? 'اسمع واكتب الكلمة بالأداة' : 'اكتب بالألماني (مع الأداة)'}</h2>
  ${dict ? `<div class="row" style="justify-content:center">${Pl(w.spok)}</div>` : `<div class="big">${pic(w.de)}</div><p style="text-align:center;font-size:22px;font-weight:700">${esc(w.ar)}</p><div class="row" style="justify-content:center">${Pl(w.spok, 'sm')}<span class="small">تلميح صوتي</span></div>`}
  <input id="ans" class="txt" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" ${P.res ? 'disabled' : ''} value="${P.res ? esc(P.res.val) : ''}">
  <div class="key">${keys}</div>
  ${P.res ? `<div class="note"><b class="${P.res.ok ? 'ok' : 'no'}">${P.res.ok ? 'صح 👏' : 'غلط'}</b> الصح: ${De(target)}<div>${esc(w.ar)}</div></div><div class="row"><button class="btn" data-tn="1" type="button">${P.n + 1 === P.items.length ? 'النتيجة' : 'اللي بعده'}</button></div>` : `<div class="row"><button class="btn" data-tc="1" type="button">تأكيد</button><button class="btn sec" data-tskip="1" type="button">مش عارف</button></div>`}</div>`;
  const inp = $('#ans'); if (inp && !P.res) { inp.focus(); inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') check(); }); }
  else if (P.res) setTimeout(() => play(w.spok), 100);
}
function check(skip) {
  const P = pst, w = P.items[P.n], inp = $('#ans'), v = skip ? '' : inp.value;
  const ok = !skip && norm(v) === norm(clean(w.de)); if (ok) P.score++;
  P.res = { ok, val: v }; typeView();
}
app.addEventListener('click', e => {
  const t = e.target; let b;
  if (pMode !== 'dict' && pMode !== 'type') return;
  if (t.closest('[data-tc]')) check(false);
  else if (t.closest('[data-tskip]')) check(true);
  else if (t.closest('[data-tn]')) { pst.n++; pst.res = null; typeView(); }
  else if ((b = t.closest('[data-ch]'))) { const i = $('#ans'); if (i && !i.disabled) { const s = i.selectionStart || i.value.length; i.value = i.value.slice(0, s) + b.dataset.ch + i.value.slice(s); i.focus(); i.setSelectionRange(s + 1, s + 1); } }
});

// ---------- stories ----------
let sOpen = null;
function vStories() {
  if (sOpen === null) {
    app.innerHTML = head() + `<div class="card"><h2>قصص A1</h2><p>${window.STORIES.length} قصة قصيرة بمستوى A1. كل جملة بترجمتها العربية وبتتسمع بصوت التطبيق.</p></div>` + window.STORIES.map(s => `<button type="button" class="card" style="width:100%;text-align:start;font:inherit;color:inherit" data-st="${s.id}"><b>📖 ${s.id}. ${esc(s.title)}</b><div class="small">${s.lines.length} جمل · مستوى ${s.level}</div></button>`).join('') + `<p class="small">دوس على أي جملة تسمعها. كل جمل القصص مسجلة بأصوات التطبيق.</p>`;
    return;
  }
  const s = window.STORIES.find(x => x.id === sOpen);
  app.innerHTML = `<div class="row" style="margin:0 0 8px"><button class="btn sec" data-sback="1" type="button">← القصص</button></div><div class="card"><h2>${esc(s.title)}</h2><div class="row" style="margin:0 0 8px"><button class="btn" data-sall="${s.id}" type="button">🔊 اسمع القصة كلها</button><button class="btn sec" id="trBtn" type="button">اظهر/اخفي الترجمة</button></div>
  ${s.lines.map((l, i) => `<div class="story-l" data-play="${esc(l[0])}"><div class="g">${esc(l[0])}</div><div class="a tr-ar">${esc(l[1])}</div></div>`).join('')}</div>
  <div class="card"><h2>أسئلة على القصة</h2>${s.qs.map((q, qi) => `<div style="margin-bottom:12px"><b>${esc(q[0])}</b><div class="opts">${q[1].map((o, oi) => `<button type="button" class="opt" data-sq="${qi}:${oi}:${q[2]}">${esc(o)}</button>`).join('')}</div></div>`).join('')}</div>`;
  $('#trBtn').onclick = () => document.querySelectorAll('.tr-ar').forEach(x => x.style.display = x.style.display === 'none' ? '' : 'none');
}
app.addEventListener('click', e => {
  const t = e.target; let b;
  if (tab !== 'stories') return;
  if ((b = t.closest('[data-st]'))) { sOpen = +b.dataset.st; vStories(); window.scrollTo(0, 0); }
  else if (t.closest('[data-sback]')) { sOpen = null; vStories(); }
  else if ((b = t.closest('[data-sall]'))) {
    const s = window.STORIES.find(x => x.id === +b.dataset.sall);
    playQueue(s.lines.map(l => l[0]));
    xp(3);
  }
  else if ((b = t.closest('[data-sq]'))) {
    const [qi, oi, ans] = b.dataset.sq.split(':').map(Number); const wrap = b.parentElement;
    wrap.querySelectorAll('.opt').forEach((x, i) => { x.disabled = true; if (i === ans) x.classList.add('good'); else if (i === oi) x.classList.add('bad'); });
    if (oi === ans) xp(2);
  }
});


// ---------- verbs ----------
const VP = [['ich', 'ich'], ['du', 'du'], ['er/sie/es', 'er'], ['wir', 'wir'], ['ihr', 'ihr'], ['sie/Sie', 'sie']];
const vSel = {};
const bd = t => esc(t).replace(/[A-Za-zÄÖÜäöüß][\wÄÖÜäöüß\-\/.]*(?: [\wÄÖÜäöüß\-\/.+]+)*/g, m => `<bdi dir="ltr">${m}</bdi>`);
function vRegular(base) {
  const st = base.endsWith('en') ? base.slice(0, -2) : base.slice(0, -1);
  const e = /[td]$/.test(st) ? 'e' : '';
  const du = /[ßsz]$/.test(st) ? st + 't' : st + e + 'st';
  const er = st + e + 't';
  return [st + 'e', du, er, base, er, base];
}
function vVerbs() {
  app.innerHTML = head() + `<div class="card"><h2>تصريف الأفعال</h2><p>كل فعل في الألماني بيتغير آخره حسب الضمير. اختار الفعل واضغط 🔊 على أي شكل تسمعه.</p><div class="tr"><span class="ar"><bdi dir="ltr">ich -e · du -st · er/sie/es -t</bdi></span><span class="ar"><bdi dir="ltr">wir -en · ihr -t · sie/Sie -en</bdi></span></div></div>` +
    window.VERBS.map(g => {
      const cur = g.verbs.find(v => v[0] === vSel[g.id]) || g.verbs[0];
      const [inf, ar, f, pt] = cur;
      const base = pt ? inf.slice(pt.length) : inf;
      const reg = vRegular(base);
      const rows = VP.map((p, i) => {
        const chg = g.id !== 'regular' && f[i] !== reg[i];
        const key = p[1] + ' ' + f[i] + (pt ? ' ' + pt : '');
        const ss = window.VSENT && window.VSENT[inf] && window.VSENT[inf][i];
        const sx = ss ? `<div class="vs"><div class="t"><bdi class="d" lang="de" dir="ltr">${esc(ss[0]).replace(/\{(.*?)\}/g, '<mark class="hl">$1</mark>')}</bdi><span class="a">${esc(ss[1])}</span></div>${Pl(ss[0].replace(/[{}]/g, ''), 'vp')}</div>` : '';
        return `<div class="vr"><div class="tr"><span class="pn">${p[0]}</span><span class="vf"><bdi class="de${chg ? ' chg' : ''}" lang="de">${esc(f[i])}${pt ? ' <span class="pt">' + esc(pt) + '</span>' : ''}</bdi> ${Pl(key, 'sm')}</span></div>${sx}</div>`;
      }).join('');
      return `<div class="card"><h2>${esc(g.title)}</h2>${g.body.map(t => `<p>${bd(t)}</p>`).join('')}<div class="chips">${g.verbs.map(v => `<button type="button" class="chip${v[0] === inf ? ' on' : ''}" data-vsel="${g.id}|${v[0]}">${esc(v[0])}</button>`).join('')}</div>` +
        `<h3><bdi class="de" lang="de">${esc(inf)}</bdi> ${Pl(inf, 'sm')} <span class="ar">${esc(ar)}</span></h3>${rows}</div>`;
    }).join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-vsel]'); if (!b) return;
  const [gid, v] = b.dataset.vsel.split('|'); vSel[gid] = v; const y = window.scrollY; vVerbs(); window.scrollTo(0, y);
});

// ---------- grammar ----------
let gOpen = null;
function vGrammar() {
  const search = g => {
    const w = (g.id === 23 ? 'Präpositionen' : (g.q || 'Deutsch')).replace(/\bA1\b/gi, '').trim().split(/\s+/)[0];
    return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(w + ' Deutsch شرح') + '&sp=EgIQAg%3D%3D';
  };
  app.innerHTML = head() + `<div class="card"><h2>قواعد المستوى الأول (A1)</h2><p>${window.GRAMMAR.length} قاعدة أساسية لمستوى A1: شرح بالعربي، أمثلة مسموعة بأصوات التطبيق، وتحت كل قاعدة فيديو شرح بالعربي وزرار بحث بيجيبلك القنوات اللي بتشرح نفس القاعدة.</p></div>` +
    window.GRAMMAR.map(g => `<div class="card"><h2>${g.id}. ${esc(g.title)}</h2>${g.body.map(p => `<p>${esc(p)}</p>`).join('')}${g.rows.map(r => `<div class="tr"><span>${De(r[0])} ${Pl(r[0], 'sm')}</span><span class="ar">${esc(r[1])}</span></div>`).join('')}<div class="row">${g.video ? `<a class="link" href="${esc(g.video)}" target="_blank" rel="noopener">▶ فيديو الشرح بالعربي</a>` : ''}<a class="link" href="${esc(search(g))}" target="_blank" rel="noopener">📺 قنوات بتشرح القاعدة</a></div></div>`).join('');
}

// ---------- version ----------
const VER = 'a1-v32';
let verTried = false;
async function checkVersion() {
  if (verTried) return;
  verTried = true;
  let v = '';
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json();
    v = (j && j.v) || '';
  } catch (e) { return; }
  if (!v || v === VER) return;
  if (sessionStorage.getItem('a1v') === v) return;
  sessionStorage.setItem('a1v', v);
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (!sw) { location.reload(); return; }
  let done = false;
  const go = () => { if (done) return; done = true; location.reload(); };
  navigator.serviceWorker.addEventListener('message', ev => { if (ev.data === 'REFRESHED') go(); });
  sw.postMessage('REFRESH');
  setTimeout(go, 5000);
}

// ---------- boot ----------
let deferred = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; const b = $('#installBtn'); b.hidden = false; b.onclick = async () => { deferred.prompt(); await deferred.userChoice; b.hidden = true; }; });
window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.error(e));
(async function () {
  try {
    D = await fetch('content.json').then(r => r.json());
    D.goethe = D.goethe.filter(w => w.de);
    view();
    const later = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 600));
    later(() => loadAudio());
    later(() => checkVersion());
  } catch (e) { app.innerHTML = '<p class="loading">مشكلة في التحميل. افتح الصفحة تاني وأنت على النت.</p>'; console.error(e); }
})();
})();

// ---------- iOS: add-to-home-screen hint (iPhone/iPad only, hidden once dismissed or already installed) ----------
(function iosHint() {
  try {
    const ua = navigator.userAgent || '';
    const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!iOS) return;
    const standalone = (window.navigator.standalone === true) || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (standalone) return;
    if (localStorage.getItem('a1.iosHint') === '0') return;
    const h = document.querySelector('header.top');
    if (!h || !h.parentNode) return;
    const d = document.createElement('div');
    d.className = 'ioshint';
    d.innerHTML = '<span>عشان تضيف التطبيق على الشاشة الرئيسية: من سفاري اضغط <b>Share</b> ← <b>Add to Home Screen</b></span><button type="button" aria-label="إغلاق">✕</button>';
    d.querySelector('button').addEventListener('click', () => { try { localStorage.setItem('a1.iosHint', '0'); } catch (e) { } d.remove(); });
    h.parentNode.insertBefore(d, h.nextSibling);
  } catch (e) { }
})();
