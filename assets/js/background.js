/* ==========================================================================
   Interactive background
   - Glowing "embers" drift upward and link up into constellations near the cursor
   - A warm lamp glow follows the mouse
   - A retro grid floor sits behind the hero and fades out as you scroll
   - Clicking empty space sends a shockwave and a burst of pixels
   ========================================================================== */
(() => {
  const canvas = document.getElementById("bg");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const PALETTE = [
    [255, 180, 84], // amber
    [92, 225, 230], // cyan
    [255, 92, 138], // pink
    [180, 156, 255], // lilac
    [255, 180, 84], // amber again: warmer overall mix
  ];

  let W = 0, H = 0, DPR = 1;
  let particles = [];
  const waves = [];
  const sparks = [];
  const mouse = { x: -9999, y: -9999, sx: 0, sy: 0, inside: false };
  let party = false;
  let partyHue = 0;
  let lastScroll = window.scrollY;
  let scrollShift = 0;
  let t = 0;
  let running = true;

  // Pre-rendered glow sprites, one per colour (cheaper than shadowBlur)
  const sprites = PALETTE.map((c) => makeSprite(c));
  function makeSprite([r, g, b]) {
    const s = document.createElement("canvas");
    const size = 64;
    s.width = s.height = size;
    const c = s.getContext("2d");
    const grd = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, `rgba(${r},${g},${b},1)`);
    grd.addColorStop(0.18, `rgba(${r},${g},${b},0.85)`);
    grd.addColorStop(0.45, `rgba(${r},${g},${b},0.18)`);
    grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = grd;
    c.fillRect(0, 0, size, size);
    return s;
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  function makeParticle(anyY = true) {
    const z = rand(0.35, 1.2); // depth: bigger + faster when closer
    const ci = Math.floor(Math.random() * PALETTE.length);
    const bvx = rand(-0.12, 0.12) * z;
    const bvy = -rand(0.06, 0.32) * z;
    return {
      x: rand(0, W),
      y: anyY ? rand(0, H) : H + 20,
      z, ci, bvx, bvy, vx: bvx, vy: bvy,
      r: rand(0.7, 1.9) * z,
      tw: rand(0, Math.PI * 2),
      tws: rand(0.01, 0.035),
    };
  }

  function targetCount() {
    const area = W * H;
    const base = Math.min(140, Math.max(36, Math.round(area / 13000)));
    return party ? Math.round(base * 1.5) : base;
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    syncCount();
    if (!mouse.inside) { mouse.sx = W * 0.72; mouse.sy = H * 0.3; }
  }

  function syncCount() {
    const n = targetCount();
    while (particles.length < n) particles.push(makeParticle(true));
    if (particles.length > n) particles.length = n;
  }

  /* ---------------- Drawing ---------------- */

  function drawLamp() {
    // Soft warm light that trails the cursor: the "desk lamp" of the cozy room
    const x = mouse.sx, y = mouse.sy;
    const r = Math.max(W, H) * 0.45;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (party) {
      g.addColorStop(0, `hsla(${partyHue},100%,65%,0.12)`);
      g.addColorStop(1, `hsla(${partyHue},100%,65%,0)`);
    } else {
      g.addColorStop(0, "rgba(255,170,90,0.085)");
      g.addColorStop(0.5, "rgba(255,120,80,0.03)");
      g.addColorStop(1, "rgba(255,120,80,0)");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawGrid() {
    // Perspective floor, only really visible on the hero
    const fade = Math.max(0, 1 - window.scrollY / (H * 0.9));
    if (fade <= 0.01) return;
    const horizon = H * 0.64;
    const vpX = W / 2 + (mouse.sx - W / 2) * 0.08;
    const floorH = H - horizon;
    const alpha = 0.22 * fade;
    const lineColor = party ? `hsla(${partyHue},90%,70%,` : "rgba(180,156,255,";

    ctx.save();
    ctx.lineWidth = 1;

    // Horizon glow
    const hg = ctx.createLinearGradient(0, horizon - 60, 0, horizon + 40);
    hg.addColorStop(0, "rgba(255,122,69,0)");
    hg.addColorStop(0.6, `rgba(255,122,69,${0.10 * fade})`);
    hg.addColorStop(1, "rgba(255,122,69,0)");
    ctx.fillStyle = hg;
    ctx.fillRect(0, horizon - 60, W, 100);

    // Vertical lines converging on the vanishing point
    const vg = ctx.createLinearGradient(0, horizon, 0, H);
    vg.addColorStop(0, lineColor + "0)");
    vg.addColorStop(1, lineColor + alpha + ")");
    ctx.strokeStyle = vg;
    ctx.beginPath();
    const spread = W * 2.2;
    const count = 26;
    for (let i = 0; i <= count; i++) {
      const bx = vpX - spread / 2 + (spread / count) * i;
      ctx.moveTo(vpX + (bx - vpX) * 0.02, horizon);
      ctx.lineTo(bx, H);
    }
    ctx.stroke();

    // Horizontal lines scrolling toward the viewer
    const speed = reduce ? 0 : 0.004;
    const offset = (t * speed) % 1;
    for (let i = 0; i < 14; i++) {
      const p = (i + offset) / 14; // 0 at horizon, 1 at bottom
      const y = horizon + Math.pow(p, 2.2) * floorH;
      ctx.strokeStyle = lineColor + alpha * Math.min(1, p * 1.6) + ")";
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles() {
    const linkDist = 120;
    const mouseDist = 180;
    const speedMul = reduce ? 0.25 : party ? 2.2 : 1;

    for (const p of particles) {
      // Ease velocity back toward its natural drift
      p.vx += (p.bvx * speedMul - p.vx) * 0.025;
      p.vy += (p.bvy * speedMul - p.vy) * 0.025;

      // Cursor: gentle push away at close range
      if (mouse.inside) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 90 * 90 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const f = (1 - d / 90) * 0.6;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      }

      p.x += p.vx;
      p.y += p.vy - scrollShift * p.z * 0.35;
      p.tw += p.tws;

      if (p.y < -30) { p.y = H + 20; p.x = rand(0, W); }
      else if (p.y > H + 30) { p.y = -20; p.x = rand(0, W); }
      if (p.x < -30) p.x = W + 20;
      else if (p.x > W + 30) p.x = -20;
    }

    // Constellation links (only between nearby embers, and to the cursor)
    ctx.lineWidth = 1;
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < linkDist * linkDist) {
          // Links glow brighter near the cursor
          let boost = 0.05;
          if (mouse.inside) {
            const mx = (a.x + b.x) / 2 - mouse.x, my = (a.y + b.y) / 2 - mouse.y;
            const md = Math.sqrt(mx * mx + my * my);
            if (md < mouseDist * 1.2) boost += (1 - md / (mouseDist * 1.2)) * 0.32;
          }
          const al = (1 - Math.sqrt(d2) / linkDist) * boost;
          if (al > 0.01) {
            ctx.strokeStyle = party ? `hsla(${(partyHue + i * 3) % 360},100%,70%,${al})` : `rgba(200,180,255,${al})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      if (mouse.inside) {
        const dx = a.x - mouse.x, dy = a.y - mouse.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < mouseDist) {
          const c = PALETTE[a.ci];
          ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${(1 - d / mouseDist) * 0.45})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }
    }

    // Embers
    ctx.globalCompositeOperation = "lighter";
    for (const p of particles) {
      const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.tw));
      const size = p.r * 9;
      ctx.globalAlpha = tw * Math.min(1, p.z);
      if (party) {
        ctx.drawImage(sprites[(p.ci + Math.floor(partyHue / 72)) % sprites.length], p.x - size / 2, p.y - size / 2, size, size);
      } else {
        ctx.drawImage(sprites[p.ci], p.x - size / 2, p.y - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function drawWaves() {
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.r += w.speed;
      w.life -= 0.022;
      if (w.life <= 0) { waves.splice(i, 1); continue; }

      // Push embers that the ring passes through
      for (const p of particles) {
        const dx = p.x - w.x, dy = p.y - w.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 0.01 && Math.abs(d - w.r) < 24) {
          const f = 2.2 * w.life;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      }

      ctx.strokeStyle = `rgba(${w.c[0]},${w.c[1]},${w.c[2]},${w.life * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${w.life * 0.25})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r * 0.7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawSparks() {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.vy += 0.12;
      s.vx *= 0.985;
      s.x += s.vx;
      s.y += s.vy;
      s.life -= 0.018;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(${s.c[0]},${s.c[1]},${s.c[2]},${s.life})`;
      const sz = Math.max(1, Math.round(s.size * (0.5 + s.life / 2)));
      ctx.fillRect(Math.round(s.x), Math.round(s.y), sz, sz); // square "pixels"
    }
  }

  function frame() {
    if (!running) return;
    t++;
    if (party) partyHue = (partyHue + 2) % 360;

    // Smooth lamp position
    const tx = mouse.inside ? mouse.x : W * 0.72;
    const ty = mouse.inside ? mouse.y : H * 0.3;
    mouse.sx += (tx - mouse.sx) * 0.06;
    mouse.sy += (ty - mouse.sy) * 0.06;

    ctx.clearRect(0, 0, W, H);
    drawLamp();
    drawGrid();
    drawParticles();
    drawWaves();
    drawSparks();

    scrollShift *= 0.8;
    requestAnimationFrame(frame);
  }

  /* ---------------- Public API ---------------- */

  function burst(x, y, opts = {}) {
    const c = PALETTE[Math.floor(Math.random() * 4)];
    waves.push({ x, y, r: 4, speed: opts.big ? 9 : 6, life: 1, c });
    if (opts.big) waves.push({ x, y, r: 2, speed: 5, life: 1, c: PALETTE[(PALETTE.indexOf(c) + 1) % 4] });
    const n = opts.big ? 46 : 22;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(1.5, opts.big ? 7.5 : 5);
      sparks.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 2,
        size: rand(2, 5),
        life: 1,
        c: PALETTE[Math.floor(Math.random() * 4)],
      });
    }
  }

  function setParty(on) {
    party = !!on;
    document.body.classList.toggle("party", party);
    syncCount();
  }

  window.BG = { burst, setParty, get party() { return party; } };

  /* ---------------- Events ---------------- */

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.inside = true;
  }, { passive: true });
  document.addEventListener("mouseout", (e) => { if (!e.relatedTarget) mouse.inside = false; });
  window.addEventListener("blur", () => { mouse.inside = false; });

  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    scrollShift += (y - lastScroll) * 0.25;
    scrollShift = Math.max(-40, Math.min(40, scrollShift));
    lastScroll = y;
  }, { passive: true });

  // Clicking empty space (not a link, button, card or form) triggers a shockwave
  const INTERACTIVE = "a, button, input, textarea, select, label, dialog, .panel, .slot, .cert, .quest, .tab, .terminal, .hud, .chip";
  window.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (e.target.closest && e.target.closest(INTERACTIVE)) return;
    if (document.querySelector("dialog[open]")) return;
    burst(e.clientX, e.clientY);
    document.dispatchEvent(new CustomEvent("bg:click", { detail: { x: e.clientX, y: e.clientY } }));
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { running = false; }
    else if (!running) { running = true; requestAnimationFrame(frame); }
  });

  resize();
  requestAnimationFrame(frame);
})();
