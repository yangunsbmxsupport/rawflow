/* RAW FLOW 선수 캐릭터: 뒤에서 본 BMX 선수 그림과 캐릭터 꾸미기예요. 경기 화면(live/race.js)와 아이 정보가 같이 써요.
   - 꾸민 모습은 글자 20개짜리 짧은 줄로 기록장 아이정보 '꾸미기' 칸에 남아요. 그래서 폰에서 고른 모습이 노트북 경기 화면에도 나와요.
   - 색은 모두 rgb()로 적어요. 다른 팀 사이트를 만들 때 이 파일은 rgb(242,106,0)만 그 팀 색으로 바뀌고 나머지는 그대로예요 (tools/make-team-site.js). */
(function () {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
  const rgb = (c, a) => a == null || a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mixC = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lum = c => (c[0] * .299 + c[1] * .587 + c[2] * .114) / 255;
  const inkOn = c => lum(c) > .47 ? 'rgb(0,0,0)' : 'rgb(255,255,255)';
  // 색 번호는 기록장에 남으니 순서를 바꾸지 말고 뒤에만 더해요
  const PAL = [
    ['분홍', [255, 61, 154]], ['노랑', [255, 217, 26]], ['파랑', [44, 98, 255]], ['하양', [246, 246, 246]], ['초록', [18, 176, 84]], ['빨강', [232, 28, 36]], ['하늘', [84, 220, 255]], ['주황', [255, 132, 20]],
    ['보라', [150, 70, 255]], ['연두', [186, 255, 50]], ['검정', [38, 38, 42]], ['회색', [150, 156, 168]], ['남색', [24, 36, 112]], ['민트', [64, 230, 180]], ['연분홍', [255, 176, 208]], ['밤색', [130, 74, 40]],
    ['금색', [255, 190, 40]], ['은색', [200, 210, 224]]
  ];
  const TOPS = ['없음', '가로줄', '세로줄', '사선', '반반', '체크', '브이', '별', '번개'], HELS = ['없음', '한 줄', '두 줄', '반반', '위아래', '사선', '체크', '별'], SLPS = ['없음', '한 줄', '두 줄', '줄무늬', '세로줄'], PANS = ['없음', '옆줄', '두 줄', '줄무늬', '무릎 띠', '짝짝이'], HATS = ['없음', '왕관'], WLS = ['없음', '빛나는 바퀴'], FXS = ['없음', '별가루', '불꽃', '무지개'];
  // 모습 한 벌: 옷 색·무늬·무늬 색, 헬멧 색·무늬·무늬 색, 장갑, 바지, 신발, 자전거
  const KEYS = ['top', 'tp', 'tc', 'hel', 'hp', 'hc', 'glv', 'pan', 'sho', 'bik', 'sl', 'slp', 'slc', 'pp', 'pc', 'shc', 'hat', 'wl', 'fx', 'gf1', 'gf2', 'gw1', 'gw2'], MAXV = { gf1: 12, gf2: 36, gw1: 12, gw2: 36, tp: TOPS.length, hp: HELS.length, slp: SLPS.length, pp: PANS.length, hat: HATS.length, wl: WLS.length, fx: FXS.length };
  // 배지를 딴 아이만 고르는 꾸미기: [칸, 번호, 배지 이름, 꾸미기 이름]. 칸이 '색'이면 모든 색 고르기에 나와요.
  // 1등이나 순위로 받는 배지는 넣지 않아요. 어려도 꾸준히 하면 받는 배지만 넣어요.
  // 비밀이에요: 아직 못 딴 건 화면 어디에도 안 보이고, 사용법에도 적지 않아요. 배지 이름은 board/index.html의 BADGES와 같아야 해요
  const LOCKS = [
    ['tp', 7, '기록 10', '별 무늬 옷'], ['tp', 8, '연속왕', '번개 무늬 옷'], ['hp', 7, '훈련 10일', '별 무늬 헬멧'], ['색', 16, '훈련 30일', '금색'], ['색', 17, '웨이트 완주', '은색'],
    ['wl', 1, '포도농부', '빛나는 바퀴'], ['fx', 1, '정답 100', '별가루 꼬리'], ['fx', 2, '네 구간 신기록', '불꽃 꼬리'], ['fx', 3, '스타트힐 100번', '무지개 꼬리'], ['hat', 1, '개근상', '왕관']
  ];
  const lockOf = (k, v) => LOCKS.find(x => x[1] === v && (x[0] === k || (x[0] === '색' && !MAXV[k])));
  // 오로라 자전거의 빛 색 gf(프레임)·gw(바퀴)는 0~400이라 글자 두 개씩으로 남겨요
  const glows = o => { for (const k of ['gf', 'gw']) o[k] = o[k + 1] == null ? 140 : Math.min(400, o[k + 1] * 36 + o[k + 2]); return o; };
  const pack = o => 'L' + KEYS.map(k => (k[0] === 'g' && k[2] > 0 ? k[2] === '1' ? Math.floor((o[k.slice(0, 2)] ?? 140) / 36) : (o[k.slice(0, 2)] ?? 140) % 36 : o[k]).toString(36)).join('');
/** 기록장의 짧은 줄을 모습으로. 나중에 칸이 늘어도 앞 칸은 그대로 읽고, 모자란 칸은 기본값으로 채워요 */
  function parse(s) {
    if (!/^L[0-9a-z]{10,40}$/.test(s || '')) return null; const o = {};
    for (let i = 0; i < KEYS.length && i + 1 < s.length; i++) { const v = parseInt(s[i + 1], 36); if (v >= (MAXV[KEYS[i]] || PAL.length)) return null; o[KEYS[i]] = v; }
    return Object.assign({ gf: 140, gw: 140, sl: o.top, slp: 0, slc: o.tc, pp: 1, pc: o.top, shc: 3, hat: 0, wl: 0, fx: 0 }, glows(o));
  }
  /** 아직 안 꾸민 아이의 모습: 검은 옷(8번부터는 흰 옷)에 헬멧과 팔 띠만 포인트 색. 0~11번이 서로 다 달라요 */
  const ACC = [5, 6, 1, 4, 7, 8, 0, 3, 2, 5, 4, 7], KITS = 12;
  function base(i) { i = ((i % KITS) + KITS) % KITS; const a = ACC[i], w = i > 7, t = w ? 3 : 10; return { top: t, tp: 0, tc: a, hel: a, hp: 1, hc: t, glv: 10, pan: 10, sho: 11, bik: 11, sl: t, slp: 1, slc: a, pp: 0, pc: a, shc: 3, hat: 0, wl: 0, fx: 0, gf: 140, gw: 140 }; }

  // ---------- 선수 그림 (뒤에서 본 모습, 1 = 1m, 바닥이 y 0) ----------
  const SKIN = [232, 184, 150], BLACK = [0, 0, 0], WHITE = [255, 255, 255];
  function limb(g, pts, w, col) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); }
  function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i & 1 ? r * .46 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
  const RAIN = [[255, 70, 70], [255, 150, 40], [255, 225, 60], [70, 220, 110], [70, 170, 255], [170, 100, 255]];
  /** 달릴 때 뒤에 남는 꼬리. x, y = 바퀴 자리(화면), sc = 1m 크기, k = 빠르기 0~1 */
  function trail(g, o) {
    const { x, y, sc, t, k } = o;
    if (o.fx === 3) { for (let i = 0; i < 6; i++) { const dx = (i - 2.5) * .05 * sc, wv = Math.sin(t * 9 + i * .5) * .03 * sc; g.strokeStyle = rgb(RAIN[i], .85); g.lineWidth = sc * .052; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x + dx, y - sc * .2); g.quadraticCurveTo(x + dx + wv, y, x + dx * 1.9 + wv * 2, y + sc * .34 * k); g.stroke(); } return; }
    for (let i = 0; i < 7; i++) {
      const u = (t * (o.fx === 2 ? 2.8 : 1.7) + i / 7) % 1, sd = i % 2 ? 1 : -1, px = x + sd * sc * (.04 + u * (.16 + (i % 3) * .07)) * (o.fx === 2 ? .6 : 1.3), py = y - sc * (o.fx === 2 ? .02 + u * .42 : .04 + Math.sin(u * 2.6) * .34) * k, r = sc * (o.fx === 2 ? .12 : .085) * (1 - u * .75);
      if (o.fx === 2) { g.fillStyle = u < .35 ? `rgba(255,232,110,${.95 * (1 - u)})` : `rgba(255,96,20,${.95 * (1 - u)})`; g.beginPath(); g.moveTo(px - r, py); g.quadraticCurveTo(px - r, py - r * 1.3, px, py - r * 2.4); g.quadraticCurveTo(px + r, py - r * 1.3, px + r, py); g.quadraticCurveTo(px, py + r, px - r, py); g.fill(); }
      else { g.fillStyle = i % 3 ? `rgba(255,236,120,${1 - u * .7})` : `rgba(255,255,255,${1 - u * .7})`; star(g, px, py, r); g.fill(); }
    }
  }
  /** 오로라가 지나간 자리에 남는 옅은 바퀴 빛. c = 빛 색 */
  function streak(g, o) {
    const { x, y, sc, k, c } = o, h = sc * (.16 + .34 * k); if (sc < 9) return;
    for (const [w, a] of [[.13, .2], [.055, .5]]) { const gr = g.createLinearGradient(0, y - sc * .06, 0, y + h); gr.addColorStop(0, rgb(c, a)); gr.addColorStop(1, rgb(c, 0)); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w * sc * .7, y - sc * .06); g.lineTo(x + w * sc * .7, y - sc * .06); g.lineTo(x + w * sc * 1.5, y + h); g.lineTo(x - w * sc * 1.5, y + h); g.closePath(); g.fill(); }
  }
  function draw(g, o) {
    const L = o.look, c = k => PAL[L[k]][1], col = c('top'), slv = c('sl'), hel = c('hel'), pan = c('pan'), pc = c('pc'), TC = rgb(c('tc')), HT = rgb(c('hc'));
    const H = o.h || 1, HW = 1 + (H - 1) * .6, HIP0 = 1 + (H - 1) * .62;   // 키: 자전거와 바퀴는 누구나 같은 크기이고 몸만 커지고 작아져요 (통째로 줄이면 뒤에 선 것처럼 보여요)
    // man 0~1: 매뉴얼 (엉덩이를 뒷바퀴 위로 낮게 빼고 팔을 펴서 앞바퀴를 무릎 높이까지만 들어요), sq 0~1: 펌핑 (꼭대기에서 몸을 접고 내려가며 펴요)
    // push 0~1: 피니시 밀기 (앞바퀴는 똑바로 두고, 몸을 깊이 숙이며 엉덩이를 뒤로 낮게 빼고 팔을 쭉 펴서 자전거를 앞으로 밀어요)
    const mn = o.man || 0, pu = o.push || 0, sq = (o.sq || 0) * (1 - pu), HIP = HIP0 - .03 * H - .27 * H * mn - .14 * sq - .25 * H * pu, BY = -.92 - .16 * mn * clamp((H - .7) * 4, .3, 1) - .03 * pu, BW = 1 - .14 * pu;   // BY 핸들 높이, BW 핸들 너비 (앞으로 밀면 멀어져서 조금 작아 보여요)
    const TS = 1 - .36 * (1 - pu) - .6 * pu - .1 * sq + .04 * mn;   // 실제 레이싱처럼 몸을 앞으로 깊이 숙여서, 뒤에서 보면 등이 짧아 보이고 머리는 어깨 너머로 보여요
    const lift = o.air ? .1 : 0, sn = Math.sin(o.ph), hard = o.air || mn > .2 || pu > .2 ? 0 : clamp((o.cad - 60) / 80, 0, 1), sway = sn * .022 * (.35 + hard), tilt = -sn * .05 * hard;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const OUT = 'rgb(10,10,16)', W0 = .024;
    if (o.bike && o.bike.gb) { const gr = g.createRadialGradient(0, -.24, .03, 0, -.24, .56); gr.addColorStop(0, rgb(o.bike.gb, .62)); gr.addColorStop(.45, rgb(o.bike.gb, .26)); gr.addColorStop(1, rgb(o.bike.gb, 0)); g.fillStyle = gr; g.fillRect(-.56, -.8, 1.12, 1.12); }   // 오로라: 바퀴 둘레로 번지는 빛
    /** 둥근 팔다리 한 토막: a에서 b까지, 굵기 ra에서 rb. 옆이 어둡고 가운데가 밝아서 둥글게 보여요. pat: [가로띠 자리들] 또는 '|' */
    const part = (ax, ay, bx, by, ra, rb, cc, pat, pcol, deep) => {
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || .001, r = Math.max(ra, rb); g.save(); g.translate(ax, ay); g.rotate(Math.atan2(dy, dx) - Math.PI / 2);
      g.beginPath(); g.moveTo(-ra, 0); g.bezierCurveTo(-ra * 1.04, len * .35, -rb * 1.04, len * .7, -rb, len); g.arc(0, len, rb, Math.PI, 0, true); g.bezierCurveTo(rb * 1.04, len * .7, ra * 1.04, len * .35, ra, 0); g.arc(0, 0, ra, 0, Math.PI, true); g.closePath();
      g.lineWidth = W0 * 2; g.strokeStyle = OUT; g.stroke();
      const k = deep || 0, edge = typeof pat === 'number', sh = (q, a, b) => mixC(mixC(q, BLACK, a), WHITE, b), G = q => { const gr = g.createLinearGradient(-r, 0, r, 0); gr.addColorStop(0, rgb(sh(q, .34 + k, 0))); gr.addColorStop(.38, rgb(sh(q, k, .1 * (1 - k * 2)))); gr.addColorStop(.62, rgb(sh(q, .05 + k, 0))); gr.addColorStop(1, rgb(sh(q, .42 + k, 0))); return gr; };
      g.fillStyle = G(cc); g.fill();
      if (pat) { g.clip(); g.fillStyle = edge ? rgb(sh(pcol, .06 + k, 0)) : G(pcol); if (pat === '|') g.fillRect(-r * .28, -ra, r * .56, len + ra + rb); else if (typeof pat === 'number') g.fillRect(pat * r - r * .24, -ra, r * .48, len + ra + rb); else for (const [u, w] of pat) g.fillRect(-r * 1.3, len * u, r * 2.6, w); }
      g.restore();
    };
    // 자전거 앞쪽: 핸들. 페달을 세게 밟을수록 자전거가 좌우로 조금 흔들려요
    const bike = f => { g.save(); g.rotate(tilt); f(); g.restore(); }, BK = o.bike && o.bike.id ? o.bike.a : c('bik'), BK2 = o.bike && o.bike.id ? o.bike.b : BK, GA = o.bike && o.bike.ga, GB = o.bike && o.bike.gb, GL = L.glv === 10 ? [30, 30, 38] : c('glv');
    if (mn > .05) {   // 매뉴얼: 살짝 들어 올린 앞바퀴. 똑바로 두니까 뒷바퀴 위, 다리 사이로만 보여요
      const y = -.5 * mn; g.save(); g.globalAlpha *= clamp(mn * 2.5, 0, 1); g.translate(0, y);
      for (const [w, cc] of [[.05, OUT], [.028, rgb(BK)]]) for (const sd of [-1, 1]) limb(g, [sd * .062, -.5, sd * .062, -.24], w, cc);
      rr(g, -.046, -.5, .092, .5, .046); g.fillStyle = 'rgb(18,18,22)'; g.fill(); rr(g, -.017, -.48, .034, .46, .017); g.fillStyle = 'rgb(62,62,70)'; g.fill(); g.restore();
    }
    bike(() => { limb(g, [-.45 * BW, BY, .45 * BW, BY], .05, OUT); limb(g, [-.45 * BW, BY, .45 * BW, BY], .026, 'rgb(190,194,204)'); limb(g, [-.17, BY + .01, -.08, BY + .26, .08, BY + .26, .17, BY + .01], .024, rgb(GA || mixC(BK2, BLACK, .2))); });
    // 팔: 어깨에서 팔꿈치를 조금 벌려 핸들까지
    const SB = L.slp === 1 ? [[.5, .06]] : L.slp === 2 ? [[.3, .035], [.62, .035]] : L.slp === 3 ? [[.3, .036], [.55, .036], [.8, .036], [1.05, .036]] : L.slp === 4 ? '|' : null, SC = c('slc');
    for (const sd of [-1, 1]) {
      const sx = sd * .215 * HW + sway, sy = -HIP - .385 * TS * H - lift * .5, hx = sd * .385 * BW - tilt * 1.06, hy = BY - .015 + sd * tilt * .32;
      const ex = mix(sd * (.43 + .05 * sq) * mix(1, HW, .6) + sway * .6, (sx + hx) / 2 + sd * .05, Math.max(mn, pu)), ey = mix(mix(sy, hy, .3), (sy + hy) / 2 + .03, Math.max(mn, pu));   // 팔꿈치를 옆으로 벌려요
      part(ex, ey, hx, hy, .06 * HW, .046 * HW, slv, L.slp === 3 ? [[.3, .034], [.55, .034]] : L.slp === 4 ? SB : null, SC, .14);
      part(mix(ex, hx, .72), mix(ey, hy, .72), hx, hy + .012, .054, .056, GL);
      part(sx, sy, ex, ey, .083 * HW, .066 * HW, slv, SB, SC);
    }
    // 다리: 옆에서 본 실제 다리 길이로 무릎 자리를 셈해서, 무릎이 자전거 옆에 붙어 위아래로 곧게 움직여요
    const TH = .435 * H, SHN = .435 * H, hipH = HIP + lift * .3, PB = L.pp === 2 ? [[.24, .042], [.44, .042]] : L.pp === 3 ? [[.1, .048], [.36, .048], [.62, .048], [.88, .048]] : L.pp === 4 ? [[.12, .085]] : null;
    const legs = [-1, 1].map(sd => {
      const a0 = o.ph + (sd > 0 ? 0 : Math.PI), lv = sd > 0 ? .15 : Math.PI - .15, a = o.air || mn > .5 || pu > .4 ? lv : a0, fx = .24 + .26 * mn + .32 * pu + .17 * Math.cos(a), fy = .3 - .17 * Math.sin(a) + .075 + lift * .5;   // 발목: 앞뒤, 높이
      const dx = fx, dy = fy - hipH, d = clamp(Math.hypot(dx, dy), .1, TH + SHN - .002), b = Math.acos(clamp((TH * TH + d * d - SHN * SHN) / (2 * TH * d), -1, 1)), q = Math.atan2(dy, dx) + b;
      return { sd, far: TH * Math.cos(q), ky: -(hipH + TH * Math.sin(q)), fy: -fy, up: fy };
    }).sort((a, b) => b.up - a.up);
    for (const l of legs) {
      const sd = l.sd, hx = sd * .088 * HW + sway, kx = sd * (.104 + .012 * clamp(l.far, 0, .4) / .4) + sway * .3, ky = l.ky - l.far * .1, ax = sd * .118, ay = l.fy, cc = L.pp === 5 && sd > 0 ? pc : pan;
      bike(() => { limb(g, [sd * .05, -.3, sd * .07, ay + .09], .04, OUT); limb(g, [sd * .05, -.3, sd * .07, ay + .09], .022, 'rgb(150,154,164)'); rr(g, sd > 0 ? .07 : -.185, ay + .075, .115, .035, .012); g.fillStyle = 'rgb(58,60,70)'; g.fill(); });   // 크랭크, 페달
      part(hx, -hipH + .03, kx, ky, .098 * HW, .07 * HW, cc, L.pp === 1 ? sd * .6 : null, pc, .1);                               // 허벅지: 무늬는 늘 보이는 종아리에만 넣어요 (무릎이 앞으로 가면 짧아 보여요)
      part(kx, ky, ax, ay, .069 * HW, .043 * HW, cc, L.pp === 1 ? sd * .6 : PB, pc);                  // 종아리
      // 신발: 뒤꿈치와 밑창
      const S = c('sho'), sy = ay + .072; part(ax, ay + .012, ax, sy - .028, .043, .047, S); g.fillStyle = OUT; rr(g, ax - .064, sy - .012, .128, .04, .012); g.fill(); g.fillStyle = rgb(c('shc')); rr(g, ax - .052, sy - .006, .104, .025, .008); g.fill();
    }
    // 자전거 뒤쪽: 프레임, 안장, 뒷바퀴. 앞으로 밀면 자전거가 몸보다 앞으로 나가요
    bike(() => {
      g.translate(0, -.04 * pu); g.scale(1 - .07 * pu, 1 - .07 * pu);
      if (L.wl || GB) { g.fillStyle = GB ? rgb(GB, .17) : 'rgba(200,130,255,.15)'; for (const q of [.062, .045, .03, .016]) { rr(g, -.05 - q, -.515 - q, .1 + q * 2, .515 + q * 1.5, .05 + q); g.fill(); } }
      rr(g, -.05, -.515, .1, .515, .05); g.fillStyle = 'rgb(18,18,22)'; g.fill(); rr(g, -.018, -.495, .036, .475, .018); g.fillStyle = 'rgb(62,62,70)'; g.fill();
      g.strokeStyle = 'rgb(96,96,106)'; g.lineWidth = .011; for (let i = 0; i < 6; i++) { const y = -((i + (o.roll % 1)) / 6) * .48 - .012; g.beginPath(); g.moveTo(-.04, y); g.lineTo(.04, y - .018); g.stroke(); }
      if (L.wl || GB) { g.lineWidth = .024; g.strokeStyle = GB ? rgb(mixC(GB, WHITE, .3)) : 'rgb(220,170,255)'; rr(g, -.05, -.515, .1, .512, .05); g.stroke(); }
      for (const sd of [-1, 1]) { limb(g, [sd * .07, -.255, sd * .04, -.58], .058, OUT); limb(g, [sd * .07, -.255, sd * .04, -.58], .039, rgb(sd < 0 ? BK : mixC(BK, BLACK, .22))); }
      if (GA) { g.beginPath(); for (const sd of [-1, 1]) { g.moveTo(sd * .07, -.255); g.lineTo(sd * .04, -.58); } for (const [w, a] of [[.11, .14], [.065, .3]]) { g.lineWidth = w; g.strokeStyle = rgb(GA, a); g.stroke(); } g.lineWidth = .026; g.strokeStyle = rgb(mixC(GA, WHITE, .35)); g.stroke(); }
      limb(g, [-.078, -.258, .078, -.258], .036, 'rgb(160,164,174)'); rr(g, -.062, -.625, .124, .055, .026); g.fillStyle = 'rgb(34,34,40)'; g.fill(); g.lineWidth = .018; g.strokeStyle = OUT; g.stroke();   // 안장: 누구나 제일 아래. 아이들은 늘 서서 타요
    });
    g.save(); g.translate(sway, -lift * .5);
    // 헬멧 (풀페이스 뒷모습): 둥근 뒤통수, 고글 끈, 위로 살짝 보이는 챙
    { const k = .9 * (1 + (H - 1) * .25); g.save(); g.translate(sway * .4, -HIP - .33 * TS * H); g.scale(k, k); g.translate(0, 1.46); }
    g.fillStyle = OUT; g.beginPath(); g.moveTo(-.15, -1.78); g.lineTo(-.185, -1.885); g.quadraticCurveTo(0, -1.95, .185, -1.885); g.lineTo(.15, -1.78); g.closePath(); g.fill();
    g.fillStyle = HT; g.beginPath(); g.moveTo(-.13, -1.79); g.lineTo(-.165, -1.874); g.quadraticCurveTo(0, -1.932, .165, -1.874); g.lineTo(.13, -1.79); g.closePath(); g.fill();
    const hl = () => { g.beginPath(); g.moveTo(-.135, -1.46); g.bezierCurveTo(-.2, -1.5, -.215, -1.6, -.205, -1.68); g.bezierCurveTo(-.19, -1.82, -.09, -1.86, 0, -1.86); g.bezierCurveTo(.09, -1.86, .19, -1.82, .205, -1.68); g.bezierCurveTo(.215, -1.6, .2, -1.5, .135, -1.46); g.quadraticCurveTo(0, -1.425, -.135, -1.46); g.closePath(); };
    hl(); g.lineWidth = W0 * 2.1; g.strokeStyle = OUT; g.stroke(); g.fillStyle = rgb(hel); g.fill();
    g.save(); hl(); g.clip();
    // 뒤통수: 점이나 얼굴 높이의 넓은 띠를 넣으면 얼굴처럼 보여서 안 넣어요
    g.fillStyle = HT;
    if (L.hp === 1) { g.beginPath(); g.moveTo(-.062, -1.9); g.lineTo(.062, -1.9); g.lineTo(.03, -1.4); g.lineTo(-.03, -1.4); g.closePath(); g.fill(); }
    else if (L.hp === 2) for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * .035, -1.9); g.lineTo(sd * .095, -1.9); g.lineTo(sd * .06, -1.4); g.lineTo(sd * .022, -1.4); g.closePath(); g.fill(); }
    else if (L.hp === 3) g.fillRect(0, -1.95, .3, .6);
    else if (L.hp === 4) g.fillRect(-.3, -1.95, .6, .26);
    else if (L.hp === 5) { g.beginPath(); g.moveTo(-.1, -1.9); g.lineTo(.06, -1.9); g.lineTo(.22, -1.55); g.lineTo(.22, -1.4); g.lineTo(.12, -1.4); g.closePath(); g.fill(); }
    else if (L.hp === 6) { for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if (!((x + y) & 1)) g.fillRect(-.225 + x * .09, -1.89 + y * .09, .09, .09); }
    { const gr = g.createRadialGradient(-.07, -1.74, .02, 0, -1.66, .25); gr.addColorStop(0, 'rgba(255,255,255,.34)'); gr.addColorStop(.3, 'rgba(255,255,255,.04)'); gr.addColorStop(.62, 'rgba(0,0,0,.1)'); gr.addColorStop(1, 'rgba(0,0,0,.52)'); g.fillStyle = gr; g.fillRect(-.24, -1.9, .48, .5); }
    g.strokeStyle = 'rgb(18,18,24)'; g.lineWidth = .032; g.beginPath(); g.moveTo(-.24, -1.69); g.quadraticCurveTo(0, -1.72, .24, -1.69); g.stroke();
    if (L.hp === 7) { star(g, 0, -1.685, .112); g.lineWidth = .026; g.strokeStyle = rgb(hel); g.stroke(); g.fillStyle = HT; g.fill(); }   // 별: 등에 가리지 않게 고글 끈 위에 크게
    g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.moveTo(-.24, -1.5); g.quadraticCurveTo(0, -1.45, .24, -1.5); g.lineTo(.24, -1.4); g.lineTo(-.24, -1.4); g.closePath(); g.fill();
    g.restore();
    if (L.hat) {   // 왕관: 멀리서도 보이게 헬멧 위에
      g.beginPath(); g.moveTo(-.15, -1.85); g.lineTo(-.185, -2.06); g.lineTo(-.085, -1.96); g.lineTo(0, -2.1); g.lineTo(.085, -1.96); g.lineTo(.185, -2.06); g.lineTo(.15, -1.85); g.quadraticCurveTo(0, -1.81, -.15, -1.85); g.closePath();
      g.lineWidth = .045; g.strokeStyle = OUT; g.stroke(); g.fillStyle = 'rgb(255,205,50)'; g.fill();
      g.fillStyle = 'rgb(242,106,0)'; for (const x of [-.08, 0, .08]) { g.beginPath(); g.arc(x, -1.885, .02, 0, 7); g.fill(); }
    }
    g.restore(); g.restore();
    g.save(); g.translate(sway, -lift * .5);
    g.save(); g.translate(0, -HIP); g.scale(HW * (1 + .05 * sq + .1 * pu), H * TS); g.translate(0, 1);   // 몸통: 엉덩이에서 위로
    // 엉덩이: 안장 바로 위. 숙이면 카메라에 가장 가까워서 등보다 덜 눌려 보여요
    const hips = () => { const gr = g.createLinearGradient(-.18, 0, .18, 0), P = pan, P5 = L.pp === 5 ? pc : pan; gr.addColorStop(0, rgb(mixC(P, BLACK, .36))); gr.addColorStop(.28, rgb(mixC(P, WHITE, .1))); gr.addColorStop(.49, rgb(mixC(P, BLACK, .1))); gr.addColorStop(.51, rgb(mixC(P5, BLACK, .1))); gr.addColorStop(.72, rgb(mixC(P5, WHITE, .05))); gr.addColorStop(1, rgb(mixC(P5, BLACK, .42)));
      g.beginPath(); g.moveTo(-.145, -1.09); g.bezierCurveTo(-.205, -1.02, -.2, -.895, -.1, -.876); g.quadraticCurveTo(0, -.868, .1, -.876); g.bezierCurveTo(.2, -.89, .205, -1.02, .145, -1.09); g.closePath(); g.lineWidth = W0 * 2; g.strokeStyle = OUT; g.stroke(); g.fillStyle = gr; g.fill();
      g.lineWidth = .014; g.strokeStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.moveTo(-.17, -.985); g.quadraticCurveTo(0, -.935, .17, -.985); g.moveTo(0, -.958); g.lineTo(0, -.872); g.stroke(); };   // 허리 덧댄 천 바느질 자국: 한 가지 색으로 입어도 바지로 보여요
    g.save(); g.translate(0, -1); g.scale(1.06 + .08 * pu, (1 + .1 * pu) / TS); g.translate(0, 1); hips(); g.restore();
    // 등: 옷 색이 가장 크게 보이는 곳
    const back = () => { g.beginPath(); g.moveTo(-.163, -1.03); g.bezierCurveTo(-.18, -1.14, -.262, -1.24, -.272, -1.345); g.bezierCurveTo(-.272, -1.43, -.17, -1.462, -.08, -1.475); g.lineTo(.08, -1.475); g.bezierCurveTo(.17, -1.462, .272, -1.43, .272, -1.345); g.bezierCurveTo(.262, -1.24, .18, -1.14, .163, -1.03); g.quadraticCurveTo(0, -.985, -.163, -1.03); g.closePath(); };
    back(); g.lineWidth = W0 * 2; g.strokeStyle = OUT; g.stroke(); g.fillStyle = rgb(col); g.fill();
    g.save(); back(); g.clip(); g.fillStyle = TC;
    if (L.tp === 1) for (let i = 0; i < 3; i++) g.fillRect(-.4, -1.43 + i * .15, .8, .075);
    else if (L.tp === 2) for (let i = -2; i < 3; i++) g.fillRect(i * .115 - .027, -1.6, .054, .8);
    else if (L.tp === 3) { g.beginPath(); g.moveTo(-.4, -1.3); g.lineTo(.1, -1.6); g.lineTo(.4, -1.6); g.lineTo(-.4, -1.08); g.closePath(); g.fill(); g.beginPath(); g.moveTo(.4, -1.3); g.lineTo(.4, -1.13); g.lineTo(0, -.9); g.lineTo(-.24, -.9); g.closePath(); g.fill(); }
    else if (L.tp === 4) g.fillRect(0, -1.6, .5, .8);
    else if (L.tp === 5) { for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) if ((x + y) & 1) g.fillRect(-.33 + x * .11, -1.5 + y * .11, .11, .11); }
    else if (L.tp === 6) for (const y of [-1.39, -1.19]) { g.beginPath(); g.moveTo(-.4, y - .16); g.lineTo(0, y + .1); g.lineTo(.4, y - .16); g.lineTo(.4, y - .06); g.lineTo(0, y + .2); g.lineTo(-.4, y - .06); g.closePath(); g.fill(); }
    else if (L.tp === 7) for (const [x, y, r] of [[0, -1.235, .118], [-.18, -1.33, .05], [.18, -1.33, .05]]) { g.save(); g.translate(x, y); g.scale(1, clamp(HW / (H * TS), 1, 1.6)); star(g, 0, 0, r); g.fill(); g.restore(); }   // 별: 가운데 크게 하나, 어깨에 작게 둘
    else if (L.tp === 8) { g.beginPath(); g.moveTo(.2, -1.56); g.lineTo(-.16, -1.22); g.lineTo(.0, -1.22); g.lineTo(-.14, -.92); g.lineTo(.22, -1.29); g.lineTo(.06, -1.29); g.lineTo(.32, -1.56); g.closePath(); g.fill(); }
    { const gr = g.createLinearGradient(-.27, 0, .27, 0); gr.addColorStop(0, 'rgba(0,0,0,.36)'); gr.addColorStop(.26, 'rgba(0,0,0,0)'); gr.addColorStop(.36, 'rgba(255,255,255,.12)'); gr.addColorStop(.5, 'rgba(0,0,0,.05)'); gr.addColorStop(.72, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = gr; g.fillRect(-.3, -1.5, .6, .54); g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(0, -1.47, .17, .05, 0, 0, 7); g.fill(); g.fillRect(-.3, -1.045, .6, .016); }
    g.restore(); g.restore(); g.restore();
  }

  // ---------- 마음대로 ----------
  // 어울리는 색 묶음: [옷, 포인트, 바지]. 아무 색이나 섞으면 안 예뻐서, 한 벌에 색은 이 셋에 검정·하양까지만 써요
  const MIX = [[0, 3, 10], [10, 0, 10], [3, 0, 10], [0, 10, 10], [2, 3, 3], [2, 1, 12], [12, 6, 12], [3, 2, 12], [10, 6, 10], [6, 3, 12], [6, 12, 12], [5, 3, 10], [10, 5, 10], [3, 5, 3], [5, 1, 10], [1, 10, 10], [10, 1, 10], [1, 2, 12], [4, 3, 10], [3, 4, 10], [10, 9, 10], [9, 10, 10], [7, 10, 10], [3, 7, 10], [12, 7, 12], [8, 3, 10], [3, 8, 10], [8, 9, 10], [13, 12, 12], [10, 13, 10], [14, 3, 3], [3, 14, 11], [14, 12, 12], [11, 5, 10], [11, 2, 12], [15, 3, 3], [16, 10, 10], [10, 16, 10], [5, 16, 10], [12, 16, 12], [17, 2, 12], [10, 17, 10]];
  /** 한 벌을 통째로 어울리게 골라요. 자전거와 특별 꾸미기는 그대로 둬요. can(칸, 번호): 고를 수 있는지 */
  function random(L, can) {
    const one = a => a[Math.floor(Math.random() * a.length)], ok = (k, a) => one(a.filter(v => !can || can(k, v))), far = (v, c) => Math.abs(lum(PAL[v][1]) - lum(PAL[c][1])) > .2;
    let m; do m = one(MIX); while ((can && !m.every(v => can('top', v))) || (m[0] === L.top && m[1] === L.tc));
    const [a, b, n] = m, tp = ok('tp', [0, 1, 2, 3, 4, 5, 6, 7, 8]), busy = tp === 1 || tp === 2 || tp === 5, sw = Math.random() < .4, hel = sw ? b : a, sl = !busy && Math.random() < .25 ? b : a, pc = far(b, n) ? b : far(a, n) ? a : n === 3 ? 10 : 3;   // 무늬가 센 옷에는 나머지를 얌전하게
    const sho = one([10, 3, b]);
    return Object.assign({}, L, { top: a, tp, tc: b, hel, hp: ok('hp', busy ? [0, 1, 2, 4] : [1, 2, 3, 4, 5, 6, 7]), hc: sw ? a : b, glv: one([b, 10]), pan: n, pp: one(busy ? [0, 1] : tp === 4 ? [0, 1, 4, 5] : [0, 1, 1, 2, 3, 4]), pc, sl, slp: one(busy ? [0, 0, 1] : [0, 1, 2, 3, 4]), slc: sl === b ? a : b, sho, shc: sho === 3 ? (b === 3 ? 10 : b) : 3 });
  }

  // ---------- 캐릭터 꾸미기 ----------
  const CSS = `
.rdE.rdE{color-scheme:dark;width:min(820px,100%);max-height:100%;overflow:hidden;display:flex;flex-direction:column;gap:10px;background:rgb(18,18,22);color:rgb(244,244,244);border-radius:18px;padding:14px;font:15px/1.35 "Noto Sans KR",system-ui,sans-serif;text-align:left}
.rdE *{box-sizing:border-box}.rdE button{font:700 15px/1.1 "Noto Sans KR",sans-serif;cursor:pointer;color:rgb(244,244,244);background:rgb(40,40,46);border:1px solid rgb(80,80,80);border-radius:12px;min-height:44px;padding:0 12px;margin:0;width:auto}
.rdE [hidden]{display:none!important}
.rdH{flex:none;display:flex;align-items:center;gap:8px}.rdH h2{flex:1;margin:0;font:400 24px/1.1 "Black Han Sans","Noto Sans KR",sans-serif;color:inherit}
.rdWho{flex:none;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.rdE .rdWho button{flex:none;min-height:40px;font:800 19px/1 "Barlow Condensed","Noto Sans KR",sans-serif}.rdE .rdWho button.on{background:rgb(244,244,244);color:rgb(0,0,0);border-color:rgb(244,244,244)}
.rdM{flex:0 1 460px;min-height:0;display:grid;grid-template-rows:minmax(0,1fr);grid-template-columns:minmax(190px,38%) 1fr;gap:12px}
.rdP{position:relative;min-height:0;border-radius:14px;overflow:hidden;background:rgb(44,40,88)}.rdP canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.rdC{min-height:0;overflow-y:auto;min-width:0;padding:0 5px 5px}
.rdT{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;border-bottom:2px solid rgb(60,60,68);margin-bottom:10px}.rdE .rdT button{flex:1 0 auto;min-width:0;padding:0 5px;background:none;border:0;border-bottom:3px solid transparent;border-radius:0;margin:0;color:rgb(166,166,166);font-size:16px;white-space:nowrap}.rdE .rdT button.on{color:rgb(255,255,255);border-bottom-color:rgb(255,255,255)}
.rdC h3{margin:10px 0 6px;font:700 14px/1.2 "Noto Sans KR",sans-serif;color:rgb(166,166,166)}
.rdN{display:flex;flex-wrap:wrap;gap:6px}.rdE .rdN button{padding:0 11px}.rdE .rdN button.on{background:rgb(244,244,244);color:rgb(0,0,0);border-color:rgb(244,244,244)}
.rdS{display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:6px}.rdE .rdS button{min-height:0;aspect-ratio:1;max-height:56px;width:100%;padding:0;border:2px solid rgb(90,90,98)}.rdE .rdS button.on{border-color:rgb(18,18,22);outline:3px solid rgb(255,255,255)}
.rdE button em{display:inline-block;margin-left:5px;padding:2px 5px;border-radius:6px;background:rgb(242,106,0);color:rgb(0,0,0);font:800 11px/1.1 "Noto Sans KR",sans-serif}.rdE .rdS button{position:relative}.rdE .rdS em{position:absolute;right:-4px;top:-5px;margin:0;padding:2px 3px;font-size:9px}.rdE .rdT em{width:8px;height:8px;padding:0;border-radius:50%;margin-left:3px;vertical-align:top}
.rdB{position:absolute;inset:0;z-index:8;display:flex;align-items:center;justify-content:center;padding:14px 14px calc(14px + var(--sb,0px));background:rgba(0,0,0,.72)}.rdB.rdB{background:rgba(0,0,0,.72);width:auto;max-height:none;border-radius:0}.rdB canvas{position:static;inset:auto;display:block;width:min(300px,100%);height:auto;aspect-ratio:600/300;margin:0 auto 4px;border-radius:12px;background:rgb(84,90,110)}.rdB>div{width:min(420px,100%);max-height:100%;overflow:auto;background:rgb(18,18,22);color:rgb(244,244,244);border-radius:20px;padding:20px;text-align:center;font:16px/1.45 "Noto Sans KR",system-ui,sans-serif}.rdB i{display:block;font:normal 54px/1.1 sans-serif}.rdB h2{margin:8px 0 4px;font:400 25px/1.25 "Black Han Sans","Noto Sans KR",sans-serif;color:inherit}.rdB p{margin:0 0 16px;color:rgb(190,190,196)}.rdB button{display:block;width:100%;min-height:52px;margin-top:8px;border-radius:14px;border:1px solid rgb(80,80,80);background:rgb(40,40,46);color:rgb(244,244,244);font:700 17px/1.1 "Noto Sans KR",sans-serif;cursor:pointer}.rdB .go{background:rgb(242,106,0);border-color:rgb(242,106,0);color:rgb(0,0,0)}.rdB button:disabled{opacity:.4}.rdB input{display:block;width:100%;height:72px;margin:0 0 10px;padding:0 0 0 .5em;border-radius:14px;border:2px solid rgb(90,90,98);background:rgb(0,0,0);color:rgb(255,255,255);font:800 44px/1 "Barlow Condensed","Noto Sans KR",sans-serif;letter-spacing:.5em;text-align:center}.rdB input:focus{outline:0;border-color:rgb(255,255,255)}.rdB input.hide{-webkit-text-security:disc}.rdB .bad{min-height:23px;margin:0 0 6px;color:rgb(255,210,60);font-weight:700}
.rdF{flex:none;display:flex;gap:8px;flex-wrap:wrap}.rdF i{flex:1}.rdE .rdF .go{background:rgb(242,106,0);border-color:rgb(242,106,0);color:rgb(0,0,0);padding:0 20px}.rdE button:disabled{opacity:.35}
.rdK{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;background:rgba(10,11,18,.82)}.rdK p{flex:1 1 auto;margin:0;min-width:0}.rdE .rdK p b{display:block;color:rgb(255,255,255);font:700 17px/1.2 "Noto Sans KR",sans-serif}.rdK p span{font-size:13px;color:rgb(190,190,196)}.rdE .rdK button{flex:0 0 auto;background:rgb(244,244,244);color:rgb(0,0,0);border-color:rgb(244,244,244)}.rdE .rdK button:disabled{opacity:1;background:rgb(58,60,70);border-color:rgb(58,60,70);color:rgb(214,214,220)}
.rdE svg{width:.72em;height:.96em;margin-right:.28em;vertical-align:-.1em;color:rgb(84,190,255)}.rdC p{margin:0 0 8px;font-size:13px;color:rgb(166,166,166)}.rdC .rdD{margin:0;font-size:16px;color:rgb(244,244,244)}.rdD b{font:800 28px/1.1 "Barlow Condensed","Noto Sans KR",sans-serif}
.rdG{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:8px;margin-bottom:10px}.rdE .rdG button{display:flex;flex-direction:column;align-items:stretch;gap:2px;padding:6px 8px 8px;text-align:left;font-weight:400;border:2px solid rgb(60,60,68)}.rdE .rdG button.on{border-color:rgb(255,255,255)}.rdE .rdG canvas{position:static;inset:auto;display:block;width:100%;height:auto;aspect-ratio:300/176;border-radius:8px;background:rgb(84,90,110)}.rdG b{margin-top:5px;font:700 17px/1.2 "Noto Sans KR",sans-serif}.rdG span{font-size:13px;line-height:1.25;color:rgb(190,190,196)}.rdG dl,.rdX dl{display:grid;grid-template-columns:auto 1fr;gap:1px 8px;margin:4px 0;font-size:13px;line-height:1.35}.rdG dt,.rdX dt{color:rgb(190,190,196)}.rdG dd,.rdX dd{margin:0;letter-spacing:.04em;color:rgb(255,217,26);white-space:nowrap}.rdG s,.rdX s{text-decoration:none;color:rgb(84,84,94)}.rdE .rdG em{margin:auto 0 0;padding:0;background:none;color:rgb(244,244,244);font:700 15px/1.2 "Noto Sans KR",sans-serif}.rdE .rdG em.now,.rdE .rdX em.now{color:rgb(120,200,255)}
.rdX{border:2px solid rgb(60,60,68);border-radius:12px;padding:10px 12px 4px;margin-bottom:10px}.rdX1{display:flex;align-items:center;justify-content:space-between;gap:10px}.rdX em{font:700 17px/1.2 "Noto Sans KR",sans-serif;white-space:nowrap}.rdX label{display:block;margin:0 0 6px;font:700 15px/1.2 "Noto Sans KR",sans-serif}.rdX input{-webkit-appearance:none;appearance:none;display:block;width:100%;height:40px;margin:2px 0 0;padding:0;border:0;background:none;touch-action:pan-y;cursor:pointer}.rdX input::-webkit-slider-runnable-track{height:16px;border-radius:8px;background:RAINBOW}.rdX input::-moz-range-track{height:16px;border-radius:8px;background:RAINBOW}.rdX input::-webkit-slider-thumb{-webkit-appearance:none;width:30px;height:30px;margin-top:-7px;border-radius:50%;background:rgb(255,255,255);border:3px solid rgb(18,18,22);box-shadow:0 0 0 2px rgb(255,255,255)}.rdX input::-moz-range-thumb{width:26px;height:26px;border-radius:50%;background:rgb(255,255,255);border:3px solid rgb(18,18,22)}.rdX input:focus{outline:0}.rdX input:focus-visible{outline:2px solid rgb(255,255,255);border-radius:8px}
@media (min-height:481px){@container (max-width:640px){.rdE.rdE{height:100%;padding:12px}.rdM{flex:1 1 0;grid-template-columns:none;grid-template-rows:minmax(150px,1fr) auto}.rdC{max-height:46vh}.rdE .rdF button{padding:0 11px}}}
@media (max-height:480px){.rdB canvas{display:none}.rdE.rdE{height:100%;padding:8px;gap:6px}.rdM{flex:1 1 0}.rdH h2{font-size:19px}.rdE button{min-height:36px}.rdE .rdWho button{min-height:34px}.rdE .rdS button{max-height:36px}}`;
  // [탭, 색 칸, 무늬 칸, 둘째 색 칸, 무늬 이름들, 둘째 색 이름, 색 칸 이름]
  const PARTS = [['옷', 'top', 'tp', 'tc', TOPS, '무늬 색'], ['소매', 'sl', 'slp', 'slc', SLPS, '무늬 색'], ['바지', 'pan', 'pp', 'pc', PANS, '무늬 색'], ['헬멧', 'hel', 'hp', 'hc', HELS, '무늬와 챙 색'], ['장갑', 'glv'], ['신발', 'sho', '', 'shc', null, '밑창 색'], ['자전거', 'bike'], ['특별', 'sp']];
  const EXTRA = [['hat', '헬멧 위', HATS], ['wl', '바퀴', WLS], ['fx', '달릴 때 꼬리', FXS]];
  /** 빛 색 막대의 바탕: 고를 수 있는 색을 그대로 늘어놓아요 */
  const BAR = () => { const B = window.DaeseBikes; if (!B || !B.neon) return 'rgb(120,120,130)'; const a = []; for (let n = 0; n <= B.HUES; n += 20) a.push(`${rgb(B.neon(n))} ${n / B.HUES * 100}%`); return `linear-gradient(90deg,${a.join(',')})`; };
  function css() { if (!document.getElementById('rdCss')) { const st = document.createElement('style'); st.id = 'rdCss'; st.textContent = CSS.replace(/RAINBOW/g, BAR()); document.head.appendChild(st); } }
  /** host 안에 꾸미기 창을 그려요. o.bikes(없어도 돼요): { of(key) → { own, use, got, left, ready }, buy(key, 자전거, 번호, 새로) → Promise, ride(key, 자전거), pin 비밀번호를 묻는지 }. o: { keys 이니셜들, key 처음 아이, look(key) 지금 모습, size(key) 키 배율, set(key, 줄) 저장, pick(key)?, move(key, ±1)?, close() } */
  function editor(host, o) {
    css(); host.style.containerType = 'inline-size';
    let key = o.key, part = 0, L = Object.assign({}, o.look(key)), undo = [], raf = 0, last = 0, ph = 0, done = false, see = null, kind = 'a', ofs = 0;
    host.innerHTML = `<div class="rdE" role="dialog" aria-label="캐릭터 꾸미기"><div class="rdH"><h2>캐릭터 꾸미기</h2></div><div class="rdWho"${o.keys.length > 1 ? '' : ' hidden'}></div><div class="rdM"><div class="rdP"><canvas aria-hidden="true"></canvas><div class="rdK" hidden></div></div><div class="rdC"></div></div><div class="rdF"><button type="button" data-a="rnd">마음대로</button><button type="button" data-a="undo">되돌리기</button><i></i><button type="button" class="go" data-a="ok">다 됐어요</button></div></div>`;
    const el = host.firstChild, q = s => el.querySelector(s), cv = q('canvas'), g = cv.getContext('2d'), who = q('.rdWho'), cc = q('.rdC');
    // o.badges(이니셜): 한 번이라도 받은 배지 이름들. o.fresh(이니셜): 그 가운데 꾸미기 창에서 아직 안 본 것 (NEW). o.seen(이니셜): 봤다고 남기기
    let fresh = new Set();
    const has = l => !!(o.badges && (o.badges(key) || []).includes(l[2]));
    const state = (k, v) => { const l = lockOf(k, v); return !l || has(l) || L[k] === v ? 1 : 0; };   // 못 딴 건 아예 안 보여요
    const isNew = (k, v) => { const l = lockOf(k, v); return !!l && fresh.has(l[2]); }, tag = (k, v) => isNew(k, v) ? '<em>NEW</em>' : '';
    const partNew = x => x[1] === 'sp' ? EXTRA.some(e => e[2].some((n, i) => isNew(e[0], i))) : !!(x[2] && x[4].some((n, i) => isNew(x[2], i))) || (x[1] === 'top' && PAL.some((n, i) => isNew('top', i)));
    function meet() { fresh = new Set(o.fresh ? o.fresh(key) : []); if (fresh.size) { const i = PARTS.findIndex(partNew); if (i >= 0) part = i; if (o.seen) o.seen(key); } }
    // ---------- 자전거 상점 ----------
    const BS = window.DaeseBikes, bk = k => o.bikes ? o.bikes.of(k) : { own: [], use: '', got: 0, left: 0, ready: false }, N = n => Math.floor(n).toLocaleString('ko-KR');
    const kindOf = id => { const k = BS.get(id); return k.x ? 'x' : k.carbon ? 'c' : 'a'; }, ride = k => BS && BS.get(bk(k).use, PAL[L.bik][1], L), isBike = () => PARTS[part][1] === 'bike', DROP = '<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M6 0C6 0 0 7 0 10.5A5.5 5.5 0 0 0 6 16A5.5 5.5 0 0 0 12 10.5C12 7 6 0 6 0Z" fill="currentColor"/></svg>';
    const stars = k => `<dl>${BS.STAT.map((t, i) => `<dt>${t}</dt><dd aria-label="별 ${k.stars[i]}개">${'★'.repeat(k.stars[i])}<s>${'★'.repeat(5 - k.stars[i])}</s></dd>`).join('')}</dl>`;
    const word = (k, b) => b.use === k.id ? '타는 중' : !k.id || b.own.includes(k.id) ? '내 자전거' : DROP + N(k.price);
    function shop() {
      if (!BS) return '<p>자전거를 받지 못했어요. 인터넷을 확인하고 다시 열어 주세요</p>';
      const b = bk(key), L1 = BS.LIST.filter(k => !k.x && k.carbon === (kind === 'c')).sort((x, y) => b.own.includes(y.id) - b.own.includes(x.id) || x.price - y.price), list = kind === 'a' ? [BS.get('', PAL[L.bik][1])].concat(L1) : L1;
      return `${b.ready ? `<p class="rdD">${DROP}<b>${N(b.left)}</b> 땀방울</p>` : ''}<p>${b.ready ? '페달을 오래 돌릴수록 모여요. 1분에 10개쯤이에요.' : '땀방울 상점은 곧 열려요. 지금은 구경만 할 수 있어요.'}</p><div class="rdT rdAC"><button type="button" data-kind="a" class="${kind === 'a' ? 'on' : ''}">알루미늄</button><button type="button" data-kind="c" class="${kind === 'c' ? 'on' : ''}">카본</button>${BS.has(BS.AUR) ? `<button type="button" data-kind="x" class="${kind === 'x' ? 'on' : ''}">오로라</button>` : ''}</div>${kind === 'x' ? aurora(b) : `<div class="rdG">${list.map(k => `<button type="button" data-b="${k.id}" class="${see === k.id ? 'on' : ''}" aria-pressed="${see === k.id}"><canvas width="300" height="176" aria-hidden="true"></canvas><b>${esc(k.brand)}</b><span>${esc(k.model)}</span>${stars(k)}<em class="${b.use === k.id ? 'now' : ''}">${word(k, b)}</em></button>`).join('')}</div>`}<p>무게 별이 많으면 ${BS.ZONE[0]}. 단단함은 ${BS.ZONE[1]}. 안정감은 ${BS.ZONE[2]}. 별 하나 차이는 아주 작아요. 단단함과 안정감은 게임에서 정한 점수예요.</p>`;
    }
    /** 오로라: 별과 빛 색 막대 둘 */
    function aurora(b) {
      const k = BS.get(BS.AUR, null, L), own = b.own.includes(k.id), bar = (c, n) => `<label>${n}<input type="range" min="0" max="${BS.HUES}" step="1" value="${L[c]}" data-g="${c}" aria-label="${n}"></label>`;
      return `<div class="rdX">${bar('gf', '프레임 빛 색')}${bar('gw', '바퀴 빛 색')}<div class="rdX1">${stars(k)}<em class="${b.use === k.id ? 'now' : ''}">${word(k, b)}</em></div><p>${own ? '막대를 밀면 빛 색이 바뀌어요.' : '색은 사기 전에도 바꿔 볼 수 있어요.'} 어떤 색을 골라도 밝게 빛나요.</p></div>`;
    }
    /** 고른 자전거 이름과 단추 (미리보기 위에) */
    function desk() {
      const d = q('.rdK'); d.hidden = !(isBike() && BS); if (d.hidden) { d.innerHTML = ''; return; }
      const b = bk(key), k = BS.get(see, PAL[L.bik][1]), own = !k.id || b.own.includes(k.id), lack = k.price - b.left;
      d.innerHTML = `<p><b>${esc(k.brand)}${k.x ? '' : ' ' + esc(k.model)}</b><span>${k.x ? esc(k.model) : k.carbon ? '카본' : '알루미늄'}${k.g ? `, 프레임 ${N(k.g)} g` : ''}</span></p><button type="button" data-a="${own ? 'ride' : 'buy'}"${b.use === k.id || (!own && (lack > 0 || !b.ready)) ? ' disabled' : ''}>${b.use === k.id ? '타는 중' : own ? '이 자전거 타기' : !b.ready ? '곧 열려요' : lack > 0 ? `${DROP}${N(lack)} 더 모으면 돼요` : `${DROP}${N(k.price)} 내고 사기`}</button>`;
    }
    function buy(id) {
      const k = BS.get(id, null, L), b = bk(key), who1 = key;
      lock(host, { key, has: true, free: !o.bikes.pin, head: `${k.brand} ${k.model}`, say: `땀방울 ${N(k.price)}개를 내고 사요.<br>사고 나면 ${N(b.left - k.price)}개가 남아요.<br>산 자전거는 되돌릴 수 없어요.`, go: '사기', pic: g2 => { if (k.x) { g2.fillStyle = 'rgb(22,24,44)'; g2.fillRect(0, 0, 600, 300); } BS.fit(g2, k, 16, 12, 568, 276); },
        check: (pin, first) => o.bikes.buy(who1, id, pin, first), ok: () => { if (done) return; paint(); if (o.changed) o.changed(); } });
    }
    const at = (k, v) => `data-c="${k}" data-v="${v}" class="${L[k] === v ? 'on' : ''}" aria-pressed="${L[k] === v}"`;
    const sw = (k, h) => `<h3>${h}</h3><div class="rdS">${PAL.map((p, i) => !state(k, i) ? '' : `<button type="button" ${at(k, i)} aria-label="${p[0]}" title="${p[0]}" style="background:${i > 15 ? `linear-gradient(135deg,${rgb(mixC(p[1], WHITE, .65))},${rgb(p[1])} 45%,${rgb(mixC(p[1], BLACK, .35))})` : rgb(p[1])}">${tag(k, i)}</button>`).join('')}</div>`;
    const nm = (k, h, N) => `<h3>${h}</h3><div class="rdN">${N.map((n, i) => !state(k, i) ? '' : `<button type="button" ${at(k, i)}>${n}${tag(k, i)}</button>`).join('')}</div>`;
    const anyX = () => EXTRA.some(x => x[2].some((n, i) => i && state(x[0], i)));
    function paint() {
      const p = PARTS[part];
      who.innerHTML = o.keys.map(k => `<button type="button" data-k="${esc(k)}" class="${k === key ? 'on' : ''}">${esc(k)}</button>`).join('');
      cc.innerHTML = `<div class="rdT">${PARTS.map((x, i) => x[1] === 'sp' && !anyX() ? '' : `<button type="button" data-p="${i}" class="${i === part ? 'on' : ''}">${x[0]}${partNew(x) ? '<em></em>' : ''}</button>`).join('')}</div>`
        + (p[1] === 'bike' ? shop() : p[1] === 'sp' ? EXTRA.map(x => nm(x[0], x[1], x[2])).join('') : sw(p[1], p[0] + ' 색')
        + (p[2] ? nm(p[2], '무늬', p[4]) + (L[p[2]] || p[2] === 'hp' ? sw(p[3], p[5]) : '') : p[3] ? sw(p[3], p[5]) : ''));
      q('[data-a="undo"]').disabled = !undo.length; desk();
      if (BS) cc.querySelectorAll('.rdG canvas').forEach(c => { const g2 = c.getContext('2d'); if (g2) BS.fit(g2, BS.get(c.parentNode.dataset.b, PAL[L.bik][1]), 6, 4, 288, 168, true); });

    }
    function put(n, back) { if (!back) { undo.push(L); if (undo.length > 30) undo.shift(); } L = n; o.set(key, pack(L)); paint(); }
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.k) { if (o.may && !o.may(d.k)) { close(); o.ask(d.k); return; } key = d.k; if (PARTS[part][1] === 'sp') part = 0; if (o.pick) o.pick(key); L = Object.assign({}, o.look(key)); undo = []; see = bk(key).use; meet(); const x = who.scrollLeft; paint(); who.scrollLeft = x; }
      else if (d.p) { part = +d.p; see = bk(key).use; if (isBike() && BS) kind = kindOf(see); cc.scrollTop = 0; paint(); }
      else if (d.kind) { if (d.kind === 'x') see = BS.AUR; else if (kind === 'x') see = kindOf(bk(key).use) === d.kind ? bk(key).use : d.kind === 'a' ? '' : BS.LIST.find(k => k.carbon && !k.x).id; kind = d.kind; paint(); }
      else if (d.b != null) { see = d.b; const y = cc.scrollTop; paint(); cc.scrollTop = y; }
      else if (d.a === 'ride') { o.bikes && o.bikes.ride(key, see); const y = cc.scrollTop; paint(); cc.scrollTop = y; if (o.changed) o.changed(); }
      else if (d.a === 'buy') buy(see);
      else if (d.c) {
        const v = +d.v, n = { [d.c]: v }; if (L[d.c] === v) return;
        if (d.c === 'top') { if (L.sl === L.top) n.sl = v; if (L.pc === L.top && L.pan !== v) n.pc = v; }   // 소매와 바지 줄이 옷과 같은 색이었으면 같이 바뀌어요
        const N = Object.assign({}, L, n);
        for (const [a, p, b] of [['top', 'tp', 'tc'], ['sl', 'slp', 'slc'], ['pan', 'pp', 'pc'], ['hel', 'hp', 'hc']]) if (N[p] && N[a] === N[b] && (a in n || p in n)) N[b] = L[a] !== N[a] ? L[a] : lum(PAL[N[a]][1]) > .47 ? 10 : 3;   // 무늬가 바탕과 같은 색이 되면 안 보여서, 무늬 색을 바꿔 줘요
        put(N);
      }
      else if (d.a === 'undo') { if (undo.length) put(undo.pop(), true); }
      else if (d.a === 'rnd') put(random(L, (k, v) => state(k, v) > 0));
      else if (d.a === 'ok') close();
    };
    // 빛 색 막대: 미는 동안은 그림만 바꾸고, 손을 떼면 남겨요
    let from = null;
    el.addEventListener('input', e => { const c = e.target.dataset && e.target.dataset.g; if (!c) return; if (!from) from = L; L = Object.assign({}, L, { [c]: +e.target.value }); });
    el.addEventListener('change', e => { const c = e.target.dataset && e.target.dataset.g; if (!c || !from) return; const n = L; L = from; from = null; const y = cc.scrollTop; put(n); cc.scrollTop = y; const i = cc.querySelector(`[data-g="${c}"]`); if (i) i.focus({ preventScroll: true }); });
    const esK = e => { if (e.key === 'Escape') { e.stopPropagation(); const b = host.querySelector('.rdB'); if (b) b.querySelector('[data-a="x"]').click(); else close(); } };
    document.addEventListener('keydown', esK, true);
    function close() { if (done) return; done = true; cancelAnimationFrame(raf); document.removeEventListener('keydown', esK, true); host.innerHTML = ''; o.close(); }
    function frame(ms) {
      if (done || !document.contains(el)) { done = true; document.removeEventListener('keydown', esK, true); return; }
      raf = requestAnimationFrame(frame); const dt = clamp((ms - last) / 1000, 0, .1); last = ms; ph = (ph + dt * 7) % 6.2832;
      const r = cv.parentNode.getBoundingClientRect(), dp = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * dp), h = Math.round(r.height * dp); if (!w || !h) return;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      if (isBike() && BS) {   // 자전거 탭에서는 옆에서 본 자전거를 크게. 이름과 단추 자리는 비워 둬요
        const nt = see === BS.AUR, top = 8 * dp, bot = (q('.rdK').offsetHeight + 6) * dp, sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, nt ? 'rgb(18,20,40)' : 'rgb(104,112,136)'); sky.addColorStop(1, nt ? 'rgb(34,36,58)' : 'rgb(62,68,86)'); g.fillStyle = sky; g.fillRect(0, 0, w, h); ofs += dt * 2.2;
        BS.fit(g, BS.get(see, PAL[L.bik][1], L), 10 * dp, top, w - 20 * dp, Math.max(20, h - top - bot), false, ofs); return;
      }
      const H = h * .62, sz = mix(1.08, clamp(o.size ? o.size(key) : 1, .74, 1.3), .4), foot = h - 14 * dp, sc = Math.min((foot - 10 * dp) / (L.hat ? 2.25 : 2.05), w / 1.15), sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, 'rgb(20,22,52)'); sky.addColorStop(1, 'rgb(70,62,128)'); g.fillStyle = sky; g.fillRect(0, 0, w, H); g.fillStyle = 'rgb(150,112,78)'; g.fillRect(0, H, w, h - H);
      g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(w / 2, foot, sc * .4, sc * .08, 0, 0, 7); g.fill();
      if (L.fx) trail(g, { fx: L.fx, t: ms / 1000, x: w / 2, y: foot, sc: sc * sz, k: 1 });
      const rb = ride(key); if (rb && rb.gb) streak(g, { x: w / 2, y: foot, sc: sc * sz, k: .5, c: rb.gb });
      g.save(); g.translate(w / 2, foot); g.scale(sc * sz, sc * sz); draw(g, { look: L, bike: rb, ph, cad: 95, roll: ph, air: false }); g.restore();
    }
    if (o.part === 'bike') part = PARTS.findIndex(x => x[1] === 'bike'); see = bk(key).use; meet(); paint(); raf = requestAnimationFrame(frame);
    const onB = () => { if (!document.contains(el)) { window.removeEventListener('daese-bikes', onB); return; } if (isBike()) paint(); }; window.addEventListener('daese-bikes', onB);   // 기록장에서 땀방울이 새로 왔어요
    const on = who.querySelector('.on'); if (on && on.scrollIntoView) who.scrollLeft = Math.max(0, on.offsetLeft - who.clientWidth / 2);
    return { close };
  }
  /**
   * 꾸미기 비밀번호 4자리. 처음이면(o.has 거짓) 정하고, 이미 있으면 맞혀요. 맞고 틀린 건 기록장이 가려요.
   * o: { key, has, check(번호, 새로 정하기) → Promise (틀리면 { kind, left, min }로 거절), ok(), close() }
   */
  const PIN_MSG = { sweat: e => `땀방울이 ${(e.need || 0).toLocaleString('ko-KR')}개 모자라요`, action: () => '땀방울 상점은 아직 안 열렸어요. 관리자에게 말해요', pinBad: e => `번호가 달라요. ${e.left}번 더 해 볼 수 있어요`, pinWait: e => `여러 번 틀렸어요. ${e.min}분 뒤에 다시 해요`, pinDay: () => '오늘은 너무 많이 틀렸어요. 내일 다시 해요', pinEasy: () => '너무 쉬운 번호예요. 다른 번호로 해요', net: () => '인터넷이 안 돼요. 잠시 뒤에 다시 해요' };
  function lock(host, o) {
    css(); let has = !!o.has, busy = false; const el = document.createElement('div'); el.className = 'rdB'; host.querySelectorAll('.rdB').forEach(x => x.remove());
    function paint(msg) {
      el.innerHTML = `<div role="dialog" aria-label="${o.head ? '자전거 사기' : '꾸미기 비밀번호'}">${o.pic ? '<canvas width="600" height="300" aria-hidden="true"></canvas>' : ''}<h2>${has && o.head ? esc(o.head) : `${esc(o.key)} ${has ? '비밀번호' : '비밀번호 정하기'}`}</h2><p>${has ? o.say ? o.say + (o.free ? '' : `<br>${esc(o.key)} 비밀번호를 넣어 주세요.`) : '내 캐릭터는 나만 꾸밀 수 있어요' : '숫자 4자리를 정하면 나만 꾸밀 수 있어요<br>다른 데서 쓰는 번호는 쓰지 마세요'}</p><input type="text" inputmode="numeric" autocomplete="off" maxlength="4" aria-label="숫자 4자리" class="${has ? 'hide' : ''}"${o.free ? ' hidden' : ''}><p class="bad" role="status">${msg || ''}</p><button type="button" class="go" data-a="ok"${o.free ? '' : ' disabled'}>${has ? o.go || '들어가기' : '이 번호로 정하기'}</button><button type="button" data-a="x">닫기</button>${has && !o.free ? '<p style="margin:12px 0 0;font-size:14px">비밀번호를 잊어버렸으면 관리자에게 말해요</p>' : ''}</div>`;
      const inp = el.querySelector('input'), go = el.querySelector('.go'), pic = el.querySelector('canvas'), g2 = pic && pic.getContext('2d'); if (g2) o.pic(g2);
      inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); go.disabled = busy || inp.value.length < 4; };
      inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') send(); else if (e.key === 'Escape') out(); };
      if (!o.free) inp.focus({ preventScroll: true });
    }
    function out() { el.remove(); if (o.close) o.close(); }
    function send() {
      const inp = el.querySelector('input'), go = el.querySelector('.go'), bad = el.querySelector('.bad'), pin = inp.value;
      if (busy || (pin.length < 4 && !o.free)) return; busy = true; go.disabled = inp.disabled = true; bad.textContent = '확인하는 중…';
      o.check(pin, !has).then(() => { el.remove(); o.ok(); }, e => {
        busy = false; if (!el.isConnected) return;
        if (e && e.kind === 'pinNew') { has = false; paint('비밀번호가 지워졌어요. 새로 정해요'); return; }
        if (e && e.kind === 'pinTaken') { has = true; paint('이미 정한 비밀번호가 있어요'); return; }
        paint((PIN_MSG[e && e.kind] || (() => (e && e.message) || '지금은 안 돼요. 잠시 뒤에 다시 해요'))(e));
      });
    }
    el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'ok') send(); else out(); };
    host.appendChild(el); paint(); return { close: out };
  }
  /** 배지를 받았을 때: 무슨 배지인지 알려 주고, 새 꾸미기가 열렸으면 아래 단추로 꾸미기 창에 바로 가요. o: { key, e 그림, badge 이름, open() } */
  function gift(host, o) {
    css(); const l = LOCKS.find(x => x[2] === o.badge), el = document.createElement('div'); el.className = 'rdB'; host.querySelectorAll('.rdB').forEach(x => x.remove());
    el.innerHTML = `<div role="dialog" aria-label="새 배지"><i>${esc(o.e || '🏅')}</i><h2>${esc(o.key)}, ${esc(o.badge)} 배지를 받았어요!</h2><p>${l ? '새 꾸미기도 하나 생겼어요' : '배지 화면에서 볼 수 있어요'}</p>${l ? '<button type="button" class="go" data-a="go">캐릭터 꾸미기</button>' : ''}<button type="button" data-a="x">닫기</button></div>`;
    el.onclick = e => { const b = e.target.closest('button'); if (!b && e.target !== el) return; el.remove(); if (b && b.dataset.a === 'go') o.open(); };
    host.appendChild(el); return !!l;
  }
  window.DaeseRider = { gift, lock, draw, trail, streak, LOCKS, lockOf, PAL, TOPS, HELS, KITS, KEYS, pack, parse, base, random, editor, rgb, mixC, lum, inkOn, rr, SKIN };
})();
