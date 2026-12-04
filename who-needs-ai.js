(function () {
  var NAV = 56;
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  var openedIds = [];
  var promptShown = false;

  function prefersReduced() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function track(name, label) {
    if (typeof window.gtag !== "function") return;
    if (!/^[A-Za-z0-9_]+$/.test(name)) return;
    window.gtag("event", name, {
      event_category: "engagement",
      event_label: (label || name).toString().replace(/\s+/g, " ").trim().slice(0, 80),
      page_path: window.location.pathname
    });
  }

  function scrollToEl(el, instant) {
    if (!el) return;
    var top = el.getBoundingClientRect().top + window.pageYOffset - NAV - 12;
    if (instant || prefersReduced()) {
      window.scrollTo(0, Math.max(0, top));
    } else {
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }

  function setHash(hash) {
    var next = hash ? hash : window.location.pathname + window.location.search;
    if (hash) {
      history.replaceState(null, "", hash);
    } else {
      history.replaceState(null, "", next);
    }
  }

  function closeAllFields(exceptId) {
    document.querySelectorAll("details.field-card").forEach(function (d) {
      if (d.id !== exceptId && d.open) d.removeAttribute("open");
    });
  }

  function openParentOf(fieldEl) {
    var group = fieldEl && fieldEl.closest("details.field-group");
    if (group && !group.open) group.setAttribute("open", "");
  }

  function openField(id, fromHash) {
    var el = document.getElementById(id);
    if (!el || !el.classList.contains("field-card")) return;
    openParentOf(el);
    closeAllFields(id);
    if (!el.open) el.setAttribute("open", "");
    if (fromHash) scrollToEl(el, true);
  }

  function showPrompt() {
    if (promptShown) return;
    try {
      if (sessionStorage.getItem("apg_field_prompt_dismissed") === "1") return;
    } catch (e) {}
    var bar = document.getElementById("field-prompt");
    if (!bar) return;
    bar.hidden = false;
    promptShown = true;
    track("field_browser_prompt_show", "after_2_fields");
  }

  function noteOpen(id) {
    if (id === "full-suite") return;
    if (openedIds.indexOf(id) === -1) openedIds.push(id);
    if (openedIds.length >= 2) showPrompt();
  }

  document.querySelectorAll("details.field-card").forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (d.open) {
        closeAllFields(d.id);
        openParentOf(d);
        setHash("#" + d.id);
        noteOpen(d.id);
        track(d.id === "full-suite" ? "field_suite_open" : "field_browser_open", d.id === "full-suite" ? "full-suite" : d.getAttribute("data-field-id") || d.id);
        scrollToEl(d);
      } else {
        if (location.hash === "#" + d.id) setHash("");
        if (d.id !== "full-suite") track("field_browser_close", d.getAttribute("data-field-id") || d.id);
      }
    });
  });

  // One child panel open at a time is handled in toggle. Parents may stay open.

  // Keyboard: arrow keys between field summaries inside an open group, and between groups
  function fieldSummaries() {
    return Array.prototype.slice.call(document.querySelectorAll("details.field-card > summary"));
  }
  function groupSummaries() {
    return Array.prototype.slice.call(document.querySelectorAll("details.field-group > summary"));
  }

  document.addEventListener("keydown", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (e.key === "Escape") {
      var openFieldEl = document.querySelector("details.field-card[open]");
      if (openFieldEl) {
        openFieldEl.removeAttribute("open");
        var sum = openFieldEl.querySelector("summary");
        if (sum) sum.focus();
        e.preventDefault();
      }
      return;
    }
    var inField = t.closest("details.field-card > summary");
    var inGroup = t.closest("details.field-group > summary");
    var list, idx;
    if (inField && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End")) {
      list = fieldSummaries();
      idx = list.indexOf(inField);
      if (idx < 0) return;
      e.preventDefault();
      if (e.key === "Home") list[0].focus();
      else if (e.key === "End") list[list.length - 1].focus();
      else if (e.key === "ArrowDown") list[Math.min(list.length - 1, idx + 1)].focus();
      else list[Math.max(0, idx - 1)].focus();
    } else if (inGroup && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End")) {
      list = groupSummaries();
      idx = list.indexOf(inGroup);
      if (idx < 0) return;
      e.preventDefault();
      if (e.key === "Home") list[0].focus();
      else if (e.key === "End") list[list.length - 1].focus();
      else if (e.key === "ArrowDown") list[Math.min(list.length - 1, idx + 1)].focus();
      else list[Math.max(0, idx - 1)].focus();
    }
  });

  // Hash on load and on back/forward
  function applyHash() {
    var hash = (location.hash || "").replace(/^#/, "");
    if (!hash) return;
    if (hash === "workflow-audit") {
      var closing = document.getElementById("workflow-audit");
      if (closing) scrollToEl(closing);
      return;
    }
    if (hash === "full-suite" || hash.indexOf("field-") === 0) {
      var id = hash;
      var el = document.getElementById(id);
      if (!el) return;
      openParentOf(el);
      if (el.classList.contains("field-card")) {
        closeAllFields(id);
        el.setAttribute("open", "");
        noteOpen(id);
      } else {
        el.setAttribute("open", "");
      }
      scrollToEl(el, true);
    }
  }

  // JS takes over: collapse everything first, then apply hash.
  document.querySelectorAll("details.field-group, details.field-card, details.suite-card").forEach(function (d) {
    d.removeAttribute("open");
  });
  document.documentElement.classList.add("js-ready");

  applyHash();
  window.addEventListener("popstate", applyHash);
  window.addEventListener("hashchange", applyHash);
  window.addEventListener("load", function () { applyHash(); });
  setTimeout(applyHash, 50);

  // Filter / search
  var search = document.getElementById("field-search");
  if (search) {
    search.addEventListener("input", function () {
      var q = (search.value || "").trim().toLowerCase();
      document.querySelectorAll("details.field-group").forEach(function (group) {
        var any = false;
        group.querySelectorAll("details.field-card").forEach(function (card) {
          var label = (card.getAttribute("data-label") || "").toLowerCase();
          var match = !q || label.indexOf(q) !== -1;
          card.hidden = !match;
          if (match) any = true;
        });
        group.hidden = q !== "" && !any;
        if (q && any) group.setAttribute("open", "");
        if (!q) {
          group.hidden = false;
        }
      });
    });
  }

  // Soft prompt dismiss / click
  var prompt = document.getElementById("field-prompt");
  if (prompt) {
    var dismiss = prompt.querySelector("[data-prompt-dismiss]");
    var go = prompt.querySelector("[data-prompt-go]");
    if (dismiss) {
      dismiss.addEventListener("click", function () {
        prompt.hidden = true;
        try { sessionStorage.setItem("apg_field_prompt_dismissed", "1"); } catch (e) {}
        track("field_browser_prompt_dismiss", "dismiss");
      });
    }
    if (go) {
      go.addEventListener("click", function () {
        track("field_browser_prompt_click", "workflow-audit");
      });
    }
  }

  // Menu toggle (same as homepage)
  document.querySelectorAll(".menu-toggle").forEach(function (btn) {
    var menu = document.getElementById(btn.getAttribute("aria-controls"));
    if (!menu) return;
    btn.addEventListener("click", function () {
      var open = menu.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
    });
    menu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        menu.classList.remove("is-open");
        btn.setAttribute("aria-expanded", "false");
      });
    });
  });
})();
