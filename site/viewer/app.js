// Interactive viewer for a JSON Canvas (https://jsoncanvas.org) file, styled like Obsidian's dark theme.
(function () {
  const params = new URLSearchParams(location.search);
  const CANVAS_FILE = params.get("file") || "Topic_Map.canvas";
  const TIMELINE_FILE = params.get("timeline") || "timeline.json";

  // Obsidian's preset colors "1"–"6" (dark theme).
  const PRESETS = { "1": "#fb464c", "2": "#e9973f", "3": "#e0de71", "4": "#44cf6e", "5": "#53dfdd", "6": "#a882ff" };
  const color = c => (c ? PRESETS[c] || c : null);
  const rgba = (hex, a) => {
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  const $ = id => document.getElementById(id);
  const stage = $("stage"), world = $("world"), svg = $("edges"), nodesEl = $("nodes");
  const SVGNS = "http://www.w3.org/2000/svg";

  let canvas = { nodes: [], edges: [] };
  let view = { x: 0, y: 0, k: 1 };
  let selected = null;

  // ---------------------------------------------------------------- rendering
  function render(highlightIds) {
    nodesEl.innerHTML = "";
    svg.innerHTML = "";
    const byId = {};
    const ordered = [...canvas.nodes].sort((a, b) => (a.type === "group" ? 0 : 1) - (b.type === "group" ? 0 : 1));
    for (const n of ordered) {
      byId[n.id] = n;
      const el = document.createElement("div");
      el.className = "node " + n.type;
      el.dataset.id = n.id;
      Object.assign(el.style, { left: n.x + "px", top: n.y + "px", width: n.width + "px", height: n.height + "px" });
      const c = color(n.color);
      if (c) {
        el.style.setProperty("--c", c);
        // Groups get a faint wash; cards stay neutral so colors read as themselves, not as brown/olive.
        if (n.type === "group") el.style.setProperty("--tint", rgba(c, 0.05));
      }
      if (n.type === "group") {
        if (n.label) {
          const lab = document.createElement("div");
          lab.className = "label";
          lab.textContent = n.label;
          el.appendChild(lab);
        }
      } else if (n.type === "text") {
        el.innerHTML = MD.render(n.text);
      } else if (n.type === "file") {
        el.classList.add("text");
        el.innerHTML = MD.render("**" + n.file.split("/").pop() + "**");
      } else if (n.type === "link") {
        el.classList.add("text");
        const a = document.createElement("a");
        a.href = n.url; a.textContent = n.url; a.target = "_blank"; a.rel = "noopener";
        a.style.color = "inherit";
        el.appendChild(a);
      }
      if (highlightIds && highlightIds.has(n.id)) el.classList.add("changed");
      nodesEl.appendChild(el);
    }
    // markers
    const defs = document.createElementNS(SVGNS, "defs");
    svg.appendChild(defs);
    for (const e of canvas.edges) {
      const a = byId[e.fromNode], b = byId[e.toNode];
      if (!a || !b) continue;
      drawEdge(e, a, b);
    }
    if (selected) select(selected);
  }

  function center(n) { return { x: n.x + n.width / 2, y: n.y + n.height / 2 }; }

  function pickSides(a, b) {
    const ca = center(a), cb = center(b);
    const dx = cb.x - ca.x, dy = cb.y - ca.y;
    const horiz = Math.abs(dx) / (a.width + b.width) > Math.abs(dy) / (a.height + b.height);
    if (horiz) return dx > 0 ? ["right", "left"] : ["left", "right"];
    return dy > 0 ? ["bottom", "top"] : ["top", "bottom"];
  }
  function anchor(n, side) {
    switch (side) {
      case "top": return { x: n.x + n.width / 2, y: n.y, nx: 0, ny: -1 };
      case "bottom": return { x: n.x + n.width / 2, y: n.y + n.height, nx: 0, ny: 1 };
      case "left": return { x: n.x, y: n.y + n.height / 2, nx: -1, ny: 0 };
      default: return { x: n.x + n.width, y: n.y + n.height / 2, nx: 1, ny: 0 };
    }
  }

  function drawEdge(e, a, b) {
    const [sa, sb] = pickSides(a, b);
    const p = anchor(a, e.fromSide || sa), q = anchor(b, e.toSide || sb);
    const dist = Math.hypot(q.x - p.x, q.y - p.y);
    const off = Math.min(Math.max(dist * 0.4, 40), 250);
    const c1 = { x: p.x + p.nx * off, y: p.y + p.ny * off };
    const c2 = { x: q.x + q.nx * off, y: q.y + q.ny * off };
    const stroke = color(e.color) || "#8a8a8a";

    const g = document.createElementNS(SVGNS, "g");
    g.setAttribute("class", "edge");
    g.dataset.from = e.fromNode; g.dataset.to = e.toNode;
    const path = document.createElementNS(SVGNS, "path");
    path.setAttribute("d", `M${p.x},${p.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${q.x},${q.y}`);
    path.setAttribute("stroke", stroke);
    g.appendChild(path);

    const arrow = (pt, nx, ny) => {
      // Arrowhead pointing into the card (opposite to the side normal).
      const s = 12, w = 6;
      const tip = { x: pt.x, y: pt.y }, base = { x: pt.x + nx * s, y: pt.y + ny * s };
      const poly = document.createElementNS(SVGNS, "polygon");
      poly.setAttribute("points", `${tip.x},${tip.y} ${base.x - ny * w},${base.y + nx * w} ${base.x + ny * w},${base.y - nx * w}`);
      poly.setAttribute("fill", stroke);
      g.appendChild(poly);
    };
    if ((e.toEnd || "arrow") === "arrow") arrow(q, q.nx, q.ny);
    if (e.fromEnd === "arrow") arrow(p, p.nx, p.ny);

    if (e.label) {
      const t = 0.5, u = 1 - t;
      const mx = u * u * u * p.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * q.x;
      const my = u * u * u * p.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * q.y;
      const txt = document.createElementNS(SVGNS, "text");
      txt.setAttribute("x", mx); txt.setAttribute("y", my);
      txt.setAttribute("text-anchor", "middle"); txt.setAttribute("dominant-baseline", "middle");
      txt.textContent = e.label;
      g.appendChild(txt);
    }
    svg.appendChild(g);
  }

  // ---------------------------------------------------------------- view
  function apply() { world.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`; }

  function bounds(nodes) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of nodes) {
      x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y);
      x1 = Math.max(x1, n.x + n.width); y1 = Math.max(y1, n.y + n.height);
    }
    return { x0, y0, x1, y1 };
  }
  function fitTo(nodes, pad = 60, animate = true) {
    if (!nodes.length) return;
    const b = bounds(nodes);
    const W = stage.clientWidth, H = stage.clientHeight;
    const k = Math.min((W - 2 * pad) / (b.x1 - b.x0), (H - 2 * pad) / (b.y1 - b.y0), 1.5);
    const target = { k, x: (W - (b.x1 - b.x0) * k) / 2 - b.x0 * k, y: (H - (b.y1 - b.y0) * k) / 2 - b.y0 * k + ($("bar").offsetParent ? 20 : 0) };
    animate ? animateTo(target) : (view = target, apply());
  }
  function animateTo(target) {
    const from = { ...view }, t0 = performance.now(), dur = 350;
    const step = now => {
      const t = Math.min((now - t0) / dur, 1), e = 1 - Math.pow(1 - t, 3);
      view = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, k: from.k + (target.k - from.k) * e };
      apply();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function zoomAt(factor, cx, cy) {
    const k = Math.min(Math.max(view.k * factor, 0.08), 4);
    const f = k / view.k;
    view = { k, x: cx - (cx - view.x) * f, y: cy - (cy - view.y) * f };
    apply();
  }

  // ---------------------------------------------------------------- selection
  function select(id) {
    selected = id;
    world.classList.toggle("dim", !!id);
    world.querySelectorAll(".lit").forEach(el => el.classList.remove("lit"));
    if (!id) return;
    const lit = new Set([id]);
    world.querySelectorAll(".edge").forEach(g => {
      if (g.dataset.from === id || g.dataset.to === id) {
        g.classList.add("lit");
        lit.add(g.dataset.from); lit.add(g.dataset.to);
      }
    });
    lit.forEach(n => { const el = nodesEl.querySelector(`[data-id="${n}"]`); if (el) el.classList.add("lit"); });
  }

  // ---------------------------------------------------------------- input
  const pointers = new Map();
  let drag = null, pinch = null;
  stage.addEventListener("pointerdown", ev => {
    stage.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 1) {
      drag = { sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y, moved: false, target: ev.target };
    } else if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y), k: view.k };
      drag = null;
    }
  });
  stage.addEventListener("pointermove", ev => {
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinch && pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      zoomAt((pinch.k * d / pinch.d) / view.k, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
    } else if (drag) {
      const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; stage.classList.add("dragging"); }
      view.x = drag.vx + dx; view.y = drag.vy + dy; apply();
    }
  });
  const end = ev => {
    pointers.delete(ev.pointerId);
    if (drag && !drag.moved) {
      const card = drag.target.closest && drag.target.closest(".node.text");
      select(card && card.dataset.id !== selected ? card.dataset.id : null);
    }
    if (pointers.size < 2) pinch = null;
    drag = null;
    stage.classList.remove("dragging");
  };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
  stage.addEventListener("wheel", ev => {
    ev.preventDefault();
    const scale = ev.deltaMode === 1 ? 0.05 : 0.0015;
    zoomAt(Math.exp(-ev.deltaY * scale * (ev.ctrlKey ? 4 : 1)), ev.clientX, ev.clientY);
  }, { passive: false });

  const zoomCenter = f => zoomAt(f, stage.clientWidth / 2, stage.clientHeight / 2);
  $("zoom-in").onclick = () => zoomCenter(1.25);
  $("zoom-out").onclick = () => zoomCenter(0.8);
  $("fit").onclick = () => fitTo(canvas.nodes);
  window.addEventListener("keydown", ev => {
    if (ev.target.tagName === "INPUT") { if (ev.key === "Escape") ev.target.blur(); return; }
    if (ev.key === "+" || ev.key === "=") zoomCenter(1.25);
    else if (ev.key === "-") zoomCenter(0.8);
    else if (ev.key === "f" || ev.key === "F") fitTo(canvas.nodes);
    else if ((ev.key === "h" || ev.key === "H") && !$("history-toggle").hidden) toggleHistory();
    else if (ev.key === "Escape") select(null);
  });

  // search
  $("search").addEventListener("input", ev => {
    const q = ev.target.value.trim().toLowerCase();
    nodesEl.querySelectorAll(".node.text").forEach(el => el.classList.toggle("hit", !!q && el.textContent.toLowerCase().includes(q)));
  });
  $("search").addEventListener("keydown", ev => {
    if (ev.key !== "Enter") return;
    const hits = [...nodesEl.querySelectorAll(".node.hit")].map(el => canvas.nodes.find(n => n.id === el.dataset.id));
    if (hits.length) fitTo(hits, 200);
  });

  setTimeout(() => ($("hint").style.opacity = 0), 6000);

  // ---------------------------------------------------------------- history (timeline.json, built from git log)
  let timeline = null, step = 0, playing = null;

  function stateAt(i) {
    const nodes = new Map(), edges = new Map();
    for (let j = 0; j <= i; j++) {
      const c = timeline.commits[j];
      for (const [id, n] of Object.entries(c.nodes || {})) n ? nodes.set(id, n) : nodes.delete(id);
      for (const [id, e] of Object.entries(c.edges || {})) e ? edges.set(id, e) : edges.delete(id);
    }
    return { nodes: [...nodes.values()], edges: [...edges.values()] };
  }
  function showStep(i, flash = true) {
    step = i;
    $("slider").value = i;
    canvas = stateAt(i);
    const c = timeline.commits[i];
    render(flash ? new Set(Object.keys(c.nodes || {})) : null);
    $("history-date").textContent = `${new Date(c.date).toLocaleString()} · ${i + 1} / ${timeline.commits.length}`;
    $("history-log").querySelectorAll("li").forEach((li, j) => {
      li.classList.toggle("current", j === i);
      li.classList.toggle("future", j > i);
    });
    const cur = $("history-log").children[i];
    if (cur) cur.scrollIntoView({ block: "nearest" });
  }
  function swatch(c) {
    const hex = color(c);
    return hex ? `<span class="swatch" style="background:${hex}"></span>` : `<span class="swatch" style="border:1px solid #777"></span>`;
  }
  function buildLog() {
    const ol = $("history-log");
    ol.innerHTML = "";
    timeline.commits.forEach((c, i) => {
      const li = document.createElement("li");
      const lines = (c.summary || []).slice(0, 8).map(s => {
        const html = s.text.replace(/&/g, "&amp;").replace(/</g, "&lt;")
          .replace(/\{color:([^}]*)\}/g, (_, col) => swatch(col === "none" ? null : col));
        return `<span class="chg">${html}</span>`;
      });
      if ((c.summary || []).length > 8) lines.push(`<span class="chg">… and ${c.summary.length - 8} more</span>`);
      li.innerHTML = `<span class="when">${new Date(c.date).toLocaleDateString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>${lines.join("")}`;
      li.onclick = () => showStep(i);
      ol.appendChild(li);
    });
  }
  function toggleHistory() {
    const panel = $("history"), open = panel.hidden;
    panel.hidden = !open;
    $("history-toggle").classList.toggle("on", open);
    if (open) showStep(timeline.commits.length - 1, false);
    else { stopPlay(); canvas = stateAt(timeline.commits.length - 1); render(); }
  }
  function stopPlay() { clearInterval(playing); playing = null; $("play").textContent = "▶"; }
  $("history-toggle").onclick = toggleHistory;
  $("history-close").onclick = toggleHistory;
  $("slider").oninput = ev => showStep(+ev.target.value);
  $("play").onclick = () => {
    if (playing) return stopPlay();
    if (step >= timeline.commits.length - 1) showStep(0);
    $("play").textContent = "❚❚";
    playing = setInterval(() => (step < timeline.commits.length - 1 ? showStep(step + 1) : stopPlay()), 1100);
  };

  // ---------------------------------------------------------------- boot
  async function boot() {
    const embedded = window.MAP_DATA;
    try {
      // The map sits next to index.html on the website and one folder up in the repository.
      let res = await fetch(CANVAS_FILE, { cache: "no-cache" }).catch(() => null);
      if (!res || !res.ok) res = await fetch("../" + CANVAS_FILE, { cache: "no-cache" });
      canvas = await res.json();
    } catch (err) {
      // Opened straight from disk (file://): browsers block fetch there.
      // Use the copy in viewer/data.js, or let the user pick the file.
      if (!embedded) return askForFile();
      canvas = embedded.canvas;
    }
    show();
    try {
      let data = null;
      try {
        const res = await fetch(TIMELINE_FILE, { cache: "no-cache" });
        if (res.ok) data = await res.json();
      } catch (_) { /* file:// */ }
      if (!data && embedded && !location.protocol.startsWith("http")) data = embedded.timeline;
      if (data) {
        timeline = data;
        if (timeline.commits && timeline.commits.length > 1) {
          $("slider").max = timeline.commits.length - 1;
          buildLog();
          $("history-toggle").hidden = false;
          if (params.has("history")) toggleHistory();
        }
      }
    } catch (_) { /* no history available */ }
  }
  function show() {
    render();
    fitTo(canvas.nodes, 60, false);
  }
  function askForFile() {
    const box = document.createElement("div");
    box.id = "picker";
    box.innerHTML = `<div><p>Choose <strong>${CANVAS_FILE}</strong> from this folder, or drop it here.</p>
      <label class="pick">Open canvas<input type="file" accept=".canvas,.json" hidden></label></div>`;
    document.body.appendChild(box);
    const load = file => file.text().then(t => { canvas = JSON.parse(t); box.remove(); show(); })
      .catch(() => { box.querySelector("p").textContent = "That file is not a valid canvas."; });
    box.querySelector("input").onchange = ev => ev.target.files[0] && load(ev.target.files[0]);
    window.addEventListener("dragover", ev => ev.preventDefault());
    window.addEventListener("drop", ev => { ev.preventDefault(); const f = ev.dataTransfer.files[0]; if (f) load(f); });
  }
  boot();
})();
