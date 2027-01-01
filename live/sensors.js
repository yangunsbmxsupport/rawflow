/* RAW FLOW 단체 화면: 이 기기에 케이던스 센서나 파워미터를 직접 붙여요 (단체 훈련용).
   파워미터(아시오마 등)가 붙으면 그 줄은 실제 파워를 써요. 듀오는 페달 두 개가 따로 보여서 한 줄에 반대쪽 페달도 붙여요.
   노트북·안드로이드 크롬·아이폰 Bluefy에서 아이마다 센서 하나씩. 기기가 버티는 만큼 붙이고, 모자라면 다른 기기에서도 같은 단체 화면에 붙여요.
   속도 = 케이던스 × 기어비(체인링 ÷ 코그) × 바퀴 둘레, 파워 = RAW FLOW 페달과 같은 평로라 어림 (아이마다 아이 정보로).
   기록은 아이마다 자기 이니셜로 RAW FLOW 기록장 미터 탭에 저장돼요. */
(function () {
  'use strict';
  const DS = window.Daese, LV = window.DaeseLive;
  const PR = window.DaeseRide;   // 회전수·파워·5초~1분 최고 계산은 RAW FLOW 페달과 같은 코드(power.js)를 써요
  if (!DS || !PR) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('bmxpc_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('bmxpc_' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const now = () => performance.now() / 1000;
  const SL = window.DaeseSenLog || { rx() {}, ev() {}, all() {}, cad() {}, end() {} };   // 센서가 보낸 값을 그대로 적어 두는 로그 (senslog.js)
  const MAX = 12, APP = '미터';
  const RIDER_RE = /^[A-Z가-힣ㄱ-ㅎ]{1,6}$/;

  // ---------- 센서 데이터 (RAW FLOW 페달과 같아요) ----------
  const toDV = v => !v ? null : v instanceof DataView ? v : v.buffer ? new DataView(v.buffer, v.byteOffset || 0, v.byteLength) : v instanceof ArrayBuffer ? new DataView(v) : null;
  function parseCSC(dv) {
    if (dv.byteLength < 1) return null;
    const f = dv.getUint8(0); let i = 1; const out = {};
    if (f & 1) { if (dv.byteLength < i + 6) return null; i += 6; }
    if (f & 2) { if (dv.byteLength < i + 4) return null; out.crank = { revs: dv.getUint16(i, true), time: dv.getUint16(i + 2, true) }; }
    return out;
  }
  // 파워미터: 파워(W) + 좌우 비율(양발 합친 값을 보내는 페달만 0~100% 사이 값을 보내요) + 크랭크 회전
  function parseCP(dv) {
    if (dv.byteLength < 4) return null;
    const f = dv.getUint16(0, true); let i = 4; const out = { power: dv.getInt16(2, true) };
    if (f & 1) { const b = dv.getUint8(4) / 2; if (b > 0 && b < 100) { out.both = true; out.left = f & 2 ? b : 100 - b; } i += 1; }
    if (f & 4) i += 2;
    if (f & 16) i += 6;
    if (f & 32 && dv.byteLength >= i + 4) out.crank = { revs: dv.getUint16(i, true), time: dv.getUint16(i + 2, true) };
    return out;
  }
  // 스마트 로라 (블루투스 FTMS): 파워(W)와 케이던스(rpm)를 바로 보내요
  function parseIBD(dv) {
    if (dv.byteLength < 2) return null;
    const f = dv.getUint16(0, true); let i = 2; const out = {};
    const need = n => dv.byteLength >= i + n;
    if (!(f & 1)) i += 2;
    if (f & 2) i += 2;
    if (f & 4) { if (!need(2)) return out; out.cad = dv.getUint16(i, true) / 2; i += 2; }
    if (f & 8) i += 2;
    if (f & 16) i += 3;
    if (f & 32) i += 2;
    if (f & 64) { if (!need(2)) return out; out.power = dv.getInt16(i, true); }
    return out;
  }
  // rpm만 오면 크랭크가 한 바퀴 돈 순간을 계산해서 케이던스 센서처럼 넣어요
  function virtCrank(o, rpm, t) {
    if (o.t == null || !(rpm >= 0) || t - o.t > 5) { o.t = t; o.r = o.r || 0; return null; }
    const r0 = o.r, r1 = r0 + rpm / 60 * (t - o.t), t0 = o.t; o.t = t; o.r = r1;
    const k = Math.floor(r1); if (k <= Math.floor(r0)) return null;
    const tc = t0 + (k - r0) / (r1 - r0) * (t - t0);
    return { revs: k & 0xFFFF, time: Math.round(tc * 1024) & 0xFFFF };
  }
  const TIRE = { '20x1-1/8': { crr: 0.021, wheel: 1555 }, '20x1-3/8': { crr: 0.022, wheel: 1595 }, '20x1.5': { crr: 0.023, wheel: 1475 }, '20x1.6': { crr: 0.024, wheel: 1490 }, '20x1.75': { crr: 0.025, wheel: 1515 }, '20x1.85': { crr: 0.026, wheel: 1530 }, '20x2.0': { crr: 0.027, wheel: 1555 }, '24x1.75': { crr: 0.024, wheel: 1825 } };
  const SPIN_KG = 4;
  // 아이 정보가 비어 있으면 기어·타이어는 이 기기 RAW FLOW 페달 값을 써요. 몸무게는 꼭 있어야 파워가 나와요
  function gear(kid) {
    const p = kid && DS.prof ? DS.prof(kid) : {};
    const pick = (k, d) => p[k] != null && p[k] !== '' ? p[k] : store.get(k, d);
    const tire = TIRE[pick('tire', '20x1.75')] ? pick('tire', '20x1.75') : '20x1.75';
    return {
      w: +p.w > 0 ? +p.w : 0, bike: +pick('bike', 9) || 9, ring: +pick('ring', 44) || 44, cog: +pick('cog', 16) || 16, tire,
      wheel: +(p.wheel || (p.tire ? TIRE[tire].wheel : store.get('wheel', TIRE[tire].wheel))) || TIRE[tire].wheel,
      cal: +store.get('cal', 100) > 0 ? +store.get('cal', 100) / 100 : 1
    };
  }
  function estimate(L, vKmh, t, dt) {
    const v = vKmh / 3.6;
    L.vHist.push({ t, v }); L.vHist = L.vHist.filter(p => t - p.t <= 1.2);
    const o = L.vHist[0], span = t - o.t, a = span > 0.4 ? (v - o.v) / span : 0;
    L.accel += (a - L.accel) * Math.min(1, dt / 0.5);
    const g = L.g;
    if (!(g.w > 0) || v < 0.5) return 0;
    const roll = TIRE[g.tire].crr * (g.w + g.bike) * 9.81 * v, spin = SPIN_KG * L.accel * v;
    return Math.max(0, Math.round((roll + spin) / 0.97 * g.cal));
  }

  // ---------- 줄 (아이 한 명 = 센서 하나) ----------
  const K_LANES = 'daese_live_lanes';
  const uid = () => Math.random().toString(36).slice(2, 7);
  const newLane = (kid, devId, id, devId2) => Object.assign({ id: id || uid(), kid: kid || '', devId: devId || '', devId2: devId2 || '', s: null, s2: null, real: false, calc: null, cad: 0, live: false, power: null, inst: null, speed: null, vHist: [], accel: 0, samples: [], g: gear(kid), sid: '', rx: [], q: 0, spin: -100 }, PR.fresh());
  let lanes = (() => { try { const a = JSON.parse(localStorage.getItem(K_LANES) || '[]'); return Array.isArray(a) ? a.slice(0, MAX).map(o => newLane(RIDER_RE.test(o.kid || '') ? o.kid : '', o.dev || '', o.id, o.dev2 || '')) : []; } catch (e) { return []; } })();
  const keepLanes = () => { try { localStorage.setItem(K_LANES, JSON.stringify(lanes.map(L => ({ id: L.id, kid: L.kid, dev: L.devId, dev2: L.devId2 })))); } catch (e) {} };
  // 첫 줄은 이 기기에서 지금 고른 아이 (첫 화면의 우리 아이). 뺀 아이는 다시 안 넣어요
  const kidsOf = () => DS.kids ? DS.kids() : [];
  const firstKid = not => { const a = kidsOf().filter(r => !not || !not.has(r)), me = DS.rider ? DS.rider() : ''; return a.includes(me) ? me : a[0] || ''; };
  // 폰에서는 센서 줄이 하나면 그 줄은 늘 지금 고른 아이예요. 여럿이 붙인 기기와 큰 화면은 줄마다 고른 그대로 둬요
  const phone = matchMedia('(max-width:700px),(max-height:480px)'); let guest = '';   // guest: 이 폰 아이가 아닌데 잠깐 타는 아이 (화면을 새로 열면 잊어요)
  function swap(L, kid) { if (L.kid === kid) return; if (L.kid) onPack(pack(L, true)); L.kid = kid; L.g = gear(kid); keepLanes(); }
  function follow() { const me = guest || (DS.rider ? DS.rider() : ''); if (rec || !phone.matches || lanes.length !== 1 || !RIDER_RE.test(me || '')) return; if (lanes[0].kid !== me) { swap(lanes[0], me); drawAll(); } }
  /** 폰에서 타는 아이를 직접 골랐을 때. 이 폰 아이면 첫 화면도 그 아이로 바뀌어요 */
  function ride(kid) { guest = kidsOf().includes(kid) ? '' : kid; if (!guest) DS.setRider(kid); follow(); }
  /** 경기 화면의 이니셜 단추: 폰은 타는 아이를, 큰 화면은 한 줄뿐인 센서의 아이를 바꿔요 */
  async function who() {
    if (rec) { DS.toast('기록 중에는 아이를 바꿀 수 없어요. 종료를 먼저 눌러요.', 'bad'); return; }
    if (phone.matches && !kidsOf().length) { await DS.pick({ title: '누가 타나요?' }); follow(); return; }
    if (!phone.matches && lanes.length !== 1) { openSheet(); return; }
    const r = await chooseKid('누가 타나요?', []); if (!r || rec) return;
    if (phone.matches) ride(r); else { swap(lanes[0], r); drawAll(); }
  }
  let rec = false, onPack = () => {}, onBar = () => {};

  // ---------- 블루투스 ----------
  const bt = navigator.bluetooth;
  const uuid16 = n => '0000' + n + '-0000-1000-8000-00805f9b34fb';
  const CSC = uuid16('1816'), CSC_MEAS = uuid16('2a5b'), CP = uuid16('1818'), CP_MEAS = uuid16('2a63'), FTMS = uuid16('1826'), IBD = uuid16('2ad2');   // 블루파이(아이폰)는 0x1816 같은 숫자를 못 읽어서 긴 주소로
  const isApple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const linked = () => lanes.reduce((n, L) => n + [L.s, L.s2].filter(s => s && s.state === 'connected').length, 0);
  const mkDev = device => ({ device, name: device.name || '센서', state: 'idle', busy: false, want: true, timer: 0, tries: 0, cp: false, ftms: false, both: false, bn: 0, pw: null, sent: false, calc: new PR.RevCalc(), ever: false, rush: false, ch: null, onv: null });
  const isDuo = s => !!(s && s.cp && /assioma/i.test(s.name) && /[LR]$/i.test(s.name.trim()));   // 아시오마 듀오만 (이름 끝 L·R). 우노·다른 파워미터·스마트 로라는 하나만 붙이면 돼요
  let note = '';
  const FALLBACK = '남은 아이는 <b>다른 기기</b>(노트북·폰)에서 단체 화면을 열고 센서를 붙이거나, 아이 폰에서 <b>RAW FLOW 페달</b>을 켜면 이 화면에 같이 나와요.';
  function say(html) { note = html; drawSheet(); if (html) openSheet(); }
  // 같은 폰(같은 브라우저)에서 RAW FLOW 페달 화면이 센서를 쥐고 있으면 놓게 해요. 다른 폰 센서는 못 가져와요
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel(window.Daese.team.ns('daese-bt')) : null;
  function release() { try { if (bc) bc.postMessage({ t: 'take' }); localStorage.setItem('bmxpc_take', String(Date.now())); } catch (e) {} }
  // 크롬은 RAW FLOW 페달에서 쓰던 센서를 첫 줄에 바로 붙여요 (블루파이는 목록에서 다시 골라요)
  async function takeFromPedal() {
    if (!bt || !bt.getDevices) return;
    const ids = store.get('wanted', []); if (!Array.isArray(ids) || !ids.length) return;
    if (lanes.some(L => L.s || L.s2 || L.devId || L.devId2)) return;
    try {
      const list = (await bt.getDevices()).filter(d => ids.includes(d.id)); if (!list.length) return;
      if (!lanes.length) { lanes.push(newLane(firstKid())); }
      const L = lanes[0], duo = list.filter(d => /assioma/i.test(d.name || ''));
      const pickD = duo.length ? duo.slice(0, 2) : [list[0]];
      pickD.forEach((d, k) => {
        const s = mkDev(d);
        if (k === 0) { L.s = s; L.devId = d.id; } else { L.s2 = s; L.devId2 = d.id; }
        d.addEventListener('gattserverdisconnected', () => onDrop(L, s));
        setTimeout(() => link(L, s), 800 + k * 400);   // 페달 화면이 놓을 시간을 줘요
      });
      keepLanes(); drawAll();
    } catch (e) {}
  }
  // 블루파이(아이폰)는 서비스로 거르면 목록이 비어 나와서, 흔한 센서 이름(앞글자)으로도 걸러요. 그래도 안 보이면 모든 기기 보기
  const SENSOR_NAMES = ['ASSIOMA','CYCPLUS','Cycplus','RDR','CAD','Cad','SPD','Spd','Wahoo','WAHOO','RPM','Magene','MAGENE','S3','XOSS','iGS','IGS','COOSPO','Coospo','MOOFIT','Moofit','Stages','4iiii','Garmin','Favero','Rally','Vector','Cadence','CADENCE','Speed','SPEED','BK','Polar','ZWIFT','Zwift','SRAM','Power','POWER','THINK','Think','KICKR','Tacx','TACX','Elite','ELITE','Saris','SARIS','XPLOVA','Xplova','SRM','QUARQ','Quarq','PowerTap','POWERTAP','ROTOR','Rotor','SIGEYI','Sigeyi','INPEAK','Wattbike','JetBlack'];
  // 아이마다 기억한 센서 이름 (아이 정보 → 기록장 아이정보 탭이라 다른 기기에서도 따라와요)
  const kidSen = kid => (kid && DS.prof ? String(DS.prof(kid).sen || '') : '').split(',').map(x => x.trim()).filter(Boolean);
  function mineFor(L, two) { const n = kidSen(L.kid); return two ? n.filter(x => !(L.s && L.s.name === x)) : n; }
  // 페달을 돌려 회전(파워미터는 파워)이 잡힌 센서 이름을 그 아이 것으로 기억해요
  function remember(L) {
    if (!L.kid || !DS.setProf) return;
    const ok = [L.s, L.s2].filter(x => x && x.ok && x.name && x.name !== '센서').map(x => x.name);
    if (!ok.length) return;
    const old = kidSen(L.kid);
    if (ok.length === 1 && old.includes(ok[0])) return;   // 듀오 한쪽만 확인됐을 때 기억한 짝을 지우지 않아요
    const v = ok.join(',').slice(0, 60);
    if (v === old.join(',')) return;
    DS.setProf(L.kid, { sen: v });
    DS.toast(`${L.kid} 센서로 기억했어요: ${ok.join(' + ')}`);
  }
  async function pickSensor(L, two, mode) {
    if (!bt) return;
    let device;
    release();   // 같은 폰의 RAW FLOW 페달 화면이 쥐고 있는 센서를 놓게 해요
    const mine = mode ? [] : mineFor(L, two);
    const opt = mode === 'all' ? { acceptAllDevices: true, optionalServices: [CSC, CP, FTMS] }
      : mine.length ? { filters: mine.map(n => ({ namePrefix: n })), optionalServices: [CSC, CP, FTMS] }   // 기억한 센서만 보여요
      : { filters: [{ services: [CSC] }, { services: [CP] }, { services: [FTMS] }].concat(SENSOR_NAMES.map(n => ({ namePrefix: n }))), optionalServices: [CSC, CP, FTMS] };
    try { device = await bt.requestDevice(opt); }
    catch (e) {
      if (e && e.name === 'NotFoundError') return;   // 취소
      if (!e || typeof e !== 'object' || !e.message) { say('<b>센서를 찾지 못했어요.</b> 크랭크를 돌려 센서를 깨운 채로 다시 누르거나 <b>안 보이면 모든 기기</b>를 눌러 주세요. 목록에서는 센서 이름(예: ASSIOMA…, CADENCE…)을 골라요. 다른 앱(가민 커넥트, 즈위프트 등)이나 시계가 그 센서를 쥐고 있으면 목록에 안 나와요.'); return; }
      say('센서를 고르지 못했어요: ' + esc(e.message)); return;
    }
    const other = lanes.find(x => [x.s, x.s2].some(y => y && y.device.id === device.id && !(x === L && y === (two ? L.s2 : L.s))));
    if (other) { say(`이 센서는 벌써 <b>${esc(other.kid || '다른 줄')}</b>에 붙어 있어요. 다른 센서를 골라 주세요.`); return; }
    const s = mkDev(device);
    if (two) { drop(L, L.s2); L.s2 = s; L.devId2 = device.id; }
    else { drop(L, L.s); L.s = s; L.devId = device.id; }
    keepLanes();
    device.addEventListener('gattserverdisconnected', () => onDrop(L, s));
    link(L, s);
  }
  // ---------- 다시 붙이기 ----------
  // 케이던스 센서는 안 돌리면 1분쯤 뒤에 잠들어서 연결이 끊겨요. 줄과 센서는 그대로 두고, 다시 돌려서 깨우면 저절로 붙어요.
  // 한 번 붙었던 센서는 계속 다시 붙여 보고(0.5·1·1.5·2초 간격), 처음 붙이는 센서만 세 번 안 되면 멈추고 알려요.
  // 맥·아이폰·아이패드는 한 번 붙여 보면 센서가 깨어날 때까지 기다려 주고, 윈도우·안드로이드는 금방 실패해서 다시 해요.
  // 붙이기 10초, 붙은 뒤 신호 찾기 8초를 넘기면 끊고 다시 해요. 신호 찾기에서 멈춰 버리면 연결을 눌러야만 풀렸어요 (12-27 맥북 시험)
  const ANDROID = /Android/i.test(navigator.userAgent);
  const TRY_MS = 10000, SETUP_MS = 8000, WAITS = [500, 1000, 1500, 2000];
  const lim = (p, ms) => { let t = 0; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error('timeout'), { slow: true })), ms); })]).finally(() => clearTimeout(t)); };
  // 맥의 크롬은 3분 동안 안 보인 센서를 잊어요 (크롬 코드: 0.5초마다 살펴서 180초 넘은 기기를 지워요). 잊은 센서는 연결이 바로 실패해요.
  // 그때는 센서 목록을 한 번 띄우면 크롬이 주변을 다시 살펴서, 그동안 돌리고 있는 센서는 목록에서 고르지 않아도 다 같이 다시 붙어요 (12-30 저녁 맥북)
  // 크롬 실험 기능(광고 신호 보기)을 켜면 크롬이 계속 살펴서 잊지 않고, 깨우면 저절로 붙어요
  const AUTO = typeof BluetoothDevice !== 'undefined' && 'watchAdvertisements' in BluetoothDevice.prototype;   // 크롬 실험 기능이 켜져 있어요
  const isFar = e => !!(e && /range|no longer|unknown device|not found/i.test(String(e.message || '')) && e.name !== 'NotFoundError');
  // 안드로이드(갤럭시 탭 등)는 여러 센서를 한꺼번에 붙이면 서로 막을 수 있어서 4개씩 10초씩 돌아가며, 맥·윈도우·아이폰·아이패드는 한꺼번에 기다려요
  const SLOTS = ANDROID ? 4 : MAX * 2;
  let slotsUsed = 0; const slotQ = [];
  const slotGet = () => slotsUsed < SLOTS ? (slotsUsed++, Promise.resolve()) : new Promise(r => slotQ.push(r));
  const slotPut = () => { const r = slotQ.shift(); if (r) r(); else slotsUsed--; };
  const alive = (L, s) => lanes.includes(L) && (s === L.s || s === L.s2) && s.want;
  function later(L, s, ms) {
    clearTimeout(s.timer);
    if (!alive(L, s)) return;
    if (document.visibilityState === 'hidden') { s.state = 'connecting'; s.waitShow = true; return; }   // 화면을 다시 보면 바로 붙여요
    s.state = 'connecting'; s.timer = setTimeout(() => link(L, s), ms);
  }
  // 크롬이 광고 신호 보기를 허락하면(설정에서 켠 경우) 센서가 깨어나는 순간 바로 붙여요. 없으면 위 간격대로 다시 해요
  function watch(L, s) {
    const d = s.device;
    if (!d.watchAdvertisements || d.watchingAdvertisements) return;
    if (!s.watching) { s.watching = true; d.addEventListener('advertisementreceived', () => { if (alive(L, s) && s.state !== 'connected' && !s.busy) { clearTimeout(s.timer); s.tries = 0; link(L, s); } }); }
    d.watchAdvertisements().catch(() => {});   // 붙었다 끊기면 크롬이 보기를 멈출 수 있어서 끊길 때마다 다시 켜요
  }
  async function link(L, s) {
    if (!s || s.busy || !alive(L, s)) return;
    s.busy = true; clearTimeout(s.timer); s.state = 'connecting'; drawAll();
    await slotGet();
    let ok = false, up = false;
    const my = s.att = {};   // 늦게 끝난 예전 시도가 받는 곳을 걸지 않게
    try {
      if (!alive(L, s)) throw new Error('stop');
      const server = await lim(s.device.gatt.connect(), TRY_MS);
      s.far = false; up = true;
      if (!alive(L, s)) throw new Error('stop');
      await lim(setup(server), SETUP_MS);
      ok = s.device.gatt.connected && alive(L, s) && s.att === my;
    } catch (e) {
      if (!up && s.ever && isFar(e)) s.far = true;
      if (e && e.slow) { try { s.device.gatt.disconnect(); } catch (x) {} }   // 답 없는 연결·멈춘 신호 찾기는 끊고 다시 해요
    }
    async function setup(server) {
      // 파워미터면 파워·케이던스를 함께 받고, 아니면 케이던스 센서로 받아요
      let ch = null;
      try { ch = await (await server.getPrimaryService(CP)).getCharacteristic(CP_MEAS); s.cp = true; } catch (e) { if (s === L.s2) throw e; }
      if (!ch && s !== L.s2) { try { ch = await (await server.getPrimaryService(FTMS)).getCharacteristic(IBD); s.ftms = true; } catch (e) {} }   // 스마트 로라
      if (!ch) {
        try { ch = await (await server.getPrimaryService(CSC)).getCharacteristic(CSC_MEAS); }
        catch (e) { if (!s.ever && s.device.gatt.connected && (!e || e.name === 'NotFoundError')) s.notSensor = true; throw e; }   // 붙은 채로 신호가 없을 때만 센서가 아니라고 봐요 (찾는 사이 끊긴 건 다시 해요)
      }
      // 다시 붙을 때 받는 곳을 두 번 걸지 않게 전 것을 떼요
      if (s.ch && s.onv) { try { s.ch.removeEventListener('characteristicvaluechanged', s.onv); } catch (e) {} }
      // 블루파이는 oncharacteristicvaluechanged 속성을 안 불러서 addEventListener로 받아요
      const onv = e => {
        const v = toDV(e.target && e.target.value || ch.value); if (!v) return;
        const t = now();
        if (s.ftms) {
          const d = parseIBD(v); if (!d || (d.power == null && d.cad == null)) return;
          SL.rx(L.id, L.kid, s.name, 'FTMS', { cad: d.cad, w: d.power });
          if (d.power != null && d.power >= 0 && d.power <= 2500) { s.pw = { w: d.power, t, both: false, left: null, duo: false, side: '' }; s.sent = true; }
          if (d.cad != null) { s.vc = s.vc || {}; const ev = virtCrank(s.vc, d.cad, t); if (ev) s.calc.feed(ev, t); else s.calc.lastSeen = t; }
          if (s === L.s) L.rx.push(t);
          return;
        }
        const d = s.cp ? parseCP(v) : parseCSC(v); if (!d) return;
        if (d.crank || s.cp) SL.rx(L.id, L.kid, s.name, s.cp ? 'CP' : 'CSC', { crank: d.crank, w: d.power });
        if (s.cp) { const both = PR.sideFlag(s, !!d.both, d.power); if (d.power >= 0 && d.power <= 2500) { s.pw = { w: d.power, t, both, left: d.left != null ? d.left : null, duo: isDuo(s), side: s.name.trim().slice(-1).toUpperCase() }; s.sent = true; } }
        if (d.crank) s.calc.feed(d.crank, t);   // 페달마다 따로 세고, 그 가운데 하나만 골라 써요 (두 페달 회전수가 섞이지 않게)
        if (s === L.s) L.rx.push(t);
      };
      if (s.att !== my) return;
      ch.addEventListener('characteristicvaluechanged', onv); s.ch = ch; s.onv = onv;
      await ch.startNotifications();
    }
    slotPut();
    s.busy = false;
    if (ok) {
      s.state = 'connected'; s.tries = 0; s.ever = true; s.rush = false; SL.ev(L.id, 'C', s.name);
      if (note) note = '';
      drawAll(); return;
    }
    s.state = 'idle';
    if (!alive(L, s)) { drawAll(); return; }
    s.tries++;
    if (s.notSensor) {   // 폰·이어폰 같은 다른 기기를 고른 경우
      const nm = s.name;
      if (s === L.s2) { drop(L, s); L.devId2 = ''; } else { drop(L, s); L.devId = ''; }
      keepLanes(); say(`<b>${esc(nm)}</b>에서는 케이던스·파워 신호를 찾지 못했어요. 다시 눌러서 센서 이름(예: ASSIOMA…, CADENCE…)을 골라 주세요.`); drawAll(); return;
    }
    if (s.rush) { s.rush = false; later(L, s, 100); }   // 연결을 눌렀을 때 하던 걸 끊었으면 바로 다시
    else if (s.ever) later(L, s, s.far && Date.now() < findUntil ? 400 : WAITS[Math.min(s.tries - 1, WAITS.length - 1)]);   // 잠든 센서: 깨울 때까지 계속 (다시 찾는 중이면 더 자주)
    else if (s.tries < 3) later(L, s, 2500);
    else {
      const n = linked();
      say(n >= 1
        ? `<b>이 기기에는 센서가 ${n}개까지만 붙었어요.</b> ${esc(L.kid || '이 줄')} 센서는 연결하지 못했어요. 센서를 다시 깨우고 연결을 눌러 보고, 그래도 안 되면 ${FALLBACK}`
        : '<b>센서를 연결하지 못했어요.</b> 크랭크를 돌려 센서를 깨우고 다시 눌러 주세요. 다른 앱이나 시계에 연결돼 있으면 끊어 주세요.');
    }
    drawAll();
  }
  // 다시 찾기: 크롬이 잊은 센서를 한 번에. 목록을 띄우는 동안 크롬이 주변을 살피고, 잊은 센서들은 자주 다시 붙여 봐요
  let findUntil = 0;
  const farList = () => { const r = []; lanes.forEach(L => [L.s, L.s2].forEach(s => { if (s && s.want && s.far && s.ever && s.state !== 'connected') r.push([L, s]); })); return r; };
  async function findAll() {
    if (!bt) return;
    const far = farList(); if (!far.length) return;
    release();
    const names = [...new Set(far.map(x => x[1].name).filter(n => n && n !== '센서'))];
    const opt = names.length && far.every(x => names.includes(x[1].name))
      ? { filters: names.map(n => ({ namePrefix: n })), optionalServices: [CSC, CP, FTMS] }   // 잊은 센서만 보여요
      : { filters: [{ services: [CSC] }, { services: [CP] }, { services: [FTMS] }].concat(SENSOR_NAMES.map(n => ({ namePrefix: n }))), optionalServices: [CSC, CP, FTMS] };
    findUntil = Date.now() + 120000;
    far.forEach(([L, s]) => { s.tries = 0; s.waitShow = false; if (!s.busy) later(L, s, 300); });
    DS.toast('아이들이 페달을 돌리는 동안 목록이 떠요. 센서 이름이 보이면 닫거나 아무거나 골라요. 돌리는 센서는 다 같이 붙어요');
    let device = null;
    try { device = await bt.requestDevice(opt); } catch (e) {}
    findUntil = Date.now() + 8000;
    if (device) {
      const hit = far.find(x => x[1].device.id === device.id);
      if (hit) {
        const [L, s] = hit;
        if (s.device !== device) { s.device = device; s.watching = false; device.addEventListener('gattserverdisconnected', () => { if (s.device === device) onDrop(L, s); }); }
        if (alive(L, s) && s.state !== 'connected') relink(L, s);
      }
    }
    setTimeout(() => { const left = farList(); if (left.length) DS.toast(`아직 못 찾은 센서: ${[...new Set(left.map(x => x[0].kid || '?'))].join(', ')}. 그 아이가 페달을 돌리는 동안 다시 찾기를 한 번 더 눌러요`, 'bad'); }, 6000);
    drawAll();
  }
  // 연결 버튼: 하던 시도가 멈춰 있으면 끊고 바로 다시 붙여요 (목록·페어링 없이)
  function relink(L, s) {
    if (!s) return;
    s.want = true; s.tries = 0; s.waitShow = false;
    if (s.busy) { s.rush = true; try { s.device.gatt.disconnect(); } catch (e) {} drawAll(); return; }
    clearTimeout(s.timer); link(L, s);
  }
  function onDrop(L, s) {
    if (!s || (s !== L.s && s !== L.s2)) return;
    s.calc = new PR.RevCalc(); s.pw = null; s.vc = null; s.bn = 0; s.both = false; SL.ev(L.id, 'D', s.name);
    if (s.busy) return;   // 붙이는 중에 끊긴 거면 그 시도가 알아서 다시 해요
    if (s.want) { s.tries = 0; s.ever = true; watch(L, s); later(L, s, 1500); }
    else s.state = 'idle';
    drawAll();
  }
  // 화면을 다시 켜면(폰 화면 꺼짐, 다른 창) 기다리던 센서를 바로 다시 붙여요
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    lanes.forEach(L => [L.s, L.s2].forEach(s => { if (s && s.want && s.state !== 'connected' && !s.busy && (s.waitShow || s.ever)) { s.waitShow = false; s.tries = 0; clearTimeout(s.timer); link(L, s); } }));
  });
  function drop(L, s) {
    if (!s) return;
    s.want = false; s.rush = false; clearTimeout(s.timer);
    if (s.ch && s.onv) { try { s.ch.removeEventListener('characteristicvaluechanged', s.onv); } catch (e) {} }
    try { s.device.gatt.disconnect(); } catch (e) {}
    if (s === L.s) L.s = null;
    if (s === L.s2) L.s2 = null;
  }
  // 크롬은 전에 허락한 센서를 다시 찾아요 (블루파이는 다시 골라야 해요)
  async function restore() {
    if (!bt || !bt.getDevices || !lanes.some(L => L.devId || L.devId2)) return;
    try {
      const list = await bt.getDevices();
      lanes.forEach(L => {
        [['s', 'devId'], ['s2', 'devId2']].forEach(([k, idk]) => {
          const d = L[idk] && list.find(x => x.id === L[idk]); if (!d || L[k]) return;
          const s = L[k] = mkDev(d);
          d.addEventListener('gattserverdisconnected', () => onDrop(L, s));
          link(L, s);
        });
      });
    } catch (e) {}
  }

  // ---------- 0.25초마다 ----------
  const r1 = n => Math.round(n * 10) / 10;
  let last = now(), packClock = 0, idleWait = 0, slowFor = 0, slowSaid = -1000;
  const liveDev = store.get('dev', '') || (() => { const v = Math.random().toString(36).slice(2, 10); store.set('dev', v); return v; })();
  const pack = (L, bye) => ({
    r: L.kid, dev: liveDev + '-' + L.id, ts: Date.now(), bye: bye ? 1 : 0, live: L.live ? 1 : 0, rec: rec ? 1 : 0, c: Math.round(L.cad), p: L.power, i: L.inst,
    w: L.power != null && L.g.w > 0 ? Math.round(L.power / L.g.w * 10) / 10 : null, s: L.speed != null ? r1(L.speed) : null,
    ap: L.pTime > 0 ? Math.round(L.avgP) : null, mp: L.maxP || null, t: Math.round(L.elapsed), q: L.q, pm: L.real ? 1 : 0, lb: L.lb != null ? L.lb : null
  });
  function tick() {
    const t = now(), dt = t - last; last = t; if (dt <= 0) return;
    lanes.forEach(L => {
      const on = [L.s, L.s2].filter(x => x && x.state === 'connected');
      on.forEach(x => x.calc.check(t));
      const k = L.calc = PR.pickCrank(on.map(x => x.calc), t, L.calc);
      let turn = null; on.forEach(x => { const o = x.calc.take(); if (x.calc === k) turn = o; });   // 지난번 뒤로 돈 바퀴와 시간 (평균 케이던스용)
      // 수신 상태: 개수가 아니라 실제로 값이 제때 오는지로 봐요.
      // 케이던스는 센서가 보내는 누적 회전수·시간 차이로 구해서, 중간 값을 몇 개 놓쳐도 숫자는 맞게 나와요. 늦게 오면 '느림', 아예 안 오면 '끊김'
      L.rx = L.rx.filter(x => t - x <= 10);
      if (k && k.rate > 0) L.spin = t;
      const gap = t - on.reduce((m, x) => Math.max(m, x.calc.lastSeen), -100), pedaling = t - L.spin < 8;
      L.q = !(L.s && L.s.state === 'connected') ? (L.s && L.s.ever && L.s.want ? 3 : 0) : pedaling && gap > 6 ? 2 : pedaling && gap > 2.5 ? 1 : 0;   // 3: 잠들어 끊김, 다시 붙이는 중
      L.rate = L.rx.length / Math.min(10, Math.max(1, t - (L.rx[0] || t)));
      L.live = !!k;
      L.cad = k ? k.rate : 0; SL.cad(L.id, L.cad, rec);
      const g = L.g, ratio = g.ring / g.cog;
      L.speed = L.live ? L.cad * ratio * g.wheel / 1000 * 60 / 1000 : null;
      // 파워미터가 3초 안에 보냈으면 실제 파워. 듀오 한쪽 신호가 끊기면 반쪽 파워를 진짜처럼 세지 않고 다시 올 때까지 기다려요
      let pm = PR.pickPower(on.map(x => x.pw), t, !!(L.s2 && isDuo(L.s) && L.s.sent && L.s2.sent));
      const half = !!(pm && pm.half), pmOn = [L.s, L.s2].some(x => x && (x.cp || x.sent));
      if (half) { pm = null; L.q = 2; }
      // 좌:우 (3초 평균)
      L.bals = (L.bals || []).filter(b => t - b.t <= 3);
      if (pm && pm.left != null && pm.w > 0) L.bals.push({ t, l: pm.left });
      L.lb = pm && L.bals.length ? Math.round(L.bals.reduce((a, b) => a + b.l, 0) / L.bals.length) : null;
      L.real = !!pm;
      if (pm) { L.speed = null; L.vHist = []; L.accel = 0; L.samples.push({ t, w: pm.w }); L.inst = pm.w; }   // 파워미터일 때 기어비 속도는 틀릴 수 있어 안 보내요
      else if (pmOn) { L.speed = null; L.vHist = []; L.accel = 0; L.inst = null; }   // 파워미터 신호가 끊긴 동안 예상 파워로 채우지 않아요
      else if (g.w > 0 && L.speed != null) { let p = estimate(L, L.speed, t, dt); if (L.cad < 1) p = 0; L.samples.push({ t, w: p }); L.inst = p; }
      else { L.vHist = []; L.accel = 0; L.inst = null; }
      L.samples = L.samples.filter(p => t - p.t <= 3);
      L.power = L.inst == null ? null : Math.round(L.samples.reduce((a, p) => a + p.w, 0) / Math.max(1, L.samples.length));
      if (rec && dt < 2) {
        PR.add(L, { dt, cad: L.cad, now: k ? k.now(t) : 0, live: L.live, turn, w: L.inst, real: L.real });
        if (L.live && !pmOn) L.dist += L.cad * ratio / 60 * dt * g.wheel / 1000;
        if (L.speed != null) L.maxS = Math.max(L.maxS, L.speed);
      } else if (rec) PR.cut(L);
    });
    // 0.5초마다 이 화면 칸에 넣고, 팀 코드가 있으면 다른 단체 화면에도 보내요 (쉬는 동안은 2초마다)
    packClock += dt;
    if (packClock >= 0.5) {
      packClock = 0; idleWait -= 0.5;
      const active = rec || lanes.some(L => L.live);
      if (active || idleWait <= 0) {
        idleWait = 2;
        const tx = LV && DS.code() && document.visibilityState === 'visible' ? LV.sender() : null;
        lanes.forEach(L => { if (!L.kid || !(L.s || L.elapsed)) return; const p = pack(L); onPack(p); if (tx) tx.send(DS.code(), p); });
      }
    }
    // 두 명 넘게 신호가 늦으면 이 기기가 센서를 버거워하는 거예요 (20초 넘게 이어지면 한 번 알려요)
    const bad = lanes.filter(L => L.q === 1 || L.q === 2).length;
    if (bad >= 2 || (bad >= 1 && linked() >= 4)) { slowFor += dt; if (slowFor > 20 && t - slowSaid > 120) { slowSaid = t; DS.toast(`센서 ${bad}개 신호가 늦게 와요. 이 기기에 센서가 너무 많은 것 같아요. 한두 명은 다른 기기에서 붙여 주세요`, 'bad', { label: '센서 보기', run: openSheet }); } }
    else slowFor = 0;
    // 붙인 다음 페달을 돌려 회전이 잡히면 그 센서를 확인했다고 표시하고 아이 것으로 기억해요
    lanes.forEach(L => {
      let ch = false;
      if (L.s && !L.s.ok && L.s.state === 'connected' && (L.s.calc.rate > 0 || (L.s.pw && L.s.pw.w > 0))) { L.s.ok = true; ch = true; }
      if (L.s2 && !L.s2.ok && L.s2.state === 'connected' && L.s2.pw && L.s2.pw.w > 0) { L.s2.ok = true; ch = true; }
      if (ch) { remember(L); if (box && !box.hidden) drawSheet(); }
    });
    drawBar();
    // 센서 창이 열려 있으면 페달을 돌린 센서가 어느 아이 줄인지 바로 보여요
    if (box && !box.hidden) box.querySelectorAll('[data-rpm]').forEach(el => { const L = lanes[+el.dataset.rpm]; if (L && L.s && L.s.state === 'connected') el.textContent = (L.live && L.cad >= 1 ? Math.round(L.cad) + 'rpm 돌리는 중 ✓' + (L.real && L.power != null ? ` · 실제 ${L.power}W` : '') : L.s.ok ? '연결됨 ✓' : '연결됨 · 페달을 돌려 보세요') + (L.q === 2 ? ' · 신호 끊김' : L.q === 1 ? ' · 신호 느림' : L.rx.length ? ` · 신호 좋음 (초당 ${L.rate.toFixed(1)}번)` : ''); el.style.color = L.q === 1 || L.q === 2 ? '#a32e00' : ''; });
  }

  // ---------- 저장 ----------
  function record(L) {
    const o = PR.row(L);
    if (L.maxS > 0) o['최고 속도(km/h)'] = r1(L.maxS);
    if (L.dist > 0) o['거리(km)'] = Math.round(L.dist / 10) / 100;
    return o;
  }
  const willSave = L => DS.configured && RIDER_RE.test(L.kid) && L.elapsed >= PR.MIN_SAVE && L.begun;
  // ---------- 시작·종료 (버튼은 단체 화면 아래 줄에 있어요. index.html이 불러요) ----------
  const ready = () => lanes.filter(L => L.kid && (L.s || L.s2));
  /** 시작해도 되는지. 안 되면 까닭을 돌려줘요 */
  function check() {
    const on = lanes.filter(L => L.s || L.s2);
    if (on.some(L => !L.kid)) return '센서를 붙인 줄마다 누가 타는지 골라 주세요';
    if (new Set(on.map(L => L.kid)).size !== on.length) return '같은 아이가 두 줄에 있어요. 한 명은 바꿔 주세요';
    return '';
  }
  function begin() { lanes.forEach(L => { Object.assign(L, PR.fresh()); L.sid = DS.newId(); }); rec = true; SL.all('B'); drawAll(); }
  /** 종료를 누른 순간의 기록 (아이마다 한 장). 계속 재고 있어서 취소하면 그대로 이어져요 */
  const snap = () => lanes.filter(L => L.kid && L.begun).map(L => PR.item(L, L.kid, { id: L.sid, vals: record(L), save: willSave(L) }));
  function finish() { rec = false; SL.all('E'); SL.end(); lanes.forEach(L => { Object.assign(L, PR.fresh()); L.sid = ''; }); drawAll(); }
  // 페이지를 닫거나 다른 앱으로 넘어가도 그때까지 기록을 조용히 보내요 (나중에 종료하면 같은 줄을 고쳐 써요)
  function quietSend() { if (rec && DS.beacon) lanes.forEach(L => { if (willSave(L) && L.sid) DS.beacon(APP, record(L), L.sid, L.kid); }); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') quietSend(); });
  window.addEventListener('pagehide', () => {
    quietSend();
    if (LV && DS.code()) lanes.forEach(L => { if (L.kid && L.s) LV.sender().send(DS.code(), pack(L, true)); });
  });

  // ---------- 화면: 센서 창 ----------
  const css = `
#snBox button{font:700 15px "Noto Sans KR",sans-serif;min-height:42px;padding:0 14px;border-radius:12px;border:1px solid #bbbbbb;background:#d9d9d9;color:#0b0b0b;cursor:pointer}
#snBox .go{background:#f26a00;color:#ffffff;border-color:#f26a00}
#snBox,#snPickBox{position:fixed;inset:0;z-index:30;background:rgba(255,255,255,.72);display:flex;align-items:center;justify-content:center;padding:12px}
#snBox[hidden]{display:none}
#snIn,.snIn{width:min(560px,100%);max-height:100%;overflow-y:auto;background:#f4f4f4;border-radius:16px;padding:16px}
#snIn h2,.snIn h2{margin:0;font-size:19px;flex:1}
#snIn .hd{display:flex;align-items:center;gap:8px}
#snIn p,.snIn p{margin:8px 0;color:#595959;font-size:14px}
#snNote{background:#ffdac5;color:#662100;border:1px solid #d63d00;border-radius:10px;padding:8px 10px;font-size:14px}
#snNote b{color:#000000}
.snL{border:1px solid #d5d5d5;border-radius:12px;padding:8px 10px;margin-top:8px;display:flex;flex-direction:column;gap:6px}
.snR{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.snK{font:800 26px/1 "Barlow Condensed","Noto Sans KR",sans-serif!important;letter-spacing:1px;color:#f26a00!important;background:#ffffff!important;border:2px solid #f26a00!important;min-width:84px}
.snK.none{color:#777777!important;border-color:#aaaaaa!important;font-size:18px!important}
.snS{flex:1;display:flex;align-items:center;gap:6px;color:#595959;font-size:13px;min-width:120px}
.snS i{width:10px;height:10px;border-radius:50%;background:#aaaaaa;flex:none}.snS i.ok{background:#0b8f4b}.snS i.wait{background:#d68a00}
.snR small{color:#595959}.snR .ok{color:#0b8f4b}.snR .bad{color:#a32e00}
.snR .need{border-color:#f26a00!important;color:#f26a00!important}
.snL button{min-height:36px!important;padding:0 10px!important;font-size:14px!important;white-space:nowrap}.snS button{flex:none}
.snL .snK{min-height:44px!important}.snL .snK:not(.none){font-size:22px!important}
@media (max-width:560px){.snK~.snS{order:2;flex:1 1 100%}.snK~.snS span{flex:1}.snK~.snS~button{margin-left:auto}}
.snL .lk{background:none!important;border:0!important;color:#595959!important;text-decoration:underline;font-size:12px!important;padding:0 4px!important}
.snPick{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.snPick button{font:800 22px "Barlow Condensed","Noto Sans KR",sans-serif!important;min-width:72px}
.snFoot{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px}`;
  let box;
  function mount(opts) {
    opts = opts || {};
    onPack = opts.onPack || onPack; onBar = opts.onBar || onBar;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    box = document.createElement('div'); box.id = 'snBox'; box.hidden = true;
    box.innerHTML = '<div id="snIn" role="dialog" aria-modal="true" aria-label="이 기기에 센서 붙이기"></div>';
    document.body.appendChild(box);
    box.addEventListener('click', onSheet);
    window.addEventListener('daese-prof', () => { lanes.forEach(L => { if (L.kid) L.g = gear(L.kid); }); if (!document.querySelector('.ds-back')) drawSheet(); });
    if (DS.profFetch) DS.profFetch();
    release();
    follow(); window.addEventListener('daese-rider', () => { guest = ''; follow(); }); window.addEventListener('pageshow', e => { if (e.persisted) follow(); });
    if (lanes.length) restore();
    takeFromPedal();
    drawAll();
    setInterval(tick, 250);
  }
  const gone = new Set();   // 이 화면에서 '빼기'한 아이: 첫 줄을 저절로 채울 때 다시 넣지 않아요
  function openSheet() {
    if (!lanes.length) lanes.push(newLane(firstKid(gone)));
    keepLanes(); box.hidden = false; drawAll();
  }
  // 아래 줄에 쓸 센서 상태
  function drawBar() { onBar({ lanes: lanes.length, on: linked(), slow: lanes.filter(L => L.q === 1 || L.q === 2).map(L => L.kid || '?'), sleep: lanes.filter(L => L.q === 3 && !(L.s && L.s.far)).map(L => L.kid || '?'), far: lanes.filter(L => L.q === 3 && L.s && L.s.far).map(L => L.kid || '?') }); }
  function drawSheet() {
    if (!box || box.hidden) return;
    const n = linked();
    box.querySelector('#snIn').innerHTML = `<div class="hd"><h2>이 기기에 센서 붙이기</h2><button data-a="close">닫기</button></div>
<p>아이마다 케이던스 센서나 파워미터를 하나씩 붙여요. 파워미터가 붙은 아이는 실제 파워가 나와요. 붙인 뒤 크랭크를 돌려 보면 어느 줄인지 rpm이 떠요. 이니셜을 고르면 그 아이 몸무게·자전거·기어로 파워를 어림하고, 종료를 누르면 아이마다 자기 이니셜로 저장돼요.</p>
${note ? `<div id="snNote">${note}</div>` : ''}
${!bt ? `<div id="snNote">${isApple ? '<b>아이폰·아이패드 사파리와 크롬은 블루투스 센서를 못 붙여요.</b> App Store의 <b>Bluefy</b>로 이 주소를 열어 주세요.' : '<b>이 브라우저는 블루투스 센서를 못 붙여요.</b> 크롬이나 엣지로 열어 주세요.'}</div>` : ''}
${lanes.map((L, i) => {
      const s = L.s, st = s ? s.state : '';
      const sen = !bt ? '<span>블루투스 안 됨</span>' : !s ? (kidSen(L.kid).length ? `<button data-a="sensor" data-i="${i}">${esc(L.kid)} 센서 붙이기</button><small>${esc(kidSen(L.kid).join(' + '))}</small><button class="lk" data-a="sensorAny" data-i="${i}">다른 센서</button>` : `<button data-a="sensor" data-i="${i}">센서 붙이기</button>`) + `<button class="lk" data-a="sensorAll" data-i="${i}">안 보이면 모든 기기</button>`
        : `<i class="${st === 'connected' ? 'ok' : st === 'connecting' ? 'wait' : ''}"></i><span>${esc(s.name)} · <b data-rpm="${i}">${stTxt(s)}</b></span>${st !== 'connected' && s.far && s.ever ? `<button data-a="find" data-i="${i}">다시 찾기</button>` : st !== 'connected' && (st === 'idle' || s.ever) ? `<button data-a="relink" data-i="${i}">연결</button>` : ''}<button data-a="unsensor" data-i="${i}" aria-label="센서 빼기">✕</button>`;
      const s2 = L.s2, st2 = s2 ? s2.state : '';
      const duo = !bt || !isDuo(L.s) ? '' : s2
        ? `<div class="snR"><div class="snS"><i class="${st2 === 'connected' ? 'ok' : st2 === 'connecting' ? 'wait' : ''}"></i><span>반대쪽 ${esc(s2.name)} · ${st2 === 'connected' ? (s2.ok ? '연결됨 ✓' : '연결됨 · 페달을 돌려 보세요') : stTxt(s2)}</span>${st2 !== 'connected' && s2.far && s2.ever ? `<button data-a="find" data-i="${i}">다시 찾기</button>` : st2 !== 'connected' && (st2 === 'idle' || s2.ever) ? `<button data-a="relink2" data-i="${i}">연결</button>` : ''}<button data-a="unsensor2" data-i="${i}" aria-label="반대쪽 페달 빼기">✕</button></div></div>`
        : `<div class="snR"><button data-a="sensor2" data-i="${i}">듀오 반대쪽 페달 붙이기</button>${mineFor(L, true).length ? `<button class="lk" data-a="sensor2Any" data-i="${i}">다른 센서</button>` : ''}<button class="lk" data-a="sensor2All" data-i="${i}">안 보이면 모든 기기</button><small>듀오는 페달 두 개를 다 붙여야 양발 파워가 나와요</small></div>`;
      const g = L.g;
      const info = !L.kid ? '<small>이니셜을 눌러 누가 타는지 골라요</small>'
        : g.w > 0 ? `<small>${g.w}kg · 자전거 ${g.bike}kg · ${g.ring}/${g.cog} · ${esc(g.tire)}</small><button data-a="prof" data-i="${i}">아이 정보</button>`
          : `<button class="need" data-a="prof" data-i="${i}">${esc(L.kid)} 몸무게 넣기 (파워에 필요)</button>`;
      return `<div class="snL"><div class="snR"><button class="snK${L.kid ? '' : ' none'}" data-a="kid" data-i="${i}"${L.kid && DS.adA ? DS.adA(L.kid) : ''} aria-label="${i + 1}번 아이 고르기">${esc(L.kid || '누구?')}</button><div class="snS">${sen}</div>${rec ? '' : `<button data-a="del" data-i="${i}">빼기</button>`}</div>${duo}<div class="snR">${info}</div></div>`;
    }).join('')}
<div class="snFoot">${lanes.length < MAX && !rec ? '<button data-a="add">+ 아이 하나 더</button>' : ''}<button class="go" data-a="close">다 붙였어요</button></div>
<p>센서는 기기마다 붙는 개수가 달라요${n ? ` (지금 ${n}개 연결)` : ''}. 더 안 붙으면 다른 기기에서도 단체 화면을 열고 붙이면 모두 한 화면에 나와요.</p>
${!bt || isApple || ANDROID ? '' : AUTO ? '<p>크롬 실험 기능이 켜져 있어서 오래 쉬었다 돌려도 저절로 다시 붙어요.</p>' : '<p>3분 넘게 쉬면 크롬이 센서를 잊어요. 그때 <b>다시 찾기</b>를 한 번 누르면 돌리는 센서가 다 같이 붙어요. <a href="../guide/#live">누르지 않는 방법</a></p>'}`;
  }
  // 잠든 센서는 '끊김' 대신 깨우면 다시 붙는다고 알려 줘요
  const stTxt = s => s.state === 'connected' ? '연결됨' : s.far && s.ever ? '오래 쉬어서 크롬이 센서를 잊었어요 · 돌리면서 다시 찾기' : s.state === 'connecting' ? (s.ever ? '잠깐 끊김 · 크랭크를 돌리면 다시 붙어요' : '연결 중') : '끊김';
  const drawAll = () => { drawBar(); drawSheet(); };
  function chooseKid(title, except) {
    return new Promise(resolve => {
      const mine = (DS.kids ? DS.kids() : []).filter(r => !except.includes(r));
      const back = document.createElement('div'); back.id = 'snPickBox'; back.style.zIndex = 35;
      back.innerHTML = `<div class="snIn" role="dialog" aria-modal="true"><h2>${esc(title)}</h2>
 <p>${mine.length ? '이 기기에 고른 아이들이에요. 다른 아이는 다른 이니셜을 눌러요.' : '다른 이니셜을 눌러 이니셜을 골라요.'}</p>
 <div class="snPick">${mine.map(r => `<button data-r="${esc(r)}"${DS.adA ? DS.adA(r) : ''}>${esc(r)}</button>`).join('')}</div>
 <div class="snFoot"><button data-r="?">다른 이니셜</button><button data-r="">닫기</button></div></div>`;
      document.body.appendChild(back);
      back.addEventListener('click', async e => {
        const b = e.target.closest('button[data-r]');
        if (!b && e.target !== back) return;
        back.remove();
        let r = b ? b.dataset.r : '';
        if (r === '?') {
          const keep = DS.rider();
          r = await DS.pick({ title, note: '이니셜을 고르거나 써요. 기록은 이니셜로만 저장돼요.', remember: false });
          DS.setRider(keep);
          if (r === '-') r = '';
          if (r && except.includes(r)) { DS.toast(`${r}는 벌써 다른 줄에 있어요`, 'bad'); r = ''; }
        }
        resolve(r || '');
      });
    });
  }
  async function onSheet(e) {
    if (e.target === box) { box.hidden = true; return; }
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const a = b.dataset.a, i = +b.dataset.i, L = lanes[i];
    if (a === 'close') { box.hidden = true; note = ''; return; }
    // 줄 더하기: 아무 아이나 미리 채우지 않고 누가 타는지 바로 골라요 (뺀 아이가 다시 들어오지 않게)
    if (a === 'add') {
      if (rec || lanes.length >= MAX) return;
      const r = await chooseKid(`${lanes.length + 1}번 센서는 누가 타나요?`, lanes.map(x => x.kid).filter(Boolean));
      if (!r || rec || lanes.length >= MAX || lanes.some(x => x.kid === r)) return;
      lanes.push(newLane(r)); keepLanes(); drawAll(); return;
    }
    if (!L) return;
    if (a === 'find') findAll();
    else if (a === 'sensor') pickSensor(L);
    else if (a === 'sensor2') pickSensor(L, true);
    else if (a === 'sensorAny') pickSensor(L, false, 'any');
    else if (a === 'sensorAll') pickSensor(L, false, 'all');
    else if (a === 'sensor2Any') pickSensor(L, true, 'any');
    else if (a === 'sensor2All') pickSensor(L, true, 'all');
    else if (a === 'relink' || a === 'relink2') relink(L, a === 'relink' ? L.s : L.s2);
    else if (a === 'unsensor') { drop(L, L.s2); drop(L, L.s); L.devId = L.devId2 = ''; keepLanes(); drawAll(); }
    else if (a === 'unsensor2') { drop(L, L.s2); L.devId2 = ''; keepLanes(); drawAll(); }
    else if (a === 'del') { drop(L, L.s2); drop(L, L.s); if (L.kid) { gone.add(L.kid); onPack(pack(L, true)); } lanes.splice(i, 1); keepLanes(); if (!lanes.length) box.hidden = true; drawAll(); }
    else if (a === 'kid') {
      if (rec) { DS.toast('기록 중에는 아이를 바꿀 수 없어요. 종료를 먼저 눌러요.', 'bad'); return; }
      const r = await chooseKid(`${i + 1}번 센서는 누가 타나요?`, lanes.filter(x => x !== L).map(x => x.kid).filter(Boolean));
      if (!r) return;
      swap(L, r); if (phone.matches && lanes.length === 1) ride(r); drawAll();
      if (!(L.g.w > 0) && DS.profEdit) { await DS.profEdit(r, { need: 'w', note: `${r} 몸무게를 넣으면 파워가 나와요. 자전거·기어·타이어도 넣으면 더 맞아요. 모르는 칸은 비워 둬요.` }); L.g = gear(r); drawAll(); }
    }
    else if (a === 'prof' && L.kid && DS.profEdit) { await DS.profEdit(L.kid); L.g = gear(L.kid); drawAll(); }
  }

  window.DaeseSensors = { mount, who, follow, guest: () => phone.matches ? guest : '',  find: findAll, open: openSheet, count: () => lanes.length, recording: () => rec, ready, check, begin, snap, finish };
})();
