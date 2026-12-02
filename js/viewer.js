/* ---------- Photo viewer (touch screens) ----------
   Tapping a card's photo stack lifts the top photo out of the stack and grows it to 80% of the screen width;
   swipe sideways to change photo. Swipe down, tap outside the photo, press Back or the close button to leave:
   the photo shrinks back into its place in the stack. Photos only, no captions. */
const viewer = $("#viewer"), vTrack = $("#viewer-track"), vDots = $("#viewer-dots");
const vClose = viewer.querySelector(".viewer-close");
const MORPH_IN = "transform .62s cubic-bezier(.2, 1.3, .35, 1), border-radius .62s ease", MORPH_OUT = "transform .42s cubic-bezier(.45, 0, .2, 1), border-radius .42s cubic-bezier(.45, 0, .2, 1)";
let viewerOpen = false, vFrom = null, vPushed = false, vHidden = null, vDone = null, vGhosts = [], vSkipPop = false;
const thumbsOf = from => (from ? [...from.querySelectorAll(".stack-img")] : []);
/* transform that puts the photo exactly over a stack thumbnail (centre, width and tilt) */
function overThumb(img, thumb) {
  const t = thumb.getBoundingClientRect(), r = img.getBoundingClientRect();
  if (!t.width || !img.offsetWidth) return null;
  const rot = 4 - 6 * (+thumb.style.getPropertyValue("--i") || 0);   // the thumbnail's own tilt, as in the stylesheet
  const k = thumb.offsetWidth / img.offsetWidth;   // both are square, so one scale fits width and height
  return { transform: `translate(${(t.left + t.width / 2 - r.left - r.width / 2).toFixed(1)}px, ${(t.top + t.height / 2 - r.top - r.height / 2).toFixed(1)}px) scale(${k.toFixed(4)}) rotate(${rot}deg)`,
    radius: (parseFloat(getComputedStyle(thumb).borderTopLeftRadius) / k).toFixed(1) + "px" };   // corners as round as the thumbnail's once scaled down
}
function finishClose() {
  if (!vDone) return;
  clearTimeout(vDone); vDone = null;
  viewer.hidden = true;
  document.documentElement.style.overflow = "";   // only now, so the page cannot shift under the photo while it flies back
  vTrack.style.transition = vTrack.style.transform = "";
  if (vHidden) { vHidden.style.visibility = ""; vHidden = null; }
  vGhosts.forEach(g => g.remove()); vGhosts = [];
  if (vFrom) { vFrom.classList.remove("lifted"); vFrom.style.visibility = ""; if (vFrom.isConnected) vFrom.focus({ preventScroll: true }); }
}
async function openViewer(photos, from) {
  if (viewerOpen || !photos.length) return;
  finishClose();
  viewerOpen = true; vFrom = from;
  vClose.setAttribute("aria-label", UI[lang].close);
  vTrack.replaceChildren(...photos.map((p, i) => {
    const img = document.createElement("img");
    img.src = p; img.alt = `${UI[lang].photoOf} ${i + 1}`; img.draggable = false;
    const slide = document.createElement("div");
    slide.className = "viewer-slide"; slide.style.setProperty("--tilt", (i % 2 ? 1.6 : -1.6) + "deg");
    slide.append(img);
    return slide;
  }));
  vDots.replaceChildren(...photos.map(() => document.createElement("i")));
  vDots.hidden = photos.length < 2;
  document.documentElement.style.overflow = "hidden";
  try { history.pushState({ viewer: 1 }, ""); vPushed = true; } catch (e) { vPushed = false; }
  const img = vTrack.querySelector("img"), thumb = thumbsOf(from)[0];
  if (from) from.classList.add("lifted");
  // the photo needs its real size before it can grow out of the thumbnail
  try { await Promise.race([img.decode(), new Promise(r => setTimeout(r, 300))]); } catch (e) {}
  if (!viewerOpen) return;
  viewer.hidden = false;
  vTrack.scrollLeft = 0; markDot();
  const start = thumb && !REDUCED.matches ? overThumb(img, thumb) : null;
  if (start) {
    img.style.transition = "none"; img.style.transform = start.transform; img.style.borderRadius = start.radius;
    thumb.style.visibility = "hidden"; vHidden = thumb;   // the photo has left the stack
    void img.offsetWidth;
    img.style.transition = MORPH_IN; img.style.transform = img.style.borderRadius = "";
  }
  void viewer.offsetWidth; viewer.classList.add("open");
  vClose.focus({ preventScroll: true });
}
function hideViewer() {
  if (!viewerOpen) return;
  viewerOpen = false;
  const k = Math.max(0, Math.round(vTrack.scrollLeft / (vTrack.clientWidth || 1)));
  const img = vTrack.children[k] && vTrack.children[k].querySelector("img");
  const thumbs = thumbsOf(vFrom && vFrom.isConnected ? vFrom : null), thumb = thumbs[k] || thumbs[0];
  viewer.classList.remove("open"); viewer.style.removeProperty("--drag");
  const end = img && thumb && !REDUCED.matches ? overThumb(img, thumb) : null;
  if (end) {
    // Shrink back into the stack, from wherever the finger left it, into the photo's own place in the pile:
    // the stack is copied onto the viewer in two layers, the photos behind that place below the flying photo
    // and the ones in front above it, so it slides back under the photos that were on top of it.
    const slot = thumbs.indexOf(thumb), sr = vFrom.getBoundingClientRect();
    const layer = (cls, keep) => {
      const g = vFrom.cloneNode(true);
      g.className = "stack lifted stack-ghost " + cls; g.removeAttribute("aria-label"); g.setAttribute("aria-hidden", "true"); g.tabIndex = -1;
      g.style.left = sr.left + "px"; g.style.top = sr.top + "px";
      g.querySelectorAll(".stack-img").forEach((t, i) => { t.style.visibility = keep(i) ? "" : "hidden"; });
      return g;
    };
    vGhosts = [layer("back", i => i > slot), layer("front", i => i < slot)];
    viewer.append(...vGhosts);
    vFrom.style.visibility = "hidden";
    if (vHidden) { vHidden.style.visibility = ""; vHidden = null; }
    img.style.transition = MORPH_OUT; img.style.transform = end.transform; img.style.borderRadius = end.radius;
    vDone = setTimeout(finishClose, 440);
  } else {
    if (img) { img.style.transition = "opacity .25s ease"; img.style.opacity = "0"; }
    vDone = setTimeout(finishClose, 260);
  }
}
// Closing starts at once; the Back step that removes the viewer's history entry follows behind it
function closeViewer() {
  if (!viewerOpen) return;
  const pushed = vPushed && history.state && history.state.viewer;
  vPushed = false;
  hideViewer();
  if (pushed) { vSkipPop = true; history.back(); }
}
window.addEventListener("popstate", () => { if (vSkipPop) { vSkipPop = false; return; } vPushed = false; hideViewer(); });
function markDot() {
  const n = vDots.children.length, w = vTrack.clientWidth || 1;
  const k = Math.max(0, Math.min(n - 1, Math.round(vTrack.scrollLeft / w)));
  [...vDots.children].forEach((d, i) => d.classList.toggle("on", i === k));
}
vTrack.addEventListener("scroll", markDot, { passive: true });
vClose.addEventListener("click", closeViewer);
document.addEventListener("keydown", e => { if (e.key === "Escape" && viewerOpen) closeViewer(); });
vTrack.addEventListener("click", e => { if (e.target.tagName !== "IMG") closeViewer(); });
// swipe down to dismiss: the photo follows the finger, then leaves or springs back
(() => {
  let y0 = null, x0 = 0, dy = 0, vertical = false;
  vTrack.addEventListener("touchstart", e => { if (e.touches.length !== 1) { y0 = null; return; } y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; vertical = false; }, { passive: true });
  vTrack.addEventListener("touchmove", e => {
    if (y0 == null) return;
    const t = e.touches[0], mx = t.clientX - x0; dy = t.clientY - y0;
    if (!vertical && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(mx) * 1.4) vertical = true;
    if (vertical && dy > 0) { vTrack.style.transition = "none"; vTrack.style.transform = `translateY(${dy * 0.7}px)`; viewer.style.setProperty("--drag", String(Math.max(0, 1 - dy / 420))); }
  }, { passive: true });
  const release = cancel => {
    if (y0 == null) return;
    vTrack.style.transition = "";
    if (!cancel && vertical && dy > 90) closeViewer();
    else { vTrack.style.transform = ""; viewer.style.removeProperty("--drag"); }
    y0 = null;
  };
  vTrack.addEventListener("touchend", () => release(false), { passive: true });
  vTrack.addEventListener("touchcancel", () => release(true), { passive: true });
})();
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest(".stack");
  if (b) openViewer(photosOf(b.closest(".card")), b);
});
