const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

function setupReveals() {
  const els = Array.from(document.querySelectorAll(".reveal"));
  if (els.length === 0) return;

  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    for (const el of els) el.classList.add("is-in");
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("is-in");
        io.unobserve(e.target);
      }
    },
    { root: null, threshold: 0.12 }
  );

  for (const el of els) io.observe(el);
}

function setupSmoothAnchors() {
  const anchors = Array.from(document.querySelectorAll('a[href^="#"]'));
  for (const a of anchors) {
    a.addEventListener("click", (ev) => {
      const href = a.getAttribute("href");
      if (!href || href === "#" || href.length < 2) return;
      const target = document.querySelector(href);
      if (!target) return;
      ev.preventDefault();
      target.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
      history.pushState(null, "", href);
    });
  }
}

function setupDemoModal() {
  const btn = document.querySelector("[data-open-demo]");
  const dlg = document.querySelector("dialog.modal");
  if (!btn || !dlg) return;

  btn.addEventListener("click", () => {
    if (typeof dlg.showModal === "function") dlg.showModal();
    else alert("Your browser doesn't support <dialog>."); // graceful fallback
  });

  dlg.addEventListener("click", (e) => {
    const r = dlg.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) dlg.close();
  });
}

function setupCosmicCanvas() {
  const canvas = document.getElementById("cosmic");
  if (!(canvas instanceof HTMLCanvasElement)) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const DPR = Math.min(2, window.devicePixelRatio || 1);
  let w = 0;
  let h = 0;

  const state = {
    t: 0,
    mouseX: 0.5,
    mouseY: 0.35,
    targetMouseX: 0.5,
    targetMouseY: 0.35,
  };

  const palette = {
    ink: "rgba(233,235,242,0.80)",
    muted: "rgba(233,235,242,0.22)",
    gold: "rgba(213,180,106,0.70)",
    goldSoft: "rgba(213,180,106,0.22)",
    blueSoft: "rgba(108,164,255,0.18)",
  };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, Math.floor(rect.width));
    h = Math.max(1, Math.floor(rect.height));
    canvas.width = Math.floor(w * DPR);
    canvas.height = Math.floor(h * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  const nodes = [];
  function seed() {
    nodes.length = 0;
    const n = Math.round(22 + Math.sqrt(w * h) / 24);
    for (let i = 0; i < n; i++) {
      const r = 0.8 + Math.random() * 1.6;
      nodes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.18,
        r,
        tw: Math.random() * 1,
        kind: Math.random() < 0.18 ? "gold" : "ink",
      });
    }
  }

  function drawBackdrop() {
    // subtle field gradients
    const g1 = ctx.createRadialGradient(w * 0.25, h * 0.10, 0, w * 0.25, h * 0.10, Math.max(w, h) * 0.9);
    g1.addColorStop(0, palette.goldSoft);
    g1.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.85, h * 0.18, 0, w * 0.85, h * 0.18, Math.max(w, h) * 0.8);
    g2.addColorStop(0, palette.blueSoft);
    g2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  }

  function drawWheel(cx, cy, baseR, rot) {
    // minimalist geometry wheel: rings + soft spokes
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(213,180,106,0.18)";
    for (const k of [0.72, 1.0, 1.24]) {
      ctx.beginPath();
      ctx.arc(0, 0, baseR * k, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(233,235,242,0.10)";
    const spokes = 9;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * baseR * 0.65, Math.sin(a) * baseR * 0.65);
      ctx.lineTo(Math.cos(a) * baseR * 1.28, Math.sin(a) * baseR * 1.28);
      ctx.stroke();
    }

    // a single highlighted arc
    ctx.strokeStyle = "rgba(213,180,106,0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 1.0, 0.4, 1.35);
    ctx.stroke();

    ctx.restore();
  }

  function step(dt) {
    state.t += dt;
    state.mouseX = lerp(state.mouseX, state.targetMouseX, 0.05);
    state.mouseY = lerp(state.mouseY, state.targetMouseY, 0.05);

    for (const p of nodes) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < -30) p.x = w + 30;
      if (p.x > w + 30) p.x = -30;
      if (p.y < -30) p.y = h + 30;
      if (p.y > h + 30) p.y = -30;
      p.tw = (p.tw + dt * 0.07) % 1;
    }
  }

  function render() {
    ctx.clearRect(0, 0, w, h);
    drawBackdrop();

    const cx = w * (0.58 + (state.mouseX - 0.5) * 0.06);
    const cy = h * (0.46 + (state.mouseY - 0.5) * 0.06);
    const baseR = Math.min(w, h) * 0.22;
    const rot = state.t * 0.06;
    drawWheel(cx, cy, baseR, rot);

    // connections
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        const maxD = Math.min(w, h) * 0.22;
        if (d2 > maxD * maxD) continue;
        const d = Math.sqrt(d2);
        const alpha = clamp01(1 - d / maxD) * 0.22;
        ctx.strokeStyle = `rgba(233,235,242,${alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // nodes
    for (const p of nodes) {
      const tw = 0.65 + Math.sin(p.tw * Math.PI * 2) * 0.35;
      const rr = p.r * (0.9 + tw * 0.2);
      ctx.fillStyle = p.kind === "gold" ? "rgba(213,180,106,0.72)" : "rgba(233,235,242,0.58)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();

      // soft halo
      ctx.fillStyle = p.kind === "gold" ? "rgba(213,180,106,0.12)" : "rgba(233,235,242,0.08)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr * 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let raf = 0;
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(33, now - last) / 1000;
    last = now;

    step(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(1, rect.width);
    const y = (e.clientY - rect.top) / Math.max(1, rect.height);
    state.targetMouseX = clamp01(x);
    state.targetMouseY = clamp01(y);
  }

  const ro = new ResizeObserver(() => {
    resize();
    seed();
  });
  ro.observe(canvas);
  resize();
  seed();

  if (!prefersReducedMotion) {
    canvas.addEventListener("pointermove", onMove, { passive: true });
  }

  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    canvas.removeEventListener("pointermove", onMove);
  };
}

setupReveals();
setupSmoothAnchors();
setupDemoModal();

