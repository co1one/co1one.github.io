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
    var originalText = labelEl ? (labelEl.getAttribute("data-orig-text") || labelEl.textContent) : "";

    if (labelEl && !labelEl.getAttribute("data-orig-text")) {
      labelEl.setAttribute("data-orig-text", originalText);
    }

    button.classList.add("is-copied");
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
     3. Feature B — Publications Multi-Facet Filter & BibTeX Toggles
     ======================================================================== */

  var pubFilterRoot = document.querySelector("[data-pub-filters]");
  var pubItems = Array.prototype.slice.call(document.querySelectorAll("[data-pub-item]"));
  var pubCountEl = document.querySelector("[data-pub-count]");
  var pubEmptyEl = document.querySelector("[data-pub-empty]");
  var pubResetBtns = Array.prototype.slice.call(document.querySelectorAll("[data-pub-reset]"));

  if (pubFilterRoot && pubItems.length) {
    var pubState = { scope: "all", year: "all", topic: "all" };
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

    function applyPubFilters() {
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
    }

    pubScopeBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        pubState.scope = btn.getAttribute("data-pub-scope") || "all";
        applyPubFilters();
      });
    });

    pubYearBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        pubState.year = btn.getAttribute("data-pub-year") || "all";
        applyPubFilters();
      });
    });

    pubTopicBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        pubState.topic = btn.getAttribute("data-pub-topic") || "all";
        applyPubFilters();
      });
    });

    pubResetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        pubState.scope = "all";
        pubState.year = "all";
        pubState.topic = "all";
        applyPubFilters();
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
     4. Projects Category / Selected Filter
     ======================================================================== */

  var projFilterRoot = document.querySelector("[data-proj-filters]");
  var projItems = Array.prototype.slice.call(document.querySelectorAll("[data-proj-item]"));
  var projCountEl = document.querySelector("[data-proj-count]");
  var projEmptyEl = document.querySelector("[data-proj-empty]");
  var projResetBtns = Array.prototype.slice.call(document.querySelectorAll("[data-proj-reset]"));

  if (projFilterRoot && projItems.length) {
    var projState = { scope: "all", category: "all" };
    var projScopeBtns = Array.prototype.slice.call(projFilterRoot.querySelectorAll("[data-proj-scope]"));
    var projCatBtns = Array.prototype.slice.call(projFilterRoot.querySelectorAll("[data-proj-category]"));

    function setProjChips(buttons, attr, activeValue) {
      buttons.forEach(function (btn) {
        var active = btn.getAttribute(attr) === activeValue;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function applyProjFilters() {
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
    }

    projScopeBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        projState.scope = btn.getAttribute("data-proj-scope") || "all";
        applyProjFilters();
      });
    });

    projCatBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        projState.category = btn.getAttribute("data-proj-category") || "all";
        applyProjFilters();
      });
    });

    projResetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        projState.scope = "all";
        projState.category = "all";
        applyProjFilters();
      });
    });
  }

  /* ========================================================================
     5. Auto-Play Demo Videos (Viewport Intersection + Reduced Motion + Toggle)
     ======================================================================== */

  var demoVideos = Array.prototype.slice.call(document.querySelectorAll("[data-autoplay-video]"));

  function syncVideoButton(video, button) {
    if (!button) {
      return;
    }
    var paused = video.paused;
    button.classList.toggle("is-paused", paused);
    button.setAttribute("aria-pressed", paused ? "true" : "false");
    button.setAttribute("aria-label", paused ? "Play demonstration video" : "Pause demonstration video");
  }

  function safePlay(video, button) {
    var playPromise = video.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise.then(function () {
        syncVideoButton(video, button);
      }).catch(function () {
        syncVideoButton(video, button);
      });
    } else {
      syncVideoButton(video, button);
    }
  }

  if (demoVideos.length) {
    var videoMap = [];

    demoVideos.forEach(function (video) {
      var frame = video.closest(".media-frame");
      var toggleBtn = frame ? frame.querySelector("[data-video-toggle]") : null;
      var entry = {
        video: video,
        button: toggleBtn,
        userPaused: prefersReducedMotion(),
        inView: false
      };
      videoMap.push(entry);

      if (entry.userPaused) {
        video.pause();
      }
      syncVideoButton(video, toggleBtn);

      if (toggleBtn) {
        toggleBtn.addEventListener("click", function () {
          if (video.paused) {
            entry.userPaused = false;
            safePlay(video, toggleBtn);
          } else {
            entry.userPaused = true;
            video.pause();
            syncVideoButton(video, toggleBtn);
          }
        });
      }

      video.addEventListener("play", function () { syncVideoButton(video, toggleBtn); });
      video.addEventListener("pause", function () { syncVideoButton(video, toggleBtn); });
    });

    if ("IntersectionObserver" in window) {
      var videoObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (ioEntry) {
          for (var i = 0; i < videoMap.length; i++) {
            if (videoMap[i].video === ioEntry.target) {
              var item = videoMap[i];
              item.inView = ioEntry.isIntersecting;
              if (item.inView && !item.userPaused && !prefersReducedMotion()) {
                safePlay(item.video, item.button);
              } else {
                item.video.pause();
                syncVideoButton(item.video, item.button);
              }
              break;
            }
          }
        });
      }, { rootMargin: "120px 0px", threshold: 0.1 });

      videoMap.forEach(function (item) {
        videoObserver.observe(item.video);
      });
    }
  }

  /* ========================================================================
     6. Unified Native <dialog> Lightbox (Single Zoom + Gallery Slideshow)
     ======================================================================== */

  var lightboxDialog = document.querySelector("[data-lightbox]");

  if (lightboxDialog) {
    var lbImg = lightboxDialog.querySelector("[data-lightbox-img]");
    var lbCaption = lightboxDialog.querySelector("[data-lightbox-caption]");
    var lbMeta = lightboxDialog.querySelector("[data-lightbox-meta]");
    var lbCounter = lightboxDialog.querySelector("[data-lightbox-counter]");
    var lbPrev = lightboxDialog.querySelector("[data-lightbox-prev]");
    var lbNext = lightboxDialog.querySelector("[data-lightbox-next]");
    var lbClose = lightboxDialog.querySelector("[data-lightbox-close]");

    var lbItems = [];
    var lbIndex = 0;
    var lbOnClose = null;
    var lbLastTrigger = null;

    function renderLightbox() {
      var current = lbItems[lbIndex];
      if (!current) {
        return;
      }

      lbImg.src = current.src;
      lbImg.alt = current.caption || "Enlarged preview";
      lbCaption.textContent = current.caption || "";
      lbCaption.hidden = !current.caption;
      lbMeta.textContent = current.meta || "";

      var isGallery = lbItems.length > 1;
      lbPrev.hidden = !isGallery;
      lbNext.hidden = !isGallery;
      lbCounter.hidden = !isGallery;
      if (isGallery) {
        lbCounter.textContent = (lbIndex + 1) + " / " + lbItems.length;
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
      if (lbItems.length <= 1) {
        return;
      }
      lbIndex = (lbIndex + delta + lbItems.length) % lbItems.length;
      renderLightbox();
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
     8. Lazy-Loaded Visitor Map (IntersectionObserver, eliminates sync block)
     ======================================================================== */

  var mapContainer = document.querySelector("[data-visitor-map]");

  if (mapContainer) {
    var mapLoaded = false;

    function injectVisitorMap() {
      if (mapLoaded) {
        return;
      }
      mapLoaded = true;

      var src = mapContainer.getAttribute("data-map-src");
      var fallbackImg = mapContainer.getAttribute("data-map-fallback-img");
      var fallbackUrl = mapContainer.getAttribute("data-map-fallback-url");
      var placeholder = mapContainer.querySelector(".visitor-map__placeholder");

      if (!src) {
        return;
      }

      var script = document.createElement("script");
      script.type = "text/javascript";
      script.id = "mapmyvisitors";
      script.async = true;
      script.src = src;

      script.onload = function () {
        if (placeholder && placeholder.parentNode) {
          placeholder.parentNode.removeChild(placeholder);
        }
      };

      script.onerror = function () {
        if (placeholder && placeholder.parentNode) {
          placeholder.parentNode.removeChild(placeholder);
        }
        if (fallbackImg && fallbackUrl) {
          var link = document.createElement("a");
          link.href = fallbackUrl;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          var img = document.createElement("img");
          img.src = fallbackImg;
          img.alt = "Visitor location map";
          img.width = 300;
          img.height = 150;
          img.loading = "lazy";
          link.appendChild(img);
          mapContainer.appendChild(link);
        }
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
