/* =====================================================================
   ЛОГИКА ПОРТФОЛИО
   =====================================================================
   1. Рендер данных из content.js на страницу
   2. Интерактивная схема этапов (hover/click → детальная панель)
   3. Лайтбокс с зумом, панорамированием, навигацией
   ===================================================================== */

(function () {
  "use strict";

  const DATA = window.PORTFOLIO;
  if (!DATA) {
    console.error("content.js не загружен — нет данных PORTFOLIO");
    return;
  }

  /* =================================================================
     1. RENDER STATIC CONTENT
     ================================================================= */
  function renderAuthor() {
    const a = DATA.author;
    setText("author-name", a.name);
    setText("author-title", a.title);
    setText("author-summary", a.summary);
    setText("footer-name", a.name);
    setText("footer-title", a.title);

    const heroContacts = document.getElementById("hero-contacts");
    const footContacts = document.getElementById("footer-contacts");
    heroContacts.innerHTML = "";
    footContacts.innerHTML = "";

    if ((a.contacts || []).length === 0) {
      // no direct contacts — show location / availability instead
      heroContacts.style.display = "none";
      const footerLines = [];
      if (a.location) footerLines.push({ label: "Локация", value: a.location });
      if (a.remote) footerLines.push({ label: "Формат", value: a.remote });
      footerLines.forEach((c) => {
        const line = document.createElement("div");
        line.className = "footer__contact";
        line.innerHTML =
          `<span class="footer__contact-label">${escapeHTML(c.label)}</span>` +
          `<span>${escapeHTML(c.value)}</span>`;
        footContacts.appendChild(line);
      });
    } else {
      heroContacts.style.display = "";
      (a.contacts || []).forEach((c) => {
        // hero chips
        const chip = document.createElement("a");
        chip.className = "hero__contact";
        chip.href = c.href || "#";
        chip.innerHTML =
          `<span class="hero__contact-label">${escapeHTML(c.label)}</span>` +
          `<span>${escapeHTML(c.value)}</span>`;
        heroContacts.appendChild(chip);

        // footer lines
        const line = document.createElement("a");
        line.className = "footer__contact";
        line.href = c.href || "#";
        line.innerHTML =
          `<span class="footer__contact-label">${escapeHTML(c.label)}</span>` +
          `<span>${escapeHTML(c.value)}</span>`;
        footContacts.appendChild(line);
      });
    }

    // hero meta (location / remote / languages)
    const meta = document.getElementById("hero-meta");
    if (meta) {
      meta.innerHTML = "";
      const items = [];
      if (a.location) items.push(a.location);
      if (a.remote) items.push(a.remote);
      (DATA.about.languages || []).forEach((l) => {
        items.push(`${l.lang}: ${l.level}`);
      });
      items.forEach((t) => {
        const span = document.createElement("span");
        span.className = "hero__meta-item";
        span.textContent = t;
        meta.appendChild(span);
      });
    }

    const yr = document.getElementById("year");
    if (yr) yr.textContent = new Date().getFullYear();
  }

  function renderAbout() {
    const ul = document.getElementById("about-experience");
    if (!ul) return;
    ul.innerHTML = "";
    (DATA.about.experience || []).forEach((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      ul.appendChild(li);
    });
  }

  function renderSkills() {
    const grid = document.getElementById("skills-grid");
    if (!grid) return;
    grid.innerHTML = "";
    const skills = DATA.about.skills || {};
    Object.entries(skills).forEach(([title, tags]) => {
      const card = document.createElement("div");
      card.className = "skill-card";
      const ul = tags
        .map((t) => `<li>${escapeHTML(t)}</li>`)
        .join("");
      card.innerHTML =
        `<h3 class="skill-card__title">${escapeHTML(title)}</h3>` +
        `<ul class="skill-card__tags">${ul}</ul>`;
      grid.appendChild(card);
    });
  }

  function renderWork() {
    const intro = document.getElementById("work-intro");
    if (intro) intro.textContent = DATA.about.intro || "";

    const timeline = document.getElementById("work-timeline");
    if (!timeline) return;
    timeline.innerHTML = "";

    (DATA.about.work || []).forEach((job) => {
      const el = document.createElement("article");
      el.className = "job";
      const city =
        job.city && job.city !== "—"
          ? `<span class="job__city">· ${escapeHTML(job.city)}</span>`
          : "";
      const field = job.field
        ? `<span class="job__field">${escapeHTML(job.field)}</span>`
        : "";
      const highlights = (job.highlights || [])
        .map((h) => `<li>${escapeHTML(h)}</li>`)
        .join("");
      el.innerHTML =
        `<p class="job__period">${escapeHTML(job.period)}` +
          (job.duration ? `<span class="job__duration">· ${escapeHTML(job.duration)}</span>` : "") +
        `</p>` +
        `<h3 class="job__position">${escapeHTML(job.position)}</h3>` +
        `<p class="job__company">${escapeHTML(job.company)}${city}</p>` +
        field +
        (highlights ? `<ul class="job__highlights">${highlights}</ul>` : "");
      timeline.appendChild(el);
    });
  }

  function renderEducation() {
    const list = document.getElementById("education-list");
    if (!list) return;
    list.innerHTML = "";

    (DATA.about.education || []).forEach((edu) => {
      const el = document.createElement("article");
      el.className = "edu";
      el.innerHTML =
        `<div class="edu__year">${escapeHTML(edu.year)}</div>` +
        `<div class="edu__body">` +
          `<p class="edu__degree">${escapeHTML(edu.degree)}</p>` +
          `<p class="edu__place">${escapeHTML(edu.place)}</p>` +
          (edu.specialty ? `<p class="edu__specialty">${escapeHTML(edu.specialty)}</p>` : "") +
        `</div>`;
      list.appendChild(el);
    });
  }

  /* =================================================================
     2. INTERACTIVE DIAGRAM
     ================================================================= */
  let activeStageIndex = -1;

  function renderDiagram() {
    const container = document.getElementById("diagram");
    if (!container) return;
    container.innerHTML = "";

    DATA.process.forEach((stage, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stage-node";
      btn.dataset.index = String(idx);
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", "false");
      btn.setAttribute("aria-controls", "stage-detail");
      btn.style.setProperty("--stage-color", stage.color);

      const imgCount = (stage.tasks || []).filter((t) => t.image).length;
      const totalCount = (stage.tasks || []).length;

      btn.innerHTML =
        `<span class="stage-node__dot">${String(stage.order).padStart(2, "0")}</span>` +
        `<span class="stage-node__title">${escapeHTML(stage.title)}</span>` +
        `<span class="stage-node__count">${imgCount} изоб. · ${totalCount} задач</span>`;

      btn.addEventListener("mouseenter", () => activateStage(idx, { fromHover: true }));
      btn.addEventListener("focus", () => activateStage(idx, { fromHover: true }));
      btn.addEventListener("click", () => activateStage(idx, { fromHover: false }));

      container.appendChild(btn);
    });
  }

  function activateStage(idx, opts) {
    const nodes = document.querySelectorAll(".stage-node");
    if (idx === activeStageIndex && opts && opts.fromHover) {
      // still ensure visual active class is set
    }
    activeStageIndex = idx;
    nodes.forEach((n, i) => {
      const on = i === idx;
      n.classList.toggle("is-active", on);
      n.setAttribute("aria-selected", on ? "true" : "false");
    });
    renderStageDetail(idx);
    // make sure active node is visible in horizontal scroll
    const node = nodes[idx];
    if (node && opts && opts.fromHover) {
      node.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }

  function renderStageDetail(idx) {
    const stage = DATA.process[idx];
    const panel = document.getElementById("stage-detail");
    if (!stage || !panel) return;

    const tasksHTML = (stage.tasks || [])
      .map((t, ti) => {
        const hasImg = !!t.image;
        const thumb = hasImg
          ? `<div class="task__thumb">
               <img src="${escapeAttr(t.image)}" alt="${escapeAttr(t.caption || t.title)}" loading="lazy" />
               <span class="task__thumb-zoom">🔍 Открыть</span>
             </div>`
          : "";
        const detail = t.detail ? `<p class="task__detail">${escapeHTML(t.detail)}</p>` : "";
        return (
          `<div class="task ${hasImg ? "task--image" : ""}" ` +
          (hasImg
            ? `data-img="${escapeAttr(t.image)}" data-caption="${escapeAttr(
                t.caption || t.title
              )}" data-stage="${escapeAttr(stage.title)}" data-idx="${ti}" tabindex="0" role="button" aria-label="Открыть изображение: ${escapeAttr(t.caption || t.title)}"`
            : "") +
          ` style="--stage-color:${escapeAttr(stage.color)}">` +
          `<h4 class="task__title">${escapeHTML(t.title)}</h4>` +
          detail +
          thumb +
          `</div>`
        );
      })
      .join("");

    panel.innerHTML =
      `<article class="stage-card" style="--stage-color:${escapeAttr(stage.color)}">` +
        `<header class="stage-card__head">` +
          `<span class="stage-card__step">ЭТАП ${String(stage.order).padStart(2, "0")}</span>` +
          `<h3 class="stage-card__title">${escapeHTML(stage.title)}</h3>` +
          (stage.description ? `<p class="stage-card__desc">${escapeHTML(stage.description)}</p>` : "") +
        `</header>` +
        `<div class="stage-card__tasks">${tasksHTML}</div>` +
      `</article>`;

    // bind click on image-tasks → open lightbox
    panel.querySelectorAll(".task--image").forEach((el) => {
      const open = () => {
        const img = el.getAttribute("data-img");
        const caption = el.getAttribute("data-caption") || "";
        // collect all images of this stage for prev/next navigation
        const gallery = Array.from(panel.querySelectorAll(".task--image")).map((n) => ({
          src: n.getAttribute("data-img"),
          caption: n.getAttribute("data-caption") || "",
        }));
        const startIdx = gallery.findIndex((g) => g.src === img);
        openLightbox(gallery, startIdx >= 0 ? startIdx : 0);
      };
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  /* =================================================================
     3. LIGHTBOX  (zoom, pan, prev/next)
     ================================================================= */
  const lb = {
    el: null, img: null, caption: null, stage: null, zoomLabel: null,
    gallery: [], index: 0,
    scale: 1, tx: 0, ty: 0,
    minScale: 0.5, maxScale: 5,
    isPanning: false, panStart: { x: 0, y: 0, tx: 0, ty: 0 },
  };

  function cacheLightboxEls() {
    lb.el = document.getElementById("lightbox");
    lb.img = document.getElementById("lightbox-img");
    lb.caption = document.getElementById("lightbox-caption");
    lb.stage = document.getElementById("lightbox-stage");
    lb.zoomLabel = document.getElementById("zoom-label");
  }

  function openLightbox(gallery, idx) {
    if (!lb.el) cacheLightboxEls();
    lb.gallery = gallery;
    lb.index = idx;
    lb.el.hidden = false;
    lb.el.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    loadLightboxImage();
    // focus close button for keyboard users
    const closeBtn = document.getElementById("lightbox-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    if (!lb.el) return;
    lb.el.hidden = true;
    lb.el.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    resetTransform();
  }

  function loadLightboxImage() {
    const item = lb.gallery[lb.index];
    if (!item) return;
    // tiny fade
    lb.img.style.opacity = "0";
    const tmp = new Image();
    tmp.onload = () => {
      lb.img.src = item.src;
      lb.img.alt = item.caption || "";
      lb.caption.textContent = item.caption || "";
      resetTransform();
      lb.img.style.opacity = "1";
    };
    tmp.onerror = () => {
      lb.img.src = item.src;
      lb.img.alt = "Изображение не загрузилось";
      lb.caption.textContent = "Не удалось загрузить изображение: " + item.src;
      lb.img.style.opacity = "1";
    };
    tmp.src = item.src;
  }

  function navLightbox(delta) {
    if (!lb.gallery.length) return;
    lb.index = (lb.index + delta + lb.gallery.length) % lb.gallery.length;
    loadLightboxImage();
  }

  /* ---- zoom & pan transforms ---- */
  function applyTransform() {
    lb.img.style.transform =
      `translate(${lb.tx}px, ${lb.ty}px) scale(${lb.scale})`;
    if (lb.zoomLabel) {
      lb.zoomLabel.textContent = Math.round(lb.scale * 100) + "%";
    }
  }
  function resetTransform() {
    lb.scale = 1; lb.tx = 0; lb.ty = 0;
    applyTransform();
  }
  function zoomTo(newScale, originX, originY) {
    const s = Math.max(lb.minScale, Math.min(lb.maxScale, newScale));
    // when zooming toward a pointer, adjust translation so the point under cursor stays
    if (typeof originX === "number" && typeof originY === "number") {
      const rect = lb.img.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = originX - cx;
      const dy = originY - cy;
      const ratio = s / lb.scale - 1;
      lb.tx += dx * ratio;
      lb.ty += dy * ratio;
    }
    lb.scale = s;
    applyTransform();
  }

  function bindLightbox() {
    if (!lb.el) cacheLightboxEls();
    document.getElementById("lightbox-close").addEventListener("click", closeLightbox);
    document.getElementById("lightbox-prev").addEventListener("click", () => navLightbox(-1));
    document.getElementById("lightbox-next").addEventListener("click", () => navLightbox(1));
    document.getElementById("zoom-in").addEventListener("click", () => zoomTo(lb.scale * 1.25));
    document.getElementById("zoom-out").addEventListener("click", () => zoomTo(lb.scale / 1.25));
    document.getElementById("zoom-reset").addEventListener("click", resetTransform);

    // click on backdrop closes (but not when clicking the image/controls)
    lb.el.addEventListener("click", (e) => {
      if (e.target === lb.el || e.target === lb.stage) closeLightbox();
    });

    // keyboard
    document.addEventListener("keydown", (e) => {
      if (lb.el.hidden) return;
      switch (e.key) {
        case "Escape": closeLightbox(); break;
        case "ArrowLeft": navLightbox(-1); break;
        case "ArrowRight": navLightbox(1); break;
        case "+": case "=": zoomTo(lb.scale * 1.2); break;
        case "-": case "_": zoomTo(lb.scale / 1.2); break;
        case "0": resetTransform(); break;
      }
    });

    // wheel zoom
    lb.stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomTo(lb.scale * factor, e.clientX, e.clientY);
    }, { passive: false });

    // drag-to-pan
    lb.stage.addEventListener("mousedown", (e) => {
      if (lb.scale <= 1) return;
      lb.isPanning = true;
      lb.stage.classList.add("is-grabbing");
      lb.img.classList.add("is-panning");
      lb.panStart = { x: e.clientX, y: e.clientY, tx: lb.tx, ty: lb.ty };
      e.preventDefault();
    });
    window.addEventListener("mousemove", (e) => {
      if (!lb.isPanning) return;
      lb.tx = lb.panStart.tx + (e.clientX - lb.panStart.x);
      lb.ty = lb.panStart.ty + (e.clientY - lb.panStart.y);
      applyTransform();
    });
    window.addEventListener("mouseup", () => {
      if (!lb.isPanning) return;
      lb.isPanning = false;
      lb.stage.classList.remove("is-grabbing");
      lb.img.classList.remove("is-panning");
    });

    // touch: pan + pinch zoom
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let touchStart = null;
    lb.stage.addEventListener("touchstart", (e) => {
      if (e.touches.length === 2) {
        pinchStartDist = touchDist(e.touches);
        pinchStartScale = lb.scale;
      } else if (e.touches.length === 1 && lb.scale > 1) {
        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, tx: lb.tx, ty: lb.ty };
      }
    }, { passive: true });
    lb.stage.addEventListener("touchmove", (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const d = touchDist(e.touches);
        const s = pinchStartScale * (d / pinchStartDist);
        zoomTo(Math.max(lb.minScale, Math.min(lb.maxScale, s)));
      } else if (e.touches.length === 1 && touchStart) {
        e.preventDefault();
        lb.tx = touchStart.tx + (e.touches[0].clientX - touchStart.x);
        lb.ty = touchStart.ty + (e.touches[0].clientY - touchStart.y);
        applyTransform();
      }
    }, { passive: false });
    lb.stage.addEventListener("touchend", () => {
      touchStart = null;
    });
  }

  function touchDist(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  /* =================================================================
     UTILITIES
     ================================================================= */
  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text || "";
  }
  function escapeHTML(s) {
    if (s == null) return "";
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function escapeAttr(s) {
    return escapeHTML(s);
  }

  /* =================================================================
     INIT
     ================================================================= */
  function init() {
    renderAuthor();
    renderAbout();
    renderSkills();
    renderWork();
    renderEducation();
    renderDiagram();
    bindLightbox();
    // open the first stage by default so the page isn't empty
    if (DATA.process.length) {
      activateStage(0, { fromHover: false });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
