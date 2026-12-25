(function () {
  "use strict";

  var carousels = document.querySelectorAll("[data-life-carousel]");
  var AUTO_SCROLL_INTERVAL = 5000;

  if (!carousels.length) {
    return;
  }

  carousels.forEach(function (carousel, instanceIndex) {
    var viewport = carousel.querySelector("[data-life-carousel-viewport]");
    var track = carousel.querySelector("[data-life-carousel-track]");
    var prevButton = carousel.querySelector("[data-life-carousel-prev]");
    var nextButton = carousel.querySelector("[data-life-carousel-next]");
    var toggleButton = carousel.querySelector("[data-life-carousel-toggle]");
    var scrollbar = carousel.querySelector("[data-life-carousel-scrollbar]");
    var rangeLabel = carousel.querySelector("[data-life-carousel-range-label]");
    var positionLabel = carousel.querySelector("[data-life-carousel-position]");
    var liveRegion = carousel.querySelector("[data-life-carousel-live]");
    var items = track ? Array.prototype.slice.call(track.querySelectorAll("[data-life-carousel-item]")) : [];
    var images = track ? Array.prototype.slice.call(track.querySelectorAll(".life-carousel__image")) : [];
    var triggers = track ? Array.prototype.slice.call(track.querySelectorAll("[data-gallery-item]")) : [];

    if (!viewport || !track || !items.length) {
      return;
    }

    // Bind unique range label <-> input id per carousel instance (supports multi-instance)
    if (scrollbar && rangeLabel) {
      var rangeId = "life-carousel-range-" + instanceIndex;
      scrollbar.id = rangeId;
      rangeLabel.setAttribute("for", rangeId);
    }

    var motionQuery = typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false };

    var autoScrollTimer = null;
    var pointerReleaseTimer = null;
    var scrollRaf = null;
    var resizeRaf = null;
    var isHovered = false;
    var isFocused = false;
    var isPointerDown = false;
    var isScrubbing = false;
    var isLightboxOpen = false;
    var userPaused = Boolean(motionQuery.matches);

    function prefersReducedMotion() {
      return Boolean(motionQuery.matches);
    }

    function getMaxScroll() {
      return Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    }

    function getActiveIndex() {
      var maximum = getMaxScroll();
      var current = viewport.scrollLeft;

      if (maximum <= 1) {
        return 0;
      }

      if (current >= maximum - 2) {
        return items.length - 1;
      }

      var closestIndex = 0;
      var smallestDelta = Infinity;

      for (var i = 0; i < items.length; i++) {
        var delta = Math.abs(items[i].offsetLeft - current);
        if (delta < smallestDelta) {
          smallestDelta = delta;
          closestIndex = i;
        }
      }

      return closestIndex;
    }

    function syncToggleUi() {
      if (!toggleButton) {
        return;
      }
      var effectivelyPaused = userPaused || prefersReducedMotion();
      toggleButton.setAttribute("aria-pressed", effectivelyPaused ? "true" : "false");
      toggleButton.setAttribute(
        "aria-label",
        effectivelyPaused ? "Resume automatic slideshow" : "Pause automatic slideshow"
      );
      toggleButton.title = effectivelyPaused ? "Resume slideshow" : "Pause slideshow";
    }

    function updateCounterOnly() {
      var activeIndex = getActiveIndex();
      var displayIndex = activeIndex + 1;

      if (positionLabel) {
        positionLabel.textContent = displayIndex + " / " + items.length;
      }

      if (scrollbar) {
        scrollbar.setAttribute("aria-valuetext", "Photo " + displayIndex + " of " + items.length);
      }
    }

    function updateProgress() {
      var maximum = getMaxScroll();
      var progress = maximum > 0 ? Math.min(1, Math.max(0, viewport.scrollLeft / maximum)) : 0;

      if (scrollbar && !isScrubbing) {
        scrollbar.value = String(Math.round(progress * 1000));
      }

      updateCounterOnly();
    }

    function announceCurrent(index) {
      if (!liveRegion) {
        return;
      }
      var item = items[index];
      var timeEl = item ? item.querySelector("time") : null;
      var descEl = item ? item.querySelector("figcaption p") : null;
      var text = "Photo " + (index + 1) + " of " + items.length;
      if (timeEl && timeEl.textContent) {
        text += ", " + timeEl.textContent.trim();
      }
      if (descEl && descEl.textContent) {
        text += ": " + descEl.textContent.trim();
      }
      liveRegion.textContent = text;
    }

    function scrollToPosition(position) {
      viewport.scrollTo({
        left: position,
        behavior: prefersReducedMotion() ? "auto" : "smooth"
      });
    }

    // Index-based stepping works reliably across mixed portrait & widescreen photos
    function move(direction, shouldAnnounce) {
      var maximum = getMaxScroll();
      var current = viewport.scrollLeft;
      var targetIndex = 0;
      var targetLeft = 0;

      if (maximum <= 1) {
        return;
      }

      if (direction > 0) {
        if (current >= maximum - 2) {
          targetIndex = 0;
          targetLeft = 0;
        } else {
          targetIndex = items.length - 1;
          for (var i = 0; i < items.length; i++) {
            if (items[i].offsetLeft > current + 4) {
              targetIndex = i;
              break;
            }
          }
          targetLeft = Math.min(items[targetIndex].offsetLeft, maximum);
        }
      } else {
        if (current <= 2) {
          targetIndex = items.length - 1;
          targetLeft = maximum;
        } else {
          targetIndex = 0;
          for (var j = items.length - 1; j >= 0; j--) {
            if (items[j].offsetLeft < current - 4) {
              targetIndex = j;
              break;
            }
          }
          targetLeft = Math.max(0, items[targetIndex].offsetLeft);
        }
      }

      scrollToPosition(targetLeft);
      if (shouldAnnounce) {
        announceCurrent(targetIndex);
      }
    }

    function stopAutoScroll() {
      if (autoScrollTimer !== null) {
        window.clearInterval(autoScrollTimer);
        autoScrollTimer = null;
      }
    }

    function canAutoScroll() {
      return !userPaused &&
        !prefersReducedMotion() &&
        !isHovered &&
        !isFocused &&
        !isPointerDown &&
        !isScrubbing &&
        !isLightboxOpen &&
        !document.hidden &&
        getMaxScroll() > 1;
    }

    function updateAutoScroll() {
      stopAutoScroll();
      syncToggleUi();

      if (canAutoScroll()) {
        autoScrollTimer = window.setInterval(function () {
          if (canAutoScroll()) {
            move(1, false);
          } else {
            stopAutoScroll();
          }
        }, AUTO_SCROLL_INTERVAL);
      }
    }

    if (prevButton) {
      prevButton.addEventListener("click", function () {
        move(-1, true);
        updateAutoScroll();
      });
    }

    if (nextButton) {
      nextButton.addEventListener("click", function () {
        move(1, true);
        updateAutoScroll();
      });
    }

    if (toggleButton) {
      toggleButton.addEventListener("click", function () {
        userPaused = !userPaused;
        updateAutoScroll();
        if (liveRegion) {
          liveRegion.textContent = userPaused ? "Slideshow paused" : "Slideshow resumed";
        }
      });
    }

    // Smooth, jitter-free range scrubbing
    if (scrollbar) {
      function startScrub() {
        isScrubbing = true;
        viewport.classList.add("is-scrubbing");
        updateAutoScroll();
      }

      function endScrub() {
        if (!isScrubbing) {
          return;
        }
        isScrubbing = false;
        viewport.classList.remove("is-scrubbing");
        updateProgress();
        updateAutoScroll();
      }

      scrollbar.addEventListener("pointerdown", startScrub);
      scrollbar.addEventListener("touchstart", startScrub, { passive: true });
      scrollbar.addEventListener("input", function () {
        var maximum = getMaxScroll();
        var percentage = Number(scrollbar.value) / 1000;
        if (!isScrubbing) {
          viewport.classList.add("is-scrubbing");
        }
        viewport.scrollLeft = maximum * percentage;
        updateCounterOnly();
      });
      scrollbar.addEventListener("change", endScrub);
      scrollbar.addEventListener("pointerup", endScrub);
      scrollbar.addEventListener("pointercancel", endScrub);
      scrollbar.addEventListener("blur", endScrub);
    }

    // Keyboard navigation: ArrowLeft, ArrowRight, Home, End
    viewport.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        move(-1, true);
        updateAutoScroll();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        move(1, true);
        updateAutoScroll();
      } else if (event.key === "Home") {
        event.preventDefault();
        scrollToPosition(0);
        announceCurrent(0);
        updateAutoScroll();
      } else if (event.key === "End") {
        event.preventDefault();
        scrollToPosition(getMaxScroll());
        announceCurrent(items.length - 1);
        updateAutoScroll();
      }
    });

    // Hover & focus pause (ignore synthetic hover from coarse touch pointers)
    carousel.addEventListener("pointerenter", function (event) {
      if (event.pointerType === "mouse") {
        isHovered = true;
        updateAutoScroll();
      }
    });

    carousel.addEventListener("pointerleave", function (event) {
      if (event.pointerType === "mouse") {
        isHovered = false;
        updateAutoScroll();
      }
    });

    carousel.addEventListener("focusin", function () {
      isFocused = true;
      updateAutoScroll();
    });

    carousel.addEventListener("focusout", function (event) {
      if (!carousel.contains(event.relatedTarget)) {
        isFocused = false;
        updateAutoScroll();
      }
    });

    viewport.addEventListener("pointerdown", function () {
      if (pointerReleaseTimer) {
        window.clearTimeout(pointerReleaseTimer);
        pointerReleaseTimer = null;
      }
      isPointerDown = true;
      updateAutoScroll();
    });

    function releasePointer(delayMs) {
      if (!isPointerDown) {
        return;
      }
      if (pointerReleaseTimer) {
        window.clearTimeout(pointerReleaseTimer);
      }
      // Small grace delay on pointercancel so touch inertia finishes smoothly
      pointerReleaseTimer = window.setTimeout(function () {
        isPointerDown = false;
        pointerReleaseTimer = null;
        updateAutoScroll();
      }, delayMs || 0);
    }

    window.addEventListener("pointerup", function () {
      releasePointer(0);
    });
    window.addEventListener("pointercancel", function () {
      releasePointer(700);
    });

    // Throttled scroll & resize updates via rAF
    viewport.addEventListener("scroll", function () {
      if (scrollRaf !== null) {
        return;
      }
      scrollRaf = window.requestAnimationFrame(function () {
        scrollRaf = null;
        updateProgress();
      });
    }, { passive: true });

    window.addEventListener("resize", function () {
      if (resizeRaf !== null) {
        return;
      }
      resizeRaf = window.requestAnimationFrame(function () {
        resizeRaf = null;
        updateProgress();
        updateAutoScroll();
      });
    });

    // Handle both cached (already complete) and lazily loaded images
    function onImageReady() {
      updateProgress();
      updateAutoScroll();
    }

    images.forEach(function (img) {
      if (img.complete && img.naturalWidth > 0) {
        return;
      }
      img.addEventListener("load", onImageReady);
    });

    // Gallery Lightbox integration (via window.SiteLightbox exposed by site.js)
    var galleryEntries = triggers.map(function (btn) {
      return {
        src: btn.getAttribute("data-gallery-src") || "",
        meta: btn.getAttribute("data-gallery-date") || "",
        caption: btn.getAttribute("data-gallery-caption") || ""
      };
    });

    triggers.forEach(function (btn, idx) {
      btn.addEventListener("click", function () {
        if (!window.SiteLightbox || !galleryEntries.length) {
          return;
        }
        isLightboxOpen = true;
        updateAutoScroll();
        window.SiteLightbox.openGallery(galleryEntries, idx, function () {
          isLightboxOpen = false;
          updateAutoScroll();
        });
      });
    });

    document.addEventListener("visibilitychange", updateAutoScroll);

    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", function () {
        if (prefersReducedMotion()) {
          userPaused = true;
        }
        updateAutoScroll();
      });
    } else if (typeof motionQuery.addListener === "function") {
      motionQuery.addListener(function () {
        if (prefersReducedMotion()) {
          userPaused = true;
        }
        updateAutoScroll();
      });
    }

    updateProgress();
    updateAutoScroll();
  });
}());
