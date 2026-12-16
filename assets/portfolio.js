(() => {
  /* =========================================================
   * 1. Smooth Cursor Aura & Card Spotlight Tracking
   * ========================================================= */
  const cursorGlow = document.getElementById("cursor-glow");
  let targetX = window.innerWidth * 0.5;
  let targetY = window.innerHeight * 0.3;
  let currentX = targetX;
  let currentY = targetY;

  window.addEventListener("pointermove", (e) => {
    targetX = e.clientX;
    targetY = e.clientY;
  });

  function animateCursorGlow() {
    currentX += (targetX - currentX) * 0.1;
    currentY += (targetY - currentY) * 0.1;
    if (cursorGlow) {
      cursorGlow.style.transform = `translate3d(${currentX - 220}px, ${currentY - 220}px, 0)`;
    }
    requestAnimationFrame(animateCursorGlow);
  }
  animateCursorGlow();

  document.querySelectorAll(".spotlight-card, .hero").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty("--mx", `${x}%`);
      card.style.setProperty("--my", `${y}%`);
    });
  });

  /* =========================================================
   * 2. Interactive 3D Draggable Emerald Sculpture (<canvas>)
   * ========================================================= */
  const canvas = document.getElementById("orbital-canvas");
  const hint = document.getElementById("stage-hint");

  if (canvas) {
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = 340;
    const height = 280;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    let rotX = 0.42;
    let rotY = -0.35;
    let velX = 0.0025;
    let velY = 0.006;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let hoverTiltX = 0;
    let hoverTiltY = 0;

    // Octahedron vertices
    const octVerts = [
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
      [-1, 0, 0],
      [0, 0, -1],
      [0, 1, 0],
    ];
    const octEdges = [
      [0, 1], [0, 2], [0, 3], [0, 4],
      [5, 1], [5, 2], [5, 3], [5, 4],
      [1, 2], [2, 3], [3, 4], [4, 1],
    ];

    // Orbital ring points
    function buildRing(radius, tiltA, tiltB, count = 72) {
      const pts = [];
      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2;
        let x = Math.cos(t) * radius;
        let y = 0;
        let z = Math.sin(t) * radius;

        // Tilt around X
        const y1 = y * Math.cos(tiltA) - z * Math.sin(tiltA);
        const z1 = y * Math.sin(tiltA) + z * Math.cos(tiltA);
        // Tilt around Z
        const x2 = x * Math.cos(tiltB) - y1 * Math.sin(tiltB);
        const y2 = x * Math.sin(tiltB) + y1 * Math.cos(tiltB);
        pts.push([x2, y2, z1]);
      }
      return pts;
    }

    const ringA = buildRing(1.62, 0.52, 0.42);
    const ringB = buildRing(1.62, -0.52, -0.42);
    const outerRing = buildRing(1.88, Math.PI / 2, 0.12, 96);

    function rotatePoint([x, y, z], rx, ry) {
      // Rotate Y
      const cx = Math.cos(ry);
      const sy = Math.sin(ry);
      const x1 = x * cx - z * sy;
      const z1 = x * sy + z * cx;
      // Rotate X
      const cy = Math.cos(rx);
      const sx = Math.sin(rx);
      const y2 = y * cy - z1 * sx;
      const z2 = y * sx + z1 * cy;
      return [x1, y2, z2];
    }

    function project([x, y, z]) {
      const scale = 68;
      const fov = 5.4;
      const depth = fov / (fov + z);
      return {
        x: width / 2 + x * scale * depth,
        y: height / 2 + y * scale * depth,
        z,
        depth,
      };
    }

    canvas.addEventListener("pointerdown", (e) => {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      if (hint) hint.classList.add("hidden");
    });

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      hoverTiltY = nx * 0.28;
      hoverTiltX = -ny * 0.22;

      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      velY = dx * 0.008;
      velX = dy * 0.008;
      rotY += velY;
      rotX += velX;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    canvas.addEventListener("pointerup", () => {
      isDragging = false;
    });
    canvas.addEventListener("pointercancel", () => {
      isDragging = false;
    });
    canvas.addEventListener("pointerleave", () => {
      hoverTiltX = 0;
      hoverTiltY = 0;
    });

    let time = 0;
    let smoothTiltX = 0;
    let smoothTiltY = 0;

    function drawRing(points, rx, ry, color, alphaBase, pearlSpeed) {
      const projected = points.map((p) => project(rotatePoint(p, rx, ry)));
      ctx.beginPath();
      projected.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = alphaBase;
      ctx.stroke();

      // Gliding luminous pearl
      if (pearlSpeed) {
        const idx = Math.floor(((time * pearlSpeed) % 1) * projected.length);
        const pearl = projected[idx];
        ctx.globalAlpha = Math.max(0.25, Math.min(1, pearl.depth));
        ctx.beginPath();
        ctx.arc(pearl.x, pearl.y, 3.2 * pearl.depth, 0, Math.PI * 2);
        ctx.fillStyle = "#A7F3D0";
        ctx.shadowColor = "#34D399";
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;
    }

    function render() {
      time += 0.016;
      ctx.clearRect(0, 0, width, height);

      if (!isDragging) {
        rotX += velX;
        rotY += velY;
        velX = velX * 0.97 + 0.0012 * 0.03;
        velY = velY * 0.97 + 0.0055 * 0.03;
      }

      smoothTiltX += (hoverTiltX - smoothTiltX) * 0.08;
      smoothTiltY += (hoverTiltY - smoothTiltY) * 0.08;

      const rx = rotX + smoothTiltX;
      const ry = rotY + smoothTiltY;

      // Ambient core glow
      const grad = ctx.createRadialGradient(width / 2, height / 2, 6, width / 2, height / 2, 118);
      grad.addColorStop(0, "rgba(16, 185, 129, 0.22)");
      grad.addColorStop(0.55, "rgba(5, 150, 105, 0.05)");
      grad.addColorStop(1, "rgba(5, 14, 11, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Rings
      drawRing(outerRing, rx * 0.5, ry * 0.5, "#34D399", 0.16, 0);
      drawRing(ringA, rx, ry, "#6EE7B7", 0.34, 0.11);
      drawRing(ringB, rx, ry, "#34D399", 0.28, 0.08);

      // Central 3D emerald octahedron
      const pVerts = octVerts.map((v) => project(rotatePoint(v, rx * 1.15, ry * 1.15)));
      ctx.lineWidth = 1.25;
      octEdges.forEach(([a, b]) => {
        const pa = pVerts[a];
        const pb = pVerts[b];
        const avgDepth = (pa.depth + pb.depth) * 0.5;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.strokeStyle = `rgba(110, 231, 183, ${Math.min(0.92, Math.max(0.22, avgDepth * 0.72))})`;
        ctx.stroke();
      });

      // Vertices highlights
      pVerts.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2 * p.depth, 0, Math.PI * 2);
        ctx.fillStyle = "#ECFDF5";
        ctx.fill();
      });

      requestAnimationFrame(render);
    }

    render();
  }

  /* =========================================================
   * 3. Practice Card Detail Popup Modal
   * ========================================================= */
  const practiceDetails = {
    web: {
      title: "Web & Business Systems",
      desc: "Reliable web applications and backend architectures designed for real-world business operations.",
      highlights: [
        "ERP, SFA, budgeting, and multi-stage approval workflows",
        "Structured REST APIs, database modeling, and background automation",
        "Maintainable full-stack delivery with Laravel, PHP, and JavaScript",
      ],
      stack: ["Laravel", "PHP", "JavaScript", "REST API", "PostgreSQL", "MySQL"],
      link: "https://github.com/miqbaltrim?tab=repositories&language=php",
      linkText: "Explore web repositories",
    },
    mobile: {
      title: "Mobile Applications",
      desc: "Cross-platform mobile apps that pair clean interfaces with dependable backend integration.",
      highlights: [
        "Responsive Flutter interfaces with clear navigation and hierarchy",
        "Seamless integration with operational APIs and field workflows",
        "Consistent performance across Android and iOS devices",
      ],
      stack: ["Flutter", "Dart", "Kotlin", "REST API", "Mobile UI"],
      link: "https://github.com/miqbaltrim?tab=repositories&language=dart",
      linkText: "Explore mobile repositories",
    },
    data: {
      title: "Data & Analytics",
      desc: "Turning complex operational spreadsheets and datasets into clear, actionable decision tools.",
      highlights: [
        "Interactive executive dashboards in Power BI and Excel Power Pivot",
        "Automated reporting pipelines using Python and Excel Macros / VBA",
        "Data modeling focused on speed, accuracy, and business clarity",
      ],
      stack: ["Excel", "Power BI", "Power Pivot", "Python", "Macros / VBA"],
      link: "https://github.com/miqbaltrim?tab=repositories&language=python",
      linkText: "Explore data repositories",
    },
    design: {
      title: "Interface & Visual Design",
      desc: "Considered digital interfaces and visual identities that balance usability, clarity, and character.",
      highlights: [
        "UI/UX wireframing, component systems, and interactive prototypes in Figma",
        "Cohesive visual assets crafted with Photoshop and Illustrator",
        "Design decisions grounded in real user workflows and accessibility",
      ],
      stack: ["Figma", "Adobe Photoshop", "Adobe Illustrator", "UI & UX"],
      link: "https://github.com/miqbaltrim?tab=repositories",
      linkText: "Browse all repositories",
    },
  };

  const backdrop = document.getElementById("modal-backdrop");
  const modalTitle = document.getElementById("modal-title");
  const modalDesc = document.getElementById("modal-desc");
  const modalList = document.getElementById("modal-list");
  const modalStack = document.getElementById("modal-stack");
  const modalLink = document.getElementById("modal-link");
  const modalClose = document.getElementById("modal-close");

  function openModal(key) {
    const item = practiceDetails[key];
    if (!item || !backdrop) return;

    modalTitle.textContent = item.title;
    modalDesc.textContent = item.desc;
    modalList.innerHTML = item.highlights.map((h) => `<li>${h}</li>`).join("");
    modalStack.innerHTML = item.stack.map((s) => `<span class="chip">${s}</span>`).join("");
    modalLink.href = item.link;
    modalLink.textContent = `${item.linkText} →`;
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    if (!backdrop) return;
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
  }

  document.querySelectorAll(".practice-card").forEach((card) => {
    card.addEventListener("click", () => openModal(card.dataset.practice));
  });

  if (modalClose) modalClose.addEventListener("click", closeModal);
  if (backdrop) {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });
  }
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  /* =========================================================
   * 4. Interactive Stack Filter with Sliding Emerald Pill
   * ========================================================= */
  const filterBtns = document.querySelectorAll(".filter-btn");
  const indicator = document.getElementById("filter-indicator");
  const toolGroups = document.querySelectorAll(".tool-group");

  function moveIndicator(btn) {
    if (!indicator || !btn) return;
    indicator.style.width = `${btn.offsetWidth}px`;
    indicator.style.transform = `translateX(${btn.offsetLeft - 4}px)`;
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      moveIndicator(btn);

      const cat = btn.dataset.filter;
      toolGroups.forEach((group) => {
        const show = cat === "all" || group.dataset.category === cat;
        group.classList.toggle("hidden", !show);
      });
    });
  });

  window.addEventListener("load", () => {
    const active = document.querySelector(".filter-btn.active");
    moveIndicator(active);
  });
  window.addEventListener("resize", () => {
    const active = document.querySelector(".filter-btn.active");
    moveIndicator(active);
  });
})();
