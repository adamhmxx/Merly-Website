/* ---------- Email button ----------
   Not every device has a mail app set up, so the address is copied and shown instead */
const toast = $("#toast");
let toastT;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => toast.classList.remove("show"), 3200);
}
$("#email-btn").addEventListener("click", e => {
  e.preventDefault();
  const email = ((window.cmsDraft || STATE).links || {}).email || "";
  if (!email) return;
  const ok = () => showToast(`${UI[lang].copied} ${email}`), failed = () => showToast(email);   // no false "copied"
  try { navigator.clipboard.writeText(email).then(ok, failed); } catch (err) { failed(); }
});

/* ---------- Start ---------- */
let lastW = window.innerWidth, resizeT;
window.addEventListener("resize", () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { if (window.innerWidth !== lastW) { lastW = window.innerWidth; startPhys(); } }, 200);
});
requestAnimationFrame(() => requestAnimationFrame(() => $(".lang").classList.add("ready")));
// Matter.js loads without holding up the page; the chips start as soon as it (and the fonts) are in
const startWhenReady = () => { if (window.Matter && !phys) startPhys(); };
startWhenReady();
const matterTag = $("#matter-js");
if (matterTag && !window.Matter) matterTag.addEventListener("load", startWhenReady);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (window.Matter) remeasurePhys(); });

/* Live preview for the admin page: it posts the draft content and this page redraws with it */
window.addEventListener("message", e => {
  if (e.origin !== location.origin || !e.data || e.data.type !== "cms-draft" || !e.data.draft) return;
  window.cmsDraft = e.data.draft;
  const chipsChanged = render(e.data.draft); hidePolaroid(); if (chipsChanged) startPhys(true);   // chips stay where they are
});

/* No copying, cutting, dragging or right-click saving of the page content */
// (except in the email toast, so the address can always be copied by hand)
["copy", "cut", "dragstart", "contextmenu", "selectstart"].forEach(t => document.addEventListener(t, e => {
  const n = e.target && (e.target.nodeType === 1 ? e.target : e.target.parentElement);
  if (n && n.closest && n.closest(".toast")) return;
  e.preventDefault();
}));
