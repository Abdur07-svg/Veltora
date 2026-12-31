

(() => {
  const COLLAPSE_KEY = 'veltora_sidebar_collapsed_v1';
  const CATS = [
    ['PDF Tools', 'pdf', 23],
    ['Image Tools', 'image', 28],
    ['Convert', 'convert', 26],
    ['Edit & Organize', 'edit', 28],
    ['Security & Privacy', 'security', 4],
    ['File & Utilities', 'file', 11]
  ];
  const CAT_ICONS = {
    pdf: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/></svg>`,
    image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L5 21"/></svg>`,
    convert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    security: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
    file: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7h-9l-2-2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/></svg>`
  };

  function currentPage() {
    const p = (location.pathname.split('/').pop() || '').toLowerCase();
    if (p.includes('about')) return 'about';
    if (p.includes('privacy')) return 'privacy';
    if (p.includes('terms')) return 'terms';
    return '';
  }

  function injectSidebar() {
    if (document.getElementById('nf-sidebar')) return;
    const page = currentPage();
    document.body.classList.add('nf-shell-active', 'nf-info-shell');
    if (localStorage.getItem(COLLAPSE_KEY) === '1') {
      document.body.classList.add('nf-sidebar-collapsed');
    }

    const mobileBar = document.createElement('div');
    mobileBar.className = 'nf-mobile-bar';
    mobileBar.innerHTML = `
      <button type="button" id="nf-mobile-menu-btn" class="nf-mobile-menu-btn" aria-label="Open navigation">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
      </button>
      <a href="index.html" class="nf-sb-brand" aria-label="Veltora Home">
        <img src="assets/icons/Fileforge Logo.png" alt="Veltora" class="nf-sb-logo">
        <span class="nf-sb-brand-name">Veltora</span>
      </a>
      <button type="button" id="nf-mobile-theme-btn" class="nf-mobile-theme-btn" aria-label="Toggle theme">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
    `;

    const backdrop = document.createElement('div');
    backdrop.id = 'nf-mobile-backdrop';
    backdrop.className = 'nf-mobile-backdrop';

    const aside = document.createElement('aside');
    aside.id = 'nf-sidebar';
    aside.className = 'nf-sidebar';
    aside.setAttribute('aria-label', 'Veltora Navigation');
    aside.innerHTML = `
      <div class="nf-sb-head">
        <a href="index.html" class="nf-sb-brand" aria-label="Veltora Home">
          <img src="assets/icons/Fileforge Logo.png" alt="Veltora Logo" class="nf-sb-logo">
          <span class="nf-sb-brand-name">Veltora</span>
        </a>
        <button type="button" id="nf-sb-collapse-btn" class="nf-sb-collapse-btn" aria-label="Toggle sidebar" title="Toggle sidebar">
          <svg class="nf-icon-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/></svg>
          <svg class="nf-icon-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/></svg>
        </button>
      </div>
      <div class="nf-sb-scroll">
        <div class="nf-sb-group">
          <a href="index.html" class="nf-sb-item" title="Home">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>
            <span class="nf-sb-label">Home</span>
          </a>
          <a href="index.html#cat/all" class="nf-sb-item" title="All Tools">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
            <span class="nf-sb-label">All Tools</span>
            <span class="nf-sb-count">60</span>
          </a>
          <a href="about.html" class="nf-sb-item ${page === 'about' ? 'active' : ''}" title="About">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><circle cx="12" cy="8" r=".8" fill="currentColor"/></svg>
            <span class="nf-sb-label">About</span>
          </a>
        </div>
        <div class="nf-sb-group">
          <div class="nf-sb-group-label">Tools</div>
          ${CATS.map(([label, id, count]) => `
            <a href="index.html#cat/${id}" class="nf-sb-item" title="${label}">
              <span class="nf-sb-cat-tile nf-icon-${id}">${CAT_ICONS[id] || CAT_ICONS.file}</span>
              <span class="nf-sb-label">${label}</span>
              <span class="nf-sb-count">${count}</span>
            </a>
          `).join('')}
        </div>
      </div>
      <div class="nf-sb-foot">
        <nav class="nf-sb-sublinks" aria-label="Quick links">
          <a href="mobile-app.html">App</a>
          <a href="about.html" class="${page === 'about' ? 'is-active' : ''}">About</a>
          <a href="privacy.html" class="${page === 'privacy' ? 'is-active' : ''}">Privacy</a>
          <a href="terms.html" class="${page === 'terms' ? 'is-active' : ''}">Terms</a>
        </nav>
      </div>
    `;

    const globalHeader = document.createElement('div');
    globalHeader.id = 'nf-global-header';
    globalHeader.className = 'nf-global-header';
    const titleMap = { about: 'About Veltora', privacy: 'Privacy Center', terms: 'Terms of Use' };
    globalHeader.innerHTML = `
      <div class="nf-gh-left">
        <span>${titleMap[page] || 'Veltora'}</span>
        <span class="nf-gh-tag">Local Browser</span>
      </div>
      <div class="nf-gh-right">
        <a href="privacy.html" class="nf-gh-local-pill" title="100% local browser processing — zero uploads">
          <span class="nf-live-dot" aria-hidden="true"></span>
          <span>Local</span>
        </a>
        <button type="button" id="nf-gh-theme-btn" class="nf-gh-theme-btn" aria-label="Toggle theme">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
          <span id="nf-gh-theme-label">${document.documentElement.getAttribute('data-theme') === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    `;

    document.body.prepend(globalHeader);
    document.body.prepend(aside);
    document.body.prepend(backdrop);
    document.body.prepend(mobileBar);

    document.getElementById('nf-sb-collapse-btn')?.addEventListener('click', () => {
      const collapsed = document.body.classList.toggle('nf-sidebar-collapsed');
      try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch (_) {}
    });

    const closeDrawer = () => {
      aside.classList.remove('open');
      backdrop.classList.remove('open');
    };
    document.getElementById('nf-mobile-menu-btn')?.addEventListener('click', () => {
      aside.classList.toggle('open');
      backdrop.classList.toggle('open');
    });
    backdrop.addEventListener('click', closeDrawer);

    const toggleTheme = () => {
      const orig = document.getElementById('theme-toggle-btn');
      if (orig) {
        orig.click();
      } else {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('veltora_theme', next); } catch (_) {}
      }
      const lbl = document.getElementById('nf-gh-theme-label');
      if (lbl) lbl.textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? 'Light' : 'Dark';
    };
    document.getElementById('nf-gh-theme-btn')?.addEventListener('click', toggleTheme);
    document.getElementById('nf-mobile-theme-btn')?.addEventListener('click', toggleTheme);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectSidebar);
  } else {
    injectSidebar();
  }
})();
