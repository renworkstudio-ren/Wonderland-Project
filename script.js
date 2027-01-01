/* ==========================================================================
   Wonderland Project — shared site script
   Handles: localStorage data, navigation, public page rendering, login, admin.
   No demo data: every field starts empty until the owner fills it in admin.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Constants ---------- */

  var BRAND_FALLBACK = 'Wonderland Project';
  var STORAGE_KEY = 'wonderland_project_data_v1';
  var AUTH_KEY = 'wonderland_project_admin_auth';
  var OWNER_USERNAME = 'Wandapro';
  var OWNER_PASSWORD = 'lupa jir';
  var EMPTY_TEXT = 'Belum ada konten yang ditambahkan.';
  var MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  var SVG_OPEN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var ICONS = {
    edit: SVG_OPEN + '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: SVG_OPEN + '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
    play: SVG_OPEN + '<path d="M8 5v14l11-7Z" fill="currentColor" stroke="none"/></svg>',
    pin: SVG_OPEN + '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    calendar: SVG_OPEN + '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>',
    arrow: SVG_OPEN + '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>',
    link: SVG_OPEN + '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
    sparkle: SVG_OPEN + '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/></svg>',
    plus: SVG_OPEN + '<path d="M12 5v14M5 12h14"/></svg>',
    close: SVG_OPEN + '<path d="M6 6l12 12M18 6L6 18"/></svg>',
    prev: SVG_OPEN + '<path d="M15 6l-6 6 6 6"/></svg>',
    next: SVG_OPEN + '<path d="M9 6l6 6-6 6"/></svg>',
    user: SVG_OPEN + '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    mail: SVG_OPEN + '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    chat: SVG_OPEN + '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z"/></svg>'
  };

  function icon(name) {
    return '<span class="icon" aria-hidden="true">' + (ICONS[name] || '') + '</span>';
  }

  /* ---------- Small helpers ---------- */

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function trimText(value) {
    return String(value == null ? '' : value).trim();
  }

  function isObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  // Allow only safe links. Images may also use inline data:image URLs.
  function safeUrl(value, opts) {
    opts = opts || {};
    var raw = trimText(value);
    if (!raw) return '';
    if (opts.image && /^data:image\//i.test(raw)) return raw;
    try {
      var url = new URL(raw, window.location.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
      if (opts.allowContact && (url.protocol === 'mailto:' || url.protocol === 'tel:')) return raw;
    } catch (err) {
      return '';
    }
    return '';
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  /* ---------- Date helpers (YYYY-MM-DD strings) ---------- */

  function parseDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
    var parts = iso.split('-').map(Number);
    var dt = new Date(parts[0], parts[1] - 1, parts[2]);
    if (dt.getFullYear() !== parts[0] || dt.getMonth() !== parts[1] - 1 || dt.getDate() !== parts[2]) return null;
    return dt;
  }

  function formatDate(iso) {
    var dt = parseDate(iso);
    if (!dt) return '';
    return dt.getDate() + ' ' + MONTHS[dt.getMonth()] + ' ' + dt.getFullYear();
  }

  function sortEvents(events) {
    var upcoming = events.filter(function (e) { return e.status !== 'past'; });
    var past = events.filter(function (e) { return e.status === 'past'; });
    upcoming.sort(function (a, b) { return (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'); });
    past.sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    return upcoming.concat(past);
  }

  /* ---------- Data model & storage ---------- */

  function emptyData() {
    return {
      identity: {
        name: '', tagline: '', logoUrl: '', heroImageUrl: '',
        bio: '', genre: '', affiliation: '', stats: []
      },
      members: [],
      videos: [],
      events: [],
      gallery: [],
      booking: {
        rider: { duration: '', audio: '', stage: '', notes: '' },
        faqs: [],
        socials: [],
        whatsapp: '',
        email: ''
      }
    };
  }

  function normalizeData(raw) {
    var base = emptyData();
    if (!isObject(raw)) return base;
    var s = function (v) { return v == null ? '' : (typeof v === 'string' ? v : String(v)); };
    var arr = function (v) { return Array.isArray(v) ? v.filter(isObject) : []; };
    var id = function (item, prefix, index) { var v = s(item.id); return v || (prefix + '-' + index); };

    var identity = isObject(raw.identity) ? raw.identity : {};
    base.identity = {
      name: s(identity.name),
      tagline: s(identity.tagline),
      logoUrl: s(identity.logoUrl),
      heroImageUrl: s(identity.heroImageUrl),
      bio: s(identity.bio),
      genre: s(identity.genre),
      affiliation: s(identity.affiliation),
      stats: arr(identity.stats).map(function (st) {
        return { value: s(st.value), label: s(st.label) };
      }).filter(function (st) { return st.value || st.label; })
    };

    base.members = arr(raw.members).map(function (m, i) {
      return { id: id(m, 'member', i), name: s(m.name), role: s(m.role), photoUrl: s(m.photoUrl), profileUrl: s(m.profileUrl) };
    });
    base.videos = arr(raw.videos).map(function (v, i) {
      return { id: id(v, 'video', i), title: s(v.title), url: s(v.url), thumbnailUrl: s(v.thumbnailUrl), category: s(v.category), year: s(v.year) };
    });
    base.events = arr(raw.events).map(function (e, i) {
      return { id: id(e, 'event', i), name: s(e.name), date: s(e.date), location: s(e.location), url: s(e.url), status: e.status === 'past' ? 'past' : 'upcoming' };
    });
    base.gallery = arr(raw.gallery).map(function (g, i) {
      return { id: id(g, 'photo', i), imageUrl: s(g.imageUrl), caption: s(g.caption), category: s(g.category) };
    });

    var booking = isObject(raw.booking) ? raw.booking : {};
    var rider = isObject(booking.rider) ? booking.rider : {};
    base.booking = {
      rider: { duration: s(rider.duration), audio: s(rider.audio), stage: s(rider.stage), notes: s(rider.notes) },
      faqs: arr(booking.faqs).map(function (f, i) { return { id: id(f, 'faq', i), question: s(f.question), answer: s(f.answer) }; }),
      socials: arr(booking.socials).map(function (l, i) { return { id: id(l, 'social', i), label: s(l.label), url: s(l.url) }; }),
      whatsapp: s(booking.whatsapp),
      email: s(booking.email)
    };
    return base;
  }

  function loadData() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyData();
      return normalizeData(JSON.parse(raw));
    } catch (err) {
      return emptyData();
    }
  }

  function saveData(data) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (err) {
      return false;
    }
  }

  function isAuthed() {
    try {
      return window.localStorage.getItem(AUTH_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function setAuthed(flag) {
    try {
      if (flag) window.localStorage.setItem(AUTH_KEY, '1');
      else window.localStorage.removeItem(AUTH_KEY);
    } catch (err) {
      /* storage may be unavailable; ignore */
    }
  }

  /* ---------- Shared render helpers ---------- */

  function emptyState(text, small) {
    return '<div class="empty-state' + (small ? ' empty-state-sm' : '') + '">' +
      '<span class="empty-icon" aria-hidden="true">' + icon('sparkle') + '</span>' +
      '<p>' + esc(text || EMPTY_TEXT) + '</p>' +
      '</div>';
  }

  function imageFrame(url, alt, className) {
    return '<div class="img-frame ' + (className || '') + '">' +
      '<span class="img-fallback">Gambar tidak dapat dimuat</span>' +
      '<img src="' + esc(url) + '" alt="' + esc(alt || '') + '" loading="lazy" onerror="this.parentElement.classList.add(\'is-broken\')">' +
      '</div>';
  }

  /* ---------- Brand (header + footer) ---------- */

  function applyBrand(data) {
    var identity = data.identity;
    var name = trimText(identity.name) || BRAND_FALLBACK;

    $all('[data-brand-text]').forEach(function (el) { el.textContent = name; });

    var logoUrl = safeUrl(identity.logoUrl, { image: true });
    $all('[data-brand-logo]').forEach(function (box) {
      if (logoUrl) {
        box.innerHTML = '<img src="' + esc(logoUrl) + '" alt="" onerror="this.parentElement.hidden=true">';
        box.hidden = false;
      } else {
        box.innerHTML = '';
        box.hidden = true;
      }
    });

    var tagline = trimText(identity.tagline);
    $all('[data-footer-tagline]').forEach(function (el) {
      el.textContent = tagline;
      el.hidden = !tagline;
    });

    $all('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

    var adminLink = $('[data-admin-link]');
    if (adminLink) adminLink.setAttribute('href', isAuthed() ? 'admin.html' : 'login.html');

    if (trimText(identity.name)) {
      document.title = document.title.replace(BRAND_FALLBACK, trimText(identity.name));
    }
  }

  /* ---------- Navigation ---------- */

  function currentFile() {
    var file = window.location.pathname.split('/').pop();
    return file || 'index.html';
  }

  function initNav() {
    var current = currentFile();
    $all('[data-nav-link]').forEach(function (link) {
      var active = link.getAttribute('href') === current;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    var header = $('[data-site-header]');
    if (!header) return;
    var toggle = $('[data-nav-toggle]', header);
    var nav = $('[data-nav]', header);
    if (!toggle || !nav) return;

    function setOpen(open) {
      header.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Tutup menu navigasi' : 'Buka menu navigasi');
    }

    toggle.addEventListener('click', function () {
      setOpen(!header.classList.contains('nav-open'));
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) setOpen(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 860) setOpen(false);
    });
  }

  /* ---------- Public card builders ---------- */

  function eventCard(item) {
    var dt = parseDate(item.date);
    var isPast = item.status === 'past';
    var url = safeUrl(item.url);
    var dateBox = '';
    if (dt) {
      dateBox = '<div class="event-date" aria-hidden="true">' +
        '<span class="event-date-day">' + dt.getDate() + '</span>' +
        '<span class="event-date-month">' + MONTHS_SHORT[dt.getMonth()] + ' ' + dt.getFullYear() + '</span>' +
        '</div>';
    }
    return '<article class="card event-card">' +
      dateBox +
      '<div class="event-body">' +
        '<span class="badge ' + (isPast ? 'badge-past' : 'badge-upcoming') + '">' + (isPast ? 'Selesai' : 'Akan datang') + '</span>' +
        '<h3 class="event-name">' + esc(item.name || 'Event') + '</h3>' +
        (trimText(item.location) ? '<p class="event-meta">' + icon('pin') + '<span>' + esc(item.location) + '</span></p>' : '') +
        (url ? '<a class="btn btn-sm btn-ghost" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Lihat detail ' + icon('arrow') + '</a>' : '') +
      '</div>' +
      '</article>';
  }

  function videoCard(item) {
    var url = safeUrl(item.url);
    var thumbUrl = safeUrl(item.thumbnailUrl, { image: true });
    var thumb;
    if (thumbUrl) {
      thumb = '<div class="video-frame">' +
        imageFrame(thumbUrl, item.title || 'Thumbnail video', 'video-thumb') +
        '<span class="play-badge" aria-hidden="true">' + icon('play') + '</span>' +
        '</div>';
    } else {
      thumb = '<div class="video-frame"><div class="video-thumb video-thumb-empty" aria-hidden="true">' + icon('play') + '</div></div>';
    }
    var badges = '';
    if (trimText(item.category)) badges += '<span class="badge badge-accent">' + esc(item.category) + '</span>';
    if (trimText(item.year)) badges += '<span class="badge badge-past">' + esc(item.year) + '</span>';
    return '<article class="card video-card">' +
      thumb +
      '<div class="video-body">' +
        '<h3 class="video-title">' + esc(item.title || 'Video') + '</h3>' +
        (badges ? '<div class="video-tags">' + badges + '</div>' : '') +
        (url ? '<a class="btn btn-sm btn-primary video-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + icon('play') + 'Tonton Video</a>' : '') +
      '</div>' +
      '</article>';
  }

  function memberCard(item) {
    var photoUrl = safeUrl(item.photoUrl, { image: true });
    var link = safeUrl(item.profileUrl);
    var initial = trimText(item.name).charAt(0).toUpperCase() || '?'; 
    var media = photoUrl
      ? imageFrame(photoUrl, item.name || 'Foto anggota', 'member-photo')
      : '<div class="member-photo photo-placeholder" aria-hidden="true">' + esc(initial) + '</div>';
    return '<article class="card member-card">' +
      media +
      '<div class="member-body">' +
        '<h3 class="member-name">' + esc(item.name || 'Anggota') + '</h3>' +
        (trimText(item.role) ? '<p class="member-role">' + esc(item.role) + '</p>' : '') +
        (link ? '<a class="member-link" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">Lihat profil ' + icon('arrow') + '</a>' : '') +
      '</div>' +
      '</article>';
  }

  function infoRow(label, value) {
    return '<div class="info-row"><dt class="info-label">' + esc(label) + '</dt><dd class="info-value">' + esc(value) + '</dd></div>';
  }

  /* ---------- Home page ---------- */

  function initHome(data) {
    var hero = $('[data-hero]');
    if (!hero) return;
    var identity = data.identity;
    var brand = trimText(identity.name) || BRAND_FALLBACK;

    var titleEl = $('[data-hero-title]', hero);
    if (titleEl) titleEl.textContent = brand;

    var taglineEl = $('[data-hero-tagline]', hero);
    var tagline = trimText(identity.tagline);
    if (taglineEl) {
      taglineEl.textContent = tagline || 'Belum ada tagline yang ditambahkan.';
      taglineEl.classList.toggle('is-empty', !tagline);
    }

    var logoBox = $('[data-hero-logo]', hero);
    var logoUrl = safeUrl(identity.logoUrl, { image: true });
    if (logoBox && logoUrl) {
      logoBox.innerHTML = '<span class="img-fallback">Logo tidak dapat dimuat</span>' +
        '<img src="' + esc(logoUrl) + '" alt="Logo ' + esc(brand) + '" onerror="this.parentElement.classList.add(\'is-broken\')">';
      logoBox.hidden = false;
    }

    var mediaBox = $('[data-hero-media]', hero);
    var heroUrl = safeUrl(identity.heroImageUrl, { image: true });
    if (mediaBox && heroUrl) {
      mediaBox.innerHTML = '<div class="img-frame hero-frame">' +
        '<span class="img-fallback">Gambar tidak dapat dimuat</span>' +
        '<img src="' + esc(heroUrl) + '" alt="Foto panggung ' + esc(brand) + '" onerror="this.parentElement.classList.add(\'is-broken\')">' +
        '</div>';
      mediaBox.hidden = false;
      hero.classList.add('has-media');
    }

    var statsSection = $('[data-stats-section]');
    var statsGrid = $('[data-stats-grid]');
    var stats = (identity.stats || []).filter(function (st) { return trimText(st.value) || trimText(st.label); });
    if (statsSection && statsGrid && stats.length) {
      statsGrid.innerHTML = stats.map(function (st) {
        return '<div class="card stat-card">' +
          '<p class="stat-value">' + esc(st.value) + '</p>' +
          '<p class="stat-label">' + esc(st.label) + '</p>' +
          '</div>';
      }).join('');
      statsSection.hidden = false;
    }

    var eventsBox = $('[data-home-events]');
    if (eventsBox) {
      var latest = sortEvents(data.events).slice(0, 3);
      eventsBox.innerHTML = latest.length
        ? latest.map(eventCard).join('')
        : emptyState('Belum ada event yang ditambahkan.');
    }
  }

  /* ---------- Profile page ---------- */

  function initProfile(data) {
    var bioEl = $('[data-profile-bio]');
    if (!bioEl) return;
    var identity = data.identity;

    var bio = trimText(identity.bio);
    bioEl.innerHTML = bio
      ? bio.split(/\n+/).map(function (p) { return p.trim(); }).filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('')
      : emptyState('Belum ada bio atau cerita yang ditambahkan.', true);

    var infoEl = $('[data-profile-info]');
    if (infoEl) {
      var rows = '';
      if (trimText(identity.genre)) rows += infoRow('Genre / Gaya Tampilan', identity.genre);
      if (trimText(identity.affiliation)) rows += infoRow('Afiliasi', identity.affiliation);
      infoEl.innerHTML = rows || emptyState('Belum ada informasi genre atau afiliasi yang ditambahkan.', true);
    }

    var membersEl = $('[data-profile-members]');
    if (membersEl) {
      membersEl.innerHTML = data.members.length
        ? data.members.map(memberCard).join('')
        : emptyState('Belum ada anggota lineup yang ditambahkan.');
    }
  }

  /* ---------- Portfolio page ---------- */

  function initPortfolio(data) {
    var videosEl = $('[data-video-list]');
    if (!videosEl) return;

    videosEl.innerHTML = data.videos.length
      ? data.videos.map(videoCard).join('')
      : emptyState('Belum ada video atau showreel yang ditambahkan.');

    var eventsEl = $('[data-event-list]');
    if (eventsEl) {
      eventsEl.innerHTML = data.events.length
        ? sortEvents(data.events).map(eventCard).join('')
        : emptyState('Belum ada event yang ditambahkan.');
    }
  }

  /* ---------- Gallery page + lightbox ---------- */

  function initGallery(data) {
    var grid = $('[data-gallery-grid]');
    if (!grid) return;
    var filterBar = $('[data-gallery-filters]');
    var lightbox = $('[data-lightbox]');
    var media = $('[data-lightbox-media]', lightbox);
    var captionEl = $('[data-lightbox-caption]', lightbox);
    var countEl = $('[data-lightbox-count]', lightbox);
    var prevBtn = $('[data-lightbox-prev]', lightbox);
    var nextBtn = $('[data-lightbox-next]', lightbox);
    var closeBtn = $('[data-lightbox-close]', lightbox);

    var photos = data.gallery;
    var activeCategory = 'Semua';
    var visible = photos.slice();
    var currentIndex = 0;
    var lastTrigger = null;

    function categories() {
      var out = [];
      photos.forEach(function (p) {
        var c = trimText(p.category);
        if (c && out.indexOf(c) === -1) out.push(c);
      });
      return out;
    }

    function renderFilters() {
      if (!filterBar) return;
      var cats = categories();
      if (!cats.length) {
        filterBar.hidden = true;
        filterBar.innerHTML = '';
        return;
      }
      var chips = ['Semua'].concat(cats);
      filterBar.hidden = false;
      filterBar.innerHTML = chips.map(function (c) {
        var active = c === activeCategory;
        return '<button type="button" class="filter-chip' + (active ? ' is-active' : '') + '" data-filter="' + esc(c) + '" aria-pressed="' + active + '">' + esc(c) + '</button>';
      }).join('');
    }

    function renderGrid() {
      if (!photos.length) {
        grid.innerHTML = emptyState('Belum ada foto yang ditambahkan.');
        return;
      }
      visible = activeCategory === 'Semua'
        ? photos.slice()
        : photos.filter(function (p) { return trimText(p.category) === activeCategory; });
      grid.innerHTML = visible.map(function (p, i) {
        var url = safeUrl(p.imageUrl, { image: true });
        var caption = trimText(p.caption);
        var tag = trimText(p.category);
        return '<button type="button" class="gallery-item" data-gallery-index="' + i + '" aria-label="Buka foto ' + (i + 1) + ' di pratinjau">' +
          imageFrame(url, caption || 'Foto galeri', 'gallery-frame') +
          (tag ? '<span class="gallery-tag">' + esc(tag) + '</span>' : '') +
          (caption ? '<span class="gallery-caption"><span class="gallery-caption-text">' + esc(caption) + '</span></span>' : '') +
          '</button>';
      }).join('');
    }

    function updateLightbox() {
      var item = visible[currentIndex];
      if (!item) return;
      var url = safeUrl(item.imageUrl, { image: true });
      media.classList.remove('is-broken');
      media.innerHTML = '<span class="img-fallback">Gambar tidak dapat dimuat</span>' +
        '<img src="' + esc(url) + '" alt="' + esc(item.caption || 'Foto galeri') + '" onerror="this.parentElement.classList.add(\'is-broken\')">';
      captionEl.textContent = trimText(item.caption);
      captionEl.hidden = !trimText(item.caption);
      countEl.textContent = (currentIndex + 1) + ' / ' + visible.length;
      var multi = visible.length > 1;
      prevBtn.hidden = !multi;
      nextBtn.hidden = !multi;
    }

    function openLightbox(index, trigger) {
      currentIndex = index;
      lastTrigger = trigger || null;
      updateLightbox();
      lightbox.hidden = false;
      document.body.classList.add('lightbox-open');
      closeBtn.focus();
    }

    function closeLightbox() {
      lightbox.hidden = true;
      document.body.classList.remove('lightbox-open');
      if (lastTrigger && document.body.contains(lastTrigger)) lastTrigger.focus();
      lastTrigger = null;
    }

    function step(dir) {
      if (visible.length < 2) return;
      currentIndex = (currentIndex + dir + visible.length) % visible.length;
      updateLightbox();
    }

    if (closeBtn && prevBtn && nextBtn) {
      closeBtn.innerHTML = icon('close');
      prevBtn.innerHTML = icon('prev');
      nextBtn.innerHTML = icon('next');
    }

    grid.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-gallery-index]');
      if (!btn) return;
      openLightbox(Number(btn.dataset.galleryIndex), btn);
    });

    if (filterBar) {
      filterBar.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-filter]');
        if (!chip) return;
        activeCategory = chip.dataset.filter;
        renderFilters();
        renderGrid();
      });
    }

    if (lightbox && closeBtn && prevBtn && nextBtn) {
      closeBtn.addEventListener('click', closeLightbox);
      prevBtn.addEventListener('click', function () { step(-1); });
      nextBtn.addEventListener('click', function () { step(1); });
      lightbox.addEventListener('click', function (e) {
        if (e.target === lightbox) closeLightbox();
      });
      document.addEventListener('keydown', function (e) {
        if (lightbox.hidden) return;
        if (e.key === 'Escape') closeLightbox();
        else if (e.key === 'ArrowLeft') step(-1);
        else if (e.key === 'ArrowRight') step(1);
      });
    }

    renderFilters();
    renderGrid();
  }

  /* ---------- Booking page ---------- */

  function contactCard(label, value, href, iconName, action) {
    return '<div class="contact-card">' +
      '<span class="contact-icon" aria-hidden="true">' + icon(iconName) + '</span>' +
      '<div class="contact-body">' +
        '<p class="contact-label">' + esc(label) + '</p>' +
        '<p class="contact-value">' + esc(value) + '</p>' +
      '</div>' +
      (href ? '<a class="btn btn-sm btn-ghost contact-action" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(action) + icon('arrow') + '</a>' : '') +
      '</div>';
  }

  function initBooking(data) {
    var riderBox = $('[data-rider]');
    if (!riderBox) return;
    var booking = data.booking;

    /* Technical rider */
    var rider = booking.rider;
    var rows = [
      { label: 'Durasi Tampil', value: rider.duration, wide: false },
      { label: 'Kebutuhan Audio', value: rider.audio, wide: false },
      { label: 'Kebutuhan Panggung', value: rider.stage, wide: false },
      { label: 'Catatan', value: rider.notes, wide: true }
    ].filter(function (r) { return trimText(r.value); });
    riderBox.innerHTML = rows.length
      ? '<dl class="rider-grid">' + rows.map(function (r) {
          return '<div class="rider-item' + (r.wide ? ' rider-item-wide' : '') + '"><dt>' + esc(r.label) + '</dt><dd>' + esc(r.value) + '</dd></div>';
        }).join('') + '</dl>'
      : emptyState('Belum ada informasi teknis panggung yang ditambahkan.', true);

    /* Contact & social links */
    var contactsBox = $('[data-contacts]');
    if (contactsBox) {
      var cards = [];
      var waRaw = trimText(booking.whatsapp);
      var emailRaw = trimText(booking.email);

      if (waRaw) {
        var waHref = '';
        if (/^https?:\/\//i.test(waRaw)) {
          waHref = safeUrl(waRaw);
        } else {
          var digits = waRaw.replace(/[^\d+]/g, '').replace(/^\+/, '');
          if (digits.charAt(0) === '0') digits = '62' + digits.slice(1);
          if (digits) waHref = 'https://wa.me/' + digits;
        }
        cards.push(contactCard('WhatsApp', waRaw, waHref, 'chat', 'Chat WhatsApp'));
      }
      if (emailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
        cards.push(contactCard('Email', emailRaw, 'mailto:' + emailRaw, 'mail', 'Kirim Email'));
      }

      var socialsHtml = booking.socials.map(function (s) {
        var href = safeUrl(s.url);
        if (!href) return '';
        return '<a class="social-link" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(trimText(s.label) || 'Tautan') + icon('arrow') + '</a>';
      }).filter(Boolean).join('');

      if (!cards.length && !socialsHtml) {
        contactsBox.innerHTML = emptyState('Belum ada kontak atau tautan sosial yang ditambahkan.', true);
      } else {
        contactsBox.innerHTML =
          (cards.length ? '<div class="contact-grid">' + cards.join('') + '</div>' : '') +
          (socialsHtml ? '<div class="social-list">' + socialsHtml + '</div>' : '');
      }
    }

    /* FAQ */
    var faqBox = $('[data-faq-list]');
    if (faqBox) {
      faqBox.innerHTML = booking.faqs.length
        ? booking.faqs.map(function (f) {
            var answer = esc(f.answer).replace(/\n/g, '<br>');
            return '<details class="faq-item">' +
              '<summary><span>' + esc(f.question || 'Pertanyaan') + '</span><span class="faq-icon" aria-hidden="true">' + icon('plus') + '</span></summary>' +
              '<div class="faq-answer"><p>' + answer + '</p></div>' +
              '</details>';
          }).join('')
        : emptyState('Belum ada FAQ yang ditambahkan.');
    }
  }

  /* ---------- Login page ---------- */

  function initLogin() {
    if (isAuthed()) {
      window.location.replace('admin.html');
      return;
    }
    var form = $('#loginForm');
    if (!form) return;
    var errorEl = form.querySelector('[data-login-error]');
    var usernameInput = form.querySelector('#loginUsername');
    var passwordInput = form.querySelector('#loginPassword');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var username = usernameInput.value.trim();
      var password = passwordInput.value;
      if (username === OWNER_USERNAME && password === OWNER_PASSWORD) {
        errorEl.hidden = true;
        errorEl.textContent = '';
        setAuthed(true);
        window.location.replace('admin.html');
      } else {
        errorEl.textContent = 'Username atau password salah. Periksa kembali lalu coba lagi.';
        errorEl.hidden = false;
        passwordInput.value = '';
        passwordInput.focus();
      }
    });
  }

  /* ---------- Admin dashboard ---------- */

  function initAdmin() {
    if (!isAuthed()) {
      window.location.replace('login.html');
      return;
    }
    document.documentElement.classList.remove('auth-locked');

    var data = loadData();

    /* --- Tabs --- */
    var tabs = $all('[data-tab]');
    var panels = $all('[data-panel]');

    function activateTab(key) {
      var target = panels.some(function (p) { return p.dataset.panel === key; }) ? key : 'identity';
      tabs.forEach(function (t) {
        var on = t.dataset.tab === target;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-pressed', String(on));
      });
      panels.forEach(function (p) { p.hidden = p.dataset.panel !== target; });
      // Keep the active tab visible in the horizontal tab strip on small screens.
      var activeTab = tabs.filter(function (t) { return t.dataset.tab === target; })[0];
      var tabStrip = activeTab && activeTab.parentElement;
      if (tabStrip && tabStrip.scrollWidth > tabStrip.clientWidth) {
        var stripRect = tabStrip.getBoundingClientRect();
        var tabRect = activeTab.getBoundingClientRect();
        tabStrip.scrollLeft += (tabRect.left - stripRect.left) - 12;
      }
      try { history.replaceState(null, '', '#' + target); } catch (err) { /* ignore */ }
    }

    tabs.forEach(function (t) {
      t.addEventListener('click', function () { activateTab(t.dataset.tab); });
    });
    activateTab((window.location.hash || '').replace('#', '') || 'identity');

    /* --- Toast --- */
    var toastTimer = null;
    function toast(message, isError) {
      var node = $('.toast');
      if (!node) {
        node = document.createElement('div');
        node.className = 'toast';
        node.setAttribute('role', 'status');
        document.body.appendChild(node);
      }
      node.textContent = message;
      node.classList.toggle('is-error', !!isError);
      node.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { node.classList.remove('is-visible'); }, 2800);
    }

    function persist(message) {
      if (!saveData(data)) {
        toast('Gagal menyimpan. Penyimpanan browser tidak tersedia.', true);
        return false;
      }
      applyBrand(data);
      if (message) toast(message);
      return true;
    }

    /* --- Form helpers --- */
    function collectFields(form) {
      var out = {};
      $all('[data-field]', form).forEach(function (input) {
        out[input.dataset.field] = trimText(input.value);
      });
      return out;
    }

    function showFormError(form, message) {
      var el = form.querySelector('[data-form-error]');
      if (!el) return;
      el.textContent = message || '';
      el.hidden = !message;
    }

    function urlError(value, image) {
      if (!trimText(value)) return '';
      return safeUrl(value, { image: !!image }) ? '' : 'Tautan tidak valid. Gunakan alamat yang diawali http:// atau https://.';
    }

    /* --- Live image previews --- */
    function updatePreview(input) {
      var box = document.getElementById(input.dataset.preview);
      if (!box) return;
      var img = box.querySelector('img');
      var wasBroken = box.classList.contains('is-broken');
      box.classList.remove('is-broken');
      var url = safeUrl(input.value, { image: true });
      if (!url) {
        box.hidden = true;
        img.removeAttribute('src');
        return;
      }
      if (wasBroken || img.getAttribute('src') !== url) img.src = url;
      box.hidden = false;
    }

    function updatePreviews(root) {
      $all('input[data-preview]', root || document).forEach(updatePreview);
    }

    function bindPreviews(root) {
      $all('input[data-preview]', root || document).forEach(function (input) {
        input.addEventListener('input', function () { updatePreview(input); });
      });
      updatePreviews(root);
    }

    function fillForm(form, values) {
      $all('[data-field]', form).forEach(function (input) {
        var value = values[input.dataset.field];
        input.value = value == null ? '' : String(value);
      });
      updatePreviews(form);
    }

    /* --- Identity & media form --- */
    var identityForm = $('#identityForm');
    var statRows = $('#statRows');

    function statRowHtml(stat) {
      stat = stat || {};
      return '<div class="stat-row" data-stat-row>' +
        '<input type="text" data-stat="value" placeholder="Nilai (contoh: 25+)" aria-label="Nilai statistik" maxlength="24" value="' + esc(stat.value || '') + '">' +
        '<input type="text" data-stat="label" placeholder="Label (contoh: Penampilan)" aria-label="Label statistik" maxlength="60" value="' + esc(stat.label || '') + '">' +
        '<button type="button" class="btn-icon" data-remove-stat aria-label="Hapus baris statistik">' + icon('close') + '</button>' +
        '</div>';
    }

    function renderStats() {
      if (!statRows) return;
      var stats = data.identity.stats || [];
      statRows.innerHTML = stats.length
        ? stats.map(statRowHtml).join('')
        : '<p class="field-hint" data-stats-empty>Belum ada statistik. Klik "Tambah Statistik" untuk menambahkan.</p>';
    }

    function collectStats() {
      if (!statRows) return [];
      return $all('[data-stat-row]', statRows).map(function (row) {
        return {
          value: trimText(row.querySelector('[data-stat="value"]').value),
          label: trimText(row.querySelector('[data-stat="label"]').value)
        };
      }).filter(function (st) { return st.value || st.label; });
    }

    if (identityForm) {
      var addStatBtn = $('[data-add-stat]', identityForm);
      if (addStatBtn && statRows) {
        addStatBtn.addEventListener('click', function () {
          var hint = $('[data-stats-empty]', statRows);
          if (hint) hint.remove();
          statRows.insertAdjacentHTML('beforeend', statRowHtml({}));
          var rows = $all('[data-stat-row]', statRows);
          var last = rows[rows.length - 1];
          if (last) last.querySelector('[data-stat="value"]').focus();
        });
      }
      if (statRows) {
        statRows.addEventListener('click', function (e) {
          var removeBtn = e.target.closest('[data-remove-stat]');
          if (!removeBtn) return;
          var row = removeBtn.closest('[data-stat-row]');
          if (row) row.remove();
          if (!$all('[data-stat-row]', statRows).length) renderStats();
        });
      }
      identityForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var values = collectFields(identityForm);
        var err = urlError(values.logoUrl, true) || urlError(values.heroImageUrl, true);
        showFormError(identityForm, err);
        if (err) return;
        data.identity = {
          name: values.name, tagline: values.tagline, logoUrl: values.logoUrl, heroImageUrl: values.heroImageUrl,
          genre: values.genre, affiliation: values.affiliation, bio: values.bio,
          stats: collectStats()
        };
        persist('Identitas & media disimpan.');
      });
    }

    /* --- Collection list items --- */
    function adminItem(opts) {
      var thumb = opts.thumbUrl
        ? imageFrame(opts.thumbUrl, opts.title || 'Gambar', 'thumb')
        : '<span class="thumb thumb-placeholder" aria-hidden="true">' + icon(opts.thumbIcon || 'sparkle') + '</span>';
      return '<li class="admin-item">' +
        thumb +
        '<div class="admin-item-body">' +
          '<p class="admin-item-title">' + esc(opts.title) + '</p>' +
          (opts.meta ? '<p class="admin-item-meta">' + esc(opts.meta) + '</p>' : '') +
          (opts.badges ? '<div class="admin-item-badges">' + opts.badges + '</div>' : '') +
        '</div>' +
        '<div class="admin-item-actions">' +
          '<button type="button" class="btn btn-sm btn-ghost" data-action="edit" data-id="' + esc(opts.id) + '">' + icon('edit') + 'Edit</button>' +
          '<button type="button" class="btn btn-sm btn-danger-ghost" data-action="delete" data-id="' + esc(opts.id) + '">' + icon('trash') + 'Hapus</button>' +
        '</div>' +
        '</li>';
    }

    /* --- Generic add / edit / delete binding for one collection --- */
    function bindCollection(cfg) {
      var form = document.getElementById(cfg.formId);
      var list = document.getElementById(cfg.listId);
      if (!form || !list) return null;
      var formTitle = form.querySelector('[data-form-title]');
      var submitLabel = form.querySelector('[data-submit-label]');
      var cancelBtn = form.querySelector('[data-cancel-edit]');
      var editingId = null;

      // Supports both top-level keys ('members') and nested keys ('booking.faqs').
      function getItems() {
        var value = cfg.key.split('.').reduce(function (obj, part) { return obj ? obj[part] : undefined; }, data);
        return Array.isArray(value) ? value : [];
      }
      function setItems(next) {
        var parts = cfg.key.split('.');
        var parent = parts.slice(0, -1).reduce(function (obj, part) { return obj[part]; }, data);
        parent[parts[parts.length - 1]] = next;
      }

      function resetForm() {
        editingId = null;
        form.reset();
        updatePreviews(form);
        showFormError(form, '');
        if (formTitle) formTitle.textContent = cfg.addLabel;
        if (submitLabel) submitLabel.textContent = cfg.addLabel;
        if (cancelBtn) cancelBtn.hidden = true;
      }

      function renderList() {
        var items = getItems();
        list.innerHTML = items.length
          ? items.map(cfg.renderItem).join('')
          : '<li class="admin-empty">' + esc(cfg.emptyText || EMPTY_TEXT) + '</li>';
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var values = collectFields(form);
        var error = cfg.validate ? cfg.validate(values) : '';
        showFormError(form, error);
        if (error) return;
        if (editingId) {
          var current = getItems();
          var idx = current.findIndex(function (it) { return it.id === editingId; });
          if (idx !== -1) current[idx] = Object.assign({}, current[idx], values);
          setItems(current);
          if (persist(cfg.itemName + ' diperbarui.')) {
            renderList();
            resetForm();
          }
        } else {
          var item = Object.assign({ id: uid(cfg.idPrefix) }, values);
          var next = getItems();
          next.push(item);
          setItems(next);
          if (persist(cfg.itemName + ' ditambahkan.')) {
            renderList();
            resetForm();
          }
        }
      });

      if (cancelBtn) cancelBtn.addEventListener('click', resetForm);

      list.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var id = btn.dataset.id;
        var item = getItems().find(function (it) { return it.id === id; });
        if (!item) return;

        if (btn.dataset.action === 'edit') {
          editingId = id;
          fillForm(form, item);
          if (formTitle) formTitle.textContent = cfg.editLabel;
          if (submitLabel) submitLabel.textContent = 'Simpan Perubahan';
          if (cancelBtn) cancelBtn.hidden = false;
          showFormError(form, '');
          form.scrollIntoView({ behavior: 'smooth', block: 'start' });
          var first = form.querySelector('[data-field]');
          if (first) first.focus({ preventScroll: true });
        } else if (btn.dataset.action === 'delete') {
          if (!window.confirm('Hapus ' + cfg.itemName.toLowerCase() + ' ini? Tindakan ini tidak dapat dibatalkan.')) return;
          setItems(getItems().filter(function (it) { return it.id !== id; }));
          if (editingId === id) resetForm();
          if (persist(cfg.itemName + ' dihapus.')) renderList();
        }
      });

      return { resetForm: resetForm, renderList: renderList };
    }

    var collections = {};

    /* Lineup / members */
    collections.members = bindCollection({
      key: 'members', formId: 'memberForm', listId: 'memberList', itemName: 'Anggota', idPrefix: 'member',
      addLabel: 'Tambah Anggota', editLabel: 'Edit Anggota',
      emptyText: 'Belum ada anggota lineup yang ditambahkan.',
      validate: function (v) {
        if (!v.name) return 'Nama anggota wajib diisi.';
        return urlError(v.photoUrl, true) || urlError(v.profileUrl, false);
      },
      renderItem: function (item) {
        return adminItem({
          id: item.id,
          thumbUrl: safeUrl(item.photoUrl, { image: true }),
          thumbIcon: 'user',
          title: item.name || 'Tanpa nama',
          meta: [trimText(item.role), trimText(item.profileUrl) ? 'Tautan profil tersedia' : ''].filter(Boolean).join(' · ') || 'Belum ada peran',
          badges: ''
        });
      }
    });

    /* Showreel videos */
    collections.videos = bindCollection({
      key: 'videos', formId: 'videoForm', listId: 'videoList', itemName: 'Video', idPrefix: 'video',
      addLabel: 'Tambah Video', editLabel: 'Edit Video',
      emptyText: 'Belum ada video atau showreel yang ditambahkan.',
      validate: function (v) {
        if (!v.title) return 'Judul video wajib diisi.';
        return urlError(v.url, false) || urlError(v.thumbnailUrl, true);
      },
      renderItem: function (item) {
        var badges = '';
        if (trimText(item.category)) badges += '<span class="badge badge-accent">' + esc(item.category) + '</span>';
        if (trimText(item.year)) badges += '<span class="badge badge-past">' + esc(item.year) + '</span>';
        return adminItem({
          id: item.id,
          thumbUrl: safeUrl(item.thumbnailUrl, { image: true }),
          thumbIcon: 'play',
          title: item.title || 'Tanpa judul',
          meta: safeUrl(item.url) ? 'Tautan video tersedia' : 'Belum ada tautan video',
          badges: badges
        });
      }
    });

    /* Events */
    collections.events = bindCollection({
      key: 'events', formId: 'eventForm', listId: 'eventList', itemName: 'Event', idPrefix: 'event',
      addLabel: 'Tambah Event', editLabel: 'Edit Event',
      emptyText: 'Belum ada event yang ditambahkan.',
      validate: function (v) {
        if (!v.name) return 'Nama event wajib diisi.';
        return urlError(v.url, false);
      },
      renderItem: function (item) {
        var dt = parseDate(item.date);
        var isPast = item.status === 'past';
        return adminItem({
          id: item.id,
          thumbUrl: '',
          thumbIcon: 'calendar',
          title: item.name || 'Tanpa nama',
          meta: [dt ? formatDate(item.date) : 'Belum ada tanggal', trimText(item.location)].filter(Boolean).join(' · '),
          badges: '<span class="badge ' + (isPast ? 'badge-past' : 'badge-upcoming') + '">' + (isPast ? 'Selesai' : 'Akan datang') + '</span>'
        });
      }
    });

    /* Gallery photos */
    collections.gallery = bindCollection({
      key: 'gallery', formId: 'galleryForm', listId: 'galleryList', itemName: 'Foto', idPrefix: 'photo',
      addLabel: 'Tambah Foto', editLabel: 'Edit Foto',
      emptyText: 'Belum ada foto yang ditambahkan.',
      validate: function (v) {
        if (!v.imageUrl) return 'URL foto wajib diisi.';
        return urlError(v.imageUrl, true);
      },
      renderItem: function (item) {
        return adminItem({
          id: item.id,
          thumbUrl: safeUrl(item.imageUrl, { image: true }),
          thumbIcon: 'sparkle',
          title: item.caption || 'Tanpa keterangan',
          meta: trimText(item.category) || 'Tanpa kategori',
          badges: ''
        });
      }
    });

    /* Social links */
    collections.socials = bindCollection({
      key: 'booking.socials', formId: 'socialForm', listId: 'socialList', itemName: 'Tautan', idPrefix: 'social',
      addLabel: 'Tambah Tautan', editLabel: 'Edit Tautan',
      emptyText: 'Belum ada tautan sosial yang ditambahkan.',
      validate: function (v) {
        if (!v.label) return 'Label tautan wajib diisi.';
        if (!v.url) return 'URL tautan wajib diisi.';
        return urlError(v.url, false);
      },
      renderItem: function (item) {
        return adminItem({
          id: item.id,
          thumbUrl: '',
          thumbIcon: 'link',
          title: item.label || 'Tanpa label',
          meta: item.url || '',
          badges: ''
        });
      }
    });

    /* FAQ items */
    collections.faqs = bindCollection({
      key: 'booking.faqs', formId: 'faqForm', listId: 'faqList', itemName: 'FAQ', idPrefix: 'faq',
      addLabel: 'Tambah FAQ', editLabel: 'Edit FAQ',
      emptyText: 'Belum ada FAQ yang ditambahkan.',
      validate: function (v) {
        if (!v.question) return 'Pertanyaan wajib diisi.';
        if (!v.answer) return 'Jawaban wajib diisi.';
        return '';
      },
      renderItem: function (item) {
        return adminItem({
          id: item.id,
          thumbUrl: '',
          thumbIcon: 'plus',
          title: item.question || 'Tanpa pertanyaan',
          meta: item.answer || '',
          badges: ''
        });
      }
    });

    /* --- Booking & contact form (rider + direct contact) --- */
    var bookingForm = $('#bookingForm');
    if (bookingForm) {
      bookingForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = collectFields(bookingForm);
        var err = '';
        if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) {
          err = 'Format email tidak valid. Contoh: nama@domain.com';
        } else if (v.whatsapp && /^https?:\/\//i.test(v.whatsapp) && !safeUrl(v.whatsapp)) {
          err = 'Tautan WhatsApp tidak valid. Gunakan nomor atau alamat yang diawali http:// atau https://.';
        }
        showFormError(bookingForm, err);
        if (err) return;
        data.booking.rider = { duration: v.duration, audio: v.audio, stage: v.stage, notes: v.notes };
        data.booking.whatsapp = v.whatsapp;
        data.booking.email = v.email;
        persist('Info booking & kontak disimpan.');
      });
    }

    /* --- Backup, import, logout --- */
    function exportJson() {
      var current = loadData();
      var blob = new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'wonderland-project-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      toast('Backup JSON berhasil diunduh.');
    }

    var exportBtn = $('[data-export]');
    if (exportBtn) exportBtn.addEventListener('click', exportJson);

    var importTrigger = $('[data-import-trigger]');
    var importFile = $('#importFile');
    if (importTrigger && importFile) {
      importTrigger.addEventListener('click', function () { importFile.click(); });
      importFile.addEventListener('change', function () {
        var file = importFile.files && importFile.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          var parsed = null;
          try { parsed = JSON.parse(String(reader.result)); } catch (err) { parsed = null; }
          var knownKeys = ['identity', 'members', 'videos', 'events', 'gallery', 'booking'];
          var valid = isObject(parsed) && knownKeys.some(function (k) { return Object.prototype.hasOwnProperty.call(parsed, k); });
          if (!valid) {
            toast('File tidak valid. Gunakan file backup JSON dari situs ini.', true);
            importFile.value = '';
            return;
          }
          if (!window.confirm('Impor data akan mengganti seluruh konten saat ini dengan isi file backup. Lanjutkan?')) {
            importFile.value = '';
            return;
          }
          data = normalizeData(parsed);
          if (persist('Data berhasil diimpor.')) renderAll();
          importFile.value = '';
        };
        reader.onerror = function () {
          toast('Gagal membaca file. Coba lagi.', true);
          importFile.value = '';
        };
        reader.readAsText(file);
      });
    }

    $all('[data-logout]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setAuthed(false);
        window.location.href = 'login.html';
      });
    });

    /* --- Fill every field and list from the current data --- */
    function renderAll() {
      if (identityForm) {
        fillForm(identityForm, data.identity);
        renderStats();
        showFormError(identityForm, '');
      }
      if (bookingForm) {
        fillForm(bookingForm, {
          duration: data.booking.rider.duration,
          audio: data.booking.rider.audio,
          stage: data.booking.rider.stage,
          notes: data.booking.rider.notes,
          whatsapp: data.booking.whatsapp,
          email: data.booking.email
        });
        showFormError(bookingForm, '');
      }
      Object.keys(collections).forEach(function (key) {
        var c = collections[key];
        if (!c) return;
        c.resetForm();
        c.renderList();
      });
    }

    bindPreviews(document);
    renderAll();
  }

  /* ---------- Boot ---------- */

  var bootData = loadData();
  applyBrand(bootData);
  initNav();

  var page = document.body ? document.body.dataset.page : '';
  if (page === 'home') initHome(bootData);
  else if (page === 'profile') initProfile(bootData);
  else if (page === 'portfolio') initPortfolio(bootData);
  else if (page === 'gallery') initGallery(bootData);
  else if (page === 'booking') initBooking(bootData);
  else if (page === 'login') initLogin();
  else if (page === 'admin') initAdmin();
})();
