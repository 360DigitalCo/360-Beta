/* Shared 360 mobile shell.
   The compact UI follows the native 360ForAndroid structure:
   top bar + five primary destinations + safe-area aware controls. */

(function loadMobileShellStyles() {
  if (document.querySelector('link[href*="/assets/css/mobile-nav.css"]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "/assets/css/mobile-nav.css";
  document.head.appendChild(link);
})();

(function load360ZeroG() {
  if (!document.querySelector('link[href*="360ZeroG.css"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/assets/css/360ZeroG.css";
    document.head.appendChild(link);
  }

  if (!document.querySelector('script[src*="360ZeroG.js"]')) {
    const script = document.createElement("script");
    script.src = "/assets/js/360ZeroG.js";
    document.head.appendChild(script);
  }
})();

(function loadUseAnimations360() {
  if (window.__useAnimations360Loader) return;
  window.__useAnimations360Loader = true;

  const script = document.createElement("script");
  script.src = "/assets/js/useanimations.js";
  script.async = true;
  script.onerror = () => {
    window.__useAnimations360Loader = false;
  };
  document.head.appendChild(script);
})();

(function loadIconMotion360() {
  if (window.__iconMotion360 || window.__iconMotion360Loader) return;
  window.__iconMotion360Loader = true;

  const script = document.createElement("script");
  script.src = "/assets/js/icon-motion.js";
  script.async = true;
  script.onerror = () => {
    window.__iconMotion360Loader = false;
  };
  document.head.appendChild(script);
})();

(function buildMobileShell() {
  "use strict";

  const NAV_ITEMS = [
    {
      id: "home",
      label: "Home",
      href: "/",
      match: path => path === "/",
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.2 12 3l9 7.2"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.5 21v-7h5v7"/></svg>'
    },
    {
      id: "search",
      label: "Search",
      href: "/search.html",
      match: path => /\/search(?:\.html)?$/.test(path),
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7.5"/><path d="m16.8 16.8 4 4"/></svg>'
    },
    {
      id: "mail",
      label: "Mail",
      href: "/360mail",
      match: path => /\/360mail(?:\.html)?$/.test(path),
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.5 7 8.5 5.5L20.5 7"/></svg>',
      badge: true
    },
    {
      id: "ai",
      label: "AI",
      href: "/ai",
      match: path => /\/ai(?:\.html)?$/.test(path),
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5a2 2 0 0 1 2 2v.9a6.8 6.8 0 0 1 0 11.2v.9a2 2 0 0 1-4 0v-.9a6.8 6.8 0 0 1 0-11.2v-.9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="12" r="2.4"/></svg>'
    },
    {
      id: "apps",
      label: "Apps",
      href: "/apps",
      match: path => /\/apps(?:\.html)?$/.test(path),
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>'
    }
  ];

  const ACTIONS = [
    {
      label: "Notifications",
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 8.5h18C21 16 18 16 18 9Z"/><path d="M10 21h4"/></svg>',
      run: () => { location.href = "/notifications"; }
    },
    {
      label: "Account",
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.9-3.4 3-5 6.5-5s5.6 1.6 6.5 5"/></svg>',
      run: () => { location.href = "/account"; }
    },
    {
      label: "Settings",
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1 2.1 2.4.5.7 2.4 2.2 1.2-.6 2.4.6 2.4-2.2 1.2-.7 2.4-2.4.5L12 21l-1-2.1-2.4-.5-.7-2.4-2.2-1.2.6-2.4-.6-2.4 2.2-1.2.7-2.4 2.4-.5L12 3Z"/><circle cx="12" cy="12" r="2.6"/></svg>',
      run: () => {
        const button = document.getElementById("settingsBtn");
        if (button) button.click();
      }
    },
    {
      label: "Theme",
      icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/><circle cx="12" cy="12" r="4"/></svg>',
      run: () => {
        const toggle = document.getElementById("darkToggle");
        if (toggle) {
          toggle.checked = !toggle.checked;
          toggle.dispatchEvent(new Event("change", { bubbles: true }));
          return;
        }
        const dark = !document.body.classList.contains("dark");
        document.body.classList.toggle("dark", dark);
        try { localStorage.setItem("darkMode", String(dark)); } catch (e) {}
      }
    }
  ];

  function createActionButton(action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mobile-topbar-action";
    button.setAttribute("aria-label", action.label);
    button.title = action.label;
    button.innerHTML = action.icon;
    button.addEventListener("click", action.run);
    return button;
  }

  function buildTopBar() {
    if (document.getElementById("mobile-topbar")) return;

    const header = document.createElement("header");
    header.id = "mobile-topbar";
    header.setAttribute("aria-label", "360 mobile navigation");

    const inner = document.createElement("div");
    inner.className = "mobile-topbar-inner";

    const brand = document.createElement("a");
    brand.className = "mobile-brand";
    brand.href = "/";
    brand.setAttribute("aria-label", "360 Home");
    brand.innerHTML = "<span>360</span>";

    const actions = document.createElement("div");
    actions.className = "mobile-topbar-actions";
    ACTIONS.forEach(action => actions.appendChild(createActionButton(action)));

    inner.appendChild(brand);
    inner.appendChild(actions);
    header.appendChild(inner);
    document.body.appendChild(header);
  }

  function buildBottomNav() {
    if (document.getElementById("mobile-nav")) return;

    const nav = document.createElement("nav");
    nav.id = "mobile-nav";
    nav.setAttribute("aria-label", "Main navigation");

    const inner = document.createElement("div");
    inner.className = "mnav-inner";
    const path = location.pathname.replace(/\/+$/, "") || "/";

    NAV_ITEMS.forEach(item => {
      const active = item.match(path);
      const link = document.createElement("a");
      link.className = "mnav-btn" + (active ? " active" : "");
      link.href = item.href;
      link.setAttribute("aria-label", item.label);
      if (active) link.setAttribute("aria-current", "page");
      link.innerHTML = item.icon + "<span>" + item.label + "</span>";

      if (item.badge) {
        const badge = document.createElement("span");
        badge.className = "mnav-badge";
        badge.id = "mnav-mail-badge";
        badge.hidden = true;
        link.appendChild(badge);
      }

      inner.appendChild(link);
    });

    nav.appendChild(inner);
    document.body.appendChild(nav);
  }

  function hookMailBadge() {
    if (typeof supabaseClient === "undefined") return;

    supabaseClient.auth.getSession().then(({ data }) => {
      const session = data && data.session;
      if (!session || !session.user) return;

      return supabaseClient
        .from("inbox_readable")
        .select("id", { count: "exact", head: true })
        .eq("owner_email", session.user.email)
        .eq("read", false)
        .eq("direction", "in")
        .then(({ count }) => {
          const badge = document.getElementById("mnav-mail-badge");
          if (!badge || !count) return;
          badge.textContent = count > 99 ? "99+" : String(count);
          badge.setAttribute("aria-label", String(count) + " unread messages");
          badge.hidden = false;
        });
    }).catch(() => {});
  }

  function enhanceMailMobile() {
    const app = document.getElementById("mailApp");
    if (!app) return;

    document.body.classList.add("mail-page");

    const toolbar = app.querySelector(".ml-toolbar");
    if (!toolbar || toolbar.querySelector(".mail-mobile-folder-button")) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "ml-toolbar-btn mail-mobile-folder-button";
    button.setAttribute("aria-label", "Mail folders");
    button.setAttribute("aria-expanded", "false");
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5h6l2 2h10v9.5H3z"></path><path d="M3 6.5V5h7l2 2"></path></svg>';

    const setOpen = open => {
      app.classList.toggle("mail-mobile-folders-open", open);
      button.setAttribute("aria-expanded", String(open));
    };

    button.addEventListener("click", event => {
      event.stopPropagation();
      setOpen(!app.classList.contains("mail-mobile-folders-open"));
    });

    app.addEventListener("click", event => {
      if (event.target.closest(".mail-left")) return;
      if (event.target.closest(".mail-mobile-folder-button")) return;
      setOpen(false);
    });

    app.querySelector(".mail-left")?.addEventListener("click", event => {
      if (event.target.closest(".folder-item, .mail-compose-btn, #mailSettingsBtn, #addCategoryBtnAlt, #addDomainBtn")) {
        setOpen(false);
      }
    });

    toolbar.prepend(button);
  }

  function init() {
    buildTopBar();
    buildBottomNav();
    hookMailBadge();
    enhanceMailMobile();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
