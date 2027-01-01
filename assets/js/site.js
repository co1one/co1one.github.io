(function () {
  "use strict";

  var motionQuery = typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  function prefersReducedMotion() {
    return Boolean(motionQuery.matches);
  }

  /* ========================================================================
     1. Screen-Reader Announcer & Clipboard Copy Helper
     ======================================================================== */

  var liveAnnouncer = document.querySelector("[data-live-announcer]");

  function announce(message) {
    if (!liveAnnouncer) {
      return;
    }
    liveAnnouncer.textContent = "";
    window.setTimeout(function () {
      liveAnnouncer.textContent = message;
    }, 30);
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text);
    }

    return new Promise(function (resolve, reject) {
      var textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "-9999px";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        var ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (ok) {
          resolve();
        } else {
          reject(new Error("execCommand failed"));
        }
      } catch (err) {
        document.body.removeChild(textarea);
        reject(err);
      }
    });
  }

  function flashCopiedButton(button, successText, announcement) {
    var labelEl = button.querySelector("[data-copy-label]");
    var nestedIconBtn = button.classList.contains("icon-copy-btn") ? null : button.querySelector(".icon-copy-btn");
    var originalText = labelEl ? (labelEl.getAttribute("data-orig-text") || labelEl.textContent) : "";

    if (labelEl && !labelEl.getAttribute("data-orig-text")) {
      labelEl.setAttribute("data-orig-text", originalText);
    }

    button.classList.add("is-copied");
    if (nestedIconBtn) {
      nestedIconBtn.classList.add("is-copied");
    }
    if (labelEl && successText) {
      labelEl.textContent = successText;
    }

    if (announcement) {
      announce(announcement);
    }

    if (button._copyResetTimer) {
      window.clearTimeout(button._copyResetTimer);
    }
    button._copyResetTimer = window.setTimeout(function () {
      button.classList.remove("is-copied");
      if (nestedIconBtn) {
        nestedIconBtn.classList.remove("is-copied");
      }
      if (labelEl) {
        labelEl.textContent = originalText;
      }
      button._copyResetTimer = null;
    }, 1800);
  }

  // Email one-click copy (decodes "user (at) domain" -> "user@domain")
  document.querySelectorAll("[data-copy-email]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var raw = btn.getAttribute("data-copy-email") || "";
      var decoded = raw.replace(/\s*\(at\)\s*/gi, "@").replace(/\s+/g, "").trim();
      if (!decoded) {
        return;
      }
      copyTextToClipboard(decoded).then(function () {
        flashCopiedButton(btn, null, "Email address copied to clipboard: " + decoded);
      }).catch(function () {
        announce("Unable to copy email address automatically.");
      });
    });
  });

  // Generic text copy (e.g. WeChat ID)
  document.querySelectorAll("[data-copy-text]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy-text") || "";
      if (!text) {
        return;
      }
      copyTextToClipboard(text).then(function () {
        flashCopiedButton(btn, "Copied!", "Copied to clipboard.");
      }).catch(function () {
        announce("Unable to copy automatically.");
      });
    });
  });

  // BibTeX target copy
  document.querySelectorAll("[data-copy-target]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var targetId = btn.getAttribute("data-copy-target");
      var targetEl = targetId ? document.getElementById(targetId) : null;
      var text = targetEl ? targetEl.textContent.trim() : "";
      if (!text) {
        return;
      }
      copyTextToClipboard(text).then(function () {
        flashCopiedButton(btn, "Copied!", "BibTeX citation copied to clipboard.");
      }).catch(function () {
        announce("Unable to copy BibTeX automatically.");
      });
    });
  });

  /* ========================================================================
     2. Feature A — ScrollSpy TOC (Desktop + Mobile Sticky) & Back-to-Top
     ======================================================================== */

  var tocLinks = Array.prototype.slice.call(document.querySelectorAll("[data-toc-link]"));
  var mobileTocList = document.querySelector("[data-mobile-toc-list]");
  var desktopSidebarToc = document.querySelector(".sidebar-toc");
  var sectionIds = ["about-me", "moments", "openings", "publications", "projects", "experience"];
  var trackedSections = sectionIds
    .map(function (id) { return document.getElementById(id); })
    .filter(Boolean);

  function setActiveToc(activeId) {
    tocLinks.forEach(function (link) {
      var isMatch = link.getAttribute("data-toc-link") === activeId;
      link.classList.toggle("is-active", isMatch);
      if (isMatch) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (desktopSidebarToc) {
      var activeDesktopLink = desktopSidebarToc.querySelector('[data-toc-link="' + activeId + '"]');
      var sidebarEl = desktopSidebarToc.closest(".site-sidebar");
      if (
        activeDesktopLink &&
        sidebarEl &&
        activeDesktopLink.offsetParent !== null &&
        sidebarEl.scrollHeight > sidebarEl.clientHeight + 1 &&
        typeof activeDesktopLink.scrollIntoView === "function"
      ) {
        var linkRect = activeDesktopLink.getBoundingClientRect();
        var sbRect = sidebarEl.getBoundingClientRect();
        if (linkRect.top < sbRect.top || linkRect.bottom > sbRect.bottom) {
          activeDesktopLink.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      }
    }

    if (mobileTocList) {
      var activeMobileLink = mobileTocList.querySelector('[data-toc-link="' + activeId + '"]');
      if (activeMobileLink) {
        var leftEdge = activeMobileLink.offsetLeft;
        var rightEdge = leftEdge + activeMobileLink.offsetWidth;
        var viewLeft = mobileTocList.scrollLeft;
        var viewRight = viewLeft + mobileTocList.clientWidth;
        if (leftEdge < viewLeft + 12) {
          mobileTocList.scrollLeft = Math.max(0, leftEdge - 16);
        } else if (rightEdge > viewRight - 12) {
          mobileTocList.scrollLeft = rightEdge - mobileTocList.clientWidth + 16;
        }
      }
    }
  }

  if (trackedSections.length) {
    var activeSectionId = trackedSections[0].id;
    setActiveToc(activeSectionId);

    var tocScrollRaf = null;
    function syncActiveByScroll() {
      var docHeight = document.documentElement.scrollHeight;
      var winBottom = window.scrollY + window.innerHeight;
      var offsetThreshold = window.scrollY + 130;

      if (winBottom >= docHeight - 40) {
        activeSectionId = trackedSections[trackedSections.length - 1].id;
      } else {
        var currentId = trackedSections[0].id;
        for (var i = 0; i < trackedSections.length; i++) {
          var top = trackedSections[i].getBoundingClientRect().top + window.scrollY;
          if (top <= offsetThreshold) {
            currentId = trackedSections[i].id;
          }
        }
        activeSectionId = currentId;
      }
      setActiveToc(activeSectionId);
    }

    if ("IntersectionObserver" in window) {
      var tocObserver = new IntersectionObserver(function () {
        syncActiveByScroll();
      }, {
        rootMargin: "-15% 0px -65% 0px",
        threshold: [0, 0.1]
      });
      trackedSections.forEach(function (sec) {
        tocObserver.observe(sec);
      });
    }

    window.addEventListener("scroll", function () {
      if (tocScrollRaf !== null) {
        return;
      }
      tocScrollRaf = window.requestAnimationFrame(function () {
        tocScrollRaf = null;
        syncActiveByScroll();
      });
    }, { passive: true });
  }

  var backToTopBtn = document.querySelector("[data-back-to-top]");
  if (backToTopBtn) {
    var topBtnRaf = null;
    function updateBackToTop() {
      backToTopBtn.classList.toggle("is-visible", window.scrollY > 400);
    }

    window.addEventListener("scroll", function () {
      if (topBtnRaf !== null) {
        return;
      }
      topBtnRaf = window.requestAnimationFrame(function () {
        topBtnRaf = null;
        updateBackToTop();
      });
    }, { passive: true });

    backToTopBtn.addEventListener("click", function () {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion() ? "auto" : "smooth"
      });
    });

    updateBackToTop();
  }

  /* ========================================================================
     3. Feature B — Publications Multi-Facet Filter, URL Sync & BibTeX Toggles
     ======================================================================== */

  var videoMap = [];
  var lightboxVideoActive = false;

  var pubFilterRoot = document.querySelector("[data-pub-filters]");
  var pubItems = Array.prototype.slice.call(document.querySelectorAll("[data-pub-item]"));
  var pubCountEl = document.querySelector("[data-pub-count]");
  var pubEmptyEl = document.querySelector("[data-pub-empty]");
  var pubResetBtns = Array.prototype.slice.call(document.querySelectorAll("[data-pub-reset]"));

  var projFilterRoot = document.querySelector("[data-proj-filters]");
  var projItems = Array.prototype.slice.call(document.querySelectorAll("[data-proj-item]"));
  var projCountEl = document.querySelector("[data-proj-count]");
  var projEmptyEl = document.querySelector("[data-proj-empty]");
  var projResetBtns = Array.prototype.slice.call(document.querySelectorAll("[data-proj-reset]"));

  var pubState = { scope: "all", year: "all", topic: "all" };
  var projState = { scope: "all", category: "all" };
  var resetPubFiltersFn = null;
  var resetProjFiltersFn = null;

  function readUrlParam(key) {
    if (typeof window.URLSearchParams !== "function") {
      return null;
    }
    try {
      var params = new window.URLSearchParams(window.location.search);
      return params.get(key);
    } catch (err) {
      return null;
    }
  }

  function matchChipValue(buttons, attr, candidate) {
    if (!candidate) {
      return null;
    }
    var needle = String(candidate).trim().toLowerCase();
    for (var i = 0; i < buttons.length; i++) {
      var val = buttons[i].getAttribute(attr);
      if (val && val.trim().toLowerCase() === needle) {
        return val;
      }
    }
    return null;
  }

  function syncFilterUrlParams() {
    if (
      typeof window.URLSearchParams !== "function" ||
      !window.history ||
      typeof window.history.replaceState !== "function"
    ) {
      return;
    }
    try {
      var params = new window.URLSearchParams(window.location.search);
      var mappings = [
        ["pub_scope", pubState.scope],
        ["pub_year", pubState.year],
        ["pub_topic", pubState.topic],
        ["proj_scope", projState.scope],
        ["proj_cat", projState.category]
      ];
      mappings.forEach(function (pair) {
        if (pair[1] && pair[1] !== "all") {
          params.set(pair[0], pair[1]);
        } else {
          params.delete(pair[0]);
        }
      });
      var query = params.toString();
      var nextUrl = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
      var currentUrl = window.location.pathname + window.location.search + window.location.hash;
      if (nextUrl !== currentUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
    } catch (err) {
      // Ignore History API errors on restricted origins
    }
  }

  if (pubFilterRoot && pubItems.length) {
    var pubScopeBtns = Array.prototype.slice.call(pubFilterRoot.querySelectorAll("[data-pub-scope]"));
    var pubYearBtns = Array.prototype.slice.call(pubFilterRoot.querySelectorAll("[data-pub-year]"));
    var pubTopicBtns = Array.prototype.slice.call(pubFilterRoot.querySelectorAll("[data-pub-topic]"));

    function setChipGroup(buttons, attr, activeValue) {
      buttons.forEach(function (btn) {
        var active = btn.getAttribute(attr) === activeValue;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function applyPubFilters(skipUrlSync) {
      var visibleCount = 0;

      pubItems.forEach(function (item) {
        var isSelected = item.getAttribute("data-selected") === "true";
        var itemYear = item.getAttribute("data-year") || "";
        var rawTopics = item.getAttribute("data-topics") || "";
        var itemTopics = rawTopics ? rawTopics.split("||") : [];

        var matchScope = pubState.scope === "all" || isSelected;
        var matchYear = pubState.year === "all" || itemYear === pubState.year;
        var matchTopic = pubState.topic === "all" || itemTopics.indexOf(pubState.topic) !== -1;
        var visible = matchScope && matchYear && matchTopic;

        item.hidden = !visible;
        if (visible) {
          visibleCount += 1;
        }
      });

      var isFiltered = pubState.scope !== "all" || pubState.year !== "all" || pubState.topic !== "all";

      if (pubCountEl) {
        pubCountEl.textContent = "Showing " + visibleCount + " of " + pubItems.length + " publications";
      }
      if (pubEmptyEl) {
        pubEmptyEl.hidden = visibleCount > 0;
      }
      pubResetBtns.forEach(function (btn) {
        if (btn.closest("[data-pub-filters]")) {
          btn.hidden = !isFiltered;
        }
      });

      setChipGroup(pubScopeBtns, "data-pub-scope", pubState.scope);
      setChipGroup(pubYearBtns, "data-pub-year", pubState.year);
      setChipGroup(pubTopicBtns, "data-pub-topic", pubState.topic);
      if (!skipUrlSync) {
        syncFilterUrlParams();
      }
      resumeVisibleVideos();
    }

    resetPubFiltersFn = function (skipUrlSync) {
      pubState.scope = "all";
      pubState.year = "all";
      pubState.topic = "all";
      applyPubFilters(skipUrlSync);
    };

    var initPubScope = matchChipValue(pubScopeBtns, "data-pub-scope", readUrlParam("pub_scope"));
    var initPubYear = matchChipValue(pubYearBtns, "data-pub-year", readUrlParam("pub_year"));
    var initPubTopic = matchChipValue(pubTopicBtns, "data-pub-topic", readUrlParam("pub_topic"));
    if (initPubScope) { pubState.scope = initPubScope; }
    if (initPubYear) { pubState.year = initPubYear; }
    if (initPubTopic) { pubState.topic = initPubTopic; }
    if (pubState.scope !== "all" || pubState.year !== "all" || pubState.topic !== "all") {
      applyPubFilters(true);
    }

    pubScopeBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        pubState.scope = btn.getAttribute("data-pub-scope") || "all";
        applyPubFilters(false);
      });
    });

    pubYearBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        pubState.year = btn.getAttribute("data-pub-year") || "all";
        applyPubFilters(false);
      });
    });

    pubTopicBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        pubState.topic = btn.getAttribute("data-pub-topic") || "all";
        applyPubFilters(false);
      });
    });

    pubResetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        resetPubFiltersFn(false);
      });
    });
  }

  // BibTeX Collapsible Toggle
  document.querySelectorAll("[data-bibtex-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var panelId = btn.getAttribute("data-bibtex-toggle");
      var panel = panelId ? document.getElementById(panelId) : null;
      if (!panel) {
        return;
      }
      var willOpen = panel.hidden;
      panel.hidden = !willOpen;
      btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });
  });

  /* ========================================================================
     4. Projects Category / Selected Filter & Bi-directional Cross-Links
     ======================================================================== */

  if (projFilterRoot && projItems.length) {
    var projScopeBtns = Array.prototype.slice.call(projFilterRoot.querySelectorAll("[data-proj-scope]"));
    var projCatBtns = Array.prototype.slice.call(projFilterRoot.querySelectorAll("[data-proj-category]"));

    function setProjChips(buttons, attr, activeValue) {
      buttons.forEach(function (btn) {
        var active = btn.getAttribute(attr) === activeValue;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function applyProjFilters(skipUrlSync) {
      var visibleCount = 0;

      projItems.forEach(function (item) {
        var isSelected = item.getAttribute("data-selected") === "true";
        var itemCat = item.getAttribute("data-category") || "";
        var matchScope = projState.scope === "all" || isSelected;
        var matchCat = projState.category === "all" || itemCat === projState.category;
        var visible = matchScope && matchCat;

        item.hidden = !visible;
        if (visible) {
          visibleCount += 1;
        }
      });

      var isFiltered = projState.scope !== "all" || projState.category !== "all";

      if (projCountEl) {
        projCountEl.textContent = "Showing " + visibleCount + " of " + projItems.length + " projects";
      }
      if (projEmptyEl) {
        projEmptyEl.hidden = visibleCount > 0;
      }
      projResetBtns.forEach(function (btn) {
        if (btn.closest("[data-proj-filters]")) {
          btn.hidden = !isFiltered;
        }
      });

      setProjChips(projScopeBtns, "data-proj-scope", projState.scope);
      setProjChips(projCatBtns, "data-proj-category", projState.category);
      if (!skipUrlSync) {
        syncFilterUrlParams();
      }
      resumeVisibleVideos();
    }

    resetProjFiltersFn = function (skipUrlSync) {
      projState.scope = "all";
      projState.category = "all";
      applyProjFilters(skipUrlSync);
    };

    var initProjScope = matchChipValue(projScopeBtns, "data-proj-scope", readUrlParam("proj_scope"));
    var initProjCat = matchChipValue(projCatBtns, "data-proj-category", readUrlParam("proj_cat"));
    if (initProjScope) { projState.scope = initProjScope; }
    if (initProjCat) { projState.category = initProjCat; }
    if (projState.scope !== "all" || projState.category !== "all") {
      applyProjFilters(true);
    }

    projScopeBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        projState.scope = btn.getAttribute("data-proj-scope") || "all";
        applyProjFilters(false);
      });
    });

    projCatBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        projState.category = btn.getAttribute("data-proj-category") || "all";
        applyProjFilters(false);
      });
    });

    projResetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        resetProjFiltersFn(false);
      });
    });
  }

  // Bi-directional Publication <-> Hardware Project Jump Links
  function triggerJumpHighlight(targetEl) {
    if (!targetEl) {
      return;
    }
    if (targetEl._jumpHighlightTimer) {
      window.clearTimeout(targetEl._jumpHighlightTimer);
      targetEl._jumpHighlightTimer = null;
    }
    targetEl.classList.remove("is-jump-highlight");
    void targetEl.offsetWidth;
    targetEl.classList.add("is-jump-highlight");

    targetEl._jumpHighlightTimer = window.setTimeout(function () {
      targetEl.classList.remove("is-jump-highlight");
      targetEl._jumpHighlightTimer = null;
    }, 1850);
  }

  document.querySelectorAll("[data-jump-target]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      var targetId = link.getAttribute("data-jump-target") || "";
      var targetEl = targetId ? document.getElementById(targetId) : null;
      if (!targetEl) {
        return;
      }
      event.preventDefault();

      if (targetEl.hidden) {
        if (targetEl.hasAttribute("data-pub-item") && typeof resetPubFiltersFn === "function") {
          resetPubFiltersFn(false);
        } else if (targetEl.hasAttribute("data-proj-item") && typeof resetProjFiltersFn === "function") {
          resetProjFiltersFn(false);
        }
      }

      if (window.history && typeof window.history.replaceState === "function") {
        try {
          window.history.replaceState(
            null,
            "",
            window.location.pathname + window.location.search + "#" + targetId
          );
        } catch (err) {
          // Ignore History API errors on restricted origins
        }
      }

      targetEl.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "center"
      });

      triggerJumpHighlight(targetEl);

      var titleEl = targetEl.querySelector(".entry-card__title");
      if (titleEl && titleEl.textContent) {
        announce("Jumped to " + titleEl.textContent.trim());
      }

      if (!targetEl.hasAttribute("tabindex")) {
        targetEl.setAttribute("tabindex", "-1");
        targetEl.addEventListener("blur", function onTargetBlur() {
          targetEl.removeAttribute("tabindex");
          targetEl.removeEventListener("blur", onTargetBlur);
        });
      }
      try {
        targetEl.focus({ preventScroll: true });
      } catch (err) {
        // Ignore focus errors in older browsers
      }
    });
  });

  /* ========================================================================
     5. Auto-Play Demo Videos (Preload Observer + Viewport Playback + Toggle)
     ======================================================================== */

  var demoVideos = Array.prototype.slice.call(document.querySelectorAll("[data-autoplay-video]"));
  var pendingUnlockRetry = false;

  function isElementVisible(el) {
    if (!el || el.closest("[hidden]")) {
      return false;
    }
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isWithinMargin(el, marginPx) {
    if (!isElementVisible(el)) {
      return false;
    }
    var rect = el.getBoundingClientRect();
    var viewHeight = window.innerHeight || document.documentElement.clientHeight;
    var viewWidth = window.innerWidth || document.documentElement.clientWidth;
    return (
      rect.bottom >= -marginPx &&
      rect.top <= viewHeight + marginPx &&
      rect.right >= 0 &&
      rect.left <= viewWidth
    );
  }

  function syncVideoButton(item) {
    if (!item || !item.button) {
      return;
    }
    var showPaused = Boolean(item.userPaused || item.autoplayBlocked);
    item.button.classList.toggle("is-paused", showPaused);
    item.button.setAttribute("aria-pressed", showPaused ? "true" : "false");
    item.button.setAttribute("aria-label", showPaused ? item.playLabel : item.pauseLabel);
  }

  function hydrateVideoSources(video) {
    var changed = false;
    var dataPoster = video.getAttribute("data-poster");
    if (dataPoster && !video.getAttribute("poster")) {
      video.setAttribute("poster", dataPoster);
    }
    var sources = video.querySelectorAll("source[data-src]");
    for (var i = 0; i < sources.length; i++) {
      var srcEl = sources[i];
      var lazySrc = srcEl.getAttribute("data-src");
      if (lazySrc && !srcEl.getAttribute("src")) {
        srcEl.setAttribute("src", lazySrc);
        changed = true;
      }
    }
    return changed;
  }

  function ensurePreloaded(item) {
    if (!item) {
      return;
    }
    var video = item.video;
    var sourcesHydrated = hydrateVideoSources(video);
    if (video.preload !== "auto") {
      video.preload = "auto";
    }
    if (
      sourcesHydrated ||
      (video.readyState === 0 && video.networkState !== 2 && !item.loadRequested && !item.playPending)
    ) {
      item.loadRequested = true;
      try {
        video.load();
      } catch (err) {
        // Ignore load errors on detached media elements
      }
    }
  }

  function pauseProgrammatically(item) {
    if (!item) {
      return;
    }
    item.programmaticPause = true;
    if (!item.video.paused) {
      item.video.pause();
    }
    syncVideoButton(item);
  }

  function pauseAllCardVideos() {
    if (!videoMap || !videoMap.length) {
      return;
    }
    videoMap.forEach(function (item) {
      pauseProgrammatically(item);
    });
  }

  function bindUnlockRetry() {
    if (pendingUnlockRetry) {
      return;
    }
    pendingUnlockRetry = true;
    var unlockEvents = ["pointerdown", "touchstart", "keydown"];

    function onFirstInteraction(event) {
      pendingUnlockRetry = false;
      unlockEvents.forEach(function (evtName) {
        document.removeEventListener(evtName, onFirstInteraction, true);
      });
      if (lightboxVideoActive) {
        return;
      }
      var clickedToggle = event && event.target && event.target.closest
        ? event.target.closest("[data-video-toggle]")
        : null;
      var clickedVideoLightbox = event && event.target && event.target.closest
        ? event.target.closest("[data-video-lightbox-trigger]")
        : null;
      if (clickedVideoLightbox && !clickedToggle) {
        return;
      }
      videoMap.forEach(function (item) {
        if (clickedToggle && item.button === clickedToggle) {
          return;
        }
        if (item.inView && !item.userPaused && !document.hidden && !lightboxVideoActive && item.video.paused) {
          safePlay(item);
        }
      });
    }

    unlockEvents.forEach(function (evtName) {
      document.addEventListener(evtName, onFirstInteraction, true);
    });
  }

  function schedulePlayWhenReady(item) {
    if (!item || item.retryBound) {
      return;
    }
    item.retryBound = true;
    var video = item.video;

    function onMediaReady() {
      item.retryBound = false;
      video.removeEventListener("loadeddata", onMediaReady);
      video.removeEventListener("canplay", onMediaReady);
      if (item.inView && !item.userPaused && !document.hidden && !lightboxVideoActive && video.paused) {
        safePlay(item);
      }
    }

    video.addEventListener("loadeddata", onMediaReady);
    video.addEventListener("canplay", onMediaReady);
  }

  function safePlay(item) {
    if (!item || item.userPaused || document.hidden || lightboxVideoActive) {
      return;
    }
    var video = item.video;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    item.programmaticPause = false;

    ensurePreloaded(item);

    if (video.readyState < 2) {
      schedulePlayWhenReady(item);
    }

    if (!video.paused || item.playPending) {
      item.autoplayBlocked = false;
      syncVideoButton(item);
      return;
    }

    var playPromise;
    try {
      playPromise = video.play();
    } catch (err) {
      item.autoplayBlocked = true;
      syncVideoButton(item);
      bindUnlockRetry();
      return;
    }

    if (playPromise && typeof playPromise.then === "function") {
      item.playPending = true;
      playPromise.then(function () {
        item.playPending = false;
        item.abortRetried = false;
        item.autoplayBlocked = false;
        if (!item.inView || item.userPaused || document.hidden || lightboxVideoActive) {
          pauseProgrammatically(item);
          return;
        }
        syncVideoButton(item);
      }).catch(function (err) {
        item.playPending = false;
        if (err && err.name === "AbortError") {
          if (item.inView && !item.userPaused && !document.hidden && !lightboxVideoActive && video.paused && !item.abortRetried) {
            item.abortRetried = true;
            window.setTimeout(function () {
              item.abortRetried = false;
              if (item.inView && !item.userPaused && !document.hidden && !lightboxVideoActive && video.paused) {
                safePlay(item);
              }
            }, 60);
          }
          syncVideoButton(item);
          return;
        }
        if (item.inView && !item.userPaused && !document.hidden && !lightboxVideoActive) {
          if (video.readyState < 2) {
            schedulePlayWhenReady(item);
          }
          item.autoplayBlocked = true;
          syncVideoButton(item);
          bindUnlockRetry();
        } else {
          syncVideoButton(item);
        }
      });
    } else {
      item.autoplayBlocked = Boolean(video.paused);
      syncVideoButton(item);
    }
  }

  function resumeVisibleVideos() {
    if (!videoMap || !videoMap.length || document.hidden || lightboxVideoActive) {
      return;
    }
    videoMap.forEach(function (item) {
      var inPreloadZone = isWithinMargin(item.video, 650);
      var inPlayZone = isWithinMargin(item.video, 220);
      item.inView = inPlayZone;

      if (inPreloadZone) {
        ensurePreloaded(item);
      }

      if (inPlayZone && !item.userPaused) {
        safePlay(item);
      } else if (!inPlayZone) {
        pauseProgrammatically(item);
      } else {
        syncVideoButton(item);
      }
    });
  }

  if (demoVideos.length) {
    demoVideos.forEach(function (video) {
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.loop = true;
      video.setAttribute("muted", "");
      video.setAttribute("playsinline", "");
      video.setAttribute("webkit-playsinline", "true");

      var frame = video.closest(".media-frame");
      var toggleBtn = frame ? frame.querySelector("[data-video-toggle]") : null;
      var pauseLabel = toggleBtn
        ? (toggleBtn.getAttribute("aria-label") || "Pause demonstration video")
        : "Pause demonstration video";
      var playLabel = /^Pause\b/i.test(pauseLabel)
        ? pauseLabel.replace(/^Pause\b/i, "Play")
        : "Play demonstration video";

      var entry = {
        video: video,
        button: toggleBtn,
        pauseLabel: pauseLabel,
        playLabel: playLabel,
        userPaused: false,
        inView: isWithinMargin(video, 220),
        loadRequested: false,
        playPending: false,
        autoplayBlocked: false,
        programmaticPause: false,
        retryBound: false,
        abortRetried: false
      };
      videoMap.push(entry);

      syncVideoButton(entry);

      if (toggleBtn) {
        toggleBtn.addEventListener("click", function (event) {
          event.stopPropagation();
          var isCurrentlyPaused = entry.userPaused || entry.autoplayBlocked || video.paused;
          if (isCurrentlyPaused) {
            entry.userPaused = false;
            entry.autoplayBlocked = false;
            entry.inView = true;
            safePlay(entry);
          } else {
            entry.userPaused = true;
            entry.autoplayBlocked = false;
            entry.programmaticPause = false;
            video.pause();
            syncVideoButton(entry);
          }
        });
      }

      video.addEventListener("play", function () {
        if (entry.userPaused || lightboxVideoActive) {
          video.pause();
          syncVideoButton(entry);
          return;
        }
        if (!entry.inView && !isWithinMargin(video, 220)) {
          pauseProgrammatically(entry);
          return;
        }
        entry.autoplayBlocked = false;
        syncVideoButton(entry);
      });

      video.addEventListener("playing", function () {
        entry.autoplayBlocked = false;
        syncVideoButton(entry);
      });

      video.addEventListener("pause", function () {
        syncVideoButton(entry);
      });

      if (isWithinMargin(video, 650)) {
        ensurePreloaded(entry);
      }
      if (entry.inView) {
        safePlay(entry);
      } else {
        pauseProgrammatically(entry);
      }
    });

    if ("IntersectionObserver" in window) {
      var preloadObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (ioEntry) {
          if (!ioEntry.isIntersecting) {
            return;
          }
          for (var i = 0; i < videoMap.length; i++) {
            if (videoMap[i].video === ioEntry.target) {
              ensurePreloaded(videoMap[i]);
              break;
            }
          }
        });
      }, { rootMargin: "650px 0px", threshold: 0 });

      var videoObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (ioEntry) {
          for (var i = 0; i < videoMap.length; i++) {
            if (videoMap[i].video === ioEntry.target) {
              var item = videoMap[i];
              item.inView = ioEntry.isIntersecting;
              if (item.inView && !item.userPaused && !document.hidden && !lightboxVideoActive) {
                safePlay(item);
              } else {
                pauseProgrammatically(item);
              }
              break;
            }
          }
        });
      }, { rootMargin: "220px 0px", threshold: 0.01 });

      videoMap.forEach(function (item) {
        preloadObserver.observe(item.video);
        videoObserver.observe(item.video);
      });
    } else {
      window.addEventListener("scroll", resumeVisibleVideos, { passive: true });
      window.addEventListener("resize", resumeVisibleVideos, { passive: true });
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        videoMap.forEach(function (item) {
          pauseProgrammatically(item);
        });
      } else {
        resumeVisibleVideos();
      }
    });

    window.addEventListener("pageshow", function () {
      resumeVisibleVideos();
    });
  }

  /* ========================================================================
     6. Unified Native <dialog> Lightbox (Single Zoom + Gallery + Video Player)
     ======================================================================== */

  var lightboxDialog = document.querySelector("[data-lightbox]");

  if (lightboxDialog) {
    var lbImg = lightboxDialog.querySelector("[data-lightbox-img]");
    var lbVideo = lightboxDialog.querySelector("[data-lightbox-video]");
    var lbFooter = lightboxDialog.querySelector("[data-lightbox-footer]");
    var lbCaption = lightboxDialog.querySelector("[data-lightbox-caption]");
    var lbExt = lightboxDialog.querySelector("[data-lightbox-ext]");
    var lbMeta = lightboxDialog.querySelector("[data-lightbox-meta]");
    var lbCounter = lightboxDialog.querySelector("[data-lightbox-counter]");
    var lbPrev = lightboxDialog.querySelector("[data-lightbox-prev]");
    var lbNext = lightboxDialog.querySelector("[data-lightbox-next]");
    var lbClose = lightboxDialog.querySelector("[data-lightbox-close]");

    var lbMode = "image";
    var lbItems = [];
    var lbIndex = 0;
    var lbOnClose = null;
    var lbLastTrigger = null;
    var lbVideoErrorHandler = null;
    var lbVideoMetaHandler = null;

    function clearLightboxVideoListeners() {
      if (!lbVideo) {
        return;
      }
      if (lbVideoErrorHandler) {
        lbVideo.removeEventListener("error", lbVideoErrorHandler);
        lbVideoErrorHandler = null;
      }
      if (lbVideoMetaHandler) {
        lbVideo.removeEventListener("loadedmetadata", lbVideoMetaHandler);
        lbVideoMetaHandler = null;
      }
    }

    function stopLightboxVideo() {
      if (!lbVideo) {
        return;
      }
      clearLightboxVideoListeners();
      try {
        lbVideo.pause();
      } catch (err) {
        // Ignore pause errors
      }
      lbVideo.removeAttribute("src");
      lbVideo.removeAttribute("poster");
      while (lbVideo.firstChild) {
        lbVideo.removeChild(lbVideo.firstChild);
      }
      try {
        lbVideo.load();
      } catch (err) {
        // Ignore load errors
      }
      lbVideo.hidden = true;
    }

    function updateLightboxFooter(caption, externalUrl) {
      var hasCaption = Boolean(caption);
      var hasExt = Boolean(externalUrl && lbExt);
      if (lbCaption) {
        lbCaption.textContent = caption || "";
        lbCaption.hidden = !hasCaption;
      }
      if (lbExt) {
        if (hasExt) {
          lbExt.href = externalUrl;
          lbExt.hidden = false;
        } else {
          lbExt.href = "#";
          lbExt.hidden = true;
        }
      }
      if (lbFooter) {
        lbFooter.hidden = !hasCaption && !hasExt;
      }
    }

    function renderLightbox() {
      var current = lbItems[lbIndex];
      if (!current) {
        return;
      }

      stopLightboxVideo();
      if (lightboxVideoActive) {
        lightboxVideoActive = false;
        resumeVisibleVideos();
      }
      lbMode = "image";
      lightboxDialog.classList.remove("is-video-mode");

      if (lbImg) {
        lbImg.hidden = false;
        lbImg.src = current.src;
        lbImg.alt = current.caption || "Enlarged preview";
      }
      updateLightboxFooter(current.caption || "", "");
      if (lbMeta) {
        lbMeta.textContent = current.meta || "";
      }

      var isGallery = lbItems.length > 1;
      if (lbPrev) { lbPrev.hidden = !isGallery; }
      if (lbNext) { lbNext.hidden = !isGallery; }
      if (lbCounter) {
        lbCounter.hidden = !isGallery;
        if (isGallery) {
          lbCounter.textContent = (lbIndex + 1) + " / " + lbItems.length;
        }
      }
    }

    function openDialogSafe(dialogEl) {
      if (typeof dialogEl.showModal === "function") {
        if (!dialogEl.open) {
          dialogEl.showModal();
        }
      } else {
        dialogEl.setAttribute("open", "open");
      }
    }

    function closeLightbox() {
      if (typeof lightboxDialog.close === "function" && lightboxDialog.open) {
        lightboxDialog.close();
      } else {
        lightboxDialog.removeAttribute("open");
        handleLightboxClosed();
      }
    }

    function handleLightboxClosed() {
      var wasVideo = lbMode === "video" || lightboxVideoActive;
      stopLightboxVideo();
      lbMode = "image";
      lightboxDialog.classList.remove("is-video-mode");
      if (lbExt) {
        lbExt.href = "#";
        lbExt.hidden = true;
      }
      if (wasVideo) {
        lightboxVideoActive = false;
        resumeVisibleVideos();
      }
      if (typeof lbOnClose === "function") {
        var cb = lbOnClose;
        lbOnClose = null;
        cb();
      }
      if (lbLastTrigger && typeof lbLastTrigger.focus === "function") {
        lbLastTrigger.focus();
        lbLastTrigger = null;
      }
    }

    function stepLightbox(delta) {
      if (lbMode !== "image" || lbItems.length <= 1) {
        return;
      }
      lbIndex = (lbIndex + delta + lbItems.length) % lbItems.length;
      renderLightbox();
    }

    function openVideoLightbox(item) {
      if (!lbVideo || !item) {
        return;
      }
      var mp4 = item.mp4 || "";
      var webm = item.webm || "";
      if (!mp4 && !webm) {
        return;
      }

      lbLastTrigger = item.triggerEl || document.activeElement;
      lbOnClose = item.onClose || null;
      lbItems = [];
      lbIndex = 0;

      stopLightboxVideo();
      lbMode = "video";
      lightboxVideoActive = true;
      pauseAllCardVideos();

      lightboxDialog.classList.add("is-video-mode");
      if (lbImg) {
        lbImg.hidden = true;
      }
      if (lbPrev) { lbPrev.hidden = true; }
      if (lbNext) { lbNext.hidden = true; }
      if (lbCounter) { lbCounter.hidden = true; }

      if (lbMeta) {
        lbMeta.textContent = item.meta || "";
      }
      updateLightboxFooter(item.caption || "", item.externalUrl || "");

      lbVideo.hidden = false;
      lbVideo.controls = true;
      lbVideo.playsInline = true;
      lbVideo.loop = true;
      lbVideo.muted = false;

      if (item.poster) {
        lbVideo.setAttribute("poster", item.poster);
      } else {
        lbVideo.removeAttribute("poster");
      }

      var startTime = 0;
      if (
        item.sourceVideo &&
        isFinite(item.sourceVideo.currentTime) &&
        item.sourceVideo.currentTime > 0.2
      ) {
        startTime = item.sourceVideo.currentTime;
      }

      var canPlayMp4 = Boolean(
        mp4 &&
        typeof lbVideo.canPlayType === "function" &&
        lbVideo.canPlayType("video/mp4") !== ""
      );
      var initialSrc = canPlayMp4 ? (mp4 || webm) : (webm || mp4);
      var fallbackSrc = initialSrc === mp4 ? webm : (initialSrc === webm ? mp4 : "");
      var usedFallback = false;

      function attemptPlay() {
        var playPromise;
        try {
          playPromise = lbVideo.play();
        } catch (err) {
          return;
        }
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(function (err) {
            if (err && err.name === "NotAllowedError" && !lbVideo.muted) {
              lbVideo.muted = true;
              try {
                var retry = lbVideo.play();
                if (retry && typeof retry.catch === "function") {
                  retry.catch(function () {});
                }
              } catch (e) {
                // Ignore retry errors
              }
            }
          });
        }
      }

      lbVideoMetaHandler = function () {
        if (startTime > 0 && isFinite(lbVideo.duration) && startTime < lbVideo.duration - 0.3) {
          try {
            lbVideo.currentTime = startTime;
          } catch (err) {
            // Ignore seek errors on unbuffered streams
          }
        }
      };
      lbVideo.addEventListener("loadedmetadata", lbVideoMetaHandler, { once: true });

      if (fallbackSrc) {
        lbVideoErrorHandler = function () {
          if (usedFallback) {
            return;
          }
          usedFallback = true;
          lbVideo.src = fallbackSrc;
          lbVideo.load();
          attemptPlay();
        };
        lbVideo.addEventListener("error", lbVideoErrorHandler);
      }

      lbVideo.src = initialSrc;
      lbVideo.load();

      openDialogSafe(lightboxDialog);
      attemptPlay();
    }

    lightboxDialog.addEventListener("close", handleLightboxClosed);

    // Click backdrop to close
    lightboxDialog.addEventListener("click", function (event) {
      if (event.target === lightboxDialog) {
        closeLightbox();
      }
    });

    if (lbClose) {
      lbClose.addEventListener("click", closeLightbox);
    }
    if (lbPrev) {
      lbPrev.addEventListener("click", function () { stepLightbox(-1); });
    }
    if (lbNext) {
      lbNext.addEventListener("click", function () { stepLightbox(1); });
    }

    lightboxDialog.addEventListener("keydown", function (event) {
      if (lbMode !== "image" || lbItems.length <= 1) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepLightbox(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepLightbox(1);
      }
    });

    window.SiteLightbox = {
      openSingle: function (item) {
        lbLastTrigger = document.activeElement;
        lbItems = [item];
        lbIndex = 0;
        lbOnClose = null;
        renderLightbox();
        openDialogSafe(lightboxDialog);
      },
      openGallery: function (items, startIndex, onClose) {
        lbLastTrigger = document.activeElement;
        lbItems = items;
        lbIndex = Math.max(0, Math.min(startIndex || 0, items.length - 1));
        lbOnClose = onClose || null;
        renderLightbox();
        openDialogSafe(lightboxDialog);
      },
      openVideo: function (item) {
        openVideoLightbox(item);
      }
    };

    // Bind publication & project figure zoom buttons
    document.querySelectorAll("[data-lightbox-src]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        window.SiteLightbox.openSingle({
          src: btn.getAttribute("data-lightbox-src") || "",
          caption: btn.getAttribute("data-lightbox-caption") || "",
          meta: btn.getAttribute("data-lightbox-meta") || ""
        });
      });
    });

    // Bind publication & project demo video frames + expand buttons
    document.querySelectorAll("[data-video-lightbox-trigger]").forEach(function (frame) {
      var expandBtn = frame.querySelector("[data-video-expand]");
      var sourceVideo = frame.querySelector("[data-autoplay-video]");

      function openFrameVideo(triggerEl) {
        window.SiteLightbox.openVideo({
          mp4: frame.getAttribute("data-lightbox-video-mp4") || "",
          webm: frame.getAttribute("data-lightbox-video-webm") || "",
          poster: frame.getAttribute("data-lightbox-poster") || "",
          caption: frame.getAttribute("data-lightbox-caption") || "",
          meta: frame.getAttribute("data-lightbox-meta") || "",
          externalUrl: frame.getAttribute("data-lightbox-external-url") || "",
          sourceVideo: sourceVideo,
          triggerEl: triggerEl || expandBtn || document.activeElement
        });
      }

      frame.addEventListener("click", function (event) {
        if (event.target && event.target.closest && event.target.closest("[data-video-toggle]")) {
          return;
        }
        openFrameVideo(expandBtn || document.activeElement);
      });

      if (expandBtn) {
        expandBtn.addEventListener("click", function (event) {
          event.stopPropagation();
          openFrameVideo(expandBtn);
        });
      }
    });
  }

  /* ========================================================================
     7. Feature D — WeChat QR Centered <dialog> Modal
     ======================================================================== */

  var wechatModal = document.querySelector("[data-wechat-modal]");
  var wechatOpenBtns = Array.prototype.slice.call(document.querySelectorAll("[data-wechat-open]"));

  if (wechatModal && wechatOpenBtns.length) {
    var wechatCloseBtn = wechatModal.querySelector("[data-wechat-close]");
    var wechatLastTrigger = null;

    function closeWechatModal() {
      if (typeof wechatModal.close === "function" && wechatModal.open) {
        wechatModal.close();
      } else {
        wechatModal.removeAttribute("open");
      }
    }

    wechatOpenBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        wechatLastTrigger = btn;
        if (typeof wechatModal.showModal === "function") {
          if (!wechatModal.open) {
            wechatModal.showModal();
          }
        } else {
          wechatModal.setAttribute("open", "open");
        }
      });
    });

    if (wechatCloseBtn) {
      wechatCloseBtn.addEventListener("click", closeWechatModal);
    }

    wechatModal.addEventListener("click", function (event) {
      if (event.target === wechatModal) {
        closeWechatModal();
      }
    });

    wechatModal.addEventListener("close", function () {
      if (wechatLastTrigger && typeof wechatLastTrigger.focus === "function") {
        wechatLastTrigger.focus();
        wechatLastTrigger = null;
      }
    });
  }

  /* ========================================================================
     8. Live GitHub Stars Badge Fallback (Compact Broken-Star Placeholder)
     ======================================================================== */

  var starsImages = document.querySelectorAll("[data-stars-img]");

  if (starsImages.length) {
    function showStarsFallback(img) {
      if (!img) {
        return;
      }
      var badge = img.closest("[data-stars-badge]");
      if (!badge || badge.getAttribute("data-stars-fallback-applied") === "true") {
        return;
      }
      badge.setAttribute("data-stars-fallback-applied", "true");
      badge.classList.add("is-fallback");
      badge.setAttribute("title", "GitHub stars badge failed to load — click to open repo");
      img.hidden = true;

      var fallback = document.createElement("span");
      fallback.className = "github-stars-fallback";
      fallback.setAttribute("aria-hidden", "true");
      fallback.innerHTML =
        '<svg viewBox="0 0 20 16" width="16" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
        '<path d="M10 2.2l1.85 3.75 4.14.6-3 2.92.71 4.12L10 11.65 6.3 13.59l.71-4.12-3-2.92 4.14-.6L10 2.2z" opacity="0.55"></path>' +
        '<line x1="3.5" y1="13.5" x2="16.5" y2="2.5"></line>' +
        "</svg>";
      badge.appendChild(fallback);
    }

    function restoreStarsImage(img) {
      if (!img || img.naturalWidth <= 0) {
        return;
      }
      var badge = img.closest("[data-stars-badge]");
      if (!badge || badge.getAttribute("data-stars-fallback-applied") !== "true") {
        return;
      }
      badge.removeAttribute("data-stars-fallback-applied");
      badge.classList.remove("is-fallback");
      badge.removeAttribute("title");
      img.hidden = false;
      var existing = badge.querySelector(".github-stars-fallback");
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }
    }

    starsImages.forEach(function (img) {
      img.addEventListener("error", function () {
        showStarsFallback(img);
      });
      img.addEventListener("load", function () {
        restoreStarsImage(img);
      });
      if (img.complete && img.naturalWidth === 0) {
        showStarsFallback(img);
      }
    });
  }

  /* ========================================================================
     9. Lazy-Loaded Visitor Map (IntersectionObserver + Offline Fallback Card)
     ======================================================================== */

  var mapContainer = document.querySelector("[data-visitor-map]");

  if (mapContainer) {
    var mapLoaded = false;
    var mapFallbackShown = false;
    var mapTimeoutId = null;
    var mapMutationObserver = null;

    function hasRenderedMapContent() {
      var nodes = mapContainer.querySelectorAll("iframe, canvas, img, svg");
      for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        if (node.closest && (node.closest(".visitor-map__fallback") || node.closest("noscript"))) {
          continue;
        }
        if (node.tagName.toLowerCase() === "img") {
          if (node.complete && node.naturalWidth > 0) {
            return true;
          }
          continue;
        }
        var rect = node.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          return true;
        }
      }
      return false;
    }

    function removeMapPlaceholder() {
      var placeholder = mapContainer.querySelector(".visitor-map__placeholder");
      if (placeholder && placeholder.parentNode) {
        placeholder.parentNode.removeChild(placeholder);
      }
    }

    function cleanupMapWatchers() {
      if (mapTimeoutId !== null) {
        window.clearTimeout(mapTimeoutId);
        mapTimeoutId = null;
      }
      if (mapMutationObserver) {
        mapMutationObserver.disconnect();
        mapMutationObserver = null;
      }
    }

    function checkMapReady() {
      if (mapFallbackShown) {
        return true;
      }
      if (hasRenderedMapContent()) {
        cleanupMapWatchers();
        removeMapPlaceholder();
        return true;
      }
      return false;
    }

    function showVisitorMapFallback() {
      if (mapFallbackShown || checkMapReady()) {
        return;
      }
      mapFallbackShown = true;
      cleanupMapWatchers();
      removeMapPlaceholder();

      var fallbackUrl = mapContainer.getAttribute("data-map-fallback-url") || "https://mapmyvisitors.com/web/1c8ke";
      var card = document.createElement("div");
      card.className = "visitor-map__fallback";
      card.setAttribute("role", "status");
      card.innerHTML =
        '<svg class="visitor-map__fallback-icon" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
        '<circle cx="12" cy="12" r="9"></circle>' +
        '<path d="M3.6 9h16.8"></path>' +
        '<path d="M3.6 15h16.8"></path>' +
        '<path d="M12 3a14 14 0 0 0 0 18"></path>' +
        '<path d="M12 3a14 14 0 0 1 0 18"></path>' +
        '<line x1="3" y1="21" x2="21" y2="3" stroke-width="2"></line>' +
        "</svg>" +
        '<p class="visitor-map__fallback-text">Visitor map failed to load (blocked or network unavailable)</p>';

      if (fallbackUrl) {
        var link = document.createElement("a");
        link.className = "visitor-map__fallback-link";
        link.href = fallbackUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "View on MapMyVisitors";
        card.appendChild(link);
      }

      mapContainer.appendChild(card);
    }

    function injectVisitorMap() {
      if (mapLoaded) {
        return;
      }
      mapLoaded = true;

      var src = mapContainer.getAttribute("data-map-src");
      if (!src) {
        showVisitorMapFallback();
        return;
      }

      var placeholder = mapContainer.querySelector(".visitor-map__placeholder");
      if (placeholder) {
        placeholder.textContent = "Loading visitor map…";
      }

      if ("MutationObserver" in window) {
        mapMutationObserver = new MutationObserver(function () {
          checkMapReady();
        });
        mapMutationObserver.observe(mapContainer, { childList: true, subtree: true });
      }

      mapContainer.addEventListener("load", function () {
        checkMapReady();
      }, true);

      mapTimeoutId = window.setTimeout(function () {
        if (!checkMapReady()) {
          showVisitorMapFallback();
        }
      }, 6000);

      var script = document.createElement("script");
      script.type = "text/javascript";
      script.id = "mapmyvisitors";
      script.async = true;
      script.src = src;

      script.onload = function () {
        window.setTimeout(function () {
          checkMapReady();
        }, 300);
      };

      script.onerror = function () {
        showVisitorMapFallback();
      };

      mapContainer.appendChild(script);
    }

    if ("IntersectionObserver" in window) {
      var mapObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            mapObserver.disconnect();
            injectVisitorMap();
          }
        });
      }, { rootMargin: "320px 0px" });

      mapObserver.observe(mapContainer);
    } else {
      window.addEventListener("load", injectVisitorMap);
    }
  }
}());
