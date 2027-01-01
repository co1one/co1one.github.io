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
    var animRaf = null;
    var scrollRaf = null;
    var resizeRaf = null;
    var currentIndex = 0;
    var lockedTargetIndex = null;
    var lockedTargetLeft = null;
    var isHovered = false;
    var isFocused = false;
    var isPointerDown = false;
    var isScrubbing = false;
    var isLightboxOpen = false;
    var userPaused = Boolean(motionQuery.matches);
    var userExplicitlyResumed = false;

    function prefersReducedMotion() {
      return Boolean(motionQuery.matches);
    }

    function isAutoScrollPaused() {
      if (userPaused) {
        return true;
      }
      if (prefersReducedMotion() && !userExplicitlyResumed) {
        return true;
      }
      return false;
    }

    function getMaxScroll() {
      return Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    }

    // Track-relative anchor (independent of viewport offsetParent or page sidebar offset)
    function getRawItemOffset(index) {
      var item = items[index];
      if (!item || !items[0]) {
        return 0;
      }
      return Math.max(0, item.offsetLeft - items[0].offsetLeft);
    }

    function getItemAnchor(index) {
      var maximum = getMaxScroll();
      return Math.min(maximum, getRawItemOffset(index));
    }

    function cancelProgrammaticScroll() {
      if (animRaf !== null) {
        window.cancelAnimationFrame(animRaf);
        animRaf = null;
      }
      lockedTargetIndex = null;
      lockedTargetLeft = null;
      viewport.classList.remove("is-programmatic-scrolling");
    }

    function getClosestIndex() {
      var maximum = getMaxScroll();
      var current = viewport.scrollLeft;

      if (maximum <= 1 || current <= 2) {
        return 0;
      }

      if (current >= maximum - 2) {
        return items.length - 1;
      }

      var closestIndex = 0;
      var smallestDelta = Infinity;

      for (var i = 0; i < items.length; i++) {
        var delta = Math.abs(getItemAnchor(i) - current);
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
      var effectivelyPaused = isAutoScrollPaused();
      toggleButton.setAttribute("aria-pressed", effectivelyPaused ? "true" : "false");
      toggleButton.setAttribute(
        "aria-label",
        effectivelyPaused ? "Resume automatic slideshow" : "Pause automatic slideshow"
      );
      toggleButton.title = effectivelyPaused ? "Resume slideshow" : "Pause slideshow";
    }

    function renderCounter(index) {
      var clamped = Math.max(0, Math.min(items.length - 1, index));
      var displayIndex = clamped + 1;

      if (positionLabel) {
        positionLabel.textContent = displayIndex + " / " + items.length;
      }

      if (scrollbar) {
        scrollbar.setAttribute("aria-valuetext", "Photo " + displayIndex + " of " + items.length);
      }
    }

    function syncScrollbarValue(scrollLeft) {
      if (!scrollbar || isScrubbing) {
        return;
      }
      var maximum = getMaxScroll();
      var progress = maximum > 0 ? Math.min(1, Math.max(0, scrollLeft / maximum)) : 0;
      scrollbar.value = String(Math.round(progress * 1000));
    }

    function updateCounterOnly() {
      if (lockedTargetIndex !== null) {
        currentIndex = lockedTargetIndex;
        renderCounter(currentIndex);
        return;
      }

      currentIndex = getClosestIndex();
      renderCounter(currentIndex);
    }

    function updateProgress() {
      var current = viewport.scrollLeft;
      syncScrollbarValue(current);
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

    // Deterministic rAF scroll with scroll-snap disabled during animation so
    // Chromium never cancels or snaps back programmatic Prev/Next transitions.
    function animateToTarget(targetIndex, targetLeft) {
      var clampedTarget = Math.min(getMaxScroll(), Math.max(0, targetLeft));

      cancelProgrammaticScroll();

      currentIndex = targetIndex;
      lockedTargetIndex = targetIndex;
      lockedTargetLeft = clampedTarget;
      renderCounter(targetIndex);

      var startLeft = viewport.scrollLeft;
      var delta = clampedTarget - startLeft;

      viewport.classList.add("is-programmatic-scrolling");
      // Force style flush so scroll-behavior: auto and scroll-snap-type: none
      // apply immediately before scrollLeft is mutated.
      void viewport.offsetWidth;

      if (prefersReducedMotion() || document.hidden || Math.abs(delta) <= 1) {
        viewport.scrollLeft = clampedTarget;
        syncScrollbarValue(clampedTarget);
        lockedTargetIndex = null;
        lockedTargetLeft = null;
        viewport.classList.remove("is-programmatic-scrolling");
        renderCounter(targetIndex);
        return;
      }

      var duration = Math.min(440, Math.max(240, Math.round(Math.abs(delta) * 0.32)));
      var startTime = null;

      function tick(frameTime) {
        if (startTime === null) {
          startTime = frameTime;
        }
        var elapsed = Math.max(0, frameTime - startTime);
        var progress = Math.min(1, elapsed / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        var nextLeft = progress >= 1 ? clampedTarget : startLeft + delta * eased;

        viewport.scrollLeft = nextLeft;
        syncScrollbarValue(nextLeft);

        if (progress < 1) {
          animRaf = window.requestAnimationFrame(tick);
        } else {
          animRaf = null;
          viewport.scrollLeft = clampedTarget;
          syncScrollbarValue(clampedTarget);
          currentIndex = targetIndex;
          lockedTargetIndex = null;
          lockedTargetLeft = null;
          viewport.classList.remove("is-programmatic-scrolling");
          renderCounter(currentIndex);
        }
      }

      animRaf = window.requestAnimationFrame(tick);
    }

    function goToIndex(index, shouldAnnounce) {
      var clampedIndex = Math.max(0, Math.min(items.length - 1, index));
      var targetLeft = clampedIndex === items.length - 1 ? getMaxScroll() : getItemAnchor(clampedIndex);

      animateToTarget(clampedIndex, targetLeft);

      if (shouldAnnounce) {
        announceCurrent(clampedIndex);
      }
    }

    // Track-relative index stepping across mixed portrait & widescreen photos
    function move(direction, shouldAnnounce) {
      var maximum = getMaxScroll();
      var baseScroll = lockedTargetLeft !== null ? lockedTargetLeft : viewport.scrollLeft;
      var baseIndex = lockedTargetIndex !== null ? lockedTargetIndex : getClosestIndex();
      var targetIndex = 0;
      var targetLeft = 0;

      if (maximum <= 1) {
        return;
      }

      if (direction > 0) {
        if (baseScroll >= maximum - 2) {
          targetIndex = 0;
          targetLeft = 0;
        } else if (baseIndex >= items.length - 1) {
          targetIndex = items.length - 1;
          targetLeft = maximum;
        } else {
          var nextIndex = Math.min(items.length - 1, baseIndex + 1);
          while (nextIndex < items.length - 1 && getItemAnchor(nextIndex) <= baseScroll + 4) {
            nextIndex += 1;
          }
          targetIndex = nextIndex;
          targetLeft = getItemAnchor(targetIndex);

          if (targetLeft <= baseScroll + 4) {
            targetIndex = 0;
            targetLeft = 0;
          } else if (targetLeft >= maximum - 2) {
            targetIndex = items.length - 1;
            targetLeft = maximum;
          }
        }
      } else {
        if (baseScroll <= 2) {
          targetIndex = items.length - 1;
          targetLeft = maximum;
        } else if (baseIndex <= 0) {
          targetIndex = 0;
          targetLeft = 0;
        } else {
          var prevIndex = Math.max(0, baseIndex - 1);
          while (prevIndex > 0 && getItemAnchor(prevIndex) >= baseScroll - 4) {
            prevIndex -= 1;
          }
          targetIndex = prevIndex;
          targetLeft = getItemAnchor(targetIndex);

          if (targetLeft >= baseScroll - 4) {
            targetIndex = 0;
            targetLeft = 0;
          }
        }
      }

      animateToTarget(targetIndex, targetLeft);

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
      return !isAutoScrollPaused() &&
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
        if (isAutoScrollPaused()) {
          userPaused = false;
          if (prefersReducedMotion()) {
            userExplicitlyResumed = true;
          }
        } else {
          userPaused = true;
          userExplicitlyResumed = false;
        }
        updateAutoScroll();
        if (liveRegion) {
          liveRegion.textContent = isAutoScrollPaused() ? "Slideshow paused" : "Slideshow resumed";
        }
      });
    }

    // Smooth, jitter-free range scrubbing
    if (scrollbar) {
      function startScrub() {
        cancelProgrammaticScroll();
        isScrubbing = true;
        viewport.classList.add("is-scrubbing");
        updateAutoScroll();
      }

      function endScrub() {
        var wasScrubbing = isScrubbing || viewport.classList.contains("is-scrubbing");
        isScrubbing = false;
        viewport.classList.remove("is-scrubbing");
        if (!wasScrubbing) {
          return;
        }
        updateProgress();
        updateAutoScroll();
      }

      scrollbar.addEventListener("pointerdown", startScrub);
      scrollbar.addEventListener("touchstart", startScrub, { passive: true });
      scrollbar.addEventListener("input", function () {
        cancelProgrammaticScroll();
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
        goToIndex(0, true);
        updateAutoScroll();
      } else if (event.key === "End") {
        event.preventDefault();
        goToIndex(items.length - 1, true);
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
      cancelProgrammaticScroll();
      if (pointerReleaseTimer) {
        window.clearTimeout(pointerReleaseTimer);
        pointerReleaseTimer = null;
      }
      isPointerDown = true;
      updateAutoScroll();
    });

    viewport.addEventListener("touchstart", cancelProgrammaticScroll, { passive: true });
    viewport.addEventListener("wheel", cancelProgrammaticScroll, { passive: true });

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
      if (animRaf !== null) {
        return;
      }
      if (scrollRaf !== null) {
        return;
      }
      scrollRaf = window.requestAnimationFrame(function () {
        scrollRaf = null;
        updateProgress();
      });
    }, { passive: true });

    viewport.addEventListener("scrollend", function () {
      if (animRaf !== null) {
        return;
      }
      updateProgress();
    });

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

    function onMotionPreferenceChange() {
      if (prefersReducedMotion()) {
        userPaused = true;
        userExplicitlyResumed = false;
      }
      updateAutoScroll();
    }

    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", onMotionPreferenceChange);
    } else if (typeof motionQuery.addListener === "function") {
      motionQuery.addListener(onMotionPreferenceChange);
    }

    updateProgress();
    updateAutoScroll();
  });
}());
