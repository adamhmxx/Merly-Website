/* Polaroid (mouse only): follows the cursor over a card and pops in. Scrolling moves it to the card now
   under the cursor, and scrolling within one card flips through that card's photos. */
const pol = $("#polaroid");
const polIn = pol.querySelector(".polaroid-in"), polImg = pol.querySelector("img");
const polPh = pol.querySelector(".polaroid-ph");
const PH_TINTS = ["#fbcfe8", "#bfdbfe", "#d9f99d", "#ddd6fe", "#fde047", "#6ee7b7", "#fb923c"];   // the site's own pastel palette
const canHover = matchMedia("(hover: hover)");
const FLIP_EVERY = 60;    // px of scrolling per photo
let polCard = null, polPhotos = [], polIdx = 0, scrollAcc = 0, lastScrollY = scrollY, mouse = null, polW = 0, polH = 0;
const photosOf = c => { try { return JSON.parse(c.dataset.photos || "[]"); } catch (e) { return []; } };
/* A card without photos shows a soft placeholder in its own colour, with its own icon, instead of a picture */
function fillPlaceholder(cardEl) {
  const badge = cardEl.querySelector(".badge");
  const idx = [...cardEl.parentElement.children].indexOf(cardEl);
  polPh.style.setProperty("--ph", (badge && badge.style.background) || PH_TINTS[(idx + 3) % PH_TINTS.length]);
  polPh.innerHTML = badge ? badge.innerHTML : "";
}
function pop() {
  pol.classList.remove("show"); void pol.offsetWidth;   // replay the springy scale-up
  polIn.style.setProperty("--r", ((Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 4)).toFixed(1) + "deg");
  pol.classList.add("show");
}
function showPolaroid(cardEl) {
  if (polCard !== cardEl) {
    polCard = cardEl;
    polPhotos = photosOf(cardEl);
    polIdx = 0; scrollAcc = 0;
    pol.classList.toggle("ph", !polPhotos.length);
    if (polPhotos.length) polImg.src = polPhotos[0]; else fillPlaceholder(cardEl);
    pop();
    polW = pol.offsetWidth; polH = pol.offsetHeight;   // fixed size: measure once per card, not on every move
  }
  pol.classList.add("show");
}
function nextPhoto() {
  if (polPhotos.length < 2) return;
  polIdx = (polIdx + 1) % polPhotos.length;
  polImg.src = polPhotos[polIdx];
  pop();
}
function hidePolaroid() { pol.classList.remove("show"); polCard = null; trail.card = null; }
function placePolaroid(x, y) {
  const w = polW, h = polH;
  let px = x + 28, py = y - h / 2;
  if (px + w > innerWidth - 12) px = x - w - 28;
  px = Math.max(12, Math.min(innerWidth - w - 12, px));
  py = Math.max(12, Math.min(innerHeight - h - 12, py));
  pol.style.setProperty("--x", px + "px");
  pol.style.setProperty("--y", py + "px");
}
/* Several photos on one card: instead of one polaroid, a trail of them is scattered along the cursor's path.
   Each pops in with the same springy scale, rests a moment, then pops out the same way (no fading). A small pool is recycled. */
const TRAIL_N = 4, TRAIL_GAP = 170, TRAIL_EVERY = 380, TRAIL_LIFE = 800;
const trail = { pool: [], n: -1, card: null, photos: [], idx: -1, lx: 0, ly: 0, t0: 0, z: 30, h: 0, w: 150, seen: new Set() };
function trailSpawn(x, y) {
  if (!trail.pool.length) for (let k = 0; k < TRAIL_N; k++) {
    const el = document.createElement("div");
    el.className = "polaroid trail"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<div class="polaroid-in"><img alt="" draggable="false"></div>';
    document.body.append(el);
    trail.pool.push({ el, inn: el.firstChild, img: el.querySelector("img"), t: 0 });
  }
  const p = trail.pool[trail.n = (trail.n + 1) % TRAIL_N];
  clearTimeout(p.t);
  p.el.classList.remove("show", "out", "cut");
  p.card = trail.card;
  p.img.src = trail.photos[trail.idx = (trail.idx + 1) % trail.photos.length];
  if (!trail.h) trail.h = p.el.offsetHeight || 168;
  const px = Math.max(12, Math.min(innerWidth - trail.w - 12, x - trail.w / 2 + (Math.random() - .5) * 28));
  const py = Math.max(12, Math.min(innerHeight - trail.h - 12, y - trail.h / 2 + (Math.random() - .5) * 28));
  p.el.style.setProperty("--x", px + "px"); p.el.style.setProperty("--y", py + "px");
  p.el.style.zIndex = ++trail.z;
  p.inn.style.setProperty("--r", ((Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 6)).toFixed(1) + "deg");
  void p.el.offsetWidth;   // replay the springy scale-up
  p.el.classList.add("show");
  p.t = setTimeout(() => p.el.classList.add("out"), TRAIL_LIFE);
  trail.lx = x; trail.ly = y; trail.t0 = performance.now();
}
function trailMove(x, y, c, photos) {
  if (trail.card !== c) {
    trail.card = c; trail.photos = photos; trail.idx = -1;
    photos.forEach(u => { if (!trail.seen.has(u)) { trail.seen.add(u); new Image().src = u; } });   // warm the cache so each one pops in complete
    trailSpawn(x, y); return;
  }
  if (Math.hypot(x - trail.lx, y - trail.ly) >= TRAIL_GAP && performance.now() - trail.t0 >= TRAIL_EVERY) trailSpawn(x, y);
}
/* Only the card most recently hovered may show photos: everything still on screen from any other card goes at once */
let lastPhotoCard = null;
function cutOthers(c, photos) {
  trail.pool.forEach(p => {
    if (p.card === c || !p.el.classList.contains("show")) return;
    clearTimeout(p.t); p.card = null;
    p.el.classList.add("cut"); p.el.classList.remove("show", "out");
  });
  // the single polaroid is reused by the next single-photo card, so it only has to go when a multi-photo card takes over
  if (photos.length > 1) {
    pol.classList.add("cut"); pol.classList.remove("show"); polCard = null;
    void pol.offsetWidth; pol.classList.remove("cut");
  }
}
function updateAt(x, y, target) {
  const c = target && target.closest ? target.closest(".card[data-photos]") : null;
  if (!c) { if (polCard) hidePolaroid(); trail.card = null; return; }
  const photos = c._photos || (c._photos = photosOf(c));
  if (c !== lastPhotoCard) { cutOthers(c, photos); lastPhotoCard = c; }
  if (photos.length > 1) {
    if (polCard) { pol.classList.remove("show"); polCard = null; }
    trailMove(x, y, c, photos); return;
  }
  trail.card = null;
  const fresh = polCard !== c;
  showPolaroid(c);
  if (fresh) pol.style.transition = "none";   // appear at the cursor, then glide after it
  placePolaroid(x, y);
  if (fresh) requestAnimationFrame(() => { pol.style.transition = ""; });
}
let polRaf = 0, polTarget = null;
document.addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse") return;
  mouse = { x: e.clientX, y: e.clientY }; polTarget = e.target;
  if (!polRaf) polRaf = requestAnimationFrame(() => { polRaf = 0; if (mouse) updateAt(mouse.x, mouse.y, polTarget); });   // coalesce bursts of events into one update per frame
}, { passive: true });
document.documentElement.addEventListener("mouseleave", () => { mouse = null; hidePolaroid(); });
window.addEventListener("scroll", () => {
  const dy = Math.abs(scrollY - lastScrollY); lastScrollY = scrollY;
  if (!canHover.matches) { hidePolaroid(); return; }
  if (!mouse) return;
  const before = polCard;
  updateAt(mouse.x, mouse.y, document.elementFromPoint(mouse.x, mouse.y));
  if (polCard && polCard === before) {
    scrollAcc += dy;
    if (scrollAcc >= FLIP_EVERY) { scrollAcc = 0; nextPhoto(); }
  }
}, { passive: true });
