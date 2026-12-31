
(function () {
  'use strict';

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('fileforge_theme', theme);
    } catch (_e) {  }

    const sun = document.getElementById('theme-icon-sun');
    const moon = document.getElementById('theme-icon-moon');
    if (sun && moon) {
      if (theme === 'dark') {
        sun.classList.remove('hidden');
        moon.classList.add('hidden');
      } else {
        sun.classList.add('hidden');
        moon.classList.remove('hidden');
      }
    }
  }

  function switchThemeSmoothly(theme, triggerEl, event) {
    const reducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      applyTheme(theme);
      return;
    }

    if (typeof document.startViewTransition === 'function') {
      let x = window.innerWidth / 2;
      let y = 24;
      if (event && typeof event.clientX === 'number' && event.clientX > 0) {
        x = event.clientX;
        y = event.clientY;
      } else if (triggerEl && typeof triggerEl.getBoundingClientRect === 'function') {
        const rect = triggerEl.getBoundingClientRect();
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const transition = document.startViewTransition(() => {
        applyTheme(theme);
      });

      if (transition && transition.ready && typeof document.documentElement.animate === 'function') {
        transition.ready.then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`
              ]
            },
            {
              duration: 420,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)'
            }
          );
        }).catch(() => {});
      }
      return;
    }

    if (document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.add('theme-transitioning');
      clearTimeout(switchThemeSmoothly._timer);
      switchThemeSmoothly._timer = setTimeout(() => {
        document.documentElement.classList.remove('theme-transitioning');
      }, 320);
    }
    applyTheme(theme);
  }

  function showToast(msg) {
    const toast = document.getElementById('info-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 3200);
  }

  function initThemeAndNav() {
    let saved = 'light';
    try {
      saved = localStorage.getItem('fileforge_theme') || 'light';
    } catch (_e) {  }
    applyTheme(saved);

    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', (e) => {
        const current = document.documentElement.getAttribute('data-theme') || 'light';
        switchThemeSmoothly(current === 'dark' ? 'light' : 'dark', themeBtn, e);
      });
    }

    const menuToggle = document.getElementById('mobile-menu-toggle');
    const mobileNav = document.getElementById('mobile-nav');
    const mobileBackdrop = document.getElementById('mobile-nav-backdrop');
    const mobileClose = document.getElementById('mobile-nav-close');

    function closeDrawer() {
      if (mobileNav) mobileNav.classList.remove('open');
      if (mobileBackdrop) mobileBackdrop.classList.remove('open');
      document.body.style.overflow = '';
    }

    if (menuToggle && mobileNav && mobileBackdrop) {
      menuToggle.addEventListener('click', () => {
        mobileNav.classList.add('open');
        mobileBackdrop.classList.add('open');
        document.body.style.overflow = 'hidden';
      });
      mobileBackdrop.addEventListener('click', closeDrawer);
    }
    if (mobileClose) mobileClose.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawer();
    });
  }

  function initPrivacyCenter() {
    const statusPill = document.getElementById('network-status-pill');
    const statusText = document.getElementById('network-status-text');
    function updateOnlineStatus() {
      if (!statusPill || !statusText) return;
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      statusPill.classList.toggle('is-offline', !online);
      statusText.textContent = online ? 'Online (assets loaded)' : 'Offline mode';
    }
    updateOnlineStatus();
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    const storageDetail = document.getElementById('local-storage-summary');
    const clearBtn = document.getElementById('clear-local-data-btn');

    function refreshStorageSummary() {
      if (!storageDetail) return;
      try {
        const keys = [];
        let bytes = 0;
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k.startsWith('fileforge') || k.startsWith('qr') || k.startsWith('veltora'))) {
            keys.push(k);
            bytes += k.length + (localStorage.getItem(k) || '').length;
          }
        }
        storageDetail.textContent = keys.length === 0
          ? '0 saved keys (0 bytes) in this browser'
          : `${keys.length} preference key(s) · ~${bytes} characters (${keys.join(', ')})`;
      } catch (_e) {
        storageDetail.textContent = 'Browser storage unavailable or restricted';
      }
    }
    refreshStorageSummary();

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        try {
          const toRemove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.startsWith('fileforge') || k.startsWith('qr') || k.startsWith('veltora'))) {
              toRemove.push(k);
            }
          }
          toRemove.forEach((k) => localStorage.removeItem(k));
          applyTheme('light');
          refreshStorageSummary();
          showToast('Local Veltora preferences cleared from this browser.');
        } catch (_e) {
          showToast('Unable to access browser storage.');
        }
      });
    }

    const capMap = {
      'cap-workers': () => typeof Worker !== 'undefined',
      'cap-wasm': () => typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function',
      'cap-offscreen': () => typeof OffscreenCanvas !== 'undefined',
      'cap-crypto': () => Boolean(window.crypto && window.crypto.subtle),
      'cap-blob': () => Boolean(window.URL && typeof URL.createObjectURL === 'function'),
      'cap-webp': () => {
        try {
          const c = document.createElement('canvas');
          return c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
        } catch (_e) {
          return false;
        }
      },
      'cap-filereader': () => typeof FileReader !== 'undefined'
    };

    const memEl = document.getElementById('cap-memory');
    if (memEl) {
      if (typeof navigator !== 'undefined' && typeof navigator.deviceMemory === 'number') {
        memEl.textContent = `~${navigator.deviceMemory} GB`;
        memEl.classList.add('is-supported');
      } else {
        memEl.textContent = 'Not exposed';
      }
    }
    const uaEl = document.getElementById('cap-ua');
    if (uaEl && typeof navigator !== 'undefined') {
      uaEl.textContent = navigator.userAgent || 'Unavailable';
    }

    Object.keys(capMap).forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      let ok = false;
      try {
        ok = Boolean(capMap[id]());
      } catch (_e) {
        ok = false;
      }
      el.textContent = ok ? 'Supported' : 'Unavailable';
      el.classList.toggle('is-supported', ok);
      el.classList.toggle('is-unavailable', !ok);
    });
  }

  function initInfoFeedbackModal() {
    const triggers = document.querySelectorAll('.open-info-feedback');
    if (!triggers || triggers.length === 0) return;

    const GOOGLE_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSfvlTN-fyCr5GdGi3RpOoOHdERjCz92T53LxAxIdkKMbGQsWA/formResponse';
    const ENTRY_CATEGORY = 'entry.2130251572';
    const ENTRY_TOOL = 'entry.1075406008';
    const ENTRY_MESSAGE = 'entry.1066923060';
    const ENTRY_APP_INFO = 'entry.294959004';

    const modal = document.createElement('div');
    modal.id = 'info-feedback-modal';
    modal.className = 'info-fb-backdrop hidden';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'info-fb-title');
    modal.innerHTML = `
      <div class="info-fb-card">
        <div class="info-fb-header">
          <h3 class="info-fb-title" id="info-fb-title">
            <svg style="width: 20px; height: 20px; color: var(--color-primary);" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            <span>Feedback &amp; Report an Issue</span>
          </h3>
          <button type="button" class="info-fb-close" id="info-fb-close" aria-label="Close modal">✕</button>
        </div>

        <div id="info-fb-form-step" style="display: flex; flex-direction: column; gap: 12px;">
          <div>
            <div class="info-fb-label"><span>Type</span></div>
            <div class="info-fb-chips" id="info-fb-chips">
              <button type="button" class="info-fb-chip active" data-category="Bug Report">Bug Report</button>
              <button type="button" class="info-fb-chip" data-category="Feedback">Feedback</button>
              <button type="button" class="info-fb-chip" data-category="Feature Request">New Feature</button>
            </div>
          </div>

          <div>
            <label for="info-fb-tool" class="info-fb-label"><span>Related Tool / Page</span></label>
            <select id="info-fb-tool" class="info-fb-input">
              <option value="General Website">General Website / Navigation</option>
              <option value="PVC Card Maker">PVC Card Maker</option>
              <option value="Passport Photo Maker">Passport Photo Maker</option>
              <option value="PDF Protect">PDF Protect</option>
              <option value="PDF Compressor / Merger / Splitter">PDF Compressor / Merger / Splitter</option>
              <option value="Image Tools">Image Tools (Resize / Crop / Convert)</option>
              <option value="QR Code Generator">QR Code Generator</option>
              <option value="Privacy / About / Terms Page">Privacy / About / Terms Page</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <div class="info-fb-label">
              <label for="info-fb-message">Message *</label>
              <span id="info-fb-counter" style="font-size: 0.74rem; color: var(--text-muted);">0 / 1500</span>
            </div>
            <textarea id="info-fb-message" class="info-fb-input info-fb-textarea" rows="4" maxlength="1500" placeholder="Describe the issue or suggestion clearly..."></textarea>
          </div>

          <div id="info-fb-error" class="info-fb-error hidden"></div>

          <div class="info-fb-privacy">
            <div id="info-fb-info-preview" style="font-weight: 600; color: var(--text-primary); margin-bottom: 2px;">Includes: Veltora Web Browser</div>
            <div>Only your message, category, and browser platform are sent directly (no email required, zero files uploaded).</div>
          </div>

          <div class="info-fb-actions">
            <button type="button" class="info-fb-btn info-fb-btn-secondary" id="info-fb-cancel">Cancel</button>
            <button type="button" class="info-fb-btn info-fb-btn-primary" id="info-fb-submit">Submit Feedback</button>
          </div>
        </div>

        <div id="info-fb-success-step" class="info-fb-hidden" style="text-align: center; padding: 14px 6px;">
          <div style="width: 46px; height: 46px; border-radius: 50%; background: rgba(34, 197, 94, 0.14); color: #16a34a; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px;">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <div style="font-size: 1.05rem; font-weight: 700; color: var(--text-primary); margin-bottom: 6px;">Thank You!</div>
          <div style="font-size: 0.85rem; color: var(--text-secondary); line-height: 1.5; margin-bottom: 16px;">
            Your feedback/issue report has been submitted directly.
          </div>
          <button type="button" class="info-fb-btn info-fb-btn-primary" id="info-fb-done" style="min-width: 140px;">Done</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const formStep = document.getElementById('info-fb-form-step');
    const successStep = document.getElementById('info-fb-success-step');
    const closeBtn = document.getElementById('info-fb-close');
    const cancelBtn = document.getElementById('info-fb-cancel');
    const doneBtn = document.getElementById('info-fb-done');
    const chips = modal.querySelectorAll('.info-fb-chip');
    const toolSelect = document.getElementById('info-fb-tool');
    const msgEl = document.getElementById('info-fb-message');
    const counterEl = document.getElementById('info-fb-counter');
    const errEl = document.getElementById('info-fb-error');
    const infoEl = document.getElementById('info-fb-info-preview');
    const submitBtn = document.getElementById('info-fb-submit');

    let selectedCategory = 'Bug Report';
    let isSubmitting = false;

    function getInfoString() {
      const plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || 'Browser';
      const isMob = /Android|iPhone|iPad/i.test(navigator.userAgent || '') ? 'Mobile Browser' : 'Desktop Browser';
      return `Veltora Web v2.1.0 · ${isMob} (${plat})`;
    }

    function setCategory(cat) {
      selectedCategory = cat || 'Feedback';
      chips.forEach((c) => c.classList.toggle('active', c.dataset.category === selectedCategory));
    }

    function openInfoFeedback(cat) {
      setCategory(cat || 'Feedback');
      if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }
      if (toolSelect) toolSelect.value = 'Privacy / About / Terms Page';
      if (infoEl) infoEl.textContent = `Includes: ${getInfoString()}`;
      if (counterEl && msgEl) counterEl.textContent = `${msgEl.value.length} / 1500`;
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Feedback';
      if (formStep) formStep.classList.remove('info-fb-hidden');
      if (successStep) successStep.classList.add('info-fb-hidden');
      modal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }

    function closeInfoFeedback() {
      if (isSubmitting) return;
      modal.classList.add('hidden');
      document.body.style.overflow = '';
    }

    triggers.forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        openInfoFeedback(el.dataset.fbCategory || 'Feedback');
      });
    });

    closeBtn.addEventListener('click', closeInfoFeedback);
    cancelBtn.addEventListener('click', closeInfoFeedback);
    doneBtn.addEventListener('click', closeInfoFeedback);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeInfoFeedback(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeInfoFeedback();
    });

    chips.forEach((c) => c.addEventListener('click', () => setCategory(c.dataset.category)));

    if (msgEl && counterEl) {
      msgEl.addEventListener('input', () => {
        counterEl.textContent = `${msgEl.value.length} / 1500`;
        if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }
      });
    }

    submitBtn.addEventListener('click', async () => {
      if (isSubmitting) return;
      if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }

      const msg = (msgEl ? msgEl.value : '').trim();
      if (msg.length < 5) {
        errEl.textContent = 'Please write at least 5 characters so we understand your feedback.';
        errEl.classList.remove('hidden');
        if (msgEl) msgEl.focus();
        return;
      }

      if (navigator.onLine === false) {
        errEl.textContent = 'You appear to be offline. Please connect to the internet to submit.';
        errEl.classList.remove('hidden');
        return;
      }

      isSubmitting = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';

      try {
        const params = new URLSearchParams();
        params.append(ENTRY_CATEGORY, selectedCategory);
        params.append(ENTRY_TOOL, toolSelect ? toolSelect.value : 'Privacy / About / Terms Page');
        params.append(ENTRY_MESSAGE, msg);
        params.append(ENTRY_APP_INFO, getInfoString());

        await fetch(GOOGLE_FORM_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: params.toString()
        });

        if (msgEl) msgEl.value = '';
        if (counterEl) counterEl.textContent = '0 / 1500';
        if (formStep) formStep.classList.add('info-fb-hidden');
        if (successStep) successStep.classList.remove('info-fb-hidden');
        showToast('Thank you! Feedback submitted.');
      } catch (_err) {
        errEl.textContent = 'Unable to send feedback. Please check your internet connection.';
        errEl.classList.remove('hidden');
      } finally {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Feedback';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initThemeAndNav();
    initPrivacyCenter();
    initInfoFeedbackModal();
  });
})();
