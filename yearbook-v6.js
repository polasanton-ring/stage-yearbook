(() => {
  'use strict';

  const categories = { concert: '演唱会', musical: '音乐剧' };
  const stateKey = 'stage-yearbook:v1';
  const ticketFields = ['time', 'venue', 'seat', 'price'];
  const galleryKinds = ['concert', 'musical'];
  const byId = id => document.getElementById(id);
  const storageAlert = byId('storage-alert');
  const nickname = byId('nickname');
  const concertVideo = byId('concert-video');
  const concertVideoFile = byId('concert-video-file');
  const concertViews = byId('concert-views');
  const concertViewButtons = [...concertViews.querySelectorAll('[data-concert-view]')];
  const mediaOptions = Object.fromEntries(galleryKinds.map(kind => [kind, {
    container: byId(`${kind}-options`),
    trigger: byId(`${kind}-options-trigger`),
    list: byId(`${kind}-options-list`),
  }]));
  const videoError = byId('video-error');
  const modeButtons = [...document.querySelectorAll('[data-mode]')];
  const calendarPanel = byId('calendar-panel');
  const calendar = byId('calendar-days');
  const yearGrid = byId('calendar-year');
  const viewButtons = [...document.querySelectorAll('[data-calendar-view]')];
  const yearPicker = byId('year-picker');
  const monthPicker = byId('month-picker');
  const monthCaption = byId('month-caption');
  const calendarNote = byId('calendar-note');
  const agendaList = byId('agenda-list');
  const agendaEmpty = byId('agenda-empty');
  const dayDialog = byId('day-dialog');
  const fullPhotoDialog = byId('full-photo-dialog');
  const dayMarkButton = byId('day-mark-button');
  const dayFitButtons = [...document.querySelectorAll('[data-day-fit]')];
  const posterYears = new Map();
  const dayPosters = new Map();
  const dayPhotoQueue = new Map();
  const dayBackupPrefix = 'stage-yearbook-day-posters-backup:';
  const monthFoldPrefix = 'stage-yearbook:month-fold:';
  const temporaryMonthFolds = new Map();
  const monthNames = new Intl.DateTimeFormat('en', { month: 'long' });
  const addShow = byId('add-show');
  const editor = byId('show-editor');
  const nameField = editor.elements.namedItem('showName');
  const dateField = editor.elements.namedItem('showDate');
  const timeField = editor.elements.namedItem('showTime');
  const kindField = editor.elements.namedItem('showKind');
  const venueField = editor.elements.namedItem('showVenue');
  const seatField = editor.elements.namedItem('showSeat');
  const priceField = editor.elements.namedItem('showPrice');
  const notesField = editor.elements.namedItem('showNotes');
  const cropDialog = byId('crop-dialog');
  const cropPreview = byId('crop-preview');
  const cropImage = byId('crop-image');
  const cropVideo = byId('crop-video');
  const cropSeek = byId('crop-seek');
  const cropZoom = byId('crop-zoom');
  const cropX = byId('crop-x');
  const cropY = byId('crop-y');
  const cropError = byId('crop-error');
  const saveCropButton = byId('save-crop');
  const centerCrop = { x: 50, y: 50, zoom: 1 };
  const cropTargets = {
    cover: { image: byId('profile-cover-image'), button: 'crop-profile-cover', title: '裁剪封面照片' },
    concert: { image: byId('cover-image'), button: 'crop-concert-photo', title: '裁剪演唱会照片', fullFrame: true },
    video: { image: concertVideo, button: 'crop-concert-video', title: '裁剪演唱会视频', fullFrame: true },
    musical: { image: byId('musical-image'), button: 'crop-musical-photo', title: '裁剪票根照片' },
  };
  const filterGroup = byId('ticket-filters');
  const filterButtons = [...filterGroup.querySelectorAll('[data-filter]')];
  const list = byId('tickets');
  const ticketTemplate = byId('ticket-template');
  const empty = byId('ticket-empty');
  const galleryViews = {
    concert: { strip: byId('concert-photos'), error: byId('cover-error') },
    musical: { strip: byId('musical-photos'), error: byId('musical-error') },
  };

  function civilDate(year, month, day) {
    const date = new Date(0);
    date.setFullYear(year, month - 1, day);
    date.setHours(12, 0, 0, 0);
    return date;
  }

  function dateKey(date) {
    return [String(date.getFullYear()).padStart(4, '0'), ...[date.getMonth() + 1, date.getDate()]
      .map(number => String(number).padStart(2, '0'))].join('-');
  }

  function isDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    return year > 0 && dateKey(civilDate(year, month, day)) === value;
  }

  function longDate(key) {
    const [year, month, day] = key.split('-').map(Number);
    return `${year}年${month}月${day}日`;
  }

  function isImageSource(value) {
    return typeof value === 'string' && /^data:image\/(?:webp|png|jpeg);base64,/.test(value);
  }

  function isTime(value) {
    return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  }

  function readState() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(stateKey) ?? '{}');
    } catch {
      storageAlert.hidden = false;
    }
    const records = Array.isArray(saved?.records) ? saved.records.filter(record => (
      record && typeof record.id === 'string' && typeof record.name === 'string' && record.name.trim()
      && isDate(record.date) && Object.hasOwn(categories, record.kind)
    )).map(record => ({
      ...record,
      venue: typeof record.venue === 'string' ? record.venue : '',
      seat: typeof record.seat === 'string' ? record.seat : '',
      price: typeof record.price === 'string' ? record.price : '',
      time: isTime(record.time) ? record.time : '',
      notes: typeof record.notes === 'string' ? record.notes : '',
    })) : [];
    const marks = Object.fromEntries(Object.entries(saved?.marks ?? {}).filter(([key, value]) => (
      isDate(key) && (value === 'check' || value === 'circle')
    )));
    const photos = Object.fromEntries(['avatar', 'concert', 'musical', 'cover'].map(key => {
      const value = saved?.photos?.[key];
      return [key, isImageSource(value) ? value : ''];
    }));
    return {
      nickname: typeof saved?.nickname === 'string' ? saved.nickname : '',
      year: Number.isInteger(saved?.year) && saved.year >= 1 && saved.year <= 9999 ? saved.year : new Date().getFullYear(),
      mode: saved?.mode === 'circle' ? 'circle' : 'check',
      records,
      marks,
      photos,
      coverCrop: normalizeCrop(saved?.coverCrop),
    };
  }

  const state = readState();
  const galleries = Object.fromEntries(galleryKinds.map(kind => [kind, legacyGallery(kind)]));
  const galleryQueue = Object.fromEntries(galleryKinds.map(kind => [kind, Promise.resolve()]));
  const today = dateKey(new Date());
  let shownMonth = String(state.year).padStart(4, '0') + today.slice(4, 7);
  let shownView = 'year';
  let selectedDate = '';
  let dialogDate = '';
  let selectedDayPhoto = '';
  let activeFilter = 'all';
  let editingId = '';
  let editorTrigger;
  let concertVideoUrl;
  let concertFraming = { id: '', crop: null };
  let concertView = '';
  let videoSelection = 0;
  let cropEdit;
  let cropDrag;
  let cropObserver;
  let fullPhotoUrl = '';

  function persist() {
    try {
      localStorage.setItem(stateKey, JSON.stringify(state));
      storageAlert.hidden = true;
      return true;
    } catch {
      storageAlert.hidden = false;
      return false;
    }
  }

  function initializeArchive(closePalette) {
    const shell = byId('yearbook');
    const cover = byId('cover-view');
    const archive = byId('archive-view');
    const open = byId('open-archive');
    const paper = byId('emerging-paper');

    function showArchive() {
      if (shell.dataset.opening !== 'true') return;
      delete shell.dataset.opening;
      cover.hidden = true;
      archive.hidden = false;
      window.scrollTo(0, 0);
      byId('summary-title').focus({ preventScroll: true });
    }

    paper.addEventListener('animationend', event => {
      if (event.target === paper && event.animationName === 'paper-drop') showArchive();
    });
    open.addEventListener('click', () => {
      if (open.disabled) return;
      open.disabled = true;
      closePalette(false);
      shell.dataset.opening = 'true';
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        showArchive();
      } else {
        window.setTimeout(showArchive, 1280);
      }
    });
    byId('back-cover').addEventListener('click', () => {
      if (!concertVideo.paused) concertVideo.pause();
      archive.hidden = true;
      cover.hidden = false;
      open.disabled = false;
      window.scrollTo(0, 0);
      open.focus({ preventScroll: true });
    });
  }

  const themeFields = [
    ['background', '桌面背景', '--desktop-bg'],
    ['paper', '档案纸张', '--paper-bg'],
    ['pocket', '收纳纸袋', '--pocket-bg'],
    ['sticker', '复古贴纸', '--sticker-bg'],
    ['ink', '印刷文字', '--ink-color'],
  ];
  const defaultTheme = 'burgundy';
  const palettePresets = {
    burgundy: { background: '#d9cfc7', paper: '#f8f2e6', pocket: '#783f4d', sticker: '#c4ad8f', ink: '#392e2d' },
    midnight: { background: '#cec7bd', paper: '#f3efe6', pocket: '#323d50', sticker: '#b59a68', ink: '#302e2b' },
    botanical: { background: '#dedcd0', paper: '#f6f3e9', pocket: '#87947d', sticker: '#c7a28b', ink: '#41473c' },
    mauve: { background: '#dad4d7', paper: '#f8f3ef', pocket: '#a69ab1', sticker: '#ac797f', ink: '#433b45' },
  };
  const classicPalettes = {
    warm: { paper: '#faf7f0', background: '#e8e3da' },
    mist: { paper: '#82a8c0', background: '#17252e' },
    rose: { paper: '#c896a0', background: '#32252a' },
    sage: { paper: '#95a883', background: '#202b24' },
  };

  function normalizeHex(value) {
    if (typeof value !== 'string' || !/^#?[0-9a-f]{6}$/i.test(value.trim())) return '';
    return '#' + value.trim().replace(/^#/, '').toLowerCase();
  }

  function rgb(hex) {
    return [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16));
  }

  function mixColors(first, second, amount) {
    const end = rgb(second);
    return '#' + rgb(first).map((channel, i) => Math.round(channel * (1 - amount) + end[i] * amount).toString(16).padStart(2, '0')).join('');
  }

  function luminance(hex) {
    const [r, g, b] = rgb(hex).map(channel => {
      const srgb = channel / 255;
      return srgb <= .04045 ? srgb / 12.92 : ((srgb + .055) / 1.055) ** 2.4;
    });
    return .2126 * r + .7152 * g + .0722 * b;
  }

  function contrast(first, second) {
    const a = luminance(first) + .05;
    const b = luminance(second) + .05;
    return Math.max(a, b) / Math.min(a, b);
  }

  function readableColor(preferred, surfaces, minimum = 4.5) {
    const score = color => Math.min(...surfaces.map(surface => contrast(color, surface)));
    if (score(preferred) >= minimum) return preferred;
    const endpoint = score('#000000') >= score('#ffffff') ? '#000000' : '#ffffff';
    for (let step = 1; step < 20; step += 1) {
      const candidate = mixColors(preferred, endpoint, step / 20);
      if (score(candidate) >= minimum) return candidate;
    }
    return endpoint;
  }

  function classicTheme({ paper, background }) {
    if (paper === classicPalettes.warm.paper) {
      return { paper, background, pocket: '#dcd2c1', sticker: '#e5dacb', ink: '#39342e' };
    }
    return {
      background,
      paper: mixColors('#ffffff', paper, .23),
      pocket: mixColors('#e4e1da', paper, .34),
      sticker: mixColors('#f3f1eb', paper, .30),
      ink: '#39342e',
    };
  }

  function readPalette(saved, presets) {
    if (saved?.version === 2) {
      const custom = Object.fromEntries(themeFields.map(([key]) => [key, normalizeHex(saved.custom?.[key])]));
      const validCustom = Object.values(custom).every(Boolean) ? custom : null;
      const selected = Object.hasOwn(presets, saved.selected) || (saved.selected === 'custom' && validCustom)
        ? saved.selected : defaultTheme;
      return { selected, custom: validCustom };
    }

    const paper = normalizeHex(saved?.paper);
    const background = normalizeHex(saved?.background);
    if (paper && background) {
      const name = Object.keys(classicPalettes).find(key =>
        classicPalettes[key].paper === paper && classicPalettes[key].background === background
      );
      if (name) return { selected: name, custom: null };
      return { selected: 'custom', custom: classicTheme({ paper, background }) };
    }
    return { selected: defaultTheme, custom: null };
  }

  function themeStyles({ paper, pocket, sticker, ink: chosenInk }) {
    const ink = readableColor(chosenInk, [paper]);
    const surface = (color, amount) => {
      let shade = mixColors(paper, color, amount);
      while (amount > 0 && contrast(ink, shade) < 4.5) {
        amount = Math.max(0, amount - .05);
        shade = mixColors(paper, color, amount);
      }
      return shade;
    };
    const lifted = contrast(ink, '#ffffff') > contrast(ink, '#000000') ? '#ffffff' : '#000000';
    const raised = surface(lifted, .22);
    const panel = surface(pocket, .055);
    const recess = surface(pocket, .105);
    const folder = surface(pocket, .13);
    const vellum = surface(sticker, .20);
    const stock = surface(pocket, .18);
    const surfaces = [paper, raised, panel, recess, folder, vellum, stock];
    const accent = readableColor(pocket, surfaces);
    const pocketInk = readableColor(ink, [pocket]);
    return {
      '--paper-raised': raised, '--paper-panel': panel, '--paper-recessed': recess,
      '--folder': folder, '--vellum': vellum, '--stock': stock,
      '--ink': ink, '--accent': accent,
      '--pocket-ink': pocketInk,
      '--sticker-ink': readableColor(ink, [sticker]),
      '--button-ink': readableColor(paper, [accent]),
      '--readable-muted': readableColor(mixColors(ink, paper, .22), surfaces),
      '--control-line': readableColor(pocket, surfaces, 3),
      '--ink-faint': readableColor(mixColors(ink, paper, .43), surfaces, 3),
      '--border': mixColors(paper, pocket, .25),
      '--pocket-line': mixColors(pocket, pocketInk, .34),
    };
  }

  function initializePalette() {
    const paletteKey = 'stage-yearbook:palette:v1';
    const root = document.documentElement;
    const panel = byId('palette-panel');
    const toggle = byId('palette-toggle');
    const close = byId('palette-close');
    const save = byId('palette-save');
    const useCustom = byId('palette-use-custom');
    const warning = byId('palette-warning');
    const error = byId('palette-error');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const selectorSwatch = toggle.querySelector('.palette-swatch');
    const presets = { ...palettePresets, ...Object.fromEntries(Object.entries(classicPalettes).map(([name, palette]) => [name, classicTheme(palette)])) };
    const buttons = [...panel.querySelectorAll('[data-theme]')];

    let saved;
    try { saved = JSON.parse(localStorage.getItem(paletteKey) ?? 'null'); }
    catch { /* The default theme stays available when saved data cannot be read. */ }
    let committed = readPalette(saved, presets);
    let draft;

    const current = () => committed.selected === 'custom' ? committed.custom : presets[committed.selected];
    const makeSwatches = (container, palette) => {
      const previous = [...container.children];
      themeFields.forEach(([key], index) => {
        const node = previous[index] ?? container.appendChild(document.createElement('span'));
        node.style.setProperty('--swatch', palette[key]);
      });
    };

    const fields = themeFields.map(([key, name]) => {
      const template = byId('palette-field-template').content.cloneNode(true);
      const label = template.querySelector('label');
      const color = template.querySelector('input[type="color"]');
      const hex = template.querySelector('input[type="text"]');
      color.id = 'palette-' + key;
      hex.id = color.id + '-hex';
      label.htmlFor = color.id;
      label.textContent = name;
      hex.setAttribute('aria-label', name + ' HEX');
      byId('palette-fields').append(template);
      return { key, color, hex };
    });

    function preview() {
      const styles = themeStyles(draft);
      for (const [key, , variable] of themeFields) root.style.setProperty(variable, draft[key]);
      for (const [variable, color] of Object.entries(styles)) root.style.setProperty(variable, color);
      themeColor.content = draft.background;
      warning.hidden = styles['--ink'] === draft.ink;
      makeSwatches(selectorSwatch, draft);
      for (const button of buttons) {
        const palette = presets[button.dataset.theme];
        button.setAttribute('aria-pressed', String(themeFields.every(([key]) => palette[key] === draft[key])));
      }
    }

    function validate() {
      error.hidden = fields.every(({ hex }) => !hex.hasAttribute('aria-invalid'));
      save.disabled = !error.hidden;
    }

    function fill(palette) {
      draft = { ...palette };
      for (const { key, color, hex } of fields) {
        color.value = draft[key];
        hex.value = draft[key].toUpperCase();
        hex.removeAttribute('aria-invalid');
      }
      useCustom.disabled = !committed.custom;
      validate();
      preview();
    }

    function closePanel(returnFocus = true) {
      if (panel.hidden) return;
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      fill(current());
      if (returnFocus) toggle.focus();
    }

    function commit(selected, custom = committed.custom) {
      const palette = selected === 'custom' ? custom : presets[selected];
      try {
        localStorage.setItem(paletteKey, JSON.stringify({
          version: 2, selected, custom,
          paper: classicPalettes[selected]?.paper ?? palette.paper,
          background: palette.background,
        }));
      } catch {
        storageAlert.hidden = false;
        return false;
      }
      committed = { selected, custom };
      fill(palette);
      return true;
    }

    for (const button of buttons) {
      makeSwatches(button.querySelector('.palette-swatch'), presets[button.dataset.theme]);
      button.addEventListener('click', () => commit(button.dataset.theme));
    }

    for (const { key, color, hex } of fields) {
      color.addEventListener('input', () => {
        draft[key] = color.value;
        hex.value = color.value.toUpperCase();
        hex.removeAttribute('aria-invalid');
        validate();
        preview();
      });
      hex.addEventListener('input', () => {
        const value = normalizeHex(hex.value);
        if (value) {
          draft[key] = value;
          color.value = value;
          hex.removeAttribute('aria-invalid');
          preview();
        } else hex.setAttribute('aria-invalid', 'true');
        validate();
      });
      hex.addEventListener('blur', () => {
        if (!hex.hasAttribute('aria-invalid')) hex.value = draft[key].toUpperCase();
      });
    }

    toggle.addEventListener('click', () => {
      if (!panel.hidden) {
        closePanel();
        return;
      }
      panel.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      close.focus();
    });
    close.addEventListener('click', () => closePanel());
    byId('palette-cancel').addEventListener('click', () => closePanel());
    byId('palette-reset').addEventListener('click', () => commit(defaultTheme));
    useCustom.addEventListener('click', () => {
      if (committed.custom) commit('custom');
    });
    save.addEventListener('click', () => {
      if (!save.disabled && commit('custom', { ...draft })) closePanel();
    });
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape') closePanel();
    });

    byId('palette-classic').open = Object.hasOwn(classicPalettes, committed.selected);
    fill(current());
    toggle.hidden = false;
    return closePanel;
  }

  function setPhoto(image, fallback, source) {
    image.hidden = !source;
    fallback.hidden = Boolean(source);
    if (source) image.src = source;
    else image.removeAttribute('src');
  }

  function renderProfile() {
    setPhoto(byId('avatar-image'), byId('avatar-plus'), state.photos.avatar);
    byId('avatar-edit').hidden = !state.photos.avatar;
    byId('avatar-label').textContent = state.photos.avatar ? '更换头像' : '上传头像';
    const cover = cropTargets.cover.image;
    setPhoto(cover, byId('profile-cover-prompt'), state.photos.cover);
    applyCrop(cover, state.coverCrop ?? centerCrop);
    byId('profile-cover-actions').hidden = !state.photos.cover;
    byId('profile-cover-file').setAttribute('aria-label', state.photos.cover ? '更换封面照片' : '上传封面照片');
  }

  function renderConcertMedia() {
    const hasVideo = Boolean(concertVideoUrl);
    const cover = cropTargets.concert.image;
    const photo = currentPhoto('concert');
    const concertSource = photo?.source;
    const hasPhoto = Boolean(concertSource);
    const showPhoto = hasPhoto && (!hasVideo || concertView === 'photo');
    const showVideo = hasVideo && !showPhoto;
    cover.hidden = !showPhoto;
    applyCrop(cover, normalizeCrop(photo?.crop));
    applyCrop(concertVideo, concertFraming.crop);
    if (concertSource) {
      if (cover.getAttribute('src') !== concertSource) cover.src = concertSource;
      if (concertVideo.getAttribute('poster') !== concertSource) concertVideo.poster = concertSource;
    } else {
      cover.removeAttribute('src');
      concertVideo.removeAttribute('poster');
    }
    if (!showVideo && !concertVideo.paused) concertVideo.pause();
    concertVideo.hidden = !showVideo;
    byId('concert-controls').hidden = !showVideo;
    byId('concert-empty').hidden = hasVideo || hasPhoto;
    byId('concert-video-label').hidden = hasVideo;
    concertVideoFile.tabIndex = hasVideo ? -1 : 0;
    mediaOptions.concert.container.hidden = !hasVideo && !hasPhoto;
    if (!hasVideo && !hasPhoto) closeMediaOptions('concert');
    byId('crop-concert-video').hidden = !showVideo;
    byId('replace-concert-video').hidden = !showVideo;
    byId('delete-video').hidden = !showVideo;
    byId('crop-concert-photo').hidden = !showPhoto;
    byId('replace-concert-photo').hidden = !showPhoto;
    byId('concert-replace-file').disabled = !showPhoto;
    byId('delete-concert-photo').hidden = !showPhoto;
    byId('concert-media').dataset.hasVideo = String(hasVideo);
    concertViews.hidden = !hasVideo || !hasPhoto;
    for (const button of concertViewButtons) {
      const active = button.dataset.concertView === 'video' ? showVideo : showPhoto;
      button.setAttribute('aria-pressed', String(active));
    }
  }

  function showConcertView(view) {
    closeMediaOptions('concert');
    concertView = view;
    renderConcertMedia();
  }

  function closeMediaOptions(kind, restoreFocus = false) {
    const { list, trigger } = mediaOptions[kind];
    if (list.hidden) return;
    list.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function renderMedia() {
    renderConcertMedia();
    const musicalImage = cropTargets.musical.image;
    const musicalPhoto = currentPhoto('musical');
    const musicalSource = musicalPhoto?.source;
    musicalImage.hidden = !musicalSource;
    byId('musical-toolbar').hidden = !musicalSource;
    if (!musicalSource) closeMediaOptions('musical');
    applyCrop(musicalImage, normalizeCrop(musicalPhoto?.crop) ?? centerCrop);
    if (musicalSource) {
      if (musicalImage.getAttribute('src') !== musicalSource) musicalImage.src = musicalSource;
    } else {
      musicalImage.removeAttribute('src');
    }
  }

  function browserStore(databaseName, storeName) {
    let connection;
    return async (mode, operation) => {
      if (!connection) {
        connection = new Promise((resolve, reject) => {
          const request = indexedDB.open(databaseName, 1);
          request.onupgradeneeded = () => request.result.createObjectStore(storeName);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        }).catch(error => {
          connection = undefined;
          throw error;
        });
      }
      const database = await connection;
      return new Promise((resolve, reject) => {
        const transaction = database.transaction(storeName, mode);
        const request = operation(transaction.objectStore(storeName));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onerror = transaction.onabort = () => reject(transaction.error ?? request.error);
      });
    };
  }

  const accessDayPhotos = browserStore('stage-yearbook-day-posters', 'days');

  const accessVideo = browserStore('stage-yearbook-media', 'videos');
  const accessGallery = browserStore('stage-yearbook-photo-albums', 'albums');

  function legacyGallery(kind) {
    const source = state.photos[kind];
    const selected = source ? `legacy-${kind}` : '';
    return { photos: source ? [{ id: selected, source }] : [], selected, updatedAt: 0 };
  }

  function normalizeGallery(value, kind) {
    if (!Array.isArray(value?.photos)) return legacyGallery(kind);
    const photos = value.photos.filter(photo => photo && typeof photo.id === 'string' && isImageSource(photo.source));
    const selected = photos.some(photo => photo.id === value.selected) ? value.selected : photos[0]?.id ?? '';
    const updatedAt = Number.isFinite(value.updatedAt) ? value.updatedAt : 0;
    return { photos, selected, updatedAt };
  }

  function cropPosition(value) {
    return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 50;
  }

  function normalizeCrop(crop) {
    if (!crop || typeof crop !== 'object') return null;
    return {
      x: cropPosition(crop.x),
      y: cropPosition(crop.y),
      zoom: Number.isFinite(crop.zoom) ? Math.min(4, Math.max(1, crop.zoom)) : 1,
    };
  }

  function applyCrop(media, crop) {
    media.toggleAttribute('data-cropped', Boolean(crop));
    if (!crop) return;
    media.style.setProperty('--crop-x', `${crop.x}%`);
    media.style.setProperty('--crop-y', `${crop.y}%`);
    media.style.setProperty('--crop-zoom', crop.zoom);
  }

  function galleryBackupKey(kind) {
    return `stage-yearbook-photo-backup:${kind}`;
  }

  function latestGallery(kind, databaseValue) {
    let backup;
    try {
      const raw = localStorage.getItem(galleryBackupKey(kind));
      if (raw) backup = normalizeGallery(JSON.parse(raw), kind);
    } catch {
      // A blocked browser store should not prevent photo previews.
    }
    let saved = normalizeGallery(databaseValue ?? galleries[kind], kind);
    if (galleries[kind].updatedAt > saved.updatedAt) saved = galleries[kind];
    return backup && backup.updatedAt > saved.updatedAt ? backup : saved;
  }

  async function restoreGallery(kind) {
    let value;
    try {
      value = await accessGallery('readonly', store => store.get(kind));
    } catch {
      // The previous single-photo storage and the local backup remain usable.
    }
    galleries[kind] = latestGallery(kind, value);
    renderMedia();
    renderPhotoStrip(kind);
  }

  function currentPhoto(kind) {
    const { photos, selected } = galleries[kind];
    return photos.find(photo => photo.id === selected);
  }

  function renderPhotoStrip(kind) {
    const { strip, error } = galleryViews[kind];
    const { photos, selected } = galleries[kind];
    const focusId = strip.contains(document.activeElement) ? document.activeElement.dataset.photoId : '';
    const scroll = strip.scrollLeft;
    const items = photos.map((photo, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const image = document.createElement('img');
      button.type = 'button';
      button.className = 'photo-thumb';
      button.dataset.photoId = photo.id;
      button.setAttribute('aria-label', `查看${categories[kind]}第 ${index + 1} 张照片`);
      button.setAttribute('aria-pressed', String(photo.id === selected));
      image.alt = '';
      image.src = photo.source;
      image.loading = 'lazy';
      button.append(image);
      if (kind === 'concert' && photo.id === selected) {
        const tag = document.createElement('span');
        tag.className = 'cover-tag';
        tag.textContent = '视频封面';
        tag.setAttribute('aria-hidden', 'true');
        button.append(tag);
      }
      button.addEventListener('click', async () => {
        if (kind === 'concert') showConcertView('photo');
        else closeMediaOptions(kind);
        if (galleries[kind].selected === photo.id) return;
        const saved = await changeGallery(kind, album => ({ ...album, selected: photo.id }));
        if (!saved) showGalleryMessage(error, '浏览器暂时无法完整保存这次更改。');
      });
      item.append(button);
      return item;
    });
    strip.hidden = photos.length === 0;
    strip.replaceChildren(...items);
    strip.scrollLeft = scroll;
    if (focusId) items.find(item => item.firstElementChild.dataset.photoId === focusId)?.firstElementChild.focus({ preventScroll: true });
  }

  function changeGallery(kind, transform) {
    const update = galleryQueue[kind].then(async () => {
      await galleryReady;
      const apply = base => normalizeGallery({ ...transform(base), updatedAt: Math.max(Date.now(), base.updatedAt + 1) }, kind);
      let value;
      let saved = true;
      try {
        await accessGallery('readwrite', store => {
          const request = store.get(kind);
          request.onsuccess = () => {
            value = apply(latestGallery(kind, request.result));
            store.put(value, kind);
          };
          return request;
        });
      } catch {
        value = apply(latestGallery(kind, galleries[kind]));
        try {
          localStorage.setItem(galleryBackupKey(kind), JSON.stringify(value, (key, data) => key === 'original' ? undefined : data));
          if (value.photos.some(photo => photo.original)) saved = false;
        } catch {
          saved = false;
        }
      }
      galleries[kind] = value;
      renderMedia();
      renderPhotoStrip(kind);
      return saved;
    });
    galleryQueue[kind] = update.catch(() => false);
    return galleryQueue[kind];
  }

  function showGalleryMessage(element, message) {
    element.textContent = message;
    element.hidden = !message;
  }

  function formatVideoTime(seconds) {
    const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    const hours = Math.floor(whole / 3600);
    const mins = Math.floor(whole / 60) % 60;
    const secs = String(whole % 60).padStart(2, '0');
    return hours ? `${hours}:${String(mins).padStart(2, '0')}:${secs}` : `${mins}:${secs}`;
  }

  function initializeConcertControls() {
    const player = byId('concert-player');
    const controls = byId('concert-controls');
    const play = byId('concert-play');
    const mute = byId('concert-mute');
    const volume = byId('concert-volume');
    const seek = byId('concert-seek');
    const clock = byId('concert-clock');
    const fullscreen = byId('concert-fullscreen');
    const canFullscreen = Boolean(document.fullscreenEnabled && player.requestFullscreen);
    const canVideoFullscreen = typeof concertVideo.webkitEnterFullscreen === 'function';
    fullscreen.hidden = !canFullscreen && !canVideoFullscreen;

    function syncControls() {
      const ready = Boolean(concertVideoUrl && concertVideo.readyState >= 1 && !concertVideo.error);
      const hasLength = ready && Number.isFinite(concertVideo.duration) && concertVideo.duration > 0;
      const playing = ready && !concertVideo.paused && !concertVideo.ended;
      const muted = concertVideo.muted || concertVideo.volume === 0;
      const elapsed = formatVideoTime(concertVideo.currentTime);
      const duration = formatVideoTime(concertVideo.duration);
      play.disabled = mute.disabled = volume.disabled = fullscreen.disabled = !ready;
      seek.disabled = !hasLength;
      seek.max = hasLength ? concertVideo.duration : 1;
      seek.value = hasLength ? concertVideo.currentTime : 0;
      seek.style.setProperty('--played', hasLength ? `${concertVideo.currentTime / concertVideo.duration * 100}%` : '0%');
      seek.setAttribute('aria-valuetext', `${elapsed} / ${duration}`);
      clock.textContent = `${elapsed} / ${duration}`;
      volume.value = concertVideo.muted ? 0 : concertVideo.volume;
      controls.dataset.playing = String(playing);
      controls.dataset.muted = String(muted);
      play.setAttribute('aria-label', playing ? '暂停' : '播放');
      mute.setAttribute('aria-label', muted ? '恢复声音' : '静音');
      fullscreen.setAttribute('aria-label', document.fullscreenElement === player ? '退出全屏' : '全屏');
    }

    async function togglePlayback() {
      if (play.disabled) return;
      if (!concertVideo.paused && !concertVideo.ended) {
        concertVideo.pause();
        return;
      }
      try {
        await concertVideo.play();
      } catch {
        showGalleryMessage(videoError, '视频暂时无法播放，请重试或更换文件。');
      }
    }

    play.addEventListener('click', togglePlayback);
    concertVideo.addEventListener('click', togglePlayback);
    seek.addEventListener('input', () => { concertVideo.currentTime = Number(seek.value); });
    mute.addEventListener('click', () => {
      if (concertVideo.volume === 0) concertVideo.volume = 1;
      concertVideo.muted = controls.dataset.muted !== 'true';
    });
    volume.addEventListener('input', () => {
      concertVideo.volume = Number(volume.value);
      concertVideo.muted = false;
    });
    fullscreen.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement === player) await document.exitFullscreen();
        else if (canFullscreen) await player.requestFullscreen();
        else concertVideo.webkitEnterFullscreen();
      } catch {
        showGalleryMessage(videoError, '当前浏览器无法进入全屏。');
      }
    });
    const mediaEvents = ['loadstart', 'loadedmetadata', 'emptied', 'durationchange',
      'timeupdate', 'play', 'pause', 'ended', 'volumechange', 'error'];
    for (const event of mediaEvents) concertVideo.addEventListener(event, syncControls);
    document.addEventListener('fullscreenchange', syncControls);
    syncControls();
    concertVideo.controls = false;
  }

  function showConcertVideo(file) {
    const previous = concertVideoUrl;
    concertVideoUrl = URL.createObjectURL(file);
    concertVideo.src = concertVideoUrl;
    if (previous) URL.revokeObjectURL(previous);
    renderMedia();
  }

  async function restoreConcertVideo() {
    let framingRequest;
    try {
      const file = await accessVideo('readonly', store => {
        framingRequest = store.get('concert-framing');
        return store.get('concert');
      });
      if (file && videoSelection === 0) {
        const saved = framingRequest.result;
        if (typeof saved?.id === 'string') concertFraming = { id: saved.id, crop: normalizeCrop(saved.crop) };
        showConcertVideo(file);
      }
    } catch {
      // The player can still open videos for the current session.
    }
  }

  async function selectConcertVideo(input) {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    const selected = ++videoSelection;
    videoError.hidden = true;
    concertView = 'video';
    const framing = { id: newId(), crop: null };
    concertFraming = framing;
    showConcertVideo(file);
    try {
      await accessVideo('readwrite', store => {
        store.put(framing, 'concert-framing');
        return store.put(file, 'concert');
      });
    } catch {
      if (selected !== videoSelection || !videoError.hidden) return;
      videoError.textContent = '视频可在当前页面播放。浏览器暂时无法保存这段视频。';
      videoError.hidden = false;
    }
  }

  async function removeConcertVideo() {
    if (!concertVideoUrl || !window.confirm('删除这段演唱会视频？')) return;
    const selection = ++videoSelection;
    try {
      await accessVideo('readwrite', store => {
        store.delete('concert-framing');
        return store.delete('concert');
      });
      if (selection !== videoSelection) return;
      URL.revokeObjectURL(concertVideoUrl);
      concertVideoUrl = undefined;
      concertFraming = { id: '', crop: null };
      concertVideo.removeAttribute('src');
      concertVideo.load();
      showGalleryMessage(videoError, '');
      renderMedia();
      byId('concert-video-file').focus({ preventScroll: true });
    } catch {
      if (selection === videoSelection) showGalleryMessage(videoError, '浏览器暂时无法保存删除操作。');
    }
  }

  async function scaledPhoto(file, maxSize) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('Image has no size');
      const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.83);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const profilePhotoRequests = { avatar: 0, cover: 0 };

  function saveProfilePhoto(kind, source) {
    const previous = state.photos[kind];
    const previousCrop = state.coverCrop;
    state.photos[kind] = source;
    if (kind === 'cover') state.coverCrop = null;
    if (!persist()) {
      state.photos[kind] = previous;
      state.coverCrop = previousCrop;
      return false;
    }
    renderProfile();
    return true;
  }

  async function selectProfilePhoto(input, kind, maxSize, errorElement) {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    errorElement.hidden = true;
    const request = ++profilePhotoRequests[kind];
    try {
      const source = await scaledPhoto(file, maxSize);
      if (request !== profilePhotoRequests[kind]) return;
      if (!isImageSource(source)) throw new Error('Could not encode image');
      saveProfilePhoto(kind, source);
    } catch {
      if (request !== profilePhotoRequests[kind]) return;
      errorElement.textContent = '这张图片无法读取，请换一张试试。';
      errorElement.hidden = false;
    }
  }

  async function appendPhotos(input, kind, replacement = '') {
    const files = [...input.files];
    if (!files.length) return;
    input.value = '';
    if (kind === 'concert') showConcertView('photo');
    const error = galleryViews[kind].error;
    showGalleryMessage(error, '');
    const photos = [];
    for (const file of files) {
      try {
        const source = await scaledPhoto(file, 1150);
        if (isImageSource(source)) {
          const photo = { id: replacement || newId(), source };
          if (kind === 'musical') photo.original = file;
          photos.push(photo);
        }
      } catch {
        // Keep usable pictures even if part of the selection cannot be decoded.
      }
    }
    const saved = !photos.length || await changeGallery(kind, group => ({
      ...group,
      selected: kind === 'concert' ? photos[0].id : group.selected,
      photos: replacement
        ? group.photos.map(photo => photo.id === replacement ? photos[0] : photo)
        : [...group.photos, ...photos],
    }));
    const unreadable = files.length - photos.length;
    const warnings = [];
    if (unreadable) warnings.push(unreadable === files.length ? '无法读取这些照片，请换一批试试。' : `有 ${unreadable} 张照片无法读取。`);
    if (!saved) warnings.push('照片已显示，浏览器暂时无法完整保存。');
    showGalleryMessage(error, warnings.join(''));
  }

  async function removeGalleryPhoto(kind) {
    const photo = currentPhoto(kind);
    if (!photo || !window.confirm('删除当前照片？')) return;
    const saved = await changeGallery(kind, group => ({
      ...group,
      photos: group.photos.filter(item => item.id !== photo.id),
    }));
    showGalleryMessage(galleryViews[kind].error, saved ? '' : '浏览器暂时无法完整保存这次更改。');
    if (!currentPhoto(kind)) byId(kind === 'musical' ? 'musical-file' : 'cover-file').focus({ preventScroll: true });
  }

  function showFullPhoto(photo) {
    if (!photo) return;
    if (photo.original instanceof Blob) fullPhotoUrl = URL.createObjectURL(photo.original);
    byId('full-photo-image').src = fullPhotoUrl || photo.source;
    fullPhotoDialog.showModal();
  }

  function renderCropPreview() {
    if (!cropEdit) return;
    const { media, target } = cropEdit;
    const frame = target.image.parentElement;
    if (frame.clientWidth && frame.clientHeight) {
      cropPreview.style.setProperty('--crop-ratio', frame.clientWidth / frame.clientHeight);
    }
    const crop = previewCrop();
    applyCrop(media, crop);
    byId('crop-zoom-value').textContent = `${cropZoom.value}%`;
    cropZoom.setAttribute('aria-valuetext', `${cropZoom.value}%`);
    saveCropButton.disabled = !cropError.hidden || (cropEdit.kind === 'video' ? !media.videoWidth : !media.naturalWidth);
  }

  function previewCrop() {
    return cropEdit.full ? null : { x: cropX.valueAsNumber, y: cropY.valueAsNumber, zoom: cropZoom.valueAsNumber / 100 };
  }

  function setCropControls(crop) {
    cropX.value = crop.x;
    cropY.value = crop.y;
    cropZoom.value = crop.zoom * 100;
  }

  function openCropEditor(kind) {
    if (cropDialog.open) return;
    const target = cropTargets[kind];
    const source = target.image.getAttribute('src');
    if (!source || target.image.hidden) return;
    const video = kind === 'video';
    const photo = galleryKinds.includes(kind) ? currentPhoto(kind) : null;
    const crop = kind === 'cover' ? state.coverCrop : video ? concertFraming.crop : normalizeCrop(photo?.crop);
    releaseCropEditor();
    cropEdit = {
      kind, target, source, id: video ? concertFraming.id : photo?.id, media: video ? cropVideo : cropImage,
      time: video ? concertVideo.currentTime : 0, full: false,
    };
    if (video) concertVideo.pause();
    byId('crop-heading').textContent = target.title;
    byId('reset-crop').textContent = target.fullFrame ? '恢复完整画面' : '重置取景';
    byId('crop-preview-time').hidden = !video;
    cropSeek.disabled = true;
    cropSeek.max = 1;
    cropSeek.value = 0;
    cropImage.hidden = video;
    cropVideo.hidden = !video;
    setCropControls(crop ?? centerCrop);
    showGalleryMessage(cropError, '');
    cropEdit.media.src = source;
    cropDialog.showModal();
    renderCropPreview();
    cropObserver = new ResizeObserver(renderCropPreview);
    cropObserver.observe(target.image.parentElement);
  }

  function releaseCropEditor() {
    if (!cropEdit) return;
    cropObserver?.disconnect();
    const { media } = cropEdit;
    cropEdit = cropDrag = cropObserver = undefined;
    media.removeAttribute('src');
    if (media === cropVideo) cropVideo.load();
  }

  function startCropDrag(event) {
    if (!cropEdit || !event.isPrimary || event.button !== 0 || saveCropButton.disabled) return;
    cropDrag = { pointer: event.pointerId, left: event.clientX, top: event.clientY, x: cropX.valueAsNumber, y: cropY.valueAsNumber };
    cropPreview.setPointerCapture(event.pointerId);
  }

  function moveCropDrag(event) {
    if (cropDrag?.pointer !== event.pointerId) return;
    const dx = event.clientX - cropDrag.left;
    const dy = event.clientY - cropDrag.top;
    if (!dx && !dy && cropEdit.full) return;
    const { media } = cropEdit;
    const { width, height } = cropPreview.getBoundingClientRect();
    const mediaWidth = media.naturalWidth || media.videoWidth;
    const mediaHeight = media.naturalHeight || media.videoHeight;
    const scale = Math.max(width / mediaWidth, height / mediaHeight) * cropZoom.valueAsNumber / 100;
    const overflowX = mediaWidth * scale - width;
    const overflowY = mediaHeight * scale - height;
    cropEdit.full = false;
    if (overflowX > 0.5) cropX.value = cropPosition(cropDrag.x - dx / overflowX * 100);
    if (overflowY > 0.5) cropY.value = cropPosition(cropDrag.y - dy / overflowY * 100);
    renderCropPreview();
  }

  async function saveVideoCrop(edit, crop) {
    if (concertVideoUrl !== edit.source) return;
    let applied = false;
    try {
      await accessVideo('readwrite', store => {
        const request = store.get('concert-framing');
        request.onsuccess = () => {
          if ((request.result?.id ?? '') !== edit.id) return;
          store.put({ id: edit.id, crop }, 'concert-framing');
          applied = true;
        };
        return request;
      });
    } catch {
      applied = false;
    }
    if (concertVideoUrl !== edit.source) return;
    if (applied) {
      concertFraming = { id: edit.id, crop };
      renderConcertMedia();
    }
    showGalleryMessage(videoError, applied ? '' : '浏览器暂时无法保存视频裁剪。');
  }

  async function saveCrop() {
    if (!cropEdit || saveCropButton.disabled) return;
    const edit = cropEdit;
    const crop = previewCrop();
    cropDialog.close();
    if (edit.kind === 'cover') {
      if (state.photos.cover !== edit.source) return;
      const previous = state.coverCrop;
      state.coverCrop = crop;
      if (persist()) renderProfile();
      else state.coverCrop = previous;
      return;
    }
    if (edit.kind === 'video') {
      await saveVideoCrop(edit, crop);
      return;
    }
    const saved = await changeGallery(edit.kind, group => ({
      ...group,
      photos: group.photos.map(photo => photo.id === edit.id && photo.source === edit.source ? { ...photo, crop } : photo),
    }));
    showGalleryMessage(galleryViews[edit.kind].error, saved ? '' : '浏览器暂时无法完整保存这次裁剪。');
  }

  function newId() {
    return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function dayRecord(date, saved) {
    const photos = Array.isArray(saved?.photos) ? saved.photos.filter(photo => (
      typeof photo?.id === 'string' && isImageSource(photo.source)
      && (photo.kind === 'poster' || photo.kind === 'live')
    )) : [];
    const cover = photos.find(photo => photo.id === saved?.cover) ?? photos[0];
    return { date, photos, cover: cover?.id ?? '', fit: saved?.fit === 'cover' ? 'cover' : 'contain',
      updatedAt: Number.isFinite(saved?.updatedAt) ? saved.updatedAt : 0 };
  }

  function readDayBackup(date) {
    try { return dayRecord(date, JSON.parse(localStorage.getItem(dayBackupPrefix + date))); }
    catch { return dayRecord(date); }
  }

  function loadPosterYear(year) {
    if (!posterYears.has(year)) {
      const loaded = (async () => {
        const stored = await accessDayPhotos('readonly', store =>
          store.getAll(IDBKeyRange.bound(`${year}-01-01`, `${year}-12-31`))
        ).catch(() => []);
        const backups = [];
        try {
          for (let index = 0; index < localStorage.length; index++) {
            const key = localStorage.key(index);
            if (key?.startsWith(`${dayBackupPrefix}${year}-`)) backups.push(readDayBackup(key.slice(dayBackupPrefix.length)));
          }
        } catch { /* IndexedDB can still supply the images. */ }
        for (const saved of [...stored, ...backups]) {
          if (!isDate(saved?.date)) continue;
          const record = dayRecord(saved.date, saved);
          if (!dayPosters.has(record.date) || record.updatedAt > dayPosters.get(record.date).updatedAt) {
            dayPosters.set(record.date, record);
          }
        }
        if (shownMonth.startsWith(year)) {
          const focus = document.activeElement?.dataset.date;
          renderCalendar(focus);
        }
        if (dialogDate?.startsWith(year)) renderDayDialog();
      })();
      posterYears.set(year, loaded);
    }
    return posterYears.get(year);
  }

  function changeDayPhotos(date, change) {
    const queued = (dayPhotoQueue.get(date) ?? Promise.resolve()).then(async () => {
      await loadPosterYear(date.slice(0, 4));
      const backup = readDayBackup(date);
      const current = dayPosters.get(date) ?? dayRecord(date);
      const latest = backup.updatedAt > current.updatedAt ? backup : current;
      const modify = saved => {
        const base = saved?.updatedAt >= latest.updatedAt ? dayRecord(date, saved) : latest;
        return dayRecord(date, { ...change(base), updatedAt: Math.max(Date.now(), base.updatedAt + 1) });
      };
      let next;
      let saved = true;
      try {
        await accessDayPhotos('readwrite', store => {
          const request = store.get(date);
          request.onsuccess = () => {
            next = modify(request.result);
            store.put(next, date);
          };
          return request;
        });
      } catch {
        next ??= modify(latest);
        try { localStorage.setItem(dayBackupPrefix + date, JSON.stringify(next)); }
        catch { saved = false; }
      }
      dayPosters.set(date, next);
      if (shownMonth === date.slice(0, 7) || (shownView === 'year' && shownMonth.slice(0, 4) === date.slice(0, 4))) {
        renderCalendar();
      }
      if (dialogDate === date) {
        renderDayDialog();
        if (!saved) dayMessage('浏览器空间不足，图片仅保留到关闭此页面。');
      }
    });
    dayPhotoQueue.set(date, queued);
    const release = () => { if (dayPhotoQueue.get(date) === queued) dayPhotoQueue.delete(date); };
    queued.then(release, release);
    return queued;
  }

  function dayMessage(message = '') {
    const element = byId('day-message');
    element.textContent = message;
    element.hidden = !message;
  }

  async function addDayPictures(input, kind) {
    const files = [...input.files];
    input.value = '';
    if (!files.length || !dialogDate) return;
    const date = dialogDate;
    const replacement = kind ? '' : selectedDayPhoto;
    if (!kind && !replacement) return;
    dayMessage();
    const images = await Promise.allSettled(files.map(file => scaledPhoto(file, 1500)));
    const sources = images.filter(result => result.status === 'fulfilled').map(result => result.value);
    if (sources.length) {
      const incoming = sources.map(source => ({ id: newId(), kind, source }));
      await changeDayPhotos(date, record => {
        if (replacement) return { ...record, photos: record.photos.map(photo => photo.id === replacement
          ? { ...photo, source: sources[0] } : photo) };
        return { ...record, photos: [...record.photos, ...incoming] };
      });
    }
    if (dialogDate === date && sources.length < files.length && byId('day-message').hidden) {
      dayMessage('有图片无法读取，请选用浏览器支持的图片格式。');
    }
  }

  function renderDayDialog() {
    if (!dayDialog.open || !dialogDate) return;
    const record = dayPosters.get(dialogDate) ?? dayRecord(dialogDate);
    const photo = record.photos.find(item => item.id === selectedDayPhoto)
      ?? record.photos.find(item => item.id === record.cover);
    selectedDayPhoto = photo?.id ?? '';
    byId('day-dialog-title').textContent = longDate(dialogDate);
    byId('day-media').hidden = !photo;
    const preview = byId('day-selected-image');
    if (photo) preview.src = photo.source;
    else preview.removeAttribute('src');
    const coverButton = byId('set-day-cover');
    coverButton.disabled = !photo || photo.id === record.cover;
    coverButton.textContent = coverButton.disabled ? '当日封面' : '设为当日封面';
    const strip = byId('day-photo-strip');
    strip.replaceChildren(...record.photos.map((item, index) => {
      const entry = document.createElement('li');
      const button = document.createElement('button');
      const image = document.createElement('img');
      button.type = 'button';
      button.className = 'photo-thumb';
      button.setAttribute('aria-label', `${item.kind === 'poster' ? '海报' : '现场照片'} ${index + 1}${item.id === record.cover ? '，当日封面' : ''}`);
      button.setAttribute('aria-pressed', String(item.id === selectedDayPhoto));
      image.alt = '';
      image.src = item.source;
      button.append(image);
      entry.append(button);
      button.addEventListener('click', () => {
        selectedDayPhoto = item.id;
        renderDayDialog();
        strip.children[index]?.firstElementChild?.focus();
      });
      return entry;
    }));
    for (const button of dayFitButtons) button.setAttribute('aria-pressed', button.dataset.dayFit === record.fit);
    const mark = state.marks[dialogDate];
    dayMarkButton.textContent = mark === state.mode ? '取消观看标记' : `${state.mode === 'check' ? '✓' : '○'} 标记已观看`;
    dayMarkButton.setAttribute('aria-pressed', Boolean(mark));
    const shows = state.records.filter(item => item.date === dialogDate);
    const showList = byId('day-shows-list');
    showList.replaceChildren(...shows.map(item => {
      const entry = document.createElement('li');
      entry.textContent = [item.name, categories[item.kind], item.venue].filter(Boolean).join(' · ');
      return entry;
    }));
    showList.hidden = !shows.length;
    byId('day-shows-empty').hidden = Boolean(shows.length);
  }

  function renderAgenda() {
    if (!agendaList || !agendaEmpty) return;
    const monthly = state.records.filter(record => record.date.slice(0, 7) === shownMonth)
      .sort((first, second) => first.date.localeCompare(second.date));
    agendaEmpty.hidden = monthly.length > 0;
    agendaList.hidden = monthly.length === 0;
    const entries = monthly.map(record => {
      const entry = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'agenda-item';
      const date = document.createElement('time');
      date.dateTime = record.date;
      date.textContent = `${Number(record.date.slice(-2))}日`;
      const name = document.createElement('span');
      name.textContent = record.name;
      button.append(date, name);
      button.addEventListener('click', () => openDate(record.date, true));
      entry.append(button);
      return entry;
    });
    agendaList.replaceChildren(...entries);
  }

  const weekdays = ['一', '二', '三', '四', '五', '六', '日'];

  function isMonthFolded(key) {
    if (temporaryMonthFolds.has(key)) return temporaryMonthFolds.get(key);
    try { return localStorage.getItem(monthFoldPrefix + key) === '1'; }
    catch { return false; }
  }

  function rememberMonthFold(key, folded) {
    try {
      if (folded) localStorage.setItem(monthFoldPrefix + key, '1');
      else localStorage.removeItem(monthFoldPrefix + key);
      temporaryMonthFolds.delete(key);
    } catch {
      temporaryMonthFolds.set(key, folded);
      storageAlert.hidden = false;
    }
  }

  function monthPage(year, month, keyboardDate, showCounts) {
    const first = civilDate(year, month, 1);
    const monthKey = dateKey(first).slice(0, 7);
    const offset = (first.getDay() + 6) % 7;
    const length = civilDate(year, month + 1, 0).getDate();
    const week = document.createElement('div');
    week.className = 'weekdays';
    week.replaceChildren(...weekdays.map(day => {
      const label = document.createElement('span');
      label.textContent = day;
      return label;
    }));
    const cells = document.createElement('div');
    cells.className = 'calendar-days';
    for (let index = 0; index < 42; index++) {
      const day = index - offset + 1;
      if (day < 1 || day > length) {
        const blank = document.createElement('span');
        blank.className = 'calendar-blank';
        blank.setAttribute('aria-hidden', 'true');
        cells.append(blank);
        continue;
      }
      const date = monthKey + '-' + String(day).padStart(2, '0');
      const mark = state.marks[date];
      const media = dayPosters.get(date);
      const cover = media?.photos.find(photo => photo.id === media.cover);
      const showCount = showCounts.get(date) ?? 0;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'calendar-day';
      button.dataset.date = date;
      button.dataset.selected = String(date === selectedDate);
      button.tabIndex = date === keyboardDate ? 0 : -1;
      button.setAttribute('aria-haspopup', 'dialog');
      if (date === today) button.setAttribute('aria-current', 'date');
      if (mark) button.dataset.mark = mark;
      if (cover) button.dataset.fit = media.fit;
      const details = [longDate(date)];
      if (mark) details.push(mark === 'check' ? '已观看，打勾' : '已观看，画圈');
      if (showCount) details.push(showCount + '场演出');
      if (media?.photos.length) details.push(media.photos.length + '张图片');
      button.setAttribute('aria-label', details.join('，'));

      const header = document.createElement('span');
      header.className = 'day-header';
      const number = document.createElement('span');
      number.className = 'date-number';
      number.textContent = String(day);
      header.append(number);
      if (mark === 'check') {
        const check = document.createElement('span');
        check.className = 'day-mark';
        check.textContent = '✓';
        header.append(check);
      }
      const count = Math.max(media?.photos.length ?? 0, showCount);
      if (count > 1 || (showCount && !cover)) {
        const badge = document.createElement('span');
        badge.className = 'day-count';
        badge.textContent = count > 9 ? '9+' : count > 1 ? String(count) : '·';
        header.classList.add('has-count');
        header.append(badge);
      }
      button.append(header);
      if (cover) {
        const image = document.createElement('img');
        image.className = 'day-poster';
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        image.src = cover.source;
        button.append(image);
      }
      cells.append(button);
    }
    return [week, cells];
  }

  function yearMonthPage(year, month, keyboardDate, showCounts) {
    const first = civilDate(year, month, 1);
    const monthKey = dateKey(first).slice(0, 7);
    const monthName = monthNames.format(first);
    const page = document.createElement('section');
    page.className = 'year-month';
    const heading = document.createElement('h3');
    heading.id = 'archive-month-' + month;
    page.setAttribute('aria-labelledby', heading.id);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'year-month-toggle';
    button.dataset.monthToggle = monthKey;
    button.setAttribute('aria-label', `${monthName}，${month}月`);
    const label = document.createElement('span');
    label.className = 'year-month-label';
    label.textContent = monthName;
    const number = document.createElement('span');
    number.className = 'year-month-number';
    number.textContent = '/ ' + String(month).padStart(2, '0');
    label.append(number);
    button.append(label);
    heading.append(button);

    const content = document.createElement('div');
    content.className = 'year-month-content';
    content.id = 'archive-month-grid-' + month;
    button.setAttribute('aria-controls', content.id);
    const tabDate = keyboardDate.startsWith(monthKey) ? keyboardDate : monthKey + '-01';
    content.append(...monthPage(year, month, tabDate, showCounts));
    const setFolded = folded => {
      content.hidden = folded;
      button.setAttribute('aria-expanded', String(!folded));
    };
    setFolded(isMonthFolded(monthKey));
    button.addEventListener('click', () => {
      const folded = !content.hidden;
      setFolded(folded);
      rememberMonthFold(monthKey, folded);
    });
    page.append(heading, content);
    return page;
  }

  function focusCalendarDate(grid, key) {
    const target = grid.querySelector(`[data-date="${key}"]`);
    if (!target) return false;
    if (target.closest('.year-month-content')?.hidden) {
      target.closest('.year-month').querySelector('.year-month-toggle').focus();
      return true;
    }
    const previous = target.parentElement.querySelector('[data-date][tabindex="0"]');
    if (previous) previous.tabIndex = -1;
    target.tabIndex = 0;
    target.focus();
    return true;
  }

  function renderCalendar(focusKey = '') {
    const [year, month] = shownMonth.split('-').map(Number);
    const yearKey = shownMonth.slice(0, 4);
    const yearView = shownView === 'year';
    const shownPeriod = yearView ? yearKey : shownMonth;
    const focusedMonth = document.activeElement?.dataset.monthToggle;
    const keyboardDate = [focusKey, selectedDate, today].find(key => key.startsWith(shownPeriod))
      ?? shownMonth + '-01';
    const profileYear = byId('profile-year');
    const archiveYear = String(state.year).padStart(4, '0');
    profileYear.textContent = archiveYear;
    profileYear.dateTime = archiveYear;
    byId('archive-year').textContent = archiveYear;
    monthCaption.textContent = year + '年' + month + '月';
    monthPicker.value = shownMonth;
    yearPicker.value = year;
    byId('year-view').hidden = !yearView;
    byId('month-view').hidden = yearView;
    byId('previous-year').disabled = year === 1;
    byId('next-year').disabled = year === 9999;
    byId('previous-month').disabled = year === 1 && month === 1;
    byId('next-month').disabled = year === 9999 && month === 12;
    for (const button of modeButtons) button.setAttribute('aria-pressed', button.dataset.mode === state.mode);
    for (const button of viewButtons) button.setAttribute('aria-pressed', button.dataset.calendarView === shownView);
    const showCounts = new Map();
    for (const record of state.records) showCounts.set(record.date, (showCounts.get(record.date) ?? 0) + 1);
    const grid = yearView ? yearGrid : calendar;
    if (yearView) {
      const pages = Array.from({ length: 12 }, (_, index) => yearMonthPage(year, index + 1, keyboardDate, showCounts));
      grid.replaceChildren(...pages);
      calendar.replaceChildren();
    } else {
      grid.replaceChildren(...monthPage(year, month, keyboardDate, showCounts));
      yearGrid.replaceChildren();
      renderAgenda();
    }
    if (focusKey) focusCalendarDate(grid, focusKey);
    else if (yearView && focusedMonth) {
      grid.querySelector(`[data-month-toggle="${focusedMonth}"]`)?.focus({ preventScroll: true });
    }
    const names = state.records.filter(record => record.date === selectedDate).map(record => record.name);
    calendarNote.textContent = selectedDate
      ? [longDate(selectedDate), state.marks[selectedDate] ? '已观看' : '', ...names].filter(Boolean).join(' · ')
      : '点开日期，添加海报或标记观看。';
    loadPosterYear(yearKey);
  }

  function browseCalendar(year, month) {
    const next = dateKey(civilDate(year, month, 1));
    if (isDate(next)) {
      shownMonth = next.slice(0, 7);
      selectedDate = '';
      saveArchiveYear();
    }
    renderCalendar();
  }

  function saveArchiveYear() {
    const year = Number(shownMonth.slice(0, 4));
    if (state.year === year) return;
    state.year = year;
    persist();
  }

  function openDate(date, focus = false) {
    shownMonth = date.slice(0, 7);
    selectedDate = date;
    if (focus) {
      calendarPanel.open = true;
      if (shownView === 'year' && isMonthFolded(shownMonth)) rememberMonthFold(shownMonth, false);
    }
    renderCalendar(focus ? date : '');
  }

  function showDay(date) {
    selectedDayPhoto = '';
    dialogDate = date;
    openDate(date, true);
    dayMessage();
    dayDialog.showModal();
    renderDayDialog();
  }

  function renderTickets() {
    const visible = state.records.filter(record => activeFilter === 'all' || activeFilter === record.kind)
      .sort((first, second) => first.date.localeCompare(second.date));
    filterGroup.hidden = state.records.length === 0;
    for (const button of filterButtons) button.setAttribute('aria-pressed', String(button.dataset.filter === activeFilter));
    empty.hidden = !editor.hidden || visible.length > 0;
    empty.textContent = state.records.length ? '这一类还没有演出记录。' : '添加一场演出，留下一张票根。';
    const rows = visible.map(record => {
      const ticket = ticketTemplate.content.firstElementChild.cloneNode(true);
      ticket.dataset.kind = record.kind;
      ticket.querySelector('.ticket-kind').textContent = record.kind === 'musical' ? 'THEATRE ADMISSION' : 'CONCERT ADMISSION';
      ticket.querySelector('h3').textContent = record.name;
      ticket.querySelector('.ticket-number').textContent = '№ ' + record.id.slice(-6).toUpperCase();
      ticket.querySelector('.ticket-show-date').textContent = longDate(record.date);
      const notes = ticket.querySelector('.ticket-notes');
      notes.textContent = record.notes;
      notes.hidden = !record.notes;
      const [year, month, day] = record.date.split('-').map(Number);
      ticket.querySelector('time').dateTime = record.date;
      ticket.querySelector('.ticket-month').textContent = `${year} · ${month}月`;
      ticket.querySelector('.ticket-day').textContent = String(day).padStart(2, '0');
      for (const field of ticketFields) {
        const detail = ticket.querySelector(`.ticket-${field}`);
        detail.hidden = !record[field];
        detail.querySelector('dd').textContent = record[field];
      }
      const stamp = ticket.querySelector('.ticket-stamp');
      const mark = state.marks[record.date];
      stamp.hidden = !mark;
      stamp.textContent = mark === 'circle' ? '○ 已观看' : '✓ 已观看';
      const edit = ticket.querySelector('.ticket-edit');
      edit.setAttribute('aria-label', `编辑${record.name}`);
      edit.addEventListener('click', () => openEditor(record, edit));
      const dateButton = ticket.querySelector('.ticket-date');
      dateButton.setAttribute('aria-label', `在日历查看${longDate(record.date)}`);
      dateButton.addEventListener('click', () => openDate(record.date, true));
      return ticket;
    });
    list.replaceChildren(...rows);
  }

  function openEditor(record, trigger) {
    if (!editor.hidden) {
      nameField.focus();
      return;
    }
    editingId = record?.id ?? '';
    editorTrigger = trigger;
    nameField.value = record?.name ?? '';
    dateField.value = record?.date ?? selectedDate;
    timeField.value = record?.time ?? '';
    kindField.value = record?.kind ?? (activeFilter === 'all' ? 'concert' : activeFilter);
    venueField.value = record?.venue ?? '';
    seatField.value = record?.seat ?? '';
    priceField.value = record?.price ?? '';
    notesField.value = record?.notes ?? '';
    byId('delete-show').hidden = !record;
    nameField.setCustomValidity('');
    dateField.setCustomValidity('');
    editor.hidden = false;
    empty.hidden = true;
    addShow.setAttribute('aria-expanded', 'true');
    nameField.focus();
  }

  function closeEditor(restoreFocus) {
    editor.hidden = true;
    addShow.setAttribute('aria-expanded', 'false');
    if (restoreFocus) (editorTrigger?.isConnected ? editorTrigger : addShow).focus();
    editorTrigger = undefined;
    editingId = '';
  }

  nickname.value = state.nickname;
  nickname.addEventListener('input', () => {
    state.nickname = nickname.value;
    persist();
  });
  byId('avatar-file').addEventListener('change', event => selectProfilePhoto(event.currentTarget, 'avatar', 300, byId('avatar-error')));
  byId('profile-cover-file').addEventListener('change', event => selectProfilePhoto(event.currentTarget, 'cover', 960, byId('profile-cover-error')));
  byId('remove-profile-cover').addEventListener('click', () => {
    ++profilePhotoRequests.cover;
    if (!saveProfilePhoto('cover', '')) return;
    byId('profile-cover-error').hidden = true;
    byId('profile-cover-file').focus();
  });
  byId('cover-file').addEventListener('change', event => appendPhotos(event.currentTarget, 'concert'));
  byId('musical-file').addEventListener('change', event => appendPhotos(event.currentTarget, 'musical'));
  for (const kind of galleryKinds) {
    const replaceFile = byId(`${kind}-replace-file`);
    replaceFile.addEventListener('change', event => {
      const photo = currentPhoto(kind);
      if (photo) appendPhotos(event.currentTarget, kind, photo.id);
    });
    byId(`replace-${kind}-photo`).addEventListener('click', () => replaceFile.click());
    byId(`delete-${kind}-photo`).addEventListener('click', () => removeGalleryPhoto(kind));
  }
  byId('delete-video').addEventListener('click', removeConcertVideo);
  byId('replace-concert-video').addEventListener('click', () => concertVideoFile.click());
  for (const kind of galleryKinds) {
    const { container, trigger, list } = mediaOptions[kind];
    trigger.addEventListener('click', () => {
      if (!list.hidden) {
        closeMediaOptions(kind);
        return;
      }
      list.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      const { top, bottom } = trigger.getBoundingClientRect();
      const panelHeight = list.offsetHeight + 3;
      container.toggleAttribute('data-open-up', window.innerHeight - bottom < panelHeight && top >= panelHeight);
    });
    list.addEventListener('click', event => {
      if (event.target.closest('button')) closeMediaOptions(kind, true);
    }, true);
    container.addEventListener('focusout', event => {
      if (event.relatedTarget && !container.contains(event.relatedTarget)) closeMediaOptions(kind);
    });
  }
  document.addEventListener('pointerdown', event => {
    for (const kind of galleryKinds) {
      if (!mediaOptions[kind].container.contains(event.target)) closeMediaOptions(kind);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    for (const kind of galleryKinds) {
      const { container, list } = mediaOptions[kind];
      if (list.hidden) continue;
      event.preventDefault();
      closeMediaOptions(kind, container.contains(document.activeElement));
    }
  });
  for (const button of concertViewButtons) {
    button.addEventListener('click', () => showConcertView(button.dataset.concertView));
  }
  for (const [kind, target] of Object.entries(cropTargets)) {
    byId(target.button).addEventListener('click', () => openCropEditor(kind));
  }
  byId('view-musical-photo').addEventListener('click', () => showFullPhoto(currentPhoto('musical')));
  for (const input of [cropX, cropY, cropZoom]) {
    input.addEventListener('input', () => {
      if (!cropEdit) return;
      cropEdit.full = false;
      renderCropPreview();
    });
  }
  cropPreview.addEventListener('pointerdown', startCropDrag);
  cropPreview.addEventListener('pointermove', moveCropDrag);
  cropPreview.addEventListener('lostpointercapture', () => { cropDrag = undefined; });
  cropImage.addEventListener('load', renderCropPreview);
  cropVideo.addEventListener('loadedmetadata', () => {
    if (cropEdit?.media !== cropVideo) return;
    if (Number.isFinite(cropVideo.duration) && cropVideo.duration > 0) {
      cropSeek.max = cropVideo.duration;
      cropSeek.disabled = false;
      cropVideo.currentTime = Math.min(cropEdit.time, cropVideo.duration);
    }
    renderCropPreview();
  });
  cropVideo.addEventListener('seeked', () => {
    cropSeek.value = cropVideo.currentTime;
    cropSeek.setAttribute('aria-valuetext', formatVideoTime(cropVideo.currentTime));
  });
  cropSeek.addEventListener('input', () => {
    cropVideo.currentTime = cropSeek.valueAsNumber;
    cropSeek.setAttribute('aria-valuetext', formatVideoTime(cropVideo.currentTime));
  });
  for (const media of [cropImage, cropVideo]) {
    media.addEventListener('error', () => {
      if (cropEdit?.media !== media) return;
      showGalleryMessage(cropError, '无法载入裁剪预览，请换一个文件试试。');
      renderCropPreview();
    });
  }
  byId('reset-crop').addEventListener('click', () => {
    if (!cropEdit) return;
    cropEdit.full = Boolean(cropEdit.target.fullFrame);
    setCropControls(centerCrop);
    renderCropPreview();
  });
  byId('cancel-crop').addEventListener('click', () => cropDialog.close());
  saveCropButton.addEventListener('click', saveCrop);
  cropDialog.addEventListener('close', () => {
    if (!cropDialog.open) releaseCropEditor();
  });
  concertVideoFile.addEventListener('change', event => selectConcertVideo(event.currentTarget));
  concertVideo.addEventListener('error', () => {
    videoError.textContent = '浏览器无法播放这段视频，请更换文件。';
    videoError.hidden = false;
  });
  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      state.mode = button.dataset.mode;
      persist();
      for (const option of modeButtons) option.setAttribute('aria-pressed', option === button);
    });
  }
  for (const button of viewButtons) {
    button.addEventListener('click', () => {
      shownView = button.dataset.calendarView;
      renderCalendar();
    });
  }
  for (const [id, months] of [['previous-month', -1], ['next-month', 1], ['previous-year', -12], ['next-year', 12]]) {
    byId(id).addEventListener('click', () => {
      const [year, month] = shownMonth.split('-').map(Number);
      browseCalendar(year, month + months);
    });
  }
  yearPicker.addEventListener('change', () => {
    if (!yearPicker.value || !yearPicker.validity.valid) { renderCalendar(); return; }
    browseCalendar(Number(yearPicker.value), Number(shownMonth.slice(5)));
  });
  monthPicker.addEventListener('change', () => {
    if (!isDate(`${monthPicker.value}-01`)) return;
    shownMonth = monthPicker.value;
    selectedDate = '';
    saveArchiveYear();
    renderCalendar();
  });
  calendarPanel.addEventListener('click', event => {
    const button = event.target.closest('button[data-date]');
    if (button) showDay(button.dataset.date);
  });
  const dayOffsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  calendarPanel.addEventListener('keydown', event => {
    const button = event.target.closest('button[data-date]');
    if (!button || !Object.hasOwn(dayOffsets, event.key)) return;
    event.preventDefault();
    const [year, month, day] = button.dataset.date.split('-').map(Number);
    const next = dateKey(civilDate(year, month, day + dayOffsets[event.key]));
    const grid = shownView === 'year' ? yearGrid : calendar;
    if (!focusCalendarDate(grid, next) && isDate(next)) {
      shownMonth = next.slice(0, 7);
      renderCalendar(next);
    }
  });
  byId('close-day-dialog').addEventListener('click', () => dayDialog.close());
  dayDialog.addEventListener('close', () => {
    const date = dialogDate;
    dialogDate = '';
    (shownView === 'year' ? yearGrid : calendar).querySelector(`[data-date="${date}"]`)?.focus();
  });
  dayMarkButton.addEventListener('click', () => {
    if (!dialogDate) return;
    if (state.marks[dialogDate] === state.mode) delete state.marks[dialogDate];
    else state.marks[dialogDate] = state.mode;
    persist();
    renderCalendar();
    renderTickets();
    renderDayDialog();
  });
  for (const [id, kind] of [['day-poster-file', 'poster'], ['day-live-file', 'live'], ['day-replace-file', null]]) {
    byId(id).addEventListener('change', event => addDayPictures(event.currentTarget, kind));
  }
  for (const button of dayFitButtons) {
    button.addEventListener('click', () => changeDayPhotos(dialogDate, record => ({ ...record, fit: button.dataset.dayFit })));
  }
  byId('set-day-cover').addEventListener('click', () => {
    const cover = selectedDayPhoto;
    changeDayPhotos(dialogDate, record => ({ ...record, cover }));
  });
  byId('delete-day-photo').addEventListener('click', () => {
    const removed = selectedDayPhoto;
    changeDayPhotos(dialogDate, record => ({ ...record, photos: record.photos.filter(photo => photo.id !== removed) }));
  });
  byId('show-full-photo').addEventListener('click', () => {
    const photo = dayPosters.get(dialogDate)?.photos.find(item => item.id === selectedDayPhoto);
    showFullPhoto(photo);
  });
  byId('close-full-photo').addEventListener('click', () => fullPhotoDialog.close());
  fullPhotoDialog.addEventListener('close', () => {
    byId('full-photo-image').removeAttribute('src');
    if (fullPhotoUrl) URL.revokeObjectURL(fullPhotoUrl);
    fullPhotoUrl = '';
  });
  for (const button of filterButtons) {
    button.addEventListener('click', () => {
      activeFilter = button.dataset.filter;
      renderTickets();
    });
  }
  addShow.addEventListener('click', () => openEditor(null, addShow));
  byId('delete-show').addEventListener('click', () => {
    if (!editingId || !window.confirm('删除这张演出票根？')) return;
    const previous = state.records;
    state.records = previous.filter(record => record.id !== editingId);
    if (!persist()) {
      state.records = previous;
      return;
    }
    closeEditor(false);
    renderCalendar();
    renderTickets();
    addShow.focus();
  });
  byId('cancel-edit').addEventListener('click', () => {
    closeEditor(true);
    empty.hidden = list.children.length > 0;
  });
  nameField.addEventListener('input', () => nameField.setCustomValidity(''));
  dateField.addEventListener('input', () => dateField.setCustomValidity(''));
  editor.addEventListener('submit', event => {
    event.preventDefault();
    const name = nameField.value.trim();
    nameField.setCustomValidity(name ? '' : '请输入演出名称。');
    dateField.setCustomValidity(isDate(dateField.value) ? '' : '请选择有效的演出日期。');
    if (!editor.reportValidity()) return;
    const record = {
      ...state.records.find(item => item.id === editingId),
      id: editingId || newId(),
      name,
      date: dateField.value,
      time: timeField.value,
      kind: kindField.value,
      venue: venueField.value.trim(),
      seat: seatField.value.trim(),
      price: priceField.value.trim(),
      notes: notesField.value.trim(),
    };
    if (editingId) state.records = state.records.map(item => item.id === editingId ? record : item);
    else state.records.push(record);
    if (activeFilter !== 'all' && activeFilter !== record.kind) activeFilter = 'all';
    persist();
    closeEditor(false);
    openDate(record.date);
    renderTickets();
    addShow.focus();
  });

  renderProfile();
  initializeArchive(initializePalette());
  initializeConcertControls();
  renderMedia();
  galleryKinds.forEach(renderPhotoStrip);
  const galleryReady = Promise.all(galleryKinds.map(restoreGallery));
  renderCalendar();
  renderTickets();
  restoreConcertVideo();
})();
