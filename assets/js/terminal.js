/* ==========================================================================
   Interactive terminal in the contact section
   ========================================================================== */
(() => {
  "use strict";
  const body = document.getElementById("term-body");
  const form = document.getElementById("term-form");
  const input = document.getElementById("term-in");
  const term = document.getElementById("terminal");
  if (!body || !form || !input) return;

  const S = window.SITE;
  const D = () => window.DCG || {};
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const history = [];
  let hIdx = 0;
  let firstRun = true;

  function print(html, cls = "") {
    const div = document.createElement("div");
    div.className = "line " + cls;
    div.innerHTML = html;
    body.appendChild(div);
    body.scrollTop = body.scrollHeight;
  }
  const blank = () => print("&nbsp;");

  const SECTIONS = { home: "home", top: "home", about: "about", bio: "about", skills: "skills", inventory: "skills", quests: "quests", projects: "quests", trophies: "trophies", awards: "trophies", certs: "trophies", journey: "journey", education: "journey", contact: "contact" };

  const COMMANDS = {
    help: {
      desc: "list commands",
      run() {
        print('<span class="hl">Available commands</span>');
        const rows = [
          ["whoami", "who is Daniel?"],
          ["about", "short bio"],
          ["skills", "inventory by category"],
          ["quests", "list projects"],
          ["open &lt;n&gt;", "open quest number n"],
          ["awards", "trophies won"],
          ["certs", "certificates collected"],
          ["education", "the campaign so far"],
          ["contact", "how to reach me"],
          ["email", "copy my email"],
          ["cv", "download my CV"],
          ["github", "open my GitHub"],
          ["goto &lt;section&gt;", "jump to a section"],
          ["achievements", "your progress"],
          ["sfx on|off", "toggle sound effects"],
          ["clear", "clear the screen"],
        ];
        rows.forEach(([c, d]) => {
          const visible = c.replace(/&[lg]t;/g, "x").length;
          print(`  <span class="cy">${c}</span>${" ".repeat(Math.max(1, 18 - visible))}<span class="muted">${d}</span>`);
        });
        print('<span class="muted">  ...and a few secrets. Try being polite, or sneaky.</span>');
      },
    },
    whoami: {
      run() {
        print("You're <span class=\"hl\">guest</span>. I'm <b>Daniel C. Galam</b>:");
        print("a full-stack &amp; game developer from Davao City, Philippines,");
        print("and a 4th-year BSIT student at Assumption College of Davao.");
      },
    },
    about: {
      run() {
        print("I build full-stack web apps, 3D games and Rust systems.");
        print("Shipped: a Unity farming sim with a Gemini-powered AI advisor, a barangay");
        print("health records system, and a tamper-evident ledger in Rust (88 tests).");
        print('Looking for: <span class="hl">Application/Web/Game Full-Stack Developer</span> roles,');
        print("with the goal of growing into a Project Manager.");
      },
    },
    skills: {
      run() {
        const cats = window.SKILL_CATS;
        Object.entries(cats).forEach(([k, v]) => {
          const list = window.SKILLS.filter((s) => s.c === k).map((s) => s.n).join(", ");
          print(`<span style="color:${v.color}">${esc(v.label.padEnd(17))}</span>${esc(list)}`);
        });
      },
    },
    quests: {
      run() {
        window.PROJECTS.forEach((p, i) => {
          print(`  <span class="hl">[${i + 1}]</span> <button class="link" type="button" data-term-open="${i}">${esc(p.title)}</button> <span class="muted">· ${p.year} · ${esc(p.role)}</span>`);
        });
        print('<span class="muted">Type <span class="cy">open 1</span> (or click a title) for details.</span>');
      },
    },
    open: {
      run(args) {
        const n = parseInt(args[0], 10);
        if (!n) {
          const q = (args.join(" ") || "").toLowerCase();
          const idx = window.PROJECTS.findIndex((p) => q && (p.id.includes(q) || p.title.toLowerCase().includes(q)));
          if (idx >= 0) { D().openQuest(idx); print(`Opening <span class="hl">${esc(window.PROJECTS[idx].title)}</span>...`); return; }
          print('usage: <span class="cy">open &lt;number&gt;</span>, see <span class="cy">quests</span>', "err");
          return;
        }
        if (D().openQuest(n - 1)) print(`Opening <span class="hl">${esc(window.PROJECTS[n - 1].title)}</span>...`);
        else print(`No quest #${n}. There are ${window.PROJECTS.length}.`, "err");
      },
    },
    awards: {
      run() {
        window.AWARDS.forEach((a) => print(`  <span class="hl">${esc(a.place.padEnd(11))}</span>${esc(a.title)} <span class="muted">· ${esc(a.org)}, ${esc(a.date)}</span>`));
      },
    },
    certs: {
      run() {
        print(`<span class="hl">${window.CERTS.length}</span> certificates in the trophy room:`);
        window.CERTS.forEach((c, i) => print(`  <button class="link" type="button" data-term-cert="${i}">${esc(c.title)}</button> <span class="muted">· ${esc(c.date)}</span>`));
      },
    },
    education: {
      run() {
        window.EDUCATION.forEach((e) => print(`  <span class="hl">${esc(e.when.padEnd(15))}</span>${esc(e.title)} <span class="muted">· ${esc(e.sub)}</span>`));
        print('<span class="muted">Leadership: four years as an officer of LITS (League of IT Students).</span>');
      },
    },
    contact: {
      run() {
        print(`  email   <a href="mailto:${S.email}">${S.email}</a>`);
        print(`  github  <a href="${S.github}" target="_blank" rel="noopener">github.com/${S.handle}</a>`);
        print(`  cv      <button class="link" type="button" data-term-run="cv">download PDF</button>`);
      },
    },
    email: {
      run() {
        D().copyEmail();
        print(`Copied <span class="hl">${S.email}</span> to your clipboard.`);
      },
    },
    cv: {
      run() {
        D().downloadCV();
        print("Downloading <span class=\"hl\">Daniel-C-Galam-CV.pdf</span> ...");
      },
    },
    github: {
      run() {
        window.open(S.github, "_blank", "noopener");
        print(`Opening <a href="${S.github}" target="_blank" rel="noopener">github.com/${S.handle}</a> ...`);
      },
    },
    goto: {
      run(args) {
        const key = (args[0] || "").toLowerCase();
        const id = SECTIONS[key];
        if (!id) { print(`usage: goto ${Object.keys(SECTIONS).filter((k, i, a) => a.indexOf(k) === i).slice(0, 8).join(" | ")}`, "err"); return; }
        D().goTo(id);
        print(`Fast-travelling to <span class="hl">${esc(id)}</span>...`);
      },
    },
    achievements: {
      run() {
        const { got, all } = D().achievements();
        print(`<span class="hl">${got.length}/${all.length}</span> achievements unlocked`);
        all.forEach((a) => {
          const has = got.includes(a.id);
          print(`  ${has ? '<span class="ok" style="color:var(--green)">[x]</span>' : '<span class="muted">[ ]</span>'} ${esc(a.name)} <span class="muted">· ${has ? esc(a.desc) : "???"}</span>`);
        });
      },
    },
    sfx: {
      run(args) {
        const v = (args[0] || "").toLowerCase();
        const sfx = D().sfx;
        if (v !== "on" && v !== "off") { print(`sfx is ${sfx.on ? "on" : "off"}. usage: sfx on | sfx off`); return; }
        sfx.set(v === "on");
        const btn = document.getElementById("sfx-toggle");
        btn.setAttribute("aria-pressed", String(sfx.on));
        btn.querySelector(".lbl b").textContent = sfx.on ? "ON" : "OFF";
        print(`Sound effects <span class="hl">${v}</span>.`);
      },
    },
    clear: { run() { body.innerHTML = ""; } },
    date: { run() { print(new Date().toString()); } },
    echo: { run(args, raw) { print(esc(raw.replace(/^echo\s?/i, ""))); } },
    ls: {
      run() {
        print('<span class="cy">about.txt</span>  <span class="cy">skills.inv</span>  <span class="hl">quests/</span>  <span class="hl">trophies/</span>  <span class="cy">cv.pdf</span>  <span class="muted">.secrets</span>');
      },
    },
    cat: {
      run(args) {
        const f = (args[0] || "").toLowerCase();
        const map = { "about.txt": "about", "skills.inv": "skills", "cv.pdf": "cv", "quests": "quests", "quests/": "quests", "trophies": "certs", "trophies/": "certs" };
        if (f === ".secrets") { print("Nice try. Hints: ↑↑↓↓←→←→BA · bugs crawl by sometimes · be polite: <span class=\"cy\">hire</span>"); return; }
        if (map[f]) { run(map[f]); return; }
        print(`cat: ${esc(f || "?")}: No such file`, "err");
      },
    },
    hire: {
      run() {
        print('<span class="hl">Excellent choice.</span> Opening a direct line to Daniel...');
        print(`Email him at <a href="mailto:${S.email}?subject=Let's%20work%20together">${S.email}</a>, or grab the <button class="link" type="button" data-term-run="cv">CV</button>.`);
        const r = term.getBoundingClientRect();
        if (window.BG) window.BG.burst(r.left + r.width / 2, r.top + 40, { big: true });
      },
    },
    sudo: {
      run(args) {
        if (args.join(" ").toLowerCase().includes("hire")) { run("hire"); return; }
        print("guest is not in the sudoers file. This incident will be reported to... Daniel's inbox.", "err");
        print('<span class="muted">(Psst: <span class="cy">hire</span> works without sudo.)</span>');
      },
    },
    party: { run() { D().party(10000); print("🎉 Party mode for 10 seconds."); } },
    bug: { run() { D().summonBug(); print("A wild bug appeared! Squash it before it ships."); } },
    hello: { run() { print("Hey there! 👋 Type <span class=\"cy\">help</span> to look around."); } },
    exit: { run() { print("There is no escape. (Try scrolling up instead.)"); } },
  };
  const ALIASES = { projects: "quests", "?": "help", hi: "hello", hey: "hello", trophies: "certs", certificates: "certs", edu: "education", cls: "clear", resume: "cv", mail: "email", achievement: "achievements" };

  function run(raw) {
    const parts = raw.trim().split(/\s+/);
    const name = (parts[0] || "").toLowerCase();
    const key = COMMANDS[name] ? name : ALIASES[name];
    if (!key) {
      print(`command not found: ${esc(name)}. Type <span class="cy">help</span>.`, "err");
      D().sfx && D().sfx.error();
      return;
    }
    COMMANDS[key].run(parts.slice(1), raw.trim());
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = input.value;
    input.value = "";
    if (!raw.trim()) { print('<span class="cmd"><span class="p">guest@dcg:~$</span></span>'); return; }
    print(`<span class="cmd"><span class="p">guest@dcg:~$</span> ${esc(raw)}</span>`);
    history.push(raw);
    hIdx = history.length;
    run(raw);
    if (firstRun) { firstRun = false; D().unlock && D().unlock("hacker"); }
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") {
      if (hIdx > 0) { hIdx--; input.value = history[hIdx]; }
      e.preventDefault();
    } else if (e.key === "ArrowDown") {
      if (hIdx < history.length - 1) { hIdx++; input.value = history[hIdx]; } else { hIdx = history.length; input.value = ""; }
      e.preventDefault();
    } else if (e.key === "Tab") {
      const v = input.value.trim().toLowerCase();
      if (!v || v.includes(" ")) return;
      const matches = Object.keys(COMMANDS).filter((c) => c.startsWith(v));
      if (matches.length === 1) { input.value = matches[0] + " "; e.preventDefault(); }
      else if (matches.length > 1) { print(`<span class="muted">${matches.join("  ")}</span>`); e.preventDefault(); }
    } else if (e.key.length === 1 && D().sfx) {
      D().sfx.key();
    }
  });

  // Clicking anywhere in the terminal focuses the prompt (unless you're selecting text or clicking a link)
  term.addEventListener("click", (e) => {
    const runBtn = e.target.closest("[data-term-run]");
    const openBtn = e.target.closest("[data-term-open]");
    const certBtn = e.target.closest("[data-term-cert]");
    if (runBtn) { run(runBtn.dataset.termRun); return; }
    if (openBtn) { D().openQuest(Number(openBtn.dataset.termOpen)); return; }
    if (certBtn) { D().openCert(Number(certBtn.dataset.termCert)); return; }
    if (e.target.closest("a")) return;
    if (String(window.getSelection())) return;
    input.focus({ preventScroll: true });
  });

  // Welcome message
  print('<span class="hl">DCG terminal</span> <span class="muted">v1.0 · cozy shell</span>');
  print('Welcome, guest. Type <span class="cy">help</span> to see what you can do.');
  print('<span class="muted">Try: whoami · quests · open 1 · contact · hire</span>');
  blank();
})();
