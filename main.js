// 場域 section: each list item (tab) shows its matching image (panel) on the left.
document.querySelectorAll("[data-sectors]").forEach((root) => {
  const items = [...root.querySelectorAll(".sector-item")];
  const tabs = [...root.querySelectorAll("[role=tab]")];
  const panels = [...root.querySelectorAll("[role=tabpanel]")];
  const tagNum = root.querySelector("[data-sector-num]");
  const tagName = root.querySelector("[data-sector-name]");
  let current = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");

  // TEMP for comparing transitions: index.html?sectors=fade | reveal | wipe
  const variant = new URLSearchParams(location.search).get("sectors");
  if (variant) {
    root.classList.remove("sectors--fade", "sectors--reveal");
    if (variant !== "wipe") root.classList.add(`sectors--${variant}`);
  }

  // Once the new image is fully in, drop the one underneath so its edges can't bleed through.
  panels.forEach((panel) =>
    panel.addEventListener("transitionend", (e) => {
      if (e.target === panel && (e.propertyName === "clip-path" || e.propertyName === "opacity") && panel.classList.contains("is-active")) {
        panels.forEach((p) => p.classList.remove("is-prev"));
      }
    })
  );

  function activate(next, { focus = false } = {}) {
    if (next === current) return;
    const incoming = panels[next];

    // Previous image stays underneath while the new one comes in on top.
    panels.forEach((p) => p.classList.remove("is-prev"));
    panels[current].classList.replace("is-active", "is-prev");

    // Reset the incoming panel to its hidden state without animating, then reveal it.
    incoming.classList.add("is-resetting");
    incoming.classList.remove("is-prev");
    void incoming.offsetWidth;
    incoming.classList.remove("is-resetting");
    incoming.classList.add("is-active");

    panels.forEach((p, i) => p.toggleAttribute("aria-hidden", i !== next));
    tabs.forEach((t, i) => {
      t.setAttribute("aria-selected", String(i === next));
      t.tabIndex = i === next ? 0 : -1;
      items[i].classList.toggle("is-active", i === next);
    });
    tagNum.textContent = tabs[next].dataset.num;
    tagName.textContent = tabs[next].querySelector(".h4").textContent;
    if (focus) tabs[next].focus();
    current = next;
  }

  // Single column (phones, tablets): the list is a sideways row of cards. Swiping it switches the
  // photo to the card that settles at the left edge; tapping a card, or swiping the photo itself,
  // brings that card into place.
  const list = root.querySelector(".sectors__list");
  const media = root.querySelector(".sectors__media");
  const singleColumn = matchMedia("(max-width: 1100px)");
  const showCard = (i) =>
    list.scrollTo({ left: items[i].offsetLeft - items[0].offsetLeft, behavior: "smooth" });
  let scrollTimer;
  list.addEventListener("scroll", () => {
    if (!singleColumn.matches) return;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      const x = list.scrollLeft;
      let nearest = 0;
      items.forEach((item, i) => {
        const d = Math.abs(item.offsetLeft - items[0].offsetLeft - x);
        if (d < Math.abs(items[nearest].offsetLeft - items[0].offsetLeft - x)) nearest = i;
      });
      activate(nearest);
    }, 80);
  }, { passive: true });
  let touchX = null;
  media.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  media.addEventListener("touchend", (e) => {
    if (touchX === null || !singleColumn.matches) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) < 40) return;
    const next = Math.min(Math.max(current + (dx < 0 ? 1 : -1), 0), tabs.length - 1);
    activate(next);
    showCard(next);
  });

  let hoverTimer;
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => {
      activate(i);
      if (singleColumn.matches) showCard(i);
    });
    tab.addEventListener("focus", () => activate(i));
    // Hover waits a moment, so sweeping the pointer across the list doesn't flash every image.
    tab.addEventListener("mouseenter", () => {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => activate(i), 120);
    });
    tab.addEventListener("mouseleave", () => clearTimeout(hoverTimer));
    tab.addEventListener("keydown", (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (step) {
        e.preventDefault();
        activate((i + step + tabs.length) % tabs.length, { focus: true });
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        activate(e.key === "Home" ? 0 : tabs.length - 1, { focus: true });
      }
    });
  });
});

// 實績案例 / 合作品牌 hero — slideshow advances on its own; pauses on hover/focus, when the tab is hidden,
// or with reduced motion. A full-screen hero (data-slideshow="hero") keeps going under the pointer,
// since the pointer usually rests on it; only focusing a dot pauses it.
document.querySelectorAll("[data-slideshow]").forEach((root) => {
  const slides = [...root.querySelectorAll(".slideshow__slide")];
  const dots = [...root.querySelectorAll(".slideshow__dot")];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = 0;
  let timer;

  const show = (next) => {
    slides.forEach((s, i) => {
      // the outgoing slide is marked so a sliding slideshow can move it out to the left
      s.classList.toggle("is-prev", i === current && i !== next);
      s.classList.toggle("is-active", i === next);
      s.toggleAttribute("aria-hidden", i !== next);
    });
    dots.forEach((d, i) => (i === next ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current")));
    current = next;
  };
  const stop = () => clearInterval(timer);
  const start = () => {
    stop();
    if (!reduceMotion) timer = setInterval(() => show((current + 1) % slides.length), 5000);
  };

  dots.forEach((dot, i) => dot.addEventListener("click", () => { show(i); start(); }));
  if (root.dataset.slideshow !== "hero") {
    root.addEventListener("mouseenter", stop);
    root.addEventListener("mouseleave", start);
  }
  root.addEventListener("focusin", stop);
  root.addEventListener("focusout", start);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  start();
});

// Mobile menu: the toggle opens/closes the nav panel under the header.
const navToggle = document.querySelector(".nav-toggle");
const nav = document.getElementById("site-nav");
if (navToggle && nav) {
  const setOpen = (open) => {
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "關閉選單" : "開啟選單");
    nav.classList.toggle("is-open", open);
  };
  navToggle.addEventListener("click", () => setOpen(navToggle.getAttribute("aria-expanded") !== "true"));
  // picking a page (or a #section on the same page) closes the menu
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("is-open")) {
      setOpen(false);
      navToggle.focus();
    }
  });
}

// Header over dark sections (heroes, navy CTA band, navy footer): switch the nav to light text.
const header = document.querySelector(".site-header");
const darkSections = document.querySelectorAll(".hero, .cta-band, .site-footer");
if (header && darkSections.length) {
  let ticking = false;
  const update = () => {
    const y = header.offsetHeight / 2;
    const onDark = [...darkSections].some((el) => {
      const r = el.getBoundingClientRect();
      return r.top <= y && r.bottom >= y;
    });
    header.classList.toggle("is-on-dark", onDark);
    // home: fades the 德衡國際 / DEHUNG name beside the icon once the page leaves the very top
    header.classList.toggle("is-scrolled", scrollY > 8);
    ticking = false;
  };
  const onScroll = () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  update();
}

// 關於德衡 — 服務場域: hover (or click / focus) a strip to open it into a large image with its text.
document.querySelectorAll("[data-expand]").forEach((root) => {
  const panels = [...root.querySelectorAll(".field-panel")];
  const activate = (next) =>
    panels.forEach((panel, i) => {
      const open = i === next;
      panel.classList.toggle("is-active", open);
      panel.querySelector(".field-panel__btn").setAttribute("aria-expanded", String(open));
      panel.querySelector(".field-panel__body").toggleAttribute("aria-hidden", !open);
    });
  const canHover = matchMedia("(hover: hover)").matches;
  panels.forEach((panel, i) => {
    const btn = panel.querySelector(".field-panel__btn");
    btn.addEventListener("click", () => activate(i));
    btn.addEventListener("focus", () => activate(i));
    if (canHover) panel.addEventListener("mouseenter", () => activate(i));
  });
});

// 服務領域 — mark the system currently in view in the sticky index.
const spyLinks = document.querySelectorAll("[data-spy]");
if (spyLinks.length && "IntersectionObserver" in window) {
  const byId = new Map([...spyLinks].map((a) => [a.dataset.spy, a]));
  const setCurrent = (id) =>
    spyLinks.forEach((a) => (a.dataset.spy === id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && setCurrent(e.target.id)),
    { rootMargin: "-45% 0px -50% 0px" } // the system crossing the middle of the screen
  );
  byId.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  setCurrent(spyLinks[0].dataset.spy);
}

// 實績案例 — click a row to open it (image wipes in, then the text). #id in the URL opens that case.
document.querySelectorAll("[data-cases]").forEach((root) => {
  const items = [...root.querySelectorAll(".case-item")];
  const setOpen = (item, open) => {
    item.classList.toggle("is-open", open);
    item.querySelector(".case-item__toggle").setAttribute("aria-expanded", String(open));
  };
  items.forEach((item) => {
    item.querySelector(".case-item__toggle").addEventListener("click", () => setOpen(item, !item.classList.contains("is-open")));
  });
  const fromHash = location.hash && items.find((item) => "#" + item.id === location.hash);
  if (fromHash) requestAnimationFrame(() => setOpen(fromHash, true));
});

// 聯繫 — validate on submit, show messages under fields, focus the first problem.
document.querySelectorAll("form[data-validate]").forEach((form) => {
  const status = form.querySelector(".contact-form__status");
  const messageFor = (el) => {
    if (el.validity.valueMissing) return `請填寫${form.querySelector(`label[for="${el.id}"]`).firstChild.textContent.trim()}`;
    if (el.validity.typeMismatch && el.type === "email") return "Email 格式不正確，例如 name@company.com";
    return "";
  };
  const check = (el) => {
    const msg = messageFor(el);
    el.setAttribute("aria-invalid", String(Boolean(msg)));
    document.getElementById(el.getAttribute("aria-describedby")).textContent = msg;
    return !msg;
  };
  // visible fields only (not the hidden FormSubmit settings or the spam trap)
  const controls = [...form.querySelectorAll("input[aria-describedby], textarea[aria-describedby]")];
  // once a field has been flagged, re-check it as the visitor fixes it
  controls.forEach((el) => el.addEventListener("input", () => el.getAttribute("aria-invalid") === "true" && check(el)));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const invalid = controls.filter((el) => !check(el));
    if (invalid.length) {
      invalid[0].focus();
      status.textContent = "";
      return;
    }
    const endpoint = form.dataset.endpoint;
    if (!endpoint) {
      status.textContent = "送出功能尚未設定，請稍後再試。";
      return;
    }
    status.textContent = "送出中…";
    try {
      const res = await fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
      const data = await res.json().catch(() => ({}));
      // FormSubmit answers 200 with success "false" when it did not deliver (e.g. not yet activated)
      if (!res.ok || String(data.success) === "false") throw new Error(data.message || res.status);
      form.reset();
      status.textContent = "已收到您的需求，我們會盡快與您聯繫。";
    } catch {
      status.textContent = "送出失敗，請稍後再試。";
    }
  });
});
