/* ---------- Content ----------
   Everything people see comes from the JSON block #site-data, in English and Indonesian. */
const STATE = JSON.parse(document.getElementById("site-data").textContent);

const UI = {
  en: { education: "Education", experience: "Experience", socials: "Social links", copied: "Copied", lang: "Language", skills: "Skills", viewPhotos: "View photos", close: "Close", photoOf: "Photo" },
  id: { education: "Pendidikan", experience: "Pengalaman", socials: "Media sosial", copied: "Disalin", lang: "Bahasa", skills: "Keahlian", viewPhotos: "Lihat foto", close: "Tutup", photoOf: "Foto" }
};
/* Resting layout of the first eight chips, from the design (left/top as % of a 680×240 area, angle in degrees) */
const CHIP_STYLE = [
  { x: 26.78, y: 49.48, a: 0.601 }, { x: 44.22, y: 37.36, a: 29.371 }, { x: 60.53, y: 85.37, a: -26.843 },
  { x: 13.43, y: 65.81, a: 0.329 }, { x: 34.13, y: 66.55, a: 0.298 }, { x: 72.96, y: 83.25, a: 0.409 },
  { x: 8.30, y: 82.89, a: 0.34 }, { x: 30.11, y: 83.30, a: 0.148 }
];

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");
const $ = sel => document.querySelector(sel);
let lang = "en";
try { const saved = localStorage.getItem("arvinna-lang"); if (saved === "en" || saved === "id") lang = saved; } catch (e) {}
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const L = o => (o && typeof o === "object" ? (o[lang] || o.en || o.id || "") : String(o || ""));
const safeColor = c => (/^#[0-9a-f]{3,8}$/i.test(c || "") ? c : "#f1f1f1");
const safeUrl = u => (/^https?:\/\//i.test(u || "") ? u : "#");
/* A photo is a file uploaded through the CMS (/uploads/…) or an embedded image; anything else is dropped */
const photoSrc = p => (typeof p === "string" && /^(\/uploads\/[\w.-]+|data:image\/(png|jpe?g|gif|webp);base64,)/i.test(p) ? p : "");

/* Icon strokes are numbered so a hover can draw them one after another, each from its start to its end */
function drawable(svg) {
  let n = 0;
  const body = svg.replace(/<(path|circle|rect)\b/g, (m, tag) => `<${tag} pathLength="1" style="--i:${n++}"`);
  return `<svg viewBox="0 0 24 24" style="--seg:${Math.min(0.6, 1.7 / Math.max(1, n)).toFixed(3)}s">${body}</svg>`;
}

function card(c) {
  const photos = (c.photos || []).map(photoSrc).filter(Boolean);
  const icon = ICONS[c.icon] ? `<span class="badge" style="background:${safeColor(c.tint)}" aria-hidden="true">${drawable(ICONS[c.icon])}</span>` : "";
  // On touch screens (no hover) a small tilted stack of the card's own photos opens a swipeable viewer
  const stack = photos.length ? `<button type="button" class="stack" aria-label="${esc(UI[lang].viewPhotos)} (${photos.length})">${
    photos.slice(0, 3).map((p, i) => `<span class="stack-img" style="--i:${i}"><img src="${esc(p)}" alt="" loading="lazy" draggable="false"></span>`).join("")
  }</button>` : "";
  return `<li class="card${photos.length ? " has-stack" : ""}" data-photos="${esc(JSON.stringify(photos))}">
    ${icon}
    <div class="card-body">
      <div class="card-head"><span class="year-m">${esc(c.year)}</span><h3>${esc(L(c.title))}</h3><span class="org">${esc(L(c.org))}</span></div>
      <p class="desc">${esc(L(c.desc))}</p>${stack}
    </div>
    <span class="year">${esc(c.year)}</span>
  </li>`;
}

/* The browser tab and home-screen icon show her photo: a round crop for the tab, a square one for the
   home screen, redrawn from the profile photo whenever it changes in the CMS */
function setTabIcon(src) {
  if (!src) return;
  const img = new Image();
  img.onload = () => {
    const draw = (size, round) => {
      const c = document.createElement("canvas"), x = c.getContext("2d"), s = Math.min(img.width, img.height);
      c.width = c.height = size; x.imageSmoothingQuality = "high";
      if (round) { x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); x.clip(); }
      x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      return round ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.9);   // only the round one needs transparency
    };
    const link = (rel, href) => {
      let l = document.querySelector(`link[rel="${rel}"]`);
      if (!l) { l = document.createElement("link"); l.rel = rel; document.head.append(l); }
      l.href = href;
    };
    try { link("icon", draw(64, true)); link("apple-touch-icon", draw(180, false)); } catch (e) {}
  };
  img.src = src;
}

/* render() only touches the DOM for what actually changed, so the live preview and language switch never
   rebuild (or restart the animation of) parts that are identical. Returns true when the chips changed. */
let renderGen = 0;
const painted = {};
function paint(key, val, apply) { if (painted[key] === val) return false; painted[key] = val; apply(val); return true; }
function render(state = STATE) {
  const t = UI[lang], links = state.links || {};
  document.documentElement.lang = lang;
  paint("photo", photoSrc(state.profilePhoto) || "", v => { $("#profile-img").src = v; setTabIcon(v); });
  paint("hello", L(state.hello), v => { $("#t-hello").textContent = v; });
  paint("headline", `${esc(L(state.line1))} <span class="shine">${esc(L(state.shine))}</span><br><em>${esc(L(state.line2))}</em>`, v => { $("#t-headline").innerHTML = v; });
  paint("sub", L(state.sub), v => { $("#t-sub").textContent = v; });
  paint("ui", lang, () => {
    $("#edu-title").textContent = t.education;
    $("#exp-title").textContent = t.experience;
    $(".social").setAttribute("aria-label", t.socials);
    $(".lang").setAttribute("aria-label", t.lang);
    $("#chips").setAttribute("aria-label", t.skills);
  });
  $("#ig-link").href = safeUrl(links.instagram);
  $("#li-link").href = safeUrl(links.linkedin);
  $("#email-btn").title = links.email || "";
  syncSwitch();
  let dom = false;
  dom = paint("edu", (state.edu || []).map(card).join(""), v => { $("#edu").innerHTML = v; }) || dom;
  dom = paint("exp", (state.exp || []).map(card).join(""), v => { $("#exp").innerHTML = v; }) || dom;
  const chips = paint("chips", (state.chips || []).map(c => `<span class="chip" style="background:${safeColor(c.color)}"><span class="chip-t">${esc(L(c))}</span></span>`).join(""), v => { $("#chips").innerHTML = v; });
  if (dom || chips) renderGen++;   // tells the clay effect to re-collect its blocks
  return chips;
}

function syncSwitch() {
  document.querySelectorAll(".lang-label").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  const sw = $(".switch");
  sw.setAttribute("aria-checked", String(lang === "id"));
  sw.setAttribute("aria-label", lang === "id" ? "English" : "Bahasa Indonesia");
}
/* Changing language: the switch reacts at once (knob rolls, label pops); the words drift away, change,
   then come back in one after another. With reduced motion the text simply changes. */
const SWAP = ".hello, .headline, .sub, .cv h2, .card h3, .card .org, .card .desc, .chip-t";
let swapT = 0, popT = 0;
function setLang(next) {
  if (next === lang) return;
  lang = next;
  try { localStorage.setItem("arvinna-lang", lang); } catch (e) {}
  syncSwitch();
  const box = $(".lang"), sw = $(".switch"), root = document.documentElement;
  [box, sw].forEach(el => { el.classList.remove("go"); void el.offsetWidth; el.classList.add("go"); });
  clearTimeout(popT); popT = setTimeout(() => { box.classList.remove("go"); sw.classList.remove("go"); }, 780);
  const apply = () => { const chipsChanged = render(window.cmsDraft || STATE); hidePolaroid(); if (chipsChanged) startPhys(true); };
  clearTimeout(swapT);
  if (REDUCED.matches) { root.classList.remove("lang-out", "lang-in"); apply(); return; }
  root.classList.remove("lang-in"); root.classList.add("lang-out");
  swapT = setTimeout(() => {
    apply();
    let n = 0;
    document.querySelectorAll(SWAP).forEach(el => {   // stagger only what is on screen; the rest just arrives
      const q = el.getBoundingClientRect();
      if (q.bottom > 0 && q.top < innerHeight) el.style.setProperty("--d", Math.min(n++ * 35, 420) + "ms"); else el.style.removeProperty("--d");
    });
    root.classList.remove("lang-out"); void root.offsetWidth; root.classList.add("lang-in");
    swapT = setTimeout(() => root.classList.remove("lang-in"), 1100);
  }, 190);
}
document.querySelectorAll(".lang-label").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));
$(".switch").addEventListener("click", () => setLang(lang === "en" ? "id" : "en"));

render();
