/* Static "stem plane" of all 171 phrase pairs. No external libraries (Tableau extensions cannot load a CDN).
   Input rows: [{term1, term2, selected, n}]. Each pair is a dot on a tilted grid with a stem whose height is
   how far the vote split departs from 50/50. Callout numbers are computed from the data, never hardcoded. */
(function () {
  const GROUPS = [
    { name: 'High end', from: 1, to: 7, color: '#35d0bd' },
    { name: 'The muddy middle', from: 8, to: 12, color: '#f0a64a' },
    { name: 'Low end', from: 13, to: 19, color: '#8a9cff' },
  ];
  const gOf = (k) => GROUPS.findIndex((g) => k >= g.from && k <= g.to);
  const cv = document.getElementById('c'), ctx = cv.getContext('2d'), tip = document.getElementById('tip');
  let model = null, hit = [], secRects = [];
  const AGREE = 0.8;   // a pair counts as "participants agree" when 80%+ picked the same phrase as higher
  let focus = null, fitPending = false, V = { s: 1, tx: 0, ty: 0 }, VT = { s: 1, tx: 0, ty: 0 }, animT = null;
  const stage = cv.parentNode, rb = document.createElement('button');
  rb.textContent = '\u21BA Reset view';
  rb.style.cssText = 'position:absolute;top:3.5%;right:4%;display:none;z-index:6;background:#1b232b;color:#f1eee8;border:1px solid #5a6672;border-radius:18px;padding:8px 16px;font:600 13px "Helvetica Neue",Arial,sans-serif;cursor:pointer';
  stage.appendChild(rb);
  function setFocus(g) {
    focus = g; fitPending = true; rb.style.display = g === null ? 'none' : 'block';
    document.body.classList.toggle('zoomed', g !== null); draw();
  }
  rb.addEventListener('click', (e) => { e.stopPropagation(); setFocus(null); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && focus !== null) setFocus(null); });
  function animate() {
    const t0 = performance.now(), from = { ...V };
    cancelAnimationFrame(animT);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 450), e = 1 - Math.pow(1 - k, 3);
      V = { s: from.s + (VT.s - from.s) * e, tx: from.tx + (VT.tx - from.tx) * e, ty: from.ty + (VT.ty - from.ty) * e };
      draw(); if (k < 1) animT = requestAnimationFrame(step);
    };
    animT = requestAnimationFrame(step);
  }

  function build(rows) {
    const wins = {}, n = {}, terms = new Set();
    rows.forEach((r) => {
      terms.add(r.term1); terms.add(r.term2);
      const o = r.selected === r.term1 ? r.term2 : r.term1;
      wins[r.selected + '|' + o] = (wins[r.selected + '|' + o] || 0) + Number(r.n);
      const p = [r.term1, r.term2].sort().join('|');
      n[p] = (n[p] || 0) + Number(r.n);
    });
    const T = [...terms];
    const sh = (a, b) => (wins[a + '|' + b] || 0) / (n[[a, b].sort().join('|')] || 1);
    const mean = (a) => T.filter((b) => b !== a).reduce((s, b) => s + sh(a, b), 0) / (T.length - 1);
    T.sort((a, b) => mean(b) - mean(a));
    const cells = [];
    T.forEach((a, i) => T.forEach((b, j) => {
      if (i < j) cells.push({ i, j, a, b, share: sh(a, b), n: n[[a, b].sort().join('|')],
        mush: gOf(i + 1) === 1 && gOf(j + 1) === 1 });
    }));
    return { T, cells };
  }

  // text with **bold** segments, wrapped to maxW
  function rich(str, x, y, maxW, lh, size, color, align) {
    const words = []; str.split('**').forEach((seg, k) => seg.split(' ').forEach((w) => w && words.push({ w, b: k % 2 === 1 })));
    const lines = []; let cur = [], curW = 0;
    words.forEach((o) => {
      ctx.font = `${o.b ? '700 ' : ''}${size}px "Helvetica Neue", Arial, sans-serif`;
      const w = ctx.measureText(o.w + ' ').width;
      if (curW + w > maxW && cur.length) { lines.push({ cur, curW }); cur = []; curW = 0; }
      cur.push(o); curW += w;
    });
    lines.push({ cur, curW });
    lines.forEach((ln, k) => {
      let xx = align === 'center' ? x - ln.curW / 2 : x;
      ln.cur.forEach((o) => {
        ctx.font = `${o.b ? '700 ' : ''}${size}px "Helvetica Neue", Arial, sans-serif`;
        if (/^[,.:;)]/.test(o.w)) xx -= ctx.measureText(' ').width;
        ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.fillText(o.w, xx, y + k * lh); xx += ctx.measureText(o.w + ' ').width;
      });
    });
    return lines.length;
  }

  function leader(x0, y0, x1, y1) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.strokeStyle = '#7d858e'; ctx.lineWidth = 0.9; ctx.stroke();
  }

  function draw() {
    if (!model) return;
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.translate(V.tx, V.ty); ctx.scale(V.s, V.s);
    const { T, cells } = model, N = T.length;
    const GAP = 2.4, cw = Math.min(W * 0.0185, H * 0.038), O = { x: W * 0.265, y: H * 0.57 };
    const ex = [cw, cw * 0.09], ey = [cw * 0.42, -cw * 0.33], HS = H * 0.2;   // HS = px of stem per 100 pts of deviation
    const co = (k) => k + GAP * gOf(k + 1);   // section gap: pushes each group apart along both axes
    const raw = (u, v) => [O.x + v * ex[0] + u * ey[0], O.y + v * ex[1] + u * ey[1]];
    const ro = (i) => (N - 1 - i) + GAP * (2 - gOf(i + 1));   // rows run descending away from the viewer
    const pt = (i, j) => raw(ro(i), co(j));

    const dim = (c) => (focus !== null && gOf(c.j + 1) !== focus ? 0 : 1);
    // faint grid plane: every cell
    ctx.fillStyle = '#222b34';
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (focus !== null && gOf(j + 1) !== focus) continue;
      const [x, y] = pt(i, j); ctx.beginPath(); ctx.ellipse(x, y, cw * 0.4, cw * 0.15, 0, 0, 7); ctx.fill();
    }
    // muddy-middle patch on the plane
    const m = GROUPS[1], ra = ro(m.to - 1) - 0.5, rb = ro(m.from - 1) + 0.5, ca = co(m.from - 1) - 0.5, cb = co(m.to - 1) + 0.5;
    const q = [raw(ra, ca), raw(ra, cb), raw(rb, cb), raw(rb, ca)];
    ctx.beginPath(); q.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
    if (focus === null || focus === 1) { ctx.fillStyle = 'rgba(240,166,74,.10)'; ctx.fill(); ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(240,166,74,.75)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]); }

    // row labels along the left edge (muted, like the reference's month axis)
    ctx.font = `${Math.max(10, cw * 0.22)}px "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = 'right';
    const j0 = focus === null ? 0 : Math.max(0, GROUPS[focus].from - 1);   // first column of the visible slice
    T.forEach((t, i) => { const [x, y] = pt(i, j0); ctx.fillStyle = GROUPS[gOf(i + 1)].color; ctx.globalAlpha = 0.95; ctx.fillText(t, x - cw * 0.55, y + 4); ctx.globalAlpha = 1; });

    // stems, back rows first
    hit = [];
    const ordered = cells.slice().sort((p, q2) => p.i - q2.i || p.j - q2.j);
    ordered.forEach((c) => {
      const [x, y] = pt(c.i, c.j), h = Math.abs(c.share - 0.5) * 2 * HS;
      const col = c.mush ? 'rgba(240,166,74,.55)' : 'rgba(53,208,189,.32)';
      const agree = Math.max(c.share, 1 - c.share) >= AGREE;
      ctx.globalAlpha = dim(c);
      ctx.beginPath(); ctx.ellipse(x, y, cw * (agree ? 0.3 : 0.24), cw * (agree ? 0.12 : 0.1), 0, 0, 7);
      ctx.fillStyle = agree ? (c.mush ? '#8a6a3d' : '#2f6b64') : (c.mush ? '#a8712a' : '#1b8a7d');
      ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y - h, 2.2, 0, 7); ctx.fillStyle = col; ctx.fill();
      c.sx = x; c.sy = y; c.sh = h; hit.push(c); ctx.globalAlpha = 1;
    });
    // semi-transparent surface draped over the stem tops (only joins neighbouring pairs inside the same section block)
    const byIJ = {}; cells.forEach((c) => { byIJ[c.i + ',' + c.j] = c; });
    const blk = (c) => gOf(c.i + 1) * 3 + gOf(c.j + 1);
    const top2 = (c) => [c.sx, c.sy - c.sh];
    const quads = [];
    cells.forEach((c) => {
      const r = byIJ[c.i + ',' + (c.j + 1)], d = byIJ[(c.i + 1) + ',' + c.j], rd = byIJ[(c.i + 1) + ',' + (c.j + 1)];
      if (r && d && rd && blk(r) === blk(c) && blk(d) === blk(c) && blk(rd) === blk(c)) quads.push([c, r, rd, d]);
    });
    quads.sort((p, q2) => p[0].i - q2[0].i || p[0].j - q2[0].j);
    quads.forEach((qd) => {
      ctx.globalAlpha = dim(qd[0]);
      const hv = qd.reduce((s, c) => s + Math.abs(c.share - 0.5) * 2, 0) / 4, mu2 = qd[0].mush;
      ctx.beginPath(); qd.forEach((c, k) => { const p = top2(c); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath();
      ctx.fillStyle = mu2 ? `rgba(240,166,74,${0.16 + 0.22 * hv})` : `rgba(53,208,189,${0.10 + 0.22 * hv})`; ctx.fill();
      ctx.strokeStyle = mu2 ? 'rgba(255,208,140,.55)' : 'rgba(150,240,228,.35)'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.globalAlpha = 1;
    });

    // value labels for the muddy-middle pairs
    ctx.font = `600 ${Math.max(9, cw * 0.2)}px "Helvetica Neue", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd08c';
    cells.filter((c) => c.mush && dim(c) === 1).forEach((c) => ctx.fillText(Math.round(Math.max(c.share, 1 - c.share) * 100), c.sx, c.sy - c.sh - 7));

    // hanging column labels + group brackets
    const hang = H * 0.2;
    T.forEach((t, j) => {
      const [x, y] = pt(N - 1, j), g = GROUPS[gOf(j + 1)];
      ctx.globalAlpha = focus !== null && gOf(j + 1) !== focus ? 0 : 1;
      ctx.beginPath(); ctx.moveTo(x, y + cw * 0.2); ctx.lineTo(x, y + hang); ctx.strokeStyle = g.color; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.save(); ctx.translate(x - 4, y + hang - 8); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'left';
      ctx.font = `${Math.max(10, cw * 0.23)}px "Helvetica Neue", Arial, sans-serif`; ctx.fillStyle = '#b9bec4';
      ctx.fillText(t, 0, 0); ctx.restore(); ctx.globalAlpha = 1;
    });
    secRects = [];
    GROUPS.forEach((g, gi) => {
      ctx.globalAlpha = focus !== null && gi !== focus ? 0 : 1;
      const p0 = pt(N - 1, g.from - 1), p1 = pt(N - 1, g.to - 1), yy = hang + cw * 0.5;
      ctx.beginPath(); ctx.moveTo(p0[0] - cw * 0.3, p0[1] + yy); ctx.lineTo(p1[0] + cw * 0.3, p1[1] + yy); ctx.strokeStyle = g.color; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.font = `700 ${Math.max(14, cw * 0.4)}px "Helvetica Neue", Arial, sans-serif`; ctx.fillStyle = g.color; ctx.textAlign = 'center';
      ctx.fillText(g.name, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + yy + cw * 0.9); ctx.globalAlpha = 1;
      secRects.push({ g: gi, x0: p0[0] - cw, x1: p1[0] + cw, y0: Math.min(p0[1], p1[1]), y1: Math.max(p0[1], p1[1]) + yy + cw * 1.4 });
    });
    // fit the view to the focused section (cells in its columns, with stem tops and the bracket)
    if (fitPending) {
      fitPending = false;
      if (focus === null) VT = { s: 1, tx: 0, ty: 0 };
      else {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        cells.filter((c) => gOf(c.j + 1) === focus).forEach((c) => { x0 = Math.min(x0, c.sx); x1 = Math.max(x1, c.sx); y0 = Math.min(y0, c.sy - c.sh); y1 = Math.max(y1, c.sy); });
        const sr = secRects[focus]; x0 = Math.min(x0, sr.x0, pt(0, j0)[0] - cw * 4.2); x1 = Math.max(x1, sr.x1); y1 = Math.max(y1, sr.y1);
        const R = { x0: W * 0.07, x1: W * 0.93, y0: H * 0.17, y1: H * 0.9 };
        const sc = Math.min((R.x1 - R.x0) / (x1 - x0), (R.y1 - R.y0) / (y1 - y0), 2.6);
        VT = { s: sc, tx: (R.x0 + R.x1) / 2 - sc * (x0 + x1) / 2, ty: (R.y0 + R.y1) / 2 - sc * (y0 + y1) / 2 };
      }
      animate();
    }
    ctx.restore();

    // callouts from the data (hidden while zoomed)
    const share = (c) => Math.max(c.share, 1 - c.share), fs = Math.max(12, cw * 0.27), lh = fs * 1.35;
    const top = cells.reduce((p, c) => (share(c) > share(p) ? c : p));
    const flip = cells.filter((c) => c.mush).reduce((p, c) => (share(c) < share(p) ? c : p));
    const mu = cells.filter((c) => c.mush), mmax = Math.round(Math.max(...mu.map(share)) * 100);
    const avgOf = (arr) => arr.reduce((s, c) => s + share(c), 0) / arr.length;
    const cross = cells.filter((c) => !c.mush);
    const tx = top.sx, ty = top.sy - top.sh;
    const showCallouts = focus === null && V.s === 1;
    if (showCallouts) rich(`**${top.a}** vs **${top.b}**: ${Math.round(share(top) * 100)}% agree. The clearest pair of all.`, W * 0.64, H * 0.1, W * 0.2, lh, fs, '#e9e6df', 'left');
    if (showCallouts) leader(W * 0.64 + 6, H * 0.1 + lh * 1.9, tx, ty - 6);
    const fx = flip.sx, fy = flip.sy - flip.sh;
    if (showCallouts) rich(`**${flip.a}** vs **${flip.b}** splits ${Math.round(Math.max(flip.share, 1 - flip.share) * 100)}/${Math.round(Math.min(flip.share, 1 - flip.share) * 100)}: a coin flip.`, W * 0.72, H * 0.66, W * 0.19, lh, fs, '#e9e6df', 'left');
    if (showCallouts) leader(W * 0.72 - 8, H * 0.66 - fs * 0.4, fx + 4, fy + 4);
    if (showCallouts) rich(`Inside **the muddy middle**, agreement tops out at **${mmax}%** and averages **${Math.round(avgOf(mu) * 100)}%**. Everywhere else it averages **${Math.round(avgOf(cross) * 100)}%**.`, W * 0.72, H * 0.78, W * 0.19, lh, fs, '#e9e6df', 'left');

    if (focus !== null) {
      const fc = cells.filter((c) => gOf(c.j + 1) === focus), g = GROUPS[focus];
      rich(`**${g.name}**: ${fc.length} pairs against its ${g.to - g.from + 1} phrases, agreement averages **${Math.round(avgOf(fc) * 100)}%**. ${fc.filter((c) => share(c) >= AGREE).length} pairs reach ${Math.round(AGREE * 100)}%+.`, W * 0.06, H * 0.085, W * 0.5, lh, fs * 1.1, '#e9e6df', 'left');
    }
    // height key (dashed arrow)
    const ax = W * 0.9;
    ctx.beginPath(); ctx.setLineDash([6, 5]); ctx.moveTo(ax, H * 0.4); ctx.lineTo(ax, H * 0.19); ctx.strokeStyle = '#9ad07a'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(ax - 5, H * 0.19 + 9); ctx.lineTo(ax, H * 0.19); ctx.lineTo(ax + 5, H * 0.19 + 9); ctx.stroke();
    rich('Stem height = how far a pair’s vote split is from 50/50. Taller = more agreement on which phrase is higher.', ax + 14, H * 0.25, W * 0.065, lh * 0.95, Math.max(11, fs * 0.9), '#aab0b6', 'left');
    const lgy = H * 0.5; ctx.beginPath(); ctx.ellipse(ax + 6, lgy, 9, 4, 0, 0, 7); ctx.fillStyle = '#2f6b64'; ctx.fill();
    rich(`Larger base = ${Math.round(AGREE * 100)}%+ of people agree`, ax + 24, lgy + 4, W * 0.055, lh * 0.95, Math.max(11, fs * 0.9), '#aab0b6', 'left');
  }

  const nearest = (mx, my) => {
    let best = null, bd = 9;
    hit.forEach((c) => {
      if (focus !== null && gOf(c.j + 1) !== focus) return;
      const t = Math.max(0, Math.min(1, (c.sy - my) / (c.sh || 1))), d = Math.hypot(mx - c.sx, my - (c.sy - t * c.sh));
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  };
  const toWorld = (e) => { const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; return { r, mx, my, wx: (mx - V.tx) / V.s, wy: (my - V.ty) / V.s }; };
  const secAt = (wx, wy) => secRects.find((s2) => wx >= s2.x0 && wx <= s2.x1 && wy >= s2.y0 && wy <= s2.y1);
  cv.addEventListener('pointermove', (e) => {
    const { r, mx, my, wx, wy } = toWorld(e), best = nearest(wx, wy);
    cv.style.cursor = best || secAt(wx, wy) ? 'pointer' : 'default';
    if (!best) { tip.hidden = true; return; }
    const hi = best.share >= 0.5 ? best.a : best.b, lo = best.share >= 0.5 ? best.b : best.a, p = Math.max(best.share, 1 - best.share);
    tip.innerHTML = `<b>${hi}</b> vs <b>${lo}</b><br>${Math.round(p * 100)}% judged <i>${hi}</i> higher${p >= AGREE ? ' · agree' : ''}<br><span>${best.n} votes</span>`;
    tip.style.left = Math.min(mx + 14, r.width - 220) + 'px'; tip.style.top = my + 14 + 'px'; tip.hidden = false;
  });
  cv.addEventListener('click', (e) => {
    const { wx, wy } = toWorld(e), best = nearest(wx, wy), sec = secAt(wx, wy);
    if (best) setFocus(gOf(best.j + 1));
    else if (sec) setFocus(sec.g);
    else if (focus !== null) setFocus(null);
  });
  cv.addEventListener('pointerleave', () => { tip.hidden = true; });
  window.addEventListener('resize', () => { fitPending = focus !== null; V = { s: 1, tx: 0, ty: 0 }; draw(); });
  window.MM = { render(rows) { model = build(rows); draw(); } };
})();
