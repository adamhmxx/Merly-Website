(() => {
  "use strict";
  const PALETTE = ["#fde047", "#fb923c", "#d9f99d", "#bfdbfe", "#ddd6fe", "#fbcfe8", "#6ee7b7", "#f1f1f1"];
  const ICON_NAMES = { cap: "Topi wisuda", megaphone: "Pengeras suara", book: "Buku", people: "Orang", clipboard: "Papan catatan",
    star: "Bintang", heart: "Hati", mic: "Mikrofon", palette: "Palet warna", briefcase: "Tas kerja",
    trophy: "Piala", laptop: "Laptop", camera: "Kamera", music: "Musik", globe: "Bola dunia",
    flask: "Labu sains", pencil: "Pensil", calendar: "Kalender", building: "Gedung", chart: "Grafik" };
  // ICONS comes from /js/icons.js, the same file the website uses
  const iconSvg = k => (ICONS[k] ? '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + "</svg>" : "");

  /* ---------- auto icon and color ----------
     A new card gets the icon and palette color that fit what it is about, read from its title, place and
     description in both languages. Title words count most. Picking an icon or color by hand switches
     this off for that card (the box on the card turns it back on). */
  const RULES = [
    ["trophy", 1, /\b(juara|lomba|kompetisi|competition|contest|award|winner|prestasi|penghargaan|champion|medali|medal)/g],
    ["camera", 1, /\b(foto|photo|video|film|sinematograf|cinemat|dokumentasi|documentation|fotografer|videografer)/g],
    ["mic", 1, /\b(podcast|presenter|pembicara|speaker|speaking|siaran|broadcast|radio|host|moderator|mc)\b/g],
    ["music", 1, /\b(tari|dance|musik|music|band|vokal|vocal|paduan|choir|nyanyi|singer|gamelan|orkestra|orchestra)/g],
    ["palette", 1, /\b(teater|theat|drama|seni|arts?\b|design|desain|lukis|paint|kreatif|creative|ilustrasi|illustrat|grafis|graphic)/g],
    ["laptop", 1, /\b(developer|programmer|programming|coding|software|website|aplikasi|application|teknologi|technology|komputer|computer|digital|informatika|engineer|data)/g],
    ["flask", 1, /\b(penelitian|research|riset|laboratori|lab\b|sains|science|kimia|chemi|fisika|physic|biolog|ilmiah|scientific)/g],
    ["chart", 1, /\b(analis|analyst|keuangan|finance|financial|akuntan|account|bisnis|business|sales|penjualan|statistik|statistic|ekonomi|econom)/g],
    ["globe", 1, /\b(internasional|international|exchange|pertukaran|luar negeri|abroad|global|foreign|translator|penerjemah)/g],
    ["building", 1, /\b(perusahaan|company|corporate|kantor|office|instansi|pemerintah|government|kementerian|ministry|bank\b|rumah sakit|hospital|dinas)/g],
    ["heart", 1, /\b(relawan|volunteer|sosial|social work|charity|donasi|donation|kemanusiaan|humanitarian|nirlaba|nonprofit|panti)/g],
    ["megaphone", 1, /\b(humas|public relations|kehumasan|pr|komunikasi|communication|marketing|promosi|promotion|kampanye|campaign|protokol|protocol|media sosial|social media)\b/g],
    ["clipboard", 1.5, /\b(observ|plp|praktik lapangan|pengenalan lapangan|field|administrasi|administra|sekretaris|secretar|laporan|report|checklist|audit)/g],
    ["book", 1, /\b(mengajar|teach|guru|kelas|classroom|sekolah|school|pelajaran|lesson|kurikulum|curriculum|belajar|learning|tutor|dosen|lecturer)/g],
    ["people", 1, /\b(mentor|bimbing|pembina|pendamping|organisasi|organization|organisation|himpunan|komunitas|community|panitia|committee|ketua|koordinator|coordinator|tim|team|leader|kepemimpinan|leadership|ukm|bem)\b/g],
    ["calendar", 1, /\b(event|acara|konferensi|conference|seminar|workshop|festival|webinar|pameran|exhibition)/g],
    ["pencil", 1, /\b(menulis|writing|penulis|writer|editor|jurnal|journalis|konten|content|copywrit|blog|artikel|article|redaksi)/g],
    ["cap", 1, /\b(sarjana|bachelor|magister|master|diploma|gelar|degree|graduat|lulus|skripsi|thesis|s1|s2|s3|doktor|doctor|alumni|beasiswa|scholarship|akademik|academic)\b/g],
    ["briefcase", 0.4, /\b(magang|intern|internship|kerja|job|karyawan|employee|staf|staff|freelance|profesional|professional|pekerjaan)/g]
  ];
  // two colors per icon, both from the site's palette: the second is used when the card above already has the first
  const TINTS = { cap: ["#fde047", "#d9f99d"], trophy: ["#fde047", "#fb923c"], megaphone: ["#fb923c", "#fbcfe8"], mic: ["#fb923c", "#ddd6fe"],
    book: ["#d9f99d", "#6ee7b7"], pencil: ["#d9f99d", "#bfdbfe"], flask: ["#6ee7b7", "#bfdbfe"], globe: ["#6ee7b7", "#bfdbfe"], chart: ["#6ee7b7", "#fde047"],
    people: ["#bfdbfe", "#ddd6fe"], building: ["#bfdbfe", "#f1f1f1"], laptop: ["#bfdbfe", "#ddd6fe"], clipboard: ["#ddd6fe", "#bfdbfe"],
    calendar: ["#ddd6fe", "#fbcfe8"], palette: ["#fbcfe8", "#ddd6fe"], camera: ["#fbcfe8", "#bfdbfe"], music: ["#fbcfe8", "#fde047"],
    heart: ["#fbcfe8", "#fb923c"], star: ["#fde047", "#fbcfe8"], briefcase: ["#f1f1f1", "#bfdbfe"] };
  const bothLangs = o => ((o && o.en) || "") + " " + ((o && o.id) || "");
  function suggest(c, section, list, idx) {
    const parts = [[bothLangs(c.title).toLowerCase(), 3], [bothLangs(c.org).toLowerCase(), 1.2], [bothLangs(c.desc).toLowerCase(), 1]];
    let best = null, top = -1;
    for (const [icon, w, re] of RULES) {
      let score = 0;
      for (const [text, fw] of parts) score += fw * Math.min(2, (text.match(re) || []).length);
      score *= w;
      if (icon === "cap" && section === "edu") score += 3.5;
      if (icon === "briefcase" && section === "exp") score += 0.8;
      if (score > top) { top = score; best = icon; }
    }
    const opts = TINTS[best] || ["#f1f1f1", "#bfdbfe"];
    const above = idx > 0 && list[idx - 1] ? list[idx - 1].tint : null;
    return { icon: best, tint: opts[0] === above ? opts[1] : opts[0] };
  }
  const ERR = {
    wrong_password: "Kata sandi salah.",
    not_configured: "Server belum diatur. Pastikan GITHUB_TOKEN dan ADMIN_PASSWORD sudah diisi di Vercel.",
    github_read_failed: "Tidak bisa membaca data dari GitHub. Cek token dan nama repo di Vercel.",
    github_write_failed: "GitHub menolak penyimpanan. Cek izin token (Contents: Read and write).",
    github_failed: "Terjadi masalah di GitHub. Coba lagi sebentar lagi.",
    conflict: "GitHub sedang sibuk menyimpan perubahan lain. Perubahanmu masih aman di halaman ini, klik Simpan lagi sebentar lagi.",
    too_large: "Konten atau foto terlalu besar.",
    unsupported_type: "Format foto tidak didukung. Pakai JPG, PNG, WEBP, atau GIF.",
    invalid_content: "Konten tidak valid, perubahan tidak tersimpan."
  };
  const $ = id => document.getElementById(id);
  const mk = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, "");
      else if (v !== false && v != null) n.setAttribute(k, v);
    }
    kids.flat().forEach(k => k != null && n.append(k));
    return n;
  };

  let pw = "", draft = null, saved = "", busy = 0;
  const localPrev = new Map();            // /uploads/... path -> data URL, so new photos show before the site redeploys
  try { pw = sessionStorage.getItem("cms-pw") || ""; } catch (e) {}

  async function api(path, body) {
    const r = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: { "x-admin-password": pw, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error(j.error || "http_" + r.status), { status: r.status, code: j.error, gh: j.status });
    return j;
  }
  const errText = e => {
    if (e && e.code === "github_write_failed" && (e.gh === 409 || e.gh === 422)) return ERR.conflict;   // a busy moment, not a token problem
    return ERR[e && e.code] || (e && e.status === 404 ? "Fitur CMS belum aktif di server ini."
      : `Gagal (kode ${e && e.status || "jaringan"}). Perubahanmu masih aman di halaman ini, coba klik Simpan lagi.`);
  };

  /* ---------- live preview ---------- */
  const pv = $("pv");
  let pvT;
  const prevDraft = () => JSON.parse(JSON.stringify(draft, (k, v) => (typeof v === "string" && localPrev.has(v) ? localPrev.get(v) : v)));
  function pushPreview() {
    clearTimeout(pvT);
    pvT = setTimeout(() => { if (draft && pv.contentWindow) pv.contentWindow.postMessage({ type: "cms-draft", draft: prevDraft() }, location.origin); }, 120);
  }
  pv.addEventListener("load", pushPreview);

  /* ---------- status and dirty state ---------- */
  const status = (text, kind) => { const s = $("status"); s.textContent = text; s.className = "status" + (kind ? " " + kind : ""); };
  const isDirty = () => draft && JSON.stringify(draft) !== saved;
  /* Every unsaved change is also kept in this browser, so closing the tab, reloading or a phone killing the page
     never loses work: on the next login the editor offers to bring it back. Cleared once a save succeeds. */
  const BACKUP = "cms-draft-backup";
  const backup = () => { try { if (isDirty()) localStorage.setItem(BACKUP, JSON.stringify({ at: Date.now(), base: saved, draft })); else localStorage.removeItem(BACKUP); } catch (e) {} };
  function changed() {
    pushPreview();
    backup();
    $("save").disabled = !isDirty() || busy > 0;
    if (isDirty()) status("Ada perubahan yang belum disimpan.");
    else status("Tidak ada perubahan.");
  }
  window.addEventListener("beforeunload", e => { if (isDirty()) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- form building blocks ---------- */
  const bilingual = (label, obj, multiline, onEdit) => {
    const field = k => {
      const input = multiline ? mk("textarea", { rows: 4 }) : mk("input", { type: "text" });
      input.value = obj[k] || "";
      input.addEventListener("input", () => { obj[k] = input.value; if (onEdit) onEdit(); changed(); });
      return mk("div", {}, mk("span", { class: "lbl" }, mk("span", { class: "tag" }, k.toUpperCase()), label), input);
    };
    return mk("div", { class: "bi" }, field("en"), field("id"));
  };
  const textField = (label, obj, key, type, hint) => {
    const input = mk("input", { type: type || "text" });
    input.value = obj[key] || "";
    input.addEventListener("input", () => { obj[key] = input.value; changed(); });
    return mk("label", {}, label, input, hint ? mk("span", { class: "hint" }, hint) : null);
  };
  const swatches = (obj, key, onPick) => mk("div", { class: "swatches" }, PALETTE.map(c => {
    const b = mk("button", { type: "button", class: "swatch", style: `background:${c}`, "aria-label": c, "aria-pressed": String(obj[key] === c) });
    b.addEventListener("click", () => {
      obj[key] = c; if (onPick) onPick(); changed();
      b.parentNode.querySelectorAll(".swatch").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    });
    return b;
  }));
  const shown = p => localPrev.get(p) || p;     // what to display for a stored photo value

  /* ---------- photos: shrink in the browser, then upload through the CMS ----------
     Sizes match what the site shows: card photos up to 1200px (full-screen on phones and tablets), the profile photo 320px (shown at 80px) */
  async function shrink(file, maxSide) {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * scale)); c.height = Math.max(1, Math.round(bmp.height * scale));
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise(r => c.toBlob(r, "image/jpeg", 0.86));
  }
  const readDataUrl = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = rej; f.readAsDataURL(blob); });
  let upQueue = Promise.resolve();
  function uploadPhoto(file, maxSide, onDone) {
    busy++; changed(); status("Mengunggah foto…");   // counted at once, so Simpan waits for the whole queue
    upQueue = upQueue.then(() => uploadOne(file, maxSide, onDone));
  }
  async function uploadOne(file, maxSide, onDone) {
    try {
      if (!/^image\//.test(file.type)) throw Object.assign(new Error("unsupported_type"), { code: "unsupported_type" });
      let blob;
      try { blob = await shrink(file, maxSide); }
      catch (x) { throw Object.assign(new Error("unsupported_type"), { code: "unsupported_type" }); }
      if (!blob) throw Object.assign(new Error("unsupported_type"), { code: "unsupported_type" });
      const dataUrl = await readDataUrl(blob);
      const res = await api("/api/upload", { data: dataUrl.split(",")[1] });
      localPrev.set(res.path, dataUrl);
      onDone(res.path);
      status(busy > 1 ? "Mengunggah foto…" : "Foto terunggah. Klik Simpan supaya dipakai di website.", busy > 1 ? "" : "ok");
    } catch (e) { status(errText(e), "err"); }
    finally { busy--; $("save").disabled = !isDirty() || busy > 0; }
  }
  const filePicker = (multiple, handler) => {
    const input = mk("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true, multiple });
    input.addEventListener("change", () => { const fs = [...input.files]; input.value = ""; fs.forEach(handler); });
    return input;
  };

  function photosEditor(item) {
    const wrap = mk("div", { class: "photos" });
    const draw = () => {
      const picker = filePicker(true, f => uploadPhoto(f, 1200, p => { item.photos = item.photos || []; item.photos.push(p); draw(); changed(); }));
      wrap.replaceChildren(
        ...(item.photos || []).map((p, i) => mk("div", { class: "thumb" },
          mk("img", { src: shown(p), alt: "" }),
          mk("button", { type: "button", "aria-label": "Hapus foto", onclick: () => { item.photos.splice(i, 1); draw(); changed(); } }, "×"))),
        mk("span", {}, mk("button", { type: "button", class: "add-photo", "aria-label": "Tambah foto", onclick: () => picker.click() }, "+"), picker));
    };
    draw();
    return mk("div", { class: "sec", style: "padding:0" }, mk("span", { class: "lbl" }, "Foto polaroid (muncul saat kartu di-hover dan berganti saat di-scroll)"), wrap);
  }
  function cardEditor(list, i, redraw, section) {
    const c = list[i];
    const move = d => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; redraw(); changed(); };
    const iconSel = mk("select", {}, Object.keys(ICON_NAMES).map(k => mk("option", { value: k, selected: c.icon === k }, ICON_NAMES[k])));
    const badge = mk("span", { class: "ibadge", "aria-hidden": "true" });
    const autoBox = mk("input", { type: "checkbox" });
    const sw = swatches(c, "tint", () => { c.auto = false; sync(); });
    const sync = () => {
      badge.style.background = c.tint || "#f1f1f1"; badge.innerHTML = iconSvg(c.icon);
      iconSel.value = c.icon; autoBox.checked = c.auto === true;
      sw.querySelectorAll(".swatch").forEach((s, n) => s.setAttribute("aria-pressed", String(PALETTE[n] === c.tint)));
    };
    const autoRun = () => {
      if (c.auto !== true) return;
      const s = suggest(c, section, list, list.indexOf(c));
      if (s.icon !== c.icon || s.tint !== c.tint) { c.icon = s.icon; c.tint = s.tint; sync(); }
    };
    iconSel.addEventListener("change", () => { c.icon = iconSel.value; c.auto = false; sync(); changed(); });
    autoBox.addEventListener("change", () => { c.auto = autoBox.checked; if (c.auto) autoRun(); sync(); changed(); });
    sync();
    const cardName = () => (c.title && (c.title.id || c.title.en)) || "Kartu baru";
    const name = mk("b", {}, cardName());
    return mk("div", { class: "item" },
      mk("div", { class: "item-head" },
        badge,
        name,
        mk("button", { type: "button", class: "btn icon", "aria-label": "Naik", onclick: () => move(-1) }, "↑"),
        mk("button", { type: "button", class: "btn icon", "aria-label": "Turun", onclick: () => move(1) }, "↓"),
        mk("button", { type: "button", class: "btn icon danger", "aria-label": "Hapus kartu", onclick: () => { list.splice(i, 1); redraw(); changed(); } }, "✕")),
      bilingual("Judul", c.title, false, () => { name.textContent = cardName(); autoRun(); }),
      bilingual("Tempat", c.org, false, autoRun),
      bilingual("Deskripsi", c.desc, true, autoRun),
      mk("div", { class: "row" }, textField("Tahun", c, "year"), mk("label", {}, "Ikon", iconSel)),
      mk("label", { class: "autorow" }, autoBox, mk("span", {}, "Pilih ikon dan warna otomatis dari isi kartu")),
      mk("div", { class: "sec", style: "padding:0" }, mk("span", { class: "lbl" }, "Warna bingkai ikon"), sw),
      photosEditor(c));
  }
  function cardsSection(title, key) {
    const box = mk("div", { class: "sec" });
    const redraw = () => box.replaceChildren(
      ...draft[key].map((_, i) => cardEditor(draft[key], i, redraw, key)),
      mk("button", { type: "button", class: "btn", onclick: () => {
        const nc = { title: { en: "", id: "" }, org: { en: "", id: "" }, desc: { en: "", id: "" }, year: "", icon: "star", tint: "#fde047", photos: [], auto: true };
        draft[key].push(nc);
        const s = suggest(nc, key, draft[key], draft[key].length - 1);
        nc.icon = s.icon; nc.tint = s.tint;
        redraw(); changed();
      } }, "+ Tambah kartu"));
    redraw();
    return mk("details", {}, mk("summary", {}, title), box);
  }
  function chipsSection() {
    const box = mk("div", { class: "sec" });
    const redraw = () => box.replaceChildren(
      mk("span", { class: "lbl" }, "Kiri: English, kanan: Indonesia. Klik titik warna untuk mengganti warna chip."),
      ...draft.chips.map((c, i) => {
        const inp = k => { const x = mk("input", { type: "text", "aria-label": k.toUpperCase() }); x.value = c[k] || ""; x.addEventListener("input", () => { c[k] = x.value; changed(); }); return x; };
        const dot = mk("button", { type: "button", class: "chip-dot", style: `background:${c.color || "#f1f1f1"}`, "aria-label": "Ganti warna", onclick: () => {
          c.color = PALETTE[(PALETTE.indexOf(c.color) + 1) % PALETTE.length]; dot.style.background = c.color; changed();
        } });
        return mk("div", { class: "chip-row" }, inp("en"), inp("id"), dot,
          mk("button", { type: "button", class: "btn icon danger", "aria-label": "Hapus chip", onclick: () => { draft.chips.splice(i, 1); redraw(); changed(); } }, "✕"));
      }),
      mk("button", { type: "button", class: "btn", onclick: () => { draft.chips.push({ en: "", id: "", color: PALETTE[draft.chips.length % PALETTE.length] }); redraw(); changed(); } }, "+ Tambah chip"));
    redraw();
    return mk("details", {}, mk("summary", {}, "Keahlian (chip)"), box);
  }
  function profileSection() {
    const img = mk("img", { src: shown(draft.profilePhoto || ""), alt: "" });
    const picker = filePicker(false, f => uploadPhoto(f, 320, p => { draft.profilePhoto = p; img.src = shown(p); changed(); }));
    return mk("details", { open: true }, mk("summary", {}, "Profil dan judul"),
      mk("div", { class: "sec" },
        mk("div", { class: "profile" }, img, picker, mk("button", { type: "button", class: "btn", onclick: () => picker.click() }, "Ganti foto profil")),
        mk("span", { class: "hint" }, "Pakai foto persegi dengan sedikit ruang di atas kepala supaya tidak terpotong di lingkaran."),
        bilingual("Sapaan", draft.hello),
        bilingual("Judul baris 1", draft.line1),
        bilingual("Kata berwarna", draft.shine),
        bilingual("Judul baris 2 (miring)", draft.line2),
        bilingual("Kalimat di bawah judul", draft.sub, true)));
  }
  function linksSection() {
    const l = draft.links = draft.links || {};
    return mk("details", {}, mk("summary", {}, "Tautan dan email"),
      mk("div", { class: "sec" },
        textField("Instagram (link lengkap)", l, "instagram", "url"),
        textField("LinkedIn (link lengkap)", l, "linkedin", "url"),
        textField("Email", l, "email", "email", "Alamat ini yang tersalin saat tombol email di website diklik.")));
  }

  function buildForm() {
    for (const k of ["hello", "line1", "shine", "line2", "sub"]) draft[k] = draft[k] || { en: "", id: "" };
    draft.edu = draft.edu || []; draft.exp = draft.exp || []; draft.chips = draft.chips || [];
    $("body").replaceChildren(
      mk("p", { class: "note" }, "Setelah klik Simpan, website diperbarui dalam sekitar 1 menit."),
      profileSection(), linksSection(), cardsSection("Pendidikan", "edu"), cardsSection("Pengalaman", "exp"), chipsSection());
  }

  /* ---------- save ---------- */
  async function save() {
    if (busy || !isDirty()) return;
    const btn = $("save");
    btn.disabled = true; status("Menyimpan…");
    try {
      const snapshot = JSON.stringify(draft);
      await api("/api/save", { content: draft });
      saved = snapshot;
      try { localStorage.removeItem(BACKUP); } catch (x) {}
      changed();
      status("Tersimpan. Website diperbarui dalam sekitar 1 menit.", "ok");
    } catch (e) {
      status(errText(e), "err");
      btn.disabled = !isDirty();
    }
  }
  $("save").addEventListener("click", save);
  document.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); save(); } });

  /* ---------- login ---------- */
  async function enter() {
    const data = await api("/api/content");
    draft = data.content; saved = JSON.stringify(draft);
    let restored = false;
    try {
      const b = JSON.parse(localStorage.getItem(BACKUP) || "null");
      if (b && b.draft && JSON.stringify(b.draft) !== saved) {
        const when = new Date(b.at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
        if (window.confirm(`Ada perubahan yang belum tersimpan dari ${when}. Pulihkan sekarang?`)) { draft = b.draft; restored = true; }
        else localStorage.removeItem(BACKUP);
      }
    } catch (e) {}
    $("login").hidden = true; $("app").hidden = false;
    buildForm(); changed();
    status(restored ? "Perubahan sebelumnya dipulihkan. Klik Simpan supaya dipakai di website." : "Tidak ada perubahan.");
  }
  $("login-form").addEventListener("submit", async e => {
    e.preventDefault();
    pw = $("pw").value;
    const b = $("login-btn"), err = $("login-err");
    b.disabled = true; b.textContent = "Memeriksa…"; err.hidden = true;
    try { await enter(); try { sessionStorage.setItem("cms-pw", pw); } catch (x) {} }
    catch (x) { err.textContent = errText(x); err.hidden = false; pw = ""; }
    finally { b.disabled = false; b.textContent = "Masuk"; }
  });
  $("logout").addEventListener("click", () => {
    if (isDirty() && !window.confirm("Ada perubahan yang belum disimpan. Tetap keluar?")) return;
    try { sessionStorage.removeItem("cms-pw"); } catch (e) {}
    location.reload();
  });
  if (pw) enter().catch(() => { pw = ""; try { sessionStorage.removeItem("cms-pw"); } catch (e) {} });
})();
