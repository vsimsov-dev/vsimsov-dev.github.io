// 카카오 로그인(Supabase) + 연습 기록 동기화
(() => {
'use strict';
const cfg = window.APP_CONFIG || {};
const KEYS = ['stats', 'scores', 'cards', 'custom', 'customDeleted', 'calls', 'callsDeleted'];   // 서버와 동기화하는 항목
const L = k => { try { return JSON.parse(localStorage.getItem('ec:' + k)); } catch { return null; } };
const W = (k, v) => localStorage.setItem('ec:' + k, JSON.stringify(v));

let sb = null, user = null, nickname = '', timer = null, busy = false, again = false;

/* 두 기기의 기록을 합치는 규칙 */
function mergeData(a, b) {
  a = a || {}; b = b || {};
  const out = { stats: {}, scores: {}, cards: {} };
  for (const src of [a.stats || {}, b.stats || {}])
    for (const d in src) { const o = out.stats[d] || (out.stats[d] = {}); for (const k in src[d]) o[k] = Math.max(o[k] || 0, src[d][k] || 0); }
  for (const src of [a.scores || {}, b.scores || {}])
    for (const k in src) out.scores[k] = Math.max(out.scores[k] ?? 0, src[k] ?? 0);
  for (const src of [a.cards || {}, b.cards || {}])
    for (const k in src) {
      const cur = out.cards[k], n = src[k];
      if (!cur || (n.u || 0) > (cur.u || 0) || ((n.u || 0) === (cur.u || 0) && (n.box || 0) > (cur.box || 0))) out.cards[k] = n;
    }
  const del = new Set([...(a.customDeleted || []), ...(b.customDeleted || [])]);
  out.customDeleted = [...del];
  const cm = new Map();
  for (const c of [...(b.custom || []), ...(a.custom || [])]) if (c && c.id && !del.has(c.id)) cm.set(c.id, c);
  out.custom = [...cm.values()];
  const cdel = new Set([...(a.callsDeleted || []), ...(b.callsDeleted || [])]); out.callsDeleted = [...cdel];
  const cl = new Map();
  for (const c of [...(a.calls || []), ...(b.calls || [])]) {
    if (!c || !c.id || cdel.has(c.id)) continue;
    const o = cl.get(c.id), n = (c.msgs || []).length, on = o ? (o.msgs || []).length : -1;
    if (!o || n > on || (n === on && c.summary && !o.summary)) cl.set(c.id, c);
  }
  out.calls = [...cl.values()].sort((x, y) => x.ts - y.ts);
  return out;
}
const gather = () => ({ stats: L('stats') || {}, scores: L('scores') || {}, cards: L('cards') || {}, custom: L('custom') || [], customDeleted: L('customDeleted') || [], calls: L('calls') || [], callsDeleted: L('callsDeleted') || [] });
const scatter = m => KEYS.forEach(k => W(k, m[k]));
const metaName = u => (u && u.user_metadata && (u.user_metadata.name || u.user_metadata.nickname || u.user_metadata.preferred_username || u.user_metadata.full_name)) || '';

const Cloud = {
  keys: KEYS,
  enabled: !!(cfg.SUPABASE_URL && cfg.SUPABASE_KEY && window.supabase && window.supabase.createClient),
  lastSync: 0, lastError: '', onChange: null,
  _merge: mergeData,
  get user() { return user; },
  // 오프라인으로 들어온 경우(user 없음)에만 저장해 둔 값을 사용
  get nickname() { return nickname || (user ? '' : localStorage.getItem('ec:nick') || ''); },
  // 카카오 프로필 사진 (카카오가 http 주소를 주므로 https 로 바꿔서 사용)
  get avatar() {
    if (!user) return localStorage.getItem('ec:avatar') || '';
    const m = user.user_metadata || {};
    return (m.avatar_url || m.picture || '').replace(/^http:\/\//, 'https://');
  },

  functionUrl(name) { return cfg.SUPABASE_URL + '/functions/v1/' + name; },
  get publicKey() { return cfg.SUPABASE_KEY; },
  async accessToken() { if (!sb) return ''; try { const { data: { session } } = await sb.auth.getSession(); return (session && session.access_token) || ''; } catch { return ''; } },

  async init() {
    if (!this.enabled) return { status: 'local' };
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
    let session = null;
    try { ({ data: { session } } = await sb.auth.getSession()); } catch { /* 오프라인 등 */ }
    if (!session) {
      // 오프라인이고 직전에 승인된 사용자가 있으면 로컬 기록으로 계속 사용 허용
      if (!navigator.onLine && localStorage.getItem('ec:approvedFor')) return { status: 'ready', offline: true };
      return { status: 'signedOut' };
    }
    user = session.user; nickname = metaName(user);
    return this.checkApproval();
  },

  async checkApproval() {
    if (!sb) return { status: 'local' };
    if (!user) { const { data: { session } } = await sb.auth.getSession(); if (!session) return { status: 'signedOut' }; user = session.user; nickname = metaName(user); }
    try {
      const { data, error } = await sb.from('profiles').select('approved,nickname').eq('id', user.id).maybeSingle();
      if (error) throw error;
      if (data && data.nickname) nickname = data.nickname;
      if (data && data.approved) {
        this._adoptOwner();
        localStorage.setItem('ec:approvedFor', user.id);
        localStorage.setItem('ec:nick', nickname || '');
        localStorage.setItem('ec:avatar', this.avatar);
        this.syncProfile();   // 다른 사용자에게 보일 닉네임·프로필 사진 갱신 (실패해도 무시)
        return { status: 'ready' };
      }
      localStorage.removeItem('ec:approvedFor');
      return { status: 'pending' };
    } catch (e) {
      if (localStorage.getItem('ec:approvedFor') === user.id) return { status: 'ready', offline: true };
      return { status: 'error', message: e.message || String(e) };
    }
  },

  // 같은 브라우저에서 다른 사람이 로그인하면 이전 사람의 기록이 섞이지 않도록 비움
  _adoptOwner() {
    const owner = localStorage.getItem('ec:dataOwner');
    if (owner && owner !== user.id) KEYS.forEach(k => localStorage.removeItem('ec:' + k));
    localStorage.setItem('ec:dataOwner', user.id);
  },

  async signIn() {
    const { error } = await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: location.origin + location.pathname.replace(/[^/]*$/, '') } });   // 하위 경로(GitHub Pages 등)도 지원
    if (error) throw error;
  },
  async signOut() {
    try { await sb.auth.signOut(); } catch { /* 무시 */ }
    ['approvedFor', 'nick', 'avatar', 'shared'].forEach(k => localStorage.removeItem('ec:' + k));
    location.reload();
  },

  async sync() {
    if (!sb || !user) return false;
    if (busy) { again = true; return false; }
    busy = true;
    try {
      const { data, error } = await sb.from('user_data').select('data').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      const before = JSON.stringify(gather());
      const merged = mergeData(gather(), data && data.data);
      scatter(merged);
      const { error: e2 } = await sb.from('user_data').upsert({ user_id: user.id, data: merged, updated_at: new Date().toISOString() });
      if (e2) throw e2;
      this.lastSync = Date.now(); this.lastError = '';
      if (before !== JSON.stringify(gather()) && this.onChange) this.onChange();
      return true;
    } catch (e) {
      this.lastError = e.message || String(e);
      return false;
    } finally {
      busy = false;
      if (again) { again = false; this.schedulePush(); }
    }
  },
  schedulePush() { if (!sb || !user) return; clearTimeout(timer); timer = setTimeout(() => this.sync(), 2000); },

  // 내 닉네임·카카오 프로필 사진을 서버 프로필에 저장 (함께 쓰는 사람에게 보이도록)
  async syncProfile() {
    if (!sb || !user) return;
    try { await sb.rpc('set_my_profile', { p_nickname: nickname || '', p_avatar: this.avatar || '' }); } catch { /* 무시 */ }
  },

  // 승인된 사용자들의 날짜별 연습 횟수 (점수·복습 카드 등은 공유되지 않음)
  async shared() {
    if (!sb || !user) return [];
    const { data, error } = await sb.rpc('get_shared_stats');
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    try { localStorage.setItem('ec:shared', JSON.stringify(rows)); } catch { /* 용량 초과 등 무시 */ }
    return rows;
  },
  sharedCached() { return L('shared') || []; },

  // 진도 초기화: 서버에도 비운 상태를 덮어씀 (직접 만든 시나리오는 유지)
  async resetRemote() {
    if (!sb || !user) return;
    const g = gather(); g.stats = {}; g.scores = {}; g.cards = {};
    const { error } = await sb.from('user_data').upsert({ user_id: user.id, data: g, updated_at: new Date().toISOString() });
    if (error) this.lastError = error.message;
  }
};
window.Cloud = Cloud;
})();
