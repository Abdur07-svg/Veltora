

(() => {
  const RECENT_KEY = 'veltora_recent_tools_v1';
  const FAV_KEY = 'veltora_favorite_tools_v1';
  const COLLAPSE_KEY = 'veltora_sidebar_collapsed_v1';

  const CATEGORY_DEFS = [
    {
      num: '01',
      id: 'pdf',
      title: 'PDF Tools',
      shortTitle: 'PDF',
      desc: 'Compress, merge, split, protect, inspect, and extract text from PDF documents in your browser.',
      featured: ['pdf-compressor', 'pdf-merger', 'pdf-protect'],
      match: (t) => t.primaryCategory === 'pdf'
    },
    {
      num: '02',
      id: 'image',
      title: 'Image Tools',
      shortTitle: 'Image',
      desc: 'Compress, resize, crop, rotate, inspect, and strip metadata from JPG, PNG, and WebP images.',
      featured: ['image-compressor', 'image-resizer', 'image-metadata-remover'],
      match: (t) => t.primaryCategory === 'image'
    },
    {
      num: '03',
      id: 'convert',
      title: 'Convert',
      shortTitle: 'Convert',
      desc: 'Transform PDFs, images, SVG, WebP, GIF, BMP, and Base64 formats directly on your device.',
      featured: ['pdf-to-word', 'image-to-pdf', 'image-converter'],
      match: (t) => t.primaryCategory === 'convert'
    },
    {
      num: '04',
      id: 'edit',
      title: 'Edit & Organize',
      shortTitle: 'Edit',
      desc: 'Prepare ID cards & passport photos, reorder or delete PDF pages, crop, rotate, and watermark.',
      featured: ['pvc-card-maker', 'passport-photo-maker', 'pdf-reorder-pages'],
      match: (t) => t.primaryCategory === 'edit'
    },
    {
      num: '05',
      id: 'security',
      title: 'Security & Privacy',
      shortTitle: 'Security',
      desc: 'Generate passwords, passphrases, PINs & tokens, encrypt/decrypt text & files, verify hashes, and decode JWT/TOTP/X.509.',
      featured: ['password-generator', 'file-encryptor', 'totp-authenticator'],
      match: (t) => t.primaryCategory === 'security'
    },
    {
      num: '06',
      id: 'file',
      title: 'File & Utilities',
      shortTitle: 'Utilities',
      desc: 'Manage ZIP archives, analyze & preview files, batch rename, generate QR codes/UUIDs/invoices, OCR, and format JSON.',
      featured: ['qr-generator', 'zip-creator', 'file-analyzer'],
      match: (t) => t.primaryCategory === 'file'
    }
  ];

  function readList(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeList(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch (_) {}
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function getToolIconSvg(toolId) {
    const existing = document.querySelector(`#tools-grid .tool-card[data-tool="${toolId}"] .tool-card-icon svg`)
      || document.querySelector(`.dropdown-item[data-tool="${toolId}"] .dropdown-item-icon svg`);
    if (existing) return existing.outerHTML;
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
  }

  function starSvg(filled) {
    if (filled) {
      return `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    }
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
  }

  const CAT_ICONS = {
    pdf: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/></svg>`,
    image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L5 21"/></svg>`,
    convert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    security: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
    file: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7h-9l-2-2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/></svg>`
  };

  function getToolCatColor(tool) {
    if (tool && tool.primaryCategory) return tool.primaryCategory;
    const c = (tool && tool.category) || [];
    if (c.includes('security')) return 'security';
    if (c.includes('pdf')) return 'pdf';
    if (c.includes('image')) return 'image';
    if (c.includes('convert')) return 'convert';
    if (c.includes('edit')) return 'edit';
    return 'file';
  }

  function buildToolCard(tool, favSet) {
    const isFav = favSet.has(tool.id);
    const catKey = getToolCatColor(tool);
    const card = document.createElement('div');
    card.className = 'nf-tool-card';
    card.dataset.toolId = tool.id;
    card.dataset.nfCat = catKey;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.innerHTML = `
      <div class="nf-tool-card-top">
        <div class="nf-tool-card-icon nf-icon-${catKey}">${getToolIconSvg(tool.id)}</div>
        <button type="button" class="nf-fav-btn ${isFav ? 'is-fav' : ''}" data-fav-toggle="${escapeHtml(tool.id)}" aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}" title="${isFav ? 'Remove favorite' : 'Add to favorites'}">${starSvg(isFav)}</button>
      </div>
      <h3 class="nf-tool-card-title">${escapeHtml(tool.name)}</h3>
      <p class="nf-tool-card-desc">${escapeHtml(tool.desc)}</p>
    `;
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-fav-toggle]')) return;
      openToolTracked(tool.id);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openToolTracked(tool.id);
      }
    });
    const favBtn = card.querySelector('[data-fav-toggle]');
    favBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(tool.id);
    });
    return card;
  }

  let toolsById = new Map();
  let allTools = [];
  let recentExpanded = false;
  let favExpanded = false;
  const SHELF_LIMIT = 4;

  function openToolTracked(toolId) {
    recordRecent(toolId);
    closeMobileDrawer();
    if (typeof App !== 'undefined' && App.openTool) {
      App.openTool(toolId);
    }
    syncHomeBrowseState();
  }

  function recordRecent(toolId) {
    if (!toolId) return;
    let rec = readList(RECENT_KEY).filter((id) => id !== toolId);
    rec.unshift(toolId);
    rec = rec.slice(0, 12);
    writeList(RECENT_KEY, rec);
    renderRecentShelf();
  }

  function toggleFavorite(toolId) {
    let favs = readList(FAV_KEY);
    if (favs.includes(toolId)) favs = favs.filter((id) => id !== toolId);
    else favs.unshift(toolId);
    writeList(FAV_KEY, favs);
    renderAllShelves();
  }

  function renderRecentShelf() {
    const grid = document.getElementById('nf-recent-grid');
    const emptyEl = document.getElementById('nf-recent-empty');
    const viewBtn = document.getElementById('nf-recent-view-all');
    if (!grid) return;
    const ids = readList(RECENT_KEY).filter((id) => toolsById.has(id));
    if (ids.length === 0) {
      grid.classList.add('hidden');
      grid.innerHTML = '';
      emptyEl?.classList.remove('hidden');
      viewBtn?.classList.add('hidden');
      recentExpanded = false;
      return;
    }
    const visibleIds = recentExpanded ? ids : ids.slice(0, SHELF_LIMIT);
    const favSet = new Set(readList(FAV_KEY));
    grid.innerHTML = '';
    visibleIds.forEach((id) => grid.appendChild(buildCompactRow(toolsById.get(id), favSet)));
    grid.classList.remove('hidden');
    emptyEl?.classList.add('hidden');
    if (viewBtn) {
      viewBtn.classList.remove('hidden');
      viewBtn.textContent = `View all (${ids.length})`;
    }
  }

  function renderFavoritesShelf() {
    const grid = document.getElementById('nf-favorites-grid');
    const emptyEl = document.getElementById('nf-favorites-empty');
    const viewBtn = document.getElementById('nf-favorites-view-all');
    if (!grid) return;
    const ids = readList(FAV_KEY).filter((id) => toolsById.has(id));
    if (ids.length === 0) {
      grid.classList.add('hidden');
      grid.innerHTML = '';
      emptyEl?.classList.remove('hidden');
      viewBtn?.classList.add('hidden');
      favExpanded = false;
      return;
    }
    const visibleIds = favExpanded ? ids : ids.slice(0, SHELF_LIMIT);
    const favSet = new Set(ids);
    grid.innerHTML = '';
    visibleIds.forEach((id) => grid.appendChild(buildCompactRow(toolsById.get(id), favSet)));
    grid.classList.remove('hidden');
    emptyEl?.classList.add('hidden');
    if (viewBtn) {
      if (ids.length > SHELF_LIMIT) {
        viewBtn.classList.remove('hidden');
        viewBtn.textContent = favExpanded ? 'Show less' : `View all (${ids.length})`;
      } else {
        viewBtn.classList.add('hidden');
      }
    }
  }

  function buildFeaturedCard(tool, favSet, forceCatKey = null) {
    const isFav = favSet.has(tool.id);
    const catKey = forceCatKey || getToolCatColor(tool);
    const card = document.createElement('div');
    card.className = 'nf-feat-card';
    card.dataset.toolId = tool.id;
    card.dataset.nfCat = catKey;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.innerHTML = `
      <div class="nf-feat-top">
        <div class="nf-feat-icon nf-icon-${catKey}">${getToolIconSvg(tool.id)}</div>
        <button type="button" class="nf-fav-btn ${isFav ? 'is-fav' : ''}" data-fav-toggle="${escapeHtml(tool.id)}" aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}" title="${isFav ? 'Remove favorite' : 'Add to favorites'}">${starSvg(isFav)}</button>
      </div>
      <div class="nf-feat-body">
        <h3 class="nf-feat-title">${escapeHtml(tool.name)}</h3>
        <p class="nf-feat-desc">${escapeHtml(tool.desc)}</p>
      </div>
      <div class="nf-feat-foot">
        <span class="nf-feat-badge">Featured</span>
        <span class="nf-feat-open">Open tool &rarr;</span>
      </div>
    `;
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-fav-toggle]')) return;
      openToolTracked(tool.id);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openToolTracked(tool.id);
      }
    });
    card.querySelector('[data-fav-toggle]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(tool.id);
    });
    return card;
  }

  function buildCompactRow(tool, favSet, forceCatKey = null) {
    const isFav = favSet.has(tool.id);
    const catKey = forceCatKey || getToolCatColor(tool);
    const row = document.createElement('div');
    row.className = 'nf-compact-row';
    row.dataset.toolId = tool.id;
    row.dataset.nfCat = catKey;
    row.setAttribute('role', 'button');
    row.setAttribute('tabindex', '0');
    row.innerHTML = `
      <div class="nf-compact-icon nf-icon-${catKey}">${getToolIconSvg(tool.id)}</div>
      <div class="nf-compact-text">
        <span class="nf-compact-title">${escapeHtml(tool.name)}</span>
        <span class="nf-compact-desc">${escapeHtml(tool.desc)}</span>
      </div>
      <button type="button" class="nf-fav-btn ${isFav ? 'is-fav' : ''}" data-fav-toggle="${escapeHtml(tool.id)}" aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}" title="${isFav ? 'Remove favorite' : 'Add to favorites'}">${starSvg(isFav)}</button>
    `;
    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-fav-toggle]')) return;
      openToolTracked(tool.id);
    });
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openToolTracked(tool.id);
      }
    });
    row.querySelector('[data-fav-toggle]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(tool.id);
    });
    return row;
  }

  function renderNumberedCategories() {
    const wrap = document.getElementById('nf-numbered-categories');
    const sbCats = document.getElementById('nf-sb-categories');
    if (!wrap) return;
    const favSet = new Set(readList(FAV_KEY));
    wrap.innerHTML = '';
    if (sbCats) sbCats.innerHTML = '';

    CATEGORY_DEFS.forEach((cat) => {
      const items = allTools.filter(cat.match);
      if (!items.length) return;

      if (sbCats) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nf-sb-item';
        btn.dataset.nfCatBtn = cat.id;
        btn.title = cat.title;
        btn.innerHTML = `<span class="nf-sb-cat-tile nf-icon-${cat.id}">${CAT_ICONS[cat.id] || CAT_ICONS.file}</span><span class="nf-sb-label">${escapeHtml(cat.title)}</span><span class="nf-sb-count">${items.length}</span>`;
        btn.addEventListener('click', () => openCategoryView(cat.id, true));
        sbCats.appendChild(btn);
      }

      const featIds = new Set(cat.featured || []);
      const featItems = (cat.featured || []).map((id) => items.find((t) => t.id === id)).filter(Boolean);
      const restItems = items.filter((t) => !featIds.has(t.id));

      const openCatFilter = () => openCategoryView(cat.id, true);

      const sec = document.createElement('section');
      sec.id = `nf-cat-${cat.id}`;
      sec.className = 'nf-cat-section';
      sec.innerHTML = `
        <div class="nf-cat-header">
          <div>
            <div class="nf-cat-eyebrow">${cat.num} &mdash; ${escapeHtml(cat.title)}</div>
            <h2 class="nf-cat-title">${escapeHtml(cat.title)}</h2>
            <p class="nf-cat-desc">${escapeHtml(cat.desc)}</p>
          </div>
          <button type="button" class="nf-cat-view-all" data-nf-filter-cat="${cat.id}">View all (${items.length})</button>
        </div>
        <div class="nf-featured-grid ${featItems.length === 2 ? 'nf-featured-two' : ''}"></div>
        ${restItems.length ? `<div class="nf-also-wrap"><div class="nf-also-label">Also in ${escapeHtml(cat.shortTitle || cat.title)}</div><div class="nf-compact-grid"></div></div>` : ''}
        <div class="nf-cat-footer">
          <button type="button" class="nf-cat-foot-link" data-nf-foot-cat="${cat.id}">All ${items.length} ${escapeHtml(cat.title)} &rarr;</button>
        </div>
      `;

      const featGrid = sec.querySelector('.nf-featured-grid');
      featItems.forEach((tool) => featGrid.appendChild(buildFeaturedCard(tool, favSet, cat.id)));

      if (restItems.length) {
        const compGrid = sec.querySelector('.nf-compact-grid');
        restItems.forEach((tool) => compGrid.appendChild(buildCompactRow(tool, favSet, cat.id)));
      }

      sec.querySelector('[data-nf-filter-cat]')?.addEventListener('click', openCatFilter);
      sec.querySelector('[data-nf-foot-cat]')?.addEventListener('click', openCatFilter);
      wrap.appendChild(sec);
    });
  }

  let activeCatViewId = null;
  let lastOriginView = { type: 'home', catId: null };

  function getOriginLabel() {
    if (lastOriginView.type === 'cat' && lastOriginView.catId) {
      if (lastOriginView.catId === 'all') return 'All Tools';
      const c = CATEGORY_DEFS.find((d) => d.id === lastOriginView.catId);
      return c ? c.title : 'All Tools';
    }
    return 'Home';
  }

  function syncBackButtonLabel() {
    const btnSpan = document.querySelector('#active-tool-view .back-to-tools-btn span');
    if (btnSpan) btnSpan.textContent = getOriginLabel();
  }

  function updateGlobalHeader(titleText, tagText) {
    const leftTitle = document.querySelector('#nf-global-header .nf-gh-left span:first-child');
    const leftTag = document.querySelector('#nf-global-header .nf-gh-tag');
    if (leftTitle) leftTitle.textContent = titleText;
    if (leftTag && tagText) leftTag.textContent = tagText;
  }

  function renderCategoryViewContent(query = '') {
    if (!activeCatViewId) return;
    const isAll = activeCatViewId === 'all';
    const isRecent = activeCatViewId === 'recent';
    const isFav = activeCatViewId === 'favorites';
    const cat = (isAll || isRecent || isFav) ? null : CATEGORY_DEFS.find((c) => c.id === activeCatViewId);
    if (!isAll && !isRecent && !isFav && !cat) return;

    let baseItems = allTools;
    if (isRecent) {
      baseItems = readList(RECENT_KEY).map((id) => toolsById.get(id)).filter(Boolean);
    } else if (isFav) {
      baseItems = readList(FAV_KEY).map((id) => toolsById.get(id)).filter(Boolean);
    } else if (!isAll) {
      baseItems = allTools.filter(cat.match);
    }
    const q = (query || '').trim().toLowerCase();
    const filtered = q
      ? baseItems.filter((t) => (t.name + ' ' + t.desc).toLowerCase().includes(q))
      : baseItems;

    const favSet = new Set(readList(FAV_KEY));
    const featWrap = document.getElementById('nf-cv-featured-wrap');
    const featGrid = document.getElementById('nf-cv-featured-grid');
    const grid = document.getElementById('nf-cv-grid');
    const emptyEl = document.getElementById('nf-cv-empty');
    const gridLabel = document.getElementById('nf-cv-grid-label');

    if (featWrap && featGrid) {
      if (!isAll && !isRecent && !isFav && !q && cat.featured && cat.featured.length) {
        const featItems = cat.featured.map((id) => baseItems.find((t) => t.id === id)).filter(Boolean);
        featGrid.innerHTML = '';
        featGrid.classList.toggle('nf-featured-two', featItems.length === 2);
        featItems.forEach((t) => featGrid.appendChild(buildFeaturedCard(t, favSet, cat.id)));
        featWrap.classList.toggle('hidden', featItems.length === 0);
      } else {
        featWrap.classList.add('hidden');
      }
    }

    if (gridLabel) {
      gridLabel.textContent = q
        ? `Matching tools (${filtered.length})`
        : isRecent ? `Recently opened (${baseItems.length})`
        : isFav ? `Pinned favorites (${baseItems.length})`
        : isAll ? `All ${baseItems.length} tools`
        : `All tools in ${cat.shortTitle || cat.title} (${baseItems.length})`;
    }

    if (grid) {
      grid.innerHTML = '';
      filtered.forEach((t) => grid.appendChild(buildToolCard(t, favSet)));
    }
    if (emptyEl) {
      emptyEl.textContent = isRecent && !baseItems.length
        ? 'No recent tools yet. Open any tool to see it here.'
        : isFav && !baseItems.length
        ? 'No favorite tools yet. Tap the star icon on any tool to pin it here.'
        : 'No matching tools in this category.';
      emptyEl.classList.toggle('hidden', filtered.length > 0);
    }
  }

  function openCategoryView(catId, updateHash = true) {
    closeMobileDrawer();
    const isAll = catId === 'all';
    const isRecent = catId === 'recent';
    const isFav = catId === 'favorites';
    const cat = (isAll || isRecent || isFav) ? null : CATEGORY_DEFS.find((c) => c.id === catId);
    if (!isAll && !isRecent && !isFav && !cat) return;

    const activeToolView = document.getElementById('active-tool-view');
    if (activeToolView && !activeToolView.classList.contains('hidden')) {
      if (typeof App !== 'undefined' && App.showHomeView) App.showHomeView();
    }

    activeCatViewId = catId;
    document.body.classList.add('nf-cat-view-active');
    document.getElementById('nf-category-view')?.classList.remove('hidden');

    const items = isRecent
      ? readList(RECENT_KEY).map((id) => toolsById.get(id)).filter(Boolean)
      : isFav
      ? readList(FAV_KEY).map((id) => toolsById.get(id)).filter(Boolean)
      : isAll ? allTools : allTools.filter(cat.match);

    const eyebrow = document.getElementById('nf-cv-eyebrow');
    const title = document.getElementById('nf-cv-title');
    const desc = document.getElementById('nf-cv-desc');
    const crumb = document.getElementById('nf-cv-crumb');
    const count = document.getElementById('nf-cv-count');
    const searchEl = document.getElementById('nf-cv-search');

    if (isRecent) {
      if (eyebrow) eyebrow.textContent = 'YOUR WORKSPACE';
      if (title) title.textContent = 'Recent Tools';
      if (desc) desc.textContent = 'Tools you recently opened on this device, stored only in your browser.';
      if (crumb) crumb.textContent = 'Home / Recent Tools';
      updateGlobalHeader('Recent Tools', `${items.length} tools`);
      setSidebarActive(document.getElementById('nf-nav-recent'));
      document.getElementById('nf-cv-clear-recent')?.classList.toggle('hidden', items.length === 0);
    } else if (isFav) {
      document.getElementById('nf-cv-clear-recent')?.classList.add('hidden');
      if (eyebrow) eyebrow.textContent = 'YOUR WORKSPACE';
      if (title) title.textContent = 'Favorites';
      if (desc) desc.textContent = 'Your starred tools for instant one-click access, stored locally in your browser.';
      if (crumb) crumb.textContent = 'Home / Favorites';
      updateGlobalHeader('Favorites', `${items.length} tools`);
      setSidebarActive(document.getElementById('nf-nav-favorites'));
    } else if (isAll) {
      document.getElementById('nf-cv-clear-recent')?.classList.add('hidden');
      if (eyebrow) eyebrow.textContent = 'ALL CATEGORIES';
      if (title) title.textContent = 'All Tools';
      if (desc) desc.textContent = 'Browse every local, privacy-first utility inside Veltora. Zero uploads, zero accounts.';
      if (crumb) crumb.textContent = 'Home / All Tools';
      updateGlobalHeader('All Tools', `${items.length} Local Tools`);
      setSidebarActive(document.getElementById('nf-nav-all'));
    } else {
      document.getElementById('nf-cv-clear-recent')?.classList.add('hidden');
      if (eyebrow) eyebrow.innerHTML = `${cat.num} &mdash; ${escapeHtml(cat.title.toUpperCase())}`;
      if (title) title.textContent = cat.title;
      if (desc) desc.textContent = cat.desc;
      if (crumb) crumb.textContent = `Home / ${cat.num} — ${cat.title}`;
      updateGlobalHeader(`${cat.num} — ${cat.title}`, `${items.length} tools`);
      setSidebarActive(document.querySelector(`#nf-sb-categories [data-nf-cat-btn="${cat.id}"]`));
    }
    if (count) count.textContent = `${items.length} tools`;
    if (searchEl) searchEl.value = '';

    renderCategoryViewContent('');
    if (updateHash) {
      const targetHash = `#cat/${catId}`;
      if (location.hash !== targetHash) history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function closeCategoryView(clearHash = false) {
    activeCatViewId = null;
    document.body.classList.remove('nf-cat-view-active');
    document.getElementById('nf-category-view')?.classList.add('hidden');
    updateGlobalHeader('Veltora Workspace', `${allTools.length} Local Tools`);
    if (clearHash && location.hash.startsWith('#cat/')) {
      history.pushState(null, '', location.pathname + location.search);
    }
  }

  function renderAllShelves() {
    renderRecentShelf();
    renderFavoritesShelf();
    renderNumberedCategories();
    if (activeCatViewId) {
      renderCategoryViewContent(document.getElementById('nf-cv-search')?.value || '');
    }
  }

  function setSidebarActive(btn) {
    document.querySelectorAll('#nf-sidebar .nf-sb-item').forEach((el) => el.classList.remove('active'));
    if (btn) btn.classList.add('active');
  }

  function closeMobileDrawer() {
    document.getElementById('nf-sidebar')?.classList.remove('open');
    document.getElementById('nf-mobile-backdrop')?.classList.remove('open');
  }

  function jumpToSection(sectionId, btn) {
    closeMobileDrawer();
    closeCategoryView(true);
    const isHomeVisible = !document.getElementById('hero-section')?.classList.contains('hidden');
    if (!isHomeVisible && typeof App !== 'undefined' && App.showHomeView) {
      App.showHomeView();
    }
    setSidebarActive(btn);
    setTimeout(() => {
      const target = document.getElementById(sectionId);
      if (target) {
        if (target.classList.contains('hidden')) {
          target.classList.remove('hidden');
        }
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 40);
  }

  function syncHomeBrowseState() {
    const searchInput = document.getElementById('tool-search');
    const q = searchInput ? searchInput.value.trim() : '';
    const secSelect = document.getElementById('secondary-capability-filter');
    const secVal = secSelect ? secSelect.value : '';
    const activePill = document.querySelector('.filter-pill.active');
    const cat = activePill ? activePill.dataset.filter : 'all';
    const isBrowsingAll = (cat === 'all' || !cat) && !q && !secVal;

    const catsWrap = document.getElementById('nf-numbered-categories');
    document.body.classList.toggle('nf-home-browse', isBrowsingAll);
    if (catsWrap) catsWrap.classList.toggle('hidden', !isBrowsingAll);
  }

  function bindSidebarShell() {
    document.body.classList.add('nf-shell-active');

    if (readList(COLLAPSE_KEY)[0] === true || localStorage.getItem(COLLAPSE_KEY) === '1') {
      document.body.classList.add('nf-sidebar-collapsed');
    }

    const collapseBtn = document.getElementById('nf-sb-collapse-btn');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', () => {
        const collapsed = document.body.classList.toggle('nf-sidebar-collapsed');
        try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch (_) {}
      });
    }

    const mobToggle = document.getElementById('nf-mobile-menu-btn');
    const backdrop = document.getElementById('nf-mobile-backdrop');
    if (mobToggle) {
      mobToggle.addEventListener('click', () => {
        document.getElementById('nf-sidebar')?.classList.toggle('open');
        backdrop?.classList.toggle('open');
      });
    }
    if (backdrop) backdrop.addEventListener('click', closeMobileDrawer);

    const origThemeBtn = document.getElementById('theme-toggle-btn');
    ['nf-sb-theme-btn', 'nf-mobile-theme-btn', 'nf-gh-theme-btn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn && origThemeBtn) {
        btn.addEventListener('click', () => {
          origThemeBtn.click();
          syncThemeLabels();
        });
      }
    });
    syncThemeLabels();

    document.getElementById('nf-nav-home')?.addEventListener('click', (e) => {
      closeMobileDrawer();
      closeCategoryView(true);
      setSidebarActive(e.currentTarget);
      if (typeof App !== 'undefined') App.showHomeView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      syncHomeBrowseState();
    });
    document.getElementById('nf-nav-all')?.addEventListener('click', () => openCategoryView('all', true));
    document.getElementById('nf-cv-back-btn')?.addEventListener('click', () => {
      closeCategoryView(true);
      setSidebarActive(document.getElementById('nf-nav-home'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.getElementById('nf-cv-search')?.addEventListener('input', (e) => {
      renderCategoryViewContent(e.target.value);
    });
    document.getElementById('nf-nav-recent')?.addEventListener('click', () => openCategoryView('recent', true));
    document.getElementById('nf-nav-favorites')?.addEventListener('click', () => openCategoryView('favorites', true));
    document.getElementById('nf-sb-brand')?.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileDrawer();
      closeCategoryView(true);
      setSidebarActive(document.getElementById('nf-nav-home'));
      if (typeof App !== 'undefined') App.showHomeView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      syncHomeBrowseState();
    });

    const handleHashRoute = () => {
      const h = location.hash || '';
      if (h.startsWith('#cat/')) {
        const id = h.slice(5).trim();
        openCategoryView(id, false);
      } else if (activeCatViewId) {
        closeCategoryView(false);
        setSidebarActive(document.getElementById('nf-nav-home'));
      }
    };
    window.addEventListener('hashchange', handleHashRoute);
    if ((location.hash || '').startsWith('#cat/')) {
      setTimeout(handleHashRoute, 30);
    }

    document.getElementById('nf-cv-clear-recent')?.addEventListener('click', () => {
      writeList(RECENT_KEY, []);
      recentExpanded = false;
      renderRecentShelf();
      if (activeCatViewId === 'recent') {
        const count = document.getElementById('nf-cv-count');
        const searchEl = document.getElementById('nf-cv-search');
        if (count) count.textContent = '0 tools';
        if (searchEl) searchEl.value = '';
        updateGlobalHeader('Recent Tools', '0 tools');
        document.getElementById('nf-cv-clear-recent')?.classList.add('hidden');
        renderCategoryViewContent('');
      }
    });
    document.getElementById('nf-recent-view-all')?.addEventListener('click', () => openCategoryView('recent', true));
    document.getElementById('nf-favorites-view-all')?.addEventListener('click', () => openCategoryView('favorites', true));

    const sbSearch = document.getElementById('nf-sb-search');
    const sbClear = document.getElementById('nf-sb-search-clear');
    const mainSearch = document.getElementById('tool-search');
    const mainClear = document.getElementById('tool-search-clear');

    if (sbSearch && mainSearch) {
      sbSearch.addEventListener('input', () => {
        const val = sbSearch.value;
        sbClear?.classList.toggle('hidden', !val);
        const isHomeVisible = !document.getElementById('hero-section')?.classList.contains('hidden');
        if (!isHomeVisible && typeof App !== 'undefined' && App.showHomeView) {
          App.showHomeView();
        }
        mainSearch.value = val;
        mainSearch.dispatchEvent(new Event('input', { bubbles: true }));
        setTimeout(() => {
          syncHomeBrowseState();
          if (val.trim()) {
            document.getElementById('tools-grid-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 25);
      });

      sbClear?.addEventListener('click', () => {
        sbSearch.value = '';
        sbClear.classList.add('hidden');
        mainSearch.value = '';
        mainSearch.dispatchEvent(new Event('input', { bubbles: true }));
        setTimeout(syncHomeBrowseState, 25);
      });

      mainSearch.addEventListener('input', () => {
        if (sbSearch.value !== mainSearch.value) {
          sbSearch.value = mainSearch.value;
          sbClear?.classList.toggle('hidden', !mainSearch.value);
        }
      });

      mainClear?.addEventListener('click', () => {
        sbSearch.value = '';
        sbClear?.classList.add('hidden');
      });
    }

    document.getElementById('nf-sb-search-collapsed-btn')?.addEventListener('click', () => {
      document.body.classList.remove('nf-sidebar-collapsed');
      try { localStorage.setItem(COLLAPSE_KEY, '0'); } catch (_) {}
      setTimeout(() => document.getElementById('nf-sb-search')?.focus(), 180);
    });

    mainSearch?.addEventListener('input', () => setTimeout(syncHomeBrowseState, 20));
    mainClear?.addEventListener('click', () => setTimeout(syncHomeBrowseState, 20));
    document.getElementById('secondary-capability-filter')?.addEventListener('change', () => setTimeout(syncHomeBrowseState, 20));
    document.querySelectorAll('.filter-pill').forEach((p) => {
      p.addEventListener('click', () => setTimeout(syncHomeBrowseState, 20));
    });
  }

  function syncThemeLabels() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const lbl = document.getElementById('nf-sb-theme-label');
    if (lbl) lbl.textContent = isDark ? 'Light Mode' : 'Dark Mode';
    const ghLbl = document.getElementById('nf-gh-theme-label');
    if (ghLbl) ghLbl.textContent = isDark ? 'Light' : 'Dark';
  }

  function init() {
    if (typeof App === 'undefined' || typeof App.getTools !== 'function') {
      setTimeout(init, 60);
      return;
    }
    allTools = App.getTools();
    toolsById = new Map(allTools.map((t) => [t.id, t]));
    bindSidebarShell();
    renderAllShelves();
    syncHomeBrowseState();

    const origOpen = App.openTool;
    if (typeof origOpen === 'function' && !origOpen.__nfWrapped) {
      const wrapped = function (toolId, preloadedFiles) {
        if (activeCatViewId) {
          lastOriginView = { type: 'cat', catId: activeCatViewId };
        } else {
          lastOriginView = { type: 'home', catId: null };
        }
        closeCategoryView(false);
        recordRecent(toolId);
        const result = origOpen.call(this, toolId, preloadedFiles);
        syncBackButtonLabel();
        return result;
      };
      wrapped.__nfWrapped = true;
      App.openTool = wrapped;
    }

    const backBtn = document.querySelector('#active-tool-view .back-to-tools-btn');
    if (backBtn && !backBtn.__nfBound) {
      backBtn.__nfBound = true;
      backBtn.addEventListener('click', (e) => {
        if (lastOriginView.type === 'cat' && lastOriginView.catId) {
          e.preventDefault();
          e.stopImmediatePropagation();
          const targetCat = lastOriginView.catId;
          lastOriginView = { type: 'home', catId: null };
          openCategoryView(targetCat, true);
        }
      }, true);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
