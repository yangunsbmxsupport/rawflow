/* RAW FLOW 단체 경기: 단체 화면의 두 번째 모습이에요. 평로라에서 페달을 돌리면 내 선수가 BMX 경기장을 달려요 (뒤에서 본 모습).
   - 출발 전: 닫힌 게이트 위에 나란히 서서 제자리에서 페달만 돌려요. 코치가 출발을 누르면 랜덤게이트 신호가 나오고, 마지막 긴 삐에 게이트가 열려요.
   - 빠르기: 아이마다 추정 속도를 그대로 써요 (회전 수 × 그 아이 기어비 × 바퀴 둘레). 기어를 안 넣은 아이는 44/16으로 치고, 출발 전에 알려 줘요.
   - 기록은 게이트가 열린 순간부터 재요. 들어오는 대로 1등부터 기록이 떠요.
   - 모글을 넘는 모습은 모글 모양과 빠르기로 저절로 정해져요. 자기 최고 회전 수에 견줘서 정말 빠르면 점프, 적당히 빠르면 매뉴얼(리듬 구간에서 조금 더 빠르면 더블매뉴얼),
     느리면 어디서든 펌핑으로 넘어가요. 보기에만 그렇고 순위는 달린 거리로만 정해요.
   - 화면 높이와 크기는 달리는 동안 그대로 있어요. 모글에서는 선수만 오르내려요 (화면까지 따라 움직이면 어지러워요).
   - 게이트 힐: 내리막에서 붙는 속도를 페달 속도에 더해요. 누구나 똑같이 붙고, 첫 직선을 달리며 사라져요 (아래 칸에는 자기 페달 속도만 나와요).
   - 슈퍼크로스 경기장의 첫 모글은 잔디 위를 뛰어넘는 긴 점프예요. 게이트가 열린 뒤 첫 모글까지 가장 빠른 속도(페달 + 내리막)가 성인 선수 속도(GAP_KMH)를 넘어야 끝까지 날아가요.
     기준은 모두 같아요. 아이들은 못 넘는 게 보통이고, 못 넘으면 잔디로 내려가 잠깐 느려졌다가 그대로 이어 달려요. 넘으면 크게 축하해 줘요.
   색은 모두 rgb()로 적어요. 다른 팀 사이트를 만들 때 이 파일은 rgb(242,106,0)만 그 팀 색으로 바뀌고 나머지는 그대로예요 (tools/make-team-site.js). */
(function () {
  'use strict';
  const PER_REV = 44 / 16 * 1.515, V_MIN = 4.5, MAX = 12;   // 안 넣은 기어는 44/16·20인치 (한 바퀴 4.17m)
  // 점프·매뉴얼: 지금 회전 수가 자기 최고의 몇 배일 때 하는지. JUMP 넘으면 점프, MAN 넘으면 매뉴얼, 모자라면 펌핑 (모글 모양과 상관없이 똑같아요). DBL은 리듬 구간의 더블매뉴얼
  const JUMP = .84, DBL = .76, MAN = .68;
  const GAP_KMH = 60;     // 슈퍼크로스 첫 점프를 넘는 속도(km/h). 국제사이클연맹(UCI) 안내: 8m 게이트 힐은 엘리트용이고, 엘리트 선수는 시속 60km 가까이 내요. 진짜 센서로 달려 보고 이 숫자만 바꾸면 돼요
  const BEST0 = 130;      // 아직 기록이 없는 아이의 처음 최고 회전 수 (한 번 달리면 자기 숫자로 바뀌어요)
  const DROP = .52;       // 게이트 힐 1m마다 붙는 속도 (m/s). 8m면 시속 15km, 5m면 시속 9km쯤. 다 살리면 8m에서 시속 45km라 많이 줄인 어림값이에요
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 선수 그림·색·꾸미기는 live/rider.js에 있어요 (아이 정보에서도 같이 써요)
  const D = window.DaeseRider, { rgb, mixC, lum, inkOn, PAL, SKIN, rr, draw: drawRider } = D;

  // ---------- 경기장 ----------
  // len: 실제 길이(m). 강화 350(2025 국제대회 안내서), 나고야 330(아시안게임 공식 안내), 런던 450(영국 사이클 연맹)은 찾은 숫자이고, about: 1은 어림값이에요
  // (양양·세종은 찾은 숫자가 없어서 우리 팀 대회 기록을 강화와 견줘 어림했어요). 코너 모양은 라인 그리기 게임과 같고, 해외는 비슷하게 만들었어요
  // hill: 게이트 힐 높이(m). 강화 5(2025 국제대회 안내서), 나고야 5(아시안게임 공식 안내), 도쿄 8(올림픽 공식 안내), 런던 8(영국 사이클 연맹)은 찾은 숫자이고, hillAbout: 1은 어림값이에요
  // 이름은 대한사이클연맹 경기장 안내(강화·양양·세종), 아이치현(나고야), 올림픽 공식 안내(도쿄·파리·런던)를 따랐어요
  // (파리는 국제연맹 안내서의 올림픽 기준 8m). sx: 1은 슈퍼크로스 경기장
  // segs: ['hill', m], ['S' 직선, m, '모글들'], ['T' 코너, 각도, 반지름], ['R' 리듬 구간, m]. 다 더한 길이를 len에 맞춰 늘이거나 줄여요
  // 모글: D 더블, T 테이블탑, U 두 번 오르는 모글, G 잔디 위를 뛰어넘는 긴 첫 점프. 뒤 숫자는 직선이 시작하고 몇 m인지. 놓인 차례는 우리가 정했어요 (실제 경기장과 달라요)
  const TRACKS = [
    { id: 'gh', name: '강화 아시아드 BMX 경기장', land: '인천 강화', len: 350, hill: 5, segs: [['hill', 14], ['S', 66, 'D16 T31 D48'], ['T', 180, 9.5], ['S', 70, 'U6 D23 T38 U55'], ['T', -180, 9], ['R', 44], ['S', 22, 'T5'], ['T', 180, 10], ['S', 58, 'D10 U28']] },
    { id: 'yy', name: '양양 BMX 경기장', land: '강원 양양', len: 320, about: 1, hill: 5, hillAbout: 1, segs: [['hill', 12], ['S', 56, 'D14 T28 D43'], ['T', 180, 8.5], ['S', 58, 'U6 D22 T38'], ['T', -90, 10], ['S', 14], ['T', -90, 10], ['R', 34], ['S', 18, 'T3'], ['T', 180, 9], ['S', 46, 'U8 D25']] },
    { id: 'sj', name: '세종 BMX 경기장', land: '세종', len: 310, about: 1, hill: 5, hillAbout: 1, segs: [['hill', 12], ['S', 54, 'T14 D29 D42'], ['T', 150, 10], ['S', 60, 'D6 U21 T40'], ['T', -150, 10], ['S', 16, 'D3'], ['R', 36], ['T', 180, 9], ['S', 44, 'T8 U25']] },
    { id: 'ng', name: '나고야 경륜장 BMX 레이스 코스', land: '일본 나고야', len: 330, hill: 5, segs: [['hill', 14], ['S', 58, 'D14 T28 U43'], ['T', -180, 9], ['S', 60, 'U6 T23 D42'], ['T', 180, 9], ['R', 50], ['T', -180, 9], ['S', 52, 'D8 T26']] },
    { id: 'tk', name: '아리아케 어반 스포츠 파크', land: '일본 도쿄', len: 400, about: 1, hill: 8, sx: 1, segs: [['hill', 18], ['S', 72, 'G7 T38 D55'], ['T', 180, 10], ['S', 74, 'D6 U21 T39 D57'], ['T', -180, 10], ['S', 26, 'T6'], ['R', 42], ['T', 180, 10], ['S', 64, 'U10 D32']] },
    { id: 'pr', name: '생캉탱앙이블린 BMX 스타디움', land: '프랑스 파리 근교', len: 400, about: 1, hill: 8, hillAbout: 1, sx: 1, segs: [['hill', 18], ['S', 70, 'G7 D38 T53'], ['T', -180, 10], ['S', 72, 'U6 T23 D40 U55'], ['T', 180, 10], ['R', 42], ['S', 22, 'D5'], ['T', -90, 10], ['S', 14], ['T', -90, 10], ['S', 56, 'T8 D28']] },
    { id: 'ld', name: '리 밸리 벨로파크', land: '영국 런던', len: 450, hill: 8, sx: 1, segs: [['hill', 20], ['S', 84, 'G9 D42 T60'], ['T', 180, 11], ['S', 88, 'T6 U24 D44 U62'], ['T', -180, 11], ['R', 52], ['S', 30, 'D8'], ['T', 180, 11], ['S', 76, 'T10 D30 U50']] }
  ];
  // 모글 옆모습: len 길이, h 높이(m), lip·land 뜨는 곳과 내리는 곳(비율), f(u) 높이 비율
  const up = (u, a, b) => smooth((u - a) / (b - a));
  const KIND = {
    D: { len: 11, h: 1, lip: .3, land: .78, f: u => u < .36 ? up(u, 0, .3) : u < .62 ? mix(1, .22, up(u, .36, .46)) : u < .78 ? mix(.22, .95, up(u, .62, .74)) : .95 * (1 - up(u, .78, 1)) },
    T: { len: 13, h: 1, lip: .24, land: .74, f: u => u < .74 ? up(u, 0, .24) : 1 - up(u, .74, 1) },
    U: { len: 13, h: 1.2, lip: .24, land: .68, f: u => u < .36 ? .5 * up(u, 0, .22) : u < .44 ? mix(.5, .42, up(u, .36, .44)) : u < .68 ? mix(.42, 1, up(u, .44, .6)) : 1 - up(u, .68, 1) },
    // 오르막 4m, 잔디 13m, 내리막 모글. 길이는 찾은 숫자가 없어서 어림했어요
    G: { len: 24, h: 1.7, lip: 4 / 24, land: 19 / 24, grass: [4.4 / 24, 17.4 / 24], f: u => u < 4.2 / 24 ? up(u, 0, 4 / 24) : u < 17.4 / 24 ? 0 : u < 19 / 24 ? .92 * up(u, 17.4 / 24, 19 / 24) : .92 * (1 - up(u, 19.3 / 24, 1)) }
  };
  function course(def) {
    const sgl = def.segs.map(a => a[0] === 'T' ? Math.abs(a[1]) * Math.PI / 180 * a[2] : a[1]), K = def.len / sgl.reduce((a, b) => a + b, 0);
    const jumps = [], turns = [], rolls = [], crests = [], marks = []; let s = 0;
    def.segs.forEach((a, i) => {
      const L = sgl[i] * K;
      if (a[0] === 'T') turns.push([s, s + L, Math.sign(a[1]), a[1] * Math.PI / 180]);
      if (a[0] === 'R') { const m = Math.max(3, Math.round((L - 4) / 5.8)), p = (L - 4) / m; rolls.push([s + 2, s + L - 2, p, .7]); for (let j = 0; j < m; j++) { const c = s + 2 + p * (j + .5); crests.push({ s: c, end: s + 2 + p * (m - .5) }); marks.push([c, 1]); } }
      if (a[0] === 'S') (a[2] || '').split(' ').filter(Boolean).forEach((w, j, all) => {
        const k = w[0], T = KIND[k], at = s + w.slice(1) * K, next = j + 1 < all.length ? s + all[j + 1].slice(1) * K : s + L, room = next - at - .6, len = Math.min(T.len, room), h = T.h * Math.max(.8, len / T.len);
        const o = { k, s: at, len, h, f: T.f, lip: at + len * T.lip, land: at + len * T.land }; if (T.grass) o.grass = T.grass.map(u => at + len * u); jumps.push(o);
        marks.push([o.lip, 2]); if (k !== 'U') marks.push([o.land, 1]); else marks.push([at + len * .6, 2]);
      });
      s += L;
    });
    marks.sort((a, b) => a[0] - b[0]);
    // 붙어 있는 같은 쪽 코너도 하나씩 부드럽게 들어가고 나와요
    const turnAt = x => { for (const [a, b, d] of turns) if (x > a && x < b) { const e = Math.min(7, (b - a) * .4); return d * smooth((x - a) / e) * smooth((b - x) / e); } return 0; };
    // 게이트 힐: 평평한 2.2m 다음에 곧게 내려가요. 그림에서는 높이를 조금 낮춰 그려요
    const H0 = 2.2, HL = sgl[0] * K - H0, HV = def.hill * .8, ramp = u => { u = clamp(u, 0, 1); const a = .22; return u < a ? u * u / (2 * a * (1 - a)) : u > 1 - a ? 1 - (1 - u) * (1 - u) / (2 * a * (1 - a)) : (u - a / 2) / (1 - a); };
    const hill = x => HV * (1 - ramp((x - H0) / HL));
    /** 내리막에서 붙은 속도(m/s). 어디를 지나는지로만 정해서 누구나 똑같아요 */
    const roll = x => def.hill * DROP * ramp((x - H0) / HL) * (1 - smooth((x - H0 - HL) / 50));
    const bump = x => {
      for (const j of jumps) if (x > j.s && x < j.s + j.len) return j.h * j.f((x - j.s) / j.len);
      for (const r of rolls) if (x > r[0] && x < r[1]) { const y = Math.sin((x - r[0]) / r[2] * Math.PI); return r[3] * y * y; }
      return 0;
    };
    // 작은 지도: 위에서 본 길
    const p = []; let x = 0, y = 0, h = 0;
    for (let d = 0; d <= def.len; d += 1) { p.push([x, y]); for (const [a, b, , ang] of turns) if (d >= a && d < b) h += ang / (b - a); x += Math.cos(h); y += Math.sin(h); }
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
    const map = { p: p.map(q => [q[0] - x0, q[1] - y0]), w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
    const mapAt = d => { const f = clamp(d, 0, def.len - .01), i = Math.min(p.length - 1, Math.floor(f)), t = f - i, a = map.p[i], b = map.p[Math.min(i + 1, p.length - 1)]; return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; };
    return { def, goal: def.len, jumps, turns, rolls, crests, marks, gap: jumps.find(j => j.k === 'G') || null, turnAt, hill, roll, bump, H0, HL, steep: HV / HL / .78, ground: d => hill(d) + bump(d), map, mapAt };
  }
  const long = d => (d.about ? '약 ' : '') + d.len + 'm', high = d => (d.hillAbout ? '약 ' : '') + d.hill + 'm';

  // ---------- 출발 신호: RAW FLOW 랜덤게이트와 같은 소리·같은 간격·같은 설정 ----------
  const HZ = 632, SHORT = .06, GAPS = .12, LONG = 2.25;
  let crowdP = null; const HERE = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');
  /* 진짜 녹음 두 개를 위키미디어 공용에서 바로 들려줘요 (둘 다 자유롭게 써도 되는 소리).
     F1 관중 함성·박수·나팔: WebbFilmsUK, CC BY 4.0 (경기장 고르기 아래에 이름을 적어요) / 박수와 '우후' 외침: starlite, 공개(퍼블릭 도메인)
     둘 다 못 불러오면 live/crowd.mp3 (컴퓨터로 만든 소리)를 써요 */
  const CHEER = ['9/94/F1-Race-Crowd-Applause-Air-Horns.wav', 'a/a8/Clapping_hurray.ogg'].map(p => `https://upload.wikimedia.org/wikipedia/commons/transcoded/${p}/${p.split('/')[2]}.mp3`);
  let cheerReal = false;
  const grab = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); });
  const crowdFile = () => crowdP || (crowdP = (window.DaeseCrowd ? Promise.resolve(window.DaeseCrowd()).then(a => [null, null, a])
    : Promise.all(CHEER.map(u => grab(u).catch(() => null))).then(l => { cheerReal = !!l[0]; return l[0] || l[1] ? l : grab(HERE + 'crowd.mp3?v=1').then(a => [null, null, a]); })).catch(e => { crowdP = null; throw e; }));
  const WIND = .42, ROLL = 1;   // 달리는 소리 크기
  const sig = (() => {
    let ctx = null, master = null, roar = null, roll = null, gen = 0, nodes = [], timers = [];
    const set = () => { const d = { voice: 'en', rMin: .1, rMax: 2.7, vol: .9 }; try { return Object.assign(d, JSON.parse(localStorage.getItem('daese_rgate') || 'null') || {}); } catch (e) { return d; } };
    const DS = () => window.Daese && window.Daese.sound;
    function ensure() {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      if (ctx && ((DS() && DS().bad(ctx)) || ctx.state === 'closed' || ctx.state === 'interrupted')) { try { ctx.close(); } catch (e) {} ctx = null; }
      if (!ctx) { ctx = new AC({ latencyHint: 'interactive' }); if (DS()) DS().watch(ctx); master = ctx.createGain(); master.connect(ctx.destination); }
      master.gain.value = set().vol;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      return ctx;
    }
    function tone(f, t, dur, type, vol) {
      const o = ctx.createOscillator(), g = ctx.createGain(), v = vol || .5; o.type = type || 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.setValueAtTime(v, t + dur - .004); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02); nodes.push(o); o.onended = () => { nodes = nodes.filter(x => x !== o); };
    }
    function speak(text, lang) {
      return new Promise(res => {
        if (!text || !('speechSynthesis' in window)) { setTimeout(res, text ? 1800 : 600); return; }
        let done = false; const fin = () => { if (!done) { done = true; clearTimeout(to); res(); } };
        const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = .95; u.onend = fin; u.onerror = fin;
        const to = setTimeout(fin, 1500 + text.length * 110);
        try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { fin(); }
      });
    }
    const nap = ms => new Promise(r => { timers.push(setTimeout(r, Math.max(0, ms))); });
    return {
      stop() { this.crowd(0); this.ride(0); gen++; timers.forEach(clearTimeout); timers = []; nodes.forEach(n => { try { n.stop(); } catch (e) {} }); nodes = []; try { speechSynthesis.cancel(); } catch (e) {} if (DS()) DS().off(); },
      /** 버튼을 누른 순간에 불러요. onLight(1~4), 네 번째가 게이트 열림 */
      async run(onLight, onWord) {
        this.stop(); const g = gen, S = set();
        if (DS()) DS().on('playback');
        ensure();
        const live = ctx && (DS() ? await DS().ready(ctx) : await Promise.race([ctx.resume().then(() => true, () => false), new Promise(r => setTimeout(() => r(false), 1500))]));
        if (g !== gen) return;
        if (S.voice !== 'off') {
          onWord(S.voice === 'en' ? 'Riders ready. Watch the gate.' : S.voice === 'ko' ? '라이더 준비. 게이트를 보세요.' : '준비…');
          let said = false;
          if (live && S.voice === 'en' && window.DaeseVoice) { try { await window.DaeseVoice.play(ctx, master, s => nodes.push(s)); said = true; } catch (e) {} }
          if (!said) await speak(S.voice === 'en' ? 'Riders ready. Watch the gate.' : S.voice === 'ko' ? '라이더 준비. 게이트를 보세요.' : '준비', S.voice === 'en' ? 'en-US' : 'ko-KR');
        } else await nap(600);
        if (g !== gen) return;
        const lo = Math.min(S.rMin, S.rMax), hi = Math.max(S.rMin, S.rMax), wait = lo + Math.random() * (hi - lo);
        if (S.voice === 'go') { await nap(wait * 1000); if (g !== gen) return; onLight(4); speak('출발', 'ko-KR'); return; }
        // 소리는 소리 장치 시계에 미리 예약하고, 게이트는 긴 삐가 들리는 순간에 열어요
        let lag = 0;
        if (live) { const T0 = ctx.currentTime + .15 + wait; for (let i = 0; i < 3; i++) tone(HZ, T0 + i * GAPS, SHORT); tone(HZ, T0 + 3 * GAPS, LONG); lag = (ctx.outputLatency || ctx.baseLatency || 0) * 1000; }
        const t0 = performance.now() + (.15 + wait) * 1000 + lag;
        for (let i = 0; i < 4; i++) { await nap(t0 + i * GAPS * 1000 - performance.now()); if (g !== gen) return; onLight(i + 1); }
      },
      /** 관중 함성과 박수: 0~1. 마지막 구간으로 갈수록 커지고, 모두 들어올 때까지 이어져요. */
      crowd(k) {
        if (!ctx || ctx.state !== 'running') return;
        if (roar && roar.ctx !== ctx) roar = null;
        if (!roar) {
          if (!k) return; const c = ctx, v = c.createGain(); v.gain.value = 0; v.connect(master); const o = roar = { v, ctx: c, src: [], k };
          const open = a => a && new Promise((ok, no) => { const p = c.decodeAudioData(a.slice(0), ok, no); if (p && p.catch) p.catch(no); }).catch(() => null);
          crowdFile().then(l => Promise.all(l.map(open))).then(l => {
            if (o.off || ctx !== c) return;
            // 조금 다른 빠르기로 겹쳐서 되풀이가 티 나지 않게: [소리, 빠르기, 크기, 시작하는 곳]
            const [f1, clap, made] = l, mix = made ? [[made, 1, .8, 0], [made, .93, .5, 3.1]] : [[f1, 1, .8, 0], [f1, .95, .55, 14], [clap, 1, f1 ? .6 : .9, 0], [f1 ? null : clap, .94, .6, 5]];
            mix.forEach(([b, rate, vol, from]) => { if (!b) return; const s = c.createBufferSource(), w = c.createGain(); s.buffer = b; s.loop = true; if (made && b.duration > 8.6) { s.loopStart = .5; s.loopEnd = 8.5; } s.playbackRate.value = rate; w.gain.value = vol; s.connect(w); w.connect(v); s.start(0, from % b.duration); o.src.push(s); });
          }).catch(() => {});
        }
        roar.v.gain.setTargetAtTime(k * .75, ctx.currentTime, .5);
        if (!k) { const o = roar; o.off = 1; o.src.forEach(s => { try { s.stop(ctx.currentTime + 2.5); } catch (e) {} }); roar = null; }
      },
      /** 달리는 소리: 바람과, 흙 위를 구르는 바퀴. k 빠르기 0~1, on 땅에 붙어 있는 몫 0~1, hush 작게 할 몫 0~1 (출발 신호·함성을 안 가리게).
          화면이 멈춰서 안 불러 주면 1초 뒤에 저절로 잦아들어요 */
      ride(k, on, hush) {
        if (!ctx || ctx.state !== 'running') { if (!k) roll = null; return; }
        if (roll && roll.ctx !== ctx) roll = null;
        const now = ctx.currentTime;
        if (!k) { if (roll) { const o = roll; roll = null; [o.w, o.d].forEach(x => { x.gain.cancelScheduledValues(now); x.gain.setTargetAtTime(0, now, .25); }); o.src.forEach(x => x.stop(now + 1.5)); } return; }
        if (!roll) {
          // 소리 파일 없이 여기서 만들어요: 쏴 하는 바람과, 작은 흙 알갱이가 튀는 바퀴 소리
          const c = ctx, sr = c.sampleRate, N = Math.round(sr * 3), air = c.createBuffer(1, N, sr), dirt = c.createBuffer(1, N, sr), a = air.getChannelData(0), b = dirt.getChannelData(0);
          for (let i = 0; i < N; i++) a[i] = Math.random() * 2 - 1;
          for (let i = 0, e = 0; i < N; i++) { if (Math.random() < 420 / sr) e = .25 + Math.random() * .75; e *= 1 - 260 / sr; b[i] = (Math.random() * 2 - 1) * (e + .1); }
          const fl = (type, f, Q) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = Q; return x; };
          const go = (buf, f) => { const x = c.createBufferSource(), v = c.createGain(); x.buffer = buf; x.loop = true; v.gain.value = 0; x.connect(f); f.connect(v); v.connect(master); x.start(); return [x, v]; };
          const wf = fl('bandpass', 400, .7), df = fl('bandpass', 420, .8), [ws, w] = go(air, wf), [ds, d] = go(dirt, df);
          roll = { ctx: c, wf, df, ds, w, d, src: [ws, ds] };
        }
        const o = roll, q = 1 - .7 * hush, set = (p, v, tc) => { p.cancelScheduledValues(now); p.setTargetAtTime(v, now, tc); }, gust = 1 + .18 * Math.sin(now * 1.7) + .12 * Math.sin(now * 4.1);
        set(o.wf.frequency, 320 + 900 * k, .2); set(o.df.frequency, 300 + 420 * k, .2); set(o.ds.playbackRate, .55 + .75 * k, .2);
        [[o.w, WIND * Math.pow(k, 1.7) * gust, .2], [o.d, ROLL * Math.pow(k, .8) * on, .06]].forEach(([x, v, tc]) => { set(x.gain, v * q, tc); x.gain.setTargetAtTime(0, now + 1, .3); });
      },
      /** 점프하고 내려앉는 '툭' */
      land(v) {
        if (!roll || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(75, t + .12);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.001, t + .18);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + .2);
      },
      /** 경기가 끝나면 함성과 종소리가 잦아든 뒤에 소리 장치를 쉬게 해요 */
      rest() { this.crowd(0); this.ride(0); const g = gen; timers.push(setTimeout(() => { if (g === gen && DS()) DS().off(); }, 3000)); },
      bell(n) { if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; (n ? [880] : [784, 1047, 1319]).forEach((f, i) => tone(f, t + i * .11, .16, 'triangle', .35)); }
    };
  })();

  // ---------- 화면 ----------
  const CSS = `
.rc{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;background:rgb(8,10,20);overflow:hidden;color:rgb(244,244,244);font:15px/1.4 "Noto Sans KR",system-ui,sans-serif}
.rc *{box-sizing:border-box}.rc canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.rc button{font:700 16px "Noto Sans KR",sans-serif;cursor:pointer}
.rcCells{scroll-padding-bottom:var(--sb,0px);position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:center;pointer-events:none}
.rcC{pointer-events:auto;flex:none;border:0;border-left:2px solid rgb(8,10,20);border-right:2px solid rgb(8,10,20);padding:6px 0 calc(4px + var(--sb,0px));background:rgb(22,24,33);color:rgb(255,255,255);display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;line-height:1;border-radius:10px 10px 0 0}
.rcC>div{display:flex;align-items:center;gap:calc(var(--a)*.06)}.rcC canvas{position:static;inset:auto;width:calc(var(--a)*.62);height:calc(var(--a)*.86);border-radius:calc(var(--a)*.14);background:rgb(74,80,98);flex:none}.rcC canvas[hidden]{display:none}.rcC small{font-size:.3em;font-weight:700;margin-left:.1em}.rcC b{white-space:nowrap;font-variant-numeric:tabular-nums}
.rcLow .rcC{flex-direction:row;gap:10px}.rcLow .rcC small{font-size:.34em}
.rcC b{font:800 var(--a)/1 "Barlow Condensed","Noto Sans KR",sans-serif;letter-spacing:.02em}.rcC b.lg{font-size:calc(var(--a)*.83)}
.rcC span{font:700 var(--b)/1.15 "Barlow Condensed","Noto Sans KR",sans-serif;white-space:nowrap;font-variant-numeric:tabular-nums}
.rcC em{font:normal 800 var(--n)/1.1 "Barlow Condensed","Noto Sans KR",sans-serif;letter-spacing:.06em;color:rgb(120,200,255)}.rcC span i{font-style:normal;font-weight:800;font-size:1.25em;margin-right:.15em}.rcC.off b{color:rgb(150,156,172)}.rcC.off span{color:rgb(255,138,92)}.rcC.cut{outline:5px solid rgb(255,40,40);outline-offset:-5px;animation:rcCut 1s steps(1) infinite}@keyframes rcCut{50%{outline-color:rgba(255,40,40,.25)}}.rcC.up{animation:rcUp .5s ease-out 2}@keyframes rcUp{40%{filter:brightness(1.7)}}

.rcGo{position:absolute;left:50%;transform:translateX(-50%);top:max(12px,7%);z-index:3;display:flex;flex-direction:column;align-items:center;gap:10px;width:min(92%,560px);text-align:center;pointer-events:none}
.rcGo button{pointer-events:auto;min-height:64px;padding:0 54px;border-radius:18px;border:0;background:rgb(242,106,0);color:rgb(0,0,0);font:400 30px/1 "Black Han Sans","Noto Sans KR",sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.5)}
.rcGo p{margin:0;padding:5px 14px;border-radius:99px;background:rgba(0,0,0,.62);font-weight:700}
.rcLt{display:flex;gap:12px}.rcLt i{width:34px;height:34px;border-radius:50%;background:rgb(40,40,48);border:3px solid rgb(0,0,0)}
.rcLt i.r{background:rgb(255,40,40);box-shadow:0 0 18px rgb(255,40,40)}.rcLt i.y{background:rgb(255,200,20);box-shadow:0 0 18px rgb(255,200,20)}.rcLt i.g{background:rgb(0,224,110);box-shadow:0 0 22px rgb(0,224,110)}
.rcEnd{position:absolute;right:10px;bottom:0;z-index:3;min-height:40px;padding:0 14px;border-radius:12px;border:1px solid rgb(90,90,90);background:rgba(0,0,0,.6);color:rgb(244,244,244)}
.rcGo .rcPick{pointer-events:auto;min-height:44px;padding:0 18px;border-radius:12px;border:1px solid rgb(110,110,120);background:rgba(0,0,0,.66);color:rgb(244,244,244);font:700 17px/1 "Noto Sans KR",sans-serif;box-shadow:none}
.rcRow{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.rcGear{pointer-events:auto;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;padding:6px 8px 6px 14px;border-radius:14px;background:rgba(0,0,0,.72);font-weight:700}
.rcGo .rcGear button{min-height:38px;padding:0 14px;border-radius:10px;border:0;background:rgb(64,217,255);color:rgb(0,0,0);font:700 15px/1 "Noto Sans KR",sans-serif;box-shadow:none}
.rcT{position:absolute;z-index:2;left:var(--l);top:var(--y);display:flex;flex-direction:column;gap:3px;pointer-events:none;transition:opacity .25s;font:800 var(--f)/1.15 "Barlow Condensed","Noto Sans KR",sans-serif;font-variant-numeric:tabular-nums}
.rcT div{display:flex;align-items:center;gap:.35em;background:rgba(0,0,0,.74);border-radius:.3em;padding:.08em .45em .08em .1em;animation:rcIn .45s cubic-bezier(.2,1.3,.4,1) both}
.rcT b{min-width:1.35em;text-align:center}.rcT i{font-style:normal;border-radius:.25em;padding:0 .35em;min-width:2.5em;text-align:center}.rcT div:first-child em{color:rgb(242,106,0)}.rcT em{font-style:normal}
@keyframes rcIn{from{transform:translateX(-120%)}to{transform:none}}
.rcPop{position:absolute;z-index:4;left:50%;top:max(8px,2.6%);transform:translateX(-50%);pointer-events:none;display:flex;align-items:stretch;border-radius:14px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.6);font:800 clamp(28px,min(4.4vw,7.5vh),92px)/1.15 "Barlow Condensed","Noto Sans KR",sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap;will-change:transform,opacity;animation:rcPop .4s cubic-bezier(.2,1.5,.4,1) both}
.rcWow{box-shadow:0 0 0 4px rgb(242,106,0),0 8px 30px rgba(0,0,0,.6)}.rcWow b{color:rgb(242,106,0)}.rcPop>*{padding:.08em .4em;font-style:normal}.rcPop b{background:rgb(20,20,26)}.rcPop em{background:rgba(0,0,0,.88)}
@keyframes rcPop{from{transform:translateX(-50%) scale(.3);opacity:0}to{transform:translateX(-50%);opacity:1}}
@media (prefers-reduced-motion:reduce){.rcT div,.rcPop{animation:none}}
.rcTr{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-bottom:12px}.rcTr button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 8px;border-radius:14px;border:2px solid rgb(60,60,70);background:rgb(32,32,38);color:rgb(244,244,244)}.rcTr button.on{border-color:rgb(242,106,0)}
.rcTr small{line-height:1.45;text-align:center}.rcTr b{min-height:2.5em;display:flex;align-items:center;font:800 16px/1.25 "Noto Sans KR",sans-serif;text-wrap:balance}.rcGo .rcPk{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:9px 18px}.rcPk b{font-weight:800}.rcPk small{font-size:.76em;font-weight:500;color:rgb(190,190,200)}.rcH h2 small{font-size:.6em;font-weight:500;color:rgb(166,166,166);white-space:nowrap}
.rcTr svg{width:100%;height:58px}.rcTr span{font:700 22px/1 "Barlow Condensed","Noto Sans KR",sans-serif}.rcTr small{font-weight:500;color:rgb(166,166,166)}
.rcGf{display:grid;grid-template-columns:3em 1fr 1fr;gap:8px;align-items:center;margin-bottom:8px;font-weight:700}.rcGf input{width:100%;min-height:44px;border-radius:10px;border:1px solid rgb(80,80,80);background:rgb(38,38,44);color:rgb(244,244,244);font:700 18px "Noto Sans KR",sans-serif;text-align:center}
.rc [hidden]{display:none!important}
.rcBox{position:absolute;inset:0;container-type:inline-size;z-index:6;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:10px 10px calc(10px + var(--sb,0px))}
.rcBox>div{width:min(880px,100%);max-height:100%;overflow-y:auto;background:rgb(18,18,22);border-radius:18px;padding:16px}
.rcBox h2{margin:0 0 10px;font:400 26px/1.1 "Black Han Sans","Noto Sans KR",sans-serif}
.rcH{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 16px;margin:0 0 10px}.rcBox .rcH h2,.rcBox .rcK{margin:0}.rcBox .rcK{--k:22px;display:flex;flex-wrap:wrap;align-items:center;gap:4px .45em;font:800 var(--k)/1.1 "Barlow Condensed","Noto Sans KR",sans-serif;color:rgb(64,214,255)}.rcK i{font-style:normal;padding:.08em .5em;border-radius:8px;box-shadow:0 0 0 1px rgb(110,110,120)}.rcK span{font:700 max(12px,calc(var(--k)*.55)) "Noto Sans KR",sans-serif;color:rgb(166,166,166)}
.rcL{display:grid;gap:6px;grid-auto-flow:column;grid-template-rows:repeat(var(--r),auto);grid-auto-columns:minmax(0,1fr)}
.rcL div{display:grid;grid-template-columns:2.2em 4.6em 1fr auto;align-items:center;gap:8px;padding:5px 10px;border-radius:12px;background:rgb(34,34,40);font:800 24px/1.1 "Barlow Condensed","Noto Sans KR",sans-serif;font-variant-numeric:tabular-nums}
.rcL div em{font-style:normal;white-space:nowrap}.rcL div.w .rcTm{color:rgb(242,106,0);font-size:32px}.rcL i{font-style:normal;text-align:center;border-radius:8px;padding:2px 0;box-shadow:0 0 0 1px rgb(110,110,120)}
.rcL s{display:none;text-decoration:none}.rcL small{min-width:11.5em;font:700 13px "Noto Sans KR",sans-serif;color:rgb(166,166,166);white-space:nowrap}
.rcSel{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}.rcSel button{min-height:60px;border-radius:14px;border:2px solid rgb(70,70,78);background:rgb(32,32,38);color:rgb(150,150,158);font:800 27px/1 "Barlow Condensed","Noto Sans KR",sans-serif}.rcSel button[aria-pressed="true"]{background:rgb(244,244,244);border-color:rgb(244,244,244);color:rgb(0,0,0)}.rcSel button small{display:block;margin-top:5px;font:700 12px/1 "Noto Sans KR",sans-serif;opacity:.72}.rcNum{grid-template-columns:repeat(auto-fill,minmax(76px,1fr))}.rcSel.rcNum button{min-height:72px;font-size:40px;color:rgb(244,244,244)}.rcSel button:disabled{opacity:.4}.rcF i{flex:1}.rcBox h2 em{font-style:normal;color:rgb(242,106,0)}.rcF button:disabled{opacity:.4}
.rcF{display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap}.rcF button{min-height:46px;padding:0 18px;border-radius:12px;border:1px solid rgb(80,80,80);background:rgb(40,40,46);color:rgb(244,244,244)}
.rcF .go{background:rgb(242,106,0);border-color:rgb(242,106,0);color:rgb(0,0,0)}.rcRs .rcF .go{background:rgb(255,255,255);border-color:rgb(255,255,255)}
.rcBox p{margin:0 0 10px;color:rgb(166,166,166);font-size:14px}
@container (max-width:640px){.rcPop{top:17%}.rcWow{top:24%}.rcL{grid-auto-flow:row;grid-template-rows:none}.rcL div{font-size:19px;padding:3px 8px;grid-template-columns:2.15em 3.6em 1fr auto;gap:6px}.rcL div.w .rcTm{font-size:25px}}
@container (min-width:641px) and (max-width:999px){.rcL.two div{grid-template-columns:2.15em 3.6em 1fr;row-gap:2px}.rcL.two small{grid-column:1/-1;min-width:0}.rcL.two s{display:inline}.rcL.two br{display:none}}
@container (max-width:460px){.rcL div{grid-template-columns:2.15em 3.6em 1fr;padding:6px 8px}.rcL small{grid-column:1/-1;min-width:0}.rcL s{display:inline}.rcL br{display:none}}
@media (max-width:640px){.rcGo button{min-height:52px;font-size:24px;padding:0 40px}.rcLt{gap:9px}.rcLt i{width:25px;height:25px}}
@media (min-height:600px){@container (min-width:1000px){.rcBox>.rcRs{--f:min(3cqw,5.2vh);width:min(96%,calc(var(--f)*32));padding:calc(var(--f)*.6)}.rcRs h2{font-size:var(--f)}.rcBox .rcRs .rcK{--k:calc(var(--f)*.85)}.rcRs .rcL{gap:calc(var(--f)*.18)}.rcRs .rcL div{font-size:var(--f);padding:calc(var(--f)*.12) calc(var(--f)*.4);gap:calc(var(--f)*.35);grid-template-columns:2.15em 3.4em 1fr auto}.rcRs .rcL div.w .rcTm{font-size:calc(var(--f)*1.15)}.rcRs .rcL small{font-size:calc(var(--f)*.42)}.rcRs .rcF button{min-height:calc(var(--f)*1.5);font-size:calc(var(--f)*.62);padding:0 calc(var(--f)*.7)}}}
@media (max-height:480px){.rcGo{top:6px;gap:6px}.rcGo button{min-height:46px;font-size:22px}.rcGo p{font-size:13px}.rcL div{font-size:18px;padding:2px 8px}.rcL div.w .rcTm{font-size:22px}.rcBox>div{padding:10px}.rcBox h2{font-size:20px;margin-bottom:6px}.rcH{margin-bottom:6px}.rcBox .rcK{--k:18px}.rcF{margin-top:8px}.rcF button{min-height:38px}}`;

  const KEY = 'daese_race_kits';
  /** root 안에 경기 화면을 만들어요. opt.riders(): [{ key, cad, live }] (단체 화면이 받은 값 그대로) */
  function mount(root, opt) {
    opt = opt || {};
    if (!document.getElementById('rcCss')) { const st = document.createElement('style'); st.id = 'rcCss'; st.textContent = CSS; document.head.appendChild(st); }
    const el = document.createElement('div'); el.className = 'rc';
    el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="rcGo"><div class="rcLt" hidden><i></i><i></i><i></i><i></i></div><button type="button" class="rcB">출발</button><div class="rcRow"><button type="button" class="rcPick rcPk"></button>${opt.solo ? '' : '<button type="button" class="rcPick rcWhoB"></button>'}${opt.solo && opt.pickMe ? '<button type="button" class="rcPick rcMe"></button>' : ''}${opt.solo ? '<button type="button" class="rcPick rcFit">캐릭터 꾸미기</button>' : ''}${opt.exit ? '<button type="button" class="rcPick rcOut">단체 화면</button>' : ''}</div><p class="rcM" role="status"></p><div class="rcGear rcNap" hidden></div><div class="rcGear" hidden></div></div><div class="rcT"></div><div class="rcPops"></div><button type="button" class="rcEnd" hidden>그만하기</button><div class="rcCells"></div><div class="rcBox" hidden></div>`;
    root.appendChild(el);
    const q = s => el.querySelector(s), cv = q('canvas'), g = cv.getContext('2d', { alpha: false }), cells = q('.rcCells'), box = q('.rcBox');
    let saved = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } })();   // 이니셜 -> { k: 옷 번호, o: 자리 }
    const keep = () => { if (!opt.demo) try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} };

    const R = [];            // 선수들. 배열 순서 = 레인 순서
    // 달릴 아이 고르기: 몇 명인지 누르고(n), 그 수만큼 이니셜을 골라요(on). 고른 아이만 게이트에 서고 화면 크기도 그 수에 맞아요. 날이 바뀌면 다시 물어봐요.
    // 안 고른 아이 센서는 아무것도 건드리지 않아요. 단체 화면이 그대로 붙잡고 있고, 잠들면 거기서 다시 붙여요
    const GKEY = 'daese_race_on', DAY = () => new Date().toDateString(), G = Object.assign({ on: [], day: '', ran: [] }, (() => { try { return opt.demo ? null : JSON.parse(localStorage.getItem(GKEY) || 'null'); } catch (e) { return null; } })());
    const keepG = () => { if (!opt.demo) try { localStorage.setItem(GKEY, JSON.stringify(G)); } catch (e) {} };
    const picked = () => G.on.length > 0 && G.day === DAY(), isIn = k => !picked() || G.on.includes(k);
    // 센서가 잠들거나 폰이 꺼져 잠깐 안 보이는 아이도 20분은 목록에 그대로 둬요
    const seen = new Map(), AWAY = 20 * 60000;
    function riders() {
      const now = Date.now(), list = opt.riders ? opt.riders() : [], on = new Set(list.map(d => d.key));
      list.forEach(d => { if (d.bye) seen.delete(d.key); else seen.set(d.key, { d, at: now }); });
      for (const [k, x] of seen) if (!on.has(k)) { if (now - x.at > AWAY) seen.delete(k); else list.push(Object.assign({}, x.d, { cad: 0, sp: x.d.sp == null ? null : 0, live: false })); }
      return mode === 'idle' ? list.filter(d => !(d.bye && d.mine)) : list;   // 이 기기 센서에서 뺀 아이는 바로 사라져요
    }
    const SKEY = 'daese_race_sound', RS = { on: (() => { try { return localStorage.getItem(SKEY) !== 'off'; } catch (e) { return true; } })() };   // 달리는 소리(바람·바퀴)를 들을지
    const TKEY = 'daese_race_track', T0 = (() => { try { return localStorage.getItem(TKEY); } catch (e) { return null; } })();
    let all = [];
    // 폰에서 혼자 탈 때 나올 아이: 이 폰에서 지금 고른 아이 (opt.me, 첫 화면의 우리 아이와 같아요). 달리는 중에는 안 바뀌어요
    const soloOf = () => mode !== 'idle' && R[0] ? all.find(d => d.key === R[0].key) : all.find(d => opt.me && d.key === opt.me()) || all.find(d => d.mine) || all[0];
    let C = course(TRACKS.find(x => x.id === (opt.track || T0)) || TRACKS[0]);
        let mode = 'idle', t = 0, raceT = 0, gate = 0, gateV = 0, firstAt = 0, base = 0, vb = 0, span = 0, stop = 0, listF = 0, pan = 0, W = 0, HH = 0, dpr = 1, cellW = 100, cellH = 90, lights = 0, slowMs = 0, quality = 1;
    const mk = key => ({ key, kit: 0, cad: 0, sp: 0, noGear: false, h: 0, up: 0, live: false, seen: 0, v: 0, s: 0, ph: Math.random() * 6, roll: 0, fin: 0, jump: null, jumps: 0, top: 0, rank: 0, el: null, lastVis: 0, cnt: 0, vis: 0, whip: 0, pv: 0, mn: 0, sq: 0, pu: 0, man: null, mans: 0, free: 0, hi: 0, buf: [], hold: 0, gapped: null, pre: 0, gain: 0, lost: 0 });
    // 꾸미기를 안 한 아이는 남들이 안 입은 색으로 골라 줘요. 꾸민 아이끼리는 옷 색이 겹쳐도 돼요
    function takeKit(r) {
      const S = k => saved[k] && saved[k].k, O = R.filter(x => x !== r), mine = new Set(O.filter(x => !x.own).map(x => x.kit)), used = new Set(mine); all.forEach(d => { const L = d.key !== r.key && D.parse(d.look); if (L) for (let i = 0; i < D.KITS; i++) if (D.base(i).hel === tagI(L)) used.add(i); }); let n = S(r.key);
      if (n == null || n >= D.KITS || used.has(n)) { const far = new Set(all.filter(d => d.key !== r.key).map(d => S(d.key))); n = 0; for (const u of [x => used.has(x) || far.has(x), x => used.has(x), x => mine.has(x)]) { let i = 0; while (i < D.KITS && u(i)) i++; if (i < D.KITS) { n = i; break; } } }
      saved[r.key] = Object.assign({}, saved[r.key], { k: n }); keep(); return n;
    }
    // 그 아이를 알아보는 색 하나: 옷이 검정·하양 같은 차분한 색이면 헬멧 색, 아니면 옷 색
    const CALM = new Set([3, 10, 11, 12, 17]), tagI = L => CALM.has(L.top) ? L.hel : L.top;
    // 브랜드 자전거: 달릴 때는 고른 자전거의 색만 보이고 (이름은 꾸미기 창에만), 구간마다 아주 조금 빠르거나 느려요 (live/bikes.js의 EDGE)
    const BS = window.DaeseBikes, bikeOf = r => BS && BS.get(r.bid, PAL[r.look.bik][1], r.look);
    const zoneAt = x => x > C.goal ? -1 : C.turnAt(x) || C.rolls.some(a => x > a[0] && x < a[1]) ? 2 : C.turns.length && x < C.turns[0][0] ? 0 : 1;
    const edgeOf = r => { if (!BS || !r.bid || r.fin) return 1; const z = zoneAt(r.s); return z < 0 || (z === 1 && r.eff < .8) ? 1 : BS.edge(r.bike, z); };   // 단단함은 세게 밟을 때만
    function dress(r, str) { const own = D.parse(str); r.str = str || ''; r.own = !!own; r.look = own || D.base(r.kit); r.bike = bikeOf(r); r.col = PAL[tagI(r.look)][1]; r.chip = `background:rgb(28,30,40);color:rgb(255,255,255);border-bottom:.13em solid ${rgb(r.col)}`; }
    function sync() {
      all = riders(); let ch = false;
      const list = opt.solo ? [soloOf()].filter(Boolean) : all.filter(d => isIn(d.key)).slice(0, MAX);
      list.forEach(d => { let r = R.find(x => x.key === d.key); if (!r) { if (mode !== 'idle' || R.length >= MAX) return; r = mk(d.key); r.bid = d.bike || ''; dress(r, d.look); R.push(r); r.kit = takeKit(r); dress(r, d.look); ch = true; } else if ((d.look || '') !== r.str || (mode === 'idle' && (d.bike || '') !== r.bid)) { if (mode === 'idle') r.bid = d.bike || ''; dress(r, d.look); if (mode === 'idle') ch = true; } r.cad = d.live === false ? 0 : Math.max(0, +d.cad || 0); r.sp = d.live === false ? 0 : d.sp != null ? Math.max(0, +d.sp || 0) : r.cad / 60 * (+d.rev || PER_REV); r.h = +d.h > 80 && +d.h < 230 ? +d.h : 0; r.noGear = !!d.noGear; r.rec = +d.best || 0; r.live = d.live !== false; r.none = !!d.none; r.seen = t; });
      for (let i = R.length - 1; i >= 0; i--) { const r = R[i]; if (!list.some(d => d.key === r.key)) { r.cad = 0; r.sp = 0; r.live = false; if (mode === 'idle') { R.splice(i, 1); ch = true; } } }
      if (ch) { R.sort((a, b) => ((saved[a.key] || {}).o ?? 99) - ((saved[b.key] || {}).o ?? 99)); build(); }
    }
    // 자기 최고 회전 수: 1.5초 넘게 이어진 값만 배워요 (센서가 한 번 튄 값으로 기준이 못 넘을 만큼 높아지지 않게). opt.riders의 best(기록장 값)가 있으면 더 높은 쪽
    const BKEY = 'daese_race_best', best = (() => { try { return opt.demo ? {} : JSON.parse(localStorage.getItem(BKEY) || '{}') || {}; } catch (e) { return {}; } })();
    const top = r => clamp(Math.max(best[r.key] || 0, r.rec || 0) || BEST0, 80, 200);
    function learn() {
      for (const r of R) { if (r.hold < 60) continue; const was = Math.max(best[r.key] || 0, r.rec || 0), v = Math.min(200, Math.round(was ? r.hold > was ? Math.min(r.hold, was * 1.08) : was : Math.max(r.hold, 100))); best[r.key] = v; }
      if (!opt.demo) try { localStorage.setItem(BKEY, JSON.stringify(best)); } catch (e) {}
    }
    /** 자리 기억하기: 지금 안 나온 조의 자리는 그대로 두고, 나온 아이들끼리만 순서를 바꿔요 */
    function remember() {
      const on = new Set(R.map(r => r.key)), L = Object.keys(saved).filter(k => saved[k].o != null).sort((a, b) => saved[a].o - saved[b].o); R.forEach(r => { if (!L.includes(r.key)) L.push(r.key); });
      let n = 0; L.forEach((k, i) => { const key = on.has(k) ? R[n++].key : k; saved[key] = Object.assign({}, saved[key], { o: i }); }); R.forEach(r => { saved[r.key].k = r.kit; }); keep();
    }
    function build() {
      cells.innerHTML = ''; size();
      R.forEach(r => { const c = document.createElement(opt.solo ? 'button' : 'div'); if (opt.solo) { c.type = 'button'; c.title = '캐릭터 꾸미기'; c.onclick = () => fit(r); } c.className = 'rcC'; c.style.boxShadow = `inset 0 6px 0 ${rgb(r.col)}`; c.title = r.key; c.innerHTML = '<div><canvas width="62" height="86" aria-hidden="true"></canvas><b></b></div><span></span><em>' + esc(r.key) + '</em>'; cells.appendChild(c); r.el = c;
        const h = c.querySelector('canvas').getContext('2d'); if (h) { h.translate(31, 137); h.scale(82, 82); D.draw(h, { look: r.look, bike: r.bike, ph: 0, cad: 0, roll: 0, air: false }); } });
      size(); drawCells();
    }
    let shown = false, zoom = 1, zr = 1, P = 100, P1 = 100, LANE = 1.15;   // 한 사람 자리 너비(m). 사람이 적으면 넓어져요
    function size() {
      const b = el.getBoundingClientRect(); W = Math.max(1, b.width); HH = Math.max(1, b.height);
      // 그림판이 너무 크면 맥에서 하얗게 비어 버릴 수 있어서 점 수를 4백만으로 묶고, 크기가 그대로면 다시 만들지 않아요
      dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4e6 / (W * HH))) * quality; const cw0 = Math.round(W * dpr), ch0 = Math.round(HH * dpr), fresh = cv.width !== cw0 || cv.height !== ch0; if (fresh) { cv.width = cw0; cv.height = ch0; }
      const n = R.length || (opt.solo ? 1 : 8); cellW = Math.min(W / n, HH * (opt.solo ? .2 : .45)); P1 = Math.min(cellW / 1.15, opt.solo ? 210 : HH * .265); LANE = cellW / P1; cellH = opt.solo ? clamp(Math.min(HH * .19, cellW * 1.05), 60, 160) : clamp(Math.min(HH * .22, cellW * 1.05), 60, 250);
      zr = clamp((HH - cellH - P1 * .15) / 4.7 / P1, .5, 1);   // 달릴 때 크기: 가장 가까운 아이가 높이 떠도 화면을 안 움직이고 들어가게
      // 글자는 칸 안에 꼭 들어가게: 글꼴이 늦게 오거나 못 와도 안 잘리도록 그때그때 재요. 큰 글자는 속도, 작은 글자는 순위와 회전 수
      const cw = opt.solo ? Math.min(W, 260) : cellW, room = cw - 10, wide = (w, tx) => { g.font = `${w} 100px "Barlow Condensed","Noto Sans KR",sans-serif`; return Math.max(1, ...tx.map(x => g.measureText(x).width)) / 100; };
      cells.style.setProperty('--a', Math.min(room / (wide(800, ['38']) + wide(700, ['km/h']) * .3 + .8), cellH * .43) + 'px'); const rk = opt.solo ? 0 : wide(800, [R.length > 9 ? '88위' : '8위']) * 1.25 + (R.length > 9 ? .45 : .2) + wide(700, [' 888']);   // 순위는 1.25배로 그리고, 숫자는 모두 8만큼 넓어요
      cells.style.setProperty('--b', Math.min(room / (Math.max(rk, wide(700, ['188 rpm', '센서 끊김'])) + .04), cellH * .25) + 'px'); cells.style.setProperty('--n', Math.min(room / (wide(800, ['WWWW']) + .3), cellH * .2) + 'px');
      // 가로로 눕힌 폰은 칸이 낮아서, 속도·회전 수·이니셜을 한 줄에 크게 놓아요
      const low = !!opt.solo && HH < 420; el.classList.toggle('rcLow', low);
      if (low) { cells.style.setProperty('--a', Math.min(room * .48 / (wide(800, ['38']) + wide(700, ['km/h']) * .34 + .8), cellH * .62) + 'px'); cells.style.setProperty('--b', Math.min(room * .26 / (wide(700, ['188 rpm', '센서 끊김']) + .04), cellH * .38) + 'px'); cells.style.setProperty('--n', Math.min(room * .18 / (wide(800, ['WWW']) + .2), cellH * .38) + 'px'); }
      cellH += parseFloat(getComputedStyle(cells).scrollPaddingBottom) || 0;   // 아이폰 맨 아래 홈 막대 자리만큼 칸을 늘려요 (글자는 그 위에)
      const u = hudU(), ty = u * 3.1, rows = opt.solo ? 1 : Math.max(6, R.length), f = clamp(((HH - cellH - ty - 8) / rows - 3) / 1.47, 10, u * 1.15); q('.rcT').style.cssText = `--l:${u * .5}px;--y:${ty}px;--f:${f}px`; listF = f;
      cells.style.height = cellH + 'px'; R.forEach(r => { if (r.el) r.el.style.width = cw + 'px'; });
      q('.rcEnd').style.bottom = cellH + 10 + 'px'; if (fresh && shown) paint();
    }
    const ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(el); else window.addEventListener('resize', size);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);

    // ---------- 캐릭터 꾸미기 (한 명 화면에서만) ----------
    // opt.lock: { may(이니셜) 이 폰에서 열어 둔 아이인지, has(이니셜) 비밀번호를 정했는지, check(이니셜, 번호, 새로) → Promise }
    const may = key => !opt.lock || opt.lock.may(key);
    function fit(r) {
      if (!opt.solo || mode !== 'idle' || !r) return;
      const shut = () => { box.hidden = true; box.innerHTML = ''; };
      const shutSay = () => { shut(); if (opt.doneLook) opt.doneLook(); };   // 저장됐는지 알려 줘요
      if (!may(r.key)) { shut(); D.lock(el, { key: r.key, has: opt.lock.has(r.key), check: (pin, set) => opt.lock.check(r.key, pin, set), ok: () => fit(r) }); return; }
      box.hidden = false; box.onclick = null;
      D.editor(box, {
        keys: all.map(d => d.key), key: r.key, may, ask: key => fit({ key }),
        look: key => { const x = R.find(y => y.key === key); return x ? x.look : D.parse((all.find(d => d.key === key) || {}).look) || D.base(0); },
        size: key => { const x = R.find(y => y.key === key); return x ? tall(x) : 1; },
        set: (key, str) => { if (opt.setLook) opt.setLook(key, str); sync(); },   // 다른 아이를 꾸며도 달리는 아이는 그대로예요
        badges: opt.badges, fresh: opt.fresh, seen: opt.seen, bikes: opt.bikes, changed: sync, close: shutSay
      });
    }

    // ---------- 몇 명인지 누르고, 누가 달리는지 고르기 ----------
    const WB = q('.rcWhoB'), ME = q('.rcMe'), one = () => !opt.solo && all.length === 1 && all[0].mine && !!opt.pickMe;   // 한 명뿐이면 그 아이 이니셜을 눌러 바로 바꿔요
    let whoDraw = null;
    function whoBox() {
      if (mode !== 'idle' || opt.solo) return;
      let n = 0, on = [], was = '';
      const word = d => d.live === false ? '센서 쉬는 중' : G.ran.includes(d.key) ? '방금 달렸어요' : '신호 좋음', shut = () => { box.hidden = true; whoDraw = null; };
      const done = L => { G.on = L; G.day = DAY(); keepG(); shut(); sync(); drawCells(); };
      whoDraw = lite => {
        // 센서 상태만 바뀌면 글자만 고쳐요 (누르는 도중에 단추가 새로 생기면 눌린 게 사라져요)
        const B0 = n ? [...box.querySelectorAll('.rcSel button')] : [], most = Math.min(MAX, all.length);
        if (lite && n && B0.length === all.length && B0.every((b, i) => b.dataset.k === all[i].key)) { B0.forEach((b, i) => { const w = word(all[i]), m = b.lastChild; if (m.textContent !== w) m.textContent = w; }); return; }
        on = on.filter(k => all.some(d => d.key === k));
        const h = !n ? `<div style="max-width:560px"><h2>몇 명이 달려요?</h2><div class="rcSel rcNum">${Array.from({ length: most }, (_, i) => `<button type="button" data-n="${i + 1}">${i + 1}</button>`).join('')}</div><p style="margin:12px 0 0">지금 센서가 붙은 아이는 ${all.length}명이에요.</p></div>`
          : `<div style="max-width:660px"><h2>누가 달려요? <em>${on.length}</em> / ${n}명</h2><div class="rcSel">${all.map(d => { const me = on.includes(d.key); return `<button type="button" data-k="${esc(d.key)}" aria-pressed="${me}"${!me && on.length >= n ? ' disabled' : ''}>${esc(d.key)}<small>${word(d)}</small></button>`; }).join('')}</div><div class="rcF"><button type="button" data-a="back">인원 바꾸기</button><i></i><button type="button" class="go" data-a="ok"${on.length === n ? '' : ' disabled'}>게이트에 세우기</button></div></div>`;
        if (h !== was) { was = h; const A = document.activeElement, f = A && box.contains(A) && A.dataset.k, y = box.firstChild ? box.firstChild.scrollTop : 0; box.innerHTML = h; box.firstChild.scrollTop = y; if (f) { const b = [...box.querySelectorAll('button')].find(x => x.dataset.k === f); if (b) b.focus({ preventScroll: true }); } }
      };
      whoDraw(); box.hidden = false;
      box.onclick = e => {
        const b = e.target.closest('button'); if (e.target === box) { shut(); return; } if (!b) return; const d = b.dataset;
        if (d.n) { n = +d.n; if (n === all.length) { done(all.map(x => x.key)); return; } on = []; }
        else if (d.a === 'back') n = 0;
        else if (d.a === 'ok') { done(on); return; }
        else if (d.k) { if (on.includes(d.k)) on = on.filter(k => k !== d.k); else if (on.length < n) on.push(d.k); }
        whoDraw();
      };
    }
    if (WB) WB.onclick = () => { if (one()) { if (mode === 'idle') opt.pickMe(); } else whoBox(); };
    if (opt.exit) q('.rcOut').onclick = () => { if (mode === 'idle') opt.exit(); };
    /** 달릴 아이를 먼저 골라야 하는지 (둘보다 적으면 물어볼 게 없어요) */
    const ask = () => !opt.solo && all.length > 1 && !picked();

    // ---------- 경기장 고르기 ----------
    const PK = q('.rcPk'), GE = q('.rcGear:not(.rcNap)'), NP = q('.rcNap'), TW = q('.rcT'), POP = q('.rcPops');
    const name = () => { PK.innerHTML = `<b>${C.def.name}</b><small>${C.def.land} · ${long(C.def)} ▾</small>`; };
    name();
    if (opt.solo) q('.rcFit').onclick = () => fit(R[0]);
    if (ME) ME.onclick = () => { if (mode === 'idle') opt.pickMe(); };
    const sndWord = () => '달리는 소리 ' + (RS.on ? '켜짐' : '꺼짐');
    PK.onclick = () => {
      if (mode !== 'idle') return;
      const maps = TRACKS.map(d => { const m = course(d).map; return `<svg viewBox="-8 -8 ${(m.w + 16).toFixed(0)} ${(m.h + 16).toFixed(0)}" aria-hidden="true"><polyline points="${m.p.filter((_, i) => i % 3 === 0).map(a => a[0].toFixed(0) + ',' + a[1].toFixed(0)).join(' ')}" fill="none" stroke="rgb(214,160,110)" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></svg>`; });
      box.innerHTML = `<div><h2>경기장 고르기</h2><div class="rcTr">${TRACKS.map((d, i) => `<button type="button" data-t="${d.id}" class="${d.id === C.def.id ? 'on' : ''}">${maps[i]}<b>${d.name}</b><small>${d.land}</small><span>${long(d)}</span><small>${d.sx ? '슈퍼크로스<br>' : ''}게이트 힐 ${high(d)}</small></button>`).join('')}</div><p>'약'이 붙은 숫자는 어림값이에요. 모글 차례는 실제 경기장과 달라요.${cheerReal ? '<br>응원 소리: <a style="color:inherit" target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/File:F1-Race-Crowd-Applause-Air-Horns.wav">F1 관중</a> © WebbFilmsUK (<a style="color:inherit" target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), 박수 starlite · Wikimedia Commons' : ''}</p><div class="rcF"><button type="button" data-s="1" aria-pressed="${RS.on}">${sndWord()}</button><i></i><button type="button" data-x="1">닫기</button></div></div>`;
      box.hidden = false;
      box.onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.s) { RS.on = !RS.on; try { localStorage.setItem(SKEY, RS.on ? 'on' : 'off'); } catch (er) {} b.textContent = sndWord(); b.setAttribute('aria-pressed', RS.on); return; } if (b && b.dataset.t) { C = course(TRACKS.find(x => x.id === b.dataset.t)); try { localStorage.setItem(TKEY, C.def.id); } catch (er) {} name(); } if (e.target === box || b) box.hidden = true; };
    };
    // ---------- 기어 안 넣은 아이 ----------
    function gearBox() {
      const L = R.filter(r => r.noGear);
      box.innerHTML = `<form style="max-width:420px"><h2>기어 넣기</h2><p>속도는 회전 수와 기어비로 계산해요. 이를 세어 넣어 주세요.</p>${L.map(r => `<div class="rcGf" data-k="${esc(r.key)}"><span>${esc(r.key)}</span><input inputmode="numeric" maxlength="2" placeholder="앞 44" aria-label="${esc(r.key)} 앞 기어 이 수"><input inputmode="numeric" maxlength="2" placeholder="뒤 16" aria-label="${esc(r.key)} 뒤 기어 이 수"></div>`).join('')}<p class="rcGe" role="alert"></p><div class="rcF"><button type="button" data-x="1">닫기</button><button type="submit" class="go">저장</button></div></form>`;
      const f = box.firstChild; f.style.cssText += ';width:100%;background:rgb(18,18,22);border-radius:18px;padding:16px'; box.hidden = false;
      box.onclick = e => { if (e.target === box || (e.target.dataset && e.target.dataset.x)) box.hidden = true; };
      f.onsubmit = e => {
        e.preventDefault(); const ok = []; let bad = '';
        f.querySelectorAll('.rcGf').forEach(d => { const [a, b] = [...d.querySelectorAll('input')].map(x => x.value.trim()); if (!a && !b) return; const ring = +a, cog = +b; if (!(ring >= 20 && ring <= 60) || !(cog >= 9 && cog <= 30)) bad = d.dataset.k; else ok.push([d.dataset.k, { ring, cog }]); });
        if (bad) { f.querySelector('.rcGe').textContent = `${bad} 기어를 다시 봐 주세요. 앞은 20~60, 뒤는 9~30이에요.`; return; }
        ok.forEach(a => opt.setGear(a[0], a[1])); box.hidden = true;
      };
    }

    // ---------- 출발·끝 ----------
    const B = q('.rcB'), M = q('.rcM'), LT = q('.rcLt');
    function setLights(n) { lights = n; [...LT.children].forEach((x, i) => { x.className = i < n ? ['r', 'y', 'y', 'g'][i] : ''; }); }
    function toIdle() {
      sig.stop(); mode = 'idle'; whoDraw = null; raceT = 0; gate = gateV = 0; firstAt = 0; base = vb = span = stop = 0; pan = 0; zoom = 1; cheer = popAt = -9; came = [];
      R.forEach(r => Object.assign(r, { rs: null, vb: 0, vbT: 0, sayAt: -9, s: 0, v: 0, pv: 0, fin: 0, jump: null, jumps: 0, top: 0, rank: 0, lastVis: 0, cnt: 0, vis: 0, mn: 0, sq: 0, pu: 0, man: null, mans: 0, free: 0, sty: null, sEnd: 0, hi: 0, buf: [], hold: 0, gapped: null, bump: 0, pre: 0, gain: 0, lost: 0 }));
      TW.innerHTML = POP.innerHTML = ''; came = []; popAt = -9; PK.parentNode.hidden = false;
      box.hidden = true; q('.rcEnd').hidden = true; q('.rcGo').hidden = false; LT.hidden = true; setLights(0); B.hidden = false; B.textContent = '출발'; sync(); drawCells();
    }
    function open() { mode = 'race'; raceT = 0; gateV = .01; setLights(4); M.textContent = '출발!'; B.hidden = true; q('.rcEnd').hidden = false; setTimeout(() => { if (mode === 'race') q('.rcGo').hidden = true; }, 1100); if (opt.onGo) opt.onGo(); }
    B.onclick = () => {
      if (mode === 'signal') { toIdle(); return; }
      if (mode !== 'idle') return;
      if (ask()) { whoBox(); return; }
      if (!R.length) return;
      if (opt.before && opt.before() === false) return;
      mode = 'signal'; PK.parentNode.hidden = GE.hidden = NP.hidden = true; B.textContent = '멈추기'; LT.hidden = false; setLights(0);
      sig.run(n => { if (mode !== 'signal') return; if (n < 4) setLights(n); else open(); }, w => { if (mode === 'signal') M.textContent = w; });
    };
    /** 달리는 중의 그만하기: 실수로 눌러도 안 끝나게 한 번 물어봐요. 묻는 동안에도 경기는 계속 가고, 그사이 다 들어오면 결과가 이 창을 바로 대신해요 */
    q('.rcEnd').onclick = () => {
      if (mode !== 'race') return;
      box.innerHTML = `<div style="max-width:420px"><h2>경기를 그만할까요?</h2><p>${opt.solo ? '끝까지 안 들어오면 기록은 저장하지 않아요.' : '이미 들어온 아이의 기록만 저장해요.'}</p><div class="rcF"><button type="button" data-a="no">계속 달리기</button><button type="button" class="go" data-a="yes">그만하기</button></div></div>`;
      box.hidden = false; box.onclick = e => { const b = e.target.closest('[data-a]'); if (b && b.dataset.a === 'yes') finish(); else if (b || e.target === box) box.hidden = true; };
    };
    /** 스타트왕: 게이트가 열린 뒤 5초 안에 자기 최고 속도에 가장 가까이 간 한 명. 기어는 그대로라서 회전 수로 견줘요. 계산을 바꾸려면 near만 고치면 돼요.
        - 센서가 1초쯤 늦게 알려 줘서 0.8초부터 5.8초까지를 그 5초로 봐요.
        - 자기 최고는 지난 기록과 이번 경기 가운데 높은 쪽. 지난 기록이 없는 아이는 견줄 게 없어서 이번에는 빼고, 다음 경기부터 넣어요.
        - 출발 전부터 이미 빨리 돌리던 아이(15%도 안 올린 아이)와, 9초 안에 센서가 끊긴 아이는 빼요. 반응 속도가 아니라서 숫자는 안 보여 줘요 */
    const ST0 = .8, ST1 = 5.8, STOK = 9, past = r => Math.max(best[r.key] || 0, r.rec || 0);
    function startKing() {
      if (opt.solo || raceT < STOK) return null;
      const near = r => r.gain / Math.max(past(r), r.hold), L = R.filter(r => !r.lost && past(r) && r.gain - r.pre > .15 * past(r));
      return L.length ? L.reduce((a, r) => near(r) > near(a) ? r : a) : null;
    }
    function order() { return [...R].sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.s - a.s)); }
    function finish() {
      if (mode !== 'race') return; mode = 'done'; const king = startKing(), none = !king && !opt.solo && R.length > 1 && !R.some(past); learn(); sig.rest(); POP.innerHTML = ''; TW.innerHTML = ''; q('.rcEnd').hidden = true; q('.rcGo').hidden = true;
      const o = order(), two = o.length > 6;
      box.innerHTML = `<div class="rcRs"><div class="rcH"><h2>경기 결과 <small>${C.def.name}</small></h2>${king ? `<p class="rcK"><b>스타트왕</b><i style="${king.chip}">${esc(king.key)}</i><span>5초 안에 자기 최고 속도에 가장 가까이 갔어요</span></p>` : none ? '<p class="rcK"><span>스타트왕은 다음 경기부터 뽑아요</span></p>' : ''}</div><div class="rcL${two ? ' two' : ''}" style="--r:${two ? Math.ceil(o.length / 2) : o.length}">${o.map((r, i) => { return `<div class="${i === 0 && r.fin ? 'w' : ''}"><em>${r.fin || r.s > 1 ? i + 1 + '위' : '–'}</em><i style="${r.chip}">${esc(r.key)}</i><em class="rcTm">${r.fin ? r.fin.toFixed(1) + '초' : Math.floor(r.s) + 'm'}</em><small>${r.gapped ? '첫 점프 성공 · ' : '최고 '}${Math.round(r.top)}rpm<s> · </s><br>점프 ${r.jumps} · 매뉴얼 ${r.mans}</small></div>`; }).join('')}</div><div class="rcF">${opt.exit ? '<button type="button" data-a="out">그만하기</button><i></i>' : ''}${opt.solo ? '' : '<button type="button" data-a="who">선수 바꾸기</button>'}<button type="button" class="go" data-a="again">다시 달리기</button></div></div>`;
      const at = performance.now();   // 결과가 뜨는 순간 다른 단추를 누르던 손가락이 결과 단추까지 누르지 않게
      box.hidden = false; box.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || performance.now() - at < 600) return; toIdle(); if (b.dataset.a === 'who') whoBox(); else if (b.dataset.a === 'out') opt.exit(); };
      G.ran = R.map(r => r.key); keepG();
      if (opt.onEnd) opt.onEnd(o.map((r, i) => ({ key: r.key, rank: i + 1, sec: r.fin || null, m: Math.min(C.goal, r.s), top: r.top, jumps: r.jumps, mans: r.mans, gap: r.gapped, start: r === king, track: C.def.id, hill: C.def.hill })));
    }

    // ---------- 달리기 ----------
    const WIN = 45, DEEP = 12, SLOW = 1.5;   // 1등 뒤 45m까지 보여요. 그보다 뒤처지면 맨 앞줄(화면 아래)에 붙어서 같이 달려요
    // 피니시: 1등이 피니시에 가까워지면 (120m 앞, 많이 벌어졌으면 더 일찍) 화면의 주인공이 아직 달리는 아이들로 바뀌어요. 화면은 그때부터 꼴찌와 걸음을 맞춰서, 꼴찌가 들어올 때 딱 멈출 자리(stop)에 닿아요. 1등은 앞쪽 피니시 문으로 들어가고, 앞뒤가 FAR보다 더 벌어지지는 않아요
    const HOME = 120, FAR = 150;
    let came = [], popAt = -9, crowdT = 0, crowdK = 0, rideT = 0, thud = 0, cheer = -9;
    /** 들어온 순서대로 기록 띄우기 (자동차 경주의 랩타임처럼) */
    function arrive() {
      came.sort((a, b) => a.fin - b.fin);
      while (came.length) {
        const r = came.shift(), n = TW.children.length + 1, st = r.chip, row = document.createElement('div');
        row.innerHTML = `<b>${n}</b><i style="${st}">${esc(r.key)}</i><em>${r.fin.toFixed(1)}초</em>`; if (!opt.solo) TW.appendChild(row);
        POP.innerHTML = `<div class="rcPop"><b>${opt.solo ? '도착' : n + '위'}</b><i style="${st}">${esc(r.key)}</i><em>${r.fin.toFixed(1)}초</em></div>`; popAt = t; sig.bell(n > 1 ? 1 : 0);
        // 세워 둔 아이패드처럼 좁으면 왼쪽 순위를 가리지 않게 오른쪽으로 비켜요
        const pop = POP.firstChild, half = pop.offsetWidth / 2, free = TW.offsetLeft + TW.offsetWidth + 12 + half; if (free > W / 2) pop.style.left = Math.min(free, W - half - 8) + 'px';
      }
    }
    /** 긴 첫 점프를 넘었는지. 센서가 1초쯤 늦게 알려 줘서, 뜰 때가 아니라 공중에서 (끝의 반을 지날 때) 정해요 */
    function call(r) { r.gapped = r.hi * 3.6 >= GAP_KMH; if (!r.gapped) return; if (!r.fin) r.jumps++; POP.innerHTML = `<div class="rcPop rcWow"><b>첫 점프 성공!</b><i style="${r.chip}">${esc(r.key)}</i></div>`; popAt = t + 1.2; cheer = t + 4; sig.bell(0); }
    /** 공중에서의 높이 */
    function fly(r, vs) {
      const J = r.jump, j = J.j, u = clamp((vs - j.lip) / (j.land - j.lip), 0, 1), arc = x => mix(C.ground(j.lip), C.ground(j.land), x) + 4 * J.h * x * (1 - x); let y = arc(u);
      if (J.far && u >= .55) { if (r.gapped == null) call(r); if (!r.gapped) { const d = (u - .55) / .32, f = C.hill(vs); y = f + (arc(.55) - f) * (1 - d * d); if (d >= 1) { r.jump = null; r.up = 0; r.bump = t; return; } } }
      r.up = Math.max(0, y - C.ground(vs));
    }
    /** 몸 모양: mn 매뉴얼(앞바퀴 들기), sq 펌핑(꼭대기에서 접고 내려가며 펴기) */
    function pose(r, vs, dt) {
      const e = k => 1 - Math.exp(-dt / k); r.mn += ((r.man && vs >= r.man.a ? 1 : 0) - r.mn) * e(.09);
      // 피니시: 들어가기 직전에 몸을 접었다가, 몸을 낮추고 엉덩이를 뒤로 빼며 앞바퀴를 쭉 밀어요 (모습만이고 기록은 그대로예요)
      const left = (C.goal - vs) / Math.max(3, r.v), on = racing() && !r.jump; r.pu += ((on && left < .32 && left > -.5 ? 1 : 0) - r.pu) * e(on && left > -.5 ? .07 : .16); const coil = on && left < .7 && left >= .32 ? .9 : 0;
      const up = r.jump || r.man ? 0 : clamp(C.bump(vs + .2) / .8, 0, 1); r.sq += (Math.max(up, coil, r.jump ? .55 : 0, t - (r.landed || -9) < .18 ? .8 : 0) - r.sq) * e(.07);
    }
    function step(dt) {
      t += dt; sync();
      if (gateV) { gateV += 26 * dt; gate = Math.min(1, gate + gateV * dt); if (gate >= 1) gateV = 0; }
      const racing = mode === 'race' || mode === 'done';
      if (mode === 'race') raceT += dt;
      for (const r of R) {
        const goal = !racing ? 0 : !r.fin ? r.sp : t - r.lastFin < 4 ? r.out : 0;   // 들어간 아이는 그대로 앞으로 달려 나가요
        r.pv += (goal - r.pv) * (1 - Math.exp(-dt / (r.fin ? 1.5 : r.live ? .55 : 2.2)));
        r.v = racing ? (r.pv + C.roll(r.s)) * (r.bump ? 1 - .3 * (1 - smooth((t - r.bump) / 1.1)) : 1) : r.pv;
        r.eff = (r.eff || 0) + ((r.live ? r.cad : 0) / top(r) - (r.eff || 0)) * (1 - Math.exp(-dt / .45));
        r.ph = (r.ph + (r.fin && r.v > 1 ? 0 : r.cad / 60 * 6.2832 * dt)) % 6.2832;
        r.cs = (r.cs || 0) + ((r.live ? r.cad : 0) - (r.cs || 0)) * (1 - Math.exp(-dt / .4));
        if (raceT < ST0) { r.pre += (r.cad - r.pre) * (1 - Math.exp(-dt / .8)); r.gain = 0; } else if (mode === 'race' && raceT < ST1) r.gain = Math.max(r.gain, r.cs);
        if (!r.live && raceT < STOK && mode !== 'idle') r.lost = 1;
        if (!racing) { r.roll += r.cad / 60 * dt * 2; continue; }
        const s0 = r.s; r.s += r.v * edgeOf(r) * dt; r.roll += r.v * dt * .7;
        if (mode === 'race' && !r.fin) {
          r.top = Math.max(r.top, r.cad);
          if (r.live && r.gapped == null && raceT > .8) r.hi = Math.max(r.hi, r.v);   // 게이트가 열린 뒤 것만 (센서가 늦게 알려 줘서 처음 0.8초는 그 전 값이에요)
          if (t - (r.bufT || 0) > .5) { r.bufT = t; r.buf.push(r.live ? r.cad : 0); if (r.buf.length > 4) r.buf.shift(); if (r.buf.length === 4) r.hold = Math.max(r.hold, Math.min(...r.buf)); }
        }
        if (!r.fin && r.s >= C.goal && mode === 'race') { r.fin = raceT - (r.s - C.goal) / Math.max(.5, r.v); if (!firstAt) firstAt = raceT; r.lastFin = t; r.out = Math.max(5, r.pv); r.last = !R.some(x => !x.fin && x.live); came.push(r); }
        void s0;
      }
      // 카메라: 아직 달리는 아이들 가운데 1등과 꼴찌를 한 화면에
      const run = R.filter(r => !r.fin && r.live), act = run.length ? run : R.filter(r => !r.fin);
      if (racing && R.length) {
        // 화면이 앞으로 가는 빠르기(vb)만 부드럽게 바꿔요. 먼저 들어간 아이가 빠져도 화면이 멈추거나 튀지 않고, 뒤 아이들과 같이 계속 나아가요
        let want = base, aimV = 0;
        if (mode === 'race' && run.length) {
          const lead = Math.max(...run.map(r => r.s)), tr = run.reduce((a, r) => r.s < a.s ? r : a), lr = run.reduce((a, r) => r.s > a.s ? r : a);
          const moving = run.filter(r => r.v > SLOW), tail = (moving.length ? moving : run).reduce((a, r) => r.s < a.s ? r : a);   // 멈춰 선 아이는 기다리지 않아요
          if (!stop && lead > C.goal - clamp(HOME - WIN + lead - tail.s, HOME, 220)) stop = Math.max(base + 1, C.goal - clamp(C.goal - Math.max(...C.jumps.map(j => j.land)) - 4, 7, 16));
          const byTail = tr.s > lead - WIN, pace = (byTail ? tr : lr).v; want = byTail ? tr.s : lead - WIN;
          aimV = clamp(pace + (want - base) / .7, 0, pace * 1.8 + 3);
          if (stop) {   // 꼴찌가 피니시까지 남은 만큼과 화면이 멈출 자리까지 남은 만큼을 같은 비율로 줄여요
            aimV = Math.max(tail.v * clamp((stop - base) / Math.max(1, C.goal - tail.s), 0, 1), lr.v * smooth((lead - base - FAR + 12) / 12));
          }
          const sp = clamp(lead - base, 0, WIN); let ns = span + (sp - span) * (1 - Math.exp(-dt / (sp < span ? 2.4 : .8)));
          if (stop && ns < span) ns = Math.min(span, Math.max(ns, Math.max(15, span + 2) * (1 - .5 * vb / Math.max(8, C.goal - base) * dt) - 2));   // 앞이 길어 보이게 바뀌는 동안에도 피니시 문은 늘 가까워지기만 해요
          span = ns;
        }
        let ease = mode !== 'race' || !run.length ? .7 : stop ? .8 : .22;
        if (stop) { const left = Math.max(0, stop - base), cap = Math.min(Math.sqrt(6 * left), left / .5); if (cap < Math.max(aimV, vb)) { aimV = Math.min(aimV, cap); ease = .1; } }   // 멈춰 설 자리 앞에서 부드럽게 서요
        vb += (aimV - vb) * (1 - Math.exp(-dt / ease));
        const nb = Math.min(stop || Infinity, base + Math.max(0, vb) * dt); pan += C.turnAt(base + 4) * (nb - base) * .05; base = nb;
      }
      // 넘는 방법(2 점프, 1 매뉴얼, 0 펌핑)은 비슷한 속도면 그대로 이어 가고, 바뀔 때도 한 단계씩만 바꿔요. 리듬 구간 안(end가 같을 때)에서는 더 끈질기게 이어 가요
      const style = (r, end) => {
        const e = r.eff, same = end && r.sEnd === end, dn = same ? .05 : .03, up = same ? .04 : .02, th = [0, MAN, JUMP], m = r.sty;
        r.sEnd = end || 0;
        if (r.v < V_MIN) return r.sty = 0;
        if (m == null) return r.sty = e >= JUMP ? 2 : e >= MAN ? 1 : 0;
        if (m > 0 && e < th[m] - dn) r.sty = m - 1; else if (m < 2 && e >= th[m + 1] + up) r.sty = m + 1;
        return r.sty;
      };
      // 모글 넘기: 보이는 자리에서 점프대 끝이나 리듬 모글 꼭대기를 지날 때, 모양과 빠르기로 정해요
      for (const r of R) {
        // 달리는 동안 45m보다 뒤처진 아이는 맨 앞줄에 붙어서 같이 달려요. 피니시에서는 멈춰 선 아이만 화면 아래로 빠지고, 다시 달리면 화면 아래에서 달려 들어와요. 화면이 벌써 멈춰 섰으면 남은 거리에 맞춰 천천히 들어와서, 제자리에서 페달만 돌리지 않아요
        let vs = Math.max(r.s, base); if (stop && racing) { const go = r.v > SLOW, lim = base > stop - .5 ? C.goal : base, p = Math.max(Math.min(r.vis || 0, lim), go ? base - ZC * .4 * Math.max(span + 2, 15) / DEEP : 0); vs = Math.max(r.s, go ? Math.min(lim, p + mix(r.v * clamp((C.goal - p) / Math.max(1, C.goal - r.s), 0, 1), Math.max(vb, r.v) + 2 + Math.min(4, (base - p) * .25), smooth((vb - .3) / 1.2)) * dt) : p + r.v * dt); } r.vis = vs;
        if (racing && vs > r.lastVis && vs - r.lastVis < 4) {
          const on = x => r.lastVis < x && vs >= x, fresh = !r.fin && vs > r.cnt;   // 이미 센 모글은 다시 안 세요
          for (const j of C.jumps) {
            if (!on(j.lip)) continue;
            if (j.k === 'G') r.jump = { j, h: 1.9, w: (Math.random() - .5) * .4, far: 1 };
            else if (style(r) === 2) { r.jump = { j, h: clamp(1.6 + (r.eff - JUMP) * 8, 1.6, R.length > 6 ? 2.5 : 2.1), w: (Math.random() < .5 ? -1 : 1) * (.12 + Math.random() * .2) }; if (fresh) r.jumps++; }
            else if (r.sty === 1) { r.man = { a: j.lip, b: j.land + .5 }; if (fresh) r.mans++; }
          }
          // 리듬: 정말 빠르면 모글에서 모글로 점프, 적당히 빠르면 매뉴얼로 둘(조금 더 빠르면 셋)씩 넘어요. 하나만 남은 마지막 모글도 하던 대로 넘어요
          if (!r.man && !r.jump) for (let i = 0; i < C.crests.length; i++) {
            const c = C.crests[i]; if (!(on(c.s - 1) || on(c.s)) || c.s < r.free) continue;
            if (on(c.s - 1)) style(r, c.end);
            const has = k => { const e = C.crests[i + k]; return e && e.end === c.end ? e : null; };
            if (r.sty === 2) { if (!on(c.s)) continue; const e = has(1); r.jump = { j: { k: 'R', lip: c.s, land: e ? e.s + .8 : c.s + 3.6 }, h: clamp(.9 + (r.eff - JUMP) * 4, .9, 1.4) * (e ? 1 : .7), w: (Math.random() - .5) * .3 }; r.free = (e ? e.s : c.s) + 1; if (fresh) r.jumps++; continue; }
            if (r.sty !== 1 || !on(c.s - 1)) continue;
            const n = r.eff >= DBL && has(2) ? 2 : has(1) ? 1 : 0, e = has(n) || c;
            r.man = { a: c.s - 1, b: e.s + (n ? .3 : 1.6), n: Math.max(1, n) }; r.free = e.s + 1; if (fresh) r.mans++; if (n > 1 && R.length < 5 && t - (r.sayAt || -9) > 1.5 && r.dbl !== c.end) { r.dbl = c.end; r.say = '더블매뉴얼!'; r.sayAt = t; }
          }
        }
        if (r.jump) fly(r, vs); else { const b = t - (r.bump || -9); r.up = b < .7 ? .5 * Math.abs(Math.sin(b * 9)) * Math.exp(-b * 3) : 0; }
        if (r.jump && (vs >= r.jump.j.land || vs < r.jump.j.lip)) { if (r.jump.far && r.gapped == null) call(r); r.jump = null; r.landed = t; if (racing && !r.fin && RS.on && t - thud > .15) { thud = t; sig.land(R.length > 1 ? .16 : .3); } }
        if (r.man && (vs >= r.man.b || vs < r.man.a - 2)) r.man = null;
        pose(r, vs, dt);
        r.lastVis = vs; r.cnt = Math.max(r.cnt, vs);
      }
      zoom = mix(1, zr, smooth(base / (C.H0 + C.HL)));   // 게이트에서만 크게 잡고, 힐을 내려가며 한 번만 물러나요
      if (came.length) arrive(); if (popAt > 0 && t - popAt > 2.2) { POP.innerHTML = ''; popAt = -9; }
      order().forEach((r, i) => { r.rank = i + 1; });
      if (mode === 'race') {
        // 신나는 순간: 앞지르기와, 이번 경기에서 자기 최고 속도를 넘을 때. 1등이 아니어도 누구나 나와요
        for (const r of R) r.rw = r.rs;
        for (const r of R) {
          if (r.rs == null || raceT < 3) { r.rs = r.rank; r.rt = t; } else if (r.rank === r.rs) r.rt = t; else if (t - r.rt > .5) { if (r.rank < r.rs && !r.fin && r.v > 2 && R.some(x => x.live && x.rank > r.rank && x.rw < r.rs)) { r.say = '추월!'; r.sayAt = t; } r.rs = r.rank; r.rt = t; }
          if (raceT > 7 && !r.fin && r.pv > (r.vb || 0) + .15 && t - (r.vbT || -9) > 6) { if (t - (r.sayAt || -9) > 1.5) { r.say = '최고 속도!'; r.sayAt = t; } r.vbT = t; }
          r.vb = Math.max(r.vb || 0, r.pv);
        }
        if (t - (crowdT || 0) > .3) { crowdT = t; const lead = Math.max(...R.map(r => Math.min(r.s, C.goal))); crowdK = Math.max(.12 + .88 * smooth(1 - (C.goal - lead) / 90), clamp(cheer - t, 0, 1)); sig.crowd(crowdK); }
        if (t - rideT > .1) {
          rideT = t; const L = RS.on ? R.filter(r => !r.fin && r.live && r.v > .3) : [], n = L.length;
          const k = n ? clamp(L.reduce((a, r) => a + r.v, 0) / n / 10, 0, 1) : 0;
          sig.ride(k, n ? L.filter(r => !r.jump).length / n : 0, Math.max(raceT < 2.3 ? 1 : 0, crowdK));
        }
        if (firstAt && (!act.some(r => r.v > .4 || r.cad > 0) || raceT - firstAt > 90 || R.every(r => r.fin)) && raceT - Math.max(...R.map(r => r.fin)) > 2.2) finish();
        else if (raceT > 600) finish();
      }
    }

    // ---------- 그리기 ----------
    const SKY0 = [8, 10, 26], SKY1 = [44, 40, 88], FOG = [34, 34, 66], DIRT = [[150, 112, 78], [138, 101, 69]], GRASS = [[26, 74, 46], [22, 64, 40]];
    const CROWD = [[196, 200, 214], [120, 130, 158], [84, 92, 122], [164, 150, 138]];   // 관중: 선수보다 튀지 않게 차분한 색
    const STARS = Array.from({ length: 70 }, (_, i) => [(i * 137.5) % 1000 / 1000, ((i * 71.3) % 100) / 100, .5 + (i % 3) * .4]);
    const ZC = 18;   // 카메라가 뒤로 물러선 거리. 클수록 앞뒤 크기 차이가 작아요
    let Hor = 0, F = 1, camH = 5, fz = 1, bowl = { half: 1, BH: 0 };
    const px = (x, sc) => W / 2 + x * sc;
    function draw() {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(1, R.length), half = Math.max(n, 3) * LANE / 2 + .5;
      P = P1 * zoom;
      const nearY = HH - cellH - Math.max(6, P * .18);
      Hor = clamp(HH * .13, 20, nearY - P * 2.2); let hc = (nearY - Hor) / P; if (hc > 6.5) { hc = 6.5; Hor = nearY - hc * P; }
      F = P * ZC; const WL = Math.min(1.5, HH * .15 / P), k0 = DEEP / Math.max(span + 2, 15);   // 화면에서 1m를 얼마나 길게 보여 줄지
      // 게이트 힐: 꼭대기에서는 앞을 아주 깊게 보여 줘서 트랙이 발밑 아래로 까마득하게 보이고, 내려가면서 보통 거리로 돌아와요. 비탈이 꼭대기에 가려지지 않을 만큼 깊게 잡아요
      const dn = 1 - smooth((base + span * .5 - C.H0 - C.HL * .3) / (C.HL * .8)), top = HH * .07, kh = (ZC + 3) * C.steep / ((nearY - Math.min(top, Hor)) / P) * 1.04;
      Hor = mix(Hor, Math.min(top, Hor), dn); hc = (nearY - Hor) / P; const k = mix(k0, Math.max(k0, kh), dn); fz = k0 / k;
      camH = hc + C.hill(base);
      // 하늘
      const sky = g.createLinearGradient(0, 0, 0, Hor + 4); sky.addColorStop(0, rgb(SKY0)); sky.addColorStop(1, rgb(SKY1)); g.fillStyle = sky; g.fillRect(0, 0, W, Hor + 60);
      g.fillStyle = 'rgb(220,225,255)'; for (const s of STARS) { const x = ((s[0] - pan * .6) % 1 + 1) % 1 * W; g.globalAlpha = .25 + .5 * s[2] * .6; g.fillRect(x, s[1] * Hor * .8, s[2] * 1.4, s[2] * 1.4); } g.globalAlpha = 1;
      // 먼 산과 관중석 불빛
      for (const [amp, off, c, sp] of [[.34, 0, [26, 28, 60], .5], [.2, 3, [20, 30, 48], .9]]) { g.fillStyle = rgb(c); g.beginPath(); g.moveTo(0, Hor + 40); for (let x = 0; x <= W + 24; x += 24) { const u = x / W * 5 + off + pan * sp * 5; g.lineTo(x, Hor + 3 - Hor * amp * (.5 + .28 * Math.sin(u) + .22 * Math.sin(u * 2.3 + 1))); } g.lineTo(W + 24, Hor + 40); g.closePath(); g.fill(); }
      const gd = g.createLinearGradient(0, Hor, 0, Hor + (HH - Hor) * .3); gd.addColorStop(0, rgb(FOG)); gd.addColorStop(1, rgb([30, 52, 58])); g.fillStyle = gd; g.fillRect(0, Hor, W, HH - Hor);
      // 멀리 관중석 둘: 코너를 돌면 옆으로 지나가고 반대쪽 것이 나와요
      for (const [off, ww, hh] of [[0, .95, .42], [1.5, .6, .3]]) { const c = (((off - pan * .95) % 3 + 4.5) % 3 - 1.5) * W + W / 2, w = W * ww, x0 = c - w / 2, h = Hor * hh, y = Hor + 5; if (x0 > W || x0 + w < 0) continue; g.fillStyle = 'rgb(24,26,54)'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w * .04, y - h); g.lineTo(x0 + w * .96, y - h); g.lineTo(x0 + w, y); g.closePath(); g.fill();
        for (let i = 0; i < 180; i++) { const a = (i * 61.8) % 100 / 100, b = (i * 37.7) % 100 / 100, c = CROWD[i % 4]; g.globalAlpha = .28 + .3 * Math.abs(Math.sin(t * 2 + i)); g.fillStyle = rgb(c); g.fillRect(x0 + w * (.05 + .9 * a), y - h * (.1 + .78 * b), 3, 3); } g.globalAlpha = 1; }

      // 코너: 안쪽은 평평하고 바깥으로 갈수록 가팔라지는 그릇 모양이고, 그 위로 높은 흙벽이 이어져요. 선수는 바깥쪽 비탈을 타요
      const BH = Math.min(half * .8, 2.7), LIP = 1.2, bow = (T, l) => { const A = Math.abs(T); if (!A) return 0; const o = T > 0 ? -l : l; if (o <= half) return A * BH * Math.pow(Math.max(0, (o + half) / (2 * half)), 2); const w = (o - half) / (LIP * A); return w <= 1 ? A * (BH + WL * w) : A * (BH + WL) * Math.max(0, 2 - w); };
      const wide = Math.max(0, half - (n - 1) / 2 * LANE - .45) * .6, laneX = (i, s) => (i - (n - 1) / 2) * LANE - C.turnAt(s) * wide; bowl = { half, BH };
      // 길: 앞에서 뒤로 점을 잡고, 뒤에서 앞으로 칠해요
      const near = -11 / k, far = 62 / k, S0 = Math.floor(base + near), pts = [];
      // 휘는 정도는 늘 같은 눈금에서 사다리꼴로 더해요 (눈금이 바뀌면 멀리 있는 화살표가 떨려요)
      let hd = 0, xo = 0, ls = base; const cv = .06 + .03 / k, adv = to => { while (ls < to - 1e-9) { const e = Math.min(to, Math.floor(ls + 1e-9) + 1), dz = (e - ls) * k, h0 = hd; hd = clamp(hd + (C.turnAt(ls) + C.turnAt(e)) / 2 * cv * dz, -1.5, 1.5); xo += (h0 + hd) / 2 * dz; ls = e; } }; const hb = C.ground(base), dip = (s, z) => z < 0 ? Math.max(0, C.ground(s) - hb + z / ZC * (camH - hb) * .85) : 0;   // 지나온 비탈과 모글이 맨 뒤 아이를 가리지 않게 낮춰 그려요
      const keys = C.marks.map(m => m[0]).concat(C.gap ? C.gap.grass : []).filter(x => x > S0 && x < base + 60 && Math.abs(x - Math.round(x)) > .05).sort((a, b) => a - b); let ki = 0;
      for (let s = S0, grid = S0; s < base + far;) {
        const z = (s - base) * k, T = C.turnAt(s);
        if (z > 0) adv(s);
        const over = dip(s, z);
        pts.push({ s, z, sc: F / (z + ZC), x: xo, T, h: C.ground(s) - over, hill: Math.min(C.hill(s), C.ground(s) - over) });
        if (s === grid) grid += s - base >= 100 && s % 4 === 0 ? 4 : s - base >= 40 && s % 2 === 0 ? 2 : 1; while (ki < keys.length && keys[ki] <= s) ki++; s = ki < keys.length && keys[ki] < grid ? keys[ki] : grid;
      }
      // 코너: 길은 많이 휘게 하되, 카메라가 코너 안쪽을 봐서 1등도 꼴찌도 화면 밖으로 안 나가요
      for (let i = pts.length - 1, h = 0, x = 0, T0 = C.turnAt(base), z0 = 0; i >= 0; i--) { const a = pts[i]; if (a.z >= 0) continue; const dz = z0 - a.z, h0 = h; h = clamp(h - (a.T + T0) / 2 * .05 * dz, -1, 1); x -= (h0 + h) / 2 * dz; a.x = clamp(x, -half * .3, half * .3); T0 = a.T; z0 = a.z; }   // 지나온 쪽도 같이 휘게
      const raw = z => { let i = 0, j = pts.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (pts[m].z <= z) i = m; else j = m; } const a = pts[i], b = pts[j] || a; return mix(a.x, b.x, clamp((z - a.z) / Math.max(.001, b.z - a.z), 0, 1)); };
      const Q = R.map((r, i) => { const z = (Math.max(r.fin ? Math.min(r.vis, C.goal + 3) : r.vis || 0, base) - base) * k; return { z, lat: laneX(i, r.vis || 0), x: raw(z), A: W / 2 * (z + ZC) / F - .56 * Math.pow(1 + z / ZC, .4) }; }).filter(o => o.z > .05);
      const range = q => { let lo = -9, hi = 9; for (const o of Q) { lo = Math.max(lo, (o.x * q + o.lat - o.A) / o.z); hi = Math.min(hi, (o.x * q + o.lat + o.A) / o.z); } return [lo, hi]; };
      let q = 1, lim = range(1); if (lim[0] > lim[1]) { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2, e = range(m); if (e[0] <= e[1]) a = m; else b = m; } q = a; lim = range(a); }
      const zl = Math.max(6, ...Q.map(o => o.z)), yaw = lim[0] > lim[1] ? 0 : clamp(raw(zl) * q / zl * .5, lim[0], lim[1]);
      const side = n === 1 ? laneX(0, base) * .75 : 0;   // 폰 화면은 내 선수를 옆으로도 따라가요
      for (const p of pts) { if (p.z < 0) p.T *= clamp(1 + p.z / 14, .3, 1); p.x = p.x * q - yaw * p.z - side; p.X = px(p.x, p.sc); p.y = Hor + (camH - p.h) * p.sc; }
      const at = (s, lat) => {   // 길 위의 점 (보이는 거리 s, 가운데에서 옆으로 lat)
        let i = 0, j = pts.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (pts[m].s <= s) i = m; else j = m; }
        const a = pts[i], b = pts[j] || a, u = clamp((s - a.s) / Math.max(.001, b.s - a.s), 0, 1), z = (s - base) * k, sc = F / (z + ZC), x = mix(a.x, b.x, u) + lat, h = C.ground(s) - dip(s, z) + bow(mix(a.T, b.T, u), lat);
        return { X: px(x, sc), Y: Hor + (camH - h) * sc, sc, z, h };
      };
      // 길 위에 세울 것들 (뒤에서부터)
      const things = [];
      R.forEach((r, i) => { const s = r.vis || 0; r.fade = r.fin && !r.last ? 1 - smooth((t - r.lastFin - .8) / 1.2) : 1; r.away = (s - base) * k < -ZC * .7 || r.fade < .03; if (!r.away) things.push({ s, r, i }); });   // away: 화면 아래(카메라 뒤)로 빠진 아이와, 들어가서 앞으로 달려 나가 사라진 아이
      const a0 = base + near + 1, a1 = base + Math.min(far, 190);
      for (let s = Math.ceil(a0 / 9) * 9; s < a1; s += 9) if (s < 50 || Math.abs(s - Math.round(s / 100) * 100) > 5) things.push({ s, prop: (s / 9) | 0 });   // 100m 표지판 바로 옆은 비워서 깃대가 글자를 안 가려요
      for (let s = Math.ceil(a0 / 4) * 4; s < a1; s += 4) { const T = C.turnAt(s); if (Math.abs(T) > .55) things.push({ s, chev: T }); }   // 코너 바깥 화살표
      if (C.goal > a0 && C.goal < a1) things.push({ s: C.goal, arch: 1 });
      if (base < 12 && (1.35 - base) * k > -ZC * .55) things.push({ s: 1.35, gate: 1 });
      for (const m of [100, 200, 300, 400]) if (m > base + 1 && m < a1 && m < C.goal - 15) things.push({ s: m, board: m });
      things.sort((a, b) => b.s - a.s); let ti = 0, mi = C.marks.length - 1;
      for (let i = pts.length - 2; i >= 0; i--) {
        const a = pts[i], b = pts[i + 1];
        while (ti < things.length && things[ti].s >= b.s) { thing(things[ti++], at, half, laneX, WL); }
        const fog = clamp((a.z * fz - 14) / 46, 0, .93), even = (a.s >> 2) & 1, slope = (b.h - a.h) / Math.max(.3, b.s - a.s), sh = clamp(1 + slope * .95, .62, 1.38);
        // 잔디
        const gyA = Hor + (camH - a.hill) * a.sc, gyB = Hor + (camH - b.hill) * b.sc;
        g.fillStyle = rgb(mixC(GRASS[even], FOG, fog)); g.fillRect(0, Math.min(gyA, gyB) - .5, W, Math.abs(gyA - gyB) + 1.5);
        // 둔덕 옆면
        const yAt = (p, l) => p.y - bow(p.T, l) * p.sc, lip = (p, sd) => sd * (half + (p.T * sd < 0 ? LIP * Math.abs(p.T) : 0));
        {   // 둑의 옆면과 속. 평평한 곳도 흙길 가장자리로 이어서 중간에 틈이 안 보이게
          const al = lip(a, -1), ar = lip(a, 1), bl = lip(b, -1), br = lip(b, 1), poly = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); }; g.fillStyle = rgb(mixC([92, 66, 44], FOG, fog));
          // 옆면은 늘 앞뒤 네 점을 다 이어요. 뒤쪽은 1점쯤 겹쳐서 잔디가 줄처럼 비치지 않게
          for (const [la, lb, sd] of [[al, bl, -1], [ar, br, 1]]) poly([[a.X + (la + sd * .9) * a.sc, gyA + .5], [a.X + la * a.sc, yAt(a, la) + .5], [b.X + lb * b.sc, yAt(b, lb) - 1], [b.X + (lb + sd * .9) * b.sc, gyB - 1]]);
          if (!a.T && !b.T) poly([[a.X + (al - .9) * a.sc, gyA], [a.X + al * a.sc, a.y], [b.X + bl * b.sc, b.y], [b.X + br * b.sc, b.y], [a.X + ar * a.sc, a.y], [a.X + (ar + .9) * a.sc, gyA]]);
        }
        const strip = (a0, a1, b0, b1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(a.X + a0 * a.sc, yAt(a, a0) + .8); g.lineTo(a.X + a1 * a.sc, yAt(a, a1) + .8); g.lineTo(b.X + b1 * b.sc, yAt(b, b1) - .8); g.lineTo(b.X + b0 * b.sc, yAt(b, b0) - .8); g.closePath(); g.fill(); }, quad = (l0, l1, c) => strip(l0, l1, l0, l1, c);
        const d = DIRT[even], dc = mixC([clamp(d[0] * sh, 0, 255), clamp(d[1] * sh, 0, 255), clamp(d[2] * sh, 0, 255)], FOG, fog);
        const mid = (a.s + b.s) / 2;
        if (C.gap && mid > C.gap.grass[0] && mid < C.gap.grass[1]) {   // 첫 점프 밑의 잔디밭
          quad(-half - .9, half + .9, rgb(mixC(even ? [74, 150, 66] : [62, 134, 58], FOG, fog))); g.strokeStyle = rgb(mixC([128, 200, 96], FOG, fog)); g.lineWidth = Math.max(1, a.sc * .03); g.beginPath();
          for (let i = 0; i < n * 5; i++) { const x = (((i * 61.8 + a.s * 23.7) % 100) / 100 - .5) * 2 * half, X = a.X + x * a.sc; g.moveTo(X, a.y); g.lineTo(X + a.sc * .04 * (i % 3 - 1), a.y - a.sc * .16); } g.stroke(); continue;
        }
        const Tm = a.T || b.T;
        if (!Tm) quad(-half, half, rgb(dc));
        else {   // 그릇 모양 비탈: 높을수록 밝게 칠하고, 길을 따라 휘는 줄을 그어서 얼마나 가파른지 보이게 해요
          const sd = Tm > 0 ? -1 : 1, A = Math.abs(a.T + b.T) / 2, X = (p, u) => sd * (-half + u * 2 * half), N = 7;
          for (let i = 0; i < N; i++) { const u0 = i / N, u1 = (i + 1) / N, f = mix(1, .8 + .5 * Math.pow((u0 + u1) / 2, 1.4), A); strip(X(a, u0), X(a, u1), X(b, u0), X(b, u1), rgb(mixC(dc.map(v => Math.min(255, v * f)), FOG, 0))); }
          const top = [[204, 154, 104], [190, 142, 94]][even]; for (let i = 0; i < 2; i++) { const e = (p, u) => sd * (half + LIP * Math.abs(p.T) * u); strip(e(a, i / 2), e(a, (i + 1) / 2), e(b, i / 2), e(b, (i + 1) / 2), rgb(mixC(mixC(top, [236, 190, 136], i * .45), FOG, fog))); }
          const ln = (u, w, c) => { g.strokeStyle = c; g.lineWidth = Math.max(.7, a.sc * w); g.lineCap = 'butt'; g.beginPath(); g.moveTo(a.X + X(a, u) * a.sc, yAt(a, X(a, u))); g.lineTo(b.X + X(b, u) * b.sc, yAt(b, X(b, u))); g.stroke(); };
          for (const u of [.3, .5, .68, .84, 1]) ln(u, .035, rgb(mixC([84, 56, 34], FOG, fog), .5 * A));
          const la = lip(a, sd), lb = lip(b, sd); g.strokeStyle = rgb(mixC([255, 246, 228], FOG, fog)); g.lineWidth = Math.max(1, a.sc * .1); g.lineCap = 'round'; g.beginPath(); g.moveTo(a.X + la * a.sc, yAt(a, la)); g.lineTo(b.X + lb * b.sc, yAt(b, lb)); g.stroke();
        }
        for (const j of C.jumps) if (j.k === 'T' && mid > j.lip && mid < j.land) quad(-half, half, rgb(mixC(mixC(d, [226, 196, 150], .5), FOG, fog)));   // 테이블탑의 평평한 윗면
        const edge = rgb(mixC(even ? [226, 228, 234] : [84, 88, 104], FOG, fog)); if (!(Tm > 0)) quad(-half, -half + .16, edge); if (!(Tm < 0)) quad(half - .16, half, edge);
        // 모글 끝선: 뜨는 곳은 굵게, 꼭대기는 가늘게
        while (mi >= 0 && C.marks[mi][0] >= b.s - .01) mi--;
        if (mi >= 0 && C.marks[mi][0] >= a.s - .01) { const m = C.marks[mi], e = at(m[0], 0), w = m[1] > 1 ? .13 : .07; g.strokeStyle = rgb(mixC([255, 244, 222], FOG, fog), m[1] > 1 ? .95 : .6); g.lineWidth = Math.max(1, e.sc * w); g.lineCap = 'butt'; g.beginPath(); g.moveTo(e.X - half * e.sc, e.Y); g.lineTo(e.X + half * e.sc, e.Y); g.stroke(); }
        if (a.s >= C.goal && a.s < C.goal + 2) { const w = .8; for (let x = -half, c = a.s & 1; x < half; x += w, c ^= 1) quad(x, Math.min(half, x + w), rgb(c ? [20, 20, 24] : [250, 250, 250])); }
      }
      while (ti < things.length) thing(things[ti++], at, half, laneX, WL);
      wind(); hud(); says();
    }
    /** 넣은 키만큼 몸이 커지고 작아져요 (자전거는 모두 같은 크기, 멀리서도 보이게 차이를 1.4배로). 키를 안 넣은 아이는 나머지의 평균. 빠르기·순위와는 상관없어요 */
    function tall(r) { const hs = R.filter(x => x.h).map(x => x.h), h = r.h || (hs.length ? hs.reduce((a, b) => a + b, 0) / hs.length : 145); return clamp(1 + (h - 145) / 145 * 1.4, .74, 1.32); }
    function thing(o, at, half, laneX, WL) {
      if (o.r) { rider(o.r, o.s, at, laneX(o.i, o.s)); return; }
      const fogA = z => clamp(1 - (z * fz - 20) / 40, 0, 1);
      if (o.gate) {   // 게이트: 긴 삐에 앞으로 넘어가요
        const L = at(o.s, -half + .1), Rr = at(o.s, half - .1), ang = gate * Math.PI / 2, h = .62 * Math.cos(ang), fw = at(o.s + .9 * Math.sin(ang), -half + .1), fr = at(o.s + .9 * Math.sin(ang), half - .1);
        g.fillStyle = 'rgb(112,118,140)'; g.strokeStyle = 'rgb(24,24,34)'; g.lineWidth = Math.max(1, L.sc * .035);
        g.beginPath(); g.moveTo(L.X, L.Y); g.lineTo(fw.X, fw.Y - h * fw.sc); g.lineTo(fr.X, fr.Y - h * fr.sc); g.lineTo(Rr.X, Rr.Y); g.closePath(); g.fill(); g.stroke();
        const N = Math.max(1, R.length); g.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N; g.moveTo(mix(L.X, Rr.X, u), L.Y); g.lineTo(mix(fw.X, fr.X, u), fw.Y - h * fw.sc); } g.stroke();
        for (const [p, f] of [[L, -1], [Rr, 1]]) { g.fillStyle = 'rgb(92,98,120)'; g.fillRect(p.X + f * p.sc * .05 - p.sc * .07, p.Y - p.sc * 1.5, p.sc * .14, p.sc * 1.5); g.beginPath(); g.arc(p.X + f * p.sc * .05, p.Y - p.sc * 1.55, p.sc * .15, 0, 7); g.fillStyle = gate > 0 || mode === 'race' ? 'rgb(0,224,110)' : lights ? 'rgb(255,200,20)' : 'rgb(255,40,40)'; g.fill(); }
        return;
      }
      if (o.arch) {
        const a = at(o.s, -half - .4), b = at(o.s, half + .4), h = 4.6; g.globalAlpha = Math.max(.25, fogA(a.z));
        const w = a.sc * .34; g.fillStyle = 'rgb(242,106,0)'; g.fillRect(a.X - w, a.Y - h * a.sc, w, h * a.sc); g.fillRect(b.X, b.Y - h * b.sc, w, h * b.sc);
        const y = a.Y - h * a.sc, hh = a.sc * 1.15, ww = b.X - a.X + w * 2; g.fillRect(a.X - w, y - hh * .2, ww, hh);
        g.fillStyle = 'rgb(255,255,255)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${hh * .82}px "Barlow Condensed",sans-serif`; g.fillText('FINISH', (a.X + b.X) / 2, y + hh * .33); g.globalAlpha = 1; return;
      }
      if (o.board) {
        const a = at(o.s, half + 1.3); g.globalAlpha = fogA(a.z); if (g.globalAlpha < .05) { g.globalAlpha = 1; return; }
        const w = a.sc * 1.9, h = a.sc * .95; g.fillStyle = 'rgb(60,60,70)'; g.fillRect(a.X - a.sc * .05, a.Y - a.sc * 2, a.sc * .1, a.sc * 2); g.fillStyle = 'rgb(12,12,18)'; rr(g, a.X - w / 2, a.Y - a.sc * 2.6, w, h, h * .15); g.fill();
        g.fillStyle = 'rgb(255,255,255)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${h * .8}px "Barlow Condensed",sans-serif`; g.fillText(o.board + 'm', a.X, a.Y - a.sc * 2.6 + h * .54, w * .9); g.globalAlpha = 1; return;
      }
      if (o.chev) {   // 코너 화살표 판
        const d = Math.sign(o.chev), A = Math.abs(o.chev), a = at(o.s, -d * (half + 1.2 * A)), al = fogA(a.z); if (al < .05) return; g.globalAlpha = al;
        const h = a.sc * WL * .6, w = h * 1.6, y = a.Y - a.sc * .2 - h, x = a.X; g.fillStyle = 'rgb(60,60,70)'; g.fillRect(x - a.sc * .05, y + h, a.sc * .1, a.sc * .25); g.fillStyle = 'rgb(232,234,240)'; rr(g, x - w / 2, y, w, h, h * .12); g.fill();
        g.strokeStyle = 'rgb(16,16,20)'; g.lineWidth = h * .2; g.lineJoin = 'miter'; g.lineCap = 'butt'; for (const c of [-.2, .2]) { g.beginPath(); g.moveTo(x + (c - d * .11) * w, y + h * .18); g.lineTo(x + (c + d * .11) * w, y + h * .5); g.lineTo(x + (c - d * .11) * w, y + h * .82); g.stroke(); } g.globalAlpha = 1; return;
      }
      // 길옆: 깃발, 조명탑, 관중
      const To = C.turnAt(o.s);
      for (const sd of [-1, 1]) {
        if (To && sd === -Math.sign(To)) continue;   // 코너 바깥은 흙벽과 화살표 자리
        const id = Math.abs(o.prop * 2 + (sd > 0 ? 1 : 0)), kind = id % 5, a = at(o.s, sd * (half + 1.5 + (id * 7 % 5) * .25)); const al = fogA(a.z); if (al < .05 || a.X < -a.sc * 4 || a.X > W + a.sc * 4) continue; g.globalAlpha = al;
        if (kind === 0) {   // 조명탑
          const h = 7.5; g.fillStyle = 'rgb(96,100,116)'; g.fillRect(a.X - a.sc * .07, a.Y - h * a.sc, a.sc * .14, h * a.sc);
          const ly = a.Y - h * a.sc; { const gl = g.createRadialGradient(a.X, ly, 0, a.X, ly, a.sc * 1.6); gl.addColorStop(0, 'rgba(255,250,220,.42)'); gl.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = gl; } g.beginPath(); g.arc(a.X, ly, a.sc * 1.6, 0, 7); g.fill(); g.fillStyle = 'rgb(255,252,232)'; rr(g, a.X - a.sc * .6, ly - a.sc * .28, a.sc * 1.2, a.sc * .5, a.sc * .08); g.fill();
        } else if (kind === 2 || kind === 3) {   // 관중
          for (let j = 0; j < 4; j++) { const x = a.X + sd * (j * .62 + .2) * a.sc, hop = mode === 'race' ? Math.abs(Math.sin(t * 7 + j * 1.9 + id)) * .14 : 0, y = a.Y - hop * a.sc, c = CROWD[(id * 3 + j * 5) % 4]; g.fillStyle = rgb(mixC(c, [30, 30, 60], .45)); rr(g, x - a.sc * .2, y - a.sc * 1.05, a.sc * .4, a.sc * 1.05, a.sc * .14); g.fill(); g.fillStyle = rgb(mixC(SKIN, [30, 30, 60], .25)); g.beginPath(); g.arc(x, y - a.sc * 1.2, a.sc * .16, 0, 7); g.fill(); }
        } else {   // 깃발
          const h = 2.6, wv = Math.sin(t * 4 + id) * .12; g.fillStyle = 'rgb(200,204,214)'; g.fillRect(a.X - a.sc * .03, a.Y - h * a.sc, a.sc * .06, h * a.sc); g.fillStyle = id % 2 ? 'rgb(150,158,182)' : 'rgb(214,218,230)'; g.beginPath(); g.moveTo(a.X, a.Y - h * a.sc); g.quadraticCurveTo(a.X + sd * a.sc * .5, a.Y - (h + wv) * a.sc, a.X + sd * a.sc * .95, a.Y - (h - .15 - wv) * a.sc); g.lineTo(a.X + sd * a.sc * .9, a.Y - (h - 1.1 - wv) * a.sc); g.quadraticCurveTo(a.X + sd * a.sc * .45, a.Y - (h - .9 + wv) * a.sc, a.X, a.Y - (h - 1.15) * a.sc); g.closePath(); g.fill();
        }
        g.globalAlpha = 1;
      }
    }
    /** 화면 가장자리를 스치는 바람: 달리는 아이들 모두의 평균 속도만큼 빨라져요 */
    function wind() {
      if (mode !== 'race') return; const run = R.filter(r => !r.fin && r.live); if (!run.length) return;
      const k = clamp((run.reduce((a, r) => a + r.v, 0) / run.length - 4.5) / 5.5, 0, 1); if (k < .05) return;
      const cx = W / 2, cy = Math.max(HH * .12, Hor + (HH - Hor) * .12), L = Math.max(W, HH); g.lineCap = 'round';
      for (let i = 0; i < 22; i++) { const u = (t * (1.1 + k * 1.3) + i * .377) % 1, a = (i * 2.39996) % 6.2832, q0 = .3 + u * .55, q1 = q0 + .05 + k * .1 * u, c = Math.cos(a), b = Math.sin(a) * .8; if (b > .45) continue; g.globalAlpha = k * .4 * u; g.strokeStyle = 'rgb(255,255,255)'; g.lineWidth = 1 + u * 3; g.beginPath(); g.moveTo(cx + c * L * q0, cy + b * L * q0); g.lineTo(cx + c * L * q1, cy + b * L * q1); g.stroke(); }
      g.globalAlpha = 1;
    }
    /** 머리 위 한마디 (추월!, 최고 속도!) */
    function says() {
      for (const r of R) { const u = (t - (r.sayAt || -9)) / 1.5; if (u < 0 || u > 1 || r.X == null || r.fin || r.away) continue; const f = clamp(HH * .042, 15, 46), y = Math.max(f * 1.2, r.Yh - f * (.5 + .5 * smooth(u * 3))); g.globalAlpha = u > .75 ? (1 - u) * 4 : 1; g.font = `800 ${f}px "Noto Sans KR",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(r.say).width + f * .8, bx = y - f * .75 < hudU() * 3.1 ? hudU() * 6.1 : 0, x = clamp(r.X, bx + w / 2 + 4, W - w / 2 - 4); g.fillStyle = 'rgba(12,13,20,.88)'; rr(g, x - w / 2, y - f * .75, w, f * 1.5, f * .5); g.fill(); g.fillStyle = 'rgb(255,255,255)'; g.fillText(r.say, x, y + f * .05); }
      g.globalAlpha = 1;
    }
    const racing = () => mode === 'race' || mode === 'done';
    /** 흐려지며 사라지는 선수: 따로 한 장에 다 그린 다음에 그 한 장을 흐리게 해요. 그냥 흐리게 그리면 팔다리가 겹친 자리가 비쳐 보여요 */
    const GH = document.createElement('canvas');
    function ghost(body, sc, a) {
      const k = Math.min(sc * dpr, 400), w = Math.ceil(k * 2.4), h = Math.ceil(k * 3), c = GH.getContext('2d'); if (!c) return;
      if (GH.width < w || GH.height < h) { GH.width = Math.max(GH.width, w); GH.height = Math.max(GH.height, h); }
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, GH.width, GH.height); c.setTransform(k, 0, 0, k, k * 1.2, k * 2.5); c.globalAlpha = 1; drawRider(c, body);
      g.globalAlpha = a; g.drawImage(GH, 0, 0, w, h, -1.2, -2.5, w / k, h / k);
    }
    function rider(r, vs, at, lat) {
      // 선수는 길보다 조금 덜 작아져요: 앞서가도 뒷줄에서 알아보게
      const p = at(vs + .5 * r.pu, lat), sc = P * Math.pow(p.sc / P, .75); r.X = p.X; r.Yb = p.Y; r.Yh = p.Y - r.up * p.sc - sc * 1.72 * Math.max(.85, tall(r));
      if (r.Yh > HH) { r.away = true; return; }
      // 높이 뛰어도 헬멧이 화면 위로 잘리지 않게: 천장 가까이에서는 부드럽게 눌러요
      const room = Math.max(0, p.Y - HH * .012 - sc * 1.72 * Math.max(.85, tall(r))) / p.sc, soft = Math.min(.6, room * .3), lim = room - soft, upm = r.up > lim ? lim + soft * (1 - Math.exp(-(r.up - lim) / (soft || 1))) : r.up;
      let whip = 0; const up = upm * p.sc / sc;
      if (r.jump) { const j = r.jump.j, u = clamp((vs - j.lip) / (j.land - j.lip), 0, 1); whip = r.jump.w * Math.sin(u * Math.PI); }
      const T = C.turnAt(vs), out = clamp(((T > 0 ? -lat : lat) + bowl.half) / (2 * bowl.half), 0, 1), bank = Math.sign(T) * Math.atan(Math.abs(T) * bowl.BH * .9 * Math.pow(out, .8) / bowl.half);   // 그 자리 비탈의 기울기
      const tl = clamp(T * clamp(r.v / 9, 0, 1) * .3 + bank * .8, -.72, .72), fast = r.cad >= 150 && !r.fin && (mode === 'race');
      // 그림자
      g.globalAlpha = r.fade;
      g.fillStyle = `rgba(0,0,0,${up > .1 ? .55 : .42})`; g.beginPath(); g.ellipse(p.X, p.Y + sc * .02, sc * (up > .1 ? .32 : .36), sc * (up > .1 ? .085 : .1), bank * .8, 0, 7); g.fill();
      // 빠를수록 길어지는 바람 꼬리
      if (r.v > 5.5 && mode === 'race') { const k = clamp((r.v - 5.5) / 5, 0, 1); g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const u = (t * 3 + i * .37 + r.ph * .02) % 1, x = p.X + (i % 2 ? 1 : -1) * sc * (.3 + (i % 3) * .07), y = p.Y - up * sc - sc * (.25 + (i * .31 % 1) * 1.1); g.strokeStyle = rgb([255, 255, 255], (1 - u) * .55 * k); g.lineWidth = sc * .022; g.beginPath(); g.moveTo(x, y + sc * u * .3); g.lineTo(x + (i % 2 ? 1 : -1) * sc * .05 * k, y + sc * (u * .3 + .12 + .3 * k)); g.stroke(); } }
      // 흙먼지, 150rpm이 넘으면 불꽃
      if (!up && r.v > 5) { for (let i = 0; i < 4; i++) { const u = (t * 2.6 + i / 4 + r.ph * .01) % 1; g.fillStyle = `rgba(190,158,120,${.34 * (1 - u)})`; g.beginPath(); g.arc(p.X + (i % 2 ? 1 : -1) * sc * (.06 + u * .24), p.Y - sc * u * .16, sc * (.05 + u * .11), 0, 7); g.fill(); } }
      if (fast) for (let i = 0; i < 5; i++) { const u = (t * 3.4 + i / 5) % 1, y = p.Y - up * sc; g.fillStyle = u < .4 ? `rgba(255,226,90,${.85 * (1 - u)})` : `rgba(255,82,13,${.8 * (1 - u)})`; g.beginPath(); g.arc(p.X + Math.sin(i * 2.4 + t * 9) * sc * .1, y - sc * (.02 + u * .34), sc * .11 * (1 - u * .7), 0, 7); g.fill(); }
      if (r.bike && r.bike.gb && racing() && r.v > 3) D.streak(g, { x: p.X, y: p.Y - up * sc, sc, k: clamp(r.v / 10, .2, 1), c: r.bike.gb });   // 오로라: 바퀴 빛 꼬리
      if (r.look.fx && racing() && r.v > 3) D.trail(g, { fx: r.look.fx, t: t + r.ph * .02, x: p.X, y: p.Y - up * sc, sc, k: clamp(r.v / 10, .35, 1) });
      g.save(); g.translate(p.X, p.Y - up * sc); g.scale(sc, sc); g.rotate(tl + whip); if (r.landed && t - r.landed < .22) g.scale(1.04, .94);
      const body = { look: r.look, bike: r.bike, ph: r.ph, cad: r.fin ? 0 : r.cad, roll: r.roll, air: r.jump && up > .12, h: tall(r), man: r.mn, sq: r.sq, push: r.pu };
      if (r.fade > .99) { g.globalAlpha = 1; drawRider(g, body); } else ghost(body, sc, r.fade);
      g.restore(); g.globalAlpha = 1;
    }
    let mapA = 1; const hides = (x0, x1, y1) => R.some(r => !r.away && r.X > x0 - P * .3 && r.X < x1 + P * .3 && r.Yh < y1);   // 높이 뛴 선수가 지도 뒤에 숨지 않게
    const hudU = () => clamp(Math.min(W * .035, HH * .07), 18, 64);
    function hud() {
      if (mode === 'idle' || mode === 'signal') return;
      const u = hudU(), pad = u * .5;
      g.fillStyle = 'rgba(8,9,16,.8)'; rr(g, pad * .4, pad * .4, u * 5.9, u * 2.75, u * .3); g.fill(); g.shadowColor = 'rgb(0,0,0)'; g.shadowBlur = 6 * dpr; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = 'rgb(255,255,255)'; g.font = `800 ${u * 1.5}px "Barlow Condensed",sans-serif`; g.fillText(raceT.toFixed(1), pad, pad * .8);
      const lead = Math.max(0, ...R.filter(r => !r.fin).map(r => r.s)); const rest = R.filter(r => !r.fin).length, info = !firstAt ? `피니시까지 ${Math.max(0, Math.ceil(C.goal - lead))}m` : opt.solo || R.length < 2 ? '도착했어요' : rest ? `남은 선수 ${rest}명` : '모두 들어왔어요';
      g.font = `700 ${Math.max(u * .62, 12)}px "Noto Sans KR",sans-serif`; g.fillStyle = 'rgb(190,194,210)'; g.fillText(info, pad, pad * .8 + u * 1.5); g.shadowBlur = 0;
      if (W < 600 && !q('.rcGo').hidden) return;   // 폰에서는 출발 불이 꺼진 뒤에 지도를 보여요
      // 들어온 순서 목록: 그 자리로 아이가 지나가는 동안만 흐려져요
      const lx = u * .5 + listF * 8.6, ly = u * 3.1, lb = ly + TW.children.length * (listF * 1.47 + 3), dim = TW.children.length && R.some(r => r.X != null && !r.away && r.X - P * .35 < lx && r.Yb > ly && r.Yh < lb) ? '.22' : ''; if (TW.style.opacity !== dim) TW.style.opacity = dim;
      // 작은 지도
      const m = Math.min(clamp(W * .2, 100, 250) / C.map.w, HH * .2 / C.map.h), mw = C.map.w * m, x0 = W - mw - pad * 1.6, y0 = pad * 1.3;
      mapA = mix(mapA, hides(x0 - u * .3, W, y0 + C.map.h * m + u * .2) ? .25 : 1, .12); g.globalAlpha = mapA;
      g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[u * .5, 'rgba(0,0,0,.55)'], [u * .32, 'rgb(150,112,78)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); C.map.p.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](x0 + p[0] * m, y0 + p[1] * m)); g.stroke(); }
      const e = C.mapAt(C.goal); g.fillStyle = 'rgb(255,255,255)'; g.fillRect(x0 + e[0] * m - 2, y0 + e[1] * m - u * .3, 4, u * .6);
      order().reverse().forEach(r => { const p = C.mapAt(r.s); g.beginPath(); g.arc(x0 + p[0] * m, y0 + p[1] * m, u * .2, 0, 7); g.fillStyle = rgb(r.col); g.fill(); g.lineWidth = 1.5; g.strokeStyle = lum(r.col) < .2 ? 'rgb(255,255,255)' : 'rgb(0,0,0)'; g.stroke(); }); g.globalAlpha = 1;
    }
    function drawCells() {
      for (const r of R) {
        if (!r.el) continue; const s = r.el.children[1], b = s.previousSibling.lastChild, go = mode === 'race' || mode === 'done', rpm = Math.round(r.cad);
        // 큰 글자: 추정 속도 (회전 수 × 기어비 × 바퀴). 1등이 들어오면 아직 달리는 아이는 남은 거리, 들어온 뒤에는 기록
        const kmh = (go && !r.fin ? r.pv : r.sp) * 3.6; r.kmh = Math.abs(kmh - (r.kmh || 0)) < 4 ? mix(r.kmh || 0, kmh, .5) : kmh;
        const big = r.fin ? r.fin.toFixed(1) + '<small>초</small>' : mode === 'race' && firstAt ? Math.max(0, Math.ceil(C.goal - r.s)) + '<small>m</small>' : Math.round(r.kmh) + '<small>km/h</small>'; if (b.dataset.k !== big) { b.dataset.k = big; b.innerHTML = big; b.classList.toggle('lg', R.length > 3 && (r.fin >= 99.95 || (!r.fin && /^\d{3}/.test(big)))); }   // 세 자리면 칸 끝에 잘려서 조금 줄여요
        const tx = go ? (opt.solo ? (r.fin ? '도착' : !r.live ? (r.none ? '센서 없음' : '센서 끊김') : `${rpm} rpm`) : r.fin ? `<i>${r.rank}위</i>` : !r.live ? '센서 끊김' : `<i>${r.rank}위</i> ${rpm}`) : !r.live ? '신호 없음' : `${rpm} rpm`;
        if (s.dataset.k !== tx) { s.dataset.k = tx; s.innerHTML = tx; } r.el.classList.toggle('off', !r.live && !r.fin); r.el.classList.toggle('cut', mode === 'race' && !r.live && !r.fin); r.el.classList.toggle('up', mode === 'race' && t - (r.sayAt || -9) < 1.3); b.previousSibling.hidden = !!r.fin;
      }
      if (mode === 'idle') {
        const ng = R.filter(r => r.noGear), tx = ng.map(r => r.key).join(', ');
        if (GE.dataset.k !== tx) { GE.dataset.k = tx; GE.innerHTML = `<span>기어 안 넣음: ${esc(tx)} (44/16으로 계산)</span>${opt.setGear ? '<button type="button">기어 넣기</button>' : ''}`; const b = GE.querySelector('button'); if (b) b.onclick = gearBox; }
        GE.hidden = !ng.length;
        // 잠든 센서: 누구 것인지 알려 주고, 크롬이 잊은 센서가 있으면 다시 찾기 단추도 보여요
        const nap = R.filter(r => !r.live).map(r => r.key).join(', '), fd = !!(opt.lost && opt.find && opt.lost()), nk = nap + fd + R.some(r => !r.live && !r.none);
        if (NP.dataset.k !== nk) { NP.dataset.k = nk; NP.innerHTML = `<span>${nap ? R.every(r => r.live || r.none) ? `아직 센서가 없어요: ${esc(nap)}` : `센서 기다리는 중: ${esc(nap)}. 페달을 돌리면 다시 붙어요` : '안 붙은 센서가 있어요'}</span>${fd ? '<button type="button">센서 다시 찾기</button>' : ''}`; const b = NP.querySelector('button'); if (b) b.onclick = () => opt.find(); }
        NP.hidden = !nap && !fd;
      }
      if (whoDraw) whoDraw(true);
      if (WB && mode === 'idle') { const tx = one() ? `${all[0].key} ▾` : `선수 ${R.length}명 ▾`; WB.hidden = !one() && (all.length < 2 || ask()); if (WB.textContent !== tx) WB.textContent = tx; }
      if (ME && mode === 'idle') { const tx = R[0] ? `${R[0].key} ▾` : '누가 타나요?'; if (ME.textContent !== tx) ME.textContent = tx; }
      if (mode === 'idle') {
        const go = R.filter(r => r.cad > 20).length, a = ask(), bt = a ? '선수 정하기' : '출발'; if (B.textContent !== bt) B.textContent = bt;
        M.textContent = a ? `${all.length}명 센서가 붙었어요` : !R.length && all.length ? '고른 아이 센서가 안 보여요' : !R.length ? '센서를 붙이거나 아이 폰에서 RAW FLOW 페달을 켜면 게이트에 서요' : opt.solo ? '페달을 돌리며 기다려요' : `${R.length}명이 게이트에 섰어요 · ${go}명 페달 돌리는 중`;
        B.disabled = !R.length && !a; B.style.opacity = B.disabled ? .4 : 1;
      }
    }

    let raf = 0, last = 0, cellT = 0;
    /** 그리다 한 번 잘못돼도 화면이 비거나 멈추지 않게 */
    let broke = 0;
    function paint() { try { draw(); } catch (e) { if (!broke++) console.error(e); } }
    cv.addEventListener('contextlost', e => { e.preventDefault(); }); cv.addEventListener('contextrestored', () => { cv.width = cv.width; paint(); });
    function frame(ms) {
      if (!shown) return; raf = requestAnimationFrame(frame);
      const dt = clamp((ms - last) / 1000, 0, .1), gap = ms - last; last = ms;
      // 화면이 잠깐 멈췄다 돌아와도 거리는 그 시간만큼 이어져요
      for (let left = clamp(gap / 1000, 0, 2); left > 0; left -= .05) step(Math.min(.05, left)); void dt;
      paint(); cellT += gap; if (cellT > 200) { cellT = 0; drawCells(); }
      // 느린 기기에서는 그림 해상도만 낮춰요
      slowMs = slowMs * .97 + Math.min(gap, 200) * .03; if (slowMs > 30 && quality > .5 && t > 3) { quality -= .17; slowMs = 16; size(); }
    }
    const api = {
      el, show() { if (shown) return; shown = true; crowdFile().catch(() => {}); el.hidden = false; last = performance.now(); size(); sync(); raf = requestAnimationFrame(frame); },
      hide() { if (!shown) return; shown = false; cancelAnimationFrame(raf); if (mode !== 'idle') toIdle(); el.hidden = true; },
      /** 이 아이 꾸미기 창 열기 (배지 알림의 단추에서) */
      dress: key => { if (opt.solo && all.some(d => d.key === key)) fit({ key }); },
      mode: () => mode, reset: toIdle, finish, go: () => B.onclick(),
      _: { step, draw, R, open, get state() { return { mode, raceT, base, span, W, HH, cellW, cellH }; } }
    };
    el.hidden = true; size();
    return api;
  }
  window.DaeseRace = { mount, TRACKS, PER_REV, course };
})();
