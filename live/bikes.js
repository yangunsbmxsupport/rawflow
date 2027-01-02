/* 경기 화면의 브랜드 자전거 목록과 옆모습 그림이에요 (live/rider.js와 같이 받아요).
   - 브랜드와 모델은 실제로 팔린 BMX 레이싱 프레임이에요. 무게는 회사나 판매점이 밝힌 프레임 무게(g), 안 밝힌 것은 0.
   - 별 세 개: 무게(첫 직선), 단단함(세게 밟는 직선), 안정감(코너·리듬·점프). 무게는 g으로, 나머지 둘은 재 놓은 자료가 없어서 게임 점수로 정했어요.
   - 로고나 회사 글씨체는 쓰지 않아요. 이름만 우리 글씨로 쓰고 색과 모양도 우리가 지어요.
   - 아이디 끝 숫자가 가격 등급이에요. 기록장(Code.gs의 BIKE_PRICE)도 이 숫자로 값을 정해요. 한 번 올린 아이디는 바꾸거나 지우지 말아요 (산 아이가 있어요). 새 자전거는 여기에 한 줄만 더하면 돼요.
   - 색은 모두 rgb 숫자로 적어요. */
(function () {
  'use strict';
  const PRICE = [0, 2500, 4500, 8500, 13000, 26000], STAT = ['무게', '단단함', '안정감'], ZONE = ['첫 직선에서 빨라요', '세게 밟는 직선에서 빨라요', '코너와 리듬에서 빨라요'];
  // 브랜드: [우리말, 프레임에 쓸 글씨, 바탕색, 둘째 색]
  const B = {
    gt: ['GT', 'GT', [28, 70, 190], [250, 214, 40]], meybo: ['메이보', 'MEYBO', [20, 150, 200], [246, 246, 246]], chase: ['체이스', 'CHASE', [30, 32, 38], [235, 60, 50]],
    supercross: ['슈퍼크로스', 'SUPERCROSS', [225, 226, 232], [30, 90, 220]], radio: ['라디오', 'RADIO', [60, 185, 165], [24, 26, 32]], haro: ['하로', 'HARO', [205, 30, 40], [246, 246, 246]],
    redline: ['레드라인', 'REDLINE', [246, 246, 246], [215, 25, 35]], speedco: ['스피드코', 'SPEEDCO', [250, 130, 20], [24, 24, 30]], inspyre: ['인스파이어', 'INSPYRE', [120, 60, 200], [235, 235, 245]],
    truth: ['트루스', 'TRUTH', [70, 76, 90], [120, 225, 255]], ice: ['아이스', 'ICE', [150, 220, 245], [20, 50, 110]], marshal: ['마샬', 'MARSHAL', [24, 60, 50], [240, 200, 70]],
    zeronine: ['제로나인', 'ZERONINE', [245, 205, 30], [30, 30, 36]], wiawis: ['위아위스', 'WIAWIS', [150, 20, 40], [246, 246, 246]], prophecy: ['프로페시', 'PROPHECY', [44, 40, 80], [190, 160, 255]],
    avent: ['아벤트', 'AVENT', [20, 60, 110], [90, 230, 190]], yess: ['예스', 'YESS', [90, 190, 60], [24, 28, 24]], dk: ['DK', 'DK', [230, 70, 30], [246, 246, 246]],
    ssquared: ['에스스퀘어드', 'SSQUARED', [40, 120, 170], [255, 190, 60]], pure: ['퓨어', 'PURE', [235, 238, 244], [200, 40, 120]], commencal: ['코멘샬', 'COMMENCAL', [214, 190, 150], [110, 40, 30]],
    staystrong: ['스테이스트롱', 'STAY STRONG', [34, 34, 40], [120, 230, 90]], mongoose: ['몽구스', 'MONGOOSE', [190, 194, 204], [220, 40, 40]], rift: ['리프트', 'RIFT', [0, 130, 140], [255, 225, 90]],
    staats: ['스타츠', 'STAATS', [180, 24, 30], [30, 30, 36]], daylight: ['데이라이트', 'DAYLIGHT', [255, 215, 110], [60, 80, 160]], crupi: ['크루피', 'CRUPI', [170, 176, 188], [20, 20, 26]],
    syndyt: ['신디트', 'SYNDYT', [110, 40, 140], [255, 170, 60]], freeagent: ['프리에이전트', 'FREE AGENT', [30, 110, 70], [246, 246, 246]], hyper: ['하이퍼', 'HYPER', [40, 90, 230], [200, 250, 70]], intense: ['인텐스', 'INTENSE', [225, 90, 20], [40, 40, 48]]
  };
  // 자전거: [아이디, 모델 이름, 무게 g, 별 무게·단단함·안정감]
  const L = [
    ['haro-a1', '블랙아웃', 1559, 322], ['redline-a1', '플라이트 R7', 1531, 313], ['truth-a1', '메인이벤트', 1503, 322], ['mongoose-a1', '타이틀 엘리트', 1488, 322], ['staats-a1', '블러드라인', 1619, 223],
    ['freeagent-a1', '팀 리모', 0, 223], ['hyper-a1', '미션 1', 1673, 232], ['intense-a1', '페놈', 1510, 331],
    ['meybo-a2', '홀샷', 1566, 332], ['chase-a2', 'RSP 5.0', 1680, 233], ['supercross-a2', '엔비 RS7', 1327, 422], ['radio-a2', '헬륨', 1820, 134], ['gt-a2', '스피드 시리즈 프로', 0, 332],
    ['speedco-a2', 'M2', 1701, 233], ['inspyre-a2', '콩코드 V3', 1475, 332], ['ice-a2', '엘리먼트', 1780, 143], ['marshal-a2', '콘도르', 0, 323], ['zeronine-a2', '웍스', 0, 233],
    ['yess-a2', '월드컵 엘리트', 1700, 242], ['dk-a2', '제니스 디스크', 1742, 224], ['ssquared-a2', 'CEO', 1678, 233], ['pure-a2', 'V7', 0, 134], ['commencal-a2', 'BMX V1', 1900, 125],
    ['staystrong-a2', '포라이프 V5', 1600, 323], ['rift-a2', 'ES20D', 1446, 332], ['daylight-a2', 'ARC C1', 1588, 314], ['crupi-a2', '레벨 2.0', 0, 341], ['syndyt-a2', 'SYB 210', 1800, 143],
    ['haro-c3', '시티즌 카본', 1225, 433], ['gt-c3', '스피드 시리즈 카본', 0, 433], ['redline-c3', '플라이트 카본', 1361, 442], ['truth-c3', '카본', 1077, 523], ['ice-c3', '랩터', 1380, 424], ['prophecy-c3', '스커드 에보3', 1380, 433],
    ['meybo-c4', 'HSX 카본', 1376, 452], ['chase-c4', 'ACT 1.2', 1340, 434], ['supercross-c4', '비전 F1', 1134, 533], ['radio-c4', '테라', 1090, 542], ['speedco-c4', '벨록스 에보', 1363, 443], ['inspyre-c4', '에라 CF', 1385, 434],
    ['marshal-c4', 'SR71 블랙버드', 1560, 353], ['zeronine-c4', 'DRK', 1134, 524], ['wiawis-c4', '아톰엑스', 1385, 443], ['avent-c4', '오르카', 0, 452]
  ];
  // 오로라: 회사 자전거가 아니라 우리가 지어낸 빛나는 자전거예요. 빛 색은 아이가 고르고 (꾸민 모습 줄에 남아요), 빠르기는 별 다섯이 아니라 real 만큼만 줘서 페달이 더 중요해요
  const AUR = { id: 'aurora-x5', brand: '오로라', model: '빛나는 자전거', text: 'AURORA', carbon: true, x: true, g: 0, stars: [5, 5, 5], real: 4.2, price: PRICE[5], a: [30, 32, 44], b: [44, 48, 64], top: 0, rear: 0, hue: [140, 140] };
  const KS = Object.keys(B), BY = {};
  const LIST = L.map(([id, model, g, st]) => {
    const b = id.split('-')[0], x = B[b], n = KS.indexOf(b), c = id.includes('-c'), q = String(st);
    return BY[id] = { id, brand: x[0], model, text: x[1], carbon: c, g, stars: [+q[0], +q[1], +q[2]], price: PRICE[+id.slice(-1)], a: c ? x[3] : x[2], b: c ? x[2] : x[3], top: n % 6, rear: n % 3 };   // 카본은 같은 브랜드 색을 뒤집어요
  });
  LIST.push(BY[AUR.id] = AUR);
  /** 빛 색 번호(0~400)를 형광색으로. 0~359는 무지개 색, 그 뒤로는 하양. 어두운 색(파랑·보라)은 하양을 섞어서 언제나 밝게 빛나요 */
  const HUES = 400;
  function neon(n) {
    const h = Math.min(359, n) / 60, f = x => { const q = (x + h) % 6; return 255 * Math.max(0, Math.min(1, Math.abs(q - 3) - 1)); }; let c = [f(0), f(4), f(2)];
    if (n > 359) c = mixC(c, [255, 255, 255], Math.min(1, (n - 359) / 26)); const l = lum(c); return l < .36 ? mixC(c, [255, 255, 255], (.36 - l) / (1 - l)) : c;
  }
  /** 누구나 처음부터 타는 기본 자전거. 색은 예전에 고른 자전거 색 그대로예요 */
  const START = { id: '', brand: 'GT', model: '마하 원 프로', text: 'GT', carbon: false, g: 0, stars: [2, 2, 2], price: 0, a: [150, 156, 168], b: [30, 32, 40], top: 0, rear: 0 };
  /** L: 꾸민 모습 (오로라의 빛 색) */
  const get = (id, col, L) => id === AUR.id ? Object.assign({}, AUR, { ga: neon(L && L.gf != null ? L.gf : AUR.hue[0]), gb: neon(L && L.gw != null ? L.gw : AUR.hue[1]) }) : id && BY[id] || (col ? Object.assign({}, START, { a: col, b: dark(col) ? [235, 235, 240] : [30, 32, 40] }) : START);

  // ---------- 그림 ----------
  const rgb = (c, a) => a == null ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  function lum(c) { return (c[0] * .299 + c[1] * .587 + c[2] * .114) / 255; }
  function dark(c) { return lum(c) < .5; }
  function mixC(a, b, t) { return a.map((v, i) => v + (b[i] - v) * t); }
  const OUT = 'rgb(8,8,14)', FONT = '"Barlow Condensed","Noto Sans KR",sans-serif';
  const inkOn = c => dark(c) ? 'rgb(255,255,255)' : 'rgb(0,0,0)';
  function line(g, p, w, col) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]); else for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }
  /** 칸에 꼭 맞는 브랜드 글씨. 가운데가 (0,0)이에요. 너무 작은 글자 크기는 브라우저마다 달라서 100으로 재고 줄여요 */
  function word(g, tx, w, h, col) {
    g.save(); g.font = `800 100px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = Math.max(1, g.measureText(tx).width), k = Math.min(w / m, h / 70); g.scale(k, k); g.fillStyle = col; g.fillText(tx, 0, 35); g.restore();
  }
  /** 지금 그려 둔 길을 빛나는 줄로. 번지는 빛은 넓고 옅은 줄을 겹쳐서 내요 (shadowBlur는 아이폰에서 느려요) */
  function glow(g, c, w, far) {
    for (const [m, a] of far ? [[6, .1], [3, .22]] : [[10, .035], [8.6, .04], [7.3, .05], [6.1, .06], [5, .08], [4, .1], [3.1, .14], [2.3, .22], [1.7, .4]]) { g.lineWidth = w * m; g.strokeStyle = rgb(c, a); g.stroke(); }
    g.lineWidth = w; g.strokeStyle = rgb(mixC(c, [255, 255, 255], .5)); g.stroke();
  }
  // 옆모습 자리 (cm, 뒷바퀴 축이 x 0, 바닥이 y 0)
  const AX = [0, -25], BB = [37, -29], ST = [27, -55], HT = [73, -67], HB = [77, -54], FX = [95, -25];
  /** 오로라 옆모습: 물결 하나로 이어진 검은 몸에 빛줄기가 흘러요 */
  function wave(g, k, roll) {
    g.lineCap = 'round'; g.lineJoin = 'round'; const tube = (p, w, col) => { line(g, p, w + 1.8, OUT); line(g, p, w, col); }, M = 'rgb(58,62,78)';
    for (const x of [AX[0], FX[0]]) {   // 바퀴: 빛나는 테와 물결 날개 셋
      g.save(); g.translate(x, -25); g.fillStyle = 'rgba(14,15,22,.72)'; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.fill(); g.lineWidth = 4.6; g.strokeStyle = 'rgb(46,49,62)'; g.beginPath(); g.arc(0, 0, 22.7, 0, 7); g.stroke();
      g.save(); g.rotate(roll || 0); for (let i = 0; i < 3; i++) { g.rotate(Math.PI * 2 / 3); g.beginPath(); g.moveTo(1, -2); g.bezierCurveTo(7, -9, 13, -2, 18.6, -7); g.lineTo(18.9, 2); g.bezierCurveTo(13, 5, 8, -2, 1, 3); g.closePath(); g.fillStyle = 'rgb(42,45,60)'; g.fill(); g.beginPath(); g.moveTo(2, 0); g.bezierCurveTo(8, -6, 12, 2, 18, -3); glow(g, k.gb, .7, true); } g.restore();
      g.beginPath(); g.arc(0, 0, 19.4, 0, 7); glow(g, k.gb, 1.9); g.fillStyle = OUT; g.beginPath(); g.arc(0, 0, 3.6, 0, 7); g.fill(); g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fillStyle = rgb(k.gb); g.fill(); g.restore();
    }
    tube([HB[0], HB[1], HB[0] + 7, HB[1] + 8, FX[0], FX[1]], 4.4, rgb(k.b)); tube([HT[0] + 2, HT[1] - 4, HT[0] + 2, HT[1] - 20], 2.4, 'rgb(150,154,168)'); tube([HT[0] + 2, HT[1] - 20, HT[0] - 8, HT[1] - 22], 3, 'rgb(40,40,48)');
    // 몸: 머리에서 뒷바퀴 축까지 물결 한 장, 가운데는 뚫려 있어요
    g.beginPath(); g.moveTo(69, -72); g.bezierCurveTo(56, -60, 42, -56, 25, -60); g.bezierCurveTo(21, -60, 21, -56, 23, -53); g.bezierCurveTo(20, -41, 10, -35, -3, -28); g.lineTo(-3, -22); g.bezierCurveTo(12, -23, 24, -22, 37, -22); g.bezierCurveTo(50, -24, 62, -42, 80, -51); g.lineTo(76, -72); g.closePath();
    g.moveTo(31, -52); g.bezierCurveTo(44, -51, 55, -53, 64, -58); g.bezierCurveTo(56, -50, 48, -40, 40, -36); g.bezierCurveTo(33, -38, 30, -45, 31, -52); g.closePath();
    g.moveTo(24, -43); g.bezierCurveTo(25, -38, 27, -34, 30, -30); g.bezierCurveTo(22, -28, 14, -28, 8, -28); g.bezierCurveTo(15, -32, 21, -37, 24, -43); g.closePath();
    g.lineWidth = 1.8; g.strokeStyle = OUT; g.stroke(); const gr = g.createLinearGradient(0, -72, 0, -22); gr.addColorStop(0, rgb(mixC(k.a, k.ga, .22))); gr.addColorStop(.55, rgb(k.a)); gr.addColorStop(1, rgb(mixC(k.a, k.ga, .12))); g.fillStyle = gr; g.fill('evenodd');
    g.beginPath(); g.moveTo(73, -69); g.bezierCurveTo(58, -57, 42, -53, 26, -57); g.bezierCurveTo(25, -42, 12, -32, 0, -25); glow(g, k.ga, 1.5);
    g.beginPath(); g.moveTo(77, -54); g.bezierCurveTo(60, -45, 50, -27, 37, -25.5); g.bezierCurveTo(24, -25, 12, -25.6, 0, -25); glow(g, k.ga, 1.5);
    g.beginPath(); g.moveTo(HB[0] + 1, HB[1] + 3); g.quadraticCurveTo(HB[0] + 8, HB[1] + 10, FX[0] - 1, FX[1] - 3); glow(g, k.ga, 1.1);
    tube([ST[0], ST[1] - 4, ST[0] - 1, ST[1] - 7], 2.2, M); tube([ST[0] - 11, ST[1] - 9.5, ST[0] + 9, ST[1] - 8], 3, 'rgb(34,34,40)');
    g.beginPath(); g.arc(BB[0], BB[1], 8.2, 0, 7); g.lineWidth = 2; g.strokeStyle = 'rgb(190,194,204)'; g.stroke(); g.lineWidth = .9; g.strokeStyle = 'rgb(90,94,104)'; g.beginPath(); g.moveTo(BB[0], BB[1] - 8.2); g.lineTo(0, -28); g.moveTo(BB[0], BB[1] + 8.2); g.lineTo(0, -22); g.stroke();
    tube([BB[0], BB[1], BB[0] + 15, BB[1] + 5], 2.6, M); tube([BB[0] + 11, BB[1] + 5, BB[0] + 20, BB[1] + 5], 2.4, 'rgb(40,40,48)'); g.beginPath(); g.arc(BB[0], BB[1], 2.4, 0, 7); g.fillStyle = rgb(k.ga); g.fill();
  }
  /** 옆에서 본 자전거. frame: 프레임만 (상점 카드). 부르는 쪽에서 cm 크기로 맞춰 놓아요 */
  function side(g, k, frame, roll) {
    if (k.ga) { wave(g, k, roll); return; }
    const A = rgb(k.a), BC = rgb(k.b), D = rgb(mixC(k.a, [0, 0, 0], .28)), f = k.carbon ? 1.18 : 1; g.lineCap = 'round'; g.lineJoin = 'round';
    const tube = (p, w, col) => { line(g, p, w + 1.8, OUT); line(g, p, w, col); };
    if (!frame) for (const x of [AX[0], FX[0]]) {   // 바퀴
      g.save(); g.translate(x, -25); g.lineWidth = 4.6; g.strokeStyle = 'rgb(20,20,24)'; g.beginPath(); g.arc(0, 0, 22.7, 0, 7); g.stroke(); g.lineWidth = 2.2; g.strokeStyle = 'rgb(112,116,128)'; g.beginPath(); g.arc(0, 0, 19.4, 0, 7); g.stroke();
      g.rotate(roll || 0); g.lineWidth = .45; g.strokeStyle = 'rgba(210,214,224,.6)'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.moveTo(0, 0); g.lineTo(Math.cos(a) * 18.6, Math.sin(a) * 18.6); } g.stroke(); g.fillStyle = 'rgb(150,154,166)'; g.beginPath(); g.arc(0, 0, 2.8, 0, 7); g.fill(); g.restore();
    }
    // 뒤쪽 삼각형
    tube([AX[0], AX[1], BB[0], BB[1]], 3.2 * f, D);
    if (k.rear === 0) tube([AX[0], AX[1], ST[0] + 1, ST[1] + 5], 2.5 * f, D); else if (k.rear === 1) tube([AX[0], AX[1], 12, -45, ST[0] + 2, ST[1] + 9], 3 * f, D); else tube([AX[0], AX[1], 9, -32, 30, -41], 3 * f, D);
    // 앞쪽: 포크와 핸들
    if (!frame) { tube([HB[0], HB[1], HB[0] + 5, HB[1] + 9, FX[0], FX[1]], 3.6, BC); tube([HT[0] - 1, HT[1] - 3, HT[0] + 3, HT[1] - 6], 3.4, 'rgb(60,62,72)'); tube([HT[0] + 3, HT[1] - 6, HT[0] + 2, HT[1] - 20], 2.2, 'rgb(196,200,210)'); tube([HT[0] + 2, HT[1] - 20, HT[0] - 8, HT[1] - 22], 3, 'rgb(40,40,48)'); }
    // 윗 튜브: 브랜드마다 모양이 달라요
    const w = 4.2 * f, a = [ST[0] + 1, ST[1] + 3], b = [HT[0] + 1, HT[1] + 3];
    tube([BB[0], BB[1], ST[0], ST[1]], 4 * f, A);
    if (k.top === 0) tube([a[0], a[1], b[0], b[1]], w, A);
    else if (k.top === 1) tube([a[0], a[1], 50, -53, b[0], b[1]], w, A);
    else if (k.top === 2) tube([a[0], a[1] + 1, 45, -51.5, 47, -52, b[0], b[1]], w, A);
    else if (k.top === 3) { tube([a[0], a[1], b[0], b[1]], w * 1.45, A); }
    else if (k.top === 4) { tube([a[0], a[1] + 4, b[0], b[1] + 4], w * .5, A); tube([a[0], a[1] - .6, b[0], b[1]], w * .5, A); }
    else tube([a[0], a[1], 49, -67, b[0], b[1]], w, A);
    // 아래 튜브: 가장 굵어서 브랜드 이름을 여기에 크게 써요
    const dx = HB[0] - BB[0], dy = HB[1] + 1 - BB[1], len = Math.hypot(dx, dy), H = k.carbon ? 12.5 : 11;
    g.save(); g.translate(BB[0], BB[1]); g.rotate(Math.atan2(dy, dx));
    g.beginPath(); g.moveTo(-3, -H * .42); g.lineTo(len * .3, -H / 2); g.lineTo(len + 1, -H * .42); g.lineTo(len + 1, H * .36); g.lineTo(len * .3, H / 2); g.lineTo(-3, H * .42); g.closePath(); g.lineWidth = 1.8; g.strokeStyle = OUT; g.stroke(); g.fillStyle = A; g.fill();
    g.fillStyle = BC; g.beginPath(); g.moveTo(-3, H * .42); g.lineTo(len * .3, H / 2); g.lineTo(len + 1, H * .36); g.lineTo(len + 1, H * .22); g.lineTo(len * .3, H * .36); g.lineTo(-3, H * .28); g.closePath(); g.fill();
    g.translate(len * (frame ? .505 : .54), -H * .07); word(g, k.text, len * (frame ? .69 : .63), H * .66, inkOn(k.a)); g.restore();
    tube([HT[0], HT[1], HB[0], HB[1]], 5 * f, BC);
    g.fillStyle = OUT; g.beginPath(); g.arc(BB[0], BB[1], 4.6, 0, 7); g.fill(); g.fillStyle = 'rgb(150,154,166)'; g.beginPath(); g.arc(BB[0], BB[1], 2.6, 0, 7); g.fill();
    tube([AX[0] - 1.5, AX[1], AX[0] + 2, AX[1]], 3, D);
    if (frame) return;
    tube([ST[0], ST[1], ST[0] - 1, ST[1] - 5], 2.2, 'rgb(60,62,72)'); tube([ST[0] - 11, ST[1] - 7.5, ST[0] + 9, ST[1] - 6], 3, 'rgb(34,34,40)');
    g.lineWidth = 2; g.strokeStyle = 'rgb(190,194,204)'; g.beginPath(); g.arc(BB[0], BB[1], 8.5, 0, 7); g.stroke(); g.lineWidth = .9; g.strokeStyle = 'rgb(90,94,104)'; g.beginPath(); g.moveTo(BB[0], BB[1] - 8.5); g.lineTo(0, -28); g.moveTo(BB[0], BB[1] + 8.5); g.lineTo(0, -22); g.stroke();
    tube([BB[0], BB[1], BB[0] + 15, BB[1] + 5], 2.6, 'rgb(60,62,72)'); tube([BB[0] + 11, BB[1] + 5, BB[0] + 20, BB[1] + 5], 2.4, 'rgb(40,40,48)');
  }
  /** 캔버스 칸 (x, y, w, h) 안에 꼭 맞게 */
  function fit(g, k, x, y, w, h, frame, roll) {
    const b = frame ? [-6, -74, 92, 54] : [-26, -91, 147, 92], s = Math.min(w / b[2], h / b[3]); g.save(); g.translate(x + (w - b[2] * s) / 2 - b[0] * s, y + (h - b[3] * s) / 2 - b[1] * s); g.scale(s, s); side(g, k, frame, roll); g.restore();
  }
  /** 구간별로 아주 조금 달라지는 빠르기. 별 하나에 0.2%라서 한 경기에 길어야 0.3초쯤이에요. 케이던스·파워·속도·거리 기록은 그대로예요 */
  const EDGE = .002, edge = (k, zone) => 1 + (((k || START).real || (k || START).stars[zone]) - 2) * EDGE;
  window.DaeseBikes = { LIST, START, STAT, ZONE, PRICE, get, side, fit, edge, has: id => !!BY[id], rgb, glow, neon, HUES, AUR: AUR.id };
})();
