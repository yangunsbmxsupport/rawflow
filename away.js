/* 홈으로 나가도 이어지게 하는 공용 파일이에요 (필요한 도구만 불러요).
   Tape  : 훈련 전체의 삐 소리를 소리 파일 하나로 미리 만들어 틀어요. 폰은 다른 앱을 봐도 음악은 계속 틀어 주기 때문에,
           화면 계산이 멈춰도 삐 간격이 그대로예요. 시간도 이 소리가 실제로 흐른 자리로 읽어요 (들은 만큼만 간 것으로 쳐요).
   Win   : 다른 앱 위에 떠 있는 작은 창. 시험 페이지(away/)에서 켠 브라우저에서만 보여요. 홈 화면 아이콘으로 연 아이폰에서는 안 돼요.
   hold  : 작은 창이 떠 있는 동안 안드로이드가 1분 뒤 페이지를 얼리지 않게, 귀에 안 들리는 아주 낮은 소리를 틀어요.
   잴 때만 쓰고, 끝나거나 멈추면 바로 꺼요 (배터리). */
(function () {
  'use strict';
  const SR = 11025, CHUNK = 20 * 60, K_WIN = 'daese_win';
  const team = window.DAESE_TEAM || {};
  const HERE = (document.currentScript && document.currentScript.src) || location.href;

  // ---------- 소리 파일 만들기 (8비트 모노 WAV) ----------
  /** beeps: [{ t 초, f 높이, d 길이 }], from~to 초 구간 */
  function wav(beeps, from, to) {
    const n = Math.max(1, Math.round((to - from) * SR)), b = new Uint8Array(44 + n), v = new DataView(b.buffer);
    const s = (o, x) => { for (let i = 0; i < x.length; i++) b[o + i] = x.charCodeAt(i); };
    s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true);
    // 바탕: 30Hz로 아주 작게 흔들어요. 완전히 조용하면 폰이 '소리 없음'으로 보고 페이지를 재워요. 귀에는 안 들려요
    const d = b.subarray(44), H = Math.round(SR / 60);
    for (let i = 0; i < Math.min(n, 2 * H); i++) d[i] = i < H ? 128 : 127;
    for (let k = 2 * H; k < n; k *= 2) d.copyWithin(k, 0, Math.min(k, n - k));
    for (const x of beeps) {
      if (x.t < from - 0.001 || x.t >= to) continue;
      const a = Math.round((x.t - from) * SR), L = Math.round(x.d * SR), w = 2 * Math.PI * x.f / SR, E = 33;
      for (let i = 0; i < L && a + i < n; i++) {
        let y = 0; for (let h = 1; h <= 7 && h * x.f < SR / 2 - 200; h += 2) y += Math.sin(h * w * i) / h;   // 네모 파형 (작은 스피커에서 잘 들려요)
        d[a + i] = 128 + Math.max(-126, Math.min(126, Math.round(y * 125 * Math.min(1, i / E, (L - i) / E))));
      }
    }
    return new Blob([b], { type: 'audio/wav' });
  }

  // ---------- 폰 위쪽(알림 창·다이내믹 아일랜드·잠금 화면)에 나오는 이름과 버튼 ----------
  const MS = navigator.mediaSession;
  function label(title, sub) {
    if (!MS || !window.MediaMetadata) return;
    try {
      const art = f => ({ src: new URL('icons/' + f, HERE).href, type: 'image/png' });
      MS.metadata = new MediaMetadata({ title, artist: sub || '', album: team.site || team.brand || 'RAW FLOW RACING', artwork: [Object.assign(art('app-192.png'), { sizes: '192x192' }), Object.assign(art('app-512.png'), { sizes: '512x512' })] });
    } catch (e) {}
  }
  function keys(h) {
    if (!MS) return;
    for (const k of ['play', 'pause', 'stop', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack']) { try { MS.setActionHandler(k, (h && h[k]) || null); } catch (e) {} }
  }
  function state(s) { try { if (MS) MS.playbackState = s; } catch (e) {} }
  let cur = null;   // 지금 위쪽에 이름을 띄운 테이프
  function clear() { keys(null); state('none'); try { if (MS) MS.metadata = null; } catch (e) {} }
  const session = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} };
  const gen = () => { const d = window.Daese && window.Daese.sound; return d && d.gen ? d.gen() : 0; };
  function drop(el) { try { el.pause(); const u = el.src; el.removeAttribute('src'); el.load(); if (u) URL.revokeObjectURL(u); } catch (e) {} }

  // ---------- 훈련 소리 테이프 ----------
  class Tape {
    /** o: { beeps, total 초, title, sub, onStop() 폰이 소리를 멈춤, onGo() 다시 틀어짐, onPause() 위쪽 버튼으로 멈춤, onPlay() } */
    constructor(o) {
      this.o = o; this.base = 0; this.end = 0; this.want = false; this.dead = false; this.ap = 0; this.a = null;
      this.make(); this.load(0);
    }
    /** 소리 틀개를 새로 만들어요 */
    make() {
      const el = this.el = new Audio(), mine = () => this.el === el && !this.dead;
      this.gen = gen();
      el.preload = 'auto'; el.setAttribute('playsinline', ''); el.setAttribute('x-webkit-airplay', 'deny');
      el.addEventListener('pause', () => { if (!mine() || !this.want || el.ended || this.swap) return; this.want = false; state('paused'); if (this.o.onStop) this.o.onStop(); });
      el.addEventListener('play', () => { if (!mine() || this.want) return; if (this.o.onGo) { this.want = true; this.o.onGo(); } });
      el.addEventListener('ended', () => { if (!mine() || this.end >= this.o.total - 0.01) return; this.load(this.end); this.go(); });
    }
    /** 다른 앱·전화·스피커 바꾸기 뒤에는 틀어지고 있다고 하면서 소리가 안 날 수 있어요. 버튼을 누른 순간 새 틀개로 그 자리부터 이어요 */
    renew() { const t = this.base + this.el.currentTime, old = this.el; this.make(); drop(old); this.load(Math.min(t, this.o.total - 0.05)); }
    load(from) {
      const o = this.o; let to = Math.min(o.total, from + CHUNK);
      // 긴 훈련은 20분씩 나눠 만들어요. 삐 소리 한가운데서는 안 잘라요
      if (to < o.total) for (let i = 0; i < 50; i++) { const x = o.beeps.find(b => b.t < to + 0.3 && b.t + b.d > to - 0.3); if (!x) break; to = x.t - 0.35; }
      this.swap = true;
      const old = this.el.src;
      this.base = from; this.end = to; this.a = null;
      this.el.src = URL.createObjectURL(wav(o.beeps, from, to));
      if (old) URL.revokeObjectURL(old);
    }
    go() {
      const p = this.el.play(); this.want = true; this.swap = false;
      if (p && p.catch) p.catch(() => { if (this.dead || !this.want || !this.el.paused) return; this.want = false; if (this.live && this.o.onStop) this.o.onStop(); });
      return p;
    }
    /** 처음 틀기 전에 이 자리(초)부터 틀게 해요 */
    seek(t) { this.load(Math.max(0, Math.min(this.o.total - 0.5, t))); }
    /** 버튼을 누른 순간에 불러요. 소리가 정말 흐르면 true */
    async play(fresh) {
      session(); this.a = null; cur = this;
      if (this.live && document.visibilityState === 'visible' && (fresh || this.gen !== gen())) this.renew();
      const el = this.el;
      label(this.o.title, this.o.sub);
      keys({ play: () => this.o.onPlay && this.o.onPlay(), pause: () => this.o.onPause && this.o.onPause() });
      const c0 = el.currentTime; this.go(); state('playing');
      for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 50)); if (this.dead) return false; if (this.el !== el) return true; if (el.currentTime > c0 + 0.01) { this.live = true; return true; } }
      return false;
    }
    pause() { this.want = false; this.el.pause(); state('paused'); }
    /** 소리가 흐른 자리(초). 소리 자리가 뚝뚝 바뀌는 폰도 있어서 화면 시계로 매끄럽게 이어요 */
    pos() {
      const r = this.base + this.el.currentTime, p = performance.now();
      if (this.el.paused || !this.live) { this.a = null; return r; }
      if (this.a == null) { this.a = r; this.ap = p; return r; }
      const est = this.a + (p - this.ap) / 1000, d = r - est;
      this.a = Math.abs(d) > 0.2 ? r : est + d * 0.05; this.ap = p;
      return this.a;
    }
    /** 훈련을 끝내면서 끝 소리만 틀어요. 다 나오면 stop()을 불러요 */
    outro(beeps, total) { this.o = Object.assign({}, this.o, { beeps, total, onStop: null, onGo: null }); this.load(0); this.go(); }
    get playing() { return !this.el.paused && !this.dead; }
    say(sub) { if (sub !== this.sub) { this.sub = sub; label(this.o.title, sub); } }
    stop() { if (this.dead) return; this.dead = true; this.want = false; drop(this.el); if (cur === this) { cur = null; clear(); } }
  }

  // ---------- 안드로이드가 페이지를 얼리지 않게 ----------
  let hum = null;
  function hold(title, sub, h) {
    session();
    if (!hum) { hum = new Audio(URL.createObjectURL(wav([], 0, 20))); hum.loop = true; hum.setAttribute('playsinline', ''); hum.setAttribute('x-webkit-airplay', 'deny'); }
    const p = hum.play(); if (p && p.catch) p.catch(() => {});
    label(title, sub); keys(h || null); state('playing');
  }
  function release() { if (!hum) return; drop(hum); hum = null; clear(); }

  // ---------- 떠 있는 작은 창 ----------
  const probe = document.createElement('video');
  const can = !!(HTMLCanvasElement.prototype.captureStream && (probe.webkitSupportsPresentationMode ? probe.webkitSupportsPresentationMode('picture-in-picture') : document.pictureInPictureEnabled && probe.requestPictureInPicture));
  const flag = () => { try { return localStorage.getItem(K_WIN) === '1'; } catch (e) { return false; } };
  const Win = {
    can,
    /** 시험 페이지에서 켠 브라우저인지 */
    get on() { return can && flag(); },
    set(v) { try { v ? localStorage.setItem(K_WIN, '1') : localStorage.removeItem(K_WIN); } catch (e) {} },
    open: false, frames: 0, _v: null, _c: null, _f: null, _t: 0,
    /** 미리 준비해 둬요. 작은 창은 버튼을 누른 바로 그 순간에만 열 수 있어요. f(그림판, 폭, 높이) */
    prep(f, onClose) {
      this._f = f; this._x = onClose;
      if (this._v) return;
      const c = this._c = document.createElement('canvas'); c.width = 480; c.height = 270;
      const v = this._v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none';
      document.body.appendChild(v);
      this.paint(); v.srcObject = c.captureStream(); this.paint();
      const p = v.play(); if (p && p.catch) p.catch(() => {});
      const shut = () => { if (!this.open) return; this.open = false; clearInterval(this._t); if (this._x) this._x(); };
      v.addEventListener('leavepictureinpicture', shut);
      v.addEventListener('webkitpresentationmodechanged', () => { if (v.webkitPresentationMode !== 'picture-in-picture') shut(); });
      // 작은 창 안의 멈춤 버튼을 눌러도 그림은 계속 가게 해요
      v.addEventListener('pause', () => { if (this.open) v.play().catch(() => {}); });
    },
    paint() { if (!this._c || !this._f) return; const g = this._c.getContext('2d'); this._f(g, 480, 270); this.frames++; },
    async show() {
      const v = this._v; if (!v) return false;
      this.paint(); const p = v.play(); if (p && p.catch) p.catch(() => {});
      try {
        if (v.webkitSetPresentationMode && !v.requestPictureInPicture) v.webkitSetPresentationMode('picture-in-picture');
        else await v.requestPictureInPicture();
      } catch (e) { this.err = String(e && e.name || e); return false; }
      this.open = true; clearInterval(this._t); this._t = setInterval(() => this.paint(), 500);
      return true;
    },
    hide() {
      clearInterval(this._t); this.open = false;
      const v = this._v; if (!v) return;
      try { if (document.pictureInPictureElement === v) document.exitPictureInPicture().catch(() => {}); else if (v.webkitPresentationMode === 'picture-in-picture') v.webkitSetPresentationMode('inline'); } catch (e) {}
    },
    /** 큰 숫자 하나와 위아래 글 (도구가 같이 써요) */
    card(g, W, H, o) {
      g.fillStyle = o.bg || '#ffffff'; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const put = (t, y, px, col, w) => { g.fillStyle = col; let s = px; do { g.font = `${w || 800} ${s}px "Barlow Condensed","Noto Sans KR",sans-serif`; s -= 4; } while (s > 16 && g.measureText(t).width > W - 28); g.fillText(t, W / 2, y); };
      put(o.top || '', 40, 38, o.topC || '#0b0b0b', 700);
      put(String(o.num), 138, 150, o.numC || '#f26a00');
      put(o.sub || '', 236, 34, o.subC || '#595959', 700);
    }
  };
  window.DaeseAway = { Tape, Win, hold, release, wav };
})();
