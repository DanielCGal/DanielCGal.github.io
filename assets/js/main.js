/* ==========================================================================
   Main UI: boot screen, HUD, cursor, sections, dialogs, achievements, SFX
   ========================================================================== */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const S = window.SITE;
  const PROJECTS = window.PROJECTS;
  const CERTS = window.CERTS;
  const ACH = window.ACHIEVEMENTS;

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  /* ---------------- Pixel-art SVG ---------------- */
  function pixelSVG(name, cls = "px", palOverride) {
    const ic = window.PIXEL_ICONS[name];
    if (!ic) return "";
    const pal = Object.assign({}, ic.pal, palOverride || {});
    const h = ic.rows.length, w = ic.rows[0].length;
    let rects = "";
    ic.rows.forEach((row, y) => {
      let x = 0;
      while (x < w) {
        const ch = row[x];
        if (!pal[ch]) { x++; continue; }
        let run = 1;
        while (x + run < w && row[x + run] === ch) run++;
        rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${pal[ch]}"/>`;
        x += run;
      }
    });
    return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  }

  /* ---------------- Sound effects (Web Audio, off by default) ---------------- */
  const SFX = (() => {
    let ac = null;
    let on = store.get("dcg-sfx", false);
    function ctx() {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ac = new AC();
      }
      if (ac.state === "suspended") ac.resume();
      return ac;
    }
    function tone(freq, dur = 0.07, { type = "square", vol = 0.035, slide = 1, delay = 0 } = {}) {
      if (!on) return;
      const a = ctx();
      if (!a) return;
      const t0 = a.currentTime + delay;
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(a.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.03);
    }
    return {
      get on() { return on; },
      set(v) { on = !!v; store.set("dcg-sfx", on); if (on) this.start(); },
      hover() { tone(1250, 0.025, { vol: 0.012 }); },
      click() { tone(540, 0.08, { slide: 1.6, vol: 0.03 }); },
      pop() { tone(300 + Math.random() * 200, 0.09, { type: "triangle", slide: 2.2, vol: 0.035 }); },
      start() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.1, { type: "triangle", vol: 0.04, delay: i * 0.07 })); },
      achievement() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.13, { type: "square", vol: 0.028, delay: i * 0.085 })); },
      squash() { tone(240, 0.2, { type: "sawtooth", slide: 0.25, vol: 0.04 }); },
      key() { tone(1700 + Math.random() * 500, 0.014, { vol: 0.008 }); },
      error() { tone(170, 0.16, { type: "square", slide: 0.75, vol: 0.03 }); },
    };
  })();

  function syncSfxButton() {
    const b = $("#sfx-toggle");
    b.setAttribute("aria-pressed", String(SFX.on));
    $(".lbl b", b).textContent = SFX.on ? "ON" : "OFF";
  }
  $("#sfx-toggle").addEventListener("click", () => { SFX.set(!SFX.on); syncSfxButton(); });
  syncSfxButton();

  // Hover + click blips on interactive things
  let lastHover = null;
  document.addEventListener("pointerover", (e) => {
    const el = e.target.closest("[data-sfx], .tab, .slot, .quest, .cert, .c-card, .nav a, .hud-btn");
    if (el && el !== lastHover) SFX.hover();
    lastHover = el;
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest("a, button") && !e.target.closest("#bug, #sfx-toggle")) SFX.click();
  });

  /* ---------------- Toasts ---------------- */
  function toast({ kicker = "", name = "", desc = "", icon = "!", type = "" }) {
    const box = $("#toasts");
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.setAttribute("role", "status");
    el.innerHTML = `<span class="t-icon">${esc(icon)}</span><span><span class="t-kicker">${esc(kicker)}</span><span class="t-name">${esc(name)}</span>${desc ? `<span class="t-desc">${esc(desc)}</span>` : ""}</span>`;
    box.appendChild(el);
    const all = $$(".toast", box);
    if (all.length > 3) all[0].remove();
    setTimeout(() => {
      el.classList.add("out");
      setTimeout(() => el.remove(), 450);
    }, 4200);
  }

  /* ---------------- Achievements ---------------- */
  let got = new Set(store.get("dcg-ach", []).filter((id) => ACH.some((a) => a.id === id)));

  function renderAchCount() { $("#ach-count").textContent = `${got.size}/${ACH.length}`; }

  function renderAchList() {
    $("#ach-list").innerHTML = ACH.map((a) => {
      const has = got.has(a.id);
      return `<li class="${has ? "got" : ""}"><span class="a-icon">${esc(a.icon)}</span><span><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></span><span class="a-state">${has ? "UNLOCKED" : "LOCKED"}</span></li>`;
    }).join("");
    const pct = Math.round((got.size / ACH.length) * 100);
    $("#ach-fill").style.width = pct + "%";
    $("#ach-sum").textContent = `${got.size} of ${ACH.length} unlocked · ${pct}%`;
  }

  function unlock(id) {
    if (got.has(id)) return false;
    const a = ACH.find((x) => x.id === id);
    if (!a) return false;
    got.add(id);
    store.set("dcg-ach", [...got]);
    renderAchCount();
    toast({ kicker: "ACHIEVEMENT UNLOCKED", name: a.name, desc: a.desc, icon: a.icon });
    SFX.achievement();
    const btn = $("#ach-toggle");
    btn.classList.remove("bump");
    void btn.offsetWidth;
    btn.classList.add("bump");
    if ($("#ach-modal").open) renderAchList();
    if (got.size === ACH.length) {
      setTimeout(() => {
        toast({ kicker: "100% COMPLETE", name: "You found everything!", desc: "Thanks for playing. Enjoy the party.", icon: "★" });
        party(9000);
      }, 1400);
    }
    return true;
  }

  $("#ach-toggle").addEventListener("click", () => { renderAchList(); openDialog($("#ach-modal")); });
  $("#ach-reset").addEventListener("click", () => {
    got = new Set();
    store.set("dcg-ach", []);
    visited.clear();
    bgClicks = 0;
    renderAchCount();
    renderAchList();
    toast({ type: "info", kicker: "PROGRESS RESET", name: "Fresh save file", desc: "Go find them all again.", icon: "↺" });
  });
  renderAchCount();

  /* ---------------- Dialog helpers ---------------- */
  function openDialog(d) {
    if (!d.open) d.showModal();
    // The top layer sits above the custom cursor, so use the system cursor while a dialog is open
    document.body.classList.remove("has-cursor");
  }
  $$("dialog").forEach((d) => {
    d.addEventListener("click", (e) => {
      if (e.target === d || e.target.closest("[data-close]")) d.close();
    });
    d.addEventListener("close", () => {
      if (cursorOn && !document.querySelector("dialog[open]")) document.body.classList.add("has-cursor");
    });
  });

  /* ---------------- Party mode ---------------- */
  let partyTimer = null;
  function party(ms = 10000) {
    if (!window.BG) return;
    window.BG.setParty(true);
    clearTimeout(partyTimer);
    partyTimer = setTimeout(() => window.BG.setParty(false), ms);
    window.BG.burst(window.innerWidth / 2, window.innerHeight / 2, { big: true });
  }

  /* ---------------- Custom cursor ---------------- */
  let cursorOn = false;
  function initCursor() {
    if (!finePointer || reduce) return;
    cursorOn = true;
    document.body.classList.add("has-cursor");
    const ring = $("#cursor"), dot = $("#cursor-dot");
    let x = window.innerWidth / 2, y = window.innerHeight / 2, rx = x, ry = y;
    window.addEventListener("pointermove", (e) => {
      x = e.clientX; y = e.clientY;
      dot.style.transform = `translate(${x}px, ${y}px)`;
      document.body.classList.remove("cursor-hidden");
    }, { passive: true });
    document.addEventListener("mouseout", (e) => { if (!e.relatedTarget) document.body.classList.add("cursor-hidden"); });
    window.addEventListener("pointerdown", () => document.body.classList.add("cursor-down"));
    window.addEventListener("pointerup", () => document.body.classList.remove("cursor-down"));
    const HOVER = "a, button, input, .slot, .cert, .quest, .tab, .c-card, [data-sfx]";
    document.addEventListener("pointerover", (e) => {
      document.body.classList.toggle("cursor-hover", !!e.target.closest(HOVER));
    });
    (function loop() {
      rx += (x - rx) * 0.22;
      ry += (y - ry) * 0.22;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      requestAnimationFrame(loop);
    })();
  }

  /* ---------------- Boot screen ---------------- */
  function boot() {
    const root = document.documentElement;
    if (!root.classList.contains("js-boot")) { afterStart(); return; }

    document.body.classList.add("booting");
    const log = $("#boot-log");
    const fill = $("#boot-fill");
    const startBtn = $("#boot-start");
    const lines = [
      ["DCG-BIOS v20.26 (cozy edition)", "hl"],
      ["Detecting player ........... ", "", "Daniel C. Galam"],
      ["Loading java.jar ........... ", "", "OK"],
      ["Loading unity6.pak ......... ", "", "OK"],
      ["Compiling rust crates ...... ", "", "OK"],
      ["Brewing coffee ............. ", "", "OK"],
      ["Dimming the lights ......... ", "", "OK"],
      ["All systems ready. Welcome, player.", "hl"],
    ];
    let i = 0;
    let started = false;
    let autoTimer = null;

    const tick = setInterval(() => {
      if (i >= lines.length) {
        clearInterval(tick);
        startBtn.classList.add("show");
        autoTimer = setTimeout(start, 1100);
        return;
      }
      const [txt, cls, ok] = lines[i];
      const span = document.createElement("div");
      span.innerHTML = `<span class="${cls}">${esc(txt)}</span>${ok ? `<span class="ok">${esc(ok)}</span>` : ""}`;
      log.appendChild(span);
      i++;
      fill.style.width = Math.round((i / lines.length) * 100) + "%";
    }, 165);

    function start() {
      if (started) return;
      started = true;
      clearInterval(tick);
      clearTimeout(autoTimer);
      try { sessionStorage.setItem("dcg-booted", "1"); } catch { /* ignore */ }
      $("#boot").classList.add("done");
      document.body.classList.remove("booting");
      window.removeEventListener("keydown", start);
      window.removeEventListener("pointerdown", start);
      SFX.start();
      afterStart();
    }
    window.addEventListener("keydown", start);
    window.addEventListener("pointerdown", start);
  }

  function afterStart() {
    setTimeout(() => unlock("start"), 600);
    const h1 = $(".glitch");
    if (!reduce) {
      h1.classList.add("glitching");
      setTimeout(() => h1.classList.remove("glitching"), 520);
      // An occasional glitch keeps the title feeling alive
      setInterval(() => {
        if (document.hidden) return;
        h1.classList.add("glitching");
        setTimeout(() => h1.classList.remove("glitching"), 260);
      }, 7000);
    }
    startTyping();
    setXP();
    Bug.start();
  }

  /* ---------------- Typed roles ---------------- */
  function startTyping() {
    const el = $("#typed");
    const roles = S.roles;
    if (reduce) {
      let k = 0;
      setInterval(() => { k = (k + 1) % roles.length; el.textContent = roles[k]; }, 3000);
      return;
    }
    let r = 0, c = roles[0].length, del = true;
    const step = () => {
      const word = roles[r];
      if (del) {
        c--;
        if (c <= 0) { del = false; r = (r + 1) % roles.length; }
      } else {
        c++;
        if (c >= roles[r].length) { del = true; el.textContent = roles[r]; return setTimeout(step, 2200); }
      }
      el.textContent = (del ? word : roles[r]).slice(0, Math.max(0, c));
      setTimeout(step, del ? 38 : 70);
    };
    setTimeout(step, 2400);
  }

  /* ---------------- XP bar + counters ---------------- */
  function setXP() {
    const start = new Date(S.schoolStart).getTime();
    const end = new Date(S.schoolEnd).getTime();
    const pct = Math.max(0, Math.min(100, Math.round(((Date.now() - start) / (end - start)) * 100)));
    setTimeout(() => {
      $("#xp-fill").style.width = pct + "%";
      animateNumber($("#xp-pct"), pct, "%");
    }, 300);
  }

  function animateNumber(el, to, suffix = "") {
    if (reduce) { el.textContent = to + suffix; return; }
    const dur = 1300;
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * e) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------------- Tilt + glare ---------------- */
  function initTilt(root = document) {
    if (!finePointer || reduce) return;
    $$(".tilt", root).forEach((el) => {
      if (el.dataset.tiltReady) return;
      el.dataset.tiltReady = "1";
      const max = el.classList.contains("player-card") ? 9 : 5;
      const glare = document.createElement("span");
      glare.className = "tilt-glare";
      el.appendChild(glare);
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.classList.add("tilting");
        el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) translateY(-4px)`;
        el.style.setProperty("--mx", px * 100 + "%");
        el.style.setProperty("--my", py * 100 + "%");
      });
      el.addEventListener("pointerleave", () => {
        el.classList.remove("tilting");
        el.style.transform = "";
      });
    });
  }

  /* ---------------- Reveal on scroll ---------------- */
  const revealIO = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            revealIO.unobserve(en.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 })
    : null;
  function observeReveals(root = document) {
    $$(".reveal:not(.in)", root).forEach((el) => (revealIO ? revealIO.observe(el) : el.classList.add("in")));
  }

  // Count-up numbers when they come into view
  const countIO = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            animateNumber(en.target, Number(en.target.dataset.count));
            countIO.unobserve(en.target);
          }
        });
      }, { threshold: 0.5 })
    : null;
  $$("[data-count]").forEach((el) => (countIO ? countIO.observe(el) : (el.textContent = el.dataset.count)));

  /* ---------------- HUD / navigation ---------------- */
  const hud = $("#hud");
  const onScroll = () => hud.classList.toggle("scrolled", window.scrollY > 20);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const nav = $("#nav");
  const menuBtn = $("#menu-toggle");
  menuBtn.addEventListener("click", () => {
    const open = !nav.classList.contains("open");
    nav.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
  });
  nav.addEventListener("click", (e) => {
    if (e.target.closest("a")) { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
  });
  document.addEventListener("click", (e) => {
    if (nav.classList.contains("open") && !e.target.closest("#nav, #menu-toggle")) {
      nav.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    }
  });

  const SECTIONS = ["home", "about", "skills", "quests", "trophies", "journey", "contact"];
  const visited = new Set();
  if ("IntersectionObserver" in window) {
    const secIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = en.target.id;
        $$(".nav a").forEach((a) => a.classList.toggle("active", a.dataset.sec === id));
        visited.add(id);
        if (SECTIONS.every((s) => visited.has(s))) unlock("explorer");
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    SECTIONS.forEach((id) => { const el = document.getElementById(id); if (el) secIO.observe(el); });
  }

  /* ---------------- Skills ---------------- */
  function renderSkills() {
    const cats = window.SKILL_CATS;
    const skills = window.SKILLS;
    const tabs = $("#skill-tabs");
    const inv = $("#inventory");
    const counts = {};
    skills.forEach((s) => (counts[s.c] = (counts[s.c] || 0) + 1));

    tabs.innerHTML =
      `<button class="tab active" data-cat="all" type="button" role="tab" aria-selected="true">All<span class="n">${skills.length}</span></button>` +
      Object.entries(cats).map(([k, v]) => `<button class="tab" data-cat="${k}" type="button" role="tab" aria-selected="false">${esc(v.label)}<span class="n">${counts[k] || 0}</span></button>`).join("");

    inv.innerHTML = skills.map((s, i) => {
      const cat = cats[s.c];
      return `<div class="slot" tabindex="0" data-cat="${s.c}" style="--cat:${cat.color};animation-delay:${Math.min(i * 14, 500)}ms">
        <span class="glyph">${esc(s.g)}</span>
        <span class="name">${esc(s.n)}</span>
        <span class="cat">${esc(cat.label)}</span>
        <span class="tip" role="tooltip"><b>${s.u ? "USED IN" : "IN MY TOOLKIT"}</b>${esc(s.u || "Part of my skill set.")}</span>
      </div>`;
    }).join("");

    tabs.addEventListener("click", (e) => {
      const b = e.target.closest(".tab");
      if (!b) return;
      $$(".tab", tabs).forEach((t) => { t.classList.toggle("active", t === b); t.setAttribute("aria-selected", String(t === b)); });
      const cat = b.dataset.cat;
      let k = 0;
      $$(".slot", inv).forEach((sl) => {
        const show = cat === "all" || sl.dataset.cat === cat;
        sl.hidden = !show;
        sl.classList.remove("open");
        if (show) {
          sl.style.animation = "none";
          void sl.offsetWidth;
          sl.style.animation = "";
          sl.style.animationDelay = `${k++ * 22}ms`;
        }
      });
    });

    // Keep tooltips on screen
    const placeTip = (sl) => {
      const tip = $(".tip", sl);
      tip.style.marginLeft = "0px";
      const r = tip.getBoundingClientRect();
      let shift = 0;
      if (r.left < 10) shift = 10 - r.left;
      else if (r.right > window.innerWidth - 10) shift = window.innerWidth - 10 - r.right;
      tip.style.marginLeft = shift + "px";
    };
    const placeSoon = (sl) => requestAnimationFrame(() => placeTip(sl)); // after :hover shows the tip
    inv.addEventListener("pointerover", (e) => { const sl = e.target.closest(".slot"); if (sl) placeSoon(sl); });
    inv.addEventListener("focusin", (e) => { const sl = e.target.closest(".slot"); if (sl) placeSoon(sl); });
    // Tap to show a tooltip on touch screens
    inv.addEventListener("click", (e) => {
      const sl = e.target.closest(".slot");
      $$(".slot.open", inv).forEach((o) => o !== sl && o.classList.remove("open"));
      if (sl) { sl.classList.toggle("open"); placeSoon(sl); }
    });
  }

  /* ---------------- Quests ---------------- */
  function linkHTML(l, cls) {
    const arrow = l.kind === "live" ? "↗" : "</>";
    return `<a class="${cls}" href="${l.url}" target="_blank" rel="noopener">${esc(l.label)} <span aria-hidden="true">${arrow}</span></a>`;
  }

  function renderQuests() {
    const grid = $("#quest-grid");
    grid.innerHTML = PROJECTS.map((p, i) => {
      const chips = p.stack.slice(0, 5).map((s) => `<li class="chip">${esc(s)}</li>`).join("") +
        (p.stack.length > 5 ? `<li class="chip">+${p.stack.length - 5}</li>` : "");
      const links = p.links.slice(0, 2).map((l) => linkHTML(l, "q-link")).join("");
      return `<article class="quest panel tilt reveal r-${p.rarity}" data-id="${p.id}" data-types="${p.types.join(" ")}" style="transition-delay:${(i % 3) * 70}ms">
        <div class="quest-cover">
          ${pixelSVG(p.icon)}
          ${p.cover ? `<img class="cover" src="${p.cover}" alt="" loading="lazy">` : ""}
          <span class="rarity pixel">${p.rarity.toUpperCase()}</span>
          <span class="q-year">${p.year}</span>
          ${p.badge ? `<span class="q-badge">★ ${esc(p.badge.split(",")[0])}</span>` : ""}
        </div>
        <div class="quest-body">
          <p class="q-role">${esc(p.role)}</p>
          <h3>${esc(p.title)}</h3>
          <p class="tag">${esc(p.tagline)}</p>
          <ul class="chips">${chips}</ul>
          <div class="q-actions">
            <button class="btn btn-sm btn-primary" type="button" data-open="${p.id}">View quest</button>
            ${links}
          </div>
        </div>
      </article>`;
    }).join("");

    // If an external cover image fails, the pixel icon underneath shows instead
    $$("img.cover", grid).forEach((img) => img.addEventListener("error", () => img.remove()));

    grid.addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const card = e.target.closest(".quest");
      if (card) openQuest(card.dataset.id);
    });

    $("#quest-filters").addEventListener("click", (e) => {
      const b = e.target.closest(".tab");
      if (!b) return;
      $$("#quest-filters .tab").forEach((t) => t.classList.toggle("active", t === b));
      const f = b.dataset.filter;
      $$(".quest", grid).forEach((card) => {
        const show = f === "all" || card.dataset.types.split(" ").includes(f);
        card.classList.toggle("hide", !show);
        if (show) card.classList.add("in");
      });
    });
  }

  let questIdx = 0;
  function openQuest(id) {
    const idx = typeof id === "number" ? id : PROJECTS.findIndex((p) => p.id === id);
    if (idx < 0 || idx >= PROJECTS.length) return false;
    questIdx = idx;
    renderQuestModal();
    openDialog($("#quest-modal"));
    unlock("inspector");
    return true;
  }

  function renderQuestModal() {
    const p = PROJECTS[questIdx];
    const prev = PROJECTS[(questIdx - 1 + PROJECTS.length) % PROJECTS.length];
    const next = PROJECTS[(questIdx + 1) % PROJECTS.length];
    const box = $("#qm-content");
    box.className = "modal-inner r-" + p.rarity;
    box.innerHTML = `
      <button class="icon-btn modal-close" type="button" data-close aria-label="Close">✕</button>
      <div class="qm-cover quest-cover">
        ${pixelSVG(p.icon)}
        ${p.cover ? `<img class="cover" src="${p.cover}" alt="${esc(p.title)} key art">` : ""}
        <span class="rarity pixel">${p.rarity.toUpperCase()} QUEST</span>
        <span class="q-year">${p.year}</span>
        ${p.badge ? `<span class="q-badge">★ ${esc(p.badge)}</span>` : ""}
      </div>
      <div class="qm-body">
        <h2 id="qm-title">${esc(p.title)}</h2>
        <p class="qm-meta">${esc(p.role)}<span class="sep">/</span>${esc(p.context)}</p>
        <p class="qm-tag">${esc(p.tagline)}</p>
        <p class="qm-section">// OBJECTIVES COMPLETED</p>
        <ul class="qm-list">${p.bullets.map((b) => `<li>${b}</li>`).join("")}</ul>
        <p class="qm-section">// LOADOUT</p>
        <ul class="chips">${p.stack.map((s) => `<li class="chip">${esc(s)}</li>`).join("")}</ul>
        <div class="qm-links">${p.links.map((l, i) => linkHTML(l, i === 0 ? "btn btn-sm btn-primary" : "btn btn-sm")).join("")}</div>
      </div>
      <div class="qm-nav">
        <button type="button" data-qnav="-1">← ${esc(prev.title)}</button>
        <span>${questIdx + 1} / ${PROJECTS.length}</span>
        <button type="button" data-qnav="1">${esc(next.title)} →</button>
      </div>`;
    $$("img.cover", box).forEach((img) => img.addEventListener("error", () => img.remove()));
    box.scrollTop = 0;
    $("#quest-modal").scrollTop = 0;
  }

  $("#quest-modal").addEventListener("click", (e) => {
    const nb = e.target.closest("[data-qnav]");
    if (!nb) return;
    questIdx = (questIdx + Number(nb.dataset.qnav) + PROJECTS.length) % PROJECTS.length;
    renderQuestModal();
  });

  /* ---------------- Trophies ---------------- */
  function renderTrophies() {
    $("#awards").innerHTML = window.AWARDS.map((a, i) => {
      const icon = a.tier === "gold" ? pixelSVG("trophy") : pixelSVG("medal", "px", a.tier === "lilac" ? { A: "#cdbcff", W: "#f6f2ff" } : null);
      return `<div class="award panel corners reveal t-${a.tier}" style="transition-delay:${i * 90}ms">
        ${icon}
        <div><p class="place">${esc(a.place.toUpperCase())}</p><h4>${esc(a.title)}</h4><p>${esc(a.org)} · ${esc(a.date)}</p></div>
      </div>`;
    }).join("");

    $("#cert-count").textContent = `${CERTS.length} collected · click to inspect`;
    $("#cert-grid").innerHTML = CERTS.map((c, i) => `
      <button class="cert reveal" type="button" data-cert="${i}" style="transition-delay:${(i % 4) * 60}ms" aria-label="View certificate: ${esc(c.title)}">
        <span class="thumb"><img src="assets/certs/thumbs/${c.file}" alt="" loading="lazy" width="640" height="452"></span>
        <span class="kind">${esc(c.kind.toUpperCase())}</span>
        <span class="zoom" aria-hidden="true">⤢</span>
        <span class="info"><span class="t">${esc(c.title)}</span><span class="d">${esc(c.date)}</span></span>
      </button>`).join("");
    $("#cert-grid").addEventListener("click", (e) => {
      const b = e.target.closest("[data-cert]");
      if (b) openCert(Number(b.dataset.cert));
    });

    $("#side-quests").innerHTML = window.SEMINARS.map((s) => `
      <li><span class="chk" aria-hidden="true">✓</span><span><span class="sq-date">${esc(s.date)}</span><span class="sq-title">${esc(s.title)}</span><span class="sq-org">${esc(s.org)}</span></span></li>`).join("");
  }

  let certIdx = 0;
  function openCert(i) {
    certIdx = (i + CERTS.length) % CERTS.length;
    const c = CERTS[certIdx];
    const img = $("#lb-img");
    img.src = "assets/certs/" + c.file;
    img.alt = "Certificate: " + c.title;
    $("#lb-title").textContent = c.title;
    $("#lb-meta").textContent = `${c.org} · ${c.date}`;
    $("#lb-count").textContent = `${certIdx + 1} / ${CERTS.length}`;
    openDialog($("#lightbox"));
    unlock("collector");
  }
  $(".lb-prev").addEventListener("click", () => openCert(certIdx - 1));
  $(".lb-next").addEventListener("click", () => openCert(certIdx + 1));
  // Swipe between certificates on touch screens
  let swipeX = null;
  $("#lightbox").addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") swipeX = e.clientX; });
  $("#lightbox").addEventListener("pointerup", (e) => {
    if (swipeX === null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 50) openCert(certIdx + (dx < 0 ? 1 : -1));
  });

  /* ---------------- Journey ---------------- */
  function renderJourney() {
    const li = (x) => `<li class="${x.now ? "now" : ""}"><span class="when">${esc(x.when)}</span>${x.now ? '<span class="now-tag">NOW</span>' : ""}<span class="ttl">${esc(x.title)}</span><span class="sub">${esc(x.sub)}</span></li>`;
    $("#edu").innerHTML = window.EDUCATION.map(li).join("");
    $("#lead").innerHTML = window.LEADERSHIP.map(li).join("");
  }

  /* ---------------- Contact ---------------- */
  async function copyEmail() {
    let ok = false;
    try { await navigator.clipboard.writeText(S.email); ok = true; } catch {
      const ta = document.createElement("textarea");
      ta.value = S.email;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      ta.remove();
    }
    toast(ok
      ? { type: "info", kicker: "COPIED", name: S.email, desc: "Email copied to your clipboard.", icon: "✓" }
      : { type: "info", kicker: "EMAIL", name: S.email, desc: "Copy it from here.", icon: "✉" });
    unlock("recruiter");
    return ok;
  }
  $("#copy-email").addEventListener("click", copyEmail);
  document.addEventListener("click", (e) => { if (e.target.closest("[data-cv]")) unlock("recruiter"); });

  function downloadCV() {
    const a = document.createElement("a");
    a.href = S.cv;
    a.download = "Daniel-C-Galam-CV.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    unlock("recruiter");
  }

  /* ---------------- Background clicks ---------------- */
  let bgClicks = 0;
  document.addEventListener("bg:click", () => {
    SFX.pop();
    bgClicks++;
    if (bgClicks >= 10) unlock("ripple");
  });

  /* ---------------- Konami code ---------------- */
  const KONAMI = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
  let kIdx = 0;
  window.addEventListener("keydown", (e) => {
    if (e.target.matches && e.target.matches("input, textarea")) return;
    const k = e.key.toLowerCase();
    if (k === KONAMI[kIdx]) {
      kIdx++;
      if (kIdx === KONAMI.length) {
        kIdx = 0;
        if (!unlock("konami")) toast({ type: "info", kicker: "CHEAT CODE", name: "Party mode!", desc: "+30 lives. Just kidding.", icon: "↑↑" });
        party(10000);
      }
    } else {
      kIdx = k === KONAMI[0] ? 1 : 0;
    }
  });

  /* ---------------- Keyboard shortcuts for dialogs ---------------- */
  window.addEventListener("keydown", (e) => {
    if ($("#lightbox").open) {
      if (e.key === "ArrowRight") openCert(certIdx + 1);
      if (e.key === "ArrowLeft") openCert(certIdx - 1);
    } else if ($("#quest-modal").open) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        questIdx = (questIdx + (e.key === "ArrowRight" ? 1 : -1) + PROJECTS.length) % PROJECTS.length;
        renderQuestModal();
      }
    }
  });

  /* ---------------- Bug easter egg ---------------- */
  const Bug = (() => {
    const el = $("#bug");
    el.innerHTML = pixelSVG("bug", "");
    let active = false, raf = 0, timer = 0;
    function schedule(ms) { clearTimeout(timer); timer = setTimeout(spawn, ms); }
    function hide() { active = false; cancelAnimationFrame(raf); el.hidden = true; el.classList.remove("squashed"); }
    function spawn(force) {
      const busy = document.hidden || document.querySelector("dialog[open]") || document.body.classList.contains("booting");
      if (active || (busy && !force)) { schedule(8000); return; }
      active = true;
      el.hidden = false;
      el.classList.remove("squashed");
      const fromLeft = Math.random() < 0.5;
      const dir = fromLeft ? 1 : -1;
      const baseY = rand(window.innerHeight * 0.35, window.innerHeight - 90);
      let x = fromLeft ? -50 : window.innerWidth + 10;
      const speed = rand(1.1, 1.7);
      let n = 0;
      const step = () => {
        n++;
        x += dir * speed;
        const y = baseY + Math.sin(n / 9) * 6;
        const ang = (dir > 0 ? 90 : -90) + Math.cos(n / 9) * 12;
        const tr = `translate(${x}px, ${y}px) rotate(${ang}deg)`;
        el.style.transform = tr;
        el.style.setProperty("--t", tr);
        if ((dir > 0 && x > window.innerWidth + 60) || (dir < 0 && x < -70)) {
          hide();
          schedule(rand(45000, 80000));
          return;
        }
        raf = requestAnimationFrame(step);
      };
      step();
    }
    el.addEventListener("click", () => {
      if (!active || el.classList.contains("squashed")) return;
      cancelAnimationFrame(raf);
      el.classList.add("squashed");
      SFX.squash();
      const r = el.getBoundingClientRect();
      if (window.BG) window.BG.burst(r.left + r.width / 2, r.top + r.height / 2, { big: true });
      if (!unlock("bug")) toast({ type: "info", kicker: "SQUASHED", name: "Another bug fixed", desc: "Ship it.", icon: "✱" });
      setTimeout(() => { hide(); schedule(rand(60000, 100000)); }, 520);
    });
    return {
      start() { if (!reduce) schedule(20000); },
      summon() { clearTimeout(timer); if (!active) spawn(true); },
    };
  })();

  /* ---------------- Public API (used by the terminal) ---------------- */
  window.DCG = {
    openQuest, openCert, unlock, toast, copyEmail, downloadCV, party, pixelSVG,
    sfx: SFX,
    summonBug: () => Bug.summon(),
    goTo(id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); return !!el; },
    achievements: () => ({ got: [...got], all: ACH }),
  };

  /* ---------------- Init ---------------- */
  renderSkills();
  renderQuests();
  renderTrophies();
  renderJourney();
  observeReveals();
  initTilt();
  initCursor();
  boot();
})();
