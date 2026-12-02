/* Chip physics (Matter.js): drag and throw across the full width of the screen.
   Without the library the chips stay as a wrapped row. */
let phys = null;
function stopPhys() {
  if (!phys) return;
  phys.abort.abort();
  phys.io && phys.io.disconnect();
  phys.ro && phys.ro.disconnect();
  Matter.Runner.stop(phys.runner);
  Matter.Composite.clear(phys.engine.world, false);
  Matter.Engine.clear(phys.engine);
  phys = null;
}
function startPhys(keep) {
  // a restart for new words keeps every chip where it was; any other restart lays them out afresh
  const prev = keep && phys ? phys.items.map(it => ({ x: it.b.position.x, y: it.b.position.y, a: it.b.angle })) : null;
  stopPhys();
  const box = $("#chips");
  if (!box || !window.Matter) return;
  box.classList.add("phys");
  const W = box.clientWidth, H = box.clientHeight;
  if (!W || !H) return;
  const { Engine, Runner, Bodies, Body, Composite, Constraint, Events, Sleeping, Vector } = Matter;
  // More solver iterations and sleeping keep resting stacks still instead of jittering
  const engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8, constraintIterations: 4 });
  const wall = 400;   // thick walls so fast throws cannot tunnel through
  // The ceiling is not the top edge of the chip box: chips can be thrown up over the page, as far as the top of the
  // screen when the page is scrolled to the bottom (or the top of the page, if that is closer)
  const up = Math.max(0, Math.round(Math.min(box.getBoundingClientRect().top + scrollY, innerHeight - H)));
  Composite.add(engine.world, [
    Bodies.rectangle(W / 2, H + wall / 2, W + wall * 2, wall, { isStatic: true, friction: 0.8 }),
    Bodies.rectangle(W / 2, -up - wall / 2, W + wall * 2, wall, { isStatic: true }),
    Bodies.rectangle(-wall / 2, (H - up) / 2, wall, H + up + wall * 2, { isStatic: true }),
    Bodies.rectangle(W + wall / 2, (H - up) / 2, wall, H + up + wall * 2, { isStatic: true })
  ]);
  // The page's own components are solid: chips bounce off them and move freely everywhere else. Positions are kept
  // relative to the chip box, so scrolling never moves them; they are rebuilt whenever the page changes size.
  const obst = [], OBST = 0x0002;
  const syncObstacles = () => {
    Composite.remove(engine.world, obst); obst.length = 0;
    const br = box.getBoundingClientRect();
    document.querySelectorAll(".lang, .photo, .hello, .headline, .sub, .social a, .cv h2, .card").forEach(el => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      let x = r.left - br.left, y = r.top - br.top, w = r.width, h = r.height;
      if (y + h < -up || y > H || x + w < 0 || x > W) return;
      if (h < 36) { y -= (36 - h) / 2; h = 36; }   // never thinner than a fast chip's step, so nothing slips through
      obst.push(Bodies.rectangle(x + w / 2, y + h / 2, w, h, { isStatic: true, collisionFilter: { category: OBST }, restitution: 0.55, friction: 0.3, chamfer: { radius: Math.min(20, h / 2 - 1, w / 2 - 1) } }));
    });
    Composite.add(engine.world, obst);
  };
  syncObstacles();

  // Lay the chips out as in the design, centred in a 680px column; on narrow screens drop them in a loose stack
  const colW = Math.min(W, 680), colX = (W - colW) / 2, narrow = W < 560;
  const items = [...box.querySelectorAll(".chip")].map((el, i) => {
    const w = el.offsetWidth, h = el.offsetHeight, s = CHIP_STYLE[i] || { x: 5 + Math.random() * 70, y: 5 + Math.random() * 30, a: (Math.random() - 0.5) * 30 };
    let x = colX + (s.x / 100) * colW + w / 2, y = (s.y / 100) * H + h / 2;
    if (narrow) { x = W / 2 + (Math.random() - 0.5) * (W - w) * 0.6; y = h / 2 + 4 + i * (h * 0.45); }
    if (prev && prev[i]) { x = prev[i].x; y = prev[i].y; }
    x = Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, x));
    y = Math.min(H - h / 2 - 2, Math.max(h / 2 + 2 - (prev ? up : 0), y));
    const b = Bodies.rectangle(x, y, w, h, {
      chamfer: { radius: h / 2 - 1 },
      restitution: 0.2, friction: 0.6, frictionStatic: 0.9, frictionAir: 0.015, slop: 0.02,
      angle: prev && prev[i] ? prev[i].a : (s.a * Math.PI) / 180
    });
    return { el, b, w, h, still: 0, ghost: false };
  });
  Composite.add(engine.world, items.map(it => it.b));

  // Safety net: cap speed so nothing tunnels, and put back anything that still escaped the frame
  const MAX_V = 34;
  Events.on(engine, "beforeUpdate", () => {
    // The pull point stays within a short reach of the chip (the solver runs several passes a step), so a far-away pointer drags it along firmly
    // instead of yanking it through whatever is in the way
    if (drag) {
      // measured from the point that is held (not the chip's centre), so a chip held by its end stays under the pointer
      const b = drag.it.b, gx = b.position.x + drag.c.pointB.x, gy = b.position.y + drag.c.pointB.y;
      const t = drag.target, dx = t.x - gx, dy = t.y - gy, d = Math.hypot(dx, dy), k = d > 40 ? 40 / d : 1;
      drag.c.pointA = { x: gx + dx * k, y: gy + dy * k };
    }
    items.forEach(it => {
      const { b, w, h } = it;
      const v = b.velocity, sp = Math.hypot(v.x, v.y);
      if (sp > MAX_V) Body.setVelocity(b, { x: (v.x / sp) * MAX_V, y: (v.y / sp) * MAX_V });
      // A chip that has come to rest on a page component (above the chip box) slips through it after a moment
      // and falls back to the pile, so chips never pile up over the content
      if (it.ghost) { if (b.bounds.min.y > -20) { it.ghost = false; b.collisionFilter.mask = -1; } }
      else if (b.position.y < 0 && !(drag && drag.it === it) && sp < 0.6) {
        if (++it.still > 40) { it.ghost = true; it.still = 0; b.collisionFilter.mask = ~OBST; Sleeping.set(b, false); }
      } else it.still = 0;
      const r = Math.max(w, h) / 2;
      const { x, y } = b.position;
      if (x < -r || x > W + r || y < -up - r || y > H + r) {
        Body.setPosition(b, { x: Math.min(W - w / 2, Math.max(w / 2, x)), y: Math.min(H - h / 2, Math.max(h / 2, y)) });
        Body.setVelocity(b, { x: 0, y: 0 });
        Body.setAngularVelocity(b, 0);
      }
    });
  });

  // Pointer dragging (mouse and touch): pin the grabbed point of a chip to the pointer with a springy constraint
  const abort = new AbortController();
  const on = { signal: abort.signal };
  let drag = null, hold = null;
  const toLocal = e => {
    const r = box.getBoundingClientRect();
    // keep the pull point inside the frame so a chip pressed against an edge does not shake
    return { x: Math.min(W - 1, Math.max(1, e.clientX - r.left)), y: Math.min(H - 1, Math.max(1 - up, e.clientY - r.top)) };
  };
  const endDrag = id => {
    if (!drag || (id !== undefined && drag.id !== id)) return;
    Composite.remove(engine.world, drag.c);
    drag.it.el.classList.remove("dragging");
    drag = null;
  };
  const grab = (it, e) => {
    if (!phys || phys.engine !== engine) return;   // a hold that outlived a restart
    phys.wake();
    const pt = toLocal(e);
    Sleeping.set(it.b, false);
    const c = Constraint.create({ pointA: pt, bodyB: it.b, pointB: Vector.sub(pt, it.b.position), stiffness: 0.5, damping: 0.12, length: 0 });
    Composite.add(engine.world, c);
    drag = { c, it, id: e.pointerId, target: pt };
    it.el.classList.add("dragging");
    try { it.el.setPointerCapture(e.pointerId); } catch (err) {}
    if (e.pointerType === "touch" && navigator.vibrate) try { navigator.vibrate(8); } catch (err) {}
  };
  const dropHold = id => { if (hold && (id === undefined || hold.id === id)) { clearTimeout(hold.t); hold = null; } };
  items.forEach(it => {
    it.el.addEventListener("pointerdown", e => {
      if (e.button !== undefined && e.button > 0) return;
      if (drag || hold) return;
      if (e.pointerType !== "touch") { e.preventDefault(); grab(it, e); return; }
      // Touch: a quick up/down swipe scrolls the page as usual (chips cover much of the bottom of the screen);
      // resting the finger a moment, or moving sideways, picks the chip up
      const h = { it, id: e.pointerId, x: e.clientX, y: e.clientY, last: e };
      h.t = setTimeout(() => { if (hold === h) { hold = null; grab(h.it, h.last); } }, 170);
      hold = h;
    }, on);
    it.el.addEventListener("pointermove", e => {
      if (hold && hold.id === e.pointerId) {
        hold.last = e;
        const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
        if (Math.hypot(dx, dy) > 8) { const h = hold; dropHold(); if (Math.abs(dx) > Math.abs(dy)) grab(h.it, e); }
        return;
      }
      if (drag && drag.id === e.pointerId) {
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];   // the newest sample, not the frame-old one
        drag.target = toLocal(evs.length ? evs[evs.length - 1] : e);
        Sleeping.set(it.b, false);
      }
    }, on);
    // once a chip is held, the finger moves the chip, not the page
    it.el.addEventListener("touchmove", e => { if (drag && drag.it === it) e.preventDefault(); }, { passive: false, signal: abort.signal });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(t => it.el.addEventListener(t, e => { dropHold(e.pointerId); endDrag(e.pointerId); }, on));
  });
  window.addEventListener("blur", () => { dropHold(); endDrag(); }, on);

  // Write transforms only for chips that moved; stop the engine once every chip has come to rest
  const draw = all => items.forEach(it => {
    if (!all && it.b.isSleeping) return;
    const { x, y } = it.b.position;
    it.el.style.transform = `translate(${(x - it.w / 2).toFixed(2)}px, ${(y - it.h / 2).toFixed(2)}px) rotate(${it.b.angle.toFixed(4)}rad)`;
  });
  draw(true);
  const runner = Runner.create();
  const wake = () => { if (phys && !phys.running) { Runner.run(runner, engine); phys.running = true; } };
  Events.on(engine, "afterUpdate", () => {
    draw(false);
    if (!drag && items.every(it => it.b.isSleeping && !it.ghost && it.b.position.y >= 0)) { Runner.stop(runner); phys.running = false; }
  });
  Runner.run(runner, engine);
  phys = { engine, runner, abort, items, running: true, wake };
  const page = $(".page");
  if (page && "ResizeObserver" in window) {
    let raf = 0;
    phys.ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (phys) { syncObstacles(); wake(); } }); });
    phys.ro.observe(page);
  }

  // Pause the simulation while the chips are off screen
  if ("IntersectionObserver" in window) {
    phys.io = new IntersectionObserver(([en]) => {
      if (!phys) return;
      if (en.isIntersecting && !phys.running && !items.every(it => it.b.isSleeping)) { Runner.run(runner, engine); phys.running = true; }
      else if (!en.isIntersecting && phys.running && !drag) { Runner.stop(runner); phys.running = false; }
    });
    phys.io.observe(box);
  }
}
// Restart only if web fonts changed the chip sizes after the first layout (avoids a second drop)
function remeasurePhys() {
  if (!phys) { startPhys(); return; }
  if (phys.items.some(it => Math.abs(it.el.offsetWidth - it.w) > 1 || Math.abs(it.el.offsetHeight - it.h) > 1)) startPhys();
}
