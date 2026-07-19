/* =====================================================================
   ЛОГИКА ПОРТФОЛИО
   1. Рендер данных из content.js
   2. Схема 3 этапов (hover/click → детальная панель)
   3. Лайтбокс с зумом/панорамированием
   ===================================================================== */

(function () {
  "use strict";

  const DATA = window.PORTFOLIO;
  if (!DATA) {
    console.error("content.js не загружен — нет данных PORTFOLIO");
    return;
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
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  const escapeAttr = escapeHTML;

  /* =================================================================
     HERO
     ================================================================= */
  function renderHero() {
    const a = DATA.author;
    setText("hero-eyebrow", a.eyebrow || "Портфолио");
    setText("author-name", a.name);
    setText("author-subtitle", a.subtitle || "");
    setText("footer-name", a.name);
    setText("footer-title", a.subtitle || "");

    const yr = document.getElementById("year");
    if (yr) yr.textContent = new Date().getFullYear();
  }

  /* =================================================================
     ОБЪЕКТЫ
     ================================================================= */
  function renderObjects() {
    const intro = document.getElementById("objects-intro");
    if (intro) intro.textContent = DATA.objects.intro || "";

    const footnote = document.getElementById("objects-footnote");
    if (footnote) footnote.textContent = DATA.objects.footnote || "";

    const grid = document.getElementById("objects-grid");
    if (!grid) return;
    grid.innerHTML = "";

    (DATA.objects.items || []).forEach((obj) => {
      const el = document.createElement("article");
      el.className = "object";

      const tasksHTML = (obj.tasks || [])
        .map((t) => `<li>${escapeHTML(t)}</li>`)
        .join("");

      // task groups (e.g. Кузьминки: РД + АГР + ОДИ)
      const groupsHTML = (obj.taskGroups || [])
        .map((g) => {
          const subs = (g.subtasks || [])
            .map((s) => `<li>${escapeHTML(s)}</li>`)
            .join("");
          return (
            `<div class="object__task-group">` +
              `<div class="object__task-group-title">${escapeHTML(g.title)}</div>` +
              (subs ? `<ul>${subs}</ul>` : "") +
            `</div>`
          );
        })
        .join("");

      const linkHTML = obj.link
        ? `<a class="object__link" href="${escapeAttr(obj.link.href)}" target="_blank" rel="noopener noreferrer">${escapeHTML(obj.link.label)}</a>`
        : "";

      el.innerHTML =
        `<div class="object__photo" data-img="${escapeAttr(obj.image)}" data-caption="${escapeAttr(obj.title + " — " + obj.city)}" tabindex="0" role="button" aria-label="Открыть фото: ${escapeAttr(obj.title)}">` +
          `<img src="${escapeAttr(obj.image)}" alt="${escapeAttr(obj.title + " — " + obj.city)}" loading="lazy" />` +
          `<span class="object__photo-zoom">🔍 Увеличить</span>` +
        `</div>` +
        `<div class="object__body">` +
          `<h3 class="object__title">${escapeHTML(obj.title)}</h3>` +
          (obj.city ? `<p class="object__city">${escapeHTML(obj.city)}</p>` : "") +
          (obj.developer ? `<p class="object__dev">${escapeHTML(obj.developer)}</p>` : "") +
          (obj.note ? `<p class="object__note">${escapeHTML(obj.note)}</p>` : "") +
          (obj.concept ? `<p class="object__concept">${escapeHTML(obj.concept)}</p>` : "") +
          (tasksHTML ? `<ul class="object__tasks">${tasksHTML}</ul>` : "") +
          groupsHTML +
          linkHTML +
        `</div>`;
      grid.appendChild(el);
    });

    // bind lightbox on photos
    grid.querySelectorAll(".object__photo").forEach((photo) => {
      const open = () => {
        // gallery of all object photos
        const gallery = Array.from(grid.querySelectorAll(".object__photo")).map((p) => ({
          src: p.getAttribute("data-img"),
          caption: p.getAttribute("data-caption") || "",
        }));
        const src = photo.getAttribute("data-img");
        const idx = gallery.findIndex((g) => g.src === src);
        openLightbox(gallery, idx >= 0 ? idx : 0);
      };
      photo.addEventListener("click", open);
      photo.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
    });
  }

  /* =================================================================
     ПРОЦЕСС — 3 этапа
     ================================================================= */
  let activeStageIndex = -1;

  function renderDiagram() {
    const container = document.getElementById("diagram");
    if (!container) return;
    container.innerHTML = "";

    (DATA.process.stages || []).forEach((stage, idx) => {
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

      btn.addEventListener("mouseenter", () => activateStage(idx, true));
      btn.addEventListener("focus", () => activateStage(idx, true));
      btn.addEventListener("click", () => activateStage(idx, false));

      container.appendChild(btn);
    });
  }

  function activateStage(idx, fromHover) {
    activeStageIndex = idx;
    document.querySelectorAll(".stage-node").forEach((n, i) => {
      const on = i === idx;
      n.classList.toggle("is-active", on);
      n.setAttribute("aria-selected", on ? "true" : "false");
    });
    renderStageDetail(idx);
  }

  // HTML одного этапа (без привязки событий). Используется и для интерактивного
  // режима, и для печатного «все этапы подряд».
  function buildStageCardHTML(stage) {
    const tasksHTML = (stage.tasks || [])
      .map((t) => {
        const detail = t.detail ? `<p class="task__detail">${escapeHTML(t.detail)}</p>` : "";
        const thumb = t.image
          ? `<div class="task__thumb"><img src="${escapeAttr(t.image)}" alt="${escapeAttr(t.caption || t.title)}" loading="lazy" /><span class="task__thumb-zoom">🔍 Открыть</span></div>`
          : "";
        const cls = t.image ? "task task--image" : "task";
        const attrs = t.image
          ? `data-img="${escapeAttr(t.image)}" data-caption="${escapeAttr(t.caption || t.title)}" tabindex="0" role="button" aria-label="Открыть: ${escapeAttr(t.caption || t.title)}"`
          : "";
        return `<div class="${cls}" ${attrs} style="--stage-color:${escapeAttr(stage.color)}">` +
                 `<h4 class="task__title">${escapeHTML(t.title)}</h4>` + detail + thumb +
               `</div>`;
      })
      .join("");

    const footnoteHTML = stage.footnote
      ? `<footer class="stage-card__footnote">${escapeHTML(stage.footnote)}</footer>`
      : "";

    return (
      `<article class="stage-card" style="--stage-color:${escapeAttr(stage.color)}">` +
        `<header class="stage-card__head">` +
          `<span class="stage-card__step">ЭТАП ${String(stage.order).padStart(2, "0")}</span>` +
          `<h3 class="stage-card__title">${escapeHTML(stage.title)}</h3>` +
          (stage.description ? `<p class="stage-card__desc">${escapeHTML(stage.description)}</p>` : "") +
        `</header>` +
        `<div class="stage-card__tasks">${tasksHTML}</div>` +
        footnoteHTML +
      `</article>`
    );
  }

  function bindStageLightbox(scope) {
    scope.querySelectorAll(".task--image").forEach((el) => {
      const open = () => {
        const gallery = Array.from(scope.querySelectorAll(".task--image")).map((n) => ({
          src: n.getAttribute("data-img"),
          caption: n.getAttribute("data-caption") || "",
        }));
        const src = el.getAttribute("data-img");
        const startIdx = gallery.findIndex((g) => g.src === src);
        openLightbox(gallery, startIdx >= 0 ? startIdx : 0);
      };
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
    });
  }

  function renderStageDetail(idx) {
    const stage = DATA.process.stages[idx];
    const panel = document.getElementById("stage-detail");
    if (!stage || !panel) return;
    panel.innerHTML = `<div class="stage-detail__item">${buildStageCardHTML(stage)}</div>`;
    bindStageLightbox(panel);
  }

  // Печатный режим: все этапы подряд друг под другом.
  function renderAllStages() {
    const panel = document.getElementById("stage-detail");
    if (!panel) return;
    panel.innerHTML = (DATA.process.stages || [])
      .map((stage) => `<div class="stage-detail__item">${buildStageCardHTML(stage)}</div>`)
      .join("");
  }

  /* =================================================================
     ОПЫТ РАБОТЫ
     ================================================================= */
  function renderWork() {
    setText("work-intro", DATA.work.intro || "");
    const timeline = document.getElementById("work-timeline");
    if (!timeline) return;
    timeline.innerHTML = "";

    (DATA.work.items || []).forEach((job) => {
      const el = document.createElement("article");
      el.className = "job";
      const city = job.city && job.city !== "—"
        ? `<span class="job__city">· ${escapeHTML(job.city)}</span>` : "";
      const field = job.field ? `<span class="job__field">${escapeHTML(job.field)}</span>` : "";
      const highlights = (job.highlights || [])
        .map((h) => `<li>${escapeHTML(h)}</li>`).join("");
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

  /* =================================================================
     НАВЫКИ
     ================================================================= */
  function renderSkills() {
    const list = document.getElementById("skills-list");
    if (!list) return;
    list.innerHTML = "";

    // primary first
    if (DATA.skills.primary) {
      const el = document.createElement("div");
      el.className = "skill skill--primary";
      el.innerHTML =
        `<span class="skill__name">${escapeHTML(DATA.skills.primary)}</span>` +
        `<span class="skill__note">${escapeHTML(DATA.skills.primaryNote || "")}</span>`;
      list.appendChild(el);
    }
    (DATA.skills.others || []).forEach((s) => {
      const el = document.createElement("div");
      el.className = "skill";
      el.innerHTML =
        `<span class="skill__name">${escapeHTML(s.name)}</span>` +
        `<span class="skill__note">${escapeHTML(s.note || "")}</span>`;
      list.appendChild(el);
    });
  }

  /* =================================================================
     ОБРАЗОВАНИЕ
     ================================================================= */
  function renderEducation() {
    const list = document.getElementById("education-list");
    if (!list) return;
    list.innerHTML = "";
    (DATA.education || []).forEach((edu) => {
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
     LIGHTBOX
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
      lb.caption.textContent = "Не удалось загрузить: " + item.src;
      lb.img.style.opacity = "1";
    };
    tmp.src = item.src;
  }
  function navLightbox(delta) {
    if (!lb.gallery.length) return;
    lb.index = (lb.index + delta + lb.gallery.length) % lb.gallery.length;
    loadLightboxImage();
  }
  function applyTransform() {
    lb.img.style.transform = `translate(${lb.tx}px, ${lb.ty}px) scale(${lb.scale})`;
    if (lb.zoomLabel) lb.zoomLabel.textContent = Math.round(lb.scale * 100) + "%";
  }
  function resetTransform() {
    lb.scale = 1; lb.tx = 0; lb.ty = 0;
    applyTransform();
  }
  function zoomTo(newScale, originX, originY) {
    const s = Math.max(lb.minScale, Math.min(lb.maxScale, newScale));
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

    lb.el.addEventListener("click", (e) => {
      if (e.target === lb.el || e.target === lb.stage) closeLightbox();
    });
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
    lb.stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomTo(lb.scale * factor, e.clientX, e.clientY);
    }, { passive: false });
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
    let pinchStartDist = 0, pinchStartScale = 1, touchStart = null;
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
    lb.stage.addEventListener("touchend", () => { touchStart = null; });
  }
  function touchDist(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  /* =================================================================
     ПЕЧАТЬ / PDF — раскрываем все этапы на время печати
     ================================================================= */
  function enterPrintMode() {
    document.body.classList.add("print-all-stages");
    renderAllStages();
    // Lazy-load отключаем: для PDF нужно, чтобы все картинки были загружены,
    // даже те, что ниже сгиба (headless-браузер их иначе не подгрузит).
    document.querySelectorAll("img[loading='lazy']").forEach((img) => {
      img.removeAttribute("loading");
      // принудительно дёрнём загрузку, если src ещё не грузился
      if (!img.complete || img.naturalWidth === 0) {
        const src = img.getAttribute("src");
        if (src) img.src = src;
      }
    });
  }
  function exitPrintMode() {
    document.body.classList.remove("print-all-stages");
    if (activeStageIndex >= 0) renderStageDetail(activeStageIndex);
    else if ((DATA.process.stages || []).length) renderStageDetail(0);
  }
  function bindPrintEvents() {
    window.addEventListener("beforeprint", enterPrintMode);
    window.addEventListener("afterprint", exitPrintMode);
  }
  // true, если страница открыта в печатном режиме (?print=1)
  function isPrintMode() {
    return new URLSearchParams(window.location.search).has("print");
  }

  /* =================================================================
     INIT
     ================================================================= */
  function init() {
    renderHero();
    renderObjects();
    setText("process-intro", DATA.process.intro || "");
    renderDiagram();
    renderWork();
    renderSkills();
    renderEducation();
    bindLightbox();
    bindPrintEvents();
    // Важен порядок: сначала активируем обычный интерактивный этап,
    // и только потом, при ?print=1, переключаемся в «все этапы».
    if ((DATA.process.stages || []).length) activateStage(0, false);
    if (isPrintMode()) enterPrintMode();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
