/* RAW FLOW 자세 — 영상 장면을 차례로 꺼내기
 *
 * 전에는 영상을 한 장면씩 "찾아가서"(seek) 봤어요. 폰에서는 한 번 찾아가는 데 오래 걸려서 분석이 몇십 분씩 걸렸어요.
 * 여기서는 영상 파일(MP4·MOV)을 직접 읽어서, 폰의 영상 풀기 장치(WebCodecs)로 앞에서부터 쭉 풀면서 필요한 장면만 줘요.
 * 어떤 장면을 볼지는 파일 안의 시간표로 정해서, 같은 영상이면 늘 같은 장면이에요.
 * 파일은 이 기기 안에서만 읽어요.
 *
 *   const m = await DaeseFrames.open(file);            // 못 읽는 형식이면 null
 *   const r = m.reader([0.1, 0.5, …]);                 // 보고 싶은 시각(초), 작은 것부터
 *   for (let f; (f = await r.next());) { … f.frame, f.t … f.frame.close(); }
 *   r.close();
 */
(function (root) {
  'use strict';
  const BLOCK = 4 << 20;           // 파일을 이만큼씩 읽어요
  const HOLD = 2, QUEUE = 6;       // 풀어 놓고 기다리는 장면 수, 풀어 달라고 맡겨 두는 장면 수
  const WAIT = 8000;               // 이만큼 아무 장면도 안 나오면 막힌 걸로 봐요 (ms)

  // ---------- MP4·MOV 읽기 ----------
  const name4 = (v, o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  const u64 = (v, o) => v.getUint32(o) * 4294967296 + v.getUint32(o + 4);
  function kids(v, a, b) {
    const L = [];
    while (a + 8 <= b) {
      let n = v.getUint32(a), h = 8;
      if (n === 1) { if (a + 16 > b) break; n = u64(v, a + 8); h = 16; } else if (n === 0) n = b - a;
      if (n < h || a + n > b) break;
      L.push({ t: name4(v, a + 4), a: a + h, b: a + n, at: a }); a += n;
    }
    return L;
  }
  const pick = (v, box, t) => (box && kids(v, box.a, box.b).find(x => x.t === t)) || null;
  async function readMoov(file) {
    let at = 0;
    for (let k = 0; k < 200 && at + 8 <= file.size; k++) {
      const h = new DataView(await file.slice(at, at + 16).arrayBuffer()); if (h.byteLength < 8) return null;
      let n = h.getUint32(0), head = 8; const t = name4(h, 4);
      if (k === 0 && !/^(ftyp|wide|mdat|moov|free|skip)$/.test(t)) return null;
      if (n === 1 && h.byteLength >= 16) { n = u64(h, 8); head = 16; } else if (n === 0) n = file.size - at;
      if (n < head) return null;
      if (t === 'moov') return n > 64e6 ? null : new DataView(await file.slice(at + head, at + n).arrayBuffer());
      at += n;
    }
    return null;
  }
  const hex2 = x => x.toString(16).padStart(2, '0').toUpperCase();
  const dec2 = x => String(x).padStart(2, '0');
  /** 색 정보(colr): 영상 창과 같은 밝기로 풀리게 알려 줘요. 모르는 값이면 비워 둬요 */
  function colorOf(v, b) {
    if (!b) return null;
    const k = name4(v, b.a); if (k !== 'nclx' && k !== 'nclc') return null;
    const primaries = { 1: 'bt709', 5: 'bt470bg', 6: 'smpte170m', 9: 'bt2020', 12: 'smpte432' }[v.getUint16(b.a + 4)];
    const transfer = { 1: 'bt709', 6: 'smpte170m', 13: 'iec61966-2-1', 16: 'pq', 18: 'hlg' }[v.getUint16(b.a + 6)];
    const matrix = { 1: 'bt709', 5: 'bt470bg', 6: 'smpte170m', 9: 'bt2020-ncl' }[v.getUint16(b.a + 8)];
    return primaries && transfer && matrix ? { primaries, transfer, matrix, fullRange: k === 'nclx' && !!(v.getUint8(b.a + 10) & 128) } : null;
  }
  /** 이 기기가 풀 수 있는 설정. 색 정보를 못 알아들으면 빼고 다시 물어봐요 */
  async function config(c) {
    const base = { codec: c.codec }; if (c.description) base.description = c.description;
    for (const g of c.color ? [Object.assign({ colorSpace: c.color }, base), base] : [base]) {
      try { const ok = await VideoDecoder.isConfigSupported(g); if (ok && ok.supported) return g; } catch (e) {}
    }
    return null;
  }
  /** 영상 종류 이름과 푸는 데 필요한 머리 정보 */
  function codecOf(v, stsd) {
    const e = kids(v, stsd.a + 8, stsd.b); if (e.length !== 1) return null;
    const box = e[0], sub = kids(v, box.a + 78, box.b), get = t => sub.find(x => x.t === t);
    const bytes = b => new Uint8Array(v.buffer.slice(v.byteOffset + b.a, v.byteOffset + b.b));
    const color = colorOf(v, get('colr'));
    const avcC = get('avcC'), hvcC = get('hvcC'), vpcC = get('vpcC');
    if (avcC) { const d = bytes(avcC); return { codec: 'avc1.' + hex2(d[1]) + hex2(d[2]) + hex2(d[3]), description: d, color }; }
    if (hvcC) {
      const d = bytes(hvcC), space = ['', 'A', 'B', 'C'][d[1] >> 6], tier = d[1] & 32 ? 'H' : 'L';
      let c = ((d[2] << 24) | (d[3] << 16) | (d[4] << 8) | d[5]) >>> 0, rev = 0;
      for (let i = 0; i < 32; i++) { rev = (rev << 1) | (c & 1); c >>>= 1; }
      const con = Array.from(d.slice(6, 12)); while (con.length && !con[con.length - 1]) con.pop();
      return { codec: `hvc1.${space}${d[1] & 31}.${(rev >>> 0).toString(16).toUpperCase()}.${tier}${d[12]}` + con.map(x => '.' + x.toString(16).toUpperCase()).join(''), description: d, color };
    }
    if (vpcC) { const d = bytes(vpcC); return { codec: `vp09.${dec2(d[4])}.${dec2(d[5])}.${dec2(d[6] >> 4)}`, color }; }
    return null;
  }
  /** 파일의 장면 시간표: 풀 차례대로 { off, size, t(초, 화면에 나오는 시각), key } */
  function table(v, trak) {
    const mdia = pick(v, trak, 'mdia'), mdhd = pick(v, mdia, 'mdhd'), stbl = pick(v, pick(v, mdia, 'minf'), 'stbl');
    const box = {}; if (!mdhd || !stbl) return null;
    kids(v, stbl.a, stbl.b).forEach(x => { box[x.t] = x; });
    const scale = v.getUint32(mdhd.a + (v.getUint8(mdhd.a) === 1 ? 20 : 12));
    if (!scale || !box.stsd || !box.stts || !box.stsz || !box.stsc || !(box.stco || box.co64)) return null;
    const cfg = codecOf(v, box.stsd); if (!cfg) return null;
    // 돌림 정보: 폰을 세워 찍으면 누운 채 저장되고 여기 각도가 적혀 있어요
    const tkhd = pick(v, trak, 'tkhd'); if (!tkhd) return null;
    const m = tkhd.a + (v.getUint8(tkhd.a) === 1 ? 52 : 40), g = i => v.getInt32(m + i * 4) / 65536, A = g(0), B = g(1), C = g(3), D = g(4);
    const near = (x, y) => Math.abs(x - y) < 0.01;
    const rot = near(A, 1) && near(D, 1) && near(B, 0) ? 0 : near(B, 1) && near(C, -1) ? 90 : near(A, -1) && near(D, -1) ? 180 : near(B, -1) && near(C, 1) ? 270 : -1;
    if (rot < 0) return null;
    // 편집 정보: 앞의 빈 시간과 시작 자리만 알아들어요. 더 복잡하면 다른 방법으로 봐요
    let lead = 0, from = 0, till = Infinity;
    const elst = pick(v, pick(v, trak, 'edts'), 'elst');
    if (elst) {
      const mvhd = kids(v, 0, v.byteLength).find(x => x.t === 'mvhd'), ms = mvhd ? v.getUint32(mvhd.a + (v.getUint8(mvhd.a) === 1 ? 20 : 12)) : 0;
      const one = v.getUint8(elst.a) === 1, n = v.getUint32(elst.a + 4), w = one ? 20 : 12; let used = 0;
      for (let i = 0; i < n; i++) {
        const o = elst.a + 8 + i * w; if (o + w > elst.b) return null;
        const dur = one ? u64(v, o) : v.getUint32(o), st = one ? v.getInt32(o + 8) * 4294967296 + v.getUint32(o + 12) : v.getInt32(o + 4), rate = v.getInt32(o + w - 4) / 65536;
        if (st === -1) { if (used || !ms) return null; lead += dur / ms; continue; }
        if (used++ || !near(rate, 1) || !ms) return null;
        from = st; till = dur > 0 ? st + dur / ms * scale : Infinity;
      }
    }
    const N = v.getUint32(box.stsz.a + 8), same = v.getUint32(box.stsz.a + 4); if (!N || N > 2e5) return null;
    const S = new Array(N);
    let i = 0, dts = 0;
    for (let k = 0, n = v.getUint32(box.stts.a + 4); k < n; k++) { const c = v.getUint32(box.stts.a + 8 + k * 8), d = v.getUint32(box.stts.a + 12 + k * 8); for (let j = 0; j < c && i < N; j++) { S[i++] = { cts: dts, off: 0, size: 0, key: !box.stss, t: 0 }; dts += d; } }
    if (i !== N) return null;
    if (box.ctts) { i = 0; for (let k = 0, n = v.getUint32(box.ctts.a + 4); k < n; k++) { const c = v.getUint32(box.ctts.a + 8 + k * 8), d = v.getInt32(box.ctts.a + 12 + k * 8); for (let j = 0; j < c && i < N; j++) S[i++].cts += d; } }
    if (box.stss) for (let k = 0, n = v.getUint32(box.stss.a + 4); k < n; k++) { const x = v.getUint32(box.stss.a + 8 + k * 4) - 1; if (S[x]) S[x].key = true; }
    if (!S[0].key) return null;
    for (i = 0; i < N; i++) S[i].size = same || v.getUint32(box.stsz.a + 12 + i * 4);
    const big = !!box.co64, co = box.co64 || box.stco, chunks = v.getUint32(co.a + 4), sc = v.getUint32(box.stsc.a + 4);
    i = 0;
    for (let k = 0; k < sc; k++) {
      const o = box.stsc.a + 8 + k * 12, c0 = v.getUint32(o), per = v.getUint32(o + 4), c1 = k + 1 < sc ? v.getUint32(o + 12) : chunks + 1;
      if (v.getUint32(o + 8) !== 1) return null;
      for (let c = c0; c < c1 && i < N; c++) { let at = big ? u64(v, co.a + 8 + (c - 1) * 8) : v.getUint32(co.a + 8 + (c - 1) * 4); for (let j = 0; j < per && i < N; j++) { S[i].off = at; at += S[i].size; i++; } }
    }
    if (i !== N) return null;
    for (const s of S) { s.us = Math.round((s.cts - S[0].cts) / scale * 1e6); s.t = lead + (s.cts - from) / scale; s.show = s.cts >= from && s.cts < till; }
    return { S, cfg, rot };
  }

  async function open(file) {
    if (typeof VideoDecoder === 'undefined' || typeof EncodedVideoChunk === 'undefined') return null;
    try {
      const v = await readMoov(file); if (!v) return null;
      const tr = kids(v, 0, v.byteLength).filter(x => x.t === 'trak').filter(x => { const h = pick(v, pick(v, x, 'mdia'), 'hdlr'); return h && name4(v, h.a + 8) === 'vide'; });
      if (!tr.length) return null;
      const T = table(v, tr[0]); if (!T) return null;
      if (T.S.some(s => s.off + s.size > file.size)) return null;
      const cfg = await config(T.cfg); if (!cfg) return null;
      const order = T.S.map((s, i) => i).filter(i => T.S[i].show).sort((a, b) => T.S[a].cts - T.S[b].cts);  // 화면에 나오는 차례
      if (!order.length) return null;
      return { file, S: T.S, cfg, rot: T.rot, order, count: order.length, reader: ts => reader({ file, S: T.S, cfg, order }, ts) };
    } catch (e) { return null; }
  }

  // ---------- 풀기 ----------
  function reader(M, times) {
    const { S, order } = M;
    // 시각마다 그때 화면에 떠 있는 장면을 골라요 (같은 장면은 한 번만)
    const want = [];
    let p = 0;
    for (const t of times) { while (p + 1 < order.length && S[order[p + 1]].t <= t + 1e-7) p++; if (want[want.length - 1] !== order[p]) want.push(order[p]); }
    const keyFor = i => { let k = i; while (k > 0 && !S[k].key) k--; if (k > 0 && S[k].cts > S[i].cts) { k--; while (k > 0 && !S[k].key) k--; } return k; };
    const byUs = new Map(S.map((s, i) => [s.us, i])), idx = f => byUs.get(f.timestamp);
    let dec = null, closed = false, err = null, ready = [], wake = [], last = 0, given = 0, block = null, blockAt = 0;
    const ring = () => { const w = wake; wake = []; w.forEach(f => f()); };
    const sleep = ms => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; clearTimeout(id); r(); } }; const id = setTimeout(f, ms); wake.push(f); });
    const need = new Set(want);
    async function bytes(s) {
      if (!block || s.off < blockAt || s.off + s.size > blockAt + block.byteLength) { blockAt = s.off; block = await M.file.slice(s.off, s.off + Math.max(BLOCK, s.size)).arrayBuffer(); }
      return new Uint8Array(block, s.off - blockAt, s.size);
    }
    function start() {
      dec = new VideoDecoder({
        output: f => { last = performance.now(); if (closed || !need.has(idx(f))) f.close(); else { need.delete(idx(f)); ready.push(f); } ring(); },
        error: e => { err = e || new Error('decode'); ring(); }
      });
      dec.configure(M.cfg);
    }
    async function pump() {
      let at = -1;               // 다음에 맡길 장면 (풀 차례)
      for (const i of want) {
        if (closed || err) return;
        const k = keyFor(i);
        if (at < 0 || k > at) { if (at >= 0) await dec.flush(); at = k; }   // 멀리 건너뛸 때는 앞의 것을 다 풀고 새로 시작해요
        for (; at <= i; at++) {
          while (!closed && !err && ((ready.length >= HOLD && ready.some(f => idx(f) === want[given])) || dec.decodeQueueSize >= QUEUE)) await sleep(20);
          if (closed || err) return;
          const data = await bytes(S[at]); if (closed || err) return;
          dec.decode(new EncodedVideoChunk({ type: S[at].key ? 'key' : 'delta', timestamp: S[at].us, data }));
        }
      }
      await dec.flush();
    }
    let run = null, over = false;
    const R = {
      count: want.length,
      /** 다음 장면 { frame, t } — 끝나면 null, 막히면 오류. 다 쓴 frame은 꼭 close() */
      async next() {
        if (closed || given >= want.length) return null;
        if (!run) { last = performance.now(); start(); run = pump().then(() => { over = true; ring(); }, e => { if (!closed) err = err || e; ring(); }); }
        let seen = performance.now();
        for (;;) {
          if (closed) return null;
          const at = ready.findIndex(f => idx(f) === want[given]);
          if (at >= 0) { const f = ready.splice(at, 1)[0]; const i = want[given++]; ring(); return { frame: f, t: S[i].t }; }
          if (err) throw err;
          if (over) throw new Error('missing frame');
          const now = performance.now();
          if (now - Math.max(last, seen) > WAIT) throw new Error('decode stalled');
          await sleep(250);
        }
      },
      close() { closed = true; ready.forEach(f => f.close()); ready = []; ring(); try { if (dec && dec.state !== 'closed') dec.close(); } catch (e) {} }
    };
    return R;
  }

  root.DaeseFrames = { open };
})(typeof window !== 'undefined' ? window : globalThis);
