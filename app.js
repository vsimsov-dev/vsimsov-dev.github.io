(() => {
'use strict';
const Cloud = window.Cloud;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('ec:' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem('ec:' + k, JSON.stringify(v)); if (Cloud.enabled && Cloud.keys.includes(k)) Cloud.schedulePush(); }
};
const S = {};            // 화면 상태
let rec = null;          // 음성 인식 객체
let loopTok = 0;         // 연속 재생 토큰

/* ---------- 언어 (영어 / 일본어) ---------- */
const LANG = () => store.get('lang', 'en');
const isJa = () => LANG() === 'ja';
const isZh = () => LANG() === 'zh';
const isCjk = () => LANG() !== 'en';                      // 일본어·중국어: 띄어쓰기가 없어 글자 단위로 채점
const LC = { en: 'en-US', ja: 'ja-JP', zh: 'zh-CN' };
const LNAME = { en: '영어', ja: '일본어', zh: '중국어' };
const langOf = c => c.lang || 'en';
const keyMean = x => x.km || (window.KEYMEAN || {})[x.key] || '';   // 핵심 표현 자체의 뜻
const keyHtml = x => `<b>${esc(x.key)}</b>${keyMean(x) ? ` <span class="kmean">= ${esc(keyMean(x))}</span>` : ''}`;
const speechLang = () => LC[LANG()];
const sidKey = () => ({ en: 'sid', ja: 'sidJa', zh: 'sidZh' })[LANG()];          // 언어마다 선택한 상황을 따로 기억
const sidNow = () => store.get(sidKey(), 'all');
// 일본어 모드: 문장의 읽는 법(히라가나)을 문장 아래에 보여줌
// 일본어: 한자 위에 읽는 법(후리가나). fu(직접 지정) 또는 rd(히라가나 전체)에서 한자별 읽기를 맞춰 만든다.
const KJ = /([0-9０-９\u4e00-\u9fff々〆]+)/;
const toHira = t => t.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
function rubyParts(en, rd) {
  if (!rd || !KJ.test(en)) return null;
  const r = toHira(rd).replace(/\s/g, ''), toks = en.split(KJ).filter(Boolean);
  let pos = 0; const out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (KJ.test(t)) {
      let end;
      if (i + 1 < toks.length) { end = r.indexOf(toHira(toks[i + 1]).replace(/\s/g, ''), pos + 1); if (end < 0) return null; } else end = r.length;
      out.push([t, r.slice(pos, end)]); pos = end;
    } else {
      const h = toHira(t).replace(/\s/g, '');
      if (!r.startsWith(h, pos)) return null;
      out.push([t, '']); pos += h.length;
    }
  }
  return pos === r.length ? out : null;
}
function jaHtml(s) {
  const plain = esc(s.en);
  if (!isCjk() || store.get('showRd', true) === false) return plain;
  if (isZh()) {   // 중국어: 한자 한 글자 위에 병음 한 음절
    const sy = String(s.rd || '').trim().split(/\s+/).filter(Boolean), H = /[\u4e00-\u9fff]/;
    if (Array.from(s.en).filter(c => H.test(c)).length !== sy.length) return plain;
    let k = 0; return Array.from(s.en).map(c => H.test(c) ? `<ruby>${esc(c)}<rt>${esc(sy[k++])}</rt></ruby>` : esc(c)).join('');
  }
  let parts = null;
  if (s.fu) { parts = []; let last = 0; s.fu.replace(/([\d\u4e00-\u9fff々〆]+)\[([^\]]+)\]/g, (m, a, b, idx) => { if (idx > last) parts.push([s.fu.slice(last, idx), '']); parts.push([a, b]); last = idx + m.length; }); if (last < s.fu.length) parts.push([s.fu.slice(last), '']); }
  else parts = rubyParts(s.en, s.rd);
  if (!parts) return plain;
  return parts.map(([a, b]) => b ? `<ruby>${esc(a)}<rt>${esc(b)}</rt></ruby>` : esc(a)).join('');
}

/* ---------- 데이터 ---------- */
const scenariosOf = lg => [...({ en: window.BUILTIN_SCENARIOS, ja: window.BUILTIN_SCENARIOS_JA, zh: window.BUILTIN_SCENARIOS_ZH }[lg] || []), ...store.get('custom', []).filter(c => langOf(c) === lg)];
const scenarios = () => scenariosOf(LANG());
function pool() {
  const sid = sidNow();
  const all = scenarios();
  const list = sid === 'all' ? all : all.filter(s => s.id === sid);
  const src = list.length ? list : all;
  return src.flatMap(sc => sc.sentences.map(x => ({ ...x, sc: sc.title })));
}

/* ---------- 통계 ---------- */
const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayTotal = t => t ? (t.shadow || 0) + (t.listen || 0) + (t.write || 0) + (t.call || 0) + (t.vocab || 0) : 0;
function streakOf(st) {
  let streak = 0; const d = new Date();
  if (!dayTotal(st[today(d)])) d.setDate(d.getDate() - 1);
  while (dayTotal(st[today(d)])) { streak++; d.setDate(d.getDate() - 1); }
  return streak;
}
function bump(kind) {
  const st = store.get('stats', {}); const d = today();
  st[d] = st[d] || {}; st[d][kind] = (st[d][kind] || 0) + 1;
  st[d]['L' + LANG()] = (st[d]['L' + LANG()] || 0) + 1; st[d][LANG() + ':' + kind] = (st[d][LANG() + ':' + kind] || 0) + 1;   // 언어별 공부 횟수(홈의 언어별 진도용)
  store.set('stats', st);
}
// 현재 언어의 기록만 골라낸다. 언어 표시가 없는 예전 기록은 영어로 본다.
const KINDS = ['shadow', 'listen', 'write', 'call', 'vocab'];
// 언어 표시가 없는 예전 기록: 단어 퀴즈는 중국어, 나머지는 영어로 본다
const legacyFor = (t, lg) => { const { vocab, ...rest } = t; return lg === 'en' ? rest : lg === 'zh' && vocab ? { vocab } : {}; };
function statsFor(raw, lg) {
  const out = {};
  for (const d in raw) {
    const t = raw[d] || {};
    if (!Object.keys(t).some(k => /^L(en|ja|zh)$/.test(k))) { const o = legacyFor(t, lg); if (dayTotal(o)) out[d] = o; continue; }
    const o = {}; let sum = 0;
    for (const k of KINDS) { const v = t[lg + ':' + k] || 0; if (v) { o[k] = v; sum += v; } }
    const rest = (t['L' + lg] || 0) - sum; if (rest > 0) o.shadow = (o.shadow || 0) + rest;
    if (dayTotal(o)) out[d] = o;
  }
  return out;
}

/* ---------- 인트로 송 ---------- */
// 파일은 audio/ 폴더에 넣고 이름만 여기에 맞추면 돼요. (파일이 없으면 조용히 건너뜀)
const INTRO_SRC = 'audio/intro.m4a';
// 가사 [노래 시작 후 초, 문구, 구분(v=벌스 c=후렴 o=아웃트로)] — 시간은 노래 소리 흐름을 보고 맞춘 추정값이라 어긋나면 숫자만 고치면 된다
const INTRO_LYRICS = [
  [0.2, '매일 조금씩 시작해 봐', 'v'],
  [3.5, '어렵던 영어가 쉬워져', 'v'],
  [7.3, '심소영작과 함께라면', 'v'],
  [10.8, '내 생각대로 문장이 술술', 'v'],
  [14.2, '심소영작으로 공부하면', 'c'],
  [17.4, '영어 실력이 쑥쑥!', 'c'],
  [19.6, '자신감이 쑥쑥!', 'c'],
  [21.8, '할 수 있어, 너도 할 수 있어!', 'c'],
  [25.0, '오늘도 화이팅!', 'c'],
  [28.2, '심소영작, 화이팅!', 'o']
];
let introAudio = null, introSplash = null, introRaf = 0;
const introOn = () => store.get('intro', true) !== false;
const introDaily = () => store.get('introDaily', true) !== false;                              // 하루 첫 방문에만 보여주기
const introDue = () => introOn() && (!introDaily() || store.get('introDay', '') !== today());

function closeIntroSplash(stop) {
  cancelAnimationFrame(introRaf);
  if (stop && introAudio) { try { introAudio.pause(); } catch { /* 무시 */ } }
  const el = introSplash; introSplash = null; if (!el) return;
  el.classList.add('out'); setTimeout(() => el.remove(), 700);
}
function stopIntro() {
  if (introSplash) closeIntroSplash(true);
  else if (introAudio) { try { introAudio.pause(); } catch { /* 무시 */ } }
}
// 앱을 열면 달력 대신 가사 화면을 먼저 보여주며 노래를 재생. 자동재생이 막히면 이 화면을 한 번 터치하는 것이 재생 허락이 됨
function showIntroSplash(force) {
  if (introSplash) return;
  const markDay = () => { if (!force) store.set('introDay', today()); };   // 실제로 재생되었거나 건너뛴 경우에만 '오늘 봤음'으로 기록
  if (!introAudio) { introAudio = new Audio(INTRO_SRC); introAudio.preload = 'auto'; introAudio.volume = 0.85; }
  const a = introAudio; a.currentTime = 0;
  const notes = Array.from({ length: 8 }, (_, k) => `<span class="inote" style="left:${8 + k * 12}%;animation-delay:${(k * 0.9) % 5}s;font-size:${18 + (k * 7) % 16}px">${k % 2 ? '♪' : '♫'}</span>`).join('');
  const el = document.createElement('div'); el.className = 'introsplash';
  el.innerHTML = `<div class="introbg"></div>${notes}
    <button class="introskip" aria-label="건너뛰기">건너뛰기 ✕</button>
    <div class="introbox"><div class="intrologo">🗣️</div><div class="introtitle">심소영작</div><div class="introly" id="introLy" aria-live="polite"></div><div class="introtap" id="introTap" hidden>♪ 화면을 터치하면 시작돼요</div></div>
    <div class="introbar"><i id="introBar"></i></div>`;
  document.body.appendChild(el); introSplash = el;
  const tap = el.querySelector('#introTap'), bar = el.querySelector('#introBar'), ly = el.querySelector('#introLy');
  const start = () => { const p = a.play(); if (p && p.then) p.then(() => { tap.hidden = true; }).catch(() => { tap.hidden = false; }); };
  a.onerror = () => closeIntroSplash(false);                                  // 파일이 없거나 재생할 수 없으면 바로 달력으로
  a.onplaying = () => { tap.hidden = true; markDay(); sessionStorage.setItem('ec:introDone', '1'); };
  a.onpause = () => { if (introSplash && !a.ended) tap.hidden = false; };
  a.onended = () => closeIntroSplash(false);
  el.onclick = e => { if (e.target.closest('.introskip')) { markDay(); closeIntroSplash(true); return; } if (a.paused) start(); };
  let last = -2;
  const paint = idx => {
    if (idx === last) return; last = idx;
    const row = (k, cls) => { const l = INTRO_LYRICS[k]; return l ? `<p class="${cls} k${l[2]}">${esc(l[1])}</p>` : ''; };
    ly.innerHTML = row(idx - 1, 'prev') + (idx >= 0 ? row(idx, 'cur') : '') + row(idx + 1, 'next');
  };
  const tick = () => {
    if (!introSplash) return;
    const t = a.currentTime; let idx = -1;
    for (let k = 0; k < INTRO_LYRICS.length; k++) if (t >= INTRO_LYRICS[k][0]) idx = k;
    paint(idx); if (a.duration) bar.style.width = Math.min(100, t / a.duration * 100) + '%';
    introRaf = requestAnimationFrame(tick);
  };
  paint(-1); tick(); start();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && introAudio) introAudio.pause(); });

/* ---------- 음성 합성 (듣기) ---------- */
let voices = [];
// macOS의 효과음용(속삭임·로봇 등) 목소리는 제외
const NOVELTY = /whisper|bad news|good news|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|wobble|zarvox|albert|fred|junior|kathy|ralph|hysterical|deranged|princess|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|nicky/i;
// 자연스러운 목소리 우선순위 (앞일수록 우선)
const PREFERRED = [/google us english/i, /premium|enhanced|natural/i, /^ava\b/i, /^samantha/i, /^allison/i, /^zoe/i, /^evan/i, /^tom\b/i, /^alex/i, /^daniel/i, /^karen/i, /^moira/i];
const PREFERRED_ZH = [/premium|enhanced|natural|neural/i, /xiaoxiao|yunxi|xiaoyi|huihui|yaoyao/i, /google.*(普通话|chinese)/i, /tingting|ting-ting|meijia|mei-jia/i, /lilian|yu-shu|yushu/i];
const PREFERRED_JA = [/premium|enhanced|natural|neural/i, /nanami|keita/i, /google 日本語/i, /otoya|o-ren/i, /kyoko/i, /haruka|ayumi|sayaka/i];
function loadVoices() { voices = speechSynthesis.getVoices().filter(v => !NOVELTY.test(v.name)); }
const VKEY = { en: 'voice', ja: 'voiceJa', zh: 'voiceZh' };
const vlist = lg => voices.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lg || 'en'));
function bestVoice(lg = LANG()) {
  const vs = vlist(lg);
  const saved = vs.find(v => v.name === store.get(VKEY[lg], ''));
  if (saved) return saved;
  if (lg === 'ja') {
    for (const re of PREFERRED_JA) { const v = vs.find(v => re.test(v.name)); if (v) return v; }
    return vs.find(v => v.lang.replace('_', '-').toLowerCase() === 'ja-jp') || vs[0];
  }
  if (lg === 'zh') {
    const cn = vs.filter(v => /^zh-cn/i.test(v.lang.replace('_', '-'))); const pool = cn.length ? cn : vs;
    for (const re of PREFERRED_ZH) { const v = pool.find(v => re.test(v.name)); if (v) return v; }
    return pool[0];
  }
  for (const re of PREFERRED) { const v = vs.find(v => re.test(v.name) && v.lang.startsWith('en-US')) || vs.find(v => re.test(v.name)); if (v) return v; }
  return vs.find(v => v.lang === 'en-US') || vs[0];
}
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function speak(text, rate = 1, onend, lg = LANG()) {
  const ja = lg !== 'en';
  stopIntro();
  if (!('speechSynthesis' in window)) { alert('이 브라우저는 음성 합성을 지원하지 않아요. Chrome을 사용해 주세요.'); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LC[lg] || 'en-US';
  const v = bestVoice(lg);
  if (v) { u.voice = v; u.lang = v.lang; }
  if (ja && !window.__jaWarned) {   // 일본어 음성이 없거나 소리가 안 나는 기기 안내(한 번만)
    let started = false; const warn = () => { if (started || window.__jaWarned) return; window.__jaWarned = true; alert('이 기기에서 ' + LNAME[lg] + ' 소리가 나지 않아요.\n\n· 안드로이드: 설정 → 일반 관리 → 텍스트 음성 변환(Google) → ' + LNAME[lg] + ' 음성 데이터 설치\n· 아이폰: 설정 → 손쉬운 사용 → 말하기 콘텐츠 → 음성 → ' + LNAME[lg] + ' 다운로드\n· 무음 모드/미디어 볼륨도 확인해 주세요.'); };
    u.onstart = () => { started = true; }; u.onerror = warn; setTimeout(warn, 2500);
  }
  u.rate = rate; u.volume = 1; u.pitch = 1;
  if (onend) u.onend = onend;
  speechSynthesis.speak(u);
}
function stopAll() {
  loopTok++;
  if (S.call && S.call.live) { S.call.live = false; saveCall(S.call); }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (rec) { try { rec.abort(); } catch {} rec = null; }
}

/* ---------- 음성 인식 (말하기) ---------- */
const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
function startRecognition({ onInterim, onFinal, onError, onEnd, idleMs, startMs, lang, resume, maxMs }) {
  stopIntro();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { onError('이 브라우저는 음성 인식을 지원하지 않아요. Chrome 또는 Edge를 사용해 주세요.'); return null; }
  // 천천히 말하다 잠깐 쉬어도 끊기지 않도록: 브라우저가 침묵으로 인식을 끝내면 자동으로 이어서 듣고,
  // 사용자가 직접 멈추거나(⏹) 오래 침묵(약 6초)하거나 최대 90초가 되면 종료한다.
  const MAX_MS = maxMs || 90000, IDLE_MS = idleMs || 6000, START_MS = startMs || IDLE_MS;   // 말한 뒤 침묵 한도 / 첫 마디 전 대기 한도
  const RESUME = resume !== undefined ? resume : store.get('srResume', false) === true;   // 기본: 말이 잠깐 멈추면 바로 끊고 채점 / 켜면: 쉬어도 이어서 듣기
  let running = false, heard = false, acc = '', cur = '', stopped = false, fatal = false, cr = null, lastVoice = Date.now(); const t0 = Date.now();
  const full = () => (acc + ' ' + cur).trim();
  let idleTimer = null;
  const finish = () => { if (stopped === 'done') return; stopped = 'done'; clearInterval(idleTimer); onEnd && onEnd(); const t = full(); if (t) onFinal(t); };
  const begin = () => {
    const r = new SR(); cr = r; running = true;
    r.lang = lang || speechLang(); r.interimResults = true; r.maxAlternatives = 1;
    r.continuous = RESUME && !MOBILE;   // 안드로이드 Chrome 은 continuous 에서 같은 단어가 반복 누적되는 문제가 있어 끄고, 끊기면 아래에서 이어서 다시 듣는다
    r.onresult = e => {
      // 누적 반복 제거: 뒤 결과가 앞 결과를 그대로 포함해 다시 나오면(모바일) 가장 긴 것 하나만 남김
      const parts = [];
      for (const x of Array.from(e.results)) {
        const t = x[0].transcript.trim(); if (!t) continue;
        const p = parts[parts.length - 1], tl = t.toLowerCase(), pl = p ? p.toLowerCase() : '';
        if (p && tl.startsWith(pl)) parts[parts.length - 1] = t; else if (p && pl.startsWith(tl)) { /* 더 짧은 중복 */ } else parts.push(t);
      }
      cur = parts.join(' ').trim();
      if (cur) heard = true;
      lastVoice = Date.now(); onInterim && onInterim(full());
    };
    r.onerror = e => {
      if (e.error === 'aborted') return;
      if (e.error === 'no-speech') return;   // 침묵: onend 에서 이어 듣기/종료 판단
      const m = { 'not-allowed': '마이크 권한이 필요해요. 주소창의 마이크 아이콘에서 허용해 주세요. (file:// 로 열었다면 README의 실행 방법대로 localhost로 열어 보세요)', 'audio-capture': '마이크를 찾을 수 없어요.' };
      fatal = true; onError(m[e.error] || '음성 인식 오류: ' + e.error);
    };
    r.onend = () => {
      running = false; acc = full(); cur = '';
      const now = Date.now();
      if (!RESUME || stopped || fatal || now - t0 > MAX_MS || now - lastVoice > (heard ? IDLE_MS : START_MS)) { finish(); return; }
      setTimeout(() => { if (stopped) { finish(); return; } try { begin(); } catch { finish(); } }, MOBILE ? 250 : 0);   // 모바일은 바로 재시작하면 실패하는 경우가 있어 잠깐 쉼
    };
    r.start();
  };
  try { begin(); } catch (err) { onError('음성 인식을 시작하지 못했어요: ' + err.message); return null; }
  // 브라우저가 끝내기를 기다리지 않고, 마지막 목소리 이후 IDLE_MS 가 지나면 정확히 그 시점에 종료
  idleTimer = setInterval(() => { if (!stopped && Date.now() - lastVoice > (heard ? IDLE_MS : START_MS)) { stopped = true; if (!running) finish(); else try { cr.stop(); } catch { finish(); } } }, 500);
  return {
    stop() { stopped = true; if (!running) finish(); else try { cr.stop(); } catch { finish(); } },
    abort() { stopped = 'done'; clearInterval(idleTimer); try { cr.abort(); } catch {} }
  };
}

/* ---------- 단어 비교 ---------- */
// 숫자(5)와 영어 단어(five)를 같은 것으로 비교하기 위한 표
const NUM_WORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000 };
const numNorm = n => /^\d+$/.test(n) ? String(+n) : (n in NUM_WORDS ? String(NUM_WORDS[n]) : n);
function tokens(s) {
  if (isCjk()) {   // 일본어·중국어는 띄어쓰기가 없어 글자 단위로 비교 (가타카나=히라가나, 전각=반각 동일 취급)
    return Array.from(String(s).normalize('NFKC')).filter(ch => !/[\s\p{P}\p{S}]/u.test(ch))
      .map(ch => ({ raw: ch, n: ch.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).toLowerCase() }));
  }
  return s.replace(/\b(\d{1,2}):([0-5]\d)\b/g, (_, h, mm) => mm === '00' ? h : `${h} ${mm}`)   // 8:00 = eight, 8:30 = eight thirty
    .replace(/\bso\s+young\b/gi, 'Soyoung')   // 음성 인식이 이름 '소영(Soyoung)'을 "so young"으로 잘못 끊어 듣는 문제 보정
    .split(/[\s-]+/).filter(Boolean)   // check-out = check out 처럼 하이픈도 띄어쓰기로 취급
    .map(w => ({ raw: w, n: numNorm(w.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']/g, '')) }))
    .filter(x => x.n);
}
function compare(target, said) {
  const a = tokens(target), b = tokens(said);
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      dp[i][j] = a[i].n === b[j].n ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = []; const extra = []; let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i].n === b[j].n) { ops.push({ w: a[i].raw, ok: true }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ w: a[i].raw, ok: false }); i++; }
    else { extra.push(b[j].raw); j++; }
  }
  while (i < a.length) ops.push({ w: a[i++].raw, ok: false });
  while (j < b.length) extra.push(b[j++].raw);
  const okN = ops.filter(o => o.ok).length;
  // 맞은 단어뿐 아니라 괜히 더 말한 단어(extra)도 감점한다
  const score = a.length ? Math.round(Math.max(0, okN - extra.length) / a.length * 100) : 0;
  return { ops, extra, score };
}
function diffHtml(target, said, alt) {
  let r = compare(target, said);
  if (isJa() && alt) { const r2 = compare(alt, said); if (r2.score > r.score) r = r2; }   // 한자 대신 히라가나로 인식돼도 읽는 법과 비교해 인정
  const { ops, extra, score } = r, sep = isCjk() ? '' : ' ';
  const cls = score >= 90 ? 'hi' : score >= 70 ? 'mid' : 'lo';
  const msg = score >= 90 ? '완벽해요! 🎉' : score >= 70 ? '좋아요, 거의 다 왔어요' : isCjk() ? '빨간 글자를 다시 들어보고 도전해 보세요' : '빨간 단어를 다시 들어보고 도전해 보세요';
  return {
    score,
    html: `<div class="score ${cls}">${score}점 <span class="msg">${msg}</span></div>
      <div class="diff">${ops.map(o => `<span class="${o.ok ? 'w-ok' : 'w-miss'}">${esc(o.w)}</span>`).join(sep)}</div>
      ${extra.length ? `<div class="extra">추가되거나 다르게 들린 단어: <i>${esc(extra.join(sep))}</i></div>` : ''}`
  };
}

/* ---------- Claude API (선택 기능) ---------- */
// 내 API 키를 직접 입력했으면 그 키로 Anthropic 에 직접, 아니면 로그인한 사용자 전용 서버 함수(claude-proxy)로 요청
async function aiRequest({ system, messages, max }) {
  const model = store.get('model', 'claude-haiku-5-5'), own = store.get('apiKey', '');
  const body = { model, max_tokens: max, messages }; if (system) body.system = system;
  let r;
  if (own) {
    r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': own, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) });
  } else {
    const tok = Cloud.enabled ? await Cloud.accessToken() : '';
    if (!tok) throw new Error('로그인이 필요해요. (또는 설정 탭에 API 키를 입력해 주세요)');
    r = await fetch(Cloud.functionUrl('claude-proxy'), { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok, apikey: Cloud.publicKey }, body: JSON.stringify(body) });
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || j.message || ('HTTP ' + r.status));
  return (j.content || []).map(c => c.text || '').join('');
}
async function claude(prompt, max = 2000) { return aiRequest({ messages: [{ role: 'user', content: prompt }], max }); }

/* ---------- 공통 UI 헬퍼 ---------- */
const view = () => $('#view');
function bindBlur() { document.querySelectorAll('.blur').forEach(el => el.onclick = () => el.classList.remove('blur')); }
function rateSelect(id) {
  const cur = S.rate ?? store.get('rate', 1);
  return `<select id="${id}">${[0.6, 0.8, 1, 1.2].map(r => `<option value="${r}" ${r === cur ? 'selected' : ''}>${r}x</option>`).join('')}</select>`;
}
function bindRate(id) { const el = $('#' + id); el.onchange = () => { S.rate = +el.value; store.set('rate', S.rate); }; }
const rate = () => S.rate ?? store.get('rate', 1);

/* ---------- 따라말하기 ---------- */
// 따라말하기 진도: 시나리오별로 '여기까지 했다' 위치를 저장하고, 다시 들어오면 그 다음 문장부터 보여줌
const posAll = () => store.get('pos', {});
function markDone(i) { const p = posAll(); p[(isCjk() ? LANG() + ':' : '') + sidNow()] = i; store.set('pos', p); }
function resumeIdx() { const n = pool().length; const d = posAll()[(isCjk() ? LANG() + ':' : '') + sidNow()]; return d == null || !n ? 0 : (d + 1) % n; }
function viewShadow() {
  const P = pool(); S.si = Math.min(S.si || 0, P.length - 1);
  const s = P[S.si]; const best = store.get('scores', {})[s.en];
  view().innerHTML = `
  <div class="card">
    <div class="meta">${esc(s.sc)} · ${S.si + 1}/${P.length}${best != null ? ` · 내 최고 ${best}점` : ''}</div>
    <div class="en ${S.hideEn ? 'blur' : ''}">${jaHtml(s)}</div>
    <div class="ko">${esc(s.ko)}</div>
    <div class="key">핵심 표현: <span class="${S.hideKey ? 'blur' : ''}">${keyHtml(s)}</span></div>
    <div class="row">
      <button id="play">▶ 듣기</button>
      <button id="slow">🐢 느리게</button>
      <button id="loop">🔁 연속 재생</button>
      <button id="rec" class="primary">🎤 따라 말하기</button>
    </div>
    <div class="row opts">
      <label><input type="checkbox" id="hideEn" ${S.hideEn ? 'checked' : ''}> ${LNAME[LANG()]} 가리기</label>
      <label><input type="checkbox" id="hideKey" ${S.hideKey ? 'checked' : ''}> 핵심 표현 가리기</label>
      <label>속도 ${rateSelect('rate')}</label>
    </div>
    <div class="msg">연습 순서: ① 보면서 듣기 → ② 연속 재생을 켜고 소리와 동시에 따라 말하기 → ③ 영어를 가리고 🎤로 말해서 점수 확인</div>
    <div id="result"></div>
    <div class="row nav"><button id="prev">← 이전</button><button id="rand">🔀 랜덤</button><button id="next">다음 →</button></div>
  </div>`;
  bindBlur(); bindRate('rate');
  $('#hideEn').onchange = e => { S.hideEn = e.target.checked; viewShadow(); };
  $('#hideKey').onchange = e => { S.hideKey = e.target.checked; viewShadow(); };
  $('#play').onclick = () => { stopAll(); speak(s.en, rate()); };
  $('#slow').onclick = () => { stopAll(); speak(s.en, 0.6); };
  $('#loop').onclick = e => {
    const btn = e.currentTarget;
    if (btn.classList.contains('on')) { stopAll(); btn.classList.remove('on'); btn.textContent = '🔁 연속 재생'; return; }
    stopAll(); const tok = loopTok;
    btn.classList.add('on'); btn.textContent = '⏹ 정지';
    const go = () => { if (tok !== loopTok) return; speak(s.en, rate(), () => setTimeout(go, 1800)); };
    go();
  };
  $('#rec').onclick = e => {
    const btn = e.currentTarget, out = $('#result');
    if (rec) { rec.stop(); return; }
    stopAll();
    btn.classList.add('on'); btn.textContent = '⏹ 말하는 중… (끝나면 클릭)';
    const pause = +store.get('srPause', 3);   // 따라말하기: 말이 멈춘 뒤 기다려 주는 시간(초), 0 이면 바로 끊기
    rec = startRecognition({
      resume: pause > 0, idleMs: pause * 1000 || undefined, startMs: pause > 0 ? Math.max(pause * 1000, 10000) : undefined,
      onInterim: t => out.innerHTML = `<div class="result"><div class="heard">듣는 중: ${esc(t)}</div></div>`,
      onFinal: t => {
        const d = diffHtml(s.en, t, s.rd);
        out.innerHTML = `<div class="result"><div class="heard">인식된 내용: “${esc(t)}”</div>${d.html}</div>`;
        const sc = store.get('scores', {}); if ((sc[s.en] ?? -1) < d.score) { sc[s.en] = d.score; store.set('scores', sc); }
        markDone(S.si);
        bump('shadow');
      },
      onError: m => out.innerHTML = `<div class="result err">${esc(m)}</div>`,
      onEnd: () => { rec = null; btn.classList.remove('on'); btn.textContent = '🎤 따라 말하기'; }
    });
  };
  const move = d => { stopAll(); if (d > 0) markDone(S.si); S.si = (S.si + d + P.length) % P.length; viewShadow(); };
  $('#prev').onclick = () => move(-1); $('#next').onclick = () => move(1);
  $('#rand').onclick = () => { stopAll(); S.si = Math.floor(Math.random() * P.length); viewShadow(); };
}

/* ---------- 리스닝 (받아쓰기) ---------- */
function newListen(autoplay) {
  const P = pool(); S.ls = P[Math.floor(Math.random() * P.length)]; S.lplays = 0;
  viewListen(autoplay);
}
function viewListen(autoplay) {
  if (!S.ls || !pool().some(p => p.en === S.ls.en)) { newListen(autoplay); return; }
  const s = S.ls; const LP = pool(); const ln = LP.findIndex(p => p.en === s.en) + 1;
  view().innerHTML = `
  <div class="card">
    <div class="meta">${esc(s.sc)} · ${ln}/${LP.length} · 글자를 보지 않고 들리는 대로 받아 적어 보세요</div>
    <div class="row">
      <button id="play" class="primary">▶ 재생</button>
      <button id="slow">🐢 느리게</button>
      <label class="opts">속도 ${rateSelect('rate')}</label>
      <span class="msg" id="plays">재생 ${S.lplays || 0}회</span>
    </div>
    <textarea id="ans" placeholder="들린 문장을 영어로 입력하세요" autocomplete="off" spellcheck="false"></textarea>
    <div class="row">
      <button id="hint">💡 첫 단어 힌트</button>
      <button id="check" class="primary">정답 확인</button>
      <button id="next">다음 문제 →</button>
    </div>
    <div id="result"></div>
  </div>`;
  bindRate('rate');
  const play = r => { speak(s.en, r); S.lplays = (S.lplays || 0) + 1; $('#plays').textContent = `재생 ${S.lplays}회`; };
  $('#play').onclick = () => play(rate());
  $('#slow').onclick = () => play(0.6);
  $('#hint').onclick = () => { $('#result').innerHTML = `<div class="result msg">${isCjk() ? '첫 다섯 글자' : '첫 세 단어'}: <b>${esc(tokens(s.en).slice(0, isCjk() ? 5 : 3).map(t => t.raw).join(isCjk() ? '' : ' '))}</b> …</div>`; };
  $('#check').onclick = () => {
    const v = $('#ans').value.trim(); if (!v) return;
    const d = diffHtml(s.en, v, s.rd);
    $('#result').innerHTML = `<div class="result">${d.html}${isCjk() ? `<div class="ex">${jaHtml(s)}</div>` : ''}<div class="ko">${esc(s.ko)}</div><div class="key">핵심 표현: ${keyHtml(s)}</div>
      <div><button id="again">▶ 다시 듣기</button></div></div>`;
    $('#again').onclick = () => speak(s.en, rate());
    bump('listen');
  };
  $('#next').onclick = () => { stopAll(); newListen(true); };
  $('#ans').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#check').click(); } });
  if (autoplay) play(rate());
}

/* ---------- 영작 ---------- */
function newWrite() { const P = pool(); S.ws = P[Math.floor(Math.random() * P.length)]; viewWrite(); }
function viewWrite() {
  if (!S.ws || !pool().some(p => p.en === S.ws.en)) { newWrite(); return; }
  const s = S.ws; const WP = pool(); const wn = WP.findIndex(p => p.en === s.en) + 1;
  view().innerHTML = `
  <div class="card">
    <div class="meta">${esc(s.sc)} · ${wn}/${WP.length} · 한국어를 ${LNAME[LANG()]}로 말하듯 써 보세요</div>
    <div class="ko big">${esc(s.ko)}</div>
    <textarea id="ans" placeholder="영어로 작성하세요" autocomplete="off" spellcheck="false"></textarea>
    <div class="row">
      <button id="hint">💡 힌트 (핵심 표현)</button>
      <button id="check" class="primary">정답 비교</button>
      <button id="ai">✨ AI 첨삭</button>
      <button id="next">다음 문제 →</button>
    </div>
    <div id="result"></div>
  </div>`;
  $('#hint').onclick = () => { $('#result').innerHTML = `<div class="result msg">이 표현을 써 보세요: ${keyHtml(s)}</div>`; };
  $('#check').onclick = () => {
    const v = $('#ans').value.trim(); if (!v) return;
    const d = diffHtml(s.en, v, s.rd);
    $('#result').innerHTML = `<div class="result"><div class="msg">모범 답안과 비교한 결과예요. 표현이 달라도 뜻이 통하면 괜찮아요 — 필요하면 ✨AI 첨삭을 써 보세요.</div>${d.html}
      ${isCjk() ? `<div class="ex">${jaHtml(s)}</div>` : ''}<div class="key">핵심 표현: ${keyHtml(s)}</div><div><button id="say">▶ 모범 답안 듣기</button></div></div>`;
    $('#say').onclick = () => speak(s.en, rate());
    bump('write');
  };
  $('#ai').onclick = async () => {
    const v = $('#ans').value.trim(); if (!v) return;
    const out = $('#result'); out.innerHTML = '<div class="result msg">AI가 첨삭 중…</div>';
    try {
      const LN = LNAME[LANG()];
      const t = await claude(`한국인 폴리머 연구자가 ${LN} 회화 작문을 연습 중입니다.\n한국어 문장: ${s.ko}\n학습자의 ${LN}: ${v}\n모범 답안: ${s.en}\n\n다음 형식으로 한국어로 간결하게 피드백하세요.\n1) 판정: 의미가 통하는지, 문법/자연스러움 (한 줄)\n2) 교정문: 가장 자연스러운 구어체 ${LN} 한 문장${isJa() ? ' (한자가 있으면 히라가나 읽기도 괄호로)' : ''}\n3) 포인트: 고친 이유 1~2개`, 800);
      out.innerHTML = `<div class="result fb">${esc(t)}</div>`; bump('write');
    } catch (e) { out.innerHTML = `<div class="result err">${esc(e.message)}</div>`; }
  };
  $('#next').onclick = () => { stopAll(); newWrite(); };
}

/* ---------- 표현집 / 복습 ---------- */
const INTERVALS = [0, 1, 3, 7, 14, 30];
function viewPhrase() {
  S.pb = S.pb || 'list';
  view().innerHTML = `<div class="subtabs"><button data-pb="list">📖 표현 목록</button><button data-pb="review">🧠 복습 카드</button></div><div id="pbBody"></div>`;
  document.querySelectorAll('[data-pb]').forEach(b => {
    b.classList.toggle('active', b.dataset.pb === S.pb);
    b.onclick = () => { stopAll(); S.pb = b.dataset.pb; viewPhrase(); };
  });
  S.pb === 'list' ? phraseList() : phraseReview();
}
function phraseList() {
  const sid = sidNow();
  const list = scenarios().filter(s => sid === 'all' || s.id === sid);
  $('#pbBody').innerHTML = list.map(sc => `<div class="card"><h2>${sc.icon || '💬'} ${esc(sc.title)}</h2>
    ${sc.sentences.map((x, i) => `<div class="pb"><div class="t"><div class="pkey"><span class="k">${esc(x.key)}</span>${keyMean(x) ? ` <span class="kmean">= ${esc(keyMean(x))}</span>` : ''}</div><div class="pen">${jaHtml(x)}</div><div class="pko">${esc(x.ko)}</div></div><button class="small" data-say="${esc(sc.id)}:${i}">▶</button></div>`).join('')}</div>`).join('');
  document.querySelectorAll('[data-say]').forEach(b => b.onclick = () => {
    const [id, i] = b.dataset.say.split(':'); speak(list.find(s => s.id === id).sentences[+i].en, rate());
  });
}
const RF = [['all', '전체'], ['unknown', '모르는 것'], ['known', '아는 것']];
function phraseReview() {
  const cards = store.get('cards', {});
  const all = pool();
  const knownN = all.filter(p => (cards[p.en]?.box ?? 0) > 0).length;
  const pct = all.length ? Math.round(knownN / all.length * 100) : 0;
  if (!S.rq) {
    const now = Date.now(), rf = S.rf || 'all';
    S.rq = (rf === 'all' ? all.filter(p => !cards[p.en] || cards[p.en].due <= now)
      : all.filter(p => ((cards[p.en]?.box ?? 0) > 0) === (rf === 'known')))
      .sort((a, b) => (cards[a.en]?.due ?? 0) - (cards[b.en]?.due ?? 0));
    S.ri = 0;
  }
  const body = $('#pbBody');
  const statHtml = `<div class="card"><div class="msg">아는 표현 ${knownN} / ${all.length}개 (${pct}%)</div>
    <div class="vchips">${RF.map(([v, l]) => `<button class="${(S.rf || 'all') === v ? 'on' : ''}" data-rf="${v}">${l}</button>`).join('')}</div></div>`;
  if (!S.rq.length) {
    const msg = (S.rf || 'all') === 'unknown' ? '🎉 모르는 표현을 모두 익혔어요!' : (S.rf === 'known' ? '아직 아는 표현이 없어요' : '🎉 오늘 복습할 카드를 모두 끝냈어요!');
    body.innerHTML = statHtml + `<div class="card"><h2>${msg}</h2><div class="msg">내일 다시 오거나 다른 상황을 선택해 보세요.</div></div>`;
    document.querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { S.rf = b.dataset.rf; S.rq = null; phraseReview(); });
    return;
  }
  S.ri = Math.min(Math.max(S.ri, 0), S.rq.length - 1);
  const c = S.rq[S.ri];
  body.innerHTML = statHtml + `<div class="card"><div class="meta">카드 ${S.ri + 1} / ${S.rq.length} · ${esc(c.sc)}</div>
    <div class="row" style="margin:6px 0"><button id="prev" class="small" ${S.ri === 0 ? 'disabled' : ''}>◀ 이전</button><button id="next" class="small" ${S.ri === S.rq.length - 1 ? 'disabled' : ''}>다음 ▶</button></div>
    <div class="msg">영어로 먼저 소리 내어 말해 본 뒤 정답을 확인하세요.</div>
    <div class="ko big">${esc(c.ko)}</div>
    <div id="ansBox"><button id="show" class="primary">정답 보기</button></div></div>`;
  document.querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { S.rf = b.dataset.rf; S.rq = null; phraseReview(); });
  $('#prev').onclick = () => { S.ri--; phraseReview(); };
  $('#next').onclick = () => { S.ri++; phraseReview(); };
  $('#show').onclick = () => {
    $('#ansBox').innerHTML = `<div class="en">${jaHtml(c)}</div><div class="key">핵심 표현: ${keyHtml(c)}</div>
      <div class="row"><button id="say">▶ 듣기</button><button id="bad">😵 몰랐어요</button><button id="good" class="primary">🙂 알았어요</button></div>`;
    speak(c.en, rate());
    $('#say').onclick = () => speak(c.en, rate());
    const mark = ok => {
      const cs = store.get('cards', {}); const box = ok ? Math.min((cs[c.en]?.box ?? 0) + 1, INTERVALS.length - 1) : 0;
      cs[c.en] = { box, due: ok ? Date.now() + INTERVALS[box] * 86400000 : Date.now() + 10 * 60000, u: Date.now() };
      store.set('cards', cs);
      if (S.ri < S.rq.length - 1) S.ri++; else S.rq = null;
      phraseReview();
    };
    $('#good').onclick = () => mark(true); $('#bad').onclick = () => mark(false);
  };
}

/* ---------- AI 시나리오 생성 ---------- */
function viewGen() {
  const custom = store.get('custom', []).filter(c => langOf(c) === LANG());
  view().innerHTML = `
  <div class="card">
    <h2>✨ 내 상황에 맞는 연습 문장 만들기</h2>
    <div class="msg">원하는 상황을 적으면 Claude가 새 시나리오를 만들어 앱에 추가해 줘요.</div>
    <label class="f">상황 / 주제</label>
    <input type="text" id="topic" style="width:100%" placeholder="예: 해외 고객사에 PP 필름 불량(겔) 클레임을 설명하는 상황">
    <div class="grid2">
      <div><label class="f">문장 수</label><select id="cnt" style="width:100%"><option>6</option><option selected>8</option><option>10</option><option>12</option></select></div>
      <div><label class="f">난이도</label><select id="lvl" style="width:100%"><option value="쉬운 (짧고 단순한)">쉬움</option><option value="중간 수준의" selected>보통</option><option value="전문적인 (업무 토론 수준의)">어려움</option></select></div>
    </div>
    <div class="row"><button id="go" class="primary">시나리오 생성</button></div>
    <div id="genOut">${S.genMsg || ''}</div>
  </div>
  <div class="card"><h2>내가 만든 시나리오</h2>
    ${custom.length ? custom.slice().reverse().map(c => `<details class="scdet" ${S.genOpen === c.id ? 'open' : ''}><summary><b>${esc(c.icon || '💬')} ${esc(c.title)}</b> <span class="msg">${c.sentences.length}문장 · 눌러서 문장 보기</span></summary>
      <div class="row" style="margin:8px 0"><button class="small primary" data-prac="${esc(c.id)}">🎤 이 시나리오로 연습</button><button class="small" data-del="${esc(c.id)}">삭제</button></div>
      ${c.sentences.map((x, i) => `<div class="pb"><div class="t"><div class="ex"><b>${jaHtml(x)}</b></div><div class="msg">${esc(x.ko)}</div></div><button class="small" data-gsay="${esc(c.id)}:${i}">▶</button></div>`).join('')}
    </details>`).join('') : '<div class="msg">아직 없어요.</div>'}
  </div>`;
  S.genMsg = ''; S.genOpen = null;
  document.querySelectorAll('[data-gsay]').forEach(b => b.onclick = () => { const [id, i] = b.dataset.gsay.split(':'); const c = store.get('custom', []).find(x => x.id === id); if (c) { stopAll(); speak(c.sentences[+i].en, rate()); } });
  document.querySelectorAll('[data-prac]').forEach(b => b.onclick = () => { store.set(sidKey(), b.dataset.prac); fillScenarioSel(); S.si = resumeIdx(); S.ls = null; S.ws = null; S.rq = null; go('shadow'); });
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (!confirm('이 시나리오를 삭제할까요?')) return;
    store.set('customDeleted', [...store.get('customDeleted', []), b.dataset.del]);
    store.set('custom', store.get('custom', []).filter(c => c.id !== b.dataset.del));
    if (store.get('sid') === b.dataset.del) store.set('sid', 'all'); if (store.get('sidJa') === b.dataset.del) store.set('sidJa', 'all'); if (store.get('sidZh') === b.dataset.del) store.set('sidZh', 'all');
    fillScenarioSel(); viewGen();
  });
  $('#go').onclick = async () => {
    const topic = $('#topic').value.trim(); if (!topic) return;
    const out = $('#genOut'); const btn = $('#go'); btn.disabled = true; out.innerHTML = '<div class="msg">생성 중… (10~20초)</div>';
    try {
      const n = $('#cnt').value, lvl = $('#lvl').value;
      let j = null, lastErr = null;
      for (let k = 0; k < 3 && !j; k++) {   // 모델이 가끔 따옴표 때문에 깨진 JSON 을 줘서 최대 3번 다시 시도
      const ja = isJa(), zh = isZh();
      const t = await claude(zh ? `I am a Korean polymer (polypropylene) researcher and a complete beginner in Chinese (about HSK 3-4 level). Create a spoken-Mandarin practice scenario (simplified Chinese, simple common vocabulary, short sentences) about: "${topic}".
Write ${n} ${lvl} natural sentences that I would really say or hear in this situation (a mix of questions, answers and useful reactions). Each sentence should be 6-18 Chinese characters. Do not use 儿化 (erhua) and do not use Latin letters or digits.
Return ONLY valid JSON, no markdown, in this exact shape (the field name "en" must contain the CHINESE sentence):
{"title":"짧은 한국어 제목","icon":"one emoji","sentences":[{"en":"Chinese sentence in simplified characters","rd":"pinyin with tone marks, ONE syllable per Chinese character, separated by single spaces, no punctuation (use yì/yí and bú/bù tone changes)","ko":"자연스러운 한국어 번역","key":"reusable chunk copied EXACTLY from the Chinese sentence (2-6 characters)","km":"한국어로, key 표현 자체의 짧은 뜻 (예: ~해 주실 수 있나요?)"}]}
Important: inside the JSON string values never use double quotes (use 「」 instead) and no line breaks.` : ja ? `I am a Korean polymer (polypropylene) researcher who travels to Japan on business. Create a spoken-Japanese practice scenario (business Japanese, around JLPT N3-N2 level, polite です・ます and natural keigo) about: "${topic}".
Write ${n} ${lvl} natural sentences that I would really say or hear in this situation (a mix of questions, answers and useful reactions). Each sentence should be 12-40 characters.
Return ONLY valid JSON, no markdown, in this exact shape (the field name "en" must contain the JAPANESE sentence):
{"title":"짧은 한국어 제목","icon":"one emoji","sentences":[{"en":"Japanese sentence","rd":"the whole sentence written only in hiragana (katakana words stay katakana), no kanji","ko":"자연스러운 한국어 번역","key":"reusable chunk copied EXACTLY from the Japanese sentence (3-10 characters)","km":"한국어로, key 표현 자체의 짧은 뜻 (예: ~해 주실 수 있나요?)"}]}
Important: inside the JSON string values never use double quotes (use 「」 or single quotes instead) and no line breaks.` : `I am a Korean polymer (polypropylene) researcher who sometimes travels abroad for work. Create a spoken-English practice scenario about: "${topic}".
Write ${n} ${lvl} natural spoken sentences that I would really say or hear in this situation (a mix of questions, answers and useful reactions). Each sentence should be 6-18 words.
Return ONLY valid JSON, no markdown, in this exact shape:
{"title":"짧은 한국어 제목","icon":"one emoji","sentences":[{"en":"English sentence","ko":"자연스러운 한국어 번역","key":"reusable chunk copied EXACTLY from the English sentence (2-6 words)","km":"한국어로, key 표현 자체의 짧은 뜻 (예: ~해 주실 수 있나요?)"}]}
Important: inside the JSON string values never use double quotes (use single quotes instead) and no line breaks.`, 3000);
        try { j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { lastErr = e; }
      }
      if (!j) throw lastErr || new Error('형식 오류');
      const sentences = (j.sentences || []).filter(x => x.en && x.ko).map(x => ({ en: x.en.trim(), ...((ja || zh) ? { rd: String(x.rd || '').trim() } : {}), ko: x.ko.trim(), km: String(x.km || '').trim(), key: x.key && x.en.includes(x.key) ? x.key : ((ja || zh) ? x.en.slice(0, 6) : x.en.split(' ').slice(0, 3).join(' ')) }));
      if (!sentences.length) throw new Error('문장을 만들지 못했어요. 다시 시도해 주세요.');
      const sc = { id: 'c' + Date.now(), icon: j.icon || '💬', title: j.title || topic.slice(0, 20), ...((ja || zh) ? { lang: LANG() } : {}), sentences };
      store.set('custom', [...store.get('custom', []), sc]);
      store.set(sidKey(), sc.id); fillScenarioSel();
      S.genOpen = sc.id; S.genMsg = `<div class="result"><b>✅ “${esc(sc.title)}” ${sentences.length}문장 추가 완료!</b> 아래 목록에서 문장을 확인하고 바로 연습할 수 있어요.</div>`;
      viewGen(); window.scrollTo(0, document.body.scrollHeight);
    } catch (e) { out.innerHTML = `<div class="result err">${esc(e.message)}</div>`; }
    btn.disabled = false;
  };
}

/* ---------- 설정 ---------- */
function viewSettings() {
  view().innerHTML = `
  ${Cloud.enabled ? `<div class="card"><h2>👤 계정</h2>
    <div>${esc(Cloud.nickname || '로그인됨')}님으로 로그인되어 있어요.</div>
    <div class="msg" id="syncMsg">${Cloud.lastSync ? '마지막 동기화: ' + new Date(Cloud.lastSync).toLocaleTimeString('ko-KR') : '기록은 로그인한 계정에 저장되어 PC와 폰이 함께 쓰여요.'}${Cloud.lastError ? '<br><span class="err">' + esc(Cloud.lastError) + '</span>' : ''}</div>
    <div class="row"><button id="syncNow">지금 동기화</button><button id="logout">로그아웃</button></div>
  </div>` : ''}
  <div class="card"><h2>🎵 인트로 송</h2>
    <label class="chk"><input type="checkbox" id="introOn" ${introOn() ? 'checked' : ''}> 앱을 열 때 가사 화면과 함께 재생</label>
    <label class="chk"><input type="checkbox" id="introDaily" ${introDaily() ? 'checked' : ''}> 하루 첫 방문에만 보여주기</label>
    <div class="row"><button id="introTest">▶ 지금 들어보기</button><button id="introStop">■ 멈추기</button></div>
    <div class="msg">모바일 브라우저는 소리 자동재생을 막는 경우가 있어요. 그땐 가사 화면을 한 번 터치하면 시작돼요. 오른쪽 위 건너뛰기로 바로 달력으로 갈 수 있어요.</div>
  </div>
  <div class="card"><h2>🎤 음성 인식</h2>
    <label class="f">따라말하기: 말이 멈춘 뒤 기다려 주는 시간</label>
    <select id="srPause" style="width:100%">${[[0, '바로 끊기 (브라우저 기본, 약 1초)'], [3, '3초 (기본)'], [6, '6초'], [10, '10초']].map(([v, l]) => `<option value="${v}" ${+store.get('srPause', 3) === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="msg">AI 통화는 침묵해도 끊기지 않아요. 다 말하고 나서 <b>⏹ 말 끝(보내기)</b> 버튼을 누르면 AI가 대답해요. 따라말하기만 위 시간으로 자동 끊겨요.</div>
  </div>
  <div class="card"><h2>🔊 음성</h2>
    ${isCjk() ? `<label class="chk"><input type="checkbox" id="showRd" ${store.get('showRd', true) !== false ? 'checked' : ''}> 한자 위에 ${isZh() ? '병음(拼音)' : '읽는 법(후리가나)'} 보여주기</label>` : ''}
    <label class="f">${isCjk() ? LNAME[LANG()] + ' 목소리' : '영어 목소리 (미국·영국·호주 등 다양하게 들어 보세요)'}</label>
    <select id="voice" style="width:100%"><option value="">자동 선택 (${esc(bestVoice()?.name || '기본')})</option>${vlist(LANG()).map(v => `<option value="${esc(v.name)}" ${v.name === store.get(VKEY[LANG()], '') ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select>
    <div class="row"><button id="test">▶ 미리 듣기</button></div>
    <label class="f">기본 재생 속도</label>${rateSelect('rate')}
  </div>
  <div class="card"><h2>🔑 Claude API (선택)</h2>
    <div class="msg">기본적으로 로그인만 하면 서버에서 제공하는 AI(AI 통화·생성·첨삭)를 키 없이 쓸 수 있어요. 아래에 내 키를 넣으면 그 키로 직접 요청해요. 비워 두는 걸 권장해요.</div>
    <label class="f">API 키</label><input type="password" id="key" style="width:100%" value="${esc(store.get('apiKey', ''))}" placeholder="sk-ant-...">
    <label class="f">모델</label><input type="text" id="model" style="width:100%" value="${esc(store.get('model', 'claude-haiku-5-5'))}">
    <div class="row"><button id="save" class="primary">저장</button><span id="saved" class="msg"></span></div>
  </div>
  <div class="card"><h2>🗂️ 데이터</h2>
    <div class="row"><button id="export">내보내기(JSON)</button><button id="reset">진도 초기화</button></div>
  </div>`;
  bindRate('rate');
  $('#introOn').onchange = e => store.set('intro', e.target.checked);
  $('#introDaily').onchange = e => store.set('introDaily', e.target.checked);
  $('#srPause').onchange = e => store.set('srPause', +e.target.value);
  $('#introTest').onclick = () => showIntroSplash(true);
  $('#introStop').onclick = stopIntro;
  if (Cloud.enabled) {
    $('#syncNow').onclick = async () => { $('#syncMsg').textContent = '동기화 중…'; const ok = await Cloud.sync(); $('#syncMsg').innerHTML = ok ? '동기화 완료 ✓' : '<span class="err">동기화 실패: ' + esc(Cloud.lastError) + '</span>'; };
    $('#logout').onclick = () => { if (confirm('로그아웃할까요?')) Cloud.signOut(); };
  }
  if ($('#showRd')) $('#showRd').onchange = e => store.set('showRd', e.target.checked);
  $('#voice').onchange = e => store.set(VKEY[LANG()], e.target.value);
  $('#test').onclick = () => speak(isJa() ? 'はじめまして。ポリプロピレンのフィルムを研究しています。' : isZh() ? '你好，很高兴认识你。我在研究塑料薄膜。' : 'Nice to meet you. I work on polypropylene film.', rate());
  $('#save').onclick = () => { store.set('apiKey', $('#key').value.trim()); store.set('model', $('#model').value.trim() || 'claude-haiku-5-5'); $('#saved').textContent = '저장됨 ✓'; };
  $('#export').onclick = () => {
    const data = {}; Object.keys(localStorage).filter(k => k.startsWith('ec:') && k !== 'ec:apiKey').forEach(k => data[k] = localStorage.getItem(k));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'english-coach-backup.json'; a.click();
  };
  $('#reset').onclick = () => { if (confirm('점수·복습 카드·연습 기록을 초기화할까요? (직접 만든 시나리오는 유지)')) { ['scores', 'cards', 'stats'].forEach(k => localStorage.removeItem('ec:' + k)); S.rq = null; if (Cloud.enabled) Cloud.resetRemote(); } };
}

/* ---------- 홈 (달력) ---------- */
/* ---------- 홈(함께 쓰는 달력) ---------- */
// 달력·점수판에 보일 사람들: 나(내 기기 기록) + 함께 쓰는 사람들(서버에서 받은 날짜별 횟수)
function homePeople() {
  const meId = Cloud.user && Cloud.user.id;
  const me = { id: meId || 'me', name: (Cloud.enabled && Cloud.nickname) || '나', avatar: Cloud.enabled ? Cloud.avatar : '', stats: store.get('stats', {}), me: true };
  const others = Cloud.enabled ? (S.shared || []).filter(r => r.user_id !== meId).map(r => ({
    id: r.user_id, name: r.nickname || '친구', avatar: (r.avatar_url || '').replace(/^http:\/\//, 'https://'), stats: r.stats || {}, me: false
  })) : [];
  return [me, ...others];
}
const avImg = p => p.avatar
  ? `<img src="${esc(p.avatar)}" alt="" data-i="${esc((p.name || '?').trim().charAt(0))}" referrerpolicy="no-referrer" draggable="false">`
  : `<span class="ini">${esc((p.name || '?').trim().charAt(0))}</span>`;
async function loadShared() {
  if (!Cloud.enabled || S.sharedBusy || (S.sharedAt && Date.now() - S.sharedAt < 30000)) return;
  S.sharedBusy = true;
  try {
    const rows = await Cloud.shared(), j = JSON.stringify(rows);
    S.sharedAt = Date.now();
    if (j !== S.sharedJson) { S.sharedJson = j; S.shared = rows; if (store.get('tab', 'home') === 'home') viewHome(); }
  } catch { /* 오프라인 등: 마지막으로 받은 값을 계속 사용 */ }
  finally { S.sharedBusy = false; }
}
// 언어별 공부 기록: 'L언어' 키가 없는 예전 기록은 영어로 본다
const langDay = (t, lg) => !t ? 0 : Object.keys(t).some(k => /^L(en|ja|zh)$/.test(k)) ? (t['L' + lg] || 0) : dayTotal(legacyFor(t, lg));
// 사람별 언어별 한눈에: 이번 달(달력에 표시된 달) 총 횟수 + 공부한 날 수
const LFLAG = { en: '🇺🇸', ja: '🇯🇵', zh: '🇨🇳' };
function langChips(raw) {
  const { y, m } = S.cal, days = new Date(y, m + 1, 0).getDate();
  return `<div class="plangs">${['en', 'ja', 'zh'].map(lg => {
    let count = 0, cnt = 0;
    for (let d = 1; d <= days; d++) { const n = langDay(raw[today(new Date(y, m, d))], lg); if (n) { count += n; cnt++; } }
    return `<span class="pl ${count ? 'on' : ''}" title="${LNAME[lg]}: 이번 달 ${count}회 · ${cnt}일"><i>${LFLAG[lg]}</i><b>${count}회</b><em>${cnt}일</em></span>`;
  }).join('')}</div>`;
}
function viewHome() {
  if (Cloud.enabled && !S.shared) S.shared = Cloud.sharedCached();
  const people = homePeople(), me = people[0], st = me.stats;
  const now = new Date();
  S.cal = S.cal || { y: now.getFullYear(), m: now.getMonth() };
  S.calSel = S.calSel || today();
  const { y, m } = S.cal;
  const lead = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
  const key = d => today(new Date(y, m, d));
  const sumOf = p => {
    let month = 0;
    for (let d = 1; d <= days; d++) { if (dayTotal(p.stats[key(d)])) month++; }
    return { streak: streakOf(p.stats), month, all: Object.keys(p.stats).filter(k => dayTotal(p.stats[k])).length };
  };
  const sums = people.map(sumOf), mine = sums[0];
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<span class="day blank"></span>');
  for (let d = 1; d <= days; d++) {
    const k = key(d), who = people.filter(p => dayTotal(p.stats[k]));
    const avs = Cloud.enabled && who.length ? `<span class="avs">${who.slice(0, 3).map(avImg).join('')}</span>` : '';
    cells.push(`<button class="day ${who.length ? 'done' : ''} ${avs ? 'hasav' : ''} ${k === today() ? 'today' : ''} ${k === S.calSel ? 'sel' : ''} ${k > today() ? 'future' : ''}" data-d="${k}">${avs}<span class="dn">${d}</span>${dayTotal(st[k]) ? '<span class="chk">✓</span>' : ''}</button>`);
  }
  const KL = { shadow: '따라말하기', listen: '리스닝', write: '영작', call: 'AI 통화', vocab: '단어 퀴즈' };
  const rowOf = p => {
    const lines = ['en', 'ja', 'zh'].map(lg => { const t = statsFor(p.stats, lg)[S.calSel]; return dayTotal(t) ? `<div class="dl">${LFLAG[lg]} <b>${LNAME[lg]}</b> · ${Object.keys(KL).filter(k => t[k]).map(k => `${KL[k]} ${t[k]}회`).join(' · ')}</div>` : ''; }).join('');
    return lines || '<div class="dl msg">기록 없음</div>';
  };
  // 최근 7일 공부량 막대 (이름과 숫자 사이). 화면에 처음 들어왔을 때만 자라나는 애니메이션
  const anim = Date.now() < (S.sparkUntil || 0);
  const sparkOf = p => {
    const w = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = today(d); w.push({ k, n: dayTotal(p.stats[k]), wd: '일월화수목금토'[d.getDay()], t: i === 0 }); }
    const mx = Math.max(5, ...w.map(x => x.n));
    return `<div class="spark ${anim ? 'anim' : ''}" role="img" aria-label="최근 7일 공부량">${w.map((x, j) => `<span class="sb ${x.t ? 't' : ''} ${x.n ? 'on' : ''}" title="${x.k.slice(5)} · ${x.n}회"><i style="height:${x.n ? Math.max(14, Math.round(x.n / mx * 100)) : 0}%;--i:${j}"></i><em>${x.wd}</em></span>`).join('')}</div>`;
  };
  const board = people.length > 1
    ? `<div class="board">${people.map(p => `<div class="pcard ${p.me ? 'mine' : ''}"><span class="pav">${avImg(p)}</span>
        <div class="pmid"><div class="pname">${esc(p.name)}${p.me ? ' (나)' : ''}</div>${langChips(p.stats)}</div></div>`).join('')}</div>`
    : `<div class="homesum">
        <div><b>${mine.streak}</b><span>연속 일수</span></div>
        <div><b>${mine.month}</b><span>이번 달 공부한 날</span></div>
        <div><b>${mine.all}</b><span>전체 공부한 날</span></div>
      </div>${langChips(me.stats)}`;
  view().innerHTML = `  <div class="card">
    ${Cloud.enabled && Cloud.nickname ? `<div class="msg" style="margin-bottom:10px">${esc(Cloud.nickname)}님, 오늘도 한 문장!</div>` : ''}
    ${board}
    <div class="calhead">
      <button id="prevM" class="small">‹</button>
      <h2>${y}년 ${m + 1}월</h2>
      <button id="nextM" class="small">›</button>
      <button id="todayM" class="small">오늘</button>
    </div>
    <div class="cal">
      ${['일', '월', '화', '수', '목', '금', '토'].map((w, i) => `<span class="dow ${i === 0 ? 'sun' : ''}">${w}</span>`).join('')}
      ${cells.join('')}
    </div>
    <div class="daydetail">
      <b>${esc(S.calSel.replace(/-/g, '.'))}</b>
      ${people.length > 1 ? people.map(p => `<div class="drow"><b>${esc(p.name)}</b>${rowOf(p)}</div>`).join('') : rowOf(me)}
    </div>
  </div>`;
  const shift = d => { const t = new Date(y, m + d, 1); S.cal = { y: t.getFullYear(), m: t.getMonth() }; viewHome(); };
  $('#prevM').onclick = () => shift(-1); $('#nextM').onclick = () => shift(1);
  $('#todayM').onclick = () => { S.cal = null; S.calSel = today(); viewHome(); };
  document.querySelectorAll('.day[data-d]').forEach(b => b.onclick = () => { S.calSel = b.dataset.d; viewHome(); });
  // 사진을 못 불러오면 이름 첫 글자로 대체
  document.querySelectorAll('.avs img, .pav img').forEach(im => im.onerror = () => { const s = document.createElement('span'); s.className = 'ini'; s.textContent = im.dataset.i || '?'; im.replaceWith(s); });
  loadShared();
}


/* ---------- AI 통화 (전화 걸어서 영어로 대화) ---------- */
const CALL_TOPICS = [
  { id: 'free', icon: '💬', title: '자유 대화', role: 'a friendly native English speaker chatting casually on the phone' },
  { id: 'trip', icon: '✈️', title: '출장 스몰토크', role: 'a friendly business contact meeting the user on a business trip abroad; small talk about the trip, food, weather, hometown and work' },
  { id: 'cust', icon: '🏭', title: '고객사 미팅 (PP 필름)', role: 'a customer at an overseas film converter; you discuss polypropylene (PP) film quality, delivery schedules and claims with a supplier' },
  { id: 'hotel', icon: '🏨', title: '호텔·공항·식당', role: 'service staff at a hotel front desk, airport counter or restaurant; the user is a traveler' },
  { id: 'mtg', icon: '🎤', title: '업무 보고·회의', role: "a colleague on a conference call who asks the user for a status update on the user's R&D project" }
];
const callSystemEn = role => `You are on a live phone call with a Korean polymer (PP) researcher who is practicing business-trip English. You play: ${role}.
Rules: speak ONLY natural spoken English. No lists, no markdown, no emoji, no stage directions. Use B1-B2 vocabulary. Keep every turn to 2-4 short sentences, in this order:
1) React naturally to what the user just said first (e.g. "Oh, that sounds great!", "Really? I see.") so they feel heard.
2) If the user's sentence had a grammar mistake or sounded unnatural, smoothly say the corrected, natural version of it in your reply, for example "Oh, so you went to Germany last week?" or "You mean, 'I'm looking forward to it', right?". Do it lightly like a friend, without lecturing or saying "mistake" or "wrong". If their sentence was already natural, skip this step and do NOT repeat it back.
3) Then continue the conversation, usually with ONE simple follow-up question.
The user's words come from speech recognition, so interpret garbled words charitably and do not treat likely recognition errors as the user's mistakes. If the user says goodbye, reply with a brief goodbye.`;

const tutorSystemEn = role => `You are a warm, encouraging private English tutor talking with a Korean polymer (PP) researcher who is practicing business-trip English by voice. Topic / situation for practice: ${role}.
The learner may speak English, Korean, or a mix (when they cannot express something in English they will say it in Korean). Their words come from speech recognition (set to English), so do not treat likely recognition errors as their mistakes. IMPORTANT: when they get stuck they may drop in a Korean word or phrase in the middle of an English sentence; the English recognizer then writes it as odd, nonsensical English-looking words (e.g. "nap key" for 납기, "gyeol jeong" style sounds). When part of a sentence looks like nonsense, guess the Korean word they meant from the sounds and the business context (polymer film, delivery, quality, trip), and treat it as a Korean word they could not say in English: give the English word for it.
Reply with ONLY a JSON object, no markdown: {"say":"...","note":"..."}. Inside the strings never use double quotes (use single quotes like 'I look forward to it' instead) and no line breaks except \\n in note.
- "say" = what you SPEAK aloud, in natural English only, 2-3 short sentences, B1-B2 vocabulary: (1) react warmly to what they said; (2) if they spoke Korean or their English had mistakes / sounded unnatural, say the natural English version like: You can say, "..." (skip this if their English was already natural); (3) ask ONE simple follow-up question to keep going. No emoji, no lists.
- "note" = Korean feedback shown on screen only (never spoken), max 3 short lines (keep it brief): first a verdict emoji and phrase (👍 자연스러워요! / 🙂 거의 맞아요 / ✏️ 이렇게 바꿔 보세요 / 🇰🇷→🇬🇧 영어로는), then the corrected English sentence in quotes, then ONE short Korean reason or tip. If their sentence was already perfect, just praise in one line. For your very first greeting turn, note = "".
If they say goodbye, say a brief goodbye in "say".`;

const callSystemJa = role => `You are on a live phone call with a Korean polymer (PP) researcher who is practicing business-trip JAPANESE (about JLPT N3-N2 level). You play: ${role}.
Rules: speak ONLY natural spoken Japanese in polite form (です・ます; use business keigo naturally but keep it understandable). No romaji, no furigana, no lists, no markdown, no emoji, no stage directions. Keep every turn to 2-4 short sentences, in this order:
1) React naturally to what the user just said first (e.g. 「なるほど、そうなんですね」) so they feel heard.
2) If the user's sentence had a grammar mistake or sounded unnatural, smoothly say the corrected, natural version of it in your reply, for example 「ああ、先週ドイツへ行かれたんですね」. Do it lightly like a friend, without lecturing or saying it was wrong. If their sentence was already natural, skip this step and do NOT repeat it back.
3) Then continue the conversation, usually with ONE simple follow-up question.
The user's words come from speech recognition, so interpret garbled words charitably and do not treat likely recognition errors as the user's mistakes. If the user says goodbye, reply with a brief goodbye.`;
const tutorSystemJa = role => `You are a warm, encouraging private Japanese tutor talking with a Korean polymer (PP) researcher who is practicing business-trip Japanese (JLPT N3 and above) by voice. Topic / situation for practice: ${role}.
The learner may speak Japanese, Korean, or a mix (when they cannot express something in Japanese they will say it in Korean). Their words come from speech recognition (set to Japanese), so do not treat likely recognition errors as their mistakes. When part of a sentence looks like nonsense, it may be a Korean word they dropped in: guess the Korean word from the sounds and the business context (polymer film, delivery, quality, trip) and give the Japanese word for it.
Reply with ONLY a JSON object, no markdown: {"say":"...","note":"..."}. Inside the strings never use double quotes (use 「」 or single quotes instead) and no line breaks except \\n in note.
- "say" = what you SPEAK aloud, in natural polite Japanese only (です・ます), 2-3 short sentences: (1) react warmly to what they said; (2) if they spoke Korean or their Japanese had mistakes / sounded unnatural, say the natural Japanese version like: こう言うと自然ですよ、「…」 (skip this if their Japanese was already natural); (3) ask ONE simple follow-up question to keep going. No romaji, no emoji, no lists.
- "note" = Korean feedback shown on screen only (never spoken), max 3 short lines (keep it brief): first a verdict emoji and phrase (👍 자연스러워요! / 🙂 거의 맞아요 / ✏️ 이렇게 바꿔 보세요 / 🇰🇷→🇯🇵 일본어로는), then the corrected Japanese sentence in 「」 followed by its hiragana reading in parentheses if it contains kanji, then ONE short Korean reason or tip. If their sentence was already perfect, just praise in one line. For your very first greeting turn, note = "".
If they say goodbye, say a brief goodbye in "say".`;
const callSystemZh = role => `You are on a live phone call with a Korean polymer (PP) researcher who is a COMPLETE BEGINNER practicing Mandarin Chinese (about HSK 3-4 level). You play: ${role} (the role may be described in English, but you must speak Chinese).
Rules: speak ONLY simple, natural spoken Mandarin in simplified characters, using common HSK 1-4 vocabulary and short sentences. No pinyin, no lists, no markdown, no emoji, no stage directions. Keep every turn to 1-3 short sentences, in this order:
1) React naturally to what the user just said first (e.g. 「是吗，太好了」) so they feel heard.
2) If the user's sentence had a grammar mistake or sounded unnatural, smoothly say the corrected, natural version in your reply, lightly like a friend, without lecturing. If it was already natural, skip this step and do NOT repeat it back.
3) Then continue the conversation, usually with ONE very simple follow-up question.
The user's words come from speech recognition, so interpret garbled words charitably and do not treat likely recognition errors as the user's mistakes. If the user says goodbye, reply with a brief goodbye.`;
const tutorSystemZh = role => `You are a warm, encouraging private Mandarin Chinese tutor talking with a Korean polymer (PP) researcher who is a COMPLETE BEGINNER (about HSK 3-4 level) practicing by voice. Topic / situation for practice: ${role} (the topic may be described in English; you teach Chinese).
The learner may speak Chinese, Korean, or a mix (when they cannot express something in Chinese they will say it in Korean). Their words come from speech recognition (set to Chinese), so do not treat likely recognition errors as their mistakes. When part of a sentence looks like nonsense, it may be a Korean word they dropped in: guess the Korean word from the sounds and context and give the Chinese word for it.
Reply with ONLY a JSON object, no markdown: {"say":"...","note":"..."}. Inside the strings never use double quotes (use 「」 or single quotes instead) and no line breaks except \\n in note.
- "say" = what you SPEAK aloud, in very simple natural Mandarin (simplified characters, HSK 1-4 words, no pinyin), 1-3 short sentences: (1) react warmly to what they said; (2) if they spoke Korean or their Chinese had mistakes / sounded unnatural, say the natural Chinese version like: 可以这样说：「…」 (skip this if their Chinese was already natural); (3) ask ONE simple follow-up question. No emoji, no lists.
- "note" = Korean feedback shown on screen only (never spoken), max 3 short lines: first a verdict emoji and phrase (👍 자연스러워요! / 🙂 거의 맞아요 / ✏️ 이렇게 바꿔 보세요 / 🇰🇷→🇨🇳 중국어로는), then the corrected Chinese sentence in 「」 followed by its pinyin with tone marks in parentheses, then ONE short Korean reason or tip. If their sentence was already perfect, just praise in one line. For your very first greeting turn, note = "".
If they say goodbye, say a brief goodbye in "say".`;
const callSystem = (role, lg) => lg === 'zh' ? callSystemZh(role) : lg === 'ja' ? callSystemJa(role) : callSystemEn(role);
const tutorSystem = (role, lg) => lg === 'zh' ? tutorSystemZh(role) : lg === 'ja' ? tutorSystemJa(role) : tutorSystemEn(role);

async function claudeChat(system, messages, max = 300) { return aiRequest({ system, messages, max }); }
const callApiMsgs = (msgs, mode) => {
  const out = [{ role: 'user', content: '[The phone call just connected. Greet me and open the conversation.]' }];
  for (const m of msgs) { const role = m.r === 'ai' ? 'assistant' : 'user'; const txt = (mode === 'tutor' && m.r === 'ai') ? JSON.stringify({ say: m.t, note: m.n || '' }) : m.t; if (out[out.length - 1].role === role) out[out.length - 1].content += ' ' + txt; else out.push({ role, content: txt }); }
  return out;
};
function saveCall(c) {
  if (!c.msgs.some(m => m.r === 'me')) return;
  const arr = store.get('calls', []); const rec = { id: c.id, ts: c.ts, topic: c.topic, mode: c.mode, lang: c.lang, msgs: c.msgs, summary: c.summary || null };
  const i = arr.findIndex(x => x.id === c.id); if (i >= 0) arr[i] = { ...arr[i], ...rec, summary: rec.summary || arr[i].summary }; else arr.push(rec);
  store.set('calls', arr);
}
const fmtDT = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fmtDur = ms => `${Math.floor(ms / 60000)}분 ${Math.floor(ms / 1000) % 60}초`;

function viewCall() {
  if (S.call && S.call.live) return renderCallLive();
  if (S.callOpen) return renderCallDetail(S.callOpen);
  const calls = store.get('calls', []).filter(c => langOf(c) === LANG()).sort((a, b) => b.ts - a.ts);
  view().innerHTML = `
  <div class="card">
    <h2>📞 AI 통화</h2>
    <div class="msg">AI와 ${LNAME[LANG()]}로 말해 보세요. 과외 방식에서는 막히면 🇰🇷 버튼으로 한국어로 말해도 돼요. AI가 말하면 듣고, 내가 말하고 잠깐 쉬면 AI가 바로 대답해요. 끝내면 대화 기록과 핵심 표현 정리가 저장돼요. (Chrome 권장)</div>
    <label class="f">방식</label>
    <select id="callMode" style="width:100%"><option value="tutor">🧑‍🏫 ${LNAME[LANG()]} 과외 — 리액션 + 잘했는지 확인 + 교정 (한국어로 말해도 알려줘요)</option><option value="phone">📞 자연스러운 대화 — 전화처럼 대화만, 어색한 표현은 슬쩍 고쳐서</option></select>
    <label class="f">상황</label>
    <select id="callTopic" style="width:100%">${CALL_TOPICS.map(t => `<option value="${t.id}">${t.icon} ${esc(t.title)}</option>`).join('')}<option value="custom">✏️ 직접 입력</option></select>
    <input type="text" id="callCustom" style="width:100%;margin-top:8px" placeholder="예: 독일 고객사 구매 담당자, 납기 지연 사과 전화" hidden>
    <div class="row" style="margin-top:12px"><button id="dial" class="primary">📞 전화 걸기</button></div>
  </div>
  <div class="card">
    <h2>통화 기록</h2>
    ${calls.length ? calls.map(c => `<div class="pb"><div class="t"><div><b>${esc((c.topic.icon || '💬') + ' ' + c.topic.title)}</b> · ${{ ja: '🇯🇵 ', zh: '🇨🇳 ' }[c.lang] || ''}${c.mode === 'phone' ? '📞' : '🧑‍🏫'} ${fmtDT(c.ts)} · 내 발화 ${c.msgs.filter(m => m.r === 'me').length}회</div>${c.summary ? `<div class="ex">${esc(c.summary.summary || '')}</div>` : '<div class="msg">요약 전</div>'}</div><button class="small" data-open="${c.id}">보기</button></div>`).join('') : '<div class="msg">아직 통화 기록이 없어요.</div>'}
  </div>`;
  const sel = $('#callTopic'), cu = $('#callCustom');
  sel.onchange = () => { cu.hidden = sel.value !== 'custom'; };
  $('#dial').onclick = () => {
    let topic = CALL_TOPICS.find(t => t.id === sel.value);
    if (sel.value === 'custom') { const v = cu.value.trim(); if (!v) { cu.focus(); return; } topic = { id: 'custom', icon: '✏️', title: v.slice(0, 40), role: v }; }
    startCall(topic, $('#callMode').value);
  };
  view().querySelectorAll('[data-open]').forEach(b => b.onclick = () => { S.callOpen = b.dataset.open; viewCall(); });
}

function startCall(topic, mode) {
  stopAll();
  S.call = { id: 'c' + Date.now().toString(36), ts: Date.now(), topic: { id: topic.id, icon: topic.icon, title: topic.title }, role: topic.role, mode: mode || 'tutor', lang: LANG(), msgs: [], live: true, mute: false, idle: 0, status: 'idle' };
  renderCallLive(); aiTurn();
}
function callStatus(st) {
  const c = S.call; if (!c) return; c.status = st;
  const el = $('#callStat'); if (!el) return;
  const map = { thinking: '🤔 상대가 생각 중…', speaking: '🔊 상대가 말하는 중', listening: '🎤 듣고 있어요 — 다 말하면 ⏹ 말 끝(보내기)를 눌러 주세요', idle: '⏸ 대기 중 — 🎤 버튼을 눌러 말하세요', error: '⚠️ 오류' };
  el.textContent = map[st] || '';
  const mic = $('#callMic'); if (mic) { mic.textContent = st === 'listening' ? '⏹ 말 끝(보내기)' : '🎤 말하기'; mic.classList.toggle('on', st === 'listening'); mic.disabled = st === 'thinking' || st === 'speaking'; }
  const ko = $('#callKo'); if (ko) ko.disabled = st === 'thinking';
}
function callErr(m) { const e = $('#callErr'); if (e) e.innerHTML = `<div class="result err">${esc(m)}</div>`; }
function renderCallLog() {
  const c = S.call, box = $('#callLog'); if (!c || !box) return;
  box.innerHTML = c.msgs.map(m => `<div class="bub ${m.r}">${esc(m.t)}${m.n ? `<div class="note">${esc(m.n)}</div>` : ''}</div>`).join('');
  box.scrollTop = box.scrollHeight;
}
function renderCallLive() {
  const c = S.call;
  view().innerHTML = `
  <div class="card callcard">
    <div class="meta">${esc(c.topic.icon + ' ' + c.topic.title)} · <span id="callTime">0:00</span></div>
    <div id="callStat" class="callstat"></div>
    <div id="callLog" class="calllog"></div>
    <div id="callLive" class="msg"></div>
    <div id="callErr"></div>
    <div class="row">
      <button id="callMic" class="primary">🎤 말하기</button>
      <button id="callKo">🇰🇷 한국어로 말하기</button>
      <button id="callMute">${c.mute ? '🔇 상대 음성 꺼짐' : '🔊 상대 음성 켜짐'}</button>
      <button id="callEnd" class="on">📵 통화 종료</button>
    </div>
    <div class="row"><input type="text" id="callType" style="flex:1" placeholder="마이크가 안 될 땐 영어로 직접 입력 후 Enter" autocomplete="off"><button id="callSend" class="small">보내기</button></div>
  </div>`;
  renderCallLog(); callStatus(c.status);
  const tick = () => { const el = $('#callTime'); if (!c.live || !el) return; const s = Math.floor((Date.now() - c.ts) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; setTimeout(tick, 1000); };
  tick();
  $('#callMic').onclick = () => { if (c.status === 'listening' && rec) { c.send = true; rec.stop(); } else { c.idle = 0; listenTurn(); } };
  $('#callKo').onclick = () => { if (c.status === 'thinking') return; if (c.status === 'listening' && rec) { c.hold = true; rec.stop(); return; } speechSynthesis.cancel(); c.idle = 0; listenTurn('ko-KR'); };
  $('#callMute').onclick = e => { c.mute = !c.mute; e.target.textContent = c.mute ? '🔇 상대 음성 꺼짐' : '🔊 상대 음성 켜짐'; if (c.mute) speechSynthesis.cancel(); };
  const send = () => { const v = $('#callType').value.trim(); if (!v || c.status === 'thinking') return; if (rec) { try { rec.abort(); } catch {} rec = null; } speechSynthesis.cancel(); $('#callType').value = ''; userSaid(v); };
  $('#callSend').onclick = send; $('#callType').onkeydown = e => { if (e.key === 'Enter') send(); };
  $('#callEnd').onclick = endCall;
}
function userSaid(t) {
  const c = S.call; if (!c || !c.live) return;
  const full = ((c.pending || '') + ' ' + (t || '')).trim(); c.pending = ''; if (!full) { callStatus('idle'); return; }   // 앞서 말한 영어/한국어 조각을 합쳐서 한 번에 보냄
  const lv = $('#callLive'); if (lv) lv.textContent = '';
  c.msgs.push({ r: 'me', t: full }); c.idle = 0; saveCall(c); renderCallLog(); aiTurn();
}
async function aiTurn() {
  const c = S.call; if (!c || !c.live) return;
  callStatus('thinking'); callErr('');
  let reply;
  try { reply = (await claudeChat(c.mode === 'tutor' ? tutorSystem(c.role, langOf(c)) : callSystem(c.role, langOf(c)), callApiMsgs(c.msgs, c.mode), c.mode === 'tutor' ? 1000 : 300)).trim(); }
  catch (e) { if (c.live) { callErr(e.message || String(e)); callStatus('idle'); } return; }
  if (!c.live) return;
  let note = '';
  if (c.mode === 'tutor') {
    let j = null;
    try { j = JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1)); } catch {
      // JSON 이 깨졌거나(따옴표 섞임) 길이 제한으로 잘린 경우: 말할 문장과 피드백을 따로 건져냄
      const ms = reply.match(/"say"\s*:\s*"([\s\S]*?)"\s*(?:,\s*"note"|\}|$)/);
      const mn = reply.match(/"note"\s*:\s*"([\s\S]*?)(?:"\s*\}?\s*$|$)/);
      if (ms) j = { say: ms[1].replace(/\\n/g, ' '), note: mn ? mn[1].replace(/\\n/g, '\n').replace(/["\s}]+$/, '') : '' };
    }
    if (j && j.say) { reply = String(j.say).trim(); note = String(j.note || '').trim(); }
  }
  c.msgs.push(note ? { r: 'ai', t: reply, n: note } : { r: 'ai', t: reply }); saveCall(c); renderCallLog();
  if (c.mute) { listenTurn(); return; }
  callStatus('speaking');
  speak(reply, rate(), () => { if (c.live && c.status === 'speaking') listenTurn(); });
}
function listenTurn(lang) {
  const c = S.call; if (!c || !c.live) return;
  if (rec) { try { rec.abort(); } catch {} rec = null; }
  callStatus('listening'); let got = false;
  const pend = () => c.pending ? c.pending + ' ' : '';
  const lv = $('#callLive'); if (lv) lv.textContent = c.pending ? '🗣 ' + c.pending + ' …' : '';
  rec = startRecognition({
    // AI 통화: 침묵으로는 절대 끊지 않고, 내가 '말 끝(보내기)'를 누를 때만 다음으로 넘어간다 (생각할 시간 충분히). 안전장치로 5분만 상한
    lang, resume: true, idleMs: 300000, startMs: 300000, maxMs: 300000,
    onInterim: t => { const e = $('#callLive'); if (e) e.textContent = '🗣 ' + pend() + t; },
    onFinal: t => {
      got = true; if (!c.live) return;
      if (c.hold) { c.hold = false; c.pending = (pend() + t).trim(); listenTurn('ko-KR'); return; }                 // 🇰🇷 버튼: 지금까지 한 영어는 보관하고 한국어를 이어서 듣기
      if (lang === 'ko-KR' && !c.send) { c.pending = (pend() + t).trim(); listenTurn(); return; }                     // 한국어 조각 뒤에 영어가 더 이어질 수 있어 잠깐 더 듣기
      c.send = false; userSaid(t);
    },
    onError: m => { got = true; callErr(m); callStatus('idle'); },
    onEnd: () => { rec = null; setTimeout(() => {
      if (!c.live || got) return;
      if (c.hold) { c.hold = false; listenTurn('ko-KR'); return; }
      if (c.send) { c.send = false; if (c.pending) userSaid(''); else callStatus('idle'); return; }
      if (c.pending) { userSaid(''); return; }                                                                      // 더 말이 없으면 모아 둔 문장을 보냄
      if (++c.idle < 3) listenTurn(lang); else callStatus('idle');
    }, 0); }
  });
  if (!rec) callStatus('idle');
}
async function endCall() {
  const c = S.call; if (!c) return;
  c.live = false; stopAll();
  const said = c.msgs.filter(m => m.r === 'me').length;
  if (!said) { S.call = null; viewCall(); return; }
  c.dur = Date.now() - c.ts; saveCall(c); bump('call');
  S.callOpen = c.id; S.call = null; renderCallDetail(c.id, true);
}
async function makeCallSummary(id) {
  const calls = store.get('calls', []); const c = calls.find(x => x.id === id); if (!c) return;
  const tr = c.msgs.map(m => (m.r === 'ai' ? 'AI: ' : 'ME: ') + m.t + (m.n ? '\nNOTE: ' + m.n.replace(/\n/g, ' ') : '')).join('\n');
  let j0 = null, lastErr = null;
  for (let k = 0; k < 3 && !j0; k++) {
  const t = await claudeChat('You are an English coach for a Korean learner. Output ONLY valid JSON, no markdown. Inside JSON string values never use double quotes (use single quotes instead) and never use line breaks.',
    [{ role: 'user', content: `Below is a phone-practice conversation between a Korean learner (ME) and a partner (AI).
Return JSON exactly like: {"summary":"한국어로 2~3문장 요약","phrases":[{"en":"useful English expression from the call, or a more natural version of what ME tried to say","ko":"한국어 뜻","tip":"한국어 한 줄 설명(쓰임/뉘앙스)"}],"fixes":[{"me":"what ME said (only if it had a real mistake or sounded unnatural)","better":"natural version","why":"한국어 이유"}]}
${c.lang === 'zh' ? "IMPORTANT: this conversation is in MANDARIN CHINESE (learner is a beginner, about HSK 3-4). In phrases and fixes use simplified CHINESE: 'en' / 'me' / 'better' must be Chinese, and add an 'rd' field to each phrase with its pinyin with tone marks (ONE syllable per Chinese character, separated by spaces, no punctuation).\n" : ''}${c.lang === 'ja' ? "IMPORTANT: this conversation is in JAPANESE (learner level JLPT N3). In phrases and fixes use JAPANESE: 'en' / 'me' / 'better' must be Japanese, and add an 'rd' field to each phrase with its hiragana reading.\n" : ''}Lines in ME may be Korean (Hangul): for those, put the natural English expression in phrases. Lines starting with 'NOTE:' are tutor feedback. Give 5-8 phrases and up to 5 fixes (empty array if none).
${tr}` }], 2500);
  try { j0 = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { lastErr = e; }
  }
  if (!j0) throw lastErr || new Error('정리 형식 오류');
  const j = j0;
  const arr = store.get('calls', []); const i = arr.findIndex(x => x.id === id);
  if (i >= 0) { arr[i].summary = { summary: j.summary || '', phrases: j.phrases || [], fixes: j.fixes || [] }; store.set('calls', arr); }
}
function renderCallDetail(id, fresh) {
  const c = store.get('calls', []).find(x => x.id === id);
  if (!c) { S.callOpen = null; viewCall(); return; }
  const sm = c.summary;
  view().innerHTML = `
  <div class="card">
    <div class="row"><button id="back" class="small">← 목록</button></div>
    <h2>${esc((c.topic.icon || '💬') + ' ' + c.topic.title)}</h2>
    <div class="msg">${fmtDT(c.ts)}${c.dur ? ' · ' + fmtDur(c.dur) : ''} · 내 발화 ${c.msgs.filter(m => m.r === 'me').length}회</div>
    <div id="sum">${sm ? '' : '<div class="msg" id="sumMsg">핵심 표현 정리를 만드는 중…</div>'}</div>
  </div>
  <div class="card"><h2>대화 기록</h2>
    <div class="calllog full">${c.msgs.map((m, i) => `<div class="bub ${m.r}">${esc(m.t)}${m.r === 'ai' ? ` <button class="small" data-say="${i}">▶</button>` : ''}${m.n ? `<div class="note">${esc(m.n)}</div>` : ''}</div>`).join('')}</div>
  </div>
  <div class="card"><div class="row"><button id="resum" class="small">🔄 요약 다시 만들기</button><button id="del" class="small">🗑 이 기록 삭제</button></div></div>`;
  $('#back').onclick = () => { S.callOpen = null; viewCall(); };
  view().querySelectorAll('[data-say]').forEach(b => b.onclick = () => speak(c.msgs[+b.dataset.say].t, rate(), null, langOf(c)));
  $('#del').onclick = () => { if (!confirm('이 통화 기록을 삭제할까요?')) return; store.set('calls', store.get('calls', []).filter(x => x.id !== id)); const d = store.get('callsDeleted', []); d.push(id); store.set('callsDeleted', d); S.callOpen = null; viewCall(); };
  const paint = () => {
    const x = store.get('calls', []).find(y => y.id === id)?.summary; if (!x) return;
    $('#sum').innerHTML = `<div class="sumtxt">${esc(x.summary)}</div>
      <h3>🔑 주요 표현</h3>${(x.phrases || []).map((p, i) => `<div class="pb"><div class="t"><div><b>${jaHtml(p)}</b></div><div class="ex">${esc(p.ko || '')}${p.tip ? ' · ' + esc(p.tip) : ''}</div></div><button class="small" data-ph="${i}">▶</button></div>`).join('') || '<div class="msg">없음</div>'}
      ${(x.fixes || []).length ? `<h3>✏️ 이렇게 말하면 더 자연스러워요</h3>${x.fixes.map(f => `<div class="fix"><div class="w-miss">${esc(f.me)}</div><div class="w-ok">${esc(f.better)}</div><div class="msg">${esc(f.why || '')}</div></div>`).join('')}` : ''}`;
    $('#sum').querySelectorAll('[data-ph]').forEach(b => b.onclick = () => speak(x.phrases[+b.dataset.ph].en, rate(), null, langOf(c)));
  };
  const gen = async () => {
    $('#sum').innerHTML = '<div class="msg">핵심 표현 정리를 만드는 중…</div>';
    try { await makeCallSummary(id); paint(); } catch (e) { $('#sum').innerHTML = `<div class="result err">정리를 만들지 못했어요: ${esc(e.message || String(e))}</div>`; }
  };
  $('#resum').onclick = gen;
  if (sm) paint(); else gen();
}

/* ---------- 단어장 (중국어·일본어) ---------- */
const vdata = () => (window['VOCAB_' + LANG().toUpperCase()] || []);
const knownKey = () => isZh() ? 'zhKnown' : 'jaKnown';
const vocabAll = () => vdata().flatMap(g => g.w.map(w => ({ g: g.g, h: w[0], p: w[1], k: w[2] })));
const vocabSel = () => { const a = vocabAll(), g = S.vg || 'all'; return g === 'all' ? a : a.filter(w => w.g === g); };
function viewVocab() {
  if (S.vq) return vocabQuiz();
  const words = vocabSel(), known = new Set(store.get(knownKey(), [])), sel = S.vg || 'all';
  const nk = words.filter(w => known.has(w.h)).length;
  view().innerHTML = `
  <div class="card"><h2>📚 ${LNAME[LANG()]} 단어장 <span class="msg">(${isZh() ? 'HSK 3-4급 기본' : 'N3 이상 출장·업무'} ${vocabAll().length}단어)</span></h2>
    <div class="vchips">${['all', ...vdata().map(g => g.g)].map(g => `<button class="${g === sel ? 'on' : ''}" data-vg="${esc(g)}">${g === 'all' ? '전체' : esc(g)}</button>`).join('')}</div>
    <div class="row" style="margin-top:10px"><label><input type="checkbox" id="vhp" ${S.vhp ? 'checked' : ''}> ${isZh() ? '병음' : '읽는 법'} 가리기</label><label><input type="checkbox" id="vhk" ${S.vhk ? 'checked' : ''}> 뜻 가리기</label></div>
    <div class="row" style="margin-top:10px"><button id="vquiz" class="primary">🎯 퀴즈 시작 (${words.length}단어)</button><span class="msg">외움 ${nk} / ${words.length}</span></div>
    <div class="msg">가린 글자는 눌러서 볼 수 있어요. ▶ 로 발음을 듣고, ☐ 를 눌러 외운 단어를 표시하세요.</div>
  </div>
  <div class="card">${words.map((w, i) => `<div class="pb"><div class="t"><div><b class="vh">${esc(w.h)}</b> <span class="vp ${S.vhp ? 'blur' : ''}">${esc(w.p)}</span></div><div class="msg vk ${S.vhk ? 'blur' : ''}">${esc(w.k)}</div></div><button class="small" data-vsay="${i}">▶</button><button class="small" data-vkn="${i}">${known.has(w.h) ? '✅' : '☐'}</button></div>`).join('')}</div>`;
  view().querySelectorAll('[data-vg]').forEach(b => b.onclick = () => { S.vg = b.dataset.vg; viewVocab(); });
  $('#vhp').onchange = e => { S.vhp = e.target.checked; viewVocab(); };
  $('#vhk').onchange = e => { S.vhk = e.target.checked; viewVocab(); };
  view().querySelectorAll('.vp.blur,.vk.blur').forEach(e => e.onclick = () => e.classList.remove('blur'));
  view().querySelectorAll('[data-vsay]').forEach(b => b.onclick = () => speak(words[+b.dataset.vsay].h, 0.85, null, LANG()));
  view().querySelectorAll('[data-vkn]').forEach(b => b.onclick = () => {
    const h = words[+b.dataset.vkn].h, k = new Set(store.get(knownKey(), [])); k.has(h) ? k.delete(h) : k.add(h);
    store.set(knownKey(), [...k]); b.textContent = k.has(h) ? '✅' : '☐';
  });
  $('#vquiz').onclick = () => { if (words.length < 4) return; S.vq = { score: 0, n: 0 }; nextVocab(); };
}
function nextVocab() {
  const words = vocabSel(), known = new Set(store.get(knownKey(), []));
  const unk = words.filter(w => !known.has(w.h)), src = unk.length ? unk : words;
  const w = src[Math.floor(Math.random() * src.length)];
  const opts = [w]; while (opts.length < 4) { const o = vocabAll()[Math.floor(Math.random() * vocabAll().length)]; if (!opts.some(x => x.h === o.h || x.k === o.k)) opts.push(o); }
  opts.sort(() => Math.random() - 0.5);
  S.vq.cur = { w, opts, done: false };
  vocabQuiz(); speak(w.h, 0.85, null, LANG());
}
function vocabQuiz() {
  const q = S.vq, { w, opts, done } = q.cur;
  view().innerHTML = `
  <div class="card"><h2>🎯 단어 퀴즈 <span class="msg">${q.score} / ${q.n} 정답</span></h2>
    <div style="text-align:center;margin:10px 0"><div class="vbig">${esc(w.h)}</div><div class="msg vp">${esc(w.p)}</div><button id="vq-say" class="small">▶ 다시 듣기</button></div>
    <div class="vopts">${opts.map((o, i) => `<button data-o="${i}" class="vopt ${done ? (o.h === w.h ? 'ok' : (q.pick === i ? 'bad' : '')) : ''}" ${done ? 'disabled' : ''}>${esc(o.k)}</button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button id="vq-next" class="primary" ${done ? '' : 'disabled'}>다음 →</button><button id="vq-end">그만하기</button></div>
  </div>`;
  $('#vq-say').onclick = () => speak(w.h, 0.85, null, LANG());
  view().querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
    const i = +b.dataset.o, ok = opts[i].h === w.h, k = new Set(store.get(knownKey(), []));
    q.n++; q.pick = i; q.cur.done = true; if (ok) { q.score++; k.add(w.h); } else k.delete(w.h);
    store.set(knownKey(), [...k]); bump('vocab'); vocabQuiz();
  });
  $('#vq-next').onclick = nextVocab;
  $('#vq-end').onclick = () => { S.vq = null; viewVocab(); };
}

const VIEWS = { home: viewHome, shadow: viewShadow, listen: () => viewListen(true), write: viewWrite, phrase: viewPhrase, vocab: viewVocab, gen: viewGen, settings: viewSettings, call: viewCall };
function go(tab) {
  if (tabHidden(tab)) tab = 'shadow';
  if (tab === 'home') S.sparkUntil = Date.now() + 1500;   // 홈에 들어왔을 때만 막대 애니메이션
  if (tab === 'call' && S.call && S.call.live) return;   // 통화 중 탭을 다시 눌러도 끊기지 않게
  stopAll();
  if (tab === 'shadow' && (S.si == null || store.get('tab', 'shadow') !== 'shadow')) S.si = resumeIdx();
  store.set('tab', tab);
  $('.scenario').hidden = tab === 'home' || tab === 'call' || tab === 'vocab';
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'listen') { S.ls = null; newListen(true); } else VIEWS[tab]();
  window.scrollTo(0, 0);
}
function fillScenarioSel() {
  const sel = $('#scenarioSel'); const cur = sidNow();
  sel.innerHTML = `<option value="all">전체 섞어서</option>` + scenarios().map(s => `<option value="${esc(s.id)}" ${s.id === cur ? 'selected' : ''}>${esc(s.icon || '💬')} ${esc(s.title)}</option>`).join('');
  sel.value = cur;
}
$('#scenarioSel').onchange = e => { store.set(sidKey(), e.target.value); S.si = resumeIdx(); S.ls = null; S.ws = null; S.rq = null; go(store.get('tab', 'shadow')); };
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => go(b.dataset.tab));
fillScenarioSel();
// ---------- 언어 전환 (영어 ⇄ 일본어) ----------
const JA_HIDDEN = ['listen', 'write'];   // 일본어·중국어 모드에서는 리스닝·영작 탭을 숨김
const tabHidden = t => (isCjk() && JA_HIDDEN.includes(t)) || (t === 'vocab' && !isZh() && !isJa());   // 단어장은 일본어·중국어 모드에서만
const LBTN = { en: '🇺🇸<span> English</span>', ja: '🇯🇵<span> 日本語</span>', zh: '🇨🇳<span> 中文</span>' };
function renderLangBtn() {
  const b = $('#langBtn'); if (b) b.innerHTML = LBTN[LANG()];
  document.querySelectorAll('nav [data-tab]').forEach(n => { n.hidden = tabHidden(n.dataset.tab); });
}
function setLang(l) {
  stopAll(); store.set('lang', l);
  S.ls = null; S.ws = null; S.callOpen = null; S.si = null; S.vg = null; S.vq = null; S.rq = null;
  fillScenarioSel(); S.si = resumeIdx(); renderLangBtn();
  go(store.get('tab', 'home'));
}
$('#langBtn').onclick = () => setLang({ en: 'ja', ja: 'zh', zh: 'en' }[LANG()]);
renderLangBtn();
// ---------- 오른쪽 위: 로그인됨 표시 + 로그아웃 ----------
function renderMe() {
  const wrap = $('#meWrap'), btn = $('#me'), menu = $('#meMenu');
  if (!Cloud.enabled) { wrap.hidden = true; return; }
  const name = Cloud.nickname || '로그인됨', av = Cloud.avatar;
  btn.innerHTML = (av ? `<img src="${esc(av)}" alt="" referrerpolicy="no-referrer" draggable="false">` : `<span class="ini">${esc(name.trim().charAt(0) || '👤')}</span>`)
    + '<span class="dot"></span><span class="nm">' + esc(name) + '</span>';
  const im = btn.querySelector('img');
  if (im) im.onerror = () => { im.outerHTML = `<span class="ini">${esc(name.trim().charAt(0) || '👤')}</span>`; };
  menu.innerHTML = `<div class="who"><b>${esc(name)}</b>님<br><span class="on">● 로그인됨</span></div><button id="meOut" class="small">로그아웃</button>`;
  $('#meOut').onclick = () => { menu.hidden = true; if (confirm('로그아웃할까요?')) Cloud.signOut(); };
  btn.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); };
  wrap.hidden = false;
}
document.addEventListener('click', e => { const m = $('#meMenu'); if (m && !m.hidden && !e.target.closest('#meWrap')) { m.hidden = true; $('#me').setAttribute('aria-expanded', 'false'); } });
// 호스팅(Netlify 무료 플랜)이 오른쪽 아래에 붙이는 배지에 하단 탭이 가려지지 않도록,
// 배지가 있으면 그 높이만큼 탭바를 위로 올림 (다른 곳에 올리면 배지가 없어 자동으로 0)
(function watchHostBadge() {
  const set = () => { const f = document.getElementById('nl-badge-frame'); document.body.style.setProperty('--nlb', (f ? Math.ceil(f.getBoundingClientRect().height) : 0) + 'px'); };
  set(); let n = 0; const t = setInterval(() => { set(); if (++n > 20) clearInterval(t); }, 500);
  window.addEventListener('resize', set);
})();
// ---------- 시작: 로그인 확인 후 홈(달력)으로 ----------
let started = false;
function startApp() {
  if (started) return; started = true;
  document.body.classList.remove('gated'); $('#gate').hidden = true;
  fillScenarioSel(); renderMe(); go('home');
  if (introDue()) showIntroSplash();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (Cloud.enabled) {
    Cloud.onChange = () => { renderMe(); if (store.get('tab', 'home') === 'home') viewHome(); };
    Cloud.sync();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      // 앱을 다시 열 때: 내 기록 동기화 후, 함께 쓰는 사람의 최신 기록도 받아옴
      Cloud.sync().then(() => { S.sharedAt = 0; if (store.get('tab', 'home') === 'home') viewHome(); });
    });
  }
}
function showGate(st) {
  document.body.classList.add('gated');
  const g = $('#gate'); g.hidden = false;
  const name = esc(Cloud.nickname || '');
  const logout = `<button id="gLogout" class="linkbtn">다른 계정으로 로그인 / 로그아웃</button>`;
  if (st.status === 'signedOut') {
    g.innerHTML = `<div class="gatecard"><div class="gatelogo">🗣️</div><h1>심소영작</h1>
      <p>초대받은 분만 사용할 수 있어요.<br>카카오 계정으로 로그인해 주세요.</p>
      <button id="kakao" class="kakao"><span>💬</span> 카카오로 시작하기</button><div class="msg err" id="gmsg"></div></div>`;
    $('#kakao').onclick = async () => { try { await Cloud.signIn(); } catch (e) { $('#gmsg').textContent = '로그인을 시작하지 못했어요: ' + e.message; } };
  } else if (st.status === 'pending') {
    g.innerHTML = `<div class="gatecard"><div class="gatelogo">⏳</div><h1>승인을 기다리고 있어요</h1>
      <p>${name ? name + '님, ' : ''}로그인은 완료되었어요.<br>관리자가 승인하면 바로 사용할 수 있어요.</p>
      <button id="gRecheck" class="primary">승인 확인</button><div class="msg" id="gmsg"></div>${logout}</div>`;
    $('#gRecheck').onclick = async () => { $('#gmsg').textContent = '확인 중…'; const s2 = await Cloud.checkApproval(); if (s2.status === 'ready') startApp(); else if (s2.status === 'pending') $('#gmsg').textContent = '아직 승인되지 않았어요.'; else showGate(s2); };
    $('#gLogout').onclick = () => Cloud.signOut();
  } else {
    g.innerHTML = `<div class="gatecard"><div class="gatelogo">⚠️</div><h1>연결에 문제가 있어요</h1>
      <p class="err">${esc(st.message || '알 수 없는 오류')}</p>
      <button id="gRetry" class="primary">다시 시도</button>${logout}</div>`;
    $('#gRetry').onclick = () => location.reload();
    $('#gLogout').onclick = () => Cloud.signOut();
  }
}
(async () => {
  const st = await Cloud.init();
  if (st.status === 'local' || st.status === 'ready') startApp(); else showGate(st);
})();
})();
