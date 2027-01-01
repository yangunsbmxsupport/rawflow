/* 페달·단체 화면이 같이 쓰는 타기 계산과 종료 리포트.
   - 센서 신호로 평균·최대, 5초·10초·30초·1분 최고(파워·케이던스)를 구해요.
   - 파워 최고는 파워미터로 잰 진짜 값만 세요 (예상 파워는 안 섞어요). 케이던스 최고는 누구나 나와요.
   - 종료를 누르면 묻는 창과, 끝난 뒤 보여 주는 리포트를 그려요. */
(function () {
  'use strict';
  const D = window.Daese;
  const APP = '미터', SECS = [5, 10, 30, 60], MIN_SAVE = 10;
  const label = s => s < 60 ? s + '초' : '1분';
  const COLS = { p: SECS.map(s => label(s) + ' 최대 파워(W)'), c: SECS.map(s => label(s) + ' 최대 케이던스(rpm)') };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- 회전수 (케이던스·속도 센서) ----------
  // 센서는 누적 회전수와 마지막으로 한 바퀴 돈 시각을 보내요. 둘의 차이로 구하면 중간 신호를 놓쳐도 맞아요
  class RevCalc {
    constructor(crank) { this.crank = crank !== false; this.maxRate = this.crank ? 250 : 2500; this.last = null; this.lastChange = 0; this.lastSeen = -100; this.rate = 0; this.revs = 0; this.time = 0; }
    feed(s, t) {
      this.lastSeen = t;
      const p = this.last; this.last = s;
      if (!p) { this.lastChange = t; return; }
      const dRev = this.crank ? (s.revs - p.revs) & 0xFFFF : (s.revs - p.revs) >>> 0, dT = ((s.time - p.time) & 0xFFFF) / 1024;
      if (dRev <= 0) return;
      // 쉬었다 다시 밟은 첫 바퀴: 쉰 시간까지 한 바퀴로 세면 케이던스가 아주 낮게 나와서, 여기서부터 새로 재요
      const rest = this.crank && this.rate === 0 && t - this.lastChange > 3;
      this.lastChange = t;
      // 바퀴 수만 먼저 오르고 시각은 아직 그대로인 신호: 여기서 기준을 옮기면 그 바퀴를 잃어버려서 다음 값이 절반으로 떨어져요. 시각이 올 때까지 전 기준을 그대로 둬요
      if (dT <= 0) { this.last = rest ? null : p; return; }
      if (rest) return;
      const v = dRev / dT * 60;
      if (v < this.maxRate) { this.rate = v; this.revs += dRev; this.time += dT; }   // 250rpm 넘는 값은 튐이라 버려요
    }
    check(t) { const lim = this.rate > 0 ? Math.max(3, 2.2 * 60 / this.rate) : 3; if (t - this.lastChange > lim) this.rate = 0; }
    /** 지난번 뒤로 돈 바퀴와 그 시간 */
    take() { const o = { revs: this.revs, time: this.time }; this.revs = this.time = 0; return o; }
    /** 지금 케이던스: 한 바퀴 돌 때가 한참 지났으면 발을 멈춘 만큼 낮춰요 (5초·10초 최고에 써요) */
    now(t) { const g = t - this.lastChange; return this.rate > 0 && g > 60 / this.rate + 1.3 ? Math.min(this.rate, 60 / g) : this.rate; }
  }
  /** 회전을 보내는 센서가 여럿이면(듀오 두 페달) 돌고 있는 것 하나를 골라 계속 써요 */
  function pickCrank(list, t, prev) {
    const live = list.filter(c => t - c.lastSeen < 4), on = live.filter(c => c.rate > 0);
    if (on.length) return on.includes(prev) ? prev : on.reduce((a, b) => b.lastChange > a.lastChange ? b : a);
    return live.length ? live.reduce((a, b) => b.lastSeen > a.lastSeen ? b : a) : null;
  }

  // ---------- 파워미터 ----------
  // 좌우 비율을 보내는 페달은 양발을 합친 파워를 보내는 거예요. 가끔 튀는 신호 하나로 속지 않게, 세 번 이어서 올 때만 믿어요
  // s.both: true 합친 파워 · false 자기 쪽만 · null 아직 모름
  function sideFlag(s, both, w) {
    if (!(w > 0)) return s.both;
    s.bn = Math.max(0, Math.min(3, (s.bn || 0) + (both ? 1 : -1)));
    s.both = s.both === true ? s.bn > 0 : s.bn >= 3 ? true : s.bn > 0 ? null : false;
    return s.both;
  }
  /**
   * 지금 파워. list: [{ w, t, both, duo, side, left }], pair: 듀오 두 쪽을 다 붙였는지
   * → null 신호 없음 · { half: true } 한쪽 신호가 끊겨 양발 파워를 모름 · { w, left }
   */
  function pickPower(list, t, pair) {
    const live = list.filter(v => v && t - v.t < 3); if (!live.length) return null;
    const both = live.filter(v => v.both === true);
    if (both.length) return both.reduce((a, b) => b.t > a.t ? b : a);
    const duo = live.filter(v => v.duo);
    if (pair && (duo.length < 2 || duo.some(v => v.both === null))) return duo.length ? { half: true } : live[0];
    if (duo.length === 2) { const w = duo[0].w + duo[1].w, L = duo.find(v => v.side === 'L'); return { w, left: L && w > 0 ? L.w / w * 100 : null }; }
    return live.reduce((a, b) => b.t > a.t ? b : a);
  }

  // ---------- 5초·10초·30초·1분 최고 ----------
  class Best {
    constructor() { this.b = SECS.map(() => null); this.cut(); }
    cut() { this.a = [[0, 0]]; this.i = SECS.map(() => 0); }   // 끊기거나 쉬면 거기서부터 새로 이어요
    add(v, dt) {
      const a = this.a, z = a[a.length - 1], T = z[0] + dt, W = z[1] + v * dt; a.push([T, W]);
      SECS.forEach((s, k) => {
        const from = T - s; if (from < -1e-6) return;
        let i = this.i[k]; while (i + 1 < a.length && a[i + 1][0] <= from) i++; this.i[k] = i;
        const p = a[i], q = a[i + 1] || p, f = q[0] > p[0] ? Math.max(0, (from - p[0]) / (q[0] - p[0])) : 0;
        const m = (W - (p[1] + (q[1] - p[1]) * f)) / s;
        if (this.b[k] == null || m > this.b[k]) this.b[k] = m;
      });
      if (a.length > 1200) { const n = this.i[SECS.length - 1]; if (n > 0) { a.splice(0, n); this.i = this.i.map(x => x - n); } }
    }
    list() { return this.b.map(v => v > 0 ? Math.round(v) : null); }
  }
  // 리포트 그림: 얼마나 오래 타도 점 240개를 안 넘게 묶어요
  class Line {
    constructor() { this.a = []; this.w = 1; this.s = this.n = 0; }
    add(v, dt) {
      this.s += v * dt; this.n += dt; if (this.n < this.w) return;
      this.a.push(Math.round(this.s / this.n)); this.s = this.n = 0;
      if (this.a.length >= 240) { const b = []; for (let i = 0; i < 240; i += 2) b.push(Math.round((this.a[i] + this.a[i + 1]) / 2)); this.a = b; this.w *= 2; }
    }
  }

  // ---------- 한 번 탄 기록 ----------
  const fresh = () => ({ elapsed: 0, avgP: 0, maxP: 0, avgC: 0, maxC: 0, kj: 0, dist: 0, maxS: 0, pTime: 0, cRev: 0, cTime: 0, realT: 0, begun: false, demoT: 0, bp: new Best(), bc: new Best(), lp: new Line(), lc: new Line() });
  /**
   * 0.25초마다 쌓아요. x: { dt, cad 화면 케이던스, now 최고 계산용 케이던스, live 케이던스 신호가 있는지, turn 그동안 돈 {revs,time}, w 파워(없으면 null), real 파워미터인지 }
   * - 평균 케이던스 = 돈 바퀴 수 ÷ 페달을 돌린 시간 (멈춘 시간은 빼요)
   * - 평균 파워 = 첫 페달을 밟은 뒤부터, 파워 신호가 있던 시간의 평균 (멈춘 동안 0W도 세요). 한쪽만 오거나 끊긴 시간은 안 세요
   */
  function add(S, x) {
    const dt = x.dt; S.elapsed += dt;
    if (x.cad > 0 || (x.real && x.w > 0)) S.begun = true;
    if (x.turn && x.turn.revs > 0) { S.cRev += x.turn.revs; S.cTime += x.turn.time; S.avgC = S.cRev / S.cTime * 60; }
    S.maxC = Math.max(S.maxC, x.cad);
    if (x.live) { const c = x.now != null ? x.now : x.cad; S.bc.add(c, dt); S.lc.add(c, dt); } else S.bc.cut();
    if (x.w != null && x.real && !S.realT) { S.kj = S.pTime = S.avgP = S.maxP = 0; }   // 파워미터가 잡히면 앞에 쌓은 예상 파워는 버려요
    if (x.w != null && S.begun && (x.real || !S.realT)) {
      S.kj += x.w * dt / 1000; S.pTime += dt; S.avgP = S.kj * 1000 / S.pTime; S.maxP = Math.max(S.maxP, x.w);
      if (x.real) { S.realT += dt; S.lp.add(x.w, dt); }
    }
    if (x.w != null && x.real) S.bp.add(x.w, dt); else S.bp.cut();
  }
  const cut = S => { S.bp.cut(); S.bc.cut(); };
  const r1 = n => Math.round(n * 10) / 10;
  /** 기록장에 넣을 값 (속도·거리는 부르는 쪽에서 넣어요) */
  function row(S) {
    const real = S.realT > 0, o = {
      '탄 시간(분)': r1(S.elapsed / 60),
      '평균 케이던스(rpm)': S.avgC > 0 ? Math.round(S.avgC) : '',
      '최대 케이던스(rpm)': S.maxC > 0 ? Math.round(S.maxC) : '',
      '평균 파워(W)': S.pTime > 0 ? Math.round(S.avgP) : '',
      '최대 파워(W)': S.maxP > 0 ? S.maxP : '',
      '최고 속도(km/h)': '', '거리(km)': '',
      '에너지(kJ)': S.kj > 0 ? r1(S.kj) : '',
      '파워 방식': real ? '파워미터' : '예상(평로라)'
    };
    const c = S.bc.list(), p = S.bp.list();
    COLS.c.forEach((k, i) => { if (c[i]) o[k] = c[i]; });
    if (real) COLS.p.forEach((k, i) => { if (p[i]) o[k] = p[i]; });
    return o;
  }
  /** 종료를 누른 순간의 값으로 리포트 한 장 */
  const item = (S, kid, extra) => Object.assign({
    kid: kid || '', at: Date.now(), sec: Math.round(S.elapsed), real: S.realT > 0, c: S.bc.list(), p: S.realT > 0 ? S.bp.list() : [null, null, null, null],
    avgC: Math.round(S.avgC), maxC: Math.round(S.maxC), avgP: S.pTime > 0 ? Math.round(S.avgP) : null, maxP: S.maxP || null, lc: S.lc.a.slice(), lp: S.lp.a.slice(), state: ''
  }, extra);

  // ---------- 종료할까요? ----------
  let styled = false;
  function style() {
    if (styled) return; styled = true;
    const s = document.createElement('style'); s.textContent = `
.rrAsk{position:fixed;inset:0;z-index:48;background:rgba(255,255,255,.6);display:flex;align-items:center;justify-content:center;padding:16px}
.rrAsk>div{width:min(380px,100%);background:#f4f4f4;color:#0b0b0b;border-radius:18px;padding:24px 18px 18px;text-align:center;box-shadow:0 10px 40px #ffffff}
.rrAsk h2{margin:0;font:400 23px/1.3 "Black Han Sans","Noto Sans KR",sans-serif;color:#0b0b0b}
.rrAsk p{display:flex;gap:10px;margin:22px 0 0}
.rr button,.rr .rrA,.rrAsk button{font:700 16px "Noto Sans KR",sans-serif;min-height:48px;padding:0 18px;border-radius:12px;border:1px solid #bbbbbb;background:#d9d9d9;color:#0b0b0b;cursor:pointer}
.rrAsk button{flex:1}
.rr button.go,.rrAsk button.go{background:#f26a00;color:#ffffff;border-color:#f26a00}
.rr{position:fixed;inset:0;z-index:45;background:#ffffff;color:#0b0b0b;overflow-y:auto;-webkit-overflow-scrolling:touch;font:15px/1.4 "Noto Sans KR",system-ui,sans-serif;padding:calc(12px + env(safe-area-inset-top)) calc(12px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left))}
.rrIn{max-width:760px;margin:0 auto;display:grid;gap:12px}
.rr.many .rrIn{max-width:1200px}
.rrH{display:flex;align-items:center;gap:12px}
.rrH h2{margin:0;flex:1;font:400 22px/1.2 "Black Han Sans","Noto Sans KR",sans-serif}
.rrK{font:800 34px/1 "Barlow Condensed","Noto Sans KR",sans-serif;letter-spacing:.04em;color:#0b0b0b;white-space:nowrap}
.rrW{color:#595959;font-size:14px}
.rrG{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))}
.rrC{background:#f3f3f3;border-radius:16px;padding:14px;display:grid;gap:12px;align-content:start}
.rrC h3{margin:0;font:700 16px/1.3 "Noto Sans KR",sans-serif;color:#0b0b0b;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.rrT{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.rrT div{background:#f8f8f8;border-radius:12px;padding:8px 4px;text-align:center;min-width:0}
.rrT span{display:block;font-size:14px;font-weight:700;color:#0b0b0b}
.rrT b{display:block;font:800 clamp(30px,10.5vw,54px)/1.05 "Barlow Condensed","Noto Sans KR",sans-serif;font-variant-numeric:tabular-nums;color:#f26a00}
.rr.many .rrT b{font-size:clamp(28px,9vw,40px)}
.rrT b.no{color:#888888}
.rrT em{display:block;font-style:normal;font-size:12px;line-height:1.25;color:#595959;min-height:2.5em}
.rrT em.up{color:#0099bf;font-weight:700}
.rrV{position:relative;height:110px}
.rrV svg{position:absolute;left:0;top:18px;width:100%;height:calc(100% - 18px)}
.rrV i{position:absolute;font-style:normal;font-size:12px;color:#595959;padding:0;line-height:16px}
.rrN{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.rrN div{text-align:center;min-width:0}
.rrN span{display:block;font-size:12px;color:#595959}
.rrN b{font:800 24px/1.1 "Barlow Condensed","Noto Sans KR",sans-serif;font-variant-numeric:tabular-nums;color:#0b0b0b;white-space:nowrap}
.rrN small{font-size:12px;color:#595959}
.rrS{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:14px;color:#595959}
.rrS.ok{color:#0b8f4b}.rrS.bad{color:#a32e00}
.rrS button{min-height:38px;padding:0 12px;font-size:14px}
.rrF{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
.rr .rrA{display:inline-flex;align-items:center;text-decoration:none}
@media (orientation:landscape) and (max-height:500px){
 .rr{padding-top:calc(6px + env(safe-area-inset-top))}.rr .rrIn{max-width:1100px;gap:8px}
 .rr.one .rrC{grid-template-columns:1.15fr 1fr;padding:10px 12px;gap:8px 14px}
 .rr.one .rrC h3{grid-column:1/-1}.rr.one .rrT{grid-row:span 2}
 .rr.one .rrS{grid-column:1/-1}.rrV{height:76px}.rrT b{font-size:clamp(30px,5.4vw,54px)}
 .rr button,.rr .rrA{min-height:40px}
}`;
    document.head.appendChild(s);
  }
  /** "종료하시겠습니까?" → 확인이면 true, 취소면 false (바깥을 잘못 눌러도 안 닫혀요) */
  function ask() {
    style();
    return new Promise(resolve => {
      const el = document.createElement('div'); el.className = 'rrAsk';
      el.innerHTML = '<div role="dialog" aria-modal="true" aria-labelledby="rrQ"><h2 id="rrQ">종료하시겠습니까?</h2><p><button data-a="0">취소</button><button class="go" data-a="1">확인</button></p></div>';
      const close = v => { el.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
      const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
      el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) close(b.dataset.a === '1'); });
      document.addEventListener('keydown', key, true);
      document.body.appendChild(el); el.querySelector('.go').focus();
    });
  }

  // ---------- 저장 ----------
  /** 리포트 한 장을 기록장에 저장해요. 끝나면 it.state 가 saved · queued(신호 없어 폰에 보관) · fail */
  async function save(it) {
    it.state = 'saving'; draw();
    try {
      const res = await D.save(APP, it.vals, it.id, { rider: it.kid, quiet: true });
      it.id = (res && res.id) || it.id; it.state = res && res.queued ? 'queued' : 'saved'; it.msg = '';
      // 축하: 파워미터로 탔으면 최대 파워, 아니면 5초 최대 케이던스 (예상 파워는 진짜 파워와 견주지 않아요)
      const k = it.real ? '최대 파워(W)' : COLS.c[0], v = it.vals[k];
      if (v && D.best) D.best(APP, k, it.kid, it.id, v, { higher: true, label: `${it.kid} ${k.replace(/\(.*/, '')} ${v}${it.real ? 'W' : 'rpm'}` });
    } catch (e) { it.state = 'fail'; it.msg = e.message; }
    draw(); return it.state;
  }

  // ---------- 리포트 화면 ----------
  let R = null;   // { items, opts, el, past }
  const stash = () => { if (!R || !R.opts.key) return; try { sessionStorage.setItem(R.opts.key, JSON.stringify(R.items)); } catch (e) {} };
  const dur = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + '시간 ' : '') + (m || h ? m + '분 ' : '') + x + '초'; };
  const when = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  /** 그 아이의 지난 최고 (이번 기록은 빼요). 못 받아 왔으면 null */
  function past(it, k) {
    if (!R.past || !it.kid) return undefined;
    const t = R.past, i = t.headers.indexOf(k); if (i < 0) return null;
    let b = null; for (const r of t.rows) if (String(r[1]) === it.kid && String(r[2]) !== String(it.id) && +r[i] > 0 && (b == null || +r[i] > b)) b = +r[i];
    return b;
  }
  function tiles(it) {
    const key = it.real ? 'p' : 'c';
    return `<div class="rrT">${SECS.map((s, i) => {
      const v = it[key][i], b = v ? past(it, COLS[key][i]) : undefined;
      const tag = !v ? [`${label(s)} 넘게 이어 타면 나와요`, ''] : b === undefined ? ['', ''] : b === null ? ['첫 기록', ''] : v > b ? [`내 최고 +${v - b}`, 'up'] : v === b ? ['내 최고와 같아요', 'up'] : [`내 최고 ${b}`, ''];
      return `<div><span>${label(s)}</span><b${v ? '' : ' class="no"'}>${v || '–'}</b><em class="${tag[1]}">${tag[0]}</em></div>`;
    }).join('')}</div>`;
  }
  function graph(it) {
    const a = it.real ? it.lp : it.lc; if (!a || a.length < 3) return '';
    const m = Math.max(...a) || 1, pt = a.map((v, i) => `${(i / (a.length - 1) * 300).toFixed(1)},${(96 - v / m * 88).toFixed(1)}`).join(' ');
    return `<div class="rrV" role="img" aria-label="타는 동안 ${it.real ? '파워' : '케이던스'}"><svg viewBox="0 0 300 100" preserveAspectRatio="none"><polygon points="0,96 ${pt} 300,96" fill="#757575" fill-opacity=".25"/><polyline points="${pt}" fill="none" stroke="#2f2f2f" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg><i style="left:0;top:0">타는 동안 ${it.real ? '파워' : '케이던스'}</i></div>`;
  }
  const cell = (n, v, u) => v ? `<div><span>${n}</span><b>${v}</b> <small>${u}</small></div>` : '';
  function state(it, i) {
    const s = it.state, b = (a, t) => `<button data-a="${a}" data-i="${i}">${t}</button>`;
    return s === 'saving' ? '<div class="rrS">저장하는 중…</div>'
      : s === 'saved' || s === 'queued' ? `<div class="rrS ok">${it.moved ? `${esc(it.kid)} 기록으로 옮겼어요 ✓` : s === 'saved' ? '저장했어요 ✓' : '신호가 없어 이 기기에 보관했어요. 신호가 잡히면 저절로 보내요'} ${b('move', '다른 아이로 옮기기')}</div>`
      : s === 'fail' ? `<div class="rrS bad">저장하지 못했어요. ${esc(it.msg || '')} ${b('retry', '다시 저장')}</div>`
      : it.msg ? `<div class="rrS">${esc(it.msg)}</div>` : '';
  }
  function draw() {
    if (!R) return; stash();
    const many = R.items.length > 1, at = R.el.scrollTop, demo = R.opts.demo ? '&demo' : '';
    const card = (it, i) => `<section class="rrC"><h3>${many ? `<b class="rrK"${D.adA ? D.adA(it.kid) : ''}>${esc(it.kid || '?')}</b>` : ''}<span>최고 ${it.real ? '파워 (W)' : '케이던스 (rpm)'}</span>${many ? `<span class="rrW">${dur(it.sec)}</span>` : ''}</h3>
${tiles(it)}${many ? '' : graph(it)}
<div class="rrN">${it.real ? cell('평균 파워', it.avgP, 'W') + cell('최대 파워', it.maxP, 'W') : ''}${cell('평균 케이던스', it.avgC, 'rpm')}${cell('최대 케이던스', it.maxC, 'rpm')}${it.real ? '' : cell('예상 평균 파워', it.avgP, 'W') + cell('예상 최대 파워', it.maxP, 'W')}</div>
${state(it, i)}</section>`;
    const one = R.items[0], busy = R.items.some(x => x.state === 'saving'), bad = R.items.some(x => x.state === 'fail');
    R.el.className = 'rr ' + (many ? 'many' : 'one');
    R.el.innerHTML = `<div class="rrIn"><div class="rrH">${many ? '' : `<b class="rrK"${D.adA ? D.adA(one.kid) : ''}>${esc(one.kid || '')}</b>`}<h2>${many ? `탄 기록 ${R.items.length}명` : '탄 기록'} <span class="rrW" style="font:400 14px/1.3 'Noto Sans KR',sans-serif;white-space:nowrap">${when(one.at)}${many ? '' : ' · ' + dur(one.sec)}</span></h2></div>
<div class="${many ? 'rrG' : ''}">${R.items.map(card).join('')}</div>
<div class="rrF">${one.kid && !busy && R.items.some(x => x.state === 'saved') ? `<a class="rrA" href="../report/?r=${encodeURIComponent(many ? 'team' : one.kid)}${demo}">리포트 보기</a>` : ''}<button class="go" data-a="close"${busy ? ' disabled' : ''}>${busy ? '저장하는 중…' : bad ? '저장 안 하고 닫기' : '닫기'}</button></div></div>`;
    R.el.scrollTop = at;
  }
  function close() {
    if (!R) return; const o = R.opts; R.el.remove(); document.removeEventListener('keydown', onKey); R = null;
    try { if (o.key) sessionStorage.removeItem(o.key); } catch (e) {}
    if (o.onClose) o.onClose();
  }
  const canClose = () => R && !R.items.some(x => x.state === 'saving' || x.state === 'fail');
  const onKey = e => { if (e.key === 'Escape' && canClose() && !document.querySelector('.ds-back')) close(); };
  /** 리포트를 보여 줘요. opts: { key 새로고침해도 남게 할 이름, demo, onClose } */
  function report(items, opts) {
    style(); if (R) close(); if (!items.length) return;
    const el = document.createElement('div'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '탄 기록');
    R = { items, opts: opts || {}, el, past: null };
    el.addEventListener('click', async e => {
      const b = e.target.closest('button[data-a]'); if (!b || !R) return;
      const it = R.items[+b.dataset.i];
      if (b.dataset.a === 'close') close();
      else if (b.dataset.a === 'retry') save(it);
      else if (b.dataset.a === 'move') {
        const keep = D.rider();
        const to = await D.pick({ title: `${it.kid} 기록을 누구 것으로 옮길까요?`, note: '고른 아이 기록으로 옮겨요. 지금 고른 아이는 그대로예요.', remember: false });
        D.setRider(keep);
        if (!to || to === '-' || to === it.kid) return;
        try { await D.move(APP, it.id, to, { at: new Date(it.at).toISOString(), values: it.vals, rider: it.kid }); it.kid = to; it.moved = true; draw(); }
        catch (err) { D.toast(err.message, 'bad'); }
      }
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(el); draw(); el.scrollTop = 0;
    if (!R.opts.demo && D.list && D.configured) {
      const mine = R;
      D.list().then(apps => { if (R !== mine) return; R.past = apps.find(a => a.name === APP) || { headers: [], rows: [] }; draw(); }).catch(() => {});
    }
  }
  /** 리포트를 보다가 새로고침했으면 그대로 다시 열어요. 저장하던 중이었으면 같은 기록ID로 이어서 저장해요 */
  function restore(opts) {
    let a = null; try { a = JSON.parse(sessionStorage.getItem(opts.key) || 'null'); } catch (e) {}
    if (!Array.isArray(a) || !a.length) return false;
    report(a, opts); a.filter(x => x.state === 'saving').forEach(save); return true;
  }

  window.DaeseRide = { SECS, COLS, MIN_SAVE, RevCalc, pickCrank, sideFlag, pickPower, fresh, add, cut, row, item, ask, save, report, restore, open: () => !!R };
})();
