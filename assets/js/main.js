/* ==================================================================
   VAISHNAVI RICH HOTEL AND CATERINGS - interactions
   Sections: preloader, scroll progress & nav spy, mobile nav, hero
   pointer motion & counters, menu filters, holige and ragi countdowns,
   Smoothy gallery, config-driven contact details, catering enquiry form,
   reveal animations.
   ================================================================== */
(function () {
  'use strict';

  var config = window.VAISHNAVI_CONFIG || {};
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  /* ---------- Preloader ---------- */
  function hidePreloader() {
    var preloader = $('#preloader');
    if (!preloader) return;

    preloader.classList.add('is-done');
    // Guarantee the overlay is gone even if CSS animations are paused.
    window.setTimeout(function () {
      preloader.hidden = true;
    }, 700);
  }

  if (document.readyState === 'complete') {
    window.setTimeout(hidePreloader, 350);
  } else {
    window.addEventListener('load', function () {
      window.setTimeout(hidePreloader, 350);
    });
  }

  /* ---------- Header + mobile nav ---------- */
  var header = $('#siteHeader');
  var navToggle = $('#navToggle');
  var siteNav = $('#siteNav');
  var progressBar = $('#scrollProgress');
  var heroSection = $('#home');
  var heroVisual = $('.hero__visual');
  var navLinks = $$('.site-nav > a[href^="#"]:not(.btn)');
  var spySections = navLinks.map(function (link) {
    return document.getElementById(link.getAttribute('href').slice(1));
  }).filter(Boolean);
  var scrollTicking = false;

  function updateScrollUi() {
    var scrollY = window.scrollY || window.pageYOffset || 0;

    if (header) header.classList.toggle('is-scrolled', scrollY > 24);

    if (progressBar) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }

    if (heroSection && !reduceMotion) {
      heroSection.style.setProperty('--scroll', scrollY.toFixed(1));
    }

    if (navLinks.length) {
      var marker = scrollY + (header ? header.offsetHeight : 80) + window.innerHeight * 0.28;
      var currentId = '';
      spySections.forEach(function (section) {
        if (section.offsetTop <= marker) currentId = section.id;
      });
      navLinks.forEach(function (link) {
        var active = link.getAttribute('href') === '#' + currentId;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
  }

  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(function () {
      scrollTicking = false;
      updateScrollUi();
    });
  }

  updateScrollUi();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });

  function initHeroMotion() {
    if (!heroSection || !heroVisual || reduceMotion) return;
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    heroSection.addEventListener('pointermove', function (event) {
      var rect = heroSection.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      var y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      heroVisual.style.setProperty('--px', Math.max(-1, Math.min(1, x)).toFixed(3));
      heroVisual.style.setProperty('--py', Math.max(-1, Math.min(1, y)).toFixed(3));
    });

    heroSection.addEventListener('pointerleave', function () {
      heroVisual.style.setProperty('--px', '0');
      heroVisual.style.setProperty('--py', '0');
    });
  }

  function initCounters() {
    var counters = $$('[data-count]');
    if (!counters.length) return;

    var setFinal = function (el) {
      el.textContent = el.dataset.count + (el.dataset.suffix || '');
    };

    if (reduceMotion || !('IntersectionObserver' in window)) {
      counters.forEach(setFinal);
      return;
    }

    var animate = function (el) {
      var target = Number(el.dataset.count);
      var suffix = el.dataset.suffix || '';
      if (!isFinite(target)) return;
      var duration = 1200;
      var startedAt = null;

      function step(timestamp) {
        if (startedAt === null) startedAt = timestamp;
        var progress = Math.min(1, (timestamp - startedAt) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(target * eased) + suffix;
        if (progress < 1) window.requestAnimationFrame(step);
      }

      window.requestAnimationFrame(step);
    };

    var counterObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        counterObserver.unobserve(entry.target);
        window.setTimeout(function () { animate(entry.target); }, 950);
      });
    }, { threshold: 0.6 });

    counters.forEach(function (el) { counterObserver.observe(el); });
  }

  initHeroMotion();
  initCounters();

  function closeMenu() {
    if (!header || !navToggle) return;
    header.classList.remove('nav-open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Open menu');
    document.body.classList.remove('menu-open');
  }

  if (header && navToggle && siteNav) {
    navToggle.addEventListener('click', function () {
      var isOpen = header.classList.toggle('nav-open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
      navToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
      document.body.classList.toggle('menu-open', isOpen);
    });

    $$('a', siteNav).forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeMenu();
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 1140) closeMenu();
    });
  }

  /* ---------- Menu filters ---------- */
  var filterButtons = $$('.filter-btn');
  var menuCards = $$('.menu-card');
  var menuCount = $('#menuCount');

  var countLabels = {
    all: 'Showing all ' + menuCards.length + ' items',
    morning: 'Morning favourites',
    afternoon: 'Afternoon favourites',
    evening: 'Evening favourites'
  };

  function applyFilter(filter) {
    if (!filterButtons.length) return;

    filterButtons.forEach(function (button) {
      var active = button.dataset.filter === filter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });

    var shown = 0;
    menuCards.forEach(function (card) {
      var categories = (card.dataset.category || '').split(/\s+/);
      var show = filter === 'all' || categories.indexOf(filter) !== -1;
      card.classList.toggle('is-hidden', !show);
      card.classList.remove('is-entering');

      if (show) {
        shown += 1;
        // A card shown by a filter must never wait for the scroll reveal.
        card.classList.add('is-visible');
        if (!reduceMotion) {
          // Restart the small entrance animation for cards that reappear.
          void card.offsetWidth;
          card.classList.add('is-entering');
        }
      }
    });

    if (menuCount) {
      var label = countLabels[filter] || countLabels.all;
      menuCount.textContent = filter === 'all' ? label : label + ' (' + shown + ')';
    }
  }

  filterButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      applyFilter(button.dataset.filter);
    });
  });

  menuCards.forEach(function (card) {
    card.addEventListener('animationend', function (event) {
      if (event.animationName === 'cardIn') card.classList.remove('is-entering');
    });
  });

  $$('[data-jump-filter]').forEach(function (link) {
    link.addEventListener('click', function () {
      applyFilter(link.dataset.jumpFilter);
    });
  });

  /* ---------- Holige countdown ---------- */
  var holigeLabel = $('#holigeLabel');
  var holigeCount = $('#holigeCount');
  var holigeNote = $('#holigeNote');

  if (holigeLabel && holigeCount && holigeNote) {
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var day = today.getDay(); // 0 = Sunday, 1 = Monday
    var daysUntilMonday = (8 - day) % 7;

    if (day === 1) {
      holigeLabel.textContent = 'Today is';
      holigeCount.textContent = 'Holige day!';
      holigeNote.textContent = 'Come get it warm, with extra ghee.';
    } else if (daysUntilMonday === 1) {
      holigeLabel.textContent = 'Next holige day';
      holigeCount.textContent = 'Monday · tomorrow';
      holigeNote.textContent = 'Made fresh, while it lasts.';
    } else {
      holigeLabel.textContent = 'Next holige day';
      holigeCount.textContent = 'Monday · in ' + daysUntilMonday + ' days';
      holigeNote.textContent = 'Made fresh, while it lasts.';
    }
  }

  /* ---------- Ragi Mudde Friday countdown ---------- */
  var ragiLabel = $('#ragiLabel');
  var ragiCount = $('#ragiCount');
  var ragiNote = $('#ragiNote');

  if (ragiLabel && ragiCount && ragiNote) {
    var ragiNow = new Date();
    var ragiToday = new Date(ragiNow.getFullYear(), ragiNow.getMonth(), ragiNow.getDate());
    var ragiDay = ragiToday.getDay(); // 0 = Sunday, 5 = Friday
    var daysUntilFriday = (5 - ragiDay + 7) % 7;

    if (ragiDay === 5) {
      ragiLabel.textContent = 'Today is';
      ragiCount.textContent = 'Ragi day!';
      ragiNote.textContent = 'Come get it hot, with saaru or ghee.';
    } else if (daysUntilFriday === 1) {
      ragiLabel.textContent = 'Next ragi day';
      ragiCount.textContent = 'Friday · tomorrow';
      ragiNote.textContent = 'Made fresh, while it lasts.';
    } else {
      ragiLabel.textContent = 'Next ragi day';
      ragiCount.textContent = 'Friday · in ' + daysUntilFriday + ' days';
      ragiNote.textContent = 'Made fresh, while it lasts.';
    }
  }

  /* ---------- Smoothy gallery ---------- */
  function initGallery() {
    var wrapper = $('[data-gallery-slider]');
    if (!wrapper) return;

    var slides = $$('.slide', wrapper);
    var images = $$('.parallax', wrapper);
    var previousButton = $('#galleryPrev');
    var nextButton = $('#galleryNext');
    var currentEl = $('#galleryCurrent');
    var totalEl = $('#galleryTotal');
    var barEl = $('#galleryBar');
    var total = slides.length;

    if (totalEl) totalEl.textContent = String(total).padStart(2, '0');

    if (typeof window.Smooothy !== 'function') {
      console.warn('Smoothy did not load. Gallery stays as a static row.');
      return;
    }

    // Smoothy treats each direct child as a slide. Our direct children match .slide.
    var slider = new window.Smooothy(wrapper, {
      infinite: true,
      snap: true,
      variableWidth: false,
      vertical: false,
      dragSensitivity: 0.005,
      lerpFactor: 0.55,
      snapStrength: 0.1,
      speedDecay: 0.88,
      scrollInput: false,
      scrollSensitivity: 1,
      virtualScroll: {
        mouseMultiplier: 0.5,
        touchMultiplier: 2,
        firefoxMultiplier: 30,
        useKeyboard: false,
        passive: true
      },
      onSlideChange: function (current) {
        var index = ((current % total) + total) % total;
        if (currentEl) currentEl.textContent = String(index + 1).padStart(2, '0');
        slides.forEach(function (slide, slideIndex) {
          slide.classList.toggle('is-current', slideIndex === index);
        });
      }
    });

    function updateParallax(instance) {
      if (reduceMotion || !instance.parallaxValues) return;
      images.forEach(function (image, index) {
        var raw = instance.parallaxValues[index] || 0;
        var clamped = Math.max(-1.2, Math.min(1.2, raw));
        image.style.transform = 'translate3d(' + (clamped * 5).toFixed(2) + '%, 0, 0)';
      });
    }

    function updateProgress(instance) {
      if (!barEl) return;
      var progress = instance.progress;
      if (typeof progress !== 'number' || !isFinite(progress)) return;
      progress = Math.max(0, Math.min(1, progress));
      barEl.style.width = (12 + progress * 88).toFixed(1) + '%';
    }

    function updateEmphasis(instance) {
      if (!slides.length || !instance.viewport || !instance.itemOffsets) return;
      var totalWidth = instance.viewport.totalWidth || 0;
      if (!totalWidth || !instance.itemOffsets.length) return;
      var activeIndex = ((instance.currentSlide % slides.length) + slides.length) % slides.length;
      var activeOffset = instance.itemOffsets[activeIndex] || 0;
      var activeWidth = instance.itemWidths[activeIndex] || instance.viewport.itemWidth || 1;
      var activeLeft = ((instance.current + activeOffset) % totalWidth + totalWidth) % totalWidth;
      var activeCenter = activeLeft + activeWidth / 2;

      slides.forEach(function (slide, index) {
        var offset = instance.itemOffsets[index] || 0;
        var width = instance.itemWidths[index] || instance.viewport.itemWidth || 1;
        var left = ((instance.current + offset) % totalWidth + totalWidth) % totalWidth;
        var delta = left + width / 2 - activeCenter;
        delta = ((delta + totalWidth / 2) % totalWidth + totalWidth) % totalWidth - totalWidth / 2;
        var distance = delta / width;
        slide.style.setProperty('--dist', distance.toFixed(3));
        slide.style.setProperty('--dist-abs', Math.abs(distance).toFixed(3));
      });
    }

    if (slides[0]) slides[0].classList.add('is-current');

    var rafId = 0;
    var galleryRunning = false;
    var galleryObserver = null;

    function tick() {
      if (!galleryRunning) return;
      slider.update();
      updateParallax(slider);
      updateProgress(slider);
      updateEmphasis(slider);
      rafId = window.requestAnimationFrame(tick);
    }

    function startGallery() {
      if (galleryRunning) return;
      galleryRunning = true;
      rafId = window.requestAnimationFrame(tick);
    }

    function stopGallery() {
      galleryRunning = false;
      window.cancelAnimationFrame(rafId);
    }

    // Stop the animation loop when the gallery is off screen to save mobile CPU.
    if ('IntersectionObserver' in window) {
      galleryObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) startGallery();
          else stopGallery();
        });
      }, { rootMargin: '200px 0px' });
      galleryObserver.observe(wrapper);
    } else {
      startGallery();
    }

    if (previousButton) {
      previousButton.addEventListener('click', function () {
        slider.goToPrev();
      });
    }

    if (nextButton) {
      nextButton.addEventListener('click', function () {
        slider.goToNext();
      });
    }

    wrapper.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        slider.goToPrev();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        slider.goToNext();
      }
    });

    window.addEventListener('pagehide', function () {
      stopGallery();
      if (galleryObserver) galleryObserver.disconnect();
      slider.destroy();
    });
  }

  initGallery();

  /* ---------- Open now status ---------- */
  var DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function parseClock(value) {
    var match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(clean(value));
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  }

  function formatClock(minutes) {
    var hours24 = Math.floor(minutes / 60);
    var mins = minutes % 60;
    var suffix = hours24 >= 12 ? 'pm' : 'am';
    var hours12 = hours24 % 12 || 12;
    return hours12 + (mins ? ':' + pad2(mins) : '') + ' ' + suffix;
  }

  function indiaNow() {
    var date = new Date();
    try {
      var formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      });
      var parts = {};
      formatter.formatToParts(date).forEach(function (part) {
        parts[part.type] = part.value;
      });
      var year = Number(parts.year);
      var month = Number(parts.month);
      var day = Number(parts.day);
      var hour = Number(parts.hour) % 24;
      var minute = Number(parts.minute);
      if ([year, month, day, hour, minute].every(function (value) { return isFinite(value); })) {
        return {
          year: year,
          month: month,
          day: day,
          dayIndex: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
          minutes: hour * 60 + minute,
          dateKey: year + '-' + pad2(month) + '-' + pad2(day)
        };
      }
    } catch (error) { /* fall back to visitor time */ }
    var local = new Date();
    return {
      year: local.getFullYear(),
      month: local.getMonth() + 1,
      day: local.getDate(),
      dayIndex: local.getDay(),
      minutes: local.getHours() * 60 + local.getMinutes(),
      dateKey: local.getFullYear() + '-' + pad2(local.getMonth() + 1) + '-' + pad2(local.getDate())
    };
  }

  function dayWindow(dateKey, dayIndex) {
    var holidays = Array.isArray(config.holidayHours) ? config.holidayHours : [];
    var holiday = null;
    holidays.forEach(function (item) {
      if (item && clean(item.date) === dateKey) holiday = item;
    });

    var label = '';
    var entry = null;

    if (holiday) {
      label = clean(holiday.label) || 'Holiday';
      if (holiday.closed) return { closed: true, label: label };
      if (clean(holiday.open) && clean(holiday.close)) {
        entry = { open: holiday.open, close: holiday.close };
      } else {
        return { closed: true, label: label };
      }
    } else {
      var schedule = config.hoursSchedule && typeof config.hoursSchedule === 'object' ? config.hoursSchedule : {};
      entry = schedule[DAY_KEYS[dayIndex]];
    }

    if (!entry) return null;
    var open = parseClock(entry.open);
    var close = parseClock(entry.close);
    if (open === null || close === null || close <= open) return null;
    return { open: open, close: close, label: label };
  }

  function nextOpenText(now) {
    for (var offset = 1; offset <= 7; offset += 1) {
      var future = new Date(Date.UTC(now.year, now.month - 1, now.day + offset));
      var dayIndex = future.getUTCDay();
      var key = future.getUTCFullYear() + '-' + pad2(future.getUTCMonth() + 1) + '-' + pad2(future.getUTCDate());
      var slot = dayWindow(key, dayIndex);
      if (!slot || slot.closed) continue;
      var dayLabel = offset === 1 ? 'tomorrow' : DAY_NAMES[dayIndex];
      return 'opens ' + dayLabel + ' at ' + formatClock(slot.open);
    }
    return '';
  }

  function computeOpenStatus() {
    if (!config.hoursSchedule || typeof config.hoursSchedule !== 'object') return null;
    var now = indiaNow();
    var today = dayWindow(now.dateKey, now.dayIndex);
    if (!today) return null;

    var note = today.label ? 'Holiday hours: ' + today.label : '';

    if (today.closed) {
      return { open: false, short: 'Closed now', full: 'Closed today', note: note };
    }
    if (now.minutes < today.open) {
      return { open: false, short: 'Closed now', full: 'Closed · opens at ' + formatClock(today.open), note: note };
    }
    if (now.minutes < today.close) {
      return { open: true, short: 'Open now', full: 'Open now · closes at ' + formatClock(today.close), note: note };
    }
    var next = nextOpenText(now);
    return { open: false, short: 'Closed now', full: 'Closed · ' + (next || 'opens soon'), note: note };
  }

  function updateOpenStatus() {
    var status = computeOpenStatus();
    var elements = $$('[data-open-status]');
    if (!status) {
      elements.forEach(function (el) { el.hidden = true; });
      $$('[data-open-status-note]').forEach(function (el) { el.hidden = true; });
      return;
    }

    elements.forEach(function (el) {
      var textEl = $('[data-open-status-text]', el);
      var isShort = el.getAttribute('data-open-status') === 'short';
      if (textEl) textEl.textContent = isShort ? status.short : status.full;
      el.classList.toggle('is-open', status.open);
      el.classList.toggle('is-closed', !status.open);
      el.hidden = false;
    });

    $$('[data-open-status-note]').forEach(function (el) {
      el.textContent = status.note || '';
      el.hidden = !status.note;
    });
  }

  /* ---------- Contact details from config.js ---------- */
  function digitsOnly(value) {
    return String(value || '').replace(/\D/g, '');
  }

  function applyConfig() {
    var whatsappDigits = digitsOnly(config.whatsappNumber);
    var rawPhone = config.phone || (whatsappDigits ? '+' + whatsappDigits : '');
    var telTarget = digitsOnly(config.phone) || whatsappDigits;

    if (rawPhone) {
      $$('[data-contact="phoneLink"]').forEach(function (link) {
        link.textContent = rawPhone;
        if (telTarget) link.href = 'tel:+' + telTarget.replace(/^0+/, '');
      });
      $$('[data-contact="phoneWrap"]').forEach(function (el) {
        el.hidden = false;
      });
    }

    if (config.email) {
      $$('[data-contact="emailLink"]').forEach(function (link) {
        link.textContent = config.email;
        link.href = 'mailto:' + config.email;
      });
      $$('[data-contact="emailWrap"]').forEach(function (el) {
        el.hidden = false;
      });
    }

    if (config.address) {
      $$('[data-contact="addressText"]').forEach(function (el) {
        el.textContent = config.address;
      });
      $$('[data-contact="addressWrap"]').forEach(function (el) {
        el.hidden = false;
      });
    }

    if (config.hours) {
      $$('[data-contact="hoursText"]').forEach(function (el) {
        el.textContent = config.hours;
      });
      $$('[data-contact="hoursWrap"]').forEach(function (el) {
        el.hidden = false;
      });
    }

    var reviewsUrl = clean(config.googleReviewsUrl);
    if (reviewsUrl) {
      $$('[data-contact="reviewsLink"]').forEach(function (link) {
        link.href = reviewsUrl;
      });
      $$('[data-contact="reviewsWrap"]').forEach(function (el) {
        el.hidden = false;
      });
    }

    var reviews = Array.isArray(config.googleReviews) ? config.googleReviews.filter(function (review) {
      return review && clean(review.quote);
    }) : [];
    var reviewList = $('#reviewList');
    if (reviewList && reviews.length) {
      reviewList.textContent = '';
      reviews.forEach(function (review) {
        var figure = document.createElement('figure');
        figure.className = 'visit__review';
        var quote = document.createElement('blockquote');
        quote.textContent = clean(review.quote);
        var caption = document.createElement('figcaption');
        var author = clean(review.author);
        var source = clean(review.source) || 'Google';
        caption.textContent = author ? author + ' · ' + source : source;
        figure.appendChild(quote);
        figure.appendChild(caption);
        reviewList.appendChild(figure);
      });
      reviewList.hidden = false;
    }

    if (config.mapsUrl) {
      $$('[data-contact="directions"]').forEach(function (el) {
        el.href = config.mapsUrl;
        el.hidden = false;
      });
    }

    if (whatsappDigits) {
      $$('[data-contact="whatsappLink"]').forEach(function (link) {
        link.textContent = '+' + whatsappDigits;
        link.href = 'https://wa.me/' + whatsappDigits;
        link.target = '_blank';
        link.rel = 'noopener';
      });
      $$('[data-contact="whatsappWrap"]').forEach(function (el) {
        el.hidden = false;
      });
    }

    var lastUpdated = $('#lastUpdated');
    if (lastUpdated && clean(config.lastUpdated)) {
      lastUpdated.textContent = 'Menu last updated: ' + clean(config.lastUpdated) + '.';
      lastUpdated.hidden = false;
    }

    var submitLabel = $('#enquirySubmitLabel');
    var note = $('#formNote');
    var hasEndpoint = Boolean(clean(config.web3formsAccessKey));

    if (submitLabel) {
      submitLabel.textContent = whatsappDigits ? 'Send on WhatsApp' : 'Send enquiry';
    }
    if (note) {
      if (whatsappDigits) {
        note.textContent = 'This opens WhatsApp with your details filled in.';
      } else if (hasEndpoint) {
        note.textContent = 'We send these details to our email. No payment now.';
      } else {
        note.textContent = 'This opens your email app with your details filled in.';
      }
    }

    var menuToday = $('#menuToday');
    if (menuToday && config.dailySpecial) {
      var todayParts = [];
      if (clean(config.dailySpecial.rice)) todayParts.push('Rice special: ' + clean(config.dailySpecial.rice));
      if (clean(config.dailySpecial.evening)) todayParts.push('Evening special: ' + clean(config.dailySpecial.evening));
      if (todayParts.length) {
        menuToday.textContent = "Today's " + todayParts.join('. ') + '.';
        menuToday.hidden = false;
      }
    }
  }

  applyConfig();
  updateOpenStatus();
  window.setInterval(updateOpenStatus, 60000);

  var guestsField = $('#guests');
  var costEstimate = $('#costEstimate');
  function updateCostEstimate() {
    if (!costEstimate) return;
    var price = Number(config.cateringPricePerGuest);
    var guests = guestsField ? Number(guestsField.value) : 0;
    if (!price || !guests) {
      costEstimate.hidden = true;
      return;
    }
    var total = price * guests;
    costEstimate.textContent = 'Estimated catering cost: about Rs. ' + total.toLocaleString('en-IN') + ' (final quote may vary).';
    costEstimate.hidden = false;
  }
  if (guestsField) guestsField.addEventListener('input', updateCostEstimate);
  updateCostEstimate();

  var printMenu = $('#printMenu');
  if (printMenu) printMenu.addEventListener('click', function () { window.print(); });

  var siteQr = $('#siteQr');
  if (siteQr) {
    siteQr.src = 'https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=' + encodeURIComponent(window.location.href);
    siteQr.hidden = false;
  }

  /* ---------- Analytics (Vercel Web Analytics, cookie-free) ---------- */
  function trackEvent(name) {
    if (typeof window.va === 'function') {
      window.va('event', { name: name });
    }
  }

  [['phoneLink', 'click-phone'], ['emailLink', 'click-email'], ['directions', 'click-directions'], ['reviewsLink', 'click-reviews']].forEach(function (pair) {
    $$('[data-contact="' + pair[0] + '"]').forEach(function (el) {
      el.addEventListener('click', function () {
        trackEvent(pair[1]);
      });
    });
  });

  // Set the earliest selectable event date to today (local time).
  function toLocalISO(date) {
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, '0');
    var day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  var eventDate = $('#eventDate');
  if (eventDate) {
    eventDate.min = toLocalISO(new Date());
  }

  var yearEl = $('#year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  /* ---------- Catering enquiry form ---------- */
  var enquiryForm = $('#enquiryForm');
  var lastEnquiryText = '';
  var lastEnquirySubject = '';

  function formatDate(value) {
    if (!value) return '';
    var parts = value.split('-');
    if (parts.length !== 3) return value;
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(date.getTime())) return value;
    try {
      return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (error) {
      return value;
    }
  }

  function clean(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function buildEnquiry() {
    var name = clean($('#name').value);
    var phone = clean($('#phone').value);
    var occasion = clean($('#eventType').value);
    var dateLabel = formatDate($('#eventDate').value);
    var guests = clean($('#guests').value);
    var venue = clean($('#venue').value);
    var callbackTime = clean($('#callbackTime').value);
    var message = clean($('#message').value);
    var brand = config.brandName || 'Vaishnavi Rich Hotel and Caterings';

    var lines = [
      'Hi ' + brand + ', I would like a catering quote.',
      '',
      'Name: ' + name,
      'Phone: ' + phone,
      'Occasion: ' + occasion,
      'Date: ' + dateLabel,
      'Guests: ' + guests
    ];

    if (venue) lines.push('Venue / area: ' + venue);
    if (callbackTime) lines.push('Preferred callback time: ' + callbackTime);
    if (message) lines.push('Details: ' + message);

    return {
      text: lines.join('\n'),
      subject: 'Catering enquiry: ' + occasion + ' on ' + dateLabel
    };
  }

  function showResult(title, text, alt) {
    var result = $('#formResult');
    if (!result) return;

    var titleEl = $('#resultTitle');
    var textEl = $('#resultText');
    var previewEl = $('#resultPreview');
    var altLink = $('#resultAlt');
    var copyButton = $('#copyEnquiry');

    if (titleEl) titleEl.textContent = title;
    if (textEl) textEl.textContent = text;
    if (previewEl) previewEl.textContent = lastEnquiryText;

    if (altLink) {
      if (alt && alt.href) {
        altLink.href = alt.href;
        altLink.textContent = alt.label || 'Open link';
        altLink.target = alt.target || '_self';
        altLink.hidden = false;
      } else {
        altLink.hidden = true;
        altLink.removeAttribute('href');
        altLink.textContent = '';
      }
    }

    if (copyButton) copyButton.textContent = 'Copy details';

    result.hidden = false;
    try {
      result.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    } catch (error) {
      result.scrollIntoView();
    }
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () {
        return true;
      }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (error) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  var enquiryFieldIds = ['name', 'phone', 'eventType', 'eventDate', 'guests'];

  function setFieldError(field, message) {
    if (!field) return;
    var errorEl = document.getElementById(field.id + 'Error');
    if (errorEl) {
      errorEl.textContent = message || '';
      errorEl.hidden = !message;
    }
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }

  function validateEnquiryForm() {
    if (!enquiryForm) return false;
    var firstInvalid = null;
    var messages = {
      name: 'Enter your name.',
      phone: 'Enter a phone number with 10 to 18 digits.',
      eventType: 'Choose an occasion.',
      eventDate: 'Choose today or a later date.',
      guests: 'Enter a guest count from 10 to 100000.'
    };

    enquiryFieldIds.forEach(function (id) {
      var field = document.getElementById(id);
      if (!field) return;
      var value = clean(field.value);
      var error = '';

      if (id === 'name' && !value) {
        error = messages.name;
      } else if (id === 'phone') {
        var digits = value.replace(/\D/g, '');
        if (!/^[0-9+\-\s]{10,18}$/.test(value) || digits.length < 10 || digits.length > 18) {
          error = messages.phone;
        }
      } else if (id === 'eventType' && !value) {
        error = messages.eventType;
      } else if (id === 'eventDate' && (!value || value < toLocalISO(new Date()))) {
        error = messages.eventDate;
      } else if (id === 'guests') {
        var guestCount = Number(value);
        if (!value || !isFinite(guestCount) || guestCount < 10 || guestCount > 100000) {
          error = messages.guests;
        }
      }

      setFieldError(field, error);
      if (error && !firstInvalid) firstInvalid = field;
    });

    var alertEl = $('#formAlert');
    if (alertEl) alertEl.hidden = !firstInvalid;

    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  if (enquiryForm) {
    enquiryFieldIds.forEach(function (id) {
      var field = document.getElementById(id);
      if (!field) return;

      var clearFieldError = function () {
        if (field.getAttribute('aria-invalid') !== 'true') return;
        setFieldError(field, '');
        var alertEl = $('#formAlert');
        if (alertEl) {
          var stillInvalid = enquiryFieldIds.some(function (otherId) {
            var other = document.getElementById(otherId);
            return other && other.getAttribute('aria-invalid') === 'true';
          });
          alertEl.hidden = !stillInvalid;
        }
      };

      field.addEventListener('input', clearFieldError);
      field.addEventListener('change', clearFieldError);
    });

    enquiryForm.addEventListener('submit', function (event) {
      event.preventDefault();

      if (!validateEnquiryForm()) {
        return;
      }

      var enquiry = buildEnquiry();
      lastEnquiryText = enquiry.text;
      lastEnquirySubject = enquiry.subject;

      var whatsappDigits = digitsOnly(config.whatsappNumber);
      var email = clean(config.email);
      var accessKey = clean(config.web3formsAccessKey);
      var mailUrl = email ? 'mailto:' + email + '?subject=' + encodeURIComponent(enquiry.subject) + '&body=' + encodeURIComponent(enquiry.text) : '';

      if (whatsappDigits) {
        var waUrl = 'https://wa.me/' + whatsappDigits + '?text=' + encodeURIComponent(enquiry.text);
        var opened = window.open(waUrl, '_blank');
        if (opened) {
          try { opened.opener = null; } catch (error) { /* cross-origin opener is already cut */ }
        } else {
          window.location.href = waUrl;
        }
        trackEvent('enquiry-whatsapp');
        showResult(
          'Opening WhatsApp…',
          'Press send in WhatsApp to reach us. Your enquiry is shown below for reference.',
          { label: 'Open WhatsApp again', href: waUrl, target: '_blank' }
        );
      } else if (accessKey) {
        var submitButton = $('#enquirySubmit');
        var submitButtonLabel = $('#enquirySubmitLabel');
        var defaultLabel = submitButtonLabel ? submitButtonLabel.textContent : 'Send enquiry';
        if (submitButton) submitButton.disabled = true;
        if (submitButtonLabel) submitButtonLabel.textContent = 'Sending…';

        var controller = typeof AbortController === 'function' ? new AbortController() : null;
        var timeoutId = controller ? window.setTimeout(function () { controller.abort(); }, 12000) : 0;

        var formData = new FormData();
        formData.append('access_key', accessKey);
        formData.append('subject', enquiry.subject);
        formData.append('from_name', 'Vaishnavi Rich website');
        formData.append('name', clean($('#name').value));
        formData.append('phone', clean($('#phone').value));
        formData.append('occasion', clean($('#eventType').value));
        formData.append('date', formatDate($('#eventDate').value));
        formData.append('guests', clean($('#guests').value));
        formData.append('venue', clean($('#venue').value));
        formData.append('message', clean($('#message').value));
        formData.append('botcheck', '');

        fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: {
            'Accept': 'application/json'
          },
          signal: controller ? controller.signal : undefined,
          body: formData
        }).then(function (response) {
          return response.json().catch(function () {
            return {};
          }).then(function (data) {
            var flag = data.success !== undefined ? data.success : data.ok;
            var sent = response.ok && (flag === true || flag === 'true');
            var serverMessage = clean(data.message || (data.error && data.error.message) || '');
            if (sent) {
              trackEvent('enquiry-sent');
              showResult(
                'Your enquiry was sent.',
                'Thank you. We will call or email you back about your function.',
                null
              );
              enquiryForm.reset();
              var alertEl = $('#formAlert');
              if (alertEl) alertEl.hidden = true;
            } else {
              showResult(
                'We could not send your enquiry.',
                serverMessage || 'Check your connection and try again. You can also call us or send the details by email.',
                mailUrl ? { label: 'Open email app instead', href: mailUrl } : null
              );
            }
          });
        }).catch(function () {
          showResult(
            'We could not send your enquiry.',
            'Check your connection and try again. You can also call us or send the details by email.',
            mailUrl ? { label: 'Open email app instead', href: mailUrl } : null
          );
        }).then(function () {
          if (timeoutId) window.clearTimeout(timeoutId);
          if (submitButton) submitButton.disabled = false;
          if (submitButtonLabel) submitButtonLabel.textContent = defaultLabel || 'Send enquiry';
        });
      } else if (email) {
        window.location.href = mailUrl;
        trackEvent('enquiry-email');
        showResult(
          'Opening your email app…',
          'Press send in your email app to finish your enquiry. Your message is shown below for reference.',
          null
        );
      } else {
        showResult(
          'Your enquiry is ready to send.',
          'Tap "Copy details", then paste it to us on WhatsApp or share it when you visit the store.',
          null
        );
      }
    });
  }

  var copyButton = $('#copyEnquiry');
  if (copyButton) {
    copyButton.addEventListener('click', function () {
      if (!lastEnquiryText) return;
      copyText(lastEnquiryText).then(function (ok) {
        if (ok) {
          copyButton.textContent = 'Copied!';
        } else {
          // If clipboard access is blocked, select the text so Ctrl + C works.
          var preview = $('#resultPreview');
          if (preview && window.getSelection) {
            try {
              var range = document.createRange();
              range.selectNodeContents(preview);
              var selection = window.getSelection();
              selection.removeAllRanges();
              selection.addRange(range);
            } catch (error) { /* ignore */ }
          }
          copyButton.textContent = 'Press Ctrl + C to copy';
        }
        window.setTimeout(function () {
          copyButton.textContent = 'Copy details';
        }, 2400);
      });
    });
  }

  /* ---------- Location map card ---------- */
  var locMap = $('[data-loc-map]');

  if (locMap) {
    var locHint = $('.loc-map__hint', locMap);
    var isTouchMap = window.matchMedia && window.matchMedia('(hover: none)').matches;
    var locVerb = isTouchMap ? 'Tap' : 'Click';

    function setLocExpanded(next) {
      locMap.classList.toggle('is-expanded', next);
      locMap.setAttribute('aria-expanded', String(next));
      locMap.setAttribute('aria-label', (next ? 'Hide' : 'Show') + ' location details for Vaishnavi Rich Hotel and Caterings, Ballari');
      if (locHint) locHint.textContent = locVerb + (next ? ' to collapse' : ' to expand');
    }

    locMap.addEventListener('click', function () {
      setLocExpanded(!locMap.classList.contains('is-expanded'));
    });

    locMap.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setLocExpanded(!locMap.classList.contains('is-expanded'));
      }
    });

    if (!reduceMotion && window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      locMap.addEventListener('pointermove', function (event) {
        if (event.pointerType && event.pointerType !== 'mouse') return;
        var inner = $('.loc-map__inner', locMap);
        if (!inner) return;
        var rect = inner.getBoundingClientRect();
        var x = Math.max(-50, Math.min(50, event.clientX - (rect.left + rect.width / 2)));
        var y = Math.max(-50, Math.min(50, event.clientY - (rect.top + rect.height / 2)));
        locMap.style.setProperty('--ry', (x / 50 * 8).toFixed(2) + 'deg');
        locMap.style.setProperty('--rx', (-y / 50 * 8).toFixed(2) + 'deg');
      });

      locMap.addEventListener('pointerleave', function () {
        locMap.style.setProperty('--rx', '0deg');
        locMap.style.setProperty('--ry', '0deg');
      });
    }
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = $$('[data-reveal]');

  if (!('IntersectionObserver' in window) || reduceMotion) {
    revealEls.forEach(function (el) {
      el.classList.add('is-visible');
    });
  } else {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -6% 0px'
    });

    revealEls.forEach(function (el) {
      observer.observe(el);
    });
  }
})();
