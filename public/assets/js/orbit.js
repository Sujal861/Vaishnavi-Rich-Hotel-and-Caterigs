/* ==================================================================
   VAISHNAVI RICH HOTEL AND CATERINGS - Catering Dish Orbit
   A native HTML/CSS/JS adaptation of the Dish Orbit Carousel prompt.
   The site is static, so this keeps the same behaviour without React,
   Tailwind or TypeScript: orbit plates, two-weight title wipes, a
   colour-morphing arc, scroll-driven steps on desktop, tabs, pager,
   thumbnails, arrow keys, swipes and nutrition levels.
   ================================================================== */
(function () {
  'use strict';

  var root = document.querySelector('[data-orbit]');
  if (!root) return;

  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduceMotion = motionQuery ? motionQuery.matches : false;
  var desktopQuery = window.matchMedia ? window.matchMedia('(min-width: 761px)') : null;
  var isDesktop = desktopQuery ? desktopQuery.matches : true;

  var ORBIT_X = 299;
  var ORBIT_Y = -450;
  var ORBIT_R = 650;
  var SCROLL_PER_DISH = 0.45;
  var ITEM = 118;
  var VISIBLE = 4;
  var ARC_REST = [[50, 98], [46, 124], [60, 126], [40, 100]];
  var ARC_SWEEP = [38, 146];

  var NUTRIENTS = [
    { key: 'calories', label: 'Calories', unit: ' kcal', max: 600 },
    { key: 'protein', label: 'Protein', unit: ' g', max: 20 },
    { key: 'carbs', label: 'Carbs', unit: ' g', max: 90 },
    { key: 'fibre', label: 'Fibre', unit: ' g', max: 12 },
    { key: 'fat', label: 'Fat', unit: ' g', max: 20 },
    { key: 'calcium', label: 'Calcium', unit: ' mg', max: 250 },
    { key: 'iron', label: 'Iron', unit: ' mg', max: 5 }
  ];

  var DISHES = [
    {
      title: 'Steamed',
      subtitle: 'Idli',
      image: 'assets/images/idli.webp',
      alt: 'Soft white idlis with sambar on a black plate',
      eyebrow: '#1 Morning favourite',
      label: 'Idli',
      chef: 'Vaishnavi Rich kitchen',
      kitchen: 'Morning · Pure veg',
      description: 'Soft rice cakes, steamed fresh and served with hot sambar and coconut chutney.',
      ingredients: ['Rice', 'Urad dal', 'Sambar', 'Coconut chutney'],
      accent: '#F3B63F',
      category: 'morning',
      serving: '2 idlis',
      nutrients: { calories: 120, protein: 4, carbs: 24, fibre: 2, fat: 1, calcium: 35, iron: 1.2 }
    },
    {
      title: 'Crisp',
      subtitle: 'Dosa',
      image: 'assets/images/dosa.webp',
      alt: 'Golden masala dosa with sambar and coconut chutney',
      eyebrow: '#2 Tawa favourite',
      label: 'Dosa',
      chef: 'Vaishnavi Rich kitchen',
      kitchen: 'Morning · Pure veg',
      description: 'Golden rice-lentil crepe, made to order on the tawa. Plain, masala, ghee roast or butter.',
      ingredients: ['Rice', 'Urad dal', 'Potato masala', 'Ghee'],
      accent: '#E8A23A',
      category: 'morning',
      serving: '1 dosa',
      nutrients: { calories: 210, protein: 6, carbs: 32, fibre: 3, fat: 7, calcium: 40, iron: 1.6 }
    },
    {
      title: 'Crisp',
      subtitle: 'Paddu',
      image: 'assets/images/paddu.webp',
      alt: 'Golden paddu in a steel bowl with chutney',
      eyebrow: '#3 Morning favourite',
      label: 'Paddu',
      chef: 'Vaishnavi Rich kitchen',
      kitchen: 'Morning · Pure veg',
      description: 'Small rice-lentil dumplings with crisp edges and a soft centre. Served with chutney and podi.',
      ingredients: ['Rice', 'Urad dal', 'Onion', 'Chutney', 'Podi'],
      accent: '#D98B3A',
      category: 'morning',
      serving: '6 pieces',
      nutrients: { calories: 180, protein: 5, carbs: 28, fibre: 2, fat: 5, calcium: 30, iron: 1.4 }
    },
    {
      title: 'Full',
      subtitle: 'Meals',
      image: 'assets/images/meals.webp',
      alt: 'South Indian vegetarian thali with rice, sambar, curries and papad',
      eyebrow: '#4 The full plate',
      label: 'Full Meals',
      chef: 'Vaishnavi Rich kitchen',
      kitchen: 'Afternoon · Pure veg',
      description: 'A complete South Indian thali: rice, sambar, rasam, palya, curries, curd and more.',
      ingredients: ['Rice', 'Sambar', 'Rasam', 'Palya', 'Curd', 'Papad'],
      accent: '#D9472F',
      category: 'afternoon',
      serving: '1 thali',
      nutrients: { calories: 520, protein: 15, carbs: 82, fibre: 9, fat: 14, calcium: 180, iron: 4.2 }
    },
    {
      title: 'Sweet',
      subtitle: 'Holige',
      image: 'assets/images/holige.webp',
      alt: 'Golden holige flatbreads arranged around a small bowl of ghee',
      eyebrow: '#5 Monday ritual',
      label: 'Monday Holige',
      chef: 'Vaishnavi Rich kitchen',
      kitchen: 'Monday · Pure veg',
      description: 'Warm jaggery and dal flatbread, served with a spoon of melting ghee. Made fresh every Monday.',
      ingredients: ['Jaggery', 'Toor dal', 'Wheat flour', 'Ghee'],
      accent: '#F3B63F',
      category: 'afternoon',
      serving: '1 holige',
      nutrients: { calories: 280, protein: 6, carbs: 48, fibre: 4, fat: 8, calcium: 60, iron: 2.4 }
    },
    {
      title: 'Wholesome',
      subtitle: 'Ragi Mudde',
      image: 'assets/images/ragi-mudde.webp',
      alt: 'Soft ragi mudde balls served on a banana leaf',
      eyebrow: '#6 Friday ritual',
      label: 'Friday Ragi Mudde',
      chef: 'Vaishnavi Rich kitchen',
      kitchen: 'Friday · Pure veg',
      description: 'Soft finger-millet balls, served hot with saaru or a spoon of ghee. A wholesome South Karnataka staple.',
      ingredients: ['Finger millet (ragi)', 'Water', 'Salt', 'Saaru or ghee'],
      accent: '#8B5A2B',
      category: 'afternoon',
      serving: '1 mudde',
      nutrients: { calories: 190, protein: 5, carbs: 40, fibre: 6, fat: 1, calcium: 220, iron: 3.5 }
    },
    {
      title: 'Crisp',
      subtitle: 'Bread Bonda',
      image: 'assets/images/bread-bonda.webp',
      alt: 'Golden potato bread bondas on a yellow plate',
      eyebrow: '#7 Evening favourite',
      label: 'Bread Bonda',
      chef: 'Vaishnavi Rich kitchen',
      kitchen: 'Evening · Pure veg',
      description: 'Crisp bread and spiced potato, fried golden. Break it open, dip it in chutney and repeat.',
      ingredients: ['Bread', 'Potato', 'Onion', 'Gram flour', 'Chutney'],
      accent: '#C96A3B',
      category: 'evening',
      serving: '2 bondas',
      nutrients: { calories: 230, protein: 5, carbs: 30, fibre: 3, fat: 10, calcium: 35, iron: 1.5 }
    },
    {
      title: 'Spicy',
      subtitle: 'Cut Mirchi',
      image: 'assets/images/cut-mirchi.webp',
      alt: 'Cut mirchi pieces with onion and lemon on a white plate',
      eyebrow: '#8 Evening favourite',
      label: 'Cut Mirchi',
      chef: 'Vaishnavi Rich kitchen',
      kitchen: 'Evening · Pure veg',
      description: 'Crunchy chilli fritters tossed with onion, lemon and chaat masala. A little spicy. A lot tasty.',
      ingredients: ['Green chilli', 'Gram flour', 'Onion', 'Lemon', 'Chaat masala'],
      accent: '#D9472F',
      category: 'evening',
      serving: '1 plate',
      nutrients: { calories: 170, protein: 4, carbs: 22, fibre: 3, fat: 8, calcium: 25, iron: 1.3 }
    }
  ];

  var IMAGE_WIDTHS = {
    'assets/images/idli.webp': 1400,
    'assets/images/dosa.webp': 1280,
    'assets/images/paddu.webp': 1050,
    'assets/images/meals.webp': 1280,
    'assets/images/holige.webp': 1400,
    'assets/images/ragi-mudde.webp': 900,
    'assets/images/bread-bonda.webp': 1400,
    'assets/images/cut-mirchi.webp': 1280
  };

  function variantSrc(src, width) {
    return src.replace(/\.webp$/, '-' + width + '.webp');
  }

  function buildSrcSet(src) {
    var max = IMAGE_WIDTHS[src];
    if (!max) return '';
    var items = [];
    [160, 480, 800, 1200].forEach(function (width) {
      if (width < max) items.push(variantSrc(src, width) + ' ' + width + 'w');
    });
    items.push(src + ' ' + max + 'w');
    return items.join(', ');
  }

  var n = DISHES.length;
  var loop = true;
  var steps = scrollSteps(n, loop);
  var index = 0;
  var tab = 'overview';
  var liked = {};
  var disliked = {};
  var seg = 0;
  var arcState = { a0: 0, a1: 0 };
  var arcRaf = 0;
  var swipe = null;

  var ICON = {
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7 2 2 0 0 1 6.5 3.5Z"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v10H3.5V10zM7 10l4-7c1.6 0 2.6 1.2 2.2 2.8L12.6 9H19a2 2 0 0 1 2 2.3l-1.3 7A2 2 0 0 1 17.7 20H7"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 14V4h3.5v10zM17 14l-4 7c-1.6 0-2.6-1.2-2.2-2.8l.6-3.2H5a2 2 0 0 1-2-2.3l1.3-7A2 2 0 0 1 6.3 4H17"/></svg>'
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function wrapIndex(i, total) {
    if (total <= 0) return 0;
    return ((Math.round(i) % total) + total) % total;
  }

  function stepDirection(from, to, total) {
    if (total <= 0) return 1;
    var fwd = (((to - from) % total) + total) % total;
    return fwd <= total - fwd ? 1 : -1;
  }

  function scrollSteps(total, shouldLoop) {
    return Math.max(0, shouldLoop ? total : total - 1);
  }

  function segmentFor(i, current, total, shouldLoop) {
    return shouldLoop && i === 0 && current > total / 2 ? total : i;
  }

  function stripStart(i, total, visible) {
    if (total <= visible) return 0;
    return Math.max(0, Math.min(i - 1, total - visible));
  }

  function fitSize(chars, max, width, em) {
    return Math.min(max, width / (Math.max(1, chars) * em));
  }

  function arcPath(a0, a1, cx, cy, r, w, stepsCount) {
    var count = stepsCount || 48;
    var outer = [];
    var inner = [];
    for (var i = 0; i <= count; i++) {
      var t = i / count;
      var a = ((a0 + (a1 - a0) * t) * Math.PI) / 180;
      var h = (w / 2) * Math.pow(Math.sin(Math.PI * t), 0.45);
      var c = Math.cos(a);
      var s = Math.sin(a);
      outer.push((cx + c * (r + h)).toFixed(1) + ' ' + (cy + s * (r + h)).toFixed(1));
      inner.push((cx + c * (r - h)).toFixed(1) + ' ' + (cy + s * (r - h)).toFixed(1));
    }
    return 'M' + outer.join('L') + 'L' + inner.reverse().join('L') + 'Z';
  }

  function arcRest(i) {
    return ARC_REST[((i % ARC_REST.length) + ARC_REST.length) % ARC_REST.length];
  }

  function buildPager() {
    return DISHES.map(function (d, i) {
      return '<button type="button" role="tab" class="orbit__dot" data-orbit-go="' + i + '" aria-selected="false" aria-label="' + escapeHtml(d.title + ' ' + d.subtitle) + '"><i></i></button>';
    }).join('');
  }

  function buildPlates() {
    return DISHES.map(function (d, i) {
      return '<div class="orbit__plate" data-orbit-plate="' + i + '" aria-hidden="true">' +
        '<img src="' + variantSrc(d.image, 480) + '" srcset="' + buildSrcSet(d.image) + '" sizes="300px" alt="' + escapeHtml(d.alt || d.title + ' ' + d.subtitle) + '" width="300" height="300" loading="lazy" decoding="async" draggable="false">' +
        '</div>';
    }).join('');
  }

  function buildHeads() {
    return DISHES.map(function (d, i) {
      return '<div class="orbit__hd" data-orbit-head="' + i + '" aria-hidden="true">' +
        '<p class="orbit__eye">' + escapeHtml(d.eyebrow || '#' + (i + 1) + ' Kitchen dish') + '</p>' +
        '<h3 class="orbit__title">' +
          '<span class="orbit__t1" style="font-size:' + fitSize(d.title.length, 52, 280, 0.56).toFixed(1) + 'px">' + escapeHtml(d.title) + '</span>' +
          '<span class="orbit__t2" style="font-size:' + fitSize(d.subtitle.length, 58, 270, 0.62).toFixed(1) + 'px">' + escapeHtml(d.subtitle) + '</span>' +
        '</h3>' +
        '</div>';
    }).join('');
  }

  function buildBodies() {
    return DISHES.map(function (d, i) {
      var ingredients = d.ingredients.map(function (x) {
        return '<li>' + escapeHtml(x) + '</li>';
      }).join('');
      var nutrients = NUTRIENTS.map(function (meta) {
        var value = d.nutrients[meta.key];
        var pct = Math.max(4, Math.min(100, Math.round((value / meta.max) * 100)));
        return '<li>' +
          '<span class="orbit__nutrient-label">' + meta.label + '</span>' +
          '<span class="orbit__nutrient-val">' + value + meta.unit + '</span>' +
          '<span class="orbit__bar" aria-hidden="true"><i style="width:' + pct + '%;background:' + d.accent + '"></i></span>' +
          '</li>';
      }).join('');

      return '<div class="orbit__body" data-orbit-body="' + i + '" aria-hidden="true">' +
        '<p class="orbit__chef">' + escapeHtml(d.chef) + '</p>' +
        '<p class="orbit__kit">' + escapeHtml(d.kitchen || '') + '</p>' +
        '<div class="orbit__panels">' +
          '<div class="orbit__panel" data-orbit-panel="overview">' +
            '<p class="orbit__desc">' + escapeHtml(d.description) + '</p>' +
            '<div class="orbit__mini-nutrition">' +
              '<span><strong>' + d.nutrients.calories + '</strong> kcal</span>' +
              '<span><strong>' + d.nutrients.protein + 'g</strong> protein</span>' +
              '<span><strong>' + d.nutrients.fibre + 'g</strong> fibre</span>' +
            '</div>' +
          '</div>' +
          '<div class="orbit__panel" data-orbit-panel="ingredients">' +
            '<ul class="orbit__ing">' + ingredients + '</ul>' +
          '</div>' +
          '<div class="orbit__panel" data-orbit-panel="nutrition">' +
            '<p class="orbit__serving">Per serving · ' + escapeHtml(d.serving || '1 portion') + '</p>' +
            '<ul class="orbit__nutrients">' + nutrients + '</ul>' +
            '<p class="orbit__fine">Approximate values for a typical serving.</p>' +
          '</div>' +
        '</div>' +
        '<div class="orbit__react">' +
          '<button type="button" class="orbit__like" data-orbit-like="' + i + '" aria-pressed="false">' + ICON.up + '<span data-orbit-like-label="' + i + '">Love this dish</span></button>' +
          '<button type="button" class="orbit__meh" data-orbit-meh="' + i + '" aria-pressed="false" aria-label="Not for me">' + ICON.down + '</button>' +
        '</div>' +
        '</div>';
    }).join('');
  }

  function buildThumbs() {
    return DISHES.map(function (d, i) {
      return '<div class="orbit__th">' +
        '<button type="button" class="orbit__th-btn" data-orbit-go="' + i + '" aria-current="false">' +
          '<img src="' + variantSrc(d.image, 160) + '" alt="' + escapeHtml(d.alt || d.title + ' ' + d.subtitle) + '" width="56" height="56" loading="lazy" decoding="async" draggable="false">' +
          '<span>' + escapeHtml(d.label || d.title + ' ' + d.subtitle) + '</span>' +
        '</button>' +
        '</div>';
    }).join('');
  }

  root.innerHTML =
    '<div class="orbit__track" data-orbit-track>' +
      '<div class="orbit__stage" data-orbit-stage tabindex="0" role="region" aria-roledescription="carousel" aria-label="Catering dishes">' +
        '<img class="orbit__backdrop" src="assets/images/feast-480.webp" alt="" width="1400" height="1050" loading="lazy" decoding="async">' +
        '<div class="orbit__wash" aria-hidden="true"></div>' +
        '<div class="orbit__canvas">' +
          '<svg class="orbit__arc" viewBox="0 0 960 560" aria-hidden="true"><path data-orbit-arc style="opacity:.34"></path></svg>' +
          '<div class="orbit__top">' +
            '<button type="button" class="orbit__icon-btn" data-orbit-menu aria-label="See full menu">' + ICON.menu + '</button>' +
            '<a class="orbit__icon-btn" data-orbit-call href="tel:+918217856522" aria-label="Call us">' + ICON.phone + '</a>' +
          '</div>' +
          '<div class="orbit__pager" role="tablist" aria-label="Choose a dish">' + buildPager() + '</div>' +
          '<div class="orbit__plates" data-orbit-plates>' + buildPlates() + '</div>' +
          '<div class="orbit__head" aria-live="polite">' + buildHeads() + '</div>' +
          '<div class="orbit__acts">' +
            '<button type="button" class="orbit__act" data-orbit-menu-action>' + ICON.arrow + 'See on menu</button>' +
            '<button type="button" class="orbit__act" data-orbit-plan>' + ICON.arrow + 'Plan catering</button>' +
          '</div>' +
          '<div class="orbit__card">' +
            '<div class="orbit__tabs" role="tablist" aria-label="Dish details">' +
              '<button type="button" role="tab" class="orbit__tab" data-orbit-tab="overview" aria-selected="true">Overview</button>' +
              '<button type="button" role="tab" class="orbit__tab" data-orbit-tab="ingredients" aria-selected="false">Ingredients</button>' +
              '<button type="button" role="tab" class="orbit__tab" data-orbit-tab="nutrition" aria-selected="false">Nutrition</button>' +
            '</div>' +
            '<div class="orbit__bodies">' + buildBodies() + '</div>' +
          '</div>' +
          '<div class="orbit__strip">' +
            '<button type="button" class="orbit__arrow" data-orbit-prev aria-label="Previous dish"><svg viewBox="0 0 12 16" aria-hidden="true"><path d="M11 0v16L0 8z"/></svg></button>' +
            '<div class="orbit__win"><div class="orbit__thumb-track" data-orbit-thumbs>' + buildThumbs() + '</div></div>' +
            '<button type="button" class="orbit__arrow" data-orbit-next aria-label="Next dish"><svg viewBox="0 0 12 16" aria-hidden="true"><path d="M1 0v16l11-8z"/></svg></button>' +
          '</div>' +
        '</div>' +
        '<p class="orbit__sr" aria-live="polite" data-orbit-live></p>' +
      '</div>' +
    '</div>';

  var track = root.querySelector('[data-orbit-track]');
  var stage = root.querySelector('[data-orbit-stage]');
  var platesWrap = root.querySelector('[data-orbit-plates]');
  var arcPathEl = root.querySelector('[data-orbit-arc]');
  var thumbTrack = root.querySelector('[data-orbit-thumbs]');
  var liveEl = root.querySelector('[data-orbit-live]');
  var plates = Array.prototype.slice.call(root.querySelectorAll('[data-orbit-plate]'));
  var heads = Array.prototype.slice.call(root.querySelectorAll('[data-orbit-head]'));
  var bodies = Array.prototype.slice.call(root.querySelectorAll('[data-orbit-body]'));
  var pagerButtons = Array.prototype.slice.call(root.querySelectorAll('.orbit__dot'));
  var thumbButtons = Array.prototype.slice.call(root.querySelectorAll('.orbit__th-btn'));
  var tabButtons = Array.prototype.slice.call(root.querySelectorAll('[data-orbit-tab]'));

  track.style.setProperty('--orbit-mult', String(1 + steps * SCROLL_PER_DISH));

  var callLink = root.querySelector('[data-orbit-call]');
  var config = window.VAISHNAVI_CONFIG || {};
  if (callLink) {
    if (config.phone) {
      callLink.href = 'tel:+' + String(config.phone).replace(/\D/g, '');
      callLink.setAttribute('aria-label', 'Call ' + config.phone);
    } else {
      callLink.hidden = true;
    }
  }

  function fitCanvas() {
    if (!isDesktop) {
      stage.style.setProperty('--orbit-s', '1');
      return;
    }
    var w = stage.clientWidth;
    var h = stage.clientHeight;
    var scale = Math.min(w / 960, h / 560, 1.25);
    stage.style.setProperty('--orbit-s', String(scale));
  }

  function fitHeadings() {
    heads.forEach(function (head) {
      Array.prototype.forEach.call(head.querySelectorAll('.orbit__t1, .orbit__t2'), function (el) {
        var current = parseFloat(window.getComputedStyle(el).fontSize) || 48;
        var maxWidth = 268;
        if (el.scrollWidth > maxWidth) {
          el.style.fontSize = Math.max(20, Math.floor(current * maxWidth / el.scrollWidth)) + 'px';
        }
      });
    });
  }

  function updatePager() {
    pagerButtons.forEach(function (button, i) {
      var active = i === index;
      button.setAttribute('aria-selected', String(active));
      if (active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }

  function updateThumbs() {
    thumbButtons.forEach(function (button, i) {
      if (i === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    var start = stripStart(index, n, VISIBLE);
    thumbTrack.style.transform = 'translateX(' + (-start * ITEM) + 'px)';
  }

  function updateLive() {
    var d = DISHES[index];
    liveEl.textContent = 'Dish ' + (index + 1) + ' of ' + n + ': ' + d.title + ' ' + d.subtitle;
  }

  function updateClasses(oldIndex) {
    plates.forEach(function (plate, i) {
      plate.classList.toggle('is-active', i === index);
      plate.classList.toggle('is-leaving', i === oldIndex && i !== index);
      plate.setAttribute('aria-hidden', i === index ? 'false' : 'true');
    });
    heads.forEach(function (head, i) {
      head.classList.toggle('is-active', i === index);
      head.setAttribute('aria-hidden', i === index ? 'false' : 'true');
    });
    bodies.forEach(function (body, i) {
      body.classList.toggle('is-active', i === index);
      body.setAttribute('aria-hidden', i === index ? 'false' : 'true');
    });
    if (oldIndex >= 0 && oldIndex !== index) {
      window.setTimeout(function () {
        if (plates[oldIndex] && oldIndex !== index) plates[oldIndex].classList.remove('is-leaving');
      }, 760);
    }
  }

  function animateArc(toIndex) {
    var rest = arcRest(toIndex);
    var startA0 = arcState.a0;
    var startA1 = arcState.a1;
    var startedAt = null;
    var duration = reduceMotion ? 0 : 1100;

    if (arcRaf) window.cancelAnimationFrame(arcRaf);
    arcPathEl.style.fill = DISHES[toIndex].accent;

    function frame(now) {
      if (startedAt === null) startedAt = now;
      var t = duration ? Math.min(1, (now - startedAt) / duration) : 1;
      var a0;
      var a1;
      if (t < 0.45) {
        var p = t / 0.45;
        var e = p * p;
        a0 = startA0 + (ARC_SWEEP[0] - startA0) * e;
        a1 = startA1 + (ARC_SWEEP[1] - startA1) * e;
      } else {
        var p2 = (t - 0.45) / 0.55;
        var e2 = 1 - Math.pow(1 - p2, 3);
        a0 = ARC_SWEEP[0] + (rest[0] - ARC_SWEEP[0]) * e2;
        a1 = ARC_SWEEP[1] + (rest[1] - ARC_SWEEP[1]) * e2;
      }
      arcState.a0 = a0;
      arcState.a1 = a1;
      arcPathEl.setAttribute('d', arcPath(a0, a1, ORBIT_X, ORBIT_Y, ORBIT_R, 118));
      if (t < 1) arcRaf = window.requestAnimationFrame(frame);
      else arcRaf = 0;
    }

    arcRaf = window.requestAnimationFrame(frame);
  }

  function renderTab() {
    tabButtons.forEach(function (button) {
      button.setAttribute('aria-selected', String(button.dataset.orbitTab === tab));
    });
    bodies.forEach(function (body) {
      Array.prototype.forEach.call(body.querySelectorAll('[data-orbit-panel]'), function (panel) {
        panel.classList.toggle('is-active', panel.dataset.orbitPanel === tab);
      });
    });
  }

  function renderLikes() {
    DISHES.forEach(function (d, i) {
      var likeBtn = root.querySelector('[data-orbit-like="' + i + '"]');
      var mehBtn = root.querySelector('[data-orbit-meh="' + i + '"]');
      if (likeBtn) {
        likeBtn.setAttribute('aria-pressed', String(!!liked[i]));
        var label = likeBtn.querySelector('[data-orbit-like-label]');
        if (label) label.textContent = liked[i] ? 'Loved' : 'Love this dish';
      }
      if (mehBtn) mehBtn.setAttribute('aria-pressed', String(!!disliked[i]));
    });
  }

  function select(next, direction) {
    next = wrapIndex(next, n);
    if (next === index) return;
    var oldIndex = index;
    index = next;
    updateClasses(oldIndex);
    updatePager();
    updateThumbs();
    updateLive();
    animateArc(index);
    root.dispatchEvent(new CustomEvent('orbit:change', {
      detail: { index: index, dish: DISHES[index], direction: direction || stepDirection(oldIndex, index, n) }
    }));
  }

  function getScrollMetrics() {
    var header = document.querySelector('.site-header');
    var headerH = header ? header.offsetHeight : 0;
    var y = window.scrollY || window.pageYOffset || 0;
    var trackTop = track.getBoundingClientRect().top + y;
    return {
      start: trackTop - headerH,
      range: track.offsetHeight - stage.offsetHeight
    };
  }

  function scrollToSegment(segment) {
    var metrics = getScrollMetrics();
    if (metrics.range <= 0) return;
    var target = metrics.start + metrics.range * (segment / steps);
    window.scrollTo({ top: Math.max(0, target), behavior: 'auto' });
  }

  function go(to, direction) {
    if (n < 2) return;
    var next = wrapIndex(to, n);
    if (next === index) return;
    var dir = direction || stepDirection(index, next, n);
    if (isDesktop) {
      var metrics = getScrollMetrics();
      var y = window.scrollY || window.pageYOffset || 0;
      if (y >= metrics.start - 2 && y <= metrics.start + metrics.range + 2) {
        var targetSeg = segmentFor(next, seg, n, loop);
        seg = targetSeg;
        scrollToSegment(targetSeg);
      }
    }
    select(next, dir);
  }

  function step(direction) {
    go(index + direction, direction);
  }

  function scrollToId(id) {
    var el = document.getElementById(id);
    if (!el) return;
    var header = document.querySelector('.site-header');
    var offset = (header ? header.offsetHeight : 0) + 12;
    var y = window.scrollY || window.pageYOffset || 0;
    var top = el.getBoundingClientRect().top + y - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  root.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var goBtn = target.closest('[data-orbit-go]');
    if (goBtn) {
      go(Number(goBtn.dataset.orbitGo));
      return;
    }

    var likeBtn = target.closest('[data-orbit-like]');
    if (likeBtn) {
      var likeIndex = Number(likeBtn.dataset.orbitLike);
      liked[likeIndex] = !liked[likeIndex];
      if (liked[likeIndex]) disliked[likeIndex] = false;
      renderLikes();
      return;
    }

    var mehBtn = target.closest('[data-orbit-meh]');
    if (mehBtn) {
      var mehIndex = Number(mehBtn.dataset.orbitMeh);
      disliked[mehIndex] = !disliked[mehIndex];
      if (disliked[mehIndex]) liked[mehIndex] = false;
      renderLikes();
      return;
    }

    var tabBtn = target.closest('[data-orbit-tab]');
    if (tabBtn) {
      tab = tabBtn.dataset.orbitTab;
      renderTab();
      return;
    }

    if (target.closest('[data-orbit-prev]')) {
      step(-1);
      return;
    }

    if (target.closest('[data-orbit-next]')) {
      step(1);
      return;
    }

    if (target.closest('[data-orbit-menu]')) {
      scrollToId('menu');
      return;
    }

    if (target.closest('[data-orbit-menu-action]')) {
      var category = DISHES[index].category;
      var filter = document.querySelector('.filter-btn[data-filter="' + category + '"]');
      if (filter) filter.click();
      scrollToId('menu');
      return;
    }

    if (target.closest('[data-orbit-plan]')) {
      scrollToId('enquiry');
    }
  });

  platesWrap.addEventListener('pointerdown', function (event) {
    swipe = { x: event.clientX, y: event.clientY };
  });

  platesWrap.addEventListener('pointerup', function (event) {
    if (!swipe) return;
    var dx = event.clientX - swipe.x;
    var dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      step(dx < 0 ? 1 : -1);
    }
  });

  platesWrap.addEventListener('pointercancel', function () {
    swipe = null;
  });

  stage.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    }
  });

  var scrollTicking = false;
  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(function () {
      scrollTicking = false;
      if (!isDesktop) return;
      var metrics = getScrollMetrics();
      if (metrics.range <= 0) return;
      var y = window.scrollY || window.pageYOffset || 0;
      var progress = (y - metrics.start) / metrics.range;
      if (progress < -0.02 || progress > 1.02) return;
      progress = Math.max(0, Math.min(1, progress));
      var newSeg = Math.round(progress * steps);
      if (newSeg === seg) return;
      var direction = newSeg > seg ? 1 : -1;
      seg = newSeg;
      select(wrapIndex(seg, n), direction);
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      isDesktop = desktopQuery ? desktopQuery.matches : window.innerWidth >= 761;
      fitCanvas();
      if (isDesktop) onScroll();
    }, 120);
  });

  if (motionQuery && motionQuery.addEventListener) {
    motionQuery.addEventListener('change', function (event) {
      reduceMotion = event.matches;
    });
  }

  // Initial state
  fitCanvas();
  fitHeadings();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHeadings);
  updateClasses(-1);
  updatePager();
  updateThumbs();
  updateLive();
  renderTab();
  renderLikes();
  arcState.a0 = arcRest(0)[0];
  arcState.a1 = arcRest(0)[1];
  arcPathEl.setAttribute('d', arcPath(arcState.a0, arcState.a1, ORBIT_X, ORBIT_Y, ORBIT_R, 118));
  arcPathEl.style.fill = DISHES[0].accent;
})();
