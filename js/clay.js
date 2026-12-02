/* ---------- Clay surface ----------
   Like a fingertip dragged through soft clay: the cursor carves a groove of even width and depth,
   pushing a low rounded rim up along its sides. The groove holds its shape for a moment, then
   eases back flat. Only the dented area is computed, and only the page blocks it touches bend
   (an SVG displacement filter); a soft light/shadow layer comes from the same surface. */
const CLAY = {
  radius: 64,     // half-width of the groove, px
  depth: 17,       // how far content bends inside the groove, px
  rim: 0.18,       // height of the pushed-up rim, relative to groove depth
  press: 1.21,      // deeper while the mouse button is held
  hold: 0.12,      // seconds the groove keeps its full shape
  fade: 1.1,       // seconds it then takes to settle back flat, gliding in and out
  follow: 0.3,     // lag of the fingertip behind the cursor (0 = none)
  shadow: 0.21, highlight: 0.21, light: 130,    // lighting strength and direction (deg)
  grain: 0.2,      // strength of the fine clay grain on the page (0 = none)
  cell: 6          // px per simulation cell: smaller is smoother but heavier
};
(() => {
  $(".clay-grain").style.opacity = CLAY.grain;   // the grain shows on every device
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!finePointer || REDUCED.matches) return;   // nothing to run on touch screens
  // Safari draws SVG displacement on HTML unreliably: keep its light and shadow, skip the bending
  const warp = !/^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
  const SVGNS = "http://www.w3.org/2000/svg";
  const defs = $("#clay-defs");
  const lightCv = $(".clay-light"), lctx = lightCv.getContext("2d");
  const mapCv = document.createElement("canvas"), mctx = mapCv.getContext("2d");
  const BLOCKS = ".intro, .cv h2, .card";   // not the photo (photos never bend), nor anything clickable
  // Anything you can click, toggle or drag stays clear of the clay
  const CLICKABLE = "a, button, [role=switch], .chip, input, select, textarea, summary, label";
  const C = CLAY.cell, R = CLAY.radius / C, REACH = R * 1.5;
  const HOLD = CLAY.hold * 1000, FADE = CLAY.fade * 1000, LIFE = HOLD + FADE;
  const la = CLAY.light * Math.PI / 180, LX = Math.cos(la), LY = Math.sin(la), GAIN = R * 0.55;

  let W = 0, H = 0, g, gT, r, rT, hh, tmp, b, mask, mapImg, lightImg;
  let x0 = 1, x1 = 0, y0 = 1, y1 = 0, drawn = null;           // live cells (inclusive), and the pixels drawn last frame
  let px = null, py = null, tx = null, ty = null, inside = false, pressing = false;
  let blend = 1;   // strength of the bend (1 = full depth), eased to 0 in the last moments of settling
  let raf = 0, lastMap = 0, mapDirty = false, mapUrl = "", lastScroll = scrollY, carry = 0;

  function resize() {
    W = Math.ceil(innerWidth / C) + 2; H = Math.ceil(innerHeight / C) + 2;
    const n = W * H;
    g = new Float32Array(n); gT = new Float64Array(n); r = new Float32Array(n); rT = new Float64Array(n);
    hh = new Float32Array(n); tmp = new Float32Array(n); b = new Float32Array(n); mask = new Float32Array(n);
    mapCv.width = lightCv.width = W; mapCv.height = lightCv.height = H;
    mapImg = mctx.createImageData(W, H); lightImg = lctx.createImageData(W, H);
    for (let p = 0; p < n * 4; p += 4) { mapImg.data[p] = mapImg.data[p + 1] = mapImg.data[p + 2] = 128; mapImg.data[p + 3] = 0; }
    mctx.putImageData(mapImg, 0, 0);
    x0 = 1; x1 = 0; drawn = null; mapUrl = ""; mapDirty = true;
    Object.assign(lightCv.style, { left: -C + "px", top: -C + "px", width: W * C + "px", height: H * C + "px" });
  }
  const empty = () => x0 > x1;
  // How much of a mark made at time t0 is still there at `now`: full during a short hold, then it settles
  // back like soft clay, starting and landing with no jolt (smootherstep: flat speed and acceleration at both ends)
  const keep = (now, t0) => {
    const a = now - t0 - HOLD;
    if (a <= 0) return 1;
    if (a >= FADE) return 0;
    const u = 1 - a / FADE;
    return u * u * u * (u * (u * 6 - 15) + 10);
  };

  // Press the fingertip at screen point (x, y): carve the groove, raise the rim where the clay is still flat
  function press(x, y, now, s) {
    const cx = x / C + 0.5, cy = y / C + 0.5;
    const i0 = Math.max(2, Math.floor(cx - REACH)), i1 = Math.min(W - 3, Math.ceil(cx + REACH));
    const j0 = Math.max(2, Math.floor(cy - REACH)), j1 = Math.min(H - 3, Math.ceil(cy + REACH));
    if (i0 > i1 || j0 > j1) return;
    for (let j = j0; j <= j1; j++) {
      const dy = (j - cy) / R;
      for (let i = i0; i <= i1; i++) {
        const dx = (i - cx) / R, d = Math.sqrt(dx * dx + dy * dy);
        if (d >= 1.5) continue;
        const k = j * W + i;
        const gNow = g[k] * keep(now, gT[k]);
        if (d < 1) {
          const q = 1 - d * d, depth = s * q * q;            // smooth bowl, flat at its edge
          if (depth >= gNow) { g[k] = depth; gT[k] = now; }
          if (depth > 0.2) { r[k] = 0; rT[k] = 0; }          // the fingertip flattens any rim it crosses
        }
        if (d > 0.75 && gNow < 0.15) {                       // rim only forms on untouched clay
          const u = (d - 1.12) / 0.38;
          if (u > -1 && u < 1) {
            const w = 1 - u * u, rim = CLAY.rim * s * w * w, rNow = r[k] * keep(now, rT[k]);
            if (rim >= rNow) { r[k] = rim; rT[k] = now; }
          }
        }
      }
    }
    if (empty()) { x0 = i0; x1 = i1; y0 = j0; y1 = j1; }
    else { x0 = Math.min(x0, i0); x1 = Math.max(x1, i1); y0 = Math.min(y0, j0); y1 = Math.max(y1, j1); }
  }
  // Keep marks attached to the content while the page scrolls
  function shift(n) {
    if (empty()) return;
    hh.fill(0);
    if (Math.abs(n) >= H) { g.fill(0); r.fill(0); x0 = 1; x1 = 0; return; }
    for (const a of [g, gT, r, rT]) {
      if (n > 0) { a.copyWithin(0, n * W); a.fill(0, (H - n) * W); }
      else { a.copyWithin(-n * W, 0, (H + n) * W); a.fill(0, 0, -n * W); }
    }
    y0 = Math.max(2, y0 - n); y1 = Math.min(H - 3, y1 - n);
    if (y0 > y1) x1 = x0 - 1;
  }

  // Cells covered by a clickable element (1 inside, fading to 0 over about 12px around it)
  function maskOut(i0, i1, j0, j1) {
    for (let j = j0; j <= j1; j++) mask.fill(0, j * W + i0, j * W + i1 + 1);
    const L = i0 * C - C, R2 = (i1 + 1) * C - C, T = j0 * C - C, B = (j1 + 1) * C - C;   // area in screen px
    for (const el of document.querySelectorAll(CLICKABLE)) {
      const q = el.getBoundingClientRect();
      if (!q.width || q.right < L - 12 || q.left > R2 + 12 || q.bottom < T - 12 || q.top > B + 12) continue;
      const rad = Math.min(q.width, q.height) / 2 * (el.matches(".chip, .switch, .social a") ? 1 : 0.3);   // pills and round buttons
      for (let j = j0; j <= j1; j++) {
        const y = (j - 1) * C + C / 2;
        for (let i = i0; i <= i1; i++) {
          const x = (i - 1) * C + C / 2;
          const dx = Math.max(q.left + rad - x, 0, x - (q.right - rad)), dy = Math.max(q.top + rad - y, 0, y - (q.bottom - rad));
          const d = Math.hypot(dx, dy) - rad;
          const m = d <= 0 ? 1 : d >= 12 ? 0 : 1 - d / 12;
          const k = j * W + i;
          if (m > mask[k]) mask[k] = m;
        }
      }
    }
  }
  // One pooled SVG filter per bent block; every block reads the same screen-sized map at its own offset
  const pool = [], used = new Map();
  function makeFilter(n) {
    const el = (tag, attrs) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const f = el("filter", { id: "clay-f" + n, x: 0, y: 0, width: "100%", height: "100%", "color-interpolation-filters": "sRGB", primitiveUnits: "userSpaceOnUse" });
    const img = el("feImage", { preserveAspectRatio: "none", result: "dent", width: W * C, height: H * C });
    // The bend fades by lowering the displacement itself (see blend). There is only ever one picture, never a bent
    // copy blended over an unbent one, so nothing doubles up or shifts as the clay settles; and at a scale of 0 the
    // output is pixel-identical to the element, so taking the filter off changes nothing on screen
    const disp = el("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale: CLAY.depth, xChannelSelector: "R", yChannelSelector: "G" });
    f.append(el("feFlood", { "flood-color": "rgb(128,128,128)", result: "flat" }), img,
      el("feComposite", { in: "dent", in2: "flat", operator: "over", result: "map" }), disp);
    defs.append(f);
    return { id: "clay-f" + n, img, disp, k: 1, free: true, href: "", x: "", y: "", w: W };
  }
  const set = (slot, key, val) => { if (slot[key] !== val) { slot.img.setAttribute(key, val); slot[key] = val; } };
  function release(el) { const s = used.get(el); if (!s) return; el.style.filter = ""; s.free = true; used.delete(el); }
  function releaseAll() { used.forEach((s, el) => { el.style.filter = ""; s.free = true; }); used.clear(); }
  let blocks = [], blocksGen = -1;
  function bend(left, top, right, bottom) {
    if (blocksGen !== renderGen) { blocks = [...document.querySelectorAll(BLOCKS)]; blocksGen = renderGen; }
    // read every rect first, then write: one layout per frame instead of one per newly bent block
    const hits = [], rects = [];
    for (const el of blocks) {
      const q = el.getBoundingClientRect();
      if (q.right < left || q.left > right || q.bottom < top || q.top > bottom || !q.width) continue;
      hits.push(el); rects.push(q);
    }
    const hit = new Set(hits);
    hits.forEach((el, n) => {
      const q = rects[n];
      let s = used.get(el);
      if (!s) {
        s = pool.find(p => p.free) || pool[pool.push(makeFilter(pool.length)) - 1];
        s.free = false; used.set(el, s);
        el.style.filter = `url(#${s.id})`;
      }
      if (s.w !== W) { s.img.setAttribute("width", W * C); s.img.setAttribute("height", H * C); s.w = W; }
      if (s.k !== blend) { s.disp.setAttribute("scale", (CLAY.depth * blend).toFixed(3)); s.k = blend; }
      set(s, "href", mapUrl);
      set(s, "x", (-q.left - C).toFixed(1));
      set(s, "y", (-q.top - C).toFixed(1));
    });
    used.forEach((s, el) => { if (!hit.has(el)) release(el); });
  }

  function frame(now) {
    raf = 0;
    const scrolled = scrollY !== lastScroll;
    carry += scrollY - lastScroll; lastScroll = scrollY;
    const rows = Math.trunc(carry / C);
    if (rows) { shift(rows); carry -= rows * C; }

    // 1. the fingertip trails the cursor slightly and presses its whole path
    let moving = false;
    if (inside && tx != null) {
      if (px == null) { px = tx; py = ty; }
      const k = 1 - CLAY.follow, qx = px + (tx - px) * k, qy = py + (ty - py) * k;
      const dist = Math.hypot(qx - px, qy - py);
      if (dist > 0.25) {
        moving = true;
        const s = pressing ? CLAY.press : 1, n = Math.ceil(dist / Math.max(2, CLAY.radius * 0.12));
        for (let m = 1; m <= n; m++) press(px + (qx - px) * m / n, py + (qy - py) * m / n, now, s);
      }
      px = qx; py = qy;
    }

    // 2. surface height = rim - groove, as it is now; shrink the live box to what is left
    let has = false, changed = rows !== 0 || moving || (phys && phys.running);   // chips can move under a fading groove
    if (!empty()) {
      let nx0 = W, nx1 = -1, ny0 = H, ny1 = -1, peak = 0;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const k = j * W + i;
        if (g[k] === 0 && r[k] === 0) { if (hh[k] !== 0) { hh[k] = 0; changed = true; } continue; }
        const gv = g[k] && now - gT[k] < LIFE ? g[k] * keep(now, gT[k]) : 0;
        const rv = r[k] && now - rT[k] < LIFE ? r[k] * keep(now, rT[k]) : 0;
        if (!gv) g[k] = 0;
        if (!rv) r[k] = 0;
        const nv = rv - gv;
        if (nv !== hh[k]) { hh[k] = nv; changed = true; }
        if (nv > peak) peak = nv; else if (-nv > peak) peak = -nv;
        if (gv || rv) { if (i < nx0) nx0 = i; if (i > nx1) nx1 = i; if (j < ny0) ny0 = j; if (j > ny1) ny1 = j; }
      }
      if (nx1 < 0) x1 = x0 - 1; else { x0 = nx0; x1 = nx1; y0 = ny0; y1 = ny1; has = true; }
      const u = Math.min(1, peak / 0.15);
      blend = Math.round(u * u * (3 - 2 * u) * 400) / 400;   // fine steps: each moves content by under 0.05px
    }

    // 3. soften the surface and turn its slope into displacement and light, only where it changed
    if (changed && (has || drawn)) {
      let rx0, rx1, ry0, ry1;
      if (has) { rx0 = Math.max(1, x0 - 5); rx1 = Math.min(W - 2, x1 + 5); ry0 = Math.max(1, y0 - 5); ry1 = Math.min(H - 2, y1 + 5); }
      if (drawn) {
        if (!has) [rx0, rx1, ry0, ry1] = drawn;
        else { rx0 = Math.min(rx0, drawn[0]); rx1 = Math.max(rx1, drawn[1]); ry0 = Math.min(ry0, drawn[2]); ry1 = Math.max(ry1, drawn[3]); }
      }
      for (let j = ry0 - 1; j <= ry1 + 1; j++) for (let i = rx0; i <= rx1; i++) {
        const k = j * W + i;
        tmp[k] = (hh[k - 1] + 2 * hh[k] + hh[k + 1]) * 0.25;
      }
      for (let j = ry0; j <= ry1; j++) for (let i = rx0; i <= rx1; i++) { const k = j * W + i; b[k] = (tmp[k - W] + 2 * tmp[k] + tmp[k + W]) * 0.25; }
      // a second soft pass keeps the finer grid as silky as the coarse one was: no facets in the bend or the light
      for (let j = ry0; j <= ry1; j++) for (let i = rx0 + 1; i < rx1; i++) { const k = j * W + i; tmp[k] = (b[k - 1] + 2 * b[k] + b[k + 1]) * 0.25; }
      for (let j = ry0 + 1; j < ry1; j++) for (let i = rx0 + 1; i < rx1; i++) { const k = j * W + i; b[k] = (tmp[k - W] + 2 * tmp[k] + tmp[k + W]) * 0.25; }
      const md = mapImg.data, ld = lightImg.data, sh = CLAY.shadow, hl = CLAY.highlight;
      maskOut(rx0, rx1, ry0, ry1);
      for (let j = ry0; j <= ry1; j++) for (let i = rx0; i <= rx1; i++) {
        const k = j * W + i, p = k * 4;
        const inner = has && i > rx0 && i < rx1 && j > ry0 && j < ry1;
        const gx = inner ? (b[k + 1] - b[k - 1]) * 0.5 * GAIN : 0, gy = inner ? (b[k + W] - b[k - W]) * 0.5 * GAIN : 0;
        md[p] = 128 + 127 * gx / Math.sqrt(1 + gx * gx);
        md[p + 1] = 128 + 127 * gy / Math.sqrt(1 + gy * gy);
        const facing = -(gx * LX + gy * LY);                 // + faces the light, - faces away
        const keepK = 1 - mask[k];
        if (keepK < 1) { md[p] = 128 + (md[p] - 128) * keepK; md[p + 1] = 128 + (md[p + 1] - 128) * keepK; }
        // where nothing is displaced the map stays transparent and the filter's exact neutral grey shows through,
        // so how a browser colour-manages the map image can never nudge undented content
        md[p + 3] = Math.round(md[p]) === 128 && Math.round(md[p + 1]) === 128 ? 0 : 255;
        const net = (inner ? Math.max(0, facing) * hl - Math.max(0, -facing) * sh * 0.8 + Math.min(0, b[k]) * 0.25 * sh : 0) * keepK;
        if (net >= 0) { ld[p] = 255; ld[p + 1] = 250; ld[p + 2] = 240; ld[p + 3] = Math.min(150, net * 210); }
        else { ld[p] = 62; ld[p + 1] = 34; ld[p + 2] = 20; ld[p + 3] = Math.min(110, -net * 160); }
      }
      const w = rx1 - rx0 + 1, h = ry1 - ry0 + 1;
      lctx.putImageData(lightImg, 0, 0, rx0, ry0, w, h);
      mctx.putImageData(mapImg, 0, 0, rx0, ry0, w, h);
      mapDirty = true;
      drawn = has ? [Math.max(1, x0 - 5), Math.min(W - 2, x1 + 5), Math.max(1, y0 - 5), Math.min(H - 2, y1 + 5)] : null;
    }
    lightCv.style.opacity = has ? "1" : "0";

    // 4. bend only the blocks under the marks; the map is re-encoded at most ~30 times a second
    if (warp && has) {
      let fresh = false;
      // full frame rate while it settles, so the return glides
      if (mapDirty && now - lastMap > (moving ? 32 : 15)) { mapUrl = mapCv.toDataURL(); lastMap = now; mapDirty = false; fresh = true; }
      let stale = false;
      for (const s of used.values()) if (s.k !== blend) { stale = true; break; }
      if (mapUrl && (fresh || scrolled || rows || stale)) bend((x0 - 2) * C, (y0 - 2) * C, (x1 + 1) * C, (y1 + 1) * C);
    } else if (used.size) releaseAll();

    if (has || moving) raf = requestAnimationFrame(frame);    // stops by itself once the clay is flat and the cursor still
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const leave = () => { inside = false; pressing = false; px = null; kick(); };
  document.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    // over anything clickable the fingertip lifts, and the groove eases away by itself
    if (e.target.closest && e.target.closest(CLICKABLE)) { if (inside) { inside = false; px = null; kick(); } return; }
    if (!inside) px = null;
    inside = true; tx = e.clientX; ty = e.clientY; kick();
  }, { passive: true });
  document.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") { pressing = true; kick(); } });
  document.addEventListener("pointerup", () => { pressing = false; });
  document.documentElement.addEventListener("mouseleave", leave);
  window.addEventListener("blur", leave);
  window.addEventListener("scroll", () => { if (!empty() || drawn) kick(); }, { passive: true });
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { releaseAll(); resize(); }, 150); });
  resize();
})();
