/* 홈으로 나가도 이어지게 하는 공용 파일이에요 (필요한 도구만 불러요).
   Tape  : 훈련 전체의 삐 소리를 소리 파일 하나로 미리 만들어 틀어요. 폰은 다른 앱을 봐도 음악은 계속 틀어 주기 때문에,
           화면 계산이 멈춰도 삐 간격이 그대로예요. 초는 폰 시계로 가서, 스피커가 끊겨 소리가 멈춰도 계속 가요.
   Win   : 다른 앱 위에 떠 있는 작은 창. 버튼을 눌러야 떠요. 홈 화면 아이콘으로 연 아이폰에서는 폰이 막아요 (사파리로 열면 돼요).
   hold  : 작은 창이 떠 있는 동안 안드로이드가 1분 뒤 페이지를 얼리지 않게, 귀에 안 들리는 아주 낮은 소리를 틀어요.
   잴 때만 쓰고, 끝나거나 멈추면 바로 꺼요 (배터리). */
(function () {
  'use strict';
  const SR = 11025, CHUNK = 20 * 60;
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ICON = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  let hid = 0; document.addEventListener('visibilitychange', () => { hid = Date.now(); });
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

  // ---------- 소리가 끊겼을 때 띄우는 한 줄 ----------
  let tipEl = null;
  function tip(msg, run, ms) {
    noTip(); const D = window.Daese; if (!D || !D.toast) return;
    D.toast(msg, '', { label: '소리 다시 켜기', ms, run }); tipEl = document.querySelector('.ds-toast');
  }
  function noTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }

  // ---------- 훈련 소리 테이프 ----------
  // 초는 폰 시계로 가요. 소리가 잘 나는 동안은 소리 자리에 살살 맞추고, 소리가 끊기면(블루투스가 끊기거나 바뀜, 전화, 알람)
  // 초는 그대로 가면서 소리를 지금 자리부터 다시 틀어 봐요. 블루투스 스피커가 끊기면 아이폰은 페이지의 소리를 저절로 멈춰요.
  // 화면을 안 보고 있을 때(홈·잠금) 소리가 끊기고 못 살리면, 들은 데서 기다려요 (못 들은 삐가 횟수로 세어지지 않게).
  class Tape {
    /** o: { beeps, total 초, title, sub, onStop() 화면 밖에서 소리가 끊김, onGo() 멈춘 동안 다시 틀어짐, onPause() 위쪽 버튼으로 멈춤, onPlay() } */
    constructor(o) {
      this.o = o; this.base = 0; this.end = 0; this.want = false; this.dead = false;
      this.on = false; this.a = 0; this.ap = 0;             // 초가 가는 중인지, 지금 초와 그걸 적은 때
      this.heard = 0; this.sk = false;                      // 정말 들은 자리. sk: 소리 자리를 옮겨 놓고 아직 못 튼 것
      this.lostAt = 0; this.tries = 0; this.next = 0; this.okAt = 0; this.from = 0; this.pk = -1e9; this.mv = 0; this.lr = 0;
      this.make(); this.load(0);
    }
    /** 소리 틀개를 새로 만들어요 */
    make() {
      const el = this.el = new Audio(), mine = () => this.el === el && !this.dead;
      this.gen = gen();
      el.preload = 'auto'; el.setAttribute('playsinline', ''); el.setAttribute('x-webkit-airplay', 'deny');
      el.addEventListener('pause', () => {
        if (!mine() || !this.want || el.ended || this.swap) return;
        if (this.on) { this.lost(); this.hit = true; setTimeout(() => this.guard(), 150); return; }   // 폰이 멈췄어요. 초는 계속 가요
        this.want = false; state('paused'); if (this.o.onStop) this.o.onStop();
      });
      el.addEventListener('play', () => { if (!mine() || this.want || this.on) return; if (this.o.onGo) this.o.onGo(); });
      el.addEventListener('ended', () => { if (!mine() || this.end >= this.o.total - 0.01) return; this.load(this.end); this.go(); });
    }
    raw() { return this.base + this.el.currentTime; }
    /** 정말 소리로 나온 자리(초) */
    out() { return this.sk ? this.heard : this.raw(); }
    /** 다른 앱·전화·스피커 바꾸기 뒤에는 틀어지고 있다고 하면서 소리가 안 날 수 있어요. 버튼을 누른 순간 새 틀개로 그 자리부터 이어요 */
    renew(t) { const old = this.el; this.make(); drop(old); this.load(Math.min(t, this.o.total - 0.05)); }
    load(from) {
      const o = this.o; let to = Math.min(o.total, from + CHUNK);
      // 긴 훈련은 20분씩 나눠 만들어요. 삐 소리 한가운데서는 안 잘라요
      if (to < o.total) for (let i = 0; i < 50; i++) { const x = o.beeps.find(b => b.t < to + 0.3 && b.t + b.d > to - 0.3); if (!x) break; to = x.t - 0.35; }
      this.swap = true;
      const old = this.el.src;
      this.base = from; this.end = to;
      this.el.src = URL.createObjectURL(wav(o.beeps, from, to));
      if (old) URL.revokeObjectURL(old);
    }
    /** 소리 자리를 t초로 옮겨요 */
    to(t, fresh) {
      if (this.on && !this.sk) this.heard = this.raw();
      this.sk = this.on; this.gr = null;
      if (fresh || t < this.base || t > this.end - 0.05) this.load(t);
      else this.el.currentTime = t - this.base;
    }
    go() {
      const p = this.el.play(); this.want = true; this.swap = false;
      if (p && p.catch) p.catch(() => { if (this.on || this.dead || !this.want || !this.el.paused) return; this.want = false; if (this.live && this.o.onStop) this.o.onStop(); });
      return p;
    }
    /** 처음 틀기 전에 이 자리(초)부터 틀게 해요 */
    seek(t) { this.a = Math.max(0, Math.min(this.o.total - 0.5, t)); this.load(this.a); }
    /** 버튼을 누른 순간에 불러요. 소리가 정말 흐르면 true */
    async play() {
      session(); cur = this; this.halt();
      if (this.live) {   // 이어 할 때: 멈춘 초부터 소리를 맞춰 틀어요
        if (this.gen !== gen() && document.visibilityState === 'visible') this.renew(this.a);
        else if (Math.abs(this.raw() - this.a) > 0.05) this.to(this.a);
      }
      const el = this.el;
      label(this.o.title, this.o.sub);
      keys({ play: () => { if (this.on) this.next = 0; else if (this.o.onPlay) this.o.onPlay(); }, pause: () => this.key() });
      const c0 = el.currentTime; this.go(); state('playing');
      for (let i = 0; i < 40; i++) { await rest(50); if (this.dead) return false; if (this.el !== el) return true; if (!this.want) return false; if (el.currentTime > c0 + 0.01) { this.live = true; this.run(); return true; } }
      return false;
    }
    /** 초가 가기 시작해요 */
    run() {
      const p = performance.now();
      this.on = true; this.a = this.raw(); this.ap = this.from = this.okAt = this.gp = p; this.lostAt = 0; this.sk = false; this.lr = 0;
      clearInterval(this.t); this.t = setInterval(() => this.guard(), 250);
    }
    halt() { clearInterval(this.t); this.on = false; this.lostAt = 0; this.sk = false; noTip(); }
    pause() { if (this.on) this.a = this.pos(); this.halt(); this.want = false; this.el.pause(); state('paused'); }
    /** 훈련 초. 소리가 안 나도 멈추지 않아요 */
    pos() {
      if (!this.on) return this.a;
      const r = this.raw(), p = performance.now(), est = this.a + (p - this.ap) / 1000, d = r - est;
      if (r !== this.lr) { this.lr = r; this.mv = p; }
      let t = est;
      if (!this.lostAt && !this.el.paused && !this.swap && p - this.mv < 400) {   // 소리가 잘 흘러요
        if (Math.abs(d) < 0.35) t = est + d * 0.05;
        else if (p - this.from < 3000 || document.visibilityState !== 'visible') t = r;   // 막 틀었거나 화면 밖이면 소리 자리가 맞아요
      }
      this.a = Math.min(t, this.o.total); this.ap = p;
      return this.a;
    }
    lost() { if (this.lostAt) return; this.lostAt = performance.now(); this.tries = this.next = 0; this.told = this.hit = false; if (!this.sk) this.heard = this.raw(); }
    /** 1초에 네 번: 소리가 초를 잘 따라오는지 보고, 끊겼으면 지금 자리부터 다시 틀어요 */
    guard() {
      if (!this.on || this.dead) return;
      const p = performance.now(), el = this.el, seen = document.visibilityState === 'visible', slept = p - this.gp > 1500; this.gp = p;
      if (slept) { this.okAt = p; return; }   // 폰이 이 페이지를 재웠다가 막 깨웠어요. back()이 먼저 정리해요
      const t = this.pos(), r = this.raw(), moving = !el.paused && !this.swap && this.gr != null && r > this.gr; this.gr = r;
      if (t >= this.o.total - 0.3) return;
      if (moving && Math.abs(r - t) < 0.35) {
        this.okAt = p; this.sk = false;
        if (this.lostAt && ++this.fine >= 3) { this.lostAt = 0; if ((this.told || this.hit) && seen) tip('소리를 다시 켰어요. 안 들리면 눌러요.', () => this.fix(), 8000); }
        return;
      }
      this.fine = 0;
      if (!this.lostAt) { if (p - this.okAt < 700) return; this.lost(); }   // 잠깐 더듬은 것은 봐줘요
      if (!seen && p - this.lostAt > 5000) { this.a = Math.max(this.out(), 0); this.halt(); this.want = false; el.pause(); state('paused'); if (this.o.onStop) this.o.onStop(); return; }
      if (seen && !this.told && !moving && p - this.lostAt > 900) { this.told = true; tip('소리가 끊겼어요. 초는 계속 가요.', () => this.fix(), 60000); }
      if (p < this.next) return;
      if (moving && this.tries > 3 && Math.abs(r - t) < 1.5) { this.a = r; this.ap = p; return; }   // 자리를 정확히 못 옮기는 폰: 나오는 소리에 맞춰요
      this.tries++; this.next = p + (this.tries < 4 ? 1200 : 3000);
      this.to(t, !moving && (this.tries === 2 || this.tries % 5 === 0)); this.go(); state('playing');
    }
    /** [소리 다시 켜기]를 누른 순간: 새 틀개로 지금 자리부터. 초는 그대로 가요 */
    fix() {
      if (!this.on || this.dead) return;
      session(); const t = this.pos(); if (!this.sk) this.heard = this.raw(); this.sk = true;
      this.renew(t); this.go(); state('playing');
      this.lostAt = performance.now(); this.tries = 0; this.next = this.lostAt + 2000; this.fine = 0; this.told = this.hit = false; this.gr = null;
    }
    /** 위쪽(알림·잠금 화면)이나 스피커의 멈춤 버튼. 스피커가 꺼지거나 끊길 때도 폰이 이 멈춤을 보내요.
        화면을 보고 있으면 한 번은 끊긴 것으로 보고 이어 가고, 8초 안에 또 누르면 진짜 멈춤이에요 */
    key() {
      const p = performance.now();
      if (this.on && document.visibilityState === 'visible' && !Win.open && p - this.pk > 8000) { this.pk = p; tip('훈련은 계속 가요. 멈추려면 한 번 더 눌러요.', () => this.fix(), 8000); return; }
      if (this.o.onPause) this.o.onPause();
    }
    /** 화면으로 돌아왔을 때. sec: 나가 있던 초, at: 나갈 때 훈련 초. 폰이 소리를 멈췄었으면 false (들은 데서 멈춰요) */
    back(sec, at) {
      if (!this.on) return true;
      const h = Math.max(this.out(), at);
      if (h < this.o.total - 1.5 && sec - (h - at) > 2) { this.a = h; this.halt(); this.want = false; this.el.pause(); state('paused'); return false; }
      if (!this.sk && !this.el.paused) { this.a = h; this.ap = performance.now(); }
      if (this.el.ended && this.end >= this.o.total - 0.01) { this.a = this.o.total; this.ap = performance.now(); }
      this.okAt = this.gp = performance.now();
      return true;
    }
    /** 작은 창이 멈췄을 때: 방금 소리도 끊겼으면 폰이 멈춘 거예요 (true) */
    shook() { return this.on && !!(this.lostAt || this.el.paused); }
    /** 훈련을 끝내면서 끝 소리만 틀어요. 다 나오면 stop()을 불러요 */
    outro(beeps, total) { this.halt(); this.o = Object.assign({}, this.o, { beeps, total, onStop: null, onGo: null }); this.load(0); this.go(); }
    say(sub) { if (sub !== this.sub) { this.sub = sub; label(this.o.title, sub); } }
    stop() { if (this.dead) return; this.halt(); this.dead = true; this.want = false; drop(this.el); if (cur === this) { cur = null; clear(); } }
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

  // ---------- 작은 창에 틀 영상 만들기 ----------
  // 홈으로 나가면 폰이 화면 그리기를 멈춰서, 그때그때 그리는 그림은 작은 창에서 굳을 수 있어요.
  // 인터벌·셔틀런은 시간표가 정해져 있으니까 숫자가 바뀌는 그림을 미리 영상(mp4)으로 만들어 틀어요. 폰이 유튜브처럼 알아서 이어 줘요
  const VW = 480, VH = 272;
  const u8 = (...x) => { let n = 0; for (const a of x) n += a.length; const o = new Uint8Array(n); n = 0; for (const a of x) { o.set(a, n); n += a.length; } return o; };
  const n4 = (...x) => { const o = new Uint8Array(x.length * 4), v = new DataView(o.buffer); x.forEach((y, i) => v.setUint32(i * 4, y)); return o; };
  const n2 = (...x) => { const o = new Uint8Array(x.length * 2), v = new DataView(o.buffer); x.forEach((y, i) => v.setUint16(i * 2, y)); return o; };
  const tx = s => Uint8Array.from(s, c => c.charCodeAt(0));
  const box = (name, ...x) => { const d = u8(...x); return u8(n4(d.length + 8), tx(name), d); };
  /** f: [{ d 그림, key, ms 보여 줄 시간 }], avcC → mp4 (소리 없음) */
  function mp4(f, avcC, w, h) {
    const N = f.length, dur = f.reduce((a, x) => a + x.ms, 0), M = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000], tts = [], keys = [];
    f.forEach((x, i) => { const l = tts.length; if (l && tts[l - 1] === x.ms) tts[l - 2]++; else tts.push(1, x.ms); if (x.key) keys.push(i + 1); });
    const ftyp = box('ftyp', tx('isom'), n4(512), tx('isomiso2avc1mp41'));
    const moov = at => box('moov',
      box('mvhd', n4(0, 0, 0, 1000, dur, 0x10000), n2(0x100, 0), n4(0, 0), n4(...M), n4(0, 0, 0, 0, 0, 0), n4(2)),
      box('trak', box('tkhd', n4(3, 0, 0, 1, 0, dur, 0, 0, 0, 0), n4(...M), n4(w * 65536, h * 65536)),
        box('mdia', box('mdhd', n4(0, 0, 0, 1000, dur), n2(0x55c4, 0)), box('hdlr', n4(0, 0), tx('vide'), n4(0, 0, 0), tx('video\0')),
          box('minf', box('vmhd', n4(1), n2(0, 0, 0, 0)), box('dinf', box('dref', n4(0, 1), box('url ', n4(1)))),
            box('stbl',
              box('stsd', n4(0, 1), box('avc1', n2(0, 0, 0, 1, 0, 0), n4(0, 0, 0), n2(w, h), n4(0x480000, 0x480000, 0), n2(1), new Uint8Array(32), n2(24, 0xffff), box('avcC', avcC))),
              box('stts', n4(0, tts.length / 2, ...tts)), box('stss', n4(0, keys.length, ...keys)), box('stsc', n4(0, 1, 1, N, 1)),
              box('stsz', n4(0, 0, N), Uint8Array.from(f.flatMap(x => [...n4(x.d.length)]))), box('stco', n4(0, 1, at)))))));
    const at = ftyp.length + moov(0).length + 8, size = f.reduce((a, x) => a + x.d.length, 0);
    return new Blob([ftyp, moov(at), n4(size + 8), tx('mdat'), ...f.map(x => x.d)], { type: 'video/mp4' });
  }
  const rest = ms => new Promise(r => setTimeout(r, ms));
  /** 0~total초 동안 look(초)가 주는 그림을 영상으로. off()가 true면 그만둬요. 못 만드는 폰이면 null */
  async function film(total, look, off) {
    const E = window.VideoEncoder; if (!E || !window.VideoFrame) return null;
    let cfg = null;
    for (const codec of ['avc1.42e01f', 'avc1.42001f', 'avc1.4d401f']) {
      const c = { codec, width: VW, height: VH, bitrate: 1500000, framerate: 10, avc: { format: 'avc' } };
      try { if ((await E.isConfigSupported(c)).supported) { cfg = c; break; } } catch (e) {}
    }
    if (!cfg || off()) return null;
    // 그림이 바뀌는 때만 골라요 (보통 1초에 한 장)
    const at = []; let last = '';
    for (let i = 0; i <= total * 10; i++) { const o = look(i / 10), k = JSON.stringify(o); if (k !== last) { last = k; at.push({ t: i / 10, o }); } }
    const c = document.createElement('canvas'); c.width = VW; c.height = VH;
    const g = c.getContext('2d'), got = []; let avcC = null, bad = null;
    const enc = new E({
      output: (x, m) => { const d = m && m.decoderConfig && m.decoderConfig.description; if (d && !avcC) avcC = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); const b = new Uint8Array(x.byteLength); x.copyTo(b); got.push({ d: b, key: x.type === 'key', i: Math.round(x.timestamp / 1e5) }); },
      error: e => { bad = e; }
    });
    try {
      enc.configure(cfg);
      for (let i = 0; i < at.length; i++) {
        if (off() || bad) throw bad || 0;
        Win.card(g, VW, VH, at[i].o);
        const f = new VideoFrame(c, { timestamp: i * 1e5, duration: 1e5 });
        enc.encode(f, { keyFrame: i % 15 === 0 || at[i].o.bg !== at[i - 1].o.bg }); f.close();
        if (i % 4 === 3) await rest(0);   // 화면과 버튼이 버벅이지 않게 조금씩
        while (enc.encodeQueueSize > 8 && !bad) await rest(5);
      }
      await enc.flush();
    } catch (e) { bad = bad || e || 1; }
    try { enc.close(); } catch (e) {}
    if (bad || off() || !avcC || !got.length || !got[0].key) return null;
    got.sort((x, y) => x.i - y.i);
    got[0].i = 0;
    got.forEach((x, k) => { x.ms = Math.max(1, Math.round(((k + 1 < got.length ? at[got[k + 1].i].t : total) - at[x.i].t) * 1000)); });
    return mp4(got, avcC, VW, VH);
  }

  // ---------- 떠 있는 작은 창 ----------
  const probe = document.createElement('video'), WK = 'webkitSetPresentationMode' in probe;   // 아이폰·아이패드·맥 사파리
  const Win = {
    /** 이 브라우저가 작은 창을 아는지. 아이폰은 영상을 넣기 전에는 '안 된다'고만 답해서, 열어 볼 때 다시 확인해요 */
    can: WK || !!(document.pictureInPictureEnabled && probe.requestPictureInPicture),
    open: false, frames: 0, st: '', _v: null, _s: null, _m: null, _c: null, _f: null, _t: 0, _p: null, _go: false, _n: 0,
    vid() {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none';
      document.body.appendChild(v);
      const shut = () => { if (!this.open || this._v !== v) return; this.open = false; clearInterval(this._t); if (this._p) v.pause(); if (this._x) this._x(); };
      v.addEventListener('leavepictureinpicture', shut);
      v.addEventListener('webkitpresentationmodechanged', () => { if (v.webkitPresentationMode !== 'picture-in-picture') shut(); });
      v.addEventListener('pause', () => {
        if (!this.open || this._v !== v || v.ended) return;
        // 시간표 영상이면 작은 창의 멈춤 버튼 = 훈련 멈춤. 홈으로 나가는 순간 폰이 멈춘 것이면 바로 이어요
        if (this._p) { if (!this._go) return; if (Date.now() - hid > 1500 && this._p.pause) {
          // 블루투스가 끊겨도 폰이 이 영상을 멈춰요. 소리도 같이 끊겼는지 보고, 아니면 훈련을 멈춰요
          setTimeout(() => { if (!this.open || this._v !== v || !v.paused || !this._go) return; if (cur && cur.shook()) v.play().catch(() => {}); else this._p.pause(); }, 200); return;
        } }
        v.play().catch(() => {});
      });
      v.addEventListener('play', () => { if (this.open && this._v === v && this._p && !this._go && this._p.play) this._p.play(); });
      return v;
    },
    /** 그때그때 그리는 작은 창 (페달처럼 앞을 모르는 숫자). f(그림판, 폭, 높이). 작은 창은 버튼을 누른 순간에만 열 수 있어서 미리 준비해요 */
    prep(f, onClose) {
      this._f = f; this._x = onClose;
      if (!this._s) {
        const c = this._c = document.createElement('canvas'); c.width = VW; c.height = VH;
        const v = this._s = this.vid(); let ms;
        this.paint();
        // 크롬은 화면이 안 보이면 그림판을 안 떠 가요. 한 장씩 직접 넣어요
        try { const T = window.MediaStreamTrackGenerator && window.VideoFrame && new window.MediaStreamTrackGenerator({ kind: 'video' }); if (T) { this._w = T.writable.getWriter(); ms = new MediaStream([T]); } } catch (e) { this._w = null; }
        if (!ms) { if (!c.captureStream) return; ms = c.captureStream(); }
        v.srcObject = ms; this.paint();
        const p = v.play(); if (p && p.catch) p.catch(() => {});
        setTimeout(() => this.paint(), 200);
      }
      if (!this._p) this._v = this._s;
    },
    paint() {
      if (!this._c || !this._f) return; const g = this._c.getContext('2d'); this._f(g, VW, VH); this.frames++;
      if (this._w) try { const f = new VideoFrame(this._c, { timestamp: Math.round(performance.now() * 1000) }); this._w.write(f).catch(() => {}); } catch (e) {}
    },
    /** 시간표가 정해진 훈련: o { total 초, look(초)→그림, pos() 지금 초, pause(), play(), ready() 준비되거나 못 만들 때 } */
    async plan(o) {
      this.unplan(); const id = ++this._n, off = () => id !== this._n;
      this.st = 'make'; this._x = o.ready;
      let b = null; try { b = await film(o.total, o.look, off); } catch (e) {}
      if (off()) return;
      if (b) {
        const v = this.vid(); v.src = URL.createObjectURL(b);
        const ok = await new Promise(r => { v.addEventListener('loadeddata', () => r(true)); v.addEventListener('error', () => r(false)); v.load(); const p = v.play(); if (p && p.catch) p.catch(() => {}); setTimeout(() => r(v.readyState > 0), 5000); });
        if (off() || !ok) this.toss(v);
        if (off()) return;
        if (ok) { v.pause(); this._m = this._v = v; this._p = o; }
      }
      // 영상을 못 만드는 폰은 그때그때 그려요
      if (!this._p) this.prep((g, w, h) => this.card(g, w, h, o.look(o.pos())), o.ready);
      this.st = 'ready'; if (o.ready) o.ready();
    },
    toss(v) { const u = v.src; try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} if (u) URL.revokeObjectURL(u); v.remove(); },
    unplan() { this._n++; this.st = ''; if (this.open) this.hide(); if (this._m) { this.toss(this._m); this._m = null; } this._p = null; this._go = false; this._v = this._s; },
    /** 훈련이 가는 중(true)인지 멈춤(false)인지 */
    run(on) { if (this._go === on) return; this._go = on; if (this._p && this.open) { if (on) this.sync(); else this._v.pause(); } },
    sync() {
      const v = this._v, t = this._p.pos();
      if (!v.seeking && Math.abs(v.currentTime - t) > 0.35 && t < v.duration) v.currentTime = Math.max(0, t);
      if (this._go && v.paused && !v.ended) v.play().catch(() => {});
    },
    async show() {
      const v = this._v; if (!v) { this.err = 'no video'; return false; }
      this.err = '';
      if (this._p) { v.currentTime = Math.max(0, Math.min(this._p.pos(), v.duration - 0.1)); } else this.paint();
      const p = v.play(); if (p && p.catch) p.catch(() => {});
      try {
        if (WK && v.webkitSupportsPresentationMode('picture-in-picture')) {
          v.webkitSetPresentationMode('picture-in-picture');
          for (let i = 0; i < 40 && v.webkitPresentationMode !== 'picture-in-picture'; i++) await rest(50);
          if (v.webkitPresentationMode !== 'picture-in-picture') throw Error('not opened');
        } else if (v.requestPictureInPicture) await v.requestPictureInPicture();
        else throw Error('not supported');
      } catch (e) { this.err = String(e && (e.name !== 'Error' && e.name || e.message) || e); if (this._p) v.pause(); return false; }
      this.open = true; clearInterval(this._t); this._t = setInterval(() => (this._p ? this.sync() : this.paint()), 500);
      if (this._p && !this._go) v.pause();
      return true;
    },
    hide() {
      clearInterval(this._t); this.open = false;
      const v = this._v; if (!v) return;
      try { if (document.pictureInPictureElement === v) document.exitPictureInPicture().catch(() => {}); else if (v.webkitPresentationMode === 'picture-in-picture') v.webkitSetPresentationMode('inline'); } catch (e) {}
      if (this._p) v.pause();
    },
    /** 안 열렸을 때 알려 줄 말. 아이폰 홈 화면 아이콘으로 열면 폰이 작은 창을 막아요 */
    sorry(more) {
      const D = window.Daese; if (!D || !D.toast) return;
      if (IOS && ICON) D.toast('아이폰은 사파리로 열어야 작은 창이 떠요', '', { label: '주소 복사', ms: 8000, run: () => { const u = location.href; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => D.toast('복사했어요. 사파리에 붙여 넣으세요'), () => D.toast('복사를 못 했어요', 'bad')); } });
      else D.toast('작은 창을 못 열었어요.' + (more ? ' ' + more : ''), 'bad');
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
  window.DaeseAway = { Tape, Win, tip, noTip, hold, release, wav, film, mp4, IOS, ICON };
})();
