/* 센서 로그: 페달·단체 화면·경기 화면에 붙인 센서가 보낸 값을 그대로 적어 둬요. 숫자가 이상했을 때 나중에 까닭을 찾으려고요.
   - 타는 동안은 이 기기에만 적고(10초마다 저장), 다 타고 쉴 때 기록장의 센서 로그 파일로 한 번 보내요. 화면에는 아무것도 안 나와요.
   - 못 보낸 로그(인터넷 끊김, 페이지 닫힘, 옛 기록장)는 기기에 남겨 뒀다가 다음에 페달이나 단체 화면을 열 때 보내요.
   - 훈련 기록 저장과는 따로 움직여요. 여기서 무슨 일이 나도 타기와 기록 저장은 그대로예요.
   적는 법 (읽는 도구: tools/read-senslog.js). 숫자는 모두 36진수, 낱말마다 맨 앞은 앞 낱말 뒤로 지난 시간(1/100초)
     <시간>A@<누적 바퀴>.<시각>   센서 A의 첫 신호 (시각은 1/1024초)
     <시간>A<바퀴>.<시각>         앞 신호보다 늘어난 만큼 · <시간>A*3  그대로인 신호 3번 · <시간>A~<rpm>  스마트 로라
     뒤에 :<W> 파워 · <시간>=<rpm> 화면에 나온 케이던스
     <시간>!C센서 연결 !D센서 끊김 !H 화면 가림 !V 화면 다시 봄 !B 시작 !P 일시정지 !E 종료 !G 경기 출발 !F 경기 끝 !X 로그 끝 */
(function () {
  'use strict';
  const DS = window.Daese, T = DS && DS.team;
  const PART = 40000, PARTS = 6, KEEP = 60, KEEP_CH = 2500000, REAL = 10, IDLE = 60;   // 한 칸 글자 수 · 한 번 타기에 칸 수 · 기기에 두는 수와 글자 수 · 이만큼 밟아야 남겨요 · 이만큼 쉬면 끝
  const OLD = 'daese_senlog_wait';   // 기록장이 아직 옛 판이면 한 시간 뒤에 다시 물어봐요
  const off = { on: false, app: '', rx() {}, ev() {}, all() {}, cad() {}, end() {}, flush() {}, stat: () => ({}) };
  if (!DS || !T || !T.api || !window.indexedDB || /[?&]demo\b/.test(location.search)) { window.DaeseSenLog = off; return; }
  const now = () => performance.now(), b36 = n => Math.round(n).toString(36);
  const guard = f => function () { try { return f.apply(null, arguments); } catch (e) {} };   // 로그가 잘못돼도 타기는 그대로
  const logs = new Map();
  let pedalAt = -1e9, recOn = false, busy = false, sent = 0;

  // ---------- 기기에 두기 ----------
  let dbP = null;
  const db = () => dbP || (dbP = new Promise((ok, no) => {
    const r = indexedDB.open(T.ns('daese_senlog'), 1);
    r.onupgradeneeded = () => r.result.createObjectStore('log', { keyPath: 'k' });
    r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error);
  }).catch(e => { dbP = null; throw e; }));
  const act = (mode, f) => db().then(d => new Promise((ok, no) => { const t = d.transaction('log', mode), q = f(t.objectStore('log')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }));
  const put = o => act('readwrite', s => s.put(o)).catch(() => {});

  // ---------- 적기 ----------
  function fresh(key) {
    const L = { key, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), part: 1, buf: [], len: 0, dev: [], t: now(), from: Date.now(), t0: now(), pedal: 0, spin: 0, tick: 0, cad: -1, rec: false, kid: '', saved: now(), full: false };
    logs.set(key, L); return L;
  }
  const get = key => logs.get(key) || fresh(key);
  function word(L, s, t) {
    if (L.full) return;
    const at = t == null ? now() : t, w = b36(Math.max(0, at - L.t) / 10) + s; L.t += Math.round(Math.max(0, at - L.t) / 10) * 10;
    L.buf.push(w); L.len += w.length + 1;
  }
  const same = (L, d) => { if (!d.n) return; const n = d.n; d.n = 0; word(L, d.c + (n > 1 ? '*' + b36(n) : ''), d.nt); };   // 그대로인 신호는 모아서 한 번만
  const calm = L => L.dev.forEach(d => same(L, d));
  function dev(L, name, kind) {
    let d = L.dev.find(x => x.name === name); if (d) { if (kind) d.kind = kind; return d; }
    d = { name, kind: kind || '', c: String.fromCharCode(65 + Math.min(25, L.dev.length)), p: null, n: 0, nt: 0, w: null }; L.dev.push(d); return d;
  }
  /** 센서 신호 하나. key 줄, kid 이니셜, name 센서 이름, kind 종류, v { crank: {revs, time}, cad, w } */
  function rx(key, kid, name, kind, v) {
    let L = get(key);
    if (L.len > PART) L = roll(L);
    kid = /^[A-Z가-힣ㄱ-ㅎ]{1,6}$/.test(kid || '') ? kid : '';   // 이니셜 없이 타기('-')는 빈칸으로
    if (kid && kid !== L.kid) { if (L.kid && L.pedal >= REAL && !L.rec) { close(L); L = fresh(key); } L.kid = kid; }
    const d = dev(L, name || '센서', kind), c = v.crank, w = v.w == null || !(v.w > -3000) ? null : Math.round(v.w), tail = w == null || w === d.w ? '' : ':' + b36(w);
    let s = '';
    if (c) {
      if (!d.p) s = '@' + b36(c.revs) + '.' + b36(c.time);
      else { const r = (c.revs - d.p.revs) & 0xFFFF, m = (c.time - d.p.time) & 0xFFFF; if (r || m) s = b36(r) + '.' + b36(m); }
      d.p = c;
    } else if (v.cad != null) { if (v.cad !== d.v) s = '~' + b36(v.cad * 2); d.v = v.cad; }
    if (w != null) d.w = w;
    if (!s && !tail) { d.n++; d.nt = now(); return; }
    same(L, d); word(L, d.c + s + tail);
  }
  /** 화면에 나온 케이던스 (0.25초마다 불러요. 바뀔 때만 적어요) */
  function cad(key, v, rec) {
    const t = now(), L = logs.get(key); v = Math.round(v) || 0; recOn = !!rec; if (v > 0) pedalAt = t;
    if (!L) return;
    L.rec = !!rec;
    if (v > 0) { L.spin = t; L.pedal += Math.min(1, (t - (L.tick || t)) / 1000); } L.tick = t;
    if (v !== L.cad) { L.cad = v; calm(L); word(L, '=' + b36(v)); }
    if (L.pedal >= REAL) {
      if (!rec && t - L.spin > IDLE * 1000) close(L);
      else if (t - L.saved > 10000) keep(L);
    } else if (L.len > 6000) { const k = L.kid; fresh(key).kid = k; }   // 밟지 않고 붙어만 있던 건 버려요
  }
  function ev(key, c, name) { if (!logs.has(key) && c !== 'C') return; const L = get(key), d = name ? dev(L, name) : null; if (d) { same(L, d); if (c === 'D') { d.p = null; d.v = d.w = null; } } word(L, '!' + c + (d ? d.c : '')); }
  const all = c => logs.forEach(L => { calm(L); word(L, '!' + c); });

  const item = (L, done) => ({ k: L.id + '/' + L.part, id: L.id, part: L.part, app: api.app, kid: L.kid, from: L.from, sec: Math.round((now() - L.t0) / 1000), sen: L.dev.map(d => d.c + ' ' + d.name + (d.kind ? ' (' + d.kind + ')' : '')).join(', ').slice(0, 200), text: 'v1 ' + L.buf.join(' '), at: Date.now(), done: done ? 1 : 0, n: 0 });
  function keep(L) { L.saved = now(); if (L.buf.length) put(item(L, false)); }
  function close(L) { calm(L); word(L, '!X'); L.full = false; if (logs.get(L.key) === L) logs.delete(L.key); if (L.pedal >= REAL) { const o = item(L, true); put(o).then(trim); setTimeout(pump, 16000); } }
  /** 한 칸이 차면 다음 칸으로 이어 적어요 */
  function roll(L) {
    if (L.full) return L;
    if (L.pedal < REAL || L.part >= PARTS) { if (L.part >= PARTS) { word(L, '!X'); keep(L); L.full = true; } else { const k = L.kid; L = fresh(L.key); L.kid = k; } return L; }
    calm(L); put(item(L, true));
    Object.assign(L, { part: L.part + 1, buf: [], len: 0, from: Date.now(), t0: now(), t: now(), cad: -1 }); L.dev.forEach(d => { d.p = null; d.v = d.w = null; });
    return L;
  }
  const end = key => [...logs.values()].forEach(L => { if (key == null || L.key === key) close(L); });
  const flush = () => logs.forEach(L => { calm(L); if (L.pedal >= REAL) keep(L); });
  /** 기기에 너무 쌓이지 않게 오래된 것부터 지워요 */
  async function trim() {
    try {
      const a = (await act('readonly', s => s.getAll())).sort((x, y) => y.at - x.at); let ch = 0;
      const old = a.filter((o, i) => (ch += o.text.length) > KEEP_CH || i >= KEEP);
      if (old.length) await act('readwrite', s => { old.forEach(o => s.delete(o.k)); });
    } catch (e) {}
  }

  // ---------- 보내기: 아무도 안 타고 쉴 때만, 하나씩 ----------
  const quiet = () => !recOn && now() - pedalAt > 15000;
  async function pump() {
    if (busy || !quiet() || navigator.onLine === false || !DS.code()) return;
    let wait = 0; try { wait = +localStorage.getItem(OLD) || 0; } catch (e) {} if (Date.now() < wait) return;
    busy = true;
    try {
      const mine = new Set([...logs.values()].map(L => L.id));
      // 끝난 것과, 페이지가 닫혀서 3분 넘게 안 바뀐 것
      const todo = (await act('readonly', s => s.getAll())).filter(o => o.done || (!mine.has(o.id) && Date.now() - o.at > 180000)).sort((a, b) => a.from - b.from);
      for (const o of todo) {
        if (!quiet()) break;
        let j = null;
        const stop = typeof AbortController === 'function' ? new AbortController() : null, tm = stop && setTimeout(() => stop.abort(), 40000);
        try { j = await (await fetch(T.api, { method: 'POST', signal: stop ? stop.signal : undefined, body: JSON.stringify({ action: 'log', code: DS.code(), id: o.id, part: o.part, app: o.app, rider: o.kid, at: new Date(o.from).toISOString(), sec: o.sec, sen: o.sen, dev: navigator.userAgent.slice(0, 200), text: o.text }) })).json(); } catch (e) {} finally { clearTimeout(tm); }
        if (j && j.ok) { sent++; await act('readwrite', s => s.delete(o.k)); continue; }
        if (j && j.error === 'action') { try { localStorage.setItem(OLD, String(Date.now() + 3600000)); } catch (e) {} break; }
        if (j && j.error === 'logBad') { await act('readwrite', s => s.delete(o.k)); continue; }
        break;   // 인터넷이 끊겼거나 기록장이 바쁘면 다음에 다시
      }
    } catch (e) {} finally { busy = false; }
  }

  const api = { on: true, app: '', rx: guard(rx), ev: guard(ev), all: guard(all), cad: guard(cad), end: guard(end), flush: guard(flush), pump, stat: () => ({ open: [...logs.values()].map(L => ({ key: L.key, kid: L.kid, len: L.len, part: L.part, pedal: L.pedal })), sent }) };
  window.DaeseSenLog = api;
  document.addEventListener('visibilitychange', () => { const h = document.visibilityState === 'hidden'; api.all(h ? 'H' : 'V'); if (h) api.flush(); });
  window.addEventListener('pagehide', () => api.flush());
  setTimeout(() => { trim(); pump(); }, 8000); setInterval(pump, 60000);
})();
