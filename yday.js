/* 어제 훈련 요약 — 자정(한국 시간)이 지나고 첫 화면에 들어오면, 어제 누가 무엇을 얼마나 했는지 표 하나를 띄워요.
 * 브라우저마다 하루 한 번만 떠요. 한 번 봤으면 안 뜨고, 그날은 보드 제목 옆 '어제 훈련' 단추로 다시 볼 수 있어요.
 * 어제 아무도 훈련을 안 했으면 표 대신 열심히 하자는 말이 한 번 떠요.
 * 팀 코드가 없거나 기록을 못 받으면 아무것도 안 떠요 (안 했다고 잘못 말하지 않게).
 * 미리 보기: 주소에 ?yday (예시 기록) · ?yday=many (24명) · ?yday=none (아무도 안 한 날). 아무것도 저장 안 해요
 */
(function () {
  const D = window.Daese; if (!D) return;
  const KEY = 'daese_yday', CACHE = 'daese_board_cache', H = 3600e3, pm = location.search.match(/[?&]yday(?:=(\w*))?(?=&|$)/), pv = !!pm;
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const kst = t => new Date(+t + 9 * H).toISOString().slice(0, 10);   // 폰 시간대가 달라도 한국 날짜로
  const today = () => kst(Date.now()), yday = () => kst(Date.now() - 24 * H);
  // { d: 오늘, seen: 봤음, list: 요약, none: 어제 기록이 없는 걸 확인한 시각 }
  const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; return o.d === today() ? o : { d: today() }; } catch (e) { return { d: today() }; } };
  const keep = p => { if (!pv) try { localStorage.setItem(KEY, JSON.stringify(Object.assign(read(), p))); } catch (e) {} };

  // ---------- 얼마나: 도구마다 기록장에 진짜 남는 것으로 세요 ----------
  const num = x => typeof x === 'number' && isFinite(x) ? x : 0;
  const dur = s => { s = Math.round(s); return s < 60 ? s + '초' : Math.floor(s / 60) + '분' + (s % 60 ? ' ' + s % 60 + '초' : ''); };
  const TOOLS = [
    ['미터', '페달', v => num(v['탄 시간(분)']), n => n < 1 ? dur(n * 60) : Math.round(n) + '분'],
    ['힐타임', '스타트힐'], ['게이트', '게이트'],
    ['랩타임', '랩타임', v => num(v['랩 수(바퀴)']), n => n + '바퀴'],
    ['BMX 트랙', 'BMX 트랙'], ['웨이트', '웨이트'],
    ['셔틀런', '셔틀런', v => num(v['20m 왕복(회)']) + num(v['15m 왕복(회)']), n => n + '회'],
    ['폼', '자세']
  ];
  /** 기록 탭들 → [{ r 이니셜, items: [[무엇, 얼마나]…] }] (그 날짜 것만) */
  function sum(apps, day) {
    const by = new Map(), gone = D.left ? D.left() : [];
    for (const [name, label, get, say] of TOOLS) {
      const a = (apps || []).find(x => x && x.name === name); if (!a || !Array.isArray(a.rows)) continue;
      const h = a.headers || [], mine = new Map();
      for (const row of a.rows) {
        const t = Date.parse(row[0]), r = String(row[1] || '');
        if (!r || r === '-' || isNaN(t) || kst(t) !== day || gone.includes(r)) continue;
        const v = {}; h.forEach((k, i) => { if (i > 2) v[k] = row[i]; });
        if (!mine.has(r)) mine.set(r, []);
        mine.get(r).push(v);
      }
      for (const [r, vs] of mine) {
        const out = by.get(r) || by.set(r, []).get(r);
        if (name === '웨이트') {   // 종목마다: 횟수와 버틴 시간은 더하고, 멀리뛰기처럼 재는 것은 몇 번 쟀는지
          for (const k of h.slice(3)) {
            const xs = vs.map(v => num(v[k])).filter(x => x > 0), m = k.match(/^(.*?)\s*\(([^)]+)\)$/); if (!xs.length || !m) continue;
            const s = xs.reduce((x, y) => x + y, 0);
            out.push([m[1], m[2] === '초' ? dur(s) : m[2] === '회' ? s + '회' : xs.length + '번']);
          }
          continue;
        }
        const s = get ? vs.reduce((x, v) => x + get(v), 0) : 0;
        out.push([label, s > 0 ? say(s) : vs.length + '번']);
      }
    }
    // 이 폰 아이 먼저, 그다음 아이들, 어른은 맨 아래
    const my = mineList(), rank = r => my.includes(r) ? 0 : D.isAdult && D.isAdult(r) ? 2 : 1;
    return [...by].filter(x => x[1].length).map(([r, items]) => ({ r, items })).sort((x, y) => rank(x.r) - rank(y.r) || (x.r < y.r ? -1 : 1));
  }
  const mineList = () => [...new Set((D.kids ? D.kids() : []).concat(D.rider() || []))];
  const DEMO = [
    { r: 'HGD', items: [['페달', '24분'], ['스타트힐', '8번'], ['랩타임', '6바퀴']] },
    { r: 'CDW', items: [['스타트힐', '5번'], ['랩타임', '4바퀴']] },
    { r: 'KMS', items: [['페달', '18분'], ['게이트', '12번'], ['셔틀런', '42회']] },
    { r: 'LJH', items: [['푸시업', '30회'], ['플랭크', '1분 30초'], ['제자리 멀리뛰기', '3번']] },
    { r: 'PSY', items: [['BMX 트랙', '3번'], ['자세', '1번']] }
  ];

  // 많이 온 날 미리 보기: 24명이 여러 도구를 다 한 날
  const MANY = () => [...'ABCDEFGHIJKLMNOPQRSTUVWX'].map((c, i) => ({ r: c + c + c, items: [['페달', 12 + i + '분'], ['스타트힐', '18번'], ['게이트', '20번'], ['랩타임', '15바퀴'], ['BMX 트랙', '12번'],
    ['제자리 멀리뛰기', '5번'], ['점프 스쿼트', '120회'], ['푸시업', '100회'], ['플랭크', '10분 30초'], ['윗몸일으키기', '150회'], ['벽 앉기', '12분 45초'], ['1분 버피', '45회'], ['셔틀런', '188회'], ['자세', '3번']].slice(0, i % 3 ? 3 + i % 5 : 14) }));
  // 아무도 안 한 날: 날마다 다른 말
  const CHEER = [
    ['오늘은 열심히 달려요!', '푹 쉬었으니 다리에 힘이 가득할 거예요. 페달부터 힘껏 밟아 봐요.'],
    ['연습한 만큼 빨라져요!', '오늘 열심히 해서 내 최고 기록을 넘어 봐요.'],
    ['게이트가 기다려요!', '오늘 열심히 연습하면 출발이 더 빨라져요.'],
    ['오늘 첫 기록은 누구?', '제일 먼저 열심히 훈련하고 이름을 남겨 봐요.'],
    ['한 바퀴만 더, 파이팅!', '오늘 조금만 더 열심히 하면 내일은 더 빨라져요.'],
    ['오늘은 우리가 주인공!', '다 같이 모여서 열심히 달려 봐요.'],
    ['헬멧 쓰고 출발!', '어제 쉰 만큼 오늘은 열심히 타 봐요.']
  ];

  // ---------- 기록 받기 (방금 보드에서 받은 것이 있으면 그걸 써요) ----------
  const kept = () => { try { const c = JSON.parse(localStorage.getItem(CACHE) || 'null'); return c && c.code === D.code() && Array.isArray(c.apps) ? c : null; } catch (e) { return null; } };
  /** 어젯밤 9시 뒤에 이 폰이 받아 둔 기록에 어제 훈련이 있으면 그걸 바로 보여 줘요 (새 기록은 뒤에서 받아 고쳐요). 없으면 null: '안 했다'는 꼭 새로 받아 보고 말해요 */
  function quick() {
    const c = kept(); if (!c || !(c.at >= Date.parse(today() + 'T00:00:00+09:00') - 3 * H)) return null;
    const l = sum(c.apps, yday()); return l.length ? l : null;
  }
  async function fetchList() {
    const c = kept();
    if (c && Date.now() - c.at < 10 * 60e3) return pack(c.apps);
    const code = D.code(), apps = await D.list();
    try { localStorage.setItem(CACHE, JSON.stringify({ code, at: Date.now(), apps })); } catch (e) {}   // 보드도 이걸로 바로 열려요
    return pack(apps);
  }
  // 훈련 기록이 한 줄도 없이 오면 제대로 못 받은 것일 수 있어서 '안 했다'고 하지 않아요
  function pack(apps) {
    if (!(apps || []).some(a => a && TOOLS.some(t => t[0] === a.name) && a.rows && a.rows.length)) throw new Error('empty');
    return sum(apps, yday());
  }

  // ---------- 화면 ----------
  const CSS = `
.yd-back{padding:calc(14px + env(safe-area-inset-top)) 14px calc(72px + env(safe-area-inset-bottom));box-sizing:border-box}
.yd-box.ds-box{width:min(520px,100%);display:flex;flex-direction:column;overflow:hidden;padding:18px 16px 14px;box-sizing:border-box;outline:none}
.yd-box h2{font-size:26px}
.yd-box .yd-sub{margin:2px 0 10px;font-size:15px}
.yd-list{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;border-top:1px solid #cccccc;border-bottom:1px solid #cccccc}
.yd-box.wide.ds-box{width:min(760px,100%)}
.yd-list.more{-webkit-mask:linear-gradient(#000 calc(100% - 34px),transparent);mask:linear-gradient(#000 calc(100% - 34px),transparent)}
.yd-cheer{padding:14px 0 8px;text-align:center;word-break:keep-all}
.yd-cheer i{display:block;font-style:normal;font-size:54px;line-height:1.1}
.yd-list .yd-cheer b{display:block;margin:10px 0 6px;font:400 32px/1.2 "Black Han Sans","Noto Sans KR",sans-serif;color:#f26a00}
.yd-list .yd-cheer span{display:block;white-space:normal;font-size:17px;line-height:1.5;color:#0b0b0b}
.yd-list table{width:100%;border-collapse:collapse}
.yd-list tr+tr>*{border-top:1px solid #d5d5d5}
.yd-list th{width:1%;padding:9px 14px 9px 2px;text-align:left;vertical-align:top;font:800 23px/1.25 "Barlow Condensed","Noto Sans KR",sans-serif;letter-spacing:.5px;white-space:nowrap;color:#0b0b0b}
.yd-list th.me{color:#0099bf}
.yd-list td{padding:9px 0}
.yd-list td>div{display:flex;flex-wrap:wrap;gap:2px 14px}
.yd-list span{white-space:nowrap;color:#595959;font-size:14px;line-height:29px}
.yd-list b{margin-left:3px;color:#f26a00;font:800 21px/1 "Barlow Condensed","Noto Sans KR",sans-serif}
.yd-box .ds-row{margin-top:12px;flex-wrap:nowrap}
.yd-box .ds-row>*{flex:1}
.yd-box .ds-row a{display:flex;align-items:center;justify-content:center;font:700 16px "Noto Sans KR",sans-serif;min-height:44px;padding:0 10px;border-radius:12px;border:1px solid #bbbbbb;color:#0b0b0b;text-decoration:none;box-sizing:border-box}
.yd-box .ds-row button{background:#0b0b0b;border-color:#0b0b0b;color:#ffffff}
.yd-again{float:right;margin:-5px 0 -5px 8px;min-height:32px;padding:0 11px;border-radius:10px;border:1px solid #bbbbbb;background:#dddddd;color:#0b0b0b;font:700 13px "Noto Sans KR",sans-serif;cursor:pointer;touch-action:manipulation}`;
  const SHORT = `
@media (max-height:480px){.yd-back{padding:8px calc(10px + env(safe-area-inset-right)) 8px calc(10px + env(safe-area-inset-left))}.yd-box.ds-box{padding:10px 14px;width:min(760px,100%)}.yd-box h2{display:inline;font-size:20px}.yd-box .yd-sub{margin:0 0 6px}.yd-box .ds-row{margin-top:8px}.yd-cheer{padding:4px 0}.yd-cheer i{font-size:32px}.yd-list .yd-cheer b{margin:4px 0;font-size:24px}}`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS + SHORT; document.head.appendChild(s); };

  /** later: 뒤에서 새로 받는 중인 기록. 오면 떠 있는 표를 고쳐요 */
  function open(list, later) {
    if (document.getElementById('ydBack')) return Promise.resolve();
    style();
    const [y, m, d] = yday().split('-').map(Number), wk = '일월화수목금토'[new Date(Date.UTC(y, m - 1, d)).getUTCDay()], my = pv ? ['HGD', 'AAA'] : mineList();
    const back = document.createElement('div'); back.className = 'ds-back yd-back'; back.id = 'ydBack';
    const d0 = today(), ch = CHEER[Math.floor(Date.UTC(y, m - 1, d) / 864e5) % CHEER.length], none = !list.length;
    const rows = l => l.map(x => `<tr><th scope="row"${my.includes(x.r) ? ' class="me"' : ''}${D.adA ? D.adA(x.r) : ''}>${esc(x.r)}</th><td><div>${x.items.map(i => `<span>${esc(i[0])} <b>${esc(i[1])}</b></span>`).join('')}</div></td></tr>`).join('');
    back.innerHTML = `<div class="ds-box yd-box${list.length > 8 ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="ydT" tabindex="-1">
  <h2 id="ydT">어제 훈련</h2><p class="yd-sub">${m}월 ${d}일 ${wk}요일 · ${none ? '훈련 기록이 없어요' : `<span class="yd-n">${list.length}명</span>`}</p>
  ${none ? `<div class="yd-list"><div class="yd-cheer"><i aria-hidden="true">🚴</i><b>${ch[0]}</b><span>${ch[1]}</span></div></div>`
    : `<div class="yd-list"><table><tbody>${rows(list)}</tbody></table></div>`}
  <div class="ds-row">${none ? '' : `<a href="board/${pv ? '?demo' : ''}">보드에서 보기</a>`}<button type="button" id="ydX">닫기</button></div>
</div>`;
    document.body.appendChild(back);
    // 아래에 더 있으면 끝을 흐리게 해서 밀어 볼 수 있는 걸 알려요
    const L = back.querySelector('.yd-list'), more = () => L.classList.toggle('more', L.scrollHeight - L.scrollTop - L.clientHeight > 6);
    L.addEventListener('scroll', more, { passive: true }); addEventListener('resize', more); more();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(more);
    back.firstElementChild.focus({ preventScroll: true });
    if (later) later.then(l => {
      if (!l.length || JSON.stringify(l) === JSON.stringify(list)) return;
      list = l; if (read().d === d0) keep({ list });
      const b = document.getElementById('ydAgain'); if (b) { b.remove(); again(list); }
      if (!back.isConnected) return;
      back.querySelector('tbody').innerHTML = rows(list); back.querySelector('.yd-n').textContent = list.length + '명';
      back.firstElementChild.classList.toggle('wide', list.length > 8); more();
    }).catch(() => {});
    const t0 = Date.now(), t = setTimeout(() => keep({ seen: 1 }), 2500);   // 새 버전으로 저절로 다시 열리면 못 본 것이라, 잠깐 떠 있던 뒤에 '봤음'
    return new Promise(ok => {
      const close = () => { clearTimeout(t); keep({ seen: 1 }); back.remove(); document.removeEventListener('keydown', key); removeEventListener('resize', more); if (!none) again(list); ok(); };
      const key = e => { if (e.key === 'Escape') close(); };
      document.addEventListener('keydown', key);
      back.querySelector('#ydX').onclick = close;
      back.querySelector('a').addEventListener('click', () => keep({ seen: 1 }));
      back.addEventListener('click', e => { if (e.target === back && Date.now() - t0 > 700) close(); });   // 다른 걸 누르던 손가락에 바로 닫히지 않게
    });
  }
  // 그날은 보드 제목 옆 단추로 다시 봐요
  function again(list) {
    if (document.getElementById('ydAgain')) return;
    const h = document.getElementById('bRec'); if (!h) return;
    style();
    const b = document.createElement('button'); b.type = 'button'; b.className = 'yd-again'; b.id = 'ydAgain'; b.dataset.d = today(); b.textContent = '어제 훈련';
    b.onclick = () => open(list);
    h.insertBefore(b, h.firstChild);
  }
  // 다른 창(누가 해요?·생일 케이크·크리스마스·게임·축하 글자…)이 떠 있으면 닫힐 때까지 기다려요. 겹쳐 뜨지 않게
  const busy = () => document.hidden || [...document.body.children].some(e => {
    if (e.matches('script,style,.ds-snow,.ds-mv')) return false;
    if (e.matches('.ds-toast')) return innerHeight <= 480 && !e.querySelector('button');   // 알림 글은 창 아래 빈자리에 떠요. 눕힌 폰은 빈자리가 없어 사라질 때까지 기다려요
    const s = getComputedStyle(e); return s.position === 'fixed' && s.display !== 'none' && +s.zIndex >= 50;
  });
  const nap = ms => new Promise(ok => setTimeout(ok, ms));

  // 폰을 다시 켠 바로 뒤에는 인터넷이 잠깐 끊겨 있을 때가 많아요. 못 받으면 조금 있다가 두 번 더 해 봐요
  async function got() {
    for (let i = 0; ; i++) {
      try {
        if (!navigator.onLine) throw Object.assign(new Error('net'), { kind: 'net' });
        return await Promise.race([fetchList(), nap(45e3).then(() => { throw Object.assign(new Error('net'), { kind: 'net' }); })]);
      } catch (e) {
        if (i > 1 || (e.kind !== 'net' && e.message !== 'empty')) throw e;
        await nap(i ? 15e3 : 4e3);
      }
    }
  }

  let on = false;
  /** 첫 화면이 불러요. before: 먼저 나와야 하는 것(크리스마스 놀이)이 끝나는 약속. 생일 케이크는 이 창이 닫힌 다음에 나와요 */
  async function look(before) {
    if (on) return; on = true;
    try {
      const b = document.getElementById('ydAgain'), o = read();
      if (b && !pv && b.dataset.d !== o.d) b.remove();
      if (pv) { await nap(300); await open(pm[1] === 'none' ? [] : pm[1] === 'many' ? MANY() : DEMO); return; }
      if (!D.configured || !D.code()) return;
      if (o.seen && o.list) { again(o.list); return; }
      if (o.seen && o.none && Date.now() - o.none < H) return;   // 이미 봤고, 늦게 온 기록이 있는지는 한 시간에 한 번만 다시 봐요
      const day = o.d, late = got(), fast = quick(); late.catch(() => {});
      const [list] = await Promise.all([fast || late, before]);
      if (day !== today()) return;
      if (!list.length) keep({ none: Date.now() });
      if (read().seen) { if (list.length) { keep({ list }); again(list); } return; }   // 봤으면 다시 안 떠요. 늦게 온 기록은 단추로만
      while (busy()) { await nap(250); if (day !== today()) return; }
      if (read().seen) { if (list.length) again(list); return; }   // 다른 창(탭)에서 그사이 봤어요
      if (list.length) keep({ list });
      await open(list, fast && late);
    } catch (e) {} finally { on = false; }
  }
  window.DaeseYday = { look, sum };
})();
