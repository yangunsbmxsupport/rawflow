/* 크리스마스 눈싸움 — 12월 25일(한국 날짜) 첫 화면에서만 불러와요. 다른 날은 이 파일을 아예 안 받아요.
 * 누른 자리로 아래 대포가 눈을 쏴요. 박을 눌러 50번 맞히면 박이 터지면서 'MERRY CHRISTMAS!' 가 펼쳐져요.
 * 색을 hsl()로만 적은 까닭: 흰 바탕 팀 사이트를 만들 때(tools/make-team-site.js) #색·rgb색은 밝기를 뒤집는데, 이 밤 풍경은 그대로여야 해요.
 * DaeseXmas.open({ n: 시작 숫자, save(숫자, 터졌는지), close() })
 */
(function () {
  const NEED = 50, PI2 = Math.PI * 2, R = Math.random;
  const FONT = '"Black Han Sans","Noto Sans KR",sans-serif';
  const WORDS = ['MERRY', 'CHRISTMAS!'];
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const back = k => { k = clamp(k, 0, 1) - 1; return 1 + 2.2 * k * k * k + 1.2 * k * k; };   // 살짝 넘쳤다가 돌아오는 움직임
  const CONF = ['hsl(354,85%,58%)', 'hsl(140,55%,45%)', 'hsl(45,95%,60%)', 'hsl(0,0%,100%)', 'hsl(200,90%,68%)'];

  function open(opts) {
    opts = opts || {};
    if (document.getElementById('dsXmas')) return;
    let calm = false; try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    const box = document.createElement('div');
    box.id = 'dsXmas'; box.tabIndex = -1;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '크리스마스 눈싸움. 박을 눌러 눈을 맞춰요');
    box.innerHTML = `<style>
#dsXmas{position:fixed;inset:0;z-index:70;background:hsl(224,55%,12%);overflow:hidden;outline:none;touch-action:none;overscroll-behavior:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;animation:dsXin .35s ease-out}
#dsXmas canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;cursor:pointer}
#dsXmas .pad{position:absolute;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
#dsXmas button{font:700 17px "Noto Sans KR",sans-serif;touch-action:manipulation;cursor:pointer}
#dsXmas .x{position:absolute;top:calc(12px + env(safe-area-inset-top));right:calc(14px + env(safe-area-inset-right));width:44px;height:44px;padding:0;border-radius:50%;border:1px solid hsla(0,0%,100%,.35);background:hsla(224,50%,10%,.6);color:hsl(0,0%,100%);font-size:20px}
#dsXmas .end{position:absolute;left:0;right:0;bottom:calc(26px + env(safe-area-inset-bottom));display:flex;justify-content:center;gap:10px;animation:dsXin .3s ease-out}
#dsXmas .end[hidden]{display:none}
#dsXmas .end button{min-height:52px;padding:0 24px;border-radius:26px;border:0;background:hsl(0,0%,100%);color:hsl(224,55%,14%)}
#dsXmas .end .again{background:hsla(224,45%,16%,.85);color:hsl(0,0%,100%);box-shadow:inset 0 0 0 1px hsla(0,0%,100%,.5)}
#dsXmas button:focus-visible{outline:3px solid hsl(45,95%,60%);outline-offset:2px}
#dsXmas .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
body.ds-xm .ds-snow{display:none}
@keyframes dsXin{from{opacity:0}to{opacity:1}}
</style><canvas aria-hidden="true"></canvas><i class="pad"></i><p class="sr" role="status"></p>
<div class="end" hidden><button type="button" class="again">한 번 더</button><button type="button" class="bye">닫기</button></div>
<button type="button" class="x" aria-label="닫기">✕</button>`;
    document.body.appendChild(box); document.body.classList.add('ds-xm');
    const cv = box.querySelector('canvas'), g = cv.getContext('2d'), say = box.querySelector('.sr'), end = box.querySelector('.end');
    const was = document.activeElement;
    try { box.focus({ preventScroll: true }); } catch (e) {}
    try { document.fonts.load(`40px "Black Han Sans"`, WORDS.join('') + '크리스마스 눈싸움 박을 막 눌러요! 좋아요 절반 넘었어요 조금만 더 금이 가요 0123456789/').catch(() => {}); } catch (e) {}

    // ---------- 화면 크기와 미리 그려 두는 그림 (배경 한 장, 박 반쪽 두 장) ----------
    let W = 0, H = 0, D = 1, top = 0, bot = 0, u = 1, wide = false, B = 100, cy = 0, L = 0, bg = null, half = [], marks = [];
    const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * D)); c.height = Math.max(1, Math.ceil(h * D)); const q = c.getContext('2d'); q.scale(D, D); return [c, q]; };
    const dot = (q, x, y, r, c) => { q.fillStyle = c; q.beginPath(); q.arc(x, y, r, 0, PI2); q.fill(); };
    function star(q, x, y, r, c, rot) {
      q.fillStyle = c; q.beginPath();
      for (let i = 0; i < 10; i++) { const a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .45 : r; q.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
      q.closePath(); q.fill();
    }
    function flake(q, x, y, r, c) {
      q.strokeStyle = c; q.lineWidth = Math.max(1, r * .16); q.lineCap = 'round'; q.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + Math.PI / 6, X = Math.cos(a), Y = Math.sin(a);
        q.moveTo(x, y); q.lineTo(x + X * r, y + Y * r);
        for (const s of [-.6, .6]) { q.moveTo(x + X * r * .55, y + Y * r * .55); q.lineTo(x + X * r * .55 + Math.cos(a + s) * r * .35, y + Y * r * .55 + Math.sin(a + s) * r * .35); }
      }
      q.stroke();
    }
    function pine(q, x, y, s) {
      q.fillStyle = 'hsl(24,40%,22%)'; q.fillRect(x - s * .06, y - s * .14, s * .12, s * .16);
      for (let i = 0; i < 3; i++) {
        const b = y - s * (.12 + i * .26), w = s * (.36 - i * .08), t = b - s * .42;
        q.fillStyle = `hsl(158,42%,${17 + i * 4}%)`; q.beginPath(); q.moveTo(x, t); q.lineTo(x + w, b); q.quadraticCurveTo(x, b + s * .06, x - w, b); q.closePath(); q.fill();
        q.fillStyle = 'hsl(210,60%,94%)'; q.beginPath(); q.moveTo(x, t); q.lineTo(x + w * .36, t + s * .15); q.quadraticCurveTo(x + w * .12, t + s * .1, x, t + s * .17); q.quadraticCurveTo(x - w * .16, t + s * .1, x - w * .36, t + s * .15); q.closePath(); q.fill();
        for (let k = -1; k <= 1; k++) dot(q, x + k * w * .52, b - s * .035 - (k ? 0 : s * .03), s * .02, CONF[(i + k + 5) % 5]);
      }
      star(q, x, y - s * 1.07, s * .08, 'hsl(45,95%,60%)');
    }
    function snowman(q, x, y, s) {
      const w = 'hsl(210,55%,97%)', d = 'hsl(222,40%,20%)';
      dot(q, x, y - s * .3, s * .32, w); dot(q, x, y - s * .74, s * .22, w);
      q.fillStyle = 'hsl(354,75%,48%)'; q.fillRect(x - s * .2, y - s * .59, s * .4, s * .075); q.fillRect(x + s * .06, y - s * .57, s * .085, s * .22);
      dot(q, x - s * .075, y - s * .78, s * .024, d); dot(q, x + s * .075, y - s * .78, s * .024, d);
      q.fillStyle = 'hsl(28,95%,56%)'; q.beginPath(); q.moveTo(x, y - s * .74); q.lineTo(x + s * .17, y - s * .7); q.lineTo(x, y - s * .68); q.fill();
      for (const k of [.24, .36]) dot(q, x, y - s * k, s * .024, d);
      // 자전거 타는 눈사람이라 헬멧을 썼어요
      q.fillStyle = 'hsl(204,80%,46%)'; q.beginPath(); q.arc(x, y - s * .82, s * .215, Math.PI, 0); q.closePath(); q.fill();
      q.fillRect(x - s * .29, y - s * .85, s * .58, s * .045);
      q.fillStyle = 'hsl(0,0%,100%)'; q.fillRect(x - s * .03, y - s * 1.03, s * .06, s * .17);
    }
    function paintBg() {
      const [c, q] = sheet(W, H); bg = c;
      const s = q.createLinearGradient(0, 0, 0, H);
      s.addColorStop(0, 'hsl(228,60%,9%)'); s.addColorStop(.6, 'hsl(218,55%,22%)'); s.addColorStop(1, 'hsl(208,50%,38%)');
      q.fillStyle = s; q.fillRect(0, 0, W, H);
      let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;   // 화면을 돌려도 별자리가 같게
      for (let i = 0; i < Math.min(130, W * H / 4200); i++) dot(q, rnd() * W, rnd() * H * .62, .5 + rnd() * 1.1, `hsla(210,80%,92%,${.25 + rnd() * .6})`);
      const mx = wide ? W * .16 : W * .15, my = top + (wide ? H * .36 : 150 * u), mr = 21 * u;
      const m = q.createRadialGradient(mx, my, mr * .6, mx, my, mr * 3.4); m.addColorStop(0, 'hsla(48,90%,80%,.45)'); m.addColorStop(1, 'hsla(48,90%,80%,0)');
      q.fillStyle = m; q.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8); dot(q, mx, my, mr, 'hsl(48,85%,86%)'); dot(q, mx - mr * .3, my + mr * .2, mr * .2, 'hsl(46,55%,77%)'); dot(q, mx + mr * .35, my - mr * .3, mr * .13, 'hsl(46,55%,77%)');
      const G = H - bot, hill = (y, a, f, col) => { q.fillStyle = col; q.beginPath(); q.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) q.lineTo(x, y + Math.sin(x / W * f + a) * 13 * u); q.lineTo(W, H); q.fill(); };
      hill(G - 178 * u, .4, 5, 'hsl(212,42%,46%)');
      const P = wide ? [[.05, 158, 92], [.13, 146, 128], [.84, 150, 118], [.93, 156, 92], [.75, 140, 78]] : [[.07, 156, 98], [.93, 156, 108], [.79, 146, 72]];
      for (const p of P) pine(q, W * p[0], G - p[1] * u, p[2] * u);
      hill(G - 128 * u, 2.4, 4, 'hsl(210,50%,72%)');
      snowman(q, wide ? W * .27 : W * .155, G - 88 * u, 88 * u);
      hill(G - 74 * u, 1, 3.4, 'hsl(208,70%,93%)');
      // 대포 옆에 쌓아 둔 눈덩이
      for (const [x, y] of [[96, 26], [119, 26], [142, 26], [107, 43], [130, 43], [119, 60]]) { dot(q, W / 2 + x * u, G - y * u, 12.5 * u, 'hsl(208,45%,78%)'); dot(q, W / 2 + (x - 1.5) * u, G - (y + 2) * u, 11 * u, 'hsl(208,80%,98%)'); }
    }
    // 박: 빨간 공에 금띠·별·눈꽃. 반쪽씩 따로 그려 두고 터질 때 벌려요 (가운데가 0,0)
    function paintBall() {
      const S = B * 1.12, [c, q] = sheet(S * 2, S * 2); q.translate(S, S);
      const s = q.createRadialGradient(-B * .35, -B * .4, B * .1, 0, 0, B * 1.05);
      s.addColorStop(0, 'hsl(356,88%,63%)'); s.addColorStop(.55, 'hsl(354,80%,46%)'); s.addColorStop(1, 'hsl(350,82%,27%)');
      dot(q, 0, 0, B, s);
      q.save(); q.beginPath(); q.arc(0, 0, B, 0, PI2); q.clip();
      q.strokeStyle = 'hsl(45,90%,60%)'; q.lineWidth = B * .055;
      for (const y of [-.33, .3]) { q.beginPath(); q.ellipse(0, B * (y - .09), B * 1.02, B * .2, 0, 0, Math.PI); q.stroke(); }
      for (let i = -3; i <= 3; i++) {
        const x = Math.sin(i * .43) * B * .96, y = B * (.03 + .1 * Math.cos(i * .43)), r = B * .125 * (.5 + .5 * Math.cos(i * .43));
        i % 2 ? star(q, x, y, r, 'hsl(48,95%,66%)', i * .1) : flake(q, x, y, r, 'hsl(0,0%,100%)');
      }
      for (let i = -2; i <= 2; i++) { dot(q, Math.sin(i * .5) * B * .74, B * (.6 + .06 * Math.cos(i)), B * .05, i % 2 ? 'hsl(140,55%,45%)' : 'hsl(0,0%,100%)'); }
      // 위에 소복한 눈
      q.fillStyle = 'hsl(208,80%,97%)'; q.beginPath(); q.moveTo(-B * 1.1, -B * 1.1); q.lineTo(-B * .86, -B * .5);
      for (let i = 0; i < 6; i++) { const x0 = -B * .86 + i * B * .287; q.quadraticCurveTo(x0 + B * .143, -B * (i % 2 ? .38 : .5) , x0 + B * .287, -B * (.62 - .12 * Math.abs(i - 2.5) / 2.5)); }
      q.lineTo(B * 1.1, -B * 1.1); q.closePath(); q.fill();
      q.fillStyle = 'hsla(0,0%,100%,.28)'; q.beginPath(); q.ellipse(-B * .46, -B * .28, B * .1, B * .2, .6, 0, PI2); q.fill();
      q.restore();
      half = [0, 1].map(i => { const [h, p] = sheet(S * 2, S * 2); p.beginPath(); p.rect(i ? S : 0, 0, S, S * 2); p.clip(); p.drawImage(c, 0, 0, S * 2, S * 2); p.setTransform(D, 0, 0, D, S * D, S * D); p.globalCompositeOperation = 'source-atop'; return [h, p]; });
      const m = marks; marks = []; m.forEach(k => stick(k[0], k[1], k[2]));
    }
    // 맞은 자리에 눈이 묻어요 (x, y는 박 크기에 대한 비율)
    function stick(x, y, r) {
      if (marks.length < 70) marks.push([x, y, r]);
      const p = half[x < 0 ? 0 : 1][1];
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + x * 9; dot(p, (x + Math.cos(a) * r * .8) * B, (y + Math.sin(a) * r * .7) * B, r * B * (.35 + .2 * ((i * 7 % 3) / 2)), 'hsla(208,75%,95%,.95)'); }
      dot(p, x * B, y * B, r * B * .8, 'hsl(208,90%,99%)');
    }
    function fit() {
      const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight;
      const ps = getComputedStyle(box.querySelector('.pad')); top = parseFloat(ps.paddingTop) || 0; bot = parseFloat(ps.paddingBottom) || 0;
      if (w === W && h === H) return;
      W = w; H = h; D = Math.min(2, window.devicePixelRatio || 1);
      cv.width = W * D; cv.height = H * D;
      wide = W > H * 1.15; u = clamp(Math.min(W / 390, H / 680), .5, 1.4);
      B = Math.min(W * .225, H * (wide ? .16 : .14)); cy = Math.max(top + 58 + 20 * u + B * 1.3, H * .33); L = cy + 30;
      paintBg(); paintBall();
      flakes = Array.from({ length: calm ? 0 : Math.round(clamp(W / 9, 30, 90)) }, () => ({ x: R() * W, y: R() * H, r: .8 + R() * 2.2, s: .4 + R() * 1.1, w: R() * 6 }));
    }

    // ---------- 놀이 상태 ----------
    let n = clamp(opts.n | 0, 0, NEED - 1), popped = 0, last = 0, now = 0, raf = 0, dead = false;
    let th = 0, om = 0, hitT = -9999, shake = 0, aim = 0, kick = 0, tapT = -9999, taps = 0, cheer = null;
    let balls = [], bits = [], flakes = [];
    const ballAt = () => ({ x: W / 2 + Math.sin(th) * L, y: -30 + Math.cos(th) * L });
    const base = () => ({ x: W / 2, y: H - bot - 58 * u });
    const add = b => { if (bits.length < 420) bits.push(b); };
    const puff = (x, y, k, v) => { for (let i = 0; i < k; i++) { const a = R() * PI2, s = (.4 + R()) * v; add({ k: 's', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .4, r: (1.6 + R() * 3.4) * u, t: 0, life: 420 + R() * 300 }); } };

    // ---------- 소리·떨림 (아이폰은 무음이면 소리가 안 나요) ----------
    let ac = null, noise = null, sndT = 0;
    const wake = () => { try { const S = window.Daese && Daese.sound; if (ac && S && S.bad(ac)) { ac.close(); ac = null; } if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); if (S) S.watch(ac); noise = ac.createBuffer(1, ac.sampleRate * .12, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * (1 - i / d.length); } if (ac.state !== 'running') ac.resume().catch(() => {}); } catch (e) {} };
    function tone(f0, f1, d, v, at, type) {
      if (!ac || ac.state !== 'running') return;
      try { const t = ac.currentTime + (at || 0), o = ac.createOscillator(), e = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); e.gain.setValueAtTime(v, t); e.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(e); e.connect(ac.destination); o.start(t); o.stop(t + d + .02); } catch (e) {}
    }
    function splat() {
      if (!ac || ac.state !== 'running' || now - sndT < 45) return; sndT = now;
      try { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain(); s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 900 + R() * 700; e.gain.value = .22; s.connect(f); f.connect(e); e.connect(ac.destination); s.start(); } catch (e) {}
    }
    const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

    // ---------- 쏘기 ----------
    // 누른 자리로 날아가요. 박이면 그 자리에 맞고(흔들려도 따라가요), 박이 아니면 빗나가서 안 세요.
    const spot = () => { const a = R() * PI2, d = Math.sqrt(R()) * .8; return [Math.cos(a) * d, Math.sin(a) * d]; };   // 자판으로 쏠 때: 박 위 아무 데나 고르게
    const on = (x, y) => { const c = ballAt(), k = Math.cos(th), s = Math.sin(th); return { x: c.x + (x * k + y * s) * B, y: c.y + (y * k - x * s) * B }; };   // 박 위 비율 자리 → 화면 자리
    function fire(x, y) {
      if (dead) return;
      tapT = now = performance.now(); taps++;
      if (!end.hidden) { return; }
      kick = 1;
      const b = base(), px = b.x, py = b.y - 20 * u, len = 104 * u, c = ballAt();
      if (x == null) { const s = spot(), p = on(s[0], s[1]); x = p.x; y = p.y; }
      const ox = (x - c.x) / B, oy = (y - c.y) / B, far = Math.hypot(ox, oy), o = { t: 0, d: 320 + R() * 80, hit: !popped && far <= 1.1 };
      let mx = (px + x) / 2, my = (py + y) / 2;   // 날아가는 길을 잡아 주는 점: 보통은 곧게
      if (o.hit) { const k = Math.min(1, .9 / (far || 1)), C = Math.cos(th), S = Math.sin(th); o.tx = (ox * C - oy * S) * k; o.ty = (oy * C + ox * S) * k; }
      else if (y > py - len * .8) {   // 대포보다 아래를 누르면 살짝 떠올랐다가 그 자리 눈밭에 떨어져요
        if (Math.abs(x - px) < 78 * u) x = px + (x < px || (x === px && R() < .5) ? -1 : 1) * (92 + R() * 70) * u;
        o.low = true; mx = px + (x - px) * .55; my = Math.min(py - len, y) - 90 * u;
      } else if (!popped) {   // 박 뒤쪽 하늘이면 박을 비켜서 돌아가요
        const dx = x - px, dy = y - py, k = clamp(((c.x - px) * dx + (c.y - py) * dy) / (dx * dx + dy * dy), 0, 1);
        if (Math.hypot(px + dx * k - c.x, py + dy * k - c.y) < B * 1.15) mx = c.x + (x < c.x ? -1 : 1) * B * 2.7;
      }
      aim = clamp(Math.atan2(mx - px, py - my), -1.05, 1.05);
      const x0 = px + Math.sin(aim) * len, y0 = py - Math.cos(aim) * len;
      if (balls.length < 40) balls.push(Object.assign(o, { x0, y0, mx, my, x, y }));
      puff(x0, y0, 3, 1.3 * u);
      tone(190 + R() * 40, 70, .11, .2);
    }
    const goal = b => b.hit ? on(b.tx, b.ty) : b;
    // 빗나간 눈: 누른 자리를 지나 멀어지면서 떨어져요. 그 앞에 박이 있으면(박 바로 밑을 누르면) 못 미치고 떨어져요
    function miss(b) {
      if (b.low || popped) { puff(b.x, b.y, 8, 2.2 * u); return; }
      const c = ballAt(), dx = b.x - b.mx, dy = b.y - b.my, k = Math.max(0, ((c.x - b.x) * dx + (c.y - b.y) * dy) / (dx * dx + dy * dy || 1));
      const v = 16.7 / b.d * (Math.hypot(b.x + dx * k - c.x, b.y + dy * k - c.y) < B * 1.15 ? .12 : 1);
      add({ k: 'b', x: b.x, y: b.y, vx: dx * v, vy: dy * v, r: 10.5 * u, t: 0, life: 950 });
    }
    function hit(b) {
      const c = on(b.tx, b.ty);
      if (popped) { puff(c.x, c.y, 8, 2.2 * u); return; }
      n++; hitT = now; shake = Math.min(1, shake + .35);
      om = clamp(om + (b.tx < 0 ? 1 : -1) * (.00022 + R() * .0002), -.0011, .0011);
      stick(b.tx, b.ty, .07 + R() * .045);
      puff(c.x, c.y, 9, 2.6 * u);
      splat(); buzz(8);
      const w = { 10: '좋아요!', 25: '절반 넘었어요!', 35: '금이 가요!', 44: '조금만 더!' }[n];
      if (w) { cheer = { w, t: now }; say.textContent = w; tone(660, 990, .16, .12, 0, 'triangle'); }
      if (n >= NEED) pop();
      try { opts.save && opts.save(n % NEED, popped > 0); } catch (e) {}
    }
    function pop() {
      popped = now; shake = calm ? 0 : 3; cheer = null; say.textContent = '박이 터졌어요! 메리 크리스마스!';
      const c = ballAt();
      for (let i = 0; i < 170; i++) { const a = -Math.PI / 2 + (R() - .5) * 3.6, s = (2 + R() * 9) * u; add({ k: i % 9 ? 'c' : '*', x: c.x + (R() - .5) * B, y: c.y + (R() - .3) * B * .8, vx: Math.cos(a) * s, vy: Math.sin(a) * s, w: (5 + R() * 6) * u, h: (3 + R() * 4) * u, a: R() * 6, va: (R() - .5) * .3, f: R() * 6, c: CONF[i % 5], t: 0, life: 4200 + R() * 2600 }); }
      puff(c.x, c.y, 46, 6 * u);
      buzz([60, 40, 60, 40, 160]);
      tone(150, 45, .4, .5); splat();
      // 징글벨 첫 마디 (1857년 노래)
      [[0, 659], [.2, 659], [.4, 659], [.8, 659], [1, 659], [1.2, 659], [1.6, 659], [1.8, 784], [2, 523], [2.3, 587], [2.4, 659]].forEach(([t, f]) => { tone(f, f, .34, .16, .35 + t, 'triangle'); tone(f * 2, f * 2, .22, .05, .35 + t); });
    }
    function again() { n = 0; popped = 0; balls = []; bits = []; marks = []; end.hidden = true; paintBall(); say.textContent = ''; tapT = -9999; taps = 0; try { box.focus({ preventScroll: true }); } catch (e) {} }

    // ---------- 그리기 ----------
    function text(s, x, y, size, fill, line) {
      g.font = `400 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      if (line) { g.strokeStyle = line; g.lineWidth = size * .2; g.strokeText(s, x, y); }
      g.fillStyle = fill; g.fillText(s, x, y);
    }
    // 위쪽 전구 줄: 다섯 번 맞을 때마다 하나씩 켜져요
    function lights() {
      const y0 = top + 62, sag = 20 * u, N = 10, on = popped ? N : Math.floor(n / 5), at = k => [W * k, y0 + Math.sin(k * Math.PI) * sag];
      g.strokeStyle = 'hsl(150,35%,30%)'; g.lineWidth = 2.2 * u; g.beginPath(); g.moveTo(-4, y0); for (let k = 0; k <= 1.001; k += .05) g.lineTo(...at(k)); g.stroke();
      for (let i = 0; i < N; i++) {
        const [x, y] = at((i + .5) / N), lit = i < on && !(popped && Math.floor(now / 260 + i) % 3 === 0), h = [354, 45, 140, 200][i % 4], r = 6.2 * Math.min(1.2, u);
        if (lit) { const q = g.createRadialGradient(x, y + r * 1.5, 0, x, y + r * 1.5, r * 3.4); q.addColorStop(0, `hsla(${h},95%,65%,.7)`); q.addColorStop(1, `hsla(${h},95%,65%,0)`); g.fillStyle = q; g.fillRect(x - r * 4, y - r * 3, r * 8, r * 9); }
        g.fillStyle = 'hsl(150,30%,24%)'; g.fillRect(x - r * .45, y - 1, r * .9, r * .8);
        g.fillStyle = lit ? `hsl(${h},95%,66%)` : `hsl(${h},25%,34%)`; g.beginPath(); g.ellipse(x, y + r * 1.6, r * .8, r * 1.15, 0, 0, PI2); g.fill();
      }
    }
    function holly(s) {
      for (const k of [-1, 1]) {
        g.save(); g.rotate(k * .32); g.fillStyle = k < 0 ? 'hsl(145,55%,30%)' : 'hsl(145,50%,36%)'; g.beginPath(); g.moveTo(0, 0);
        const p = [[.35, -.26], [.45, -.12], [.75, -.26], [.82, -.1], [1.15, 0], [.82, .1], [.75, .26], [.45, .12], [.35, .26]];
        for (const [x, y] of p) g.lineTo(k * x * s, y * s); g.closePath(); g.fill(); g.restore();
      }
      for (const [x, y] of [[-.13, .02], [.13, .02], [0, -.17]]) { dot(g, x * s, y * s, s * .14, 'hsl(354,85%,50%)'); dot(g, (x - .04) * s, (y - .05) * s, s * .04, 'hsl(354,90%,85%)'); }
    }
    function bak() {
      const c = ballAt(), p = popped ? (now - popped) / 1000 : 0, S = B * 1.12;
      g.strokeStyle = 'hsl(38,55%,60%)'; g.lineWidth = 4.5 * u; g.beginPath(); g.moveTo(W / 2, -30); g.lineTo(c.x - Math.sin(th) * B, c.y - Math.cos(th) * B); g.stroke();
      g.save(); g.translate(c.x, c.y); g.rotate(-th);
      const q = clamp((now - hitT) / 170, 0, 1), sq = popped ? 0 : Math.sin(q * Math.PI) * .055; g.scale(1 + sq, 1 - sq);
      const k = n / NEED, a = popped ? back(p / .55) * .86 : k * k * .075;
      if (a > .004) { // 벌어진 틈으로 빛이 새어 나와요
        const r = popped ? B * (1.4 + p) : B * (.5 + k * .6), gl = g.createRadialGradient(0, B * .3, 0, 0, B * .3, r * 1.6), al = popped ? Math.max(0, .85 - p * .5) : k * .8;
        gl.addColorStop(0, `hsla(48,100%,80%,${al})`); gl.addColorStop(1, 'hsla(45,100%,60%,0)'); g.fillStyle = gl; g.fillRect(-r * 2, -r * 1.6, r * 4, r * 3.8);
        if (!popped) { g.fillStyle = 'hsl(48,100%,78%)'; g.beginPath(); g.moveTo(0, -B); g.lineTo(B * 2 * Math.sin(a), B * .97); g.lineTo(-B * 2 * Math.sin(a), B * .97); g.fill(); }
      }
      for (const i of [0, 1]) {
        g.save(); g.translate(0, -B); g.rotate(i ? -a : a); g.translate(0, B);
        g.drawImage(half[i][0], -S, -S, S * 2, S * 2);
        if (popped) { g.fillStyle = 'hsl(38,60%,40%)'; g.beginPath(); g.ellipse(0, 0, B * .17, B, 0, 0, PI2); g.fill(); g.strokeStyle = 'hsl(45,90%,62%)'; g.lineWidth = B * .05; g.stroke(); }
        else { g.strokeStyle = 'hsl(45,90%,62%)'; g.lineWidth = B * .035; g.beginPath(); g.moveTo(0, -B); g.lineTo(0, B); g.stroke(); }
        g.restore();
      }
      if (!popped && n >= 15) { // 금
        g.save(); g.beginPath(); g.arc(0, 0, B * .99, 0, PI2); g.clip(); g.strokeStyle = 'hsl(48,100%,82%)'; g.lineWidth = B * .026; g.lineJoin = 'round'; g.lineCap = 'round';
        const C = [[15, .05, .62, 1, .3], [23, -.05, -.1, -1, -.5], [30, .05, -.35, 1, .1], [35, -.05, .5, -1, .5], [41, .05, .15, 1, -.4]];
        for (const [m, x, y, d, s] of C) if (n >= m) { const l = clamp((n - m + 2) / 9, .25, 1); g.beginPath(); g.moveTo(x * B, y * B); for (let i = 1; i <= 5; i++) { if (i / 5 > l + .15) break; g.lineTo((x + d * i * .125) * B, (y + s * i * .1 + (i % 2 ? .07 : -.05)) * B); } g.stroke(); }
        g.restore();
      }
      g.save(); g.translate(0, -B * 1.02); holly(B * .36); g.restore();
      if (!popped) { // 아래 금색 술
        g.translate(0, B * .99); g.rotate(-om * 260); dot(g, 0, B * .05, B * .06, 'hsl(45,90%,60%)'); g.strokeStyle = 'hsl(45,85%,56%)'; g.lineWidth = B * .022;
        for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, B * .08); g.lineTo(i * B * .035, B * .32); g.stroke(); }
      }
      g.restore();
    }
    // 박에서 펼쳐져 내려오는 현수막
    function banner() {
      if (!popped) return;
      const p = (now - popped) / 1000 - .22; if (p <= 0) return;
      const c = { x: W / 2, y: -30 + L }, lines = wide ? [WORDS.join(' ')] : WORDS;
      g.font = `400 100px ${FONT}`; const tw = lines.map(s => g.measureText(s).width / 100), ww = Math.max(...tw) + .95;   // 글자 폭을 재서 천 크기를 맞춰요
      const z = Math.min(W * .86 / ww, (H - bot - 104 * u - c.y - B * .2) / (lines.length * 1.18 + .7), 92 * u);
      const w = z * ww, h = z * (lines.length * 1.18 + .55), y = c.y + B * .16, e = back(p / .7), hh = h * Math.max(.02, e), tilt = Math.sin(now / 900) * .012;
      g.save(); g.translate(c.x, y); g.rotate(tilt);
      g.strokeStyle = 'hsl(38,55%,60%)'; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(0, -B * 1.1); g.lineTo(-w * .4, 0); g.moveTo(0, -B * 1.1); g.lineTo(w * .4, 0); g.stroke();
      g.shadowColor = 'hsla(224,60%,5%,.55)'; g.shadowBlur = 18 * u * D; g.fillStyle = 'hsl(150,55%,24%)'; g.fillRect(-w / 2, 0, w, hh); g.shadowBlur = 0; g.shadowColor = 'transparent';
      g.save(); g.beginPath(); g.rect(-w / 2, 0, w, hh); g.clip();
      g.strokeStyle = 'hsl(45,90%,62%)'; g.lineWidth = z * .05; g.strokeRect(-w / 2 + z * .12, z * .1, w - z * .24, h - z * .2);
      lines.forEach((s, i) => text(s, 0, h - z * (.27 + .59) - (lines.length - 1 - i) * z * 1.12, z, 'hsl(0,0%,100%)', 'hsl(354,80%,45%)'));
      if (!wide) { const sx = z * (tw[0] / 2 + .5); star(g, -sx, z * .8, z * .24, 'hsl(48,95%,64%)', Math.sin(now / 400) * .3); star(g, sx, z * .8, z * .24, 'hsl(48,95%,64%)', -Math.sin(now / 400) * .3); }
      g.restore();
      g.fillStyle = 'hsl(45,90%,60%)';
      for (const Y of [0, hh]) { g.fillRect(-w / 2 - z * .1, Y - z * .07, w + z * .2, z * .14); dot(g, -w / 2 - z * .1, Y, z * .12, 'hsl(45,95%,66%)'); dot(g, w / 2 + z * .1, Y, z * .12, 'hsl(45,95%,66%)'); }
      g.restore();
    }
    let sink = 0;
    function cannon() {
      const b = base(), k = kick * kick; if (sink >= 1) return;
      g.save(); g.translate(b.x, b.y + sink * 220 * u); g.scale(u, u);
      g.fillStyle = 'hsla(210,45%,55%,.45)'; g.beginPath(); g.ellipse(0, 33, 84, 11, 0, 0, PI2); g.fill();
      g.save(); g.translate(0, -20); g.rotate(aim); g.translate(0, k * 15); g.scale(1 + k * .07, 1 - k * .1);
      const body = () => { g.beginPath(); g.moveTo(-34, 22); g.quadraticCurveTo(-36, -30, -27, -88); g.lineTo(27, -88); g.quadraticCurveTo(36, -30, 34, 22); g.quadraticCurveTo(0, 42, -34, 22); g.closePath(); };
      body(); g.fillStyle = 'hsl(0,0%,98%)'; g.fill(); g.save(); g.clip(); g.fillStyle = 'hsl(354,78%,48%)';
      for (let y = -130; y < 90; y += 34) { g.beginPath(); g.moveTo(-50, y + 30); g.lineTo(50, y - 8); g.lineTo(50, y + 9); g.lineTo(-50, y + 47); g.fill(); }
      const sh = g.createLinearGradient(-36, 0, 36, 0); sh.addColorStop(0, 'hsla(224,60%,12%,.32)'); sh.addColorStop(.3, 'hsla(0,0%,100%,.22)'); sh.addColorStop(1, 'hsla(224,60%,12%,.42)'); g.fillStyle = sh; g.fillRect(-50, -110, 100, 170); g.restore();
      g.fillStyle = 'hsl(45,88%,56%)'; g.beginPath(); g.ellipse(0, -90, 34, 11, 0, 0, PI2); g.fill(); g.fillStyle = 'hsl(224,45%,13%)'; g.beginPath(); g.ellipse(0, -91, 25, 7, 0, 0, PI2); g.fill();
      if (k < .3) { g.save(); g.beginPath(); g.ellipse(0, -91, 25, 7, 0, 0, PI2); g.rect(-30, -130, 60, 39); g.clip(); dot(g, 0, -88 + k * 40, 17, 'hsl(208,80%,97%)'); g.restore(); }
      g.fillStyle = 'hsl(45,88%,56%)'; g.fillRect(-36, -8, 72, 9);
      g.restore();
      g.fillStyle = 'hsl(145,48%,28%)'; g.beginPath(); g.moveTo(-46, 2); g.lineTo(46, 2); g.lineTo(54, 28); g.lineTo(-54, 28); g.fill(); star(g, 0, 14, 10, 'hsl(48,95%,64%)');
      for (const s of [-1, 1]) { // BMX 바퀴
        g.save(); g.translate(s * 58, 8 + k * 3); g.strokeStyle = 'hsl(224,30%,14%)'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 25, 0, PI2); g.stroke();
        g.fillStyle = 'hsla(224,30%,30%,.35)'; g.beginPath(); g.arc(0, 0, 22, 0, PI2); g.fill();
        g.strokeStyle = 'hsl(0,0%,86%)'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 20.5, 0, PI2); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + s * k * .5; g.moveTo(0, 0); g.lineTo(Math.cos(a) * 20, Math.sin(a) * 20); } g.stroke(); dot(g, 0, 0, 5, 'hsl(45,88%,56%)'); g.restore();
      }
      g.restore();
    }
    const snow = (x, y, r) => { dot(g, x, y, r, 'hsl(208,45%,80%)'); dot(g, x - r * .1, y - r * .13, r * .86, 'hsl(208,90%,99%)'); };

    function frame(t) {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(50, t - last) : 16; last = t; now = performance.now(); const f = dt / 16.7;
      // 움직이기
      om += (-th * .000011 - om * (popped ? .006 : .0016)) * dt; th = clamp(th + om * dt, -.2, .2); if (!calm && !popped && taps === 0) th = Math.sin(now / 1300) * .025;
      kick = Math.max(0, kick - dt / 150); shake = Math.max(0, shake - dt / 160);
      if (now - tapT > 500) aim = lerp(aim, calm ? 0 : Math.sin(now / 700) * .1, .06 * f);
      const c = ballAt();
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i]; b.t += dt / b.d;
        if (b.t < 1) continue;
        balls.splice(i, 1);
        b.hit ? hit(b) : miss(b);
      }
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]; b.t += dt; b.x += b.vx * f; b.y += b.vy * f;
        if (b.k === 's') b.vy += .16 * u * f; else if (b.k === 'b') b.vy += .34 * u * f; else { b.vx *= Math.pow(.965, f); b.vy = b.vy * Math.pow(.965, f) + .075 * u * f; b.a += b.va * f; b.x += Math.sin(b.t / 300 + b.f) * .7 * f; }
        if (b.t > b.life || b.y > H + 20) bits.splice(i, 1);
      }
      if (popped && end.hidden && now - popped > 2600 && now - tapT > 700) { end.hidden = false; }
      sink = clamp(sink + (end.hidden ? -dt : dt) / 420, 0, 1);
      // 그리기
      g.setTransform(D, 0, 0, D, 0, 0); g.drawImage(bg, 0, 0, W, H);
      if (shake > 0 && !calm) g.translate((R() - .5) * 5 * shake * u, (R() - .5) * 5 * shake * u);
      for (const s of flakes) { s.y += s.s * f; s.w += .02 * f; s.x += Math.sin(s.w) * .4 * f; if (s.y > H + 5) { s.y = -5; s.x = R() * W; } dot(g, s.x, s.y, s.r, 'hsla(208,80%,97%,.75)'); }
      lights();
      g.font = `400 ${clamp(23 * u, 18, 28)}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = 'hsl(0,0%,100%)'; g.fillText('크리스마스 눈싸움', 18, top + 34);
      for (const b of bits) if (b.k === 'b') { g.globalAlpha = clamp((b.life - b.t) / 260, 0, 1); snow(b.x, b.y, b.r * (1 - .55 * b.t / b.life)); g.globalAlpha = 1; }   // 빗나간 눈은 박 뒤로
      bak();
      // 글은 박과 대포 사이에. 가로로 눕힌 폰처럼 자리가 좁으면 박 오른쪽에
      const lo = cy + B * 1.36, hi = H - bot - 172 * u, side2 = hi - lo < 46, tx = side2 ? W / 2 + B * 1.3 + (W / 2 - B * 1.3) * .42 : W / 2, mid = side2 ? cy + B * .2 : (lo + hi) / 2;
      if (!popped) {
        const q = clamp((now - hitT) / 160, 0, 1);
        if (n === 0) text('박을 막 눌러요!', tx, mid, 31 * Math.max(.75, u) * (1 + (calm ? 0 : Math.sin(now / 260) * .035)), 'hsl(48,95%,68%)', 'hsl(224,55%,12%)');
        else if (cheer && now - cheer.t < 900) text(cheer.w, tx, mid, 34 * Math.max(.75, u) * back((now - cheer.t) / 220), 'hsl(48,95%,68%)', 'hsl(224,55%,12%)');
        else text(`${n} / ${NEED}`, tx, mid, 38 * Math.max(.75, u) * (1 + (1 - q) * .18), 'hsl(0,0%,100%)', 'hsl(224,55%,12%)');
      }
      banner(); cannon();
      for (const b of balls) {
        const p = goal(b), k = b.t, i = 1 - k, X = i * i * b.x0 + 2 * i * k * b.mx + k * k * p.x, Y = i * i * b.y0 + 2 * i * k * b.my + k * k * p.y;
        snow(X, Y, lerp(15, 10.5, k) * u);
      }
      for (const b of bits) {
        const al = clamp((b.life - b.t) / 260, 0, 1);
        if (b.k === 's') { dot(g, b.x, b.y, b.r * (.5 + al * .5), `hsla(208,90%,98%,${al})`); continue; }
        if (b.k === 'b') continue;
        g.globalAlpha = al; if (b.k === '*') star(g, b.x, b.y, b.w, b.c, b.a);
        else { g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.t / 130 + b.f)); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore(); } g.globalAlpha = 1;
      }
      if (popped && !calm && now - popped < 220) { g.fillStyle = `hsla(48,100%,92%,${.75 * (1 - (now - popped) / 220)})`; g.fillRect(0, 0, W, H); }
    }

    // ---------- 누르기: 손가락마다 한 발, 누른 자리로. 확대·스크롤·글자 고르기는 막아요 ----------
    const btn = t => t && t.closest && t.closest('button');
    const no = e => { if (e.cancelable && !btn(e.target)) e.preventDefault(); };
    cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; wake(); fire(e.clientX, e.clientY); });
    cv.addEventListener('contextmenu', no);
    for (const t of ['touchmove', 'wheel', 'gesturestart', 'dblclick', 'selectstart']) box.addEventListener(t, no, { passive: false });
    // 공통 코드의 '빠른 두 번째 톡' 처리까지 안 가게 여기서 끊어요. 소리는 손을 뗄 때 풀리는 폰이 많아서 한 번 더 깨워요
    box.addEventListener('touchend', e => { wake(); e.stopPropagation(); no(e); }, { passive: false });
    box.addEventListener('pointerup', wake);
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') { const L2 = [...box.querySelectorAll('button')].filter(b => !b.closest('[hidden]')), i = L2.indexOf(document.activeElement); e.preventDefault(); L2[(i + (e.shiftKey ? -1 : 1) + L2.length) % L2.length].focus(); return; }
      if ((e.key === ' ' || e.key === 'Enter') && !btn(document.activeElement)) { e.preventDefault(); if (!e.repeat) { wake(); fire(); } return; }
      if (/^(Arrow|Page|Home|End)/.test(e.key)) e.preventDefault();
    };
    document.addEventListener('keydown', key, true);
    const onSize = () => { fit(); }; addEventListener('resize', onSize);
    function close() {
      if (dead) return; dead = true;
      cancelAnimationFrame(raf); document.removeEventListener('keydown', key, true); removeEventListener('resize', onSize);
      document.body.classList.remove('ds-xm'); box.remove();
      const a = ac; if (a) setTimeout(() => { try { a.close(); } catch (e) {} }, 60);
      try { was && was.focus && was.focus({ preventScroll: true }); } catch (e) {}
      try { opts.close && opts.close(popped > 0 ? 0 : n, popped > 0); } catch (e) {}
    }
    box.querySelector('.x').onclick = close; end.querySelector('.bye').onclick = close; end.querySelector('.again').onclick = again;
    fit(); raf = requestAnimationFrame(frame);
  }
  window.DaeseXmas = { open };
})();
