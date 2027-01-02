const MobileApp = (() => {

  let currentToolId = null;
  let appInitialized = false;
  const toolResets = {};
  const toolFileOpeners = {};

  function isAndroidApp() {
    if (typeof window.AndroidBridge !== 'undefined' && window.AndroidBridge !== null) return true;
    if (window.FileForgeAndroidApp === true || window.isAndroidAPK === true) return true;
    if (window.location.href.indexOf('android_asset') !== -1) return true;
    if (window.MobileUtils && window.MobileUtils.downloadManager && typeof window.MobileUtils.downloadManager.isAndroidApp === 'function') {
      return window.MobileUtils.downloadManager.isAndroidApp();
    }
    return false;
  }

  function registerToolReset(toolId, resetFn) {
    toolResets[toolId] = resetFn;
  }

  function registerToolOpener(toolId, openerFn) {
    toolFileOpeners[toolId] = openerFn;
  }

  function resetToolState(toolId) {
    if (toolId && typeof toolResets[toolId] === 'function') {
      try {
        toolResets[toolId]();
      } catch (e) {}
    }
  }

  const TOOLS = [
    {
      id: 'image-compressor',
      name: 'Image Compressor',
      category: 'image',
      desc: 'Reduce image file size quickly',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242M12 12v9m-4-4 4 4 4-4"/></svg>'
    },
    {
      id: 'pdf-compressor',
      name: 'PDF Compressor',
      category: 'pdf',
      desc: 'Compress and reduce PDF size',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6m-3 3 3 3 3-3"/></svg>'
    },
    {
      id: 'image-to-pdf',
      name: 'Image to PDF',
      category: 'pdf',
      desc: 'Convert multiple images to PDF',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>'
    },
    {
      id: 'pdf-to-jpg',
      name: 'PDF to JPG',
      category: 'pdf',
      desc: 'Extract PDF pages as JPG images',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M10 13l2 2 4-4"/></svg>'
    },
    {
      id: 'pdf-to-png',
      name: 'PDF to PNG',
      category: 'pdf',
      desc: 'Extract PDF pages as PNG images',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><circle cx="12" cy="14" r="3"/></svg>'
    },
    {
      id: 'jpg-to-png',
      name: 'JPG to PNG',
      category: 'image',
      desc: 'Convert JPG to lossless PNG',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 15 3-3 3 3"/></svg>'
    },
    {
      id: 'png-to-jpg',
      name: 'PNG to JPG',
      category: 'image',
      desc: 'Convert PNG to compact JPG',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 9 3 3 3-3"/></svg>'
    },
    {
      id: 'image-resizer',
      name: 'Image Resizer',
      category: 'image',
      desc: 'Touch & drag resize with finger',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>'
    },
    {
      id: 'image-converter',
      name: 'Image Converter',
      category: 'image',
      desc: 'Convert PNG, JPG, WebP, GIF, SVG',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>'
    },
    {
      id: 'pdf-merger',
      name: 'PDF Merger',
      category: 'pdf',
      desc: 'Combine multiple PDF files into one',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 2h8a2 2 0 0 1 2 2v12"/><path d="M4 6h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/></svg>'
    },
    {
      id: 'pdf-splitter',
      name: 'PDF Splitter',
      category: 'pdf',
      desc: 'Divide PDF by page ranges',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="18" rx="1"/><rect x="14" y="3" width="7" height="18" rx="1"/><path d="M12 6v12" stroke-dasharray="2 2"/></svg>'
    },
    {
      id: 'pdf-page-extractor',
      name: 'PDF Page Extractor',
      category: 'pdf',
      desc: 'Extract specific pages from PDF',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><polyline points="9 15 12 18 15 15"/></svg>'
    },
    {
      id: 'pdf-protect',
      name: 'PDF Protect',
      category: 'security',
      desc: 'Encrypt PDF with password & restrictions',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
    },
    {
      id: 'zip-creator',
      name: 'ZIP File Creator',
      category: 'archive',
      desc: 'Create ZIP archive with files & folders',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>'
    },
    {
      id: 'zip-extractor',
      name: 'ZIP File Extractor',
      category: 'archive',
      desc: 'Unzip archive and inspect files',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><polyline points="9 13 12 10 15 13"/><line x1="12" y1="10" x2="12" y2="17"/></svg>'
    },
    {
      id: 'download-all-zip',
      name: 'Download All as ZIP',
      category: 'archive',
      desc: 'Pack multiple files to a ZIP',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'
    },
    {
      id: 'qr-generator',
      name: 'QR Code Generator',
      category: 'utilities',
      desc: 'Create custom styled scannable QR codes',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>'
    },
    {
      id: 'barcode-generator',
      name: 'Barcode Generator',
      category: 'utilities',
      desc: 'Generate Code 128, EAN-13, EAN-8, UPC-A & Code 39 barcodes',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 5v14"/><path d="M7 5v14"/><path d="M10 5v14"/><path d="M14 5v14"/><path d="M17 5v14"/><path d="M21 5v14"/></svg>'
    }
  ];

  function bindFileTrigger(triggerEl, inputEl) {
    if (!triggerEl || !inputEl) return;
    triggerEl.addEventListener('click', (e) => {
      if (e.target !== inputEl) {
        MobileUtils.triggerHaptic('light');
        try { delete inputEl.files; } catch (err) {}
        inputEl.value = '';
        inputEl.click();
      }
    });
  }

  async function preflightPdfFile(file) {
    if (!file || !window.MobileUtils || typeof MobileUtils.verifyAndUnlockPdfFile !== 'function') return;
    try {
      const ok = await MobileUtils.verifyAndUnlockPdfFile(file);
      if (!ok) {
        MobileUtils.showToast('Locked PDF selected. You can unlock it when processing.', 'info');
      }
    } catch (err) {

    }
  }

  function handlePdfToolError(err, fallbackMsg) {
    if (window.MobileUtils && typeof MobileUtils.isPasswordCancelledError === 'function' && MobileUtils.isPasswordCancelledError(err)) {
      MobileUtils.showToast('PDF unlock cancelled', 'info');
      return;
    }
    MobileUtils.showToast((err && err.message) ? err.message : fallbackMsg, 'error');
  }

  function init() {
    initPreferences();
    renderToolCards();
    initNavigation();
    initSearchAndFilter();
    initToolControllers();
    initExitModal();
    appInitialized = true;

    handleHashChange();
    setTimeout(handleNativeIncomingFiles, 60);
  }

  function initPreferences() {
    const savedTheme = localStorage.getItem('fileforge_mobile_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    if (window.AndroidBridge && typeof window.AndroidBridge.setAppThemeDark === 'function') {
      try { window.AndroidBridge.setAppThemeDark(savedTheme === 'dark'); } catch (e) {}
    }
    const themeToggle = document.getElementById('toggle-dark-mode');
    if (themeToggle) {
      themeToggle.checked = savedTheme === 'dark';
      themeToggle.addEventListener('change', () => {
        MobileUtils.triggerHaptic('light');
        const theme = themeToggle.checked ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('fileforge_mobile_theme', theme);
        if (window.AndroidBridge && typeof window.AndroidBridge.setAppThemeDark === 'function') {
          try { window.AndroidBridge.setAppThemeDark(theme === 'dark'); } catch (e) {}
        }
      });
    }

    initMobileUpdateUi();
    initMobileFeedbackUi();

    const hapticEnabled = localStorage.getItem('fileforge_mobile_haptic') !== 'false';
    const hapticToggle = document.getElementById('toggle-haptic');
    if (hapticToggle) {
      hapticToggle.checked = hapticEnabled;
      hapticToggle.addEventListener('change', () => {
        localStorage.setItem('fileforge_mobile_haptic', hapticToggle.checked ? 'true' : 'false');
        if (hapticToggle.checked) MobileUtils.triggerHaptic('light');
      });
    }

    const exitConfirmEnabled = localStorage.getItem('fileforge_mobile_confirm_exit') !== 'false';
    const exitConfirmToggle = document.getElementById('toggle-confirm-exit');
    if (exitConfirmToggle) {
      exitConfirmToggle.checked = exitConfirmEnabled;
      exitConfirmToggle.addEventListener('change', () => {
        MobileUtils.triggerHaptic('light');
        localStorage.setItem('fileforge_mobile_confirm_exit', exitConfirmToggle.checked ? 'true' : 'false');
      });
    }

    const settingsBtn = document.getElementById('btn-open-settings');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        window.location.hash = '#settings';
      });
    }

    initMobilePrivacyCenter();
  }

  function initMobileUpdateUi() {
    const versionLine = document.getElementById('mobile-app-version-line');
    const subEl = document.getElementById('mobile-update-status-sub');
    const checkBtn = document.getElementById('btn-check-updates');

    const hasBridge = Boolean(
      window.AndroidBridge && typeof window.AndroidBridge.checkForUpdates === 'function'
    );

    if (hasBridge && typeof window.AndroidBridge.getAppVersionName === 'function') {
      try {
        const ver = window.AndroidBridge.getAppVersionName();
        if (ver) {
          if (versionLine) {
            versionLine.innerHTML = `Version ${ver} (Release Build) &bull; Developed by <a href="https://github.com/Abdur07-svg/" target="_blank" rel="noopener noreferrer" style="color: var(--color-primary); font-weight: 700; text-decoration: underline; text-underline-offset: 2px;">Abdur</a>`;
          }
          if (subEl) {
            subEl.textContent = `Current v${ver} · Tap to check GitHub Releases`;
          }
          const aboutTag = document.getElementById('mobile-about-version-tag');
          const aboutVer = document.getElementById('mobile-about-version-text');
          if (aboutTag) aboutTag.textContent = `v${ver}`;
          if (aboutVer) aboutVer.textContent = ver;
        }
      } catch (_e) {}
    } else if (subEl) {
      subEl.textContent = 'Automatic checks run inside Veltora Android APK';
    }

    let snoozedVersion = '';

    if (checkBtn) {
      checkBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        if (window.AndroidBridge && typeof window.AndroidBridge.checkForUpdates === 'function') {
          if (snoozedVersion && typeof window.AndroidBridge.showSnoozedUpdate === 'function') {
            window.AndroidBridge.showSnoozedUpdate();
            return;
          }
          if (subEl) subEl.textContent = 'Checking GitHub Releases...';
          window.AndroidBridge.checkForUpdates();
        } else {
          MobileUtils.showToast('Update checker runs inside the Veltora Android APK.');
        }
      });
    }

    window.VeltoraUpdateManager = {
      onNativeStatus(status, message, version) {
        if (status !== 'snoozed') {
          snoozedVersion = '';
        } else if (version) {
          snoozedVersion = version;
        }
        if (!subEl) return;
        if (status === 'checking') {
          subEl.textContent = 'Checking GitHub Releases...';
        } else if (status === 'available' && version) {
          subEl.textContent = `Update available: v${version}`;
        } else if (status === 'up_to_date') {
          subEl.textContent = message || (version ? `Up to date (v${version})` : 'Up to date');
        } else if (message) {
          subEl.textContent = message;
        }
      }
    };
  }

  function refreshMobilePrivacyCenter() {
    const summaryEl = document.getElementById('mobile-storage-summary');
    if (summaryEl) {
      try {
        const keys = [];
        let bytes = 0;
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k.startsWith('fileforge') || k.startsWith('qr'))) {
            keys.push(k);
            bytes += k.length + (localStorage.getItem(k) || '').length;
          }
        }
        summaryEl.textContent = keys.length === 0
          ? '0 saved keys (0 bytes) on this device'
          : `${keys.length} preference key(s) · ~${bytes} chars (${keys.join(', ')})`;
      } catch (_e) {
        summaryEl.textContent = 'Storage details unavailable';
      }
    }

    const capMap = {
      'mobile-cap-workers': () => typeof Worker !== 'undefined',
      'mobile-cap-offscreen': () => typeof OffscreenCanvas !== 'undefined',
      'mobile-cap-crypto': () => Boolean(window.crypto && window.crypto.subtle),
      'mobile-cap-webp': () => {
        try {
          const c = document.createElement('canvas');
          return c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
        } catch (_e) {
          return false;
        }
      },
      'mobile-cap-filereader': () => typeof FileReader !== 'undefined'
    };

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

  function initMobileFeedbackUi() {
    const GOOGLE_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSfvlTN-fyCr5GdGi3RpOoOHdERjCz92T53LxAxIdkKMbGQsWA/formResponse';
    const ENTRY_CATEGORY = 'entry.2130251572';
    const ENTRY_TOOL = 'entry.1075406008';
    const ENTRY_MESSAGE = 'entry.1066923060';
    const ENTRY_APP_INFO = 'entry.294959004';

    const reportBtn = document.getElementById('btn-open-report-problem');
    const feedbackBtn = document.getElementById('btn-open-send-feedback');
    const modal = document.getElementById('mobile-feedback-modal');
    const titleEl = document.getElementById('mobile-fb-title');
    const closeBtn = document.getElementById('mobile-fb-close-btn');
    const cancelBtn = document.getElementById('mobile-fb-cancel-btn');
    const doneBtn = document.getElementById('mobile-fb-done-btn');
    const formStep = document.getElementById('mobile-fb-form-step');
    const successStep = document.getElementById('mobile-fb-success-step');
    const categoryChips = document.querySelectorAll('#mobile-fb-category-group .mobile-fb-chip');
    const toolSelect = document.getElementById('mobile-fb-tool');
    const messageEl = document.getElementById('mobile-fb-message');
    const charCountEl = document.getElementById('mobile-fb-char-count');
    const errorEl = document.getElementById('mobile-fb-error');
    const appInfoEl = document.getElementById('mobile-fb-app-info-preview');
    const submitBtn = document.getElementById('mobile-fb-submit-btn');

    if (!modal || !submitBtn) return;

    let selectedCategory = 'Bug Report';
    let isSubmitting = false;
    let pendingNativeTimer = null;

    function buildAppInfoString() {
      let ver = '';
      let device = '';
      if (window.AndroidBridge) {
        try {
          if (typeof window.AndroidBridge.getAppVersionName === 'function') {
            ver = window.AndroidBridge.getAppVersionName() || '';
          }
          if (typeof window.AndroidBridge.getDeviceSummary === 'function') {
            device = window.AndroidBridge.getDeviceSummary() || '';
          }
        } catch (_e) {}
      }
      if (ver) {
        return `Veltora Android v${ver}${device ? ' · ' + device : ''}`;
      }
      return `Veltora Mobile Web · ${navigator.platform || 'Browser'}`;
    }

    function setCategory(cat) {
      selectedCategory = cat || 'Feedback';
      categoryChips.forEach(chip => {
        chip.classList.toggle('active', chip.getAttribute('data-category') === selectedCategory);
      });
      if (titleEl) {
        titleEl.textContent = selectedCategory === 'Bug Report' ? 'Report a Problem' : 'Send Feedback';
      }
    }

    function clearError() {
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
      }
    }

    function showError(msg) {
      if (errorEl) {
        errorEl.textContent = msg;
        errorEl.classList.remove('hidden');
      }
    }

    function setSubmitting(busy) {
      isSubmitting = busy;
      submitBtn.disabled = busy;
      submitBtn.textContent = busy ? 'Sending...' : 'Submit';
      if (cancelBtn) cancelBtn.disabled = busy;
    }

    function finishSuccess() {
      if (pendingNativeTimer) {
        clearTimeout(pendingNativeTimer);
        pendingNativeTimer = null;
      }
      setSubmitting(false);
      if (messageEl) messageEl.value = '';
      if (charCountEl) charCountEl.textContent = '0 / 1500';
      if (formStep) formStep.classList.add('hidden');
      if (successStep) successStep.classList.remove('hidden');
      MobileUtils.triggerHaptic('success');
    }

    function finishError(msg) {
      if (pendingNativeTimer) {
        clearTimeout(pendingNativeTimer);
        pendingNativeTimer = null;
      }
      setSubmitting(false);
      showError(msg || 'Could not submit feedback. Please check internet connection.');
      MobileUtils.triggerHaptic('warning');
    }

    window.VeltoraFeedbackManager = {
      onNativeResult(ok, msg) {
        if (!isSubmitting) return;
        if (ok) finishSuccess();
        else finishError(msg);
      }
    };

    function openModal(defaultCategory) {
      MobileUtils.triggerHaptic('light');
      setCategory(defaultCategory || 'Bug Report');
      clearError();
      setSubmitting(false);
      if (formStep) formStep.classList.remove('hidden');
      if (successStep) successStep.classList.add('hidden');
      if (appInfoEl) appInfoEl.textContent = `Includes: ${buildAppInfoString()}`;
      if (charCountEl && messageEl) charCountEl.textContent = `${messageEl.value.length} / 1500`;
      document.body.classList.add('modal-open');
      modal.classList.remove('hidden');
    }

    function closeModal() {
      if (isSubmitting) return;
      modal.classList.add('hidden');
      document.body.classList.remove('modal-open');
    }

    if (reportBtn) reportBtn.addEventListener('click', () => openModal('Bug Report'));
    if (feedbackBtn) feedbackBtn.addEventListener('click', () => openModal('Feedback'));
    document.querySelectorAll('.mobile-open-feedback-link').forEach(btn => {
      btn.addEventListener('click', () => openModal('Feedback'));
    });
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    if (doneBtn) doneBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    categoryChips.forEach(chip => {
      chip.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        setCategory(chip.getAttribute('data-category'));
      });
    });

    if (messageEl && charCountEl) {
      messageEl.addEventListener('input', () => {
        charCountEl.textContent = `${messageEl.value.length} / 1500`;
        clearError();
      });
    }

    submitBtn.addEventListener('click', async () => {
      if (isSubmitting) return;
      clearError();

      const msg = (messageEl ? messageEl.value : '').trim();
      if (msg.length < 5) {
        showError('Please write at least 5 characters so we understand your feedback.');
        if (messageEl) messageEl.focus();
        return;
      }

      if (navigator.onLine === false) {
        showError('You appear to be offline. Please connect to the internet to submit.');
        return;
      }

      const toolVal = toolSelect ? toolSelect.value : 'General App';
      const appInfo = buildAppInfoString();
      setSubmitting(true);

      if (window.AndroidBridge && typeof window.AndroidBridge.submitFeedback === 'function') {
        pendingNativeTimer = setTimeout(() => {
          finishError('Request timed out. Please check your internet connection and try again.');
        }, 15000);
        try {
          window.AndroidBridge.submitFeedback(selectedCategory, toolVal, msg, appInfo);
        } catch (err) {
          finishError('Unable to send from native bridge.');
        }
        return;
      }

      try {
        const params = new URLSearchParams();
        params.append(ENTRY_CATEGORY, selectedCategory);
        params.append(ENTRY_TOOL, toolVal);
        params.append(ENTRY_MESSAGE, msg);
        params.append(ENTRY_APP_INFO, appInfo);

        await fetch(GOOGLE_FORM_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: params.toString()
        });
        finishSuccess();
      } catch (err) {
        finishError('Could not connect. Please check your internet connection.');
      }
    });
  }

  function initMobilePrivacyCenter() {
    refreshMobilePrivacyCenter();
    const clearBtn = document.getElementById('mobile-clear-local-data-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('medium');
        try {
          const toRemove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.startsWith('fileforge') || k.startsWith('qr'))) {
              toRemove.push(k);
            }
          }
          toRemove.forEach((k) => localStorage.removeItem(k));
        } catch (_e) {  }

        document.documentElement.setAttribute('data-theme', 'light');
        const themeToggle = document.getElementById('toggle-dark-mode');
        if (themeToggle) themeToggle.checked = false;
        const hapticToggle = document.getElementById('toggle-haptic');
        if (hapticToggle) hapticToggle.checked = true;
        const exitConfirmToggle = document.getElementById('toggle-confirm-exit');
        if (exitConfirmToggle) exitConfirmToggle.checked = true;

        refreshMobilePrivacyCenter();
        if (window.MobileUtils && typeof MobileUtils.showToast === 'function') {
          MobileUtils.showToast('App preferences reset to defaults.');
        }
      });
    }
  }

  function initExitModal() {
    const modal = document.getElementById('mobile-exit-modal');
    const cancelBtn = document.getElementById('btn-cancel-exit');
    const confirmBtn = document.getElementById('btn-confirm-exit');

    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        hideExitModal();
      });
    }

    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        hideExitModal();
        if (window.AndroidBridge && typeof window.AndroidBridge.closeApp === 'function') {
          window.AndroidBridge.closeApp();
        } else {
          window.close();
        }
      });
    }

    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) hideExitModal();
      });
    }
  }

  function showExitModal() {
    const modal = document.getElementById('mobile-exit-modal');
    if (modal) modal.classList.remove('hidden');
  }

  function hideExitModal() {
    const modal = document.getElementById('mobile-exit-modal');
    if (modal) modal.classList.add('hidden');
  }

  function isExitModalOpen() {
    const modal = document.getElementById('mobile-exit-modal');
    return modal && !modal.classList.contains('hidden');
  }

  function renderToolCards() {
    const grid = document.getElementById('mobile-tool-grid');
    if (!grid) return;

    grid.innerHTML = TOOLS.map(tool => `
      <a href="#${tool.id}" class="mobile-tool-card" data-category="${tool.category}" data-id="${tool.id}">
        <div class="tool-card-icon">${tool.icon}</div>
        <div class="tool-card-info">
          <div class="tool-card-title">${tool.name}</div>
          <div class="tool-card-desc">${tool.desc}</div>
        </div>
        <div class="tool-card-arrow">
          <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clip-rule="evenodd"/></svg>
        </div>
      </a>
    `).join('');

    grid.querySelectorAll('.mobile-tool-card').forEach(card => {
      card.addEventListener('click', () => MobileUtils.triggerHaptic('light'));
    });
  }

  function initNavigation() {
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    window.addEventListener('pageshow', (e) => {
      if (isAndroidApp() || e.persisted) {
        handleHashChange();
      }
    });

    document.querySelectorAll('#mobile-settings-view .mobile-back-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        MobileUtils.triggerHaptic('light');
        window.location.hash = '';
      });
    });

    document.querySelectorAll('#mobile-about-view .mobile-back-btn, #mobile-privacy-view .mobile-back-btn, #mobile-terms-view .mobile-back-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        MobileUtils.triggerHaptic('light');
        window.location.hash = '#settings';
      });
    });

    document.querySelectorAll('#mobile-tool-container .mobile-back-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        MobileUtils.triggerHaptic('light');
        if (currentToolId === 'pdf-viewer' && launchedFromExternalNativePdf) {
          resetState('pdf-viewer');
          launchedFromExternalNativePdf = false;
          currentToolId = null;
          if (window.AndroidBridge && typeof window.AndroidBridge.closeApp === 'function') {
            window.AndroidBridge.closeApp();
            return;
          }
        }
        if (isAndroidApp() && currentToolId) {
          resetState(currentToolId);
        }
        window.location.hash = '';
      });
    });

    document.querySelectorAll('.mobile-home-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        MobileUtils.triggerHaptic('light');
        if (isAndroidApp() && currentToolId) {
          resetState(currentToolId);
        }
        window.location.hash = '';
      });
    });
  }

  function handleHashChange() {
    const hash = (window.location.hash || '').replace('#', '').trim();

    if (isExitModalOpen()) {
      hideExitModal();
    }

    if (currentToolId && hash === currentToolId) {
      return;
    }

    if (!hash || hash === 'home') {
      showHomeView();
    } else if (hash === 'settings') {
      showSettingsView();
    } else if (hash === 'about') {
      showDocView('mobile-about-view');
    } else if (hash === 'privacy') {
      showDocView('mobile-privacy-view');
    } else if (hash === 'terms') {
      showDocView('mobile-terms-view');
    } else if (hash === 'pdf-viewer') {
      showToolView('pdf-viewer');
    } else {
      const tool = TOOLS.find(t => t.id === hash);
      if (tool) {
        showToolView(tool.id);
      } else {
        showHomeView();
      }
    }
  }

  function hideAllScreens() {
    const homeView = document.getElementById('mobile-home-view');
    const settingsView = document.getElementById('mobile-settings-view');
    const aboutView = document.getElementById('mobile-about-view');
    const privacyView = document.getElementById('mobile-privacy-view');
    const termsView = document.getElementById('mobile-terms-view');
    const toolContainer = document.getElementById('mobile-tool-container');

    if (homeView) homeView.classList.add('hidden');
    if (settingsView) settingsView.classList.add('hidden');
    if (aboutView) aboutView.classList.add('hidden');
    if (privacyView) privacyView.classList.add('hidden');
    if (termsView) termsView.classList.add('hidden');
    if (toolContainer) toolContainer.classList.add('hidden');
  }

  function showHomeView() {
    if (isAndroidApp() || currentToolId) {
      resetState();
    }
    currentToolId = null;
    hideAllScreens();

    const homeView = document.getElementById('mobile-home-view');
    if (homeView) homeView.classList.remove('hidden');
    window.scrollTo(0, 0);
  }

  function showSettingsView() {
    if (isAndroidApp() || currentToolId) {
      resetState();
    }
    currentToolId = null;
    hideAllScreens();

    const settingsView = document.getElementById('mobile-settings-view');
    if (settingsView) settingsView.classList.remove('hidden');
    window.scrollTo(0, 0);
  }

  function showDocView(viewId) {
    if (isAndroidApp() || currentToolId) {
      resetState();
    }
    currentToolId = null;
    hideAllScreens();

    const docView = document.getElementById(viewId);
    if (docView) docView.classList.remove('hidden');
    if (viewId === 'mobile-privacy-view') {
      refreshMobilePrivacyCenter();
    }
    window.scrollTo(0, 0);
  }

  let preserveStagedToolOnce = null;
  let readingNativeIncoming = false;
  let launchedFromExternalNativePdf = false;

  function showToolView(toolId, options = {}) {
    const forceReset = Boolean(options && options.forceReset);
    const shouldPreserve = !forceReset && preserveStagedToolOnce === toolId;
    if (shouldPreserve) {
      preserveStagedToolOnce = null;
    } else if (toolId === 'qr-generator') {
      resetToolState('qr-generator');
    } else if (forceReset || isAndroidApp() || currentToolId !== toolId) {
      resetState(toolId);
    }
    currentToolId = toolId;
    hideAllScreens();

    const toolContainer = document.getElementById('mobile-tool-container');
    if (toolContainer) toolContainer.classList.remove('hidden');

    document.querySelectorAll('.mobile-tool-view').forEach(v => v.classList.add('hidden'));
    const activeView = document.getElementById(`tool-view-${toolId}`);
    if (activeView) {
      activeView.classList.remove('hidden');
    }
    window.scrollTo(0, 0);
  }

  function openToolWithFiles(toolId, filesOrFile) {
    const files = Array.isArray(filesOrFile)
      ? filesOrFile.filter(Boolean)
      : (filesOrFile ? [filesOrFile] : []);

    if (toolId !== 'pdf-viewer') {
      launchedFromExternalNativePdf = false;
    }
    preserveStagedToolOnce = null;
    showToolView(toolId, { forceReset: true });

    if (files.length > 0) {
      if (typeof toolFileOpeners[toolId] === 'function') {
        try {
          toolFileOpeners[toolId](files);
        } catch (err) {
          console.error('Failed to open files in tool:', err);
        }
      } else {
        const input = document.getElementById(`input-${toolId}`);
        if (input) {
          try {
            const allowMultiple = input.hasAttribute('multiple');
            const selectedList = allowMultiple ? files : [files[0]];
            let fileListObj = null;
            if (typeof DataTransfer !== 'undefined') {
              const dt = new DataTransfer();
              selectedList.forEach(f => dt.items.add(f));
              fileListObj = dt.files;
              try { input.files = fileListObj; } catch (e) {}
            }
            if (!input.files || input.files.length === 0) {
              const fallbackList = fileListObj || selectedList;
              Object.defineProperty(input, 'files', {
                value: fallbackList,
                configurable: true
              });
            }
            input.dispatchEvent(new Event('change', { bubbles: true }));
          } catch (err) {
            console.error('Failed to stage files into tool:', err);
          }
        }
      }
    }

    preserveStagedToolOnce = toolId;
    if (window.location.hash !== '#' + toolId) {
      window.location.hash = '#' + toolId;
    }
    setTimeout(() => {
      if (preserveStagedToolOnce === toolId) {
        preserveStagedToolOnce = null;
      }
    }, 450);
  }

  function fallbackRouteNativeFiles(files) {
    if (!files || files.length === 0) return;
    const first = files[0];
    const ext = (first.name || '').split('.').pop().toLowerCase();
    const mime = (first.type || '').toLowerCase();
    if (files.length > 1) {
      if (files.every(f => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf')) {
        openToolWithFiles('pdf-merger', files);
      } else if (files.every(f => (f.type || '').startsWith('image/'))) {
        openToolWithFiles('image-to-pdf', files);
      } else {
        openToolWithFiles('zip-creator', files);
      }
      return;
    }
    if (ext === 'pdf' || mime === 'application/pdf') {
      openToolWithFiles('pdf-viewer', [first]);
    } else if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg'].includes(ext) || mime.startsWith('image/')) {
      openToolWithFiles('image-compressor', [first]);
    } else if (ext === 'zip' || mime === 'application/zip') {
      openToolWithFiles('zip-extractor', [first]);
    } else {
      openToolWithFiles('zip-creator', [first]);
    }
  }

  async function handleNativeIncomingFiles() {
    if (!appInitialized) {
      setTimeout(handleNativeIncomingFiles, 50);
      return;
    }
    if (readingNativeIncoming) return;
    if (!window.AndroidBridge || typeof window.AndroidBridge.getPendingSharedFilesMeta !== 'function') {
      return;
    }

    let metaList = [];
    try {
      const raw = window.AndroidBridge.getPendingSharedFilesMeta();
      metaList = raw ? JSON.parse(raw) : [];
    } catch (e) {
      metaList = [];
    }
    if (!Array.isArray(metaList) || metaList.length === 0) return;

    readingNativeIncoming = true;
    try {

      const CHUNK_SIZE = 131072;
      const reconstructedFiles = [];

      for (const meta of metaList) {
        const totalSize = Number(meta.size) || 0;
        const chunks = [];
        let offset = 0;

        while (offset < totalSize) {
          const len = Math.min(CHUNK_SIZE, totalSize - offset);
          const b64 = window.AndroidBridge.readPendingSharedFileChunk(meta.index, offset, len);
          if (!b64) break;

          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) {
            bytes[i] = bin.charCodeAt(i);
          }
          chunks.push(bytes);
          offset += bytes.length;
          if (bytes.length === 0) break;
        }

        const totalBytes = chunks.reduce((sum, c) => sum + c.byteLength, 0);
        const combined = new Uint8Array(totalBytes);
        let pos = 0;
        for (const c of chunks) {
          combined.set(c, pos);
          pos += c.byteLength;
        }

        const mime = meta.mimeType && meta.mimeType !== '*/*' ? meta.mimeType : 'application/octet-stream';
        if (combined.byteLength > 0) {
          const fileObj = new File([combined], meta.name || 'shared_file', {
            type: mime,
            lastModified: Date.now()
          });
          fileObj._rawBuffer = combined.buffer;
          reconstructedFiles.push(fileObj);
        }
      }

      if (typeof window.AndroidBridge.clearPendingSharedFiles === 'function') {
        window.AndroidBridge.clearPendingSharedFiles();
      }

      if (reconstructedFiles.length > 0) {
        MobileUtils.triggerHaptic('light');
        const first = reconstructedFiles[0];
        const isSinglePdf = reconstructedFiles.length === 1 && (
          ((first.name || '').toLowerCase().endsWith('.pdf')) ||
          ((first.type || '').toLowerCase() === 'application/pdf')
        );
        if (isSinglePdf) {
          launchedFromExternalNativePdf = true;
          openToolWithFiles('pdf-viewer', reconstructedFiles);
        } else if (typeof window.FileForgeHandleIncomingFiles === 'function') {
          window.FileForgeHandleIncomingFiles(reconstructedFiles);
        } else {
          fallbackRouteNativeFiles(reconstructedFiles);
        }
      }
    } catch (err) {
      console.error('Native incoming file read error:', err);
      MobileUtils.showToast('Unable to open incoming file', 'error');
    } finally {
      readingNativeIncoming = false;
    }
  }

  function resetState(toolId) {
    if (toolId) {
      resetToolState(toolId);
    } else {
      Object.keys(toolResets).forEach(id => {
        resetToolState(id);
      });
    }

    MobileUtils.resetAllUrls();

    document.querySelectorAll('.mobile-file-input').forEach(input => {
      try { delete input.files; } catch (err) {}
      input.value = '';
    });

    document.querySelectorAll('.mobile-upload-box').forEach(box => box.classList.remove('hidden'));
    document.querySelectorAll('.mobile-file-selected').forEach(sec => sec.classList.add('hidden'));
    document.querySelectorAll('.mobile-result-box').forEach(box => box.classList.add('hidden'));
    document.querySelectorAll('.mobile-progress-wrap').forEach(p => p.classList.add('hidden'));

    document.querySelectorAll('.mobile-modal-overlay').forEach(m => m.classList.add('hidden'));
  }

  function initSearchAndFilter() {
    const searchInput = document.getElementById('mobile-search-input');
    const chips = document.querySelectorAll('.mobile-filter-chip');
    let activeFilter = 'all';

    function applyFilter() {
      const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
      const cards = document.querySelectorAll('.mobile-tool-card');
      let visibleCount = 0;

      cards.forEach(card => {
        const title = (card.querySelector('.tool-card-title')?.textContent || '').toLowerCase();
        const desc = (card.querySelector('.tool-card-desc')?.textContent || '').toLowerCase();
        const cat = card.getAttribute('data-category');

        const matchesSearch = !query || title.includes(query) || desc.includes(query);
        const matchesCategory = activeFilter === 'all' || cat === activeFilter;

        if (matchesSearch && matchesCategory) {
          card.classList.remove('hidden');
          visibleCount++;
        } else {
          card.classList.add('hidden');
        }
      });

      const emptyMsg = document.getElementById('mobile-search-empty');
      if (emptyMsg) {
        emptyMsg.classList.toggle('hidden', visibleCount > 0);
      }
    }

    if (searchInput) {
      searchInput.addEventListener('input', applyFilter);
    }

    chips.forEach(chip => {
      chip.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        chips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        activeFilter = chip.getAttribute('data-filter') || 'all';
        applyFilter();
      });
    });
  }

  function initToolControllers() {
    initPdfViewer();
    initImageCompressor();
    initPdfCompressor();
    initImageToPdf();
    initPdfToJpg();
    initPdfToPng();
    initJpgToPng();
    initPngToJpg();
    initImageResizer();
    initImageConverter();
    initPdfMerger();
    initPdfSplitter();
    initPdfPageExtractor();
    initPdfProtect();
    initZipCreator();
    initZipExtractor();
    initDownloadAllZip();
    initQrGenerator();

    document.querySelectorAll('.mobile-accordion-header').forEach(header => {
      header.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        const parent = header.closest('.mobile-accordion');
        if (parent) parent.classList.toggle('open');
      });
    });
  }

  function initImageCompressor() {
    const input = document.getElementById('input-image-compressor');
    const box = document.getElementById('upload-image-compressor');
    const changeBtn = document.getElementById('change-image-compressor');
    const selectedSec = document.getElementById('selected-image-compressor');
    const fileNameEl = document.getElementById('name-image-compressor');
    const fileSizeEl = document.getElementById('size-image-compressor');
    const qualitySlider = document.getElementById('quality-image-compressor');
    const qualityVal = document.getElementById('val-quality-image-compressor');
    const actionBtn = document.getElementById('btn-image-compressor');
    const resultBox = document.getElementById('result-image-compressor');
    const resultStats = document.getElementById('stats-image-compressor');
    const previewImg = document.getElementById('preview-image-compressor');
    const downloadBtn = document.getElementById('dl-image-compressor');
    const shareBtn = document.getElementById('share-image-compressor');

    let currentFile = null;
    let compressedResult = null;

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    if (qualitySlider && qualityVal) {
      qualitySlider.addEventListener('input', () => {
        qualityVal.textContent = `${Math.round(qualitySlider.value * 100)}%`;
      });
    }

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files[0]) {
          MobileUtils.triggerHaptic('light');
          currentFile = input.files[0];
          fileNameEl.textContent = currentFile.name;
          fileSizeEl.textContent = MobileUtils.formatBytes(currentFile.size);
          box.classList.add('hidden');
          selectedSec.classList.remove('hidden');
          resultBox.classList.add('hidden');
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Compressing...';

        try {
          const quality = parseFloat(qualitySlider.value);
          let format = 'image/jpeg';
          let ext = 'jpg';
          if (currentFile.type === 'image/png' || /\.png$/i.test(currentFile.name)) {
            format = 'image/png';
            ext = 'png';
          } else if (currentFile.type === 'image/webp' || /\.webp$/i.test(currentFile.name)) {
            format = 'image/webp';
            ext = 'webp';
          }
          compressedResult = await MobileImageEngine.compressImage(currentFile, { quality, format, formatChoice: 'original' });
          compressedResult.ext = ext;

          let statusHtml = '';
          let toastMsg = '';

          if (compressedResult.retainedOriginal) {
            statusHtml = '<div class="stat-pill"><span class="label">Status:</span> <strong style="color: var(--text-muted);">Original retained</strong></div>';
            toastMsg = 'Original file retained (already optimal)';
          } else if (compressedResult.savingsPercent > 0) {
            statusHtml = `<div class="stat-pill"><span class="label">Saved:</span> <strong class="text-primary">${compressedResult.savingsPercent}%</strong></div>`;
            toastMsg = `Compressed! Saved ${compressedResult.savingsPercent}%`;
          } else if (compressedResult.isExplicitConversion && compressedResult.newSize > compressedResult.originalSize) {
            statusHtml = '<div class="stat-pill"><span class="label">Status:</span> <strong style="color: var(--color-warning);">Converted (larger)</strong></div>';
            toastMsg = 'Image converted — output is larger';
          } else {
            statusHtml = '<div class="stat-pill"><span class="label">Status:</span> <strong style="color: var(--text-muted);">Original retained</strong></div>';
            toastMsg = 'Original file retained';
          }

          resultStats.innerHTML = `
            <div class="stat-pill"><span class="label">Original:</span> <strong>${MobileUtils.formatBytes(compressedResult.originalSize)}</strong></div>
            <div class="stat-pill"><span class="label">New:</span> <strong class="text-success">${MobileUtils.formatBytes(compressedResult.newSize)}</strong></div>
            ${statusHtml}
          `;
          previewImg.src = compressedResult.previewUrl;
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast(toastMsg, 'success');
        } catch (err) {
          MobileUtils.showToast(err.message || 'Compression failed', 'error');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Compress Image';
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (compressedResult && compressedResult.blob) {
          const ext = compressedResult.ext || 'jpg';
          const outName = compressedResult.retainedOriginal
            ? currentFile.name
            : `${MobileUtils.getBaseName(currentFile.name)}_compressed.${ext}`;
          MobileUtils.downloadBlob(compressedResult.blob, outName);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (compressedResult && compressedResult.blob) {
          const ext = compressedResult.ext || 'jpg';
          MobileUtils.shareBlob(compressedResult.blob, `${MobileUtils.getBaseName(currentFile.name)}_compressed.${ext}`, 'Compressed Image');
        }
      });
    }

    function resetImageCompressor() {
      currentFile = null;
      if (compressedResult && compressedResult.previewUrl) {
        MobileUtils.revokeUrl(compressedResult.previewUrl);
      }
      compressedResult = null;
      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (fileSizeEl) fileSizeEl.textContent = '';
      if (qualitySlider) qualitySlider.value = '0.75';
      if (qualityVal) qualityVal.textContent = '75%';
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = 'Compress Image';
      }
      if (resultBox) resultBox.classList.add('hidden');
      if (resultStats) resultStats.innerHTML = '';
      if (previewImg) previewImg.removeAttribute('src');
    }

    registerToolReset('image-compressor', resetImageCompressor);
  }

  function initPdfViewer() {
    const input = document.getElementById('input-pdf-viewer');
    const box = document.getElementById('upload-pdf-viewer');
    const changeBtn = document.getElementById('change-pdf-viewer');
    const selectedSec = document.getElementById('selected-pdf-viewer');
    const titleEl = document.getElementById('title-pdf-viewer');
    const metaEl = document.getElementById('meta-pdf-viewer');
    const searchToggleBtn = document.getElementById('search-toggle-pdf-viewer');
    const searchBarEl = document.getElementById('search-bar-pdf-viewer');
    const searchInputEl = document.getElementById('search-input-pdf-viewer');
    const searchCountEl = document.getElementById('search-count-pdf-viewer');
    const searchPrevBtn = document.getElementById('search-prev-pdf-viewer');
    const searchNextBtn = document.getElementById('search-next-pdf-viewer');
    const searchCloseBtn = document.getElementById('search-close-pdf-viewer');
    const stageEl = document.getElementById('stage-pdf-viewer');
    const pagesEl = document.getElementById('pages-pdf-viewer');
    const footerEl = document.getElementById('footer-pdf-viewer');

    let currentFile = null;
    let activePdfDoc = null;
    let zoomScale = 1.0;
    let renderedMaxScale = 1.5;
    let renderToken = 0;
    let basePageWidth = 320;
    let pageCache = [];
    let searchMatches = [];
    let activeMatchIdx = -1;
    let searchDebounceTimer = null;

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    function clearSearchHighlights() {
      searchMatches = [];
      activeMatchIdx = -1;
      if (pagesEl) {
        pagesEl.querySelectorAll('.mpv-text-highlights').forEach(layer => {
          layer.innerHTML = '';
        });
      }
      if (searchCountEl) searchCountEl.textContent = '0/0';
      if (searchPrevBtn) searchPrevBtn.disabled = true;
      if (searchNextBtn) searchNextBtn.disabled = true;
    }

    function destroyActivePdf() {
      renderToken++;
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
      }
      pageCache = [];
      clearSearchHighlights();
      if (activePdfDoc) {
        try { activePdfDoc.destroy(); } catch (e) {}
        activePdfDoc = null;
      }
    }

    function applyZoomToRenderedCards() {
      if (!pagesEl) return;
      const targetWidth = Math.round(basePageWidth * zoomScale);
      pagesEl.querySelectorAll('.mpv-page-card').forEach(card => {
        card.style.width = `${targetWidth}px`;
      });
    }

    function updateActiveMatchFocus() {
      const total = searchMatches.length;
      if (searchCountEl) {
        searchCountEl.textContent = total > 0 ? `${activeMatchIdx + 1}/${total}` : '0/0';
      }
      if (searchPrevBtn) searchPrevBtn.disabled = total === 0;
      if (searchNextBtn) searchNextBtn.disabled = total === 0;

      searchMatches.forEach((m, idx) => {
        if (m.el) {
          m.el.classList.toggle('active', idx === activeMatchIdx);
        }
      });

      const currentMatch = searchMatches[activeMatchIdx];
      if (currentMatch && currentMatch.el && typeof currentMatch.el.scrollIntoView === 'function') {
        try {
          currentMatch.el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
        } catch (e) {
          currentMatch.el.scrollIntoView();
        }
      }
    }

    async function runPdfSearch(rawQuery) {
      clearSearchHighlights();
      const query = (rawQuery || '').trim().toLowerCase();
      if (!query || !activePdfDoc) return;

      const token = renderToken;
      for (let p = 1; p <= activePdfDoc.numPages; p++) {
        if (token !== renderToken || !activePdfDoc) return;
        const entry = pageCache[p - 1];
        if (!entry || !entry.highlightLayer) continue;

        if (!entry.textContent) {
          try {
            const page = entry.page || await activePdfDoc.getPage(p);
            entry.page = page;
            if (!entry.viewport1x) entry.viewport1x = page.getViewport({ scale: 1.0 });
            entry.textContent = await page.getTextContent();
          } catch (e) {
            continue;
          }
        }
        if (token !== renderToken || !activePdfDoc) return;

        const vp = entry.viewport1x;
        const items = (entry.textContent && Array.isArray(entry.textContent.items)) ? entry.textContent.items : [];
        items.forEach(item => {
          const text = item && typeof item.str === 'string' ? item.str : '';
          if (!text) return;
          const lower = text.toLowerCase();
          let from = 0;
          while (from < lower.length) {
            const pos = lower.indexOf(query, from);
            if (pos === -1) break;
            const endPos = pos + query.length;
            const len = Math.max(1, text.length);
            const tr = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 12, 0, 0];
            const tx = tr[4] || 0;
            const ty = tr[5] || 0;
            const h = Math.max(8, Math.hypot(tr[2] || 0, tr[3] || 0) || item.height || 10);
            const w = Math.max(4, item.width || 0);
            const startX = tx + w * (pos / len);
            const endX = tx + w * (endPos / len);

            let vx1 = startX, vy1 = ty, vx2 = endX, vy2 = ty + h;
            if (vp && typeof vp.convertToViewportPoint === 'function') {
              const p1 = vp.convertToViewportPoint(startX, ty);
              const p2 = vp.convertToViewportPoint(endX, ty + h * 1.05);
              vx1 = p1[0]; vy1 = p1[1];
              vx2 = p2[0]; vy2 = p2[1];
            }

            const vpW = Math.max(1, (vp && vp.width) || 595);
            const vpH = Math.max(1, (vp && vp.height) || 842);
            const leftPct = Math.max(0, Math.min(99, (Math.min(vx1, vx2) / vpW) * 100));
            const topPct = Math.max(0, Math.min(99, (Math.min(vy1, vy2) / vpH) * 100));
            const widthPct = Math.max(1.2, Math.min(100 - leftPct, (Math.abs(vx2 - vx1) / vpW) * 100));
            const heightPct = Math.max(1.4, Math.min(100 - topPct, (Math.abs(vy2 - vy1) / vpH) * 100));

            const mark = document.createElement('div');
            mark.className = 'mpv-search-hit';
            mark.style.left = `${leftPct.toFixed(3)}%`;
            mark.style.top = `${topPct.toFixed(3)}%`;
            mark.style.width = `${widthPct.toFixed(3)}%`;
            mark.style.height = `${heightPct.toFixed(3)}%`;
            entry.highlightLayer.appendChild(mark);
            searchMatches.push({ pageNum: p, el: mark });

            from = endPos;
          }
        });
      }

      if (searchMatches.length > 0) {
        activeMatchIdx = 0;
      }
      updateActiveMatchFocus();
    }

    async function rerenderVisibleResolutionIfNeeded() {
      if (!activePdfDoc || zoomScale <= renderedMaxScale + 0.15) return;
      const targetRenderScale = Math.min(3.0, zoomScale);
      renderedMaxScale = targetRenderScale;
      const token = renderToken;
      const dpr = Math.min((window.devicePixelRatio || 1.5), 2.5);
      for (let p = 1; p <= activePdfDoc.numPages; p++) {
        if (token !== renderToken || !activePdfDoc) return;
        const entry = pageCache[p - 1];
        if (!entry || !entry.canvas || !entry.viewport1x) continue;
        try {
          const page = entry.page || await activePdfDoc.getPage(p);
          if (token !== renderToken || !activePdfDoc) return;
          const renderScale = (basePageWidth / Math.max(1, entry.viewport1x.width)) * targetRenderScale * dpr;
          const viewport = page.getViewport({ scale: renderScale });
          entry.canvas.width = Math.max(1, Math.floor(viewport.width));
          entry.canvas.height = Math.max(1, Math.floor(viewport.height));
          const ctx = entry.canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, entry.canvas.width, entry.canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          await new Promise(r => setTimeout(r, 0));
        } catch (err) {}
      }
    }

    async function renderPages() {
      if (!activePdfDoc || !pagesEl) return;
      const token = ++renderToken;
      const total = activePdfDoc.numPages;
      const availWidth = stageEl && stageEl.clientWidth ? Math.max(250, stageEl.clientWidth - 22) : 320;
      basePageWidth = availWidth;
      renderedMaxScale = 1.5;
      pageCache = [];

      pagesEl.innerHTML = '';
      for (let p = 1; p <= total; p++) {
        const card = document.createElement('div');
        card.className = 'mpv-page-card';
        card.style.width = `${Math.round(basePageWidth * zoomScale)}px`;

        const surface = document.createElement('div');
        surface.className = 'mpv-page-surface';

        const canvas = document.createElement('canvas');
        canvas.className = 'mpv-page-canvas';

        const highlightLayer = document.createElement('div');
        highlightLayer.className = 'mpv-text-highlights';

        surface.appendChild(canvas);
        surface.appendChild(highlightLayer);

        const footer = document.createElement('div');
        footer.className = 'mpv-page-footer';
        footer.textContent = `Page ${p} of ${total}`;

        card.appendChild(surface);
        card.appendChild(footer);
        pagesEl.appendChild(card);
        pageCache.push({ card, canvas, highlightLayer, page: null, viewport1x: null, textContent: null });
      }

      const dpr = Math.min((window.devicePixelRatio || 1.5), 2.5);
      for (let p = 1; p <= total; p++) {
        if (token !== renderToken || !activePdfDoc) return;
        try {
          const page = await activePdfDoc.getPage(p);
          if (token !== renderToken || !activePdfDoc) return;
          const unscaledViewport = page.getViewport({ scale: 1.0 });
          const renderScale = (basePageWidth / Math.max(1, unscaledViewport.width)) * Math.max(zoomScale, renderedMaxScale) * dpr;
          const viewport = page.getViewport({ scale: renderScale });

          const entry = pageCache[p - 1];
          if (!entry || !entry.canvas) continue;
          entry.page = page;
          entry.viewport1x = unscaledViewport;

          entry.canvas.width = Math.max(1, Math.floor(viewport.width));
          entry.canvas.height = Math.max(1, Math.floor(viewport.height));

          const ctx = entry.canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, entry.canvas.width, entry.canvas.height);

          await page.render({ canvasContext: ctx, viewport }).promise;
          await new Promise(r => setTimeout(r, 0));
        } catch (err) {
          console.error(`Failed to render page ${p}:`, err);
        }
      }
    }

    async function loadViewerFile(file) {
      if (!file) return;
      destroyActivePdf();
      currentFile = file;
      zoomScale = 1.0;

      if (titleEl) titleEl.textContent = file.name || 'PDF Document';
      if (box) box.classList.add('hidden');
      if (selectedSec) selectedSec.classList.remove('hidden');
      if (metaEl) metaEl.textContent = `Opening • ${MobileUtils.formatBytes(file.size)}`;
      if (searchBarEl) searchBarEl.classList.add('hidden');
      if (searchInputEl) searchInputEl.value = '';
      if (pagesEl) pagesEl.innerHTML = '<div class="mobile-loading">Opening PDF pages...</div>';

      const loadToken = renderToken;
      try {
        const doc = await MobilePdfEngine.openViewerDocument(file);
        if (loadToken !== renderToken) {
          try { doc.destroy(); } catch (e) {}
          return;
        }
        activePdfDoc = doc;
        if (metaEl) {
          metaEl.textContent = `${doc.numPages} page${doc.numPages === 1 ? '' : 's'} • ${MobileUtils.formatBytes(file.size)}`;
        }
        await renderPages();
      } catch (err) {
        if (MobileUtils.isPasswordCancelledError && MobileUtils.isPasswordCancelledError(err)) {
          if (metaEl) metaEl.textContent = `Locked PDF • ${MobileUtils.formatBytes(file.size)}`;
          if (pagesEl) {
            pagesEl.innerHTML = `
              <div class="mpv-locked-card">
                <div style="font-size:1.8rem;">🔒</div>
                <div style="font-weight:800; color:var(--text-primary); font-size:0.98rem;">Password Protected PDF</div>
                <div style="font-size:0.82rem; color:var(--text-secondary);">Enter the password to unlock and read this PDF on your device.</div>
                <button type="button" id="btn-unlock-pdf-viewer" class="btn btn-primary">Unlock &amp; View PDF</button>
              </div>`;
            const unlockBtn = document.getElementById('btn-unlock-pdf-viewer');
            if (unlockBtn) {
              unlockBtn.addEventListener('click', () => loadViewerFile(currentFile));
            }
          }
        } else {
          if (metaEl) metaEl.textContent = 'Could not open PDF';
          if (pagesEl) {
            pagesEl.innerHTML = `<div class="mobile-error">${(err && err.message) ? err.message : 'Unable to open this PDF file.'}</div>`;
          }
          MobileUtils.showToast((err && err.message) ? err.message : 'Unable to open PDF', 'error');
        }
      }
    }

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files[0]) {
          MobileUtils.triggerHaptic('light');
          launchedFromExternalNativePdf = false;
          loadViewerFile(input.files[0]);
        }
      });
    }

    if (searchToggleBtn && searchBarEl) {
      searchToggleBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        const opening = searchBarEl.classList.contains('hidden');
        searchBarEl.classList.toggle('hidden', !opening);
        if (opening && searchInputEl) {
          setTimeout(() => searchInputEl.focus(), 40);
        } else {
          if (searchInputEl) searchInputEl.value = '';
          clearSearchHighlights();
        }
      });
    }

    if (searchCloseBtn && searchBarEl) {
      searchCloseBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        searchBarEl.classList.add('hidden');
        if (searchInputEl) searchInputEl.value = '';
        clearSearchHighlights();
      });
    }

    if (searchInputEl) {
      searchInputEl.addEventListener('input', () => {
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
          runPdfSearch(searchInputEl.value);
        }, 220);
      });
      searchInputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (searchMatches.length > 0) {
            activeMatchIdx = (activeMatchIdx + 1) % searchMatches.length;
            updateActiveMatchFocus();
          } else {
            runPdfSearch(searchInputEl.value);
          }
        }
      });
    }

    if (searchPrevBtn) {
      searchPrevBtn.addEventListener('click', () => {
        if (searchMatches.length === 0) return;
        MobileUtils.triggerHaptic('light');
        activeMatchIdx = (activeMatchIdx - 1 + searchMatches.length) % searchMatches.length;
        updateActiveMatchFocus();
      });
    }

    if (searchNextBtn) {
      searchNextBtn.addEventListener('click', () => {
        if (searchMatches.length === 0) return;
        MobileUtils.triggerHaptic('light');
        activeMatchIdx = (activeMatchIdx + 1) % searchMatches.length;
        updateActiveMatchFocus();
      });
    }

    let isPinching = false;
    let pinchStartDist = 0;
    let pinchStartScale = 1.0;

    if (stageEl) {
      stageEl.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 2 && activePdfDoc) {
          isPinching = true;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchStartDist = Math.max(1, Math.hypot(dx, dy));
          pinchStartScale = zoomScale;
        }
      }, { passive: true });

      stageEl.addEventListener('touchmove', (e) => {
        if (!isPinching || !e.touches || e.touches.length !== 2) return;
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const ratio = dist / pinchStartDist;
        const nextScale = Math.max(1.0, Math.min(3.0, pinchStartScale * ratio));
        if (Math.abs(nextScale - zoomScale) >= 0.01) {
          const prevScale = zoomScale;
          zoomScale = nextScale;
          const centerXRatio = (stageEl.scrollLeft + stageEl.clientWidth / 2) / Math.max(1, basePageWidth * prevScale);
          const centerYRatio = stageEl.scrollTop / Math.max(1, stageEl.scrollHeight);
          applyZoomToRenderedCards();
          stageEl.scrollLeft = Math.max(0, centerXRatio * (basePageWidth * zoomScale) - stageEl.clientWidth / 2);
          stageEl.scrollTop = Math.max(0, centerYRatio * stageEl.scrollHeight);
        }
      }, { passive: false });

      const endPinch = (e) => {
        if (!isPinching) return;
        if (!e.touches || e.touches.length < 2) {
          isPinching = false;
          rerenderVisibleResolutionIfNeeded();
        }
      };
      stageEl.addEventListener('touchend', endPinch, { passive: true });
      stageEl.addEventListener('touchcancel', endPinch, { passive: true });
    }

    if (footerEl) {
      footerEl.querySelectorAll('[data-viewer-tool]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!currentFile) return;
          const targetToolId = btn.getAttribute('data-viewer-tool');
          if (!targetToolId) return;
          MobileUtils.triggerHaptic('light');
          openToolWithFiles(targetToolId, [currentFile]);
        });
      });
    }

    function resetPdfViewer() {
      destroyActivePdf();
      currentFile = null;
      zoomScale = 1.0;
      if (input) input.value = '';
      if (titleEl) titleEl.textContent = 'PDF Document';
      if (metaEl) metaEl.textContent = '';
      if (searchBarEl) searchBarEl.classList.add('hidden');
      if (searchInputEl) searchInputEl.value = '';
      if (pagesEl) pagesEl.innerHTML = '';
      if (box) box.classList.add('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
    }

    registerToolOpener('pdf-viewer', (files) => {
      if (files && files[0]) {
        MobileUtils.triggerHaptic('light');
        loadViewerFile(files[0]);
      }
    });
    registerToolReset('pdf-viewer', resetPdfViewer);
  }

  function initPdfCompressor() {
    const input = document.getElementById('input-pdf-compressor');
    const box = document.getElementById('upload-pdf-compressor');
    const changeBtn = document.getElementById('change-pdf-compressor');
    const selectedSec = document.getElementById('selected-pdf-compressor');
    const fileNameEl = document.getElementById('name-pdf-compressor');
    const fileSizeEl = document.getElementById('size-pdf-compressor');
    const levelSelect = document.getElementById('level-pdf-compressor');
    const actionBtn = document.getElementById('btn-pdf-compressor');
    const progressWrap = document.getElementById('progress-pdf-compressor');
    const progressBar = document.getElementById('bar-pdf-compressor');
    const progressText = document.getElementById('text-progress-pdf-compressor');
    const resultBox = document.getElementById('result-pdf-compressor');
    const resultStats = document.getElementById('stats-pdf-compressor');
    const downloadBtn = document.getElementById('dl-pdf-compressor');
    const shareBtn = document.getElementById('share-pdf-compressor');

    let currentFile = null;
    let compressedPdfResult = null;

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    function loadSelectedFile(file) {
      if (!file) return;
      MobileUtils.triggerHaptic('light');
      currentFile = file;
      fileNameEl.textContent = currentFile.name;
      fileSizeEl.textContent = MobileUtils.formatBytes(currentFile.size);
      box.classList.add('hidden');
      selectedSec.classList.remove('hidden');
      resultBox.classList.add('hidden');
      preflightPdfFile(currentFile);
    }

    registerToolOpener('pdf-compressor', (files) => files[0] && loadSelectedFile(files[0]));

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files[0]) {
          loadSelectedFile(input.files[0]);
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Compressing PDF...';
        progressWrap.classList.remove('hidden');

        try {
          const level = levelSelect ? levelSelect.value : 'medium';
          compressedPdfResult = await MobilePdfEngine.compressPdf(currentFile, level, (current, total) => {
            const pct = Math.round((current / total) * 100);
            if (progressBar) progressBar.style.width = `${pct}%`;
            if (progressText) progressText.textContent = `Processing page ${current} of ${total} (${pct}%)`;
          });

          resultStats.innerHTML = `
            <div class="stat-pill"><span class="label">Original:</span> <strong>${MobileUtils.formatBytes(compressedPdfResult.originalSize)}</strong></div>
            <div class="stat-pill"><span class="label">New:</span> <strong class="text-success">${MobileUtils.formatBytes(compressedPdfResult.newSize)}</strong></div>
            <div class="stat-pill"><span class="label">Savings:</span> <strong class="text-primary">${compressedPdfResult.savingsPercent}%</strong></div>
          `;
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast('PDF Compressed successfully!', 'success');
        } catch (err) {
          handlePdfToolError(err, 'PDF Compression failed');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Compress PDF';
          progressWrap.classList.add('hidden');
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (compressedPdfResult && compressedPdfResult.blob) {
          MobileUtils.downloadBlob(compressedPdfResult.blob, compressedPdfResult.filename);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (compressedPdfResult && compressedPdfResult.blob) {
          MobileUtils.shareBlob(compressedPdfResult.blob, compressedPdfResult.filename, 'Compressed PDF');
        }
      });
    }

    function resetPdfCompressor() {
      currentFile = null;
      compressedPdfResult = null;
      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (fileSizeEl) fileSizeEl.textContent = '';
      if (levelSelect) levelSelect.value = 'medium';
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = 'Compress PDF';
      }
      if (progressWrap) progressWrap.classList.add('hidden');
      if (progressBar) progressBar.style.width = '0%';
      if (progressText) progressText.textContent = 'Compressing...';
      if (resultBox) resultBox.classList.add('hidden');
      if (resultStats) resultStats.innerHTML = '';
    }

    registerToolReset('pdf-compressor', resetPdfCompressor);
  }

  function initPdfProtect() {
    const input = document.getElementById('input-pdf-protect');
    const box = document.getElementById('upload-pdf-protect');
    const changeBtn = document.getElementById('change-pdf-protect');
    const selectedSec = document.getElementById('selected-pdf-protect');
    const fileNameEl = document.getElementById('name-pdf-protect');
    const fileSizeEl = document.getElementById('size-pdf-protect');
    const pwdInput = document.getElementById('pwd-pdf-protect');
    const confirmInput = document.getElementById('confirm-pdf-protect');
    const toggleBtn = document.getElementById('toggle-pwd-pdf-protect');
    const feedbackEl = document.getElementById('feedback-pdf-protect');
    const restrictPrintEl = document.getElementById('restrict-print-pdf-protect');
    const restrictCopyEl = document.getElementById('restrict-copy-pdf-protect');
    const restrictEditEl = document.getElementById('restrict-edit-pdf-protect');
    const actionBtn = document.getElementById('btn-pdf-protect');
    const progressWrap = document.getElementById('progress-pdf-protect');
    const progressBar = document.getElementById('bar-pdf-protect');
    const progressText = document.getElementById('text-progress-pdf-protect');
    const resultBox = document.getElementById('result-pdf-protect');
    const resultStats = document.getElementById('stats-pdf-protect');
    const downloadBtn = document.getElementById('dl-pdf-protect');
    const shareBtn = document.getElementById('share-pdf-protect');

    let currentFile = null;
    let protectedPdfResult = null;

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    function validatePasswordFields() {
      if (!pwdInput || !confirmInput) return;
      const pwd = pwdInput.value;
      const confirm = confirmInput.value;

      if (!confirm) {
        confirmInput.classList.remove('input-error', 'input-success');
        if (feedbackEl) {
          feedbackEl.className = 'mobile-pwd-feedback hidden';
          feedbackEl.textContent = '';
        }
        return;
      }

      if (pwd !== confirm) {
        confirmInput.classList.add('input-error');
        confirmInput.classList.remove('input-success');
        if (feedbackEl) {
          feedbackEl.className = 'mobile-pwd-feedback is-error';
          feedbackEl.textContent = 'Passwords do not match';
        }
      } else {
        confirmInput.classList.remove('input-error');
        confirmInput.classList.add('input-success');
        if (feedbackEl) {
          feedbackEl.className = 'mobile-pwd-feedback is-success';
          feedbackEl.textContent = 'Passwords match';
        }
      }
    }

    if (pwdInput && confirmInput) {
      pwdInput.addEventListener('input', validatePasswordFields);
      confirmInput.addEventListener('input', validatePasswordFields);
    }

    if (toggleBtn && pwdInput && confirmInput) {
      toggleBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        const nextType = pwdInput.type === 'password' ? 'text' : 'password';
        pwdInput.type = nextType;
        confirmInput.type = nextType;
        toggleBtn.textContent = nextType === 'password' ? 'Show' : 'Hide';
      });
    }

    function loadSelectedFile(file) {
      if (!file) return;
      const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
      if (!isPdf) {
        MobileUtils.showToast('Please select a valid PDF document.', 'error');
        return;
      }
      MobileUtils.triggerHaptic('light');
      currentFile = file;
      protectedPdfResult = null;
      if (fileNameEl) fileNameEl.textContent = file.name;
      if (fileSizeEl) fileSizeEl.textContent = MobileUtils.formatBytes(file.size);
      if (box) box.classList.add('hidden');
      if (selectedSec) selectedSec.classList.remove('hidden');
      if (resultBox) resultBox.classList.add('hidden');
      if (actionBtn) {
        actionBtn.classList.remove('hidden');
        actionBtn.disabled = false;
        actionBtn.textContent = 'Protect PDF';
      }
      preflightPdfFile(currentFile);
    }

    registerToolOpener('pdf-protect', (files) => files[0] && loadSelectedFile(files[0]));

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files[0]) {
          loadSelectedFile(input.files[0]);
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        const password = pwdInput ? pwdInput.value : '';
        const confirm = confirmInput ? confirmInput.value : '';

        if (!password) {
          MobileUtils.showToast('Please enter a password', 'error');
          if (pwdInput) pwdInput.focus();
          return;
        }
        if (password.length < 3) {
          MobileUtils.showToast('Password must be at least 3 characters', 'error');
          if (pwdInput) pwdInput.focus();
          return;
        }
        if (password !== confirm) {
          MobileUtils.showToast('Passwords do not match', 'error');
          if (confirmInput) confirmInput.focus();
          return;
        }

        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Encrypting PDF...';
        if (progressWrap) progressWrap.classList.remove('hidden');
        if (progressBar) progressBar.style.width = '15%';
        if (progressText) progressText.textContent = 'Starting encryption...';

        try {
          protectedPdfResult = await MobilePdfEngine.protectPdf(
            currentFile,
            password,
            {
              restrictPrinting: !!(restrictPrintEl && restrictPrintEl.checked),
              restrictCopying: !!(restrictCopyEl && restrictCopyEl.checked),
              restrictModifying: !!(restrictEditEl && restrictEditEl.checked)
            },
            (pct, msg) => {
              if (progressBar) progressBar.style.width = `${pct}%`;
              if (progressText) progressText.textContent = msg;
            }
          );

          if (pwdInput) pwdInput.value = '';
          if (confirmInput) {
            confirmInput.value = '';
            confirmInput.classList.remove('input-error', 'input-success');
          }
          if (feedbackEl) {
            feedbackEl.className = 'mobile-pwd-feedback hidden';
            feedbackEl.textContent = '';
          }

          if (resultStats) {
            resultStats.innerHTML = `
              <div class="stat-pill"><span class="label">Pages:</span> <strong>${protectedPdfResult.pageCount}</strong></div>
              <div class="stat-pill"><span class="label">Size:</span> <strong class="text-success">${MobileUtils.formatBytes(protectedPdfResult.newSize)}</strong></div>
              <div class="stat-pill"><span class="label">Cipher:</span> <strong class="text-primary">128-bit</strong></div>
            `;
          }
          if (resultBox) resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast('PDF password protected successfully!', 'success');
        } catch (err) {
          handlePdfToolError(err, 'PDF Encryption failed');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Protect PDF';
          if (progressWrap) progressWrap.classList.add('hidden');
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (protectedPdfResult && protectedPdfResult.blob) {
          MobileUtils.downloadBlob(protectedPdfResult.blob, protectedPdfResult.filename);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (protectedPdfResult && protectedPdfResult.blob) {
          MobileUtils.shareBlob(protectedPdfResult.blob, protectedPdfResult.filename, 'Protected PDF');
        }
      });
    }

    function resetPdfProtect() {
      currentFile = null;
      protectedPdfResult = null;
      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (fileSizeEl) fileSizeEl.textContent = '';
      if (pwdInput) {
        pwdInput.value = '';
        pwdInput.type = 'password';
      }
      if (confirmInput) {
        confirmInput.value = '';
        confirmInput.type = 'password';
        confirmInput.classList.remove('input-error', 'input-success');
      }
      if (toggleBtn) toggleBtn.textContent = 'Show';
      if (feedbackEl) {
        feedbackEl.className = 'mobile-pwd-feedback hidden';
        feedbackEl.textContent = '';
      }
      if (restrictPrintEl) restrictPrintEl.checked = false;
      if (restrictCopyEl) restrictCopyEl.checked = false;
      if (restrictEditEl) restrictEditEl.checked = false;
      if (progressWrap) progressWrap.classList.add('hidden');
      if (progressBar) progressBar.style.width = '0%';
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = 'Protect PDF';
      }
      if (resultBox) resultBox.classList.add('hidden');
    }

    registerToolReset('pdf-protect', resetPdfProtect);
  }

  function initImageToPdf() {
    const input = document.getElementById('input-image-to-pdf');
    const triggerBtn = document.getElementById('btn-trigger-image-to-pdf');
    const imageListEl = document.getElementById('list-image-to-pdf');
    const pageSizeSelect = document.getElementById('size-image-to-pdf');
    const orientationSelect = document.getElementById('orient-image-to-pdf');
    const marginSelect = document.getElementById('margin-image-to-pdf');
    const layoutSelect = document.getElementById('layout-image-to-pdf');
    const actionBtn = document.getElementById('btn-image-to-pdf');
    const resultBox = document.getElementById('result-image-to-pdf');
    const metaEl = document.getElementById('meta-image-to-pdf');
    const downloadBtn = document.getElementById('dl-image-to-pdf');
    const shareBtn = document.getElementById('share-image-to-pdf');

    const livePreviewBox = document.getElementById('i2p-live-preview-box');
    const previewCanvas = document.getElementById('mobile-i2p-preview-canvas');
    const previewInfo = document.getElementById('i2p-preview-info');
    const prevPageBtn = document.getElementById('btn-i2p-prev-page');
    const nextPageBtn = document.getElementById('btn-i2p-next-page');
    const sigOverlay = document.getElementById('mobile-i2p-sig-overlay');
    const sigImgEl = document.getElementById('mobile-i2p-sig-img');
    const sigDelBtn = document.getElementById('mobile-i2p-sig-del');
    const sigResizeHandle = document.getElementById('mobile-i2p-sig-handle');
    const btnOpenSig = document.getElementById('btn-open-signature-modal');
    const labelSigBtn = document.getElementById('label-signature-btn');

    const editorModal = document.getElementById('mobile-i2p-editor-modal');
    const editorCloseBtn = document.getElementById('btn-close-i2p-editor');
    const editorDiscardBtn = document.getElementById('btn-i2p-discard-editor');
    const editorSaveBtn = document.getElementById('btn-i2p-save-editor');
    const editorCanvas = document.getElementById('mobile-i2p-editor-canvas');
    const editorToggleCropBtn = document.getElementById('btn-i2p-toggle-crop');
    const editorRotateCw = document.getElementById('btn-i2p-rotate-cw');
    const editorRotateCcw = document.getElementById('btn-i2p-rotate-ccw');
    const editorFlipH = document.getElementById('btn-i2p-flip-h');
    const editorFlipV = document.getElementById('btn-i2p-flip-v');
    const editorCropPanel = document.getElementById('panel-i2p-crop');
    const editorRatioBtns = document.querySelectorAll('.mobile-crop-ratio-btn');
    const editorResetCropBtn = document.getElementById('btn-i2p-reset-crop');
    const editorCancelCropBtn = document.getElementById('btn-i2p-cancel-crop');
    const editorFilterCardsRow = document.getElementById('row-i2p-filter-cards');

    const sigModal = document.getElementById('mobile-i2p-signature-modal');
    const sigCloseBtn = document.getElementById('btn-close-i2p-sig');
    const sigCancelBtn = document.getElementById('btn-cancel-i2p-sig');
    const sigApplyBtn = document.getElementById('btn-apply-i2p-sig');
    const sigUploadBox = document.getElementById('box-i2p-sig-upload');
    const sigInput = document.getElementById('input-i2p-sig');
    const sigChangeBtn = document.getElementById('btn-change-i2p-sig');
    const sigPreviewWrap = document.getElementById('wrap-i2p-sig-preview');
    const sigCanvas = document.getElementById('mobile-i2p-sig-canvas');
    const sigControlsBox = document.getElementById('controls-i2p-sig');
    const sigSensSlider = document.getElementById('slider-i2p-sig-sens');
    const sigSensBadge = document.getElementById('badge-i2p-sig-sens');
    const sigInkChips = document.querySelectorAll('.mobile-ink-chip');
    const sigAutoCropCheck = document.getElementById('check-i2p-sig-autocrop');

    let imageItems = [];
    let activePreviewPage = 0;
    let generatedPdf = null;

    let editingIndex = -1;
    let editingImgObj = null;
    let editorTempState = { crop: null, rotate: 0, flipH: false, flipV: false, filter: 'original' };
    let editorCropActive = false;
    let editorCropRatio = 'free';
    let editorCropRect = { x: 20, y: 20, w: 200, h: 200 };
    let isCropDragging = false;
    let cropDragMode = null;
    let cropDragStart = { x: 0, y: 0, rectX: 0, rectY: 0, rectW: 0, rectH: 0 };

    let signatureRawImg = null;
    let signatureExtracted = null;
    let signatureData = {
      active: false,
      dataUrl: null,
      aspectRatio: 1,
      relX: 0.60,
      relY: 0.72,
      relW: 0.30
    };
    let isSigDragging = false;
    let isSigResizing = false;
    let sigDragOrigin = { clientX: 0, clientY: 0, relX: 0, relY: 0, relW: 0 };

    bindFileTrigger(triggerBtn, input);
    bindFileTrigger(sigUploadBox, sigInput);
    bindFileTrigger(sigChangeBtn, sigInput);

    function renderImageList() {
      if (!imageListEl) return;
      if (imageItems.length === 0) {
        imageListEl.innerHTML = '<div class="mobile-empty-hint" style="color: var(--text-muted); font-size: 0.84rem; text-align: center; padding: 20px 0;">No images added yet. Tap <strong>+ Add Images</strong> to start.</div>';
        if (actionBtn) actionBtn.disabled = true;
        if (livePreviewBox) livePreviewBox.classList.add('hidden');
        return;
      }

      if (actionBtn) actionBtn.disabled = false;
      if (livePreviewBox) livePreviewBox.classList.remove('hidden');

      imageListEl.innerHTML = imageItems.map((item, idx) => `
        <div class="mobile-reorder-item" data-idx="${idx}">
          <div class="reorder-thumb">
            <img src="${item.previewUrl}" alt="Page ${idx + 1}" />
          </div>
          <div class="reorder-info">
            <div class="reorder-name">Page ${idx + 1}: ${item.file.name}</div>
            <div class="reorder-size">${item.width}×${item.height}px • ${item.editState.filter !== 'original' ? item.editState.filter : 'Normal'} ${item.editState.crop ? '• Cropped' : ''}</div>
            <div class="reorder-controls">
              <button type="button" class="btn btn-xs btn-secondary btn-edit-page" data-idx="${idx}" style="font-weight: 700; color: var(--color-primary); gap: 4px;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 12px; height: 12px;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                Edit / Filter
              </button>
              <select class="mobile-select-sm item-orient-select" data-idx="${idx}">
                <option value="auto" ${item.orientation === 'auto' ? 'selected' : ''}>Auto</option>
                <option value="portrait" ${item.orientation === 'portrait' ? 'selected' : ''}>Portrait</option>
                <option value="landscape" ${item.orientation === 'landscape' ? 'selected' : ''}>Landscape</option>
              </select>
            </div>
          </div>
          <div class="reorder-actions">
            <button type="button" class="btn-icon btn-move-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="Move Up">↑</button>
            <button type="button" class="btn-icon btn-move-down" data-idx="${idx}" ${idx === imageItems.length - 1 ? 'disabled' : ''} aria-label="Move Down">↓</button>
            <button type="button" class="btn-icon btn-remove" data-idx="${idx}" aria-label="Remove">✕</button>
          </div>
        </div>
      `).join('');

      imageListEl.querySelectorAll('.btn-edit-page, .reorder-thumb').forEach(b => {
        b.style.cursor = 'pointer';
        b.addEventListener('click', () => {
          MobileUtils.triggerHaptic('light');
          const host = b.closest('.mobile-reorder-item');
          const idx = parseInt(b.dataset.idx !== undefined ? b.dataset.idx : (host && host.dataset.idx), 10);
          if (!Number.isNaN(idx)) openEditorModal(idx);
        });
      });

      imageListEl.querySelectorAll('.btn-move-up').forEach(b => {
        b.addEventListener('click', () => {
          MobileUtils.triggerHaptic('light');
          const idx = parseInt(b.dataset.idx, 10);
          if (idx > 0) {
            const tmp = imageItems[idx];
            imageItems[idx] = imageItems[idx - 1];
            imageItems[idx - 1] = tmp;
            renderImageList();
            updateLivePreview();
          }
        });
      });

      imageListEl.querySelectorAll('.btn-move-down').forEach(b => {
        b.addEventListener('click', () => {
          MobileUtils.triggerHaptic('light');
          const idx = parseInt(b.dataset.idx, 10);
          if (idx < imageItems.length - 1) {
            const tmp = imageItems[idx];
            imageItems[idx] = imageItems[idx + 1];
            imageItems[idx + 1] = tmp;
            renderImageList();
            updateLivePreview();
          }
        });
      });

      imageListEl.querySelectorAll('.btn-remove').forEach(b => {
        b.addEventListener('click', () => {
          MobileUtils.triggerHaptic('light');
          const idx = parseInt(b.dataset.idx, 10);
          MobileUtils.revokeUrl(imageItems[idx].previewUrl);
          imageItems.splice(idx, 1);
          if (activePreviewPage >= imageItems.length) activePreviewPage = Math.max(0, imageItems.length - 1);
          renderImageList();
          updateLivePreview();
        });
      });

      imageListEl.querySelectorAll('.item-orient-select').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = parseInt(sel.dataset.idx, 10);
          imageItems[idx].orientation = sel.value;
          updateLivePreview();
        });
      });

      updateLivePreview();
    }

    if (input) {
      input.addEventListener('change', async () => {
        if (input.files && input.files.length > 0) {
          MobileUtils.triggerHaptic('light');
          for (let i = 0; i < input.files.length; i++) {
            const file = input.files[i];
            const dataUrl = await MobileUtils.readFileAsDataURL(file);
            const img = await MobileUtils.loadImageFromSrc(dataUrl);

            imageItems.push({
              file,
              dataUrl,
              previewUrl: dataUrl,
              width: img.width,
              height: img.height,
              orientation: 'auto',
              signature: null,
              editState: {
                crop: null,
                rotate: 0,
                flipH: false,
                flipV: false,
                filter: 'original'
              }
            });
          }
          renderImageList();
          input.value = '';
        }
      });
    }

    [pageSizeSelect, orientationSelect, marginSelect, layoutSelect].forEach(el => {
      if (el) el.addEventListener('change', () => updateLivePreview());
    });

    async function updateLivePreview() {
      const layoutMode = layoutSelect ? layoutSelect.value : 'front-back';
      const isMulti = layoutMode === 'front-back' || layoutMode === 'multi-card' || layoutMode === 'multi-card-4';
      const cpp = layoutMode === 'multi-card-4' ? 4 : ((layoutMode === 'front-back' || layoutMode === 'multi-card') ? 2 : 1);
      const totalPages = Math.ceil(imageItems.length / cpp);

      if (activePreviewPage >= totalPages) activePreviewPage = Math.max(0, totalPages - 1);

      if (sigOverlay) sigOverlay.classList.add('hidden');
      if (sigImgEl) sigImgEl.src = '';

      if (previewInfo) previewInfo.textContent = `Page ${activePreviewPage + 1} of ${totalPages}`;
      if (prevPageBtn) prevPageBtn.disabled = activePreviewPage === 0;
      if (nextPageBtn) nextPageBtn.disabled = activePreviewPage === totalPages - 1;

      const pageW = 595.28;
      const pageH = 841.89;
      const marginKey = marginSelect ? marginSelect.value : 'none';
      const marginPts = (marginKey === 'small' ? 18 : (marginKey === 'medium' ? 36 : (marginKey === 'large' ? 54 : 0)));

      if (layoutMode === 'id-card') {
        const previewScale = Math.min(270 / pageW, 370 / pageH);
        previewCanvas.width = Math.round(pageW * previewScale);
        previewCanvas.height = Math.round(pageH * previewScale);
        const ctx = previewCanvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);

        const curItem = imageItems[activePreviewPage];
        if (curItem) {
          const imgObj = await MobileUtils.loadImageFromSrc(curItem.dataUrl);
          const offscreen = document.createElement('canvas');
          MobileImageToPdf.renderEditedImageToCanvas(offscreen, imgObj, curItem.editState);

          const ID_CARD_W = 85.6 * (72 / 25.4);
          const ID_CARD_H = 54.0 * (72 / 25.4);
          let boxW = ID_CARD_W;
          let boxH = ID_CARD_H;
          if (offscreen.height > offscreen.width) {
            boxW = ID_CARD_H;
            boxH = ID_CARD_W;
          }

          const usableW = pageW - marginPts * 2;
          const usableH = pageH - marginPts * 2;
          const slotX = (marginPts + (usableW - boxW) / 2) * previewScale;
          const slotY = (marginPts + (usableH - boxH) / 2) * previewScale;
          const slotW = boxW * previewScale;
          const slotH = boxH * previewScale;

          const scale = Math.min(slotW / offscreen.width, slotH / offscreen.height);
          const drawW = offscreen.width * scale;
          const drawH = offscreen.height * scale;
          const drawX = slotX + (slotW - drawW) / 2;
          const drawY = slotY + (slotH - drawH) / 2;

          ctx.drawImage(offscreen, drawX, drawY, drawW, drawH);

          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(slotX, slotY, slotW, slotH);
          ctx.setLineDash([]);
        }
        renderSignatureOverlay();
        return;
      }

      if (isMulti) {
        const previewScale = Math.min(270 / pageW, 370 / pageH);
        previewCanvas.width = Math.round(pageW * previewScale);
        previewCanvas.height = Math.round(pageH * previewScale);
        const ctx = previewCanvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);

        const usableW = pageW - marginPts * 2;
        const usableH = pageH - marginPts * 2;
        const cardW = 85.6 * (72 / 25.4);
        const cardH = 54.0 * (72 / 25.4);
        const gap = 15 * (72 / 25.4);

        const slots = [];
        if (cpp === 2) {
          const totalStackH = cardH * 2 + gap;
          const startX = marginPts + (usableW - cardW) / 2;
          const startY = marginPts + (usableH - totalStackH) / 2;
          slots.push({ x: startX, y: startY, w: cardW, h: cardH });
          slots.push({ x: startX, y: startY + cardH + gap, w: cardW, h: cardH });
        } else {
          const totalGridW = cardW * 2 + gap;
          const totalGridH = cardH * 2 + gap;
          const startX = marginPts + (usableW - totalGridW) / 2;
          const startY = marginPts + (usableH - totalGridH) / 2;
          slots.push({ x: startX, y: startY, w: cardW, h: cardH });
          slots.push({ x: startX + cardW + gap, y: startY, w: cardW, h: cardH });
          slots.push({ x: startX, y: startY + cardH + gap, w: cardW, h: cardH });
          slots.push({ x: startX + cardW + gap, y: startY + cardH + gap, w: cardW, h: cardH });
        }

        const startIdx = activePreviewPage * cpp;
        const endIdx = Math.min(imageItems.length, startIdx + cpp);

        for (let i = startIdx; i < endIdx; i++) {
          const item = imageItems[i];
          const slot = slots[i - startIdx];
          const imgObj = await MobileUtils.loadImageFromSrc(item.dataUrl);
          const offscreen = document.createElement('canvas');
          MobileImageToPdf.renderEditedImageToCanvas(offscreen, imgObj, item.editState);

          const slotX = slot.x * previewScale;
          const slotY = slot.y * previewScale;
          const slotW = slot.w * previewScale;
          const slotH = slot.h * previewScale;

          const scale = Math.min(slotW / offscreen.width, slotH / offscreen.height);
          const drawW = offscreen.width * scale;
          const drawH = offscreen.height * scale;
          const drawX = slotX + (slotW - drawW) / 2;
          const drawY = slotY + (slotH - drawH) / 2;

          ctx.drawImage(offscreen, drawX, drawY, drawW, drawH);

          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(slotX, slotY, slotW, slotH);
          ctx.setLineDash([]);
        }

        renderSignatureOverlay();
        return;
      }

      const curItem = imageItems[activePreviewPage];
      if (!curItem) return;

      const imgObj = await MobileUtils.loadImageFromSrc(curItem.dataUrl);
      const offscreen = document.createElement('canvas');
      MobileImageToPdf.renderEditedImageToCanvas(offscreen, imgObj, curItem.editState);

      const maxDisplayW = 280;
      const scale = Math.min(maxDisplayW / offscreen.width, 360 / offscreen.height, 1);
      previewCanvas.width = Math.max(100, Math.round(offscreen.width * scale));
      previewCanvas.height = Math.max(100, Math.round(offscreen.height * scale));

      const ctx = previewCanvas.getContext('2d');
      ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      ctx.drawImage(offscreen, 0, 0, previewCanvas.width, previewCanvas.height);

      renderSignatureOverlay();
    }

    function renderSignatureOverlay() {
      const layoutMode = layoutSelect ? layoutSelect.value : 'fit';
      const cpp = layoutMode === 'multi-card-4' ? 4 : (layoutMode === 'multi-card' ? 2 : 1);
      const primaryIdx = activePreviewPage * cpp;
      const curItem = (imageItems.length > 0 && primaryIdx >= 0 && primaryIdx < imageItems.length)
        ? imageItems[primaryIdx]
        : null;

      if (!sigOverlay || !curItem || !curItem.signature || !curItem.signature.active || !curItem.signature.dataUrl) {
        if (sigOverlay) sigOverlay.classList.add('hidden');
        if (labelSigBtn) labelSigBtn.textContent = 'Signature Studio';
        return;
      }

      sigOverlay.classList.remove('hidden');
      if (labelSigBtn) labelSigBtn.textContent = 'Edit Signature';
      if (sigImgEl) sigImgEl.src = curItem.signature.dataUrl;

      const cw = previewCanvas.width;
      const ch = previewCanvas.height;
      if (cw <= 0 || ch <= 0) return;

      const pxW = Math.max(24, Math.round(cw * curItem.signature.relW));
      const pxH = Math.max(12, Math.round(pxW / (curItem.signature.aspectRatio || 1)));
      const pxX = Math.max(0, Math.min(cw - pxW, Math.round(cw * curItem.signature.relX)));
      const pxY = Math.max(0, Math.min(ch - pxH, Math.round(ch * curItem.signature.relY)));

      sigOverlay.style.left = `${pxX}px`;
      sigOverlay.style.top = `${pxY}px`;
      sigOverlay.style.width = `${pxW}px`;
      sigOverlay.style.height = `${pxH}px`;
    }

    if (prevPageBtn) {
      prevPageBtn.addEventListener('click', () => {
        if (activePreviewPage > 0) {
          activePreviewPage--;
          updateLivePreview();
        }
      });
    }

    if (nextPageBtn) {
      nextPageBtn.addEventListener('click', () => {
        if (activePreviewPage < imageItems.length - 1) {
          activePreviewPage++;
          updateLivePreview();
        }
      });
    }

    if (sigOverlay) {
      sigOverlay.addEventListener('mousedown', onSigPointerDown);
      sigOverlay.addEventListener('touchstart', onSigTouchStart, { passive: false });

      if (sigResizeHandle) {
        sigResizeHandle.addEventListener('mousedown', onSigResizeDown);
        sigResizeHandle.addEventListener('touchstart', onSigResizeTouchStart, { passive: false });
      }

      if (sigDelBtn) {
        sigDelBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const curItem = imageItems[activePreviewPage];
          if (curItem) {
            curItem.signature = null;
          }
          signatureData.active = false;
          renderSignatureOverlay();
          if (labelSigBtn) labelSigBtn.textContent = 'Signature Studio';
          MobileUtils.showToast('Signature removed', 'info');
        });
      }
    }

    function onSigPointerDown(e) {
      if (e.target === sigResizeHandle || e.target === sigDelBtn || isSigResizing) return;
      const curItem = imageItems[activePreviewPage];
      if (!curItem || !curItem.signature || !curItem.signature.active) return;
      isSigDragging = true;
      sigDragOrigin = {
        clientX: e.clientX,
        clientY: e.clientY,
        relX: curItem.signature.relX,
        relY: curItem.signature.relY
      };
      e.preventDefault();
    }

    function onSigTouchStart(e) {
      if (e.target === sigResizeHandle || e.target === sigDelBtn || isSigResizing || !e.touches[0]) return;
      const curItem = imageItems[activePreviewPage];
      if (!curItem || !curItem.signature || !curItem.signature.active) return;
      isSigDragging = true;
      sigDragOrigin = {
        clientX: e.touches[0].clientX,
        clientY: e.touches[0].clientY,
        relX: curItem.signature.relX,
        relY: curItem.signature.relY
      };
      e.preventDefault();
    }

    function onSigResizeDown(e) {
      e.stopPropagation();
      const curItem = imageItems[activePreviewPage];
      if (!curItem || !curItem.signature || !curItem.signature.active) return;
      isSigResizing = true;
      sigDragOrigin = {
        clientX: e.clientX,
        clientY: e.clientY,
        relW: curItem.signature.relW
      };
      e.preventDefault();
    }

    function onSigResizeTouchStart(e) {
      e.stopPropagation();
      if (!e.touches[0]) return;
      const curItem = imageItems[activePreviewPage];
      if (!curItem || !curItem.signature || !curItem.signature.active) return;
      isSigResizing = true;
      sigDragOrigin = {
        clientX: e.touches[0].clientX,
        clientY: e.touches[0].clientY,
        relW: curItem.signature.relW
      };
      e.preventDefault();
    }

    function handleSigDragMove(clientX, clientY) {
      const curItem = imageItems[activePreviewPage];
      if (!curItem || !curItem.signature || !curItem.signature.active || !previewCanvas) return;
      const cw = previewCanvas.width;
      const ch = previewCanvas.height;
      if (cw <= 0 || ch <= 0) return;

      if (isSigDragging) {
        const dx = (clientX - sigDragOrigin.clientX) / cw;
        const dy = (clientY - sigDragOrigin.clientY) / ch;

        const pxW = cw * curItem.signature.relW;
        const pxH = pxW / (curItem.signature.aspectRatio || 1);
        const relH = pxH / ch;

        curItem.signature.relX = Math.max(0, Math.min(1 - curItem.signature.relW, sigDragOrigin.relX + dx));
        curItem.signature.relY = Math.max(0, Math.min(1 - relH, sigDragOrigin.relY + dy));
        renderSignatureOverlay();
      } else if (isSigResizing) {
        const dx = (clientX - sigDragOrigin.clientX) / cw;
        const newW = Math.max(0.1, Math.min(0.85, sigDragOrigin.relW + dx));
        curItem.signature.relW = newW;
        renderSignatureOverlay();
      }
    }

    window.addEventListener('mousemove', (e) => {
      if (isSigDragging || isSigResizing) handleSigDragMove(e.clientX, e.clientY);
    });

    window.addEventListener('touchmove', (e) => {
      if ((isSigDragging || isSigResizing) && e.touches[0]) {
        handleSigDragMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    window.addEventListener('mouseup', () => {
      isSigDragging = false;
      isSigResizing = false;
    });

    window.addEventListener('touchend', () => {
      isSigDragging = false;
      isSigResizing = false;
    });

    const editorPrevBtn = document.getElementById('btn-i2p-editor-prev-page');
    const editorNextBtn = document.getElementById('btn-i2p-editor-next-page');
    const editorPageInfo = document.getElementById('mobile-i2p-editor-page-info');
    const editorMagnifier = document.getElementById('mobile-i2p-magnifier');
    const editorMagnifierCanvas = document.getElementById('mobile-i2p-magnifier-canvas');

    let mobileInitialSavedState = '';
    let mobileCropRectChanged = false;

    const discardModal = document.getElementById('mobile-i2p-discard-modal');
    const btnDiscardKeep = document.getElementById('btn-mobile-i2p-keep');
    const btnDiscardConfirm = document.getElementById('btn-mobile-i2p-discard');

    if (btnDiscardKeep) {
      btnDiscardKeep.addEventListener('click', () => {
        if (discardModal) discardModal.classList.add('hidden');
      });
    }

    if (btnDiscardConfirm) {
      btnDiscardConfirm.addEventListener('click', () => {
        if (discardModal) discardModal.classList.add('hidden');
        if (editingIndex >= 0 && editingIndex < imageItems.length) {
          editorTempState = JSON.parse(JSON.stringify(imageItems[editingIndex].editState));
        }
        forceCloseEditorModal();
      });
    }

    async function openEditorModal(index) {
      if (index < 0 || index >= imageItems.length) return;
      editingIndex = index;
      const item = imageItems[index];
      if (!item) return;

      editorTempState = JSON.parse(JSON.stringify(item.editState));
      mobileInitialSavedState = JSON.stringify(item.editState);
      mobileCropRectChanged = false;
      editorCropActive = false;
      editorCropRatio = 'free';

      if (editorPageInfo) {
        editorPageInfo.textContent = `Page ${editingIndex + 1} of ${imageItems.length}`;
      }
      if (editorPrevBtn) {
        editorPrevBtn.disabled = (editingIndex === 0);
      }
      if (editorNextBtn) {
        editorNextBtn.disabled = (editingIndex === imageItems.length - 1);
      }

      if (editorToggleCropBtn) editorToggleCropBtn.classList.remove('active');
      if (editorCropPanel) editorCropPanel.classList.add('hidden');
      if (editorMagnifier) editorMagnifier.classList.add('hidden');

      editingImgObj = await MobileUtils.loadImageFromSrc(item.dataUrl);

      renderFilterCards();
      drawEditorCanvas();

      if (editorModal) editorModal.classList.remove('hidden');
    }

    async function switchEditorPage(targetIndex) {
      if (targetIndex < 0 || targetIndex >= imageItems.length || targetIndex === editingIndex) return;

      if (editorCropActive) {
        commitMobileActiveCropRect();
      }

      if (editingIndex >= 0 && editingIndex < imageItems.length) {
        const curItem = imageItems[editingIndex];
        curItem.editState = JSON.parse(JSON.stringify(editorTempState));

        const offscreen = document.createElement('canvas');
        MobileImageToPdf.renderEditedImageToCanvas(offscreen, editingImgObj, curItem.editState);
        curItem.previewUrl = offscreen.toDataURL('image/jpeg', 0.88);
        curItem.width = offscreen.width;
        curItem.height = offscreen.height;
      }

      await openEditorModal(targetIndex);
      renderImageList();
      updateLivePreview();
    }

    if (editorPrevBtn) {
      editorPrevBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        if (editingIndex > 0) switchEditorPage(editingIndex - 1);
      });
    }

    if (editorNextBtn) {
      editorNextBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        if (editingIndex < imageItems.length - 1) switchEditorPage(editingIndex + 1);
      });
    }

    function hasMobileChanges() {
      if (JSON.stringify(editorTempState) !== mobileInitialSavedState) return true;
      if (mobileCropRectChanged) return true;
      if (editorCropActive && (!editingIndex >= 0 || !imageItems[editingIndex] || !imageItems[editingIndex].editState.crop)) return true;
      return false;
    }

    function handleMobileCancelClick() {
      if (!hasMobileChanges()) {
        forceCloseEditorModal();
        return;
      }
      if (discardModal) discardModal.classList.remove('hidden');
    }

    function forceCloseEditorModal() {
      if (discardModal) discardModal.classList.add('hidden');
      if (editorModal) editorModal.classList.add('hidden');
      if (editorMagnifier) editorMagnifier.classList.add('hidden');
      editingIndex = -1;
      editingImgObj = null;
      editorCropActive = false;
      isCropDragging = false;
      cropDragMode = null;
      mobileCropRectChanged = false;
    }

    function closeEditorModal() {
      handleMobileCancelClick();
    }

    if (editorCloseBtn) editorCloseBtn.addEventListener('click', handleMobileCancelClick);
    if (editorDiscardBtn) editorDiscardBtn.addEventListener('click', handleMobileCancelClick);

    function commitMobileActiveCropRect() {
      if (!editorCanvas || !editingImgObj) return;
      const cw = editorCanvas.width;
      const ch = editorCanvas.height;
      const rot = ((editorTempState.rotate % 360) + 360) % 360;
      const isRotated90 = (rot === 90 || rot === 270);
      const natW = editingImgObj.naturalWidth || editingImgObj.width || 100;
      const natH = editingImgObj.naturalHeight || editingImgObj.height || 100;
      const fullRotatedW = isRotated90 ? natH : natW;
      const fullRotatedH = isRotated90 ? natW : natH;

      const scaleX = fullRotatedW / cw;
      const scaleY = fullRotatedH / ch;

      editorTempState.crop = {
        x: Math.max(0, Math.min(fullRotatedW - 1, Math.round(editorCropRect.x * scaleX))),
        y: Math.max(0, Math.min(fullRotatedH - 1, Math.round(editorCropRect.y * scaleY))),
        w: Math.max(1, Math.min(fullRotatedW, Math.round(editorCropRect.w * scaleX))),
        h: Math.max(1, Math.min(fullRotatedH, Math.round(editorCropRect.h * scaleY)))
      };
    }

    if (editorSaveBtn) {
      editorSaveBtn.addEventListener('click', async () => {
        if (editingIndex < 0 || editingIndex >= imageItems.length) return;
        const item = imageItems[editingIndex];

        if (editorCropActive) {
          commitMobileActiveCropRect();
        }

        item.editState = JSON.parse(JSON.stringify(editorTempState));

        const offscreen = document.createElement('canvas');
        MobileImageToPdf.renderEditedImageToCanvas(offscreen, editingImgObj, item.editState);
        item.previewUrl = offscreen.toDataURL('image/jpeg', 0.88);
        item.width = offscreen.width;
        item.height = offscreen.height;

        renderImageList();
        updateLivePreview();
        forceCloseEditorModal();
        MobileUtils.showToast('Changes saved!', 'success');
      });
    }

    if (editorRotateCw) {
      editorRotateCw.addEventListener('click', () => {
        mobileCropRectChanged = true;
        const rot = ((editorTempState.rotate % 360) + 360) % 360;
        const isRotated90 = (rot === 90 || rot === 270);
        const natW = editingImgObj ? (editingImgObj.naturalWidth || editingImgObj.width || 100) : 100;
        const natH = editingImgObj ? (editingImgObj.naturalHeight || editingImgObj.height || 100) : 100;
        const currentW = isRotated90 ? natH : natW;
        const currentH = isRotated90 ? natW : natH;

        if (editorTempState.crop) {
          editorTempState.crop = {
            x: Math.max(0, currentH - (editorTempState.crop.y + editorTempState.crop.h)),
            y: Math.max(0, editorTempState.crop.x),
            w: editorTempState.crop.h,
            h: editorTempState.crop.w
          };
        }
        editorTempState.rotate = (editorTempState.rotate + 90) % 360;
        if (editorCropActive) {
          drawEditorCanvas();
          initCropRect();
        }
        drawEditorCanvas();
        renderFilterCards();
      });
    }

    if (editorRotateCcw) {
      editorRotateCcw.addEventListener('click', () => {
        mobileCropRectChanged = true;
        const rot = ((editorTempState.rotate % 360) + 360) % 360;
        const isRotated90 = (rot === 90 || rot === 270);
        const natW = editingImgObj ? (editingImgObj.naturalWidth || editingImgObj.width || 100) : 100;
        const natH = editingImgObj ? (editingImgObj.naturalHeight || editingImgObj.height || 100) : 100;
        const currentW = isRotated90 ? natH : natW;
        const currentH = isRotated90 ? natW : natH;

        if (editorTempState.crop) {
          editorTempState.crop = {
            x: Math.max(0, editorTempState.crop.y),
            y: Math.max(0, currentW - (editorTempState.crop.x + editorTempState.crop.w)),
            w: editorTempState.crop.h,
            h: editorTempState.crop.w
          };
        }
        editorTempState.rotate = (editorTempState.rotate - 90 + 360) % 360;
        if (editorCropActive) {
          drawEditorCanvas();
          initCropRect();
        }
        drawEditorCanvas();
        renderFilterCards();
      });
    }

    if (editorFlipH) {
      editorFlipH.addEventListener('click', () => {
        mobileCropRectChanged = true;
        const rot = ((editorTempState.rotate % 360) + 360) % 360;
        const isRotated90 = (rot === 90 || rot === 270);
        const natW = editingImgObj ? (editingImgObj.naturalWidth || editingImgObj.width || 100) : 100;
        const natH = editingImgObj ? (editingImgObj.naturalHeight || editingImgObj.height || 100) : 100;
        const currentW = isRotated90 ? natH : natW;

        if (editorTempState.crop) {
          editorTempState.crop.x = Math.max(0, currentW - (editorTempState.crop.x + editorTempState.crop.w));
        }
        editorTempState.flipH = !editorTempState.flipH;
        if (editorFlipH) editorFlipH.classList.toggle('active', editorTempState.flipH);
        if (editorCropActive) {
          drawEditorCanvas();
          initCropRect();
        }
        drawEditorCanvas();
        renderFilterCards();
      });
    }

    if (editorFlipV) {
      editorFlipV.addEventListener('click', () => {
        mobileCropRectChanged = true;
        const rot = ((editorTempState.rotate % 360) + 360) % 360;
        const isRotated90 = (rot === 90 || rot === 270);
        const natW = editingImgObj ? (editingImgObj.naturalWidth || editingImgObj.width || 100) : 100;
        const natH = editingImgObj ? (editingImgObj.naturalHeight || editingImgObj.height || 100) : 100;
        const currentH = isRotated90 ? natW : natH;

        if (editorTempState.crop) {
          editorTempState.crop.y = Math.max(0, currentH - (editorTempState.crop.y + editorTempState.crop.h));
        }
        editorTempState.flipV = !editorTempState.flipV;
        if (editorFlipV) editorFlipV.classList.toggle('active', editorTempState.flipV);
        if (editorCropActive) {
          drawEditorCanvas();
          initCropRect();
        }
        drawEditorCanvas();
        renderFilterCards();
      });
    }

    if (editorToggleCropBtn) {
      editorToggleCropBtn.addEventListener('click', () => {
        editorCropActive = !editorCropActive;
        editorToggleCropBtn.classList.toggle('active', editorCropActive);
        if (editorCropPanel) editorCropPanel.classList.toggle('hidden', !editorCropActive);
        if (editorMagnifier) editorMagnifier.classList.add('hidden');
        if (editorCropActive) {
          mobileCropRectChanged = true;
          initCropRect();
        }
        drawEditorCanvas();
      });
    }

    editorRatioBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        editorCropRatio = btn.dataset.ratio;
        mobileCropRectChanged = true;
        editorRatioBtns.forEach(b => b.classList.toggle('active', b === btn));
        adjustCropRectToRatio();
        drawEditorCanvas();
      });
    });

    if (editorResetCropBtn) {
      editorResetCropBtn.addEventListener('click', () => {
        editorTempState.crop = null;
        editorCropActive = false;
        mobileCropRectChanged = true;
        if (editorToggleCropBtn) editorToggleCropBtn.classList.remove('active');
        if (editorCropPanel) editorCropPanel.classList.add('hidden');
        if (editorMagnifier) editorMagnifier.classList.add('hidden');
        drawEditorCanvas();
        renderFilterCards();
        MobileUtils.showToast('Crop reset to full image.', 'info');
      });
    }

    if (editorCancelCropBtn) {
      editorCancelCropBtn.addEventListener('click', () => {
        editorCropActive = false;
        if (editorToggleCropBtn) editorToggleCropBtn.classList.remove('active');
        if (editorCropPanel) editorCropPanel.classList.add('hidden');
        if (editorMagnifier) editorMagnifier.classList.add('hidden');
        drawEditorCanvas();
      });
    }

    function initCropRect() {
      if (!editorCanvas || !editingImgObj) return;
      const cw = editorCanvas.width;
      const ch = editorCanvas.height;

      const rot = ((editorTempState.rotate % 360) + 360) % 360;
      const isRotated90 = (rot === 90 || rot === 270);
      const natW = editingImgObj.naturalWidth || editingImgObj.width || 100;
      const natH = editingImgObj.naturalHeight || editingImgObj.height || 100;
      const fullRotatedW = isRotated90 ? natH : natW;
      const fullRotatedH = isRotated90 ? natW : natH;

      if (editorTempState.crop && editorTempState.crop.w > 0 && editorTempState.crop.h > 0) {
        const scaleX = cw / fullRotatedW;
        const scaleY = ch / fullRotatedH;
        editorCropRect = {
          x: Math.round(editorTempState.crop.x * scaleX),
          y: Math.round(editorTempState.crop.y * scaleY),
          w: Math.round(editorTempState.crop.w * scaleX),
          h: Math.round(editorTempState.crop.h * scaleY)
        };
      } else {
        editorCropRect = {
          x: Math.round(cw * 0.08),
          y: Math.round(ch * 0.08),
          w: Math.round(cw * 0.84),
          h: Math.round(ch * 0.84)
        };
      }
      adjustCropRectToRatio();
    }

    function adjustCropRectToRatio() {
      if (editorCropRatio === 'free') return;
      let targetRatio = 1;
      if (editorCropRatio === '1:1') targetRatio = 1;
      else if (editorCropRatio === '4:3') targetRatio = 4 / 3;
      else if (editorCropRatio === '16:9') targetRatio = 16 / 9;
      else if (editorCropRatio === 'a4') targetRatio = 210 / 297;

      const currentRatio = editorCropRect.w / (editorCropRect.h || 1);
      if (currentRatio > targetRatio) {
        editorCropRect.w = Math.round(editorCropRect.h * targetRatio);
      } else {
        editorCropRect.h = Math.round(editorCropRect.w / targetRatio);
      }
    }

    function drawEditorCanvas() {
      if (!editorCanvas || !editingImgObj) return;

      const rot = ((editorTempState.rotate % 360) + 360) % 360;
      const isRotated90 = (rot === 90 || rot === 270);
      const natW = editingImgObj.naturalWidth || editingImgObj.width || 100;
      const natH = editingImgObj.naturalHeight || editingImgObj.height || 100;
      const fullRotatedW = isRotated90 ? natH : natW;
      const fullRotatedH = isRotated90 ? natW : natH;

      const maxDisplayW = Math.min(320, window.innerWidth - 48);
      const maxDisplayH = 260;

      if (editorCropActive) {
        const scale = Math.min(maxDisplayW / fullRotatedW, maxDisplayH / fullRotatedH, 1);
        const canvasW = Math.max(80, Math.round(fullRotatedW * scale));
        const canvasH = Math.max(80, Math.round(fullRotatedH * scale));

        const displayState = {
          crop: null,
          rotate: editorTempState.rotate,
          flipH: editorTempState.flipH,
          flipV: editorTempState.flipV,
          filter: editorTempState.filter
        };

        MobileImageToPdf.renderEditedImageToCanvas(editorCanvas, editingImgObj, displayState, canvasW, canvasH);
        drawCropOverlay(editorCanvas);
      } else {
        let baseW = editorTempState.crop ? editorTempState.crop.w : fullRotatedW;
        let baseH = editorTempState.crop ? editorTempState.crop.h : fullRotatedH;

        const scale = Math.min(maxDisplayW / baseW, maxDisplayH / baseH, 1);
        const canvasW = Math.max(80, Math.round(baseW * scale));
        const canvasH = Math.max(80, Math.round(baseH * scale));

        MobileImageToPdf.renderEditedImageToCanvas(editorCanvas, editingImgObj, editorTempState, canvasW, canvasH);
      }
    }

    function drawCropOverlay(canvas) {
      const ctx = canvas.getContext('2d');
      const cw = canvas.width;
      const ch = canvas.height;
      const r = editorCropRect;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.fillRect(0, 0, cw, r.y);
      ctx.fillRect(0, r.y + r.h, cw, ch - (r.y + r.h));
      ctx.fillRect(0, r.y, r.x, r.h);
      ctx.fillRect(r.x + r.w, r.y, cw - (r.x + r.w), r.h);

      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(r.x + r.w / 3, r.y);
      ctx.lineTo(r.x + r.w / 3, r.y + r.h);
      ctx.moveTo(r.x + (r.w * 2) / 3, r.y);
      ctx.lineTo(r.x + (r.w * 2) / 3, r.y + r.h);
      ctx.moveTo(r.x, r.y + r.h / 3);
      ctx.lineTo(r.x + r.w, r.y + r.h / 3);
      ctx.moveTo(r.x, r.y + (r.h * 2) / 3);
      ctx.lineTo(r.x + r.w, r.y + (r.h * 2) / 3);
      ctx.stroke();
      ctx.setLineDash([]);

      function drawPill(x, y, w, h, radius) {
        ctx.save();
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(x - w / 2, y - h / 2, w, h, radius);
        } else {
          const rx = x - w / 2, ry = y - h / 2;
          ctx.rect(rx, ry, w, h);
        }
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      function drawCorner(x, y) {
        ctx.save();

        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#0284c7';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#0284c7';
        ctx.fill();
        ctx.restore();
      }

      drawPill(r.x + r.w / 2, r.y, 30, 10, 5);
      drawPill(r.x + r.w / 2, r.y + r.h, 30, 10, 5);
      drawPill(r.x, r.y + r.h / 2, 10, 30, 5);
      drawPill(r.x + r.w, r.y + r.h / 2, 10, 30, 5);

      drawCorner(r.x, r.y);
      drawCorner(r.x + r.w, r.y);
      drawCorner(r.x + r.w, r.y + r.h);
      drawCorner(r.x, r.y + r.h);
    }

    function getCanvasCoords(clientX, clientY) {
      if (!editorCanvas) return { x: 0, y: 0 };
      const rect = editorCanvas.getBoundingClientRect();
      const scaleX = editorCanvas.width / (rect.width || 1);
      const scaleY = editorCanvas.height / (rect.height || 1);
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }

    function getCropHandleAt(x, y) {
      const r = editorCropRect;
      const cornerPad = 32;
      const edgePad = 26;

      if (Math.hypot(x - r.x, y - r.y) < cornerPad) return 'nw';
      if (Math.hypot(x - (r.x + r.w), y - r.y) < cornerPad) return 'ne';
      if (Math.hypot(x - (r.x + r.w), y - (r.y + r.h)) < cornerPad) return 'se';
      if (Math.hypot(x - r.x, y - (r.y + r.h)) < cornerPad) return 'sw';

      if (Math.abs(y - r.y) < edgePad && Math.abs(x - (r.x + r.w / 2)) < 28) return 'n';
      if (Math.abs(y - (r.y + r.h)) < edgePad && Math.abs(x - (r.x + r.w / 2)) < 28) return 's';
      if (Math.abs(x - r.x) < edgePad && Math.abs(y - (r.y + r.h / 2)) < 28) return 'w';
      if (Math.abs(x - (r.x + r.w)) < edgePad && Math.abs(y - (r.y + r.h / 2)) < 28) return 'e';

      if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return 'move';
      return null;
    }

    function renderMagnifier(focusCanvasX, focusCanvasY) {
      if (!editorMagnifier || !editorMagnifierCanvas || !editingImgObj || !editorCanvas) return;
      editorMagnifier.classList.remove('hidden');

      const magCanvas = editorMagnifierCanvas;
      const magCtx = magCanvas.getContext('2d');
      const magW = magCanvas.width;
      const magH = magCanvas.height;

      const cw = editorCanvas.width;
      if (focusCanvasX < cw / 2) {
        editorMagnifier.style.left = 'auto';
        editorMagnifier.style.right = '10px';
        editorMagnifier.style.top = '10px';
      } else {
        editorMagnifier.style.right = 'auto';
        editorMagnifier.style.left = '10px';
        editorMagnifier.style.top = '10px';
      }

      magCtx.clearRect(0, 0, magW, magH);

      const isRotated90 = (editorTempState.rotate === 90 || editorTempState.rotate === 270);
      const baseW = isRotated90 ? (editingImgObj.naturalHeight || editingImgObj.height) : (editingImgObj.naturalWidth || editingImgObj.width);
      const baseH = isRotated90 ? (editingImgObj.naturalWidth || editingImgObj.width) : (editingImgObj.naturalHeight || editingImgObj.height);

      const offscreen = document.createElement('canvas');
      const tempStateNoCrop = {
        crop: null,
        rotate: editorTempState.rotate,
        flipH: editorTempState.flipH,
        flipV: editorTempState.flipV,
        filter: editorTempState.filter
      };
      MobileImageToPdf.renderEditedImageToCanvas(offscreen, editingImgObj, tempStateNoCrop, baseW, baseH);

      const scaleX = baseW / (editorCanvas.width || 1);
      const scaleY = baseH / (editorCanvas.height || 1);
      const imgCenterX = focusCanvasX * scaleX;
      const imgCenterY = focusCanvasY * scaleY;

      const zoom = 2.4;
      const srcCropW = magW / zoom;
      const srcCropH = magH / zoom;
      const srcX = imgCenterX - srcCropW / 2;
      const srcY = imgCenterY - srcCropH / 2;

      magCtx.drawImage(
        offscreen,
        srcX, srcY, srcCropW, srcCropH,
        0, 0, magW, magH
      );
    }

    function stopCropDrag() {
      isCropDragging = false;
      cropDragMode = null;
      if (editorMagnifier) editorMagnifier.classList.add('hidden');
    }

    if (editorCanvas) {
      editorCanvas.addEventListener('mousedown', (e) => {
        if (!editorCropActive) return;
        const { x, y } = getCanvasCoords(e.clientX, e.clientY);
        cropDragMode = getCropHandleAt(x, y);
        if (cropDragMode) {
          isCropDragging = true;
          cropDragStart = { x, y, rectX: editorCropRect.x, rectY: editorCropRect.y, rectW: editorCropRect.w, rectH: editorCropRect.h };
          updateCropDrag(e.clientX, e.clientY);
        }
      });

      editorCanvas.addEventListener('touchstart', (e) => {
        if (!editorCropActive || !e.touches[0]) return;
        const { x, y } = getCanvasCoords(e.touches[0].clientX, e.touches[0].clientY);
        cropDragMode = getCropHandleAt(x, y);
        if (cropDragMode) {
          e.preventDefault();
          isCropDragging = true;
          cropDragStart = { x, y, rectX: editorCropRect.x, rectY: editorCropRect.y, rectW: editorCropRect.w, rectH: editorCropRect.h };
          updateCropDrag(e.touches[0].clientX, e.touches[0].clientY);
        }
      }, { passive: false });
    }

    function updateCropDrag(clientX, clientY) {
      if (!editorCropActive || !isCropDragging || !editorCanvas) return;
      const { x, y } = getCanvasCoords(clientX, clientY);
      const dx = x - cropDragStart.x;
      const dy = y - cropDragStart.y;
      const cw = editorCanvas.width;
      const ch = editorCanvas.height;
      const minSize = 25;

      let newX = cropDragStart.rectX;
      let newY = cropDragStart.rectY;
      let newW = cropDragStart.rectW;
      let newH = cropDragStart.rectH;

      if (cropDragMode === 'move') {
        newX = Math.max(0, Math.min(cw - newW, cropDragStart.rectX + dx));
        newY = Math.max(0, Math.min(ch - newH, cropDragStart.rectY + dy));
      } else if (cropDragMode === 'se') {
        newW = Math.max(minSize, Math.min(cw - newX, cropDragStart.rectW + dx));
        newH = Math.max(minSize, Math.min(ch - newY, cropDragStart.rectH + dy));
      } else if (cropDragMode === 'nw') {
        newW = Math.max(minSize, cropDragStart.rectW - dx);
        newH = Math.max(minSize, cropDragStart.rectH - dy);
        newX = Math.max(0, Math.min(cropDragStart.rectX + cropDragStart.rectW - minSize, cropDragStart.rectX + (cropDragStart.rectW - newW)));
        newY = Math.max(0, Math.min(cropDragStart.rectY + cropDragStart.rectH - minSize, cropDragStart.rectY + (cropDragStart.rectH - newH)));
        newW = (cropDragStart.rectX + cropDragStart.rectW) - newX;
        newH = (cropDragStart.rectY + cropDragStart.rectH) - newY;
      } else if (cropDragMode === 'ne') {
        newW = Math.max(minSize, Math.min(cw - newX, cropDragStart.rectW + dx));
        newH = Math.max(minSize, cropDragStart.rectH - dy);
        newY = Math.max(0, Math.min(cropDragStart.rectY + cropDragStart.rectH - minSize, cropDragStart.rectY + (cropDragStart.rectH - newH)));
        newH = (cropDragStart.rectY + cropDragStart.rectH) - newY;
      } else if (cropDragMode === 'sw') {
        newW = Math.max(minSize, cropDragStart.rectW - dx);
        newH = Math.max(minSize, Math.min(ch - newY, cropDragStart.rectH + dy));
        newX = Math.max(0, Math.min(cropDragStart.rectX + cropDragStart.rectW - minSize, cropDragStart.rectX + (cropDragStart.rectW - newW)));
        newW = (cropDragStart.rectX + cropDragStart.rectW) - newX;
      } else if (cropDragMode === 'n') {
        newH = Math.max(minSize, cropDragStart.rectH - dy);
        newY = Math.max(0, Math.min(cropDragStart.rectY + cropDragStart.rectH - minSize, cropDragStart.rectY + (cropDragStart.rectH - newH)));
        newH = (cropDragStart.rectY + cropDragStart.rectH) - newY;
      } else if (cropDragMode === 's') {
        newH = Math.max(minSize, Math.min(ch - newY, cropDragStart.rectH + dy));
      } else if (cropDragMode === 'w') {
        newW = Math.max(minSize, cropDragStart.rectW - dx);
        newX = Math.max(0, Math.min(cropDragStart.rectX + cropDragStart.rectW - minSize, cropDragStart.rectX + (cropDragStart.rectW - newW)));
        newW = (cropDragStart.rectX + cropDragStart.rectW) - newX;
      } else if (cropDragMode === 'e') {
        newW = Math.max(minSize, Math.min(cw - newX, cropDragStart.rectW + dx));
      }

      editorCropRect = { x: newX, y: newY, w: newW, h: newH };
      adjustCropRectToRatio();
      drawEditorCanvas();

      let focusCanvasX = newX + newW / 2;
      let focusCanvasY = newY + newH / 2;
      if (cropDragMode === 'nw') { focusCanvasX = newX; focusCanvasY = newY; }
      else if (cropDragMode === 'ne') { focusCanvasX = newX + newW; focusCanvasY = newY; }
      else if (cropDragMode === 'se') { focusCanvasX = newX + newW; focusCanvasY = newY + newH; }
      else if (cropDragMode === 'sw') { focusCanvasX = newX; focusCanvasY = newY + newH; }
      else if (cropDragMode === 'n') { focusCanvasX = newX + newW / 2; focusCanvasY = newY; }
      else if (cropDragMode === 's') { focusCanvasX = newX + newW / 2; focusCanvasY = newY + newH; }
      else if (cropDragMode === 'w') { focusCanvasX = newX; focusCanvasY = newY + newH / 2; }
      else if (cropDragMode === 'e') { focusCanvasX = newX + newW; focusCanvasY = newY + newH / 2; }

      renderMagnifier(focusCanvasX, focusCanvasY);
    }

    window.addEventListener('mousemove', (e) => {
      if (isCropDragging) updateCropDrag(e.clientX, e.clientY);
    });

    window.addEventListener('touchmove', (e) => {
      if (isCropDragging && e.touches[0]) updateCropDrag(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    window.addEventListener('mouseup', stopCropDrag);
    window.addEventListener('touchend', stopCropDrag);
    window.addEventListener('touchcancel', stopCropDrag);

    function renderFilterCards() {
      if (!editorFilterCardsRow || !editingImgObj) return;
      editorFilterCardsRow.innerHTML = '';

      const activeF = editorTempState.filter || 'original';

      MobileImageToPdf.FILTER_PRESETS.forEach(preset => {
        const card = document.createElement('div');
        card.className = `mobile-filter-card ${preset.id === activeF ? 'active' : ''}`;
        card.dataset.filter = preset.id;

        const thumbCanvas = document.createElement('canvas');
        const thumbState = {
          crop: editorTempState.crop,
          rotate: editorTempState.rotate,
          flipH: editorTempState.flipH,
          flipV: editorTempState.flipV,
          filter: preset.id
        };
        MobileImageToPdf.renderEditedImageToCanvas(thumbCanvas, editingImgObj, thumbState, 60, 60);

        card.innerHTML = `
          <div class="mobile-filter-card-thumb"></div>
          <span class="mobile-filter-card-name">${preset.name}</span>
        `;
        card.querySelector('.mobile-filter-card-thumb').appendChild(thumbCanvas);

        card.addEventListener('click', () => {
          editorTempState.filter = preset.id;
          editorFilterCardsRow.querySelectorAll('.mobile-filter-card').forEach(c => c.classList.toggle('active', c === card));
          drawEditorCanvas();
        });

        editorFilterCardsRow.appendChild(card);
      });
    }

    if (btnOpenSig) {
      btnOpenSig.addEventListener('click', () => {
        if (sigModal) sigModal.classList.remove('hidden');
        const curItem = (imageItems.length > 0 && activePreviewPage >= 0 && activePreviewPage < imageItems.length)
          ? imageItems[activePreviewPage]
          : null;

        if (curItem && curItem.signature && curItem.signature.active && signatureRawImg) {
          if (sigUploadBox) sigUploadBox.classList.add('hidden');
          if (sigPreviewWrap) sigPreviewWrap.classList.remove('hidden');
          if (sigControlsBox) sigControlsBox.classList.remove('hidden');
          if (sigApplyBtn) sigApplyBtn.disabled = false;
          processSignature();
        } else {
          signatureRawImg = null;
          signatureExtracted = null;
          if (sigInput) sigInput.value = '';
          if (sigUploadBox) sigUploadBox.classList.remove('hidden');
          if (sigPreviewWrap) sigPreviewWrap.classList.add('hidden');
          if (sigControlsBox) sigControlsBox.classList.add('hidden');
          if (sigApplyBtn) sigApplyBtn.disabled = true;
        }
      });
    }

    if (sigCloseBtn) sigCloseBtn.addEventListener('click', () => sigModal && sigModal.classList.add('hidden'));
    if (sigCancelBtn) sigCancelBtn.addEventListener('click', () => sigModal && sigModal.classList.add('hidden'));

    if (sigInput) {
      sigInput.addEventListener('change', async () => {
        if (sigInput.files && sigInput.files[0]) {
          MobileUtils.triggerHaptic('light');
          const file = sigInput.files[0];
          const dataUrl = await MobileUtils.readFileAsDataURL(file);
          signatureRawImg = await MobileUtils.loadImageFromSrc(dataUrl);

          if (sigUploadBox) sigUploadBox.classList.add('hidden');
          if (sigPreviewWrap) sigPreviewWrap.classList.remove('hidden');
          if (sigControlsBox) sigControlsBox.classList.remove('hidden');
          if (sigApplyBtn) sigApplyBtn.disabled = false;

          processSignature();
          sigInput.value = '';
        }
      });
    }

    let sigSettings = { sensitivity: 45, inkColor: 'original', autoCrop: true };

    if (sigSensSlider) {
      sigSensSlider.addEventListener('input', () => {
        sigSettings.sensitivity = parseInt(sigSensSlider.value, 10);
        if (sigSensBadge) sigSensBadge.textContent = `${sigSettings.sensitivity}%`;
        processSignature();
      });
    }

    sigInkChips.forEach(chip => {
      chip.addEventListener('click', () => {
        sigSettings.inkColor = chip.dataset.color;
        sigInkChips.forEach(c => c.classList.toggle('active', c === chip));
        processSignature();
      });
    });

    if (sigAutoCropCheck) {
      sigAutoCropCheck.addEventListener('change', () => {
        sigSettings.autoCrop = sigAutoCropCheck.checked;
        processSignature();
      });
    }

    function processSignature() {
      if (!signatureRawImg || !sigCanvas) return;
      signatureExtracted = MobileImageToPdf.extractSignature(signatureRawImg, sigSettings);

      const maxW = 260, maxH = 130;
      const scale = Math.min(maxW / signatureExtracted.width, maxH / signatureExtracted.height, 1);
      sigCanvas.width = Math.max(50, Math.round(signatureExtracted.width * scale));
      sigCanvas.height = Math.max(30, Math.round(signatureExtracted.height * scale));

      const ctx = sigCanvas.getContext('2d');
      ctx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
      ctx.drawImage(signatureExtracted.canvas, 0, 0, sigCanvas.width, sigCanvas.height);
    }

    let mobSigMode = 'draw';
    const mobSigTabDraw = document.getElementById('mob-sig-tab-draw');
    const mobSigTabUpload = document.getElementById('mob-sig-tab-upload');
    const mobSigDrawPane = document.getElementById('mob-sig-draw-pane');
    const mobSigUploadPane = document.getElementById('mob-sig-upload-pane');
    const mobSigDrawCanvas = document.getElementById('mobile-i2p-sig-draw-canvas');
    const mobSigUndoBtn = document.getElementById('mob-sig-draw-undo');
    const mobSigClearBtn = document.getElementById('mob-sig-draw-clear');
    let mobSigColor = '#111827';
    let mobSigStrokes = [];
    let mobActiveStroke = null;

    function redrawMobSig() {
      if (!mobSigDrawCanvas) return;
      const ctx = mobSigDrawCanvas.getContext('2d');
      ctx.clearRect(0, 0, mobSigDrawCanvas.width, mobSigDrawCanvas.height);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const s of mobSigStrokes) {
        if (!s.pts.length) continue;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(s.pts[0].x, s.pts[0].y);
        for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i].x, s.pts[i].y);
        ctx.stroke();
      }
      if (mobSigMode === 'draw' && sigApplyBtn) {
        sigApplyBtn.disabled = mobSigStrokes.length === 0;
      }
    }

    function setMobSigMode(mode) {
      mobSigMode = mode;
      const isDraw = mode === 'draw';
      if (mobSigTabDraw) {
        mobSigTabDraw.classList.toggle('btn-primary', isDraw);
        mobSigTabDraw.classList.toggle('btn-ghost', !isDraw);
      }
      if (mobSigTabUpload) {
        mobSigTabUpload.classList.toggle('btn-primary', !isDraw);
        mobSigTabUpload.classList.toggle('btn-ghost', isDraw);
      }
      if (mobSigDrawPane) mobSigDrawPane.classList.toggle('hidden', !isDraw);
      if (mobSigUploadPane) mobSigUploadPane.classList.toggle('hidden', isDraw);
      if (sigApplyBtn) {
        sigApplyBtn.disabled = isDraw ? mobSigStrokes.length === 0 : !(signatureExtracted && signatureExtracted.dataUrl);
      }
    }

    if (mobSigTabDraw) mobSigTabDraw.addEventListener('click', () => setMobSigMode('draw'));
    if (mobSigTabUpload) mobSigTabUpload.addEventListener('click', () => setMobSigMode('upload'));

    document.querySelectorAll('.mob-sig-color-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        mobSigColor = dot.dataset.ink || '#111827';
        document.querySelectorAll('.mob-sig-color-dot').forEach((d) => {
          d.style.borderColor = d === dot ? 'var(--color-primary)' : 'transparent';
        });
      });
    });

    if (mobSigDrawCanvas) {
      const getPt = (e) => {
        const r = mobSigDrawCanvas.getBoundingClientRect();
        return {
          x: ((e.clientX - r.left) / (r.width || 1)) * mobSigDrawCanvas.width,
          y: ((e.clientY - r.top) / (r.height || 1)) * mobSigDrawCanvas.height
        };
      };
      mobSigDrawCanvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { mobSigDrawCanvas.setPointerCapture(e.pointerId); } catch (_) {}
        mobActiveStroke = { color: mobSigColor, pts: [getPt(e)] };
        mobSigStrokes.push(mobActiveStroke);
        redrawMobSig();
      });
      mobSigDrawCanvas.addEventListener('pointermove', (e) => {
        if (!mobActiveStroke) return;
        e.preventDefault();
        mobActiveStroke.pts.push(getPt(e));
        redrawMobSig();
      });
      const endStroke = () => { mobActiveStroke = null; };
      mobSigDrawCanvas.addEventListener('pointerup', endStroke);
      mobSigDrawCanvas.addEventListener('pointercancel', endStroke);
    }
    if (mobSigUndoBtn) mobSigUndoBtn.addEventListener('click', () => { mobSigStrokes.pop(); redrawMobSig(); });
    if (mobSigClearBtn) mobSigClearBtn.addEventListener('click', () => { mobSigStrokes = []; redrawMobSig(); });

    if (sigApplyBtn) {
      sigApplyBtn.addEventListener('click', () => {
        let finalSigDataUrl = null;
        let finalSigRatio = 2.5;
        if (mobSigMode === 'draw') {
          if (!mobSigDrawCanvas || mobSigStrokes.length === 0) return;
          finalSigDataUrl = mobSigDrawCanvas.toDataURL('image/png');
          finalSigRatio = mobSigDrawCanvas.width / (mobSigDrawCanvas.height || 1);
        } else {
          if (!signatureExtracted || !signatureExtracted.dataUrl) return;
          finalSigDataUrl = signatureExtracted.dataUrl;
          finalSigRatio = signatureExtracted.aspectRatio;
        }
        const curItem = (imageItems.length > 0 && activePreviewPage >= 0 && activePreviewPage < imageItems.length)
          ? imageItems[activePreviewPage]
          : null;
        if (!curItem) return;

        curItem.signature = {
          active: true,
          dataUrl: finalSigDataUrl,
          aspectRatio: finalSigRatio,
          relX: (curItem.signature && typeof curItem.signature.relX === 'number') ? curItem.signature.relX : 0.60,
          relY: (curItem.signature && typeof curItem.signature.relY === 'number') ? curItem.signature.relY : 0.72,
          relW: (curItem.signature && typeof curItem.signature.relW === 'number') ? curItem.signature.relW : 0.30
        };

        signatureData.active = true;
        signatureData.dataUrl = signatureExtracted.dataUrl;
        signatureData.aspectRatio = signatureExtracted.aspectRatio;

        if (labelSigBtn) labelSigBtn.textContent = 'Edit Signature';
        if (sigModal) sigModal.classList.add('hidden');

        updateLivePreview();
        MobileUtils.showToast('Signature added! Drag to position on page.', 'success');
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (imageItems.length === 0) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Creating PDF...';

        try {
          const options = {
            pageSize: pageSizeSelect ? pageSizeSelect.value : 'a4',
            globalOrientation: orientationSelect ? orientationSelect.value : 'auto',
            margin: marginSelect ? marginSelect.value : 'none',
            printLayout: layoutSelect ? layoutSelect.value : 'fit',
            filename: 'Veltora_Images.pdf'
          };

          generatedPdf = await MobileImageToPdf.generatePdf(imageItems, options, signatureData, (curr, total) => {
            actionBtn.textContent = `Rendering Page ${curr} of ${total}...`;
          });

          if (metaEl) {
            const hasAnySig = imageItems.some(it => it.signature && it.signature.active);
            metaEl.textContent = `${generatedPdf.pageCount} Page${generatedPdf.pageCount !== 1 ? 's' : ''} • ${MobileUtils.formatBytes(generatedPdf.size)} ${hasAnySig ? '• With Signature' : ''}`;
          }

          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast(`PDF created with ${imageItems.length} pages!`, 'success');
        } catch (err) {
          MobileUtils.showToast(err.message || 'PDF Generation failed', 'error');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Create PDF';
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (generatedPdf && generatedPdf.blob) {
          MobileUtils.downloadBlob(generatedPdf.blob, generatedPdf.filename);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (generatedPdf && generatedPdf.blob) {
          MobileUtils.shareBlob(generatedPdf.blob, generatedPdf.filename, 'Generated PDF');
        }
      });
    }

    function resetImageToPdf() {
      imageItems.forEach(item => {
        if (item.previewUrl) MobileUtils.revokeUrl(item.previewUrl);
        if (item.dataUrl && item.dataUrl.startsWith('blob:')) MobileUtils.revokeUrl(item.dataUrl);
      });
      imageItems = [];
      activePreviewPage = 0;
      generatedPdf = null;
      editingIndex = -1;
      editingImgObj = null;
      editorTempState = { crop: null, rotate: 0, flipH: false, flipV: false, filter: 'original' };
      editorCropActive = false;
      editorCropRatio = 'free';
      editorCropRect = { x: 20, y: 20, w: 200, h: 200 };
      isCropDragging = false;
      cropDragMode = null;
      cropDragStart = { x: 0, y: 0, rectX: 0, rectY: 0, rectW: 0, rectH: 0 };
      signatureRawImg = null;
      signatureExtracted = null;
      signatureData = { active: false, dataUrl: null, aspectRatio: 1, relX: 0.60, relY: 0.72, relW: 0.30 };
      isSigDragging = false;
      isSigResizing = false;
      sigDragOrigin = { clientX: 0, clientY: 0, relX: 0, relY: 0, relW: 0 };
      mobileInitialSavedState = '';
      mobileCropRectChanged = false;

      if (input) input.value = '';
      if (sigInput) sigInput.value = '';
      renderImageList();
      if (pageSizeSelect) pageSizeSelect.value = 'a4';
      if (orientationSelect) orientationSelect.value = 'auto';
      if (marginSelect) marginSelect.value = 'none';
      if (layoutSelect) layoutSelect.value = 'fit';
      if (actionBtn) {
        actionBtn.disabled = true;
        actionBtn.textContent = 'Create PDF';
      }
      if (resultBox) resultBox.classList.add('hidden');
      if (metaEl) metaEl.innerHTML = '';
      if (livePreviewBox) livePreviewBox.classList.add('hidden');
      if (previewCanvas) {
        const ctx = previewCanvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      }
      if (previewInfo) previewInfo.textContent = '';
      if (sigOverlay) sigOverlay.classList.add('hidden');
      if (sigImgEl) sigImgEl.removeAttribute('src');
      if (labelSigBtn) labelSigBtn.textContent = 'Signature Studio';
      if (editorModal) editorModal.classList.add('hidden');
      if (sigModal) sigModal.classList.add('hidden');
      if (discardModal) discardModal.classList.add('hidden');
      if (editorCropPanel) editorCropPanel.classList.add('hidden');
      if (editorMagnifier) editorMagnifier.classList.add('hidden');
      if (sigUploadBox) sigUploadBox.classList.remove('hidden');
      if (sigPreviewWrap) sigPreviewWrap.classList.add('hidden');
      if (sigControlsBox) sigControlsBox.classList.add('hidden');
      if (sigCanvas) {
        const ctx = sigCanvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
      }
      if (editorCanvas) {
        const ctx = editorCanvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, editorCanvas.width, editorCanvas.height);
      }
    }

    registerToolReset('image-to-pdf', resetImageToPdf);
  }

  function initPdfToImagesTool(toolId, format) {
    const input = document.getElementById(`input-${toolId}`);
    const box = document.getElementById(`upload-${toolId}`);
    const changeBtn = document.getElementById(`change-${toolId}`);
    const selectedSec = document.getElementById(`selected-${toolId}`);
    const fileNameEl = document.getElementById(`name-${toolId}`);
    const fileSizeEl = document.getElementById(`size-${toolId}`);
    const actionBtn = document.getElementById(`btn-${toolId}`);
    const progressWrap = document.getElementById(`progress-${toolId}`);
    const progressBar = document.getElementById(`bar-${toolId}`);
    const progressText = document.getElementById(`text-progress-${toolId}`);
    const resultBox = document.getElementById(`result-${toolId}`);
    const galleryEl = document.getElementById(`gallery-${toolId}`);
    const downloadAllBtn = document.getElementById(`dl-all-${toolId}`);
    const shareAllBtn = document.getElementById(`share-all-${toolId}`);

    let currentFile = null;
    let convertedImages = [];

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    function loadSelectedFile(file) {
      if (!file) return;
      MobileUtils.triggerHaptic('light');
      currentFile = file;
      fileNameEl.textContent = currentFile.name;
      fileSizeEl.textContent = MobileUtils.formatBytes(currentFile.size);
      box.classList.add('hidden');
      selectedSec.classList.remove('hidden');
      resultBox.classList.add('hidden');
      preflightPdfFile(currentFile);
    }

    registerToolOpener(toolId, (files) => files[0] && loadSelectedFile(files[0]));

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files[0]) {
          loadSelectedFile(input.files[0]);
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Converting Pages...';
        progressWrap.classList.remove('hidden');

        try {
          const res = await MobilePdfEngine.pdfToImages(currentFile, format, 1.5, (current, total) => {
            const pct = Math.round((current / total) * 100);
            if (progressBar) progressBar.style.width = `${pct}%`;
            if (progressText) progressText.textContent = `Rendering page ${current} of ${total} (${pct}%)`;
          });

          convertedImages = res.images;

          galleryEl.innerHTML = convertedImages.map((img, idx) => `
            <div class="mobile-gallery-card">
              <img src="${img.previewUrl}" alt="Page ${img.pageNumber}" />
              <div class="gallery-card-foot">
                <span>Page ${img.pageNumber}</span>
                <button type="button" class="btn btn-xs btn-secondary btn-dl-single" data-idx="${idx}">Download</button>
              </div>
            </div>
          `).join('');

          galleryEl.querySelectorAll('.btn-dl-single').forEach(b => {
            b.addEventListener('click', () => {
              const idx = parseInt(b.dataset.idx, 10);
              const target = convertedImages[idx];
              if (target) MobileUtils.downloadBlob(target.blob, target.filename);
            });
          });

          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast(`Converted ${convertedImages.length} pages!`, 'success');
        } catch (err) {
          handlePdfToolError(err, 'Conversion failed');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Convert Pages';
          progressWrap.classList.add('hidden');
        }
      });
    }

    if (downloadAllBtn) {
      downloadAllBtn.addEventListener('click', async () => {
        if (convertedImages.length === 0) return;
        try {
          const zipName = `${MobileUtils.getBaseName(currentFile.name)}_images.zip`;
          const zipRes = await MobileZipEngine.bundleBlobsAsZip(convertedImages, zipName);
          MobileUtils.downloadBlob(zipRes.blob, zipRes.filename);
        } catch (e) {
          MobileUtils.showToast('Failed to create ZIP', 'error');
        }
      });
    }

    if (shareAllBtn) {
      shareAllBtn.addEventListener('click', async () => {
        if (convertedImages.length === 0) return;
        try {
          const zipName = `${MobileUtils.getBaseName(currentFile.name)}_images.zip`;
          const zipRes = await MobileZipEngine.bundleBlobsAsZip(convertedImages, zipName);
          MobileUtils.shareBlob(zipRes.blob, zipRes.filename, 'Extracted Pages (ZIP)');
        } catch (e) {
          MobileUtils.showToast('Failed to share ZIP', 'error');
        }
      });
    }

    function resetPdfToImages() {
      currentFile = null;
      convertedImages.forEach(img => {
        if (img.previewUrl) MobileUtils.revokeUrl(img.previewUrl);
      });
      convertedImages = [];
      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (fileSizeEl) fileSizeEl.textContent = '';
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = (format === 'image/jpeg' ? 'Convert to JPG' : 'Convert to PNG');
      }
      if (progressWrap) progressWrap.classList.add('hidden');
      if (progressBar) progressBar.style.width = '0%';
      if (progressText) progressText.textContent = 'Rendering...';
      if (resultBox) resultBox.classList.add('hidden');
      if (galleryEl) galleryEl.innerHTML = '';
    }

    registerToolReset(toolId, resetPdfToImages);
  }

  function initPdfToJpg() {
    initPdfToImagesTool('pdf-to-jpg', 'image/jpeg');
  }

  function initPdfToPng() {
    initPdfToImagesTool('pdf-to-png', 'image/png');
  }

  function initSimpleImageConverter(toolId, targetFormat, targetExt) {
    const input = document.getElementById(`input-${toolId}`);
    const box = document.getElementById(`upload-${toolId}`);
    const changeBtn = document.getElementById(`change-${toolId}`);
    const selectedSec = document.getElementById(`selected-${toolId}`);
    const fileNameEl = document.getElementById(`name-${toolId}`);
    const fileSizeEl = document.getElementById(`size-${toolId}`);
    const actionBtn = document.getElementById(`btn-${toolId}`);
    const resultBox = document.getElementById(`result-${toolId}`);
    const previewImg = document.getElementById(`preview-${toolId}`);
    const downloadBtn = document.getElementById(`dl-${toolId}`);
    const shareBtn = document.getElementById(`share-${toolId}`);

    let currentFile = null;
    let convertedResult = null;

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files[0]) {
          MobileUtils.triggerHaptic('light');
          currentFile = input.files[0];
          fileNameEl.textContent = currentFile.name;
          fileSizeEl.textContent = MobileUtils.formatBytes(currentFile.size);
          box.classList.add('hidden');
          selectedSec.classList.remove('hidden');
          resultBox.classList.add('hidden');
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Converting...';

        try {
          convertedResult = await MobileImageEngine.convertImage(currentFile, targetFormat, 0.95);
          previewImg.src = convertedResult.previewUrl;
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast(`Converted to ${targetExt.toUpperCase()}!`, 'success');
        } catch (err) {
          MobileUtils.showToast(err.message || 'Conversion failed', 'error');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = `Convert to ${targetExt.toUpperCase()}`;
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (convertedResult && convertedResult.blob) {
          MobileUtils.downloadBlob(convertedResult.blob, convertedResult.filename);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (convertedResult && convertedResult.blob) {
          MobileUtils.shareBlob(convertedResult.blob, convertedResult.filename, `Converted ${targetExt.toUpperCase()}`);
        }
      });
    }

    function resetSimpleImageConverter() {
      currentFile = null;
      if (convertedResult && convertedResult.previewUrl) {
        MobileUtils.revokeUrl(convertedResult.previewUrl);
      }
      convertedResult = null;
      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (fileSizeEl) fileSizeEl.textContent = '';
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = `Convert to ${targetExt.toUpperCase()}`;
      }
      if (resultBox) resultBox.classList.add('hidden');
      if (previewImg) previewImg.removeAttribute('src');
    }

    registerToolReset(toolId, resetSimpleImageConverter);
  }

  function initJpgToPng() {
    initSimpleImageConverter('jpg-to-png', 'image/png', 'PNG');
  }

  function initPngToJpg() {
    initSimpleImageConverter('png-to-jpg', 'image/jpeg', 'JPG');
  }

  function initImageResizer() {
    const input = document.getElementById('input-image-resizer');
    const box = document.getElementById('upload-image-resizer');
    const changeBtn = document.getElementById('change-image-resizer');
    const selectedSec = document.getElementById('selected-image-resizer');
    const fileNameEl = document.getElementById('name-image-resizer');
    const originalDimsEl = document.getElementById('dims-image-resizer');
    const touchBox = document.getElementById('box-touch-resizer');
    const imageWrapper = document.getElementById('wrapper-touch-image');
    const touchThumb = document.getElementById('thumb-touch-resizer');
    const touchHandle = document.getElementById('handle-touch-resizer');
    const badgePct = document.getElementById('badge-pct-image-resizer');
    const slider = document.getElementById('slider-image-resizer');
    const valSlider = document.getElementById('val-slider-image-resizer');
    const presetBtns = document.querySelectorAll('.touch-preset-btn');
    const lockRatioCheck = document.getElementById('lock-ratio-image-resizer');
    const widthInput = document.getElementById('width-image-resizer');
    const heightInput = document.getElementById('height-image-resizer');
    const actionBtn = document.getElementById('btn-image-resizer');
    const resultBox = document.getElementById('result-image-resizer');
    const previewImg = document.getElementById('preview-image-resizer');
    const resultDimsEl = document.getElementById('result-dims-image-resizer');
    const downloadBtn = document.getElementById('dl-image-resizer');
    const shareBtn = document.getElementById('share-image-resizer');
    const resizerMagnifier = document.getElementById('mobile-resizer-magnifier');
    const resizerMagCanvas = document.getElementById('mobile-resizer-magnifier-canvas');

    let currentFile = null;
    let resizerImgObj = null;
    let originalWidth = 0;
    let originalHeight = 0;
    let currentScalePct = 100;
    let resizedResult = null;

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    function renderResizerMagnifier(touchClientX, touchClientY) {
      if (!resizerMagnifier || !resizerMagCanvas || !resizerImgObj || !touchBox || !touchThumb) return;
      resizerMagnifier.classList.remove('hidden');

      const boxRect = touchBox.getBoundingClientRect();
      const magW = resizerMagCanvas.width;
      const magH = resizerMagCanvas.height;
      const ctx = resizerMagCanvas.getContext('2d');

      const relX = touchClientX - boxRect.left;
      if (relX > boxRect.width / 2) {
        resizerMagnifier.style.right = 'auto';
        resizerMagnifier.style.left = '10px';
        resizerMagnifier.style.top = '10px';
      } else {
        resizerMagnifier.style.left = 'auto';
        resizerMagnifier.style.right = '10px';
        resizerMagnifier.style.top = '10px';
      }

      ctx.clearRect(0, 0, magW, magH);

      const thumbRect = touchThumb.getBoundingClientRect();
      const focusXInThumb = Math.max(0, Math.min(thumbRect.width, touchClientX - thumbRect.left));
      const focusYInThumb = Math.max(0, Math.min(thumbRect.height, touchClientY - thumbRect.top));

      const normX = thumbRect.width > 0 ? (focusXInThumb / thumbRect.width) : 0.5;
      const normY = thumbRect.height > 0 ? (focusYInThumb / thumbRect.height) : 0.5;

      const srcCenterX = normX * (resizerImgObj.naturalWidth || resizerImgObj.width);
      const srcCenterY = normY * (resizerImgObj.naturalHeight || resizerImgObj.height);

      const zoom = 2.4;
      const srcCropW = magW / zoom;
      const srcCropH = magH / zoom;
      const srcX = srcCenterX - srcCropW / 2;
      const srcY = srcCenterY - srcCropH / 2;

      ctx.save();
      ctx.drawImage(
        resizerImgObj,
        srcX, srcY, srcCropW, srcCropH,
        0, 0, magW, magH
      );
      ctx.restore();
    }

    function updateDimensionsFromScale(scalePct) {
      currentScalePct = Math.max(10, Math.min(300, Math.round(scalePct)));
      const newW = Math.max(1, Math.round((originalWidth * currentScalePct) / 100));
      const newH = Math.max(1, Math.round((originalHeight * currentScalePct) / 100));

      if (widthInput) widthInput.value = newW;
      if (heightInput) heightInput.value = newH;
      if (slider) slider.value = currentScalePct;
      if (valSlider) valSlider.textContent = `${currentScalePct}%`;
      if (badgePct) badgePct.textContent = `${currentScalePct}% (${newW}×${newH}px)`;

      presetBtns.forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.scale, 10) === currentScalePct);
      });

      if (imageWrapper) {
        const visualScale = Math.min(1.5, Math.max(0.3, currentScalePct / 100));
        imageWrapper.style.transform = `scale(${visualScale})`;
        imageWrapper.style.transformOrigin = 'center center';
      }
    }

    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let startScale = 100;

    function onDragStart(clientX, clientY) {
      isDragging = true;
      startX = clientX;
      startY = clientY;
      startScale = currentScalePct;
      renderResizerMagnifier(clientX, clientY);
      MobileUtils.triggerHaptic('light');
    }

    function onDragMove(clientX, clientY) {
      if (!isDragging) return;
      const deltaX = clientX - startX;
      const deltaY = clientY - startY;
      const delta = (deltaX + deltaY) / 2;
      const sensitivity = 0.6;
      const newScale = Math.round(startScale + delta * sensitivity);
      updateDimensionsFromScale(newScale);
      renderResizerMagnifier(clientX, clientY);
    }

    function onDragEnd() {
      if (isDragging) {
        isDragging = false;
        if (resizerMagnifier) resizerMagnifier.classList.add('hidden');
        MobileUtils.triggerHaptic('light');
      }
    }

    if (touchHandle) {
      touchHandle.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches[0]) {
          onDragStart(e.touches[0].clientX, e.touches[0].clientY);
        }
        e.preventDefault();
      }, { passive: false });

      touchHandle.addEventListener('mousedown', (e) => {
        onDragStart(e.clientX, e.clientY);
        e.preventDefault();
      });
    }

    window.addEventListener('touchmove', (e) => {
      if (isDragging && e.touches && e.touches[0]) {
        onDragMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    window.addEventListener('mousemove', (e) => {
      if (isDragging) onDragMove(e.clientX, e.clientY);
    });

    window.addEventListener('touchend', onDragEnd);
    window.addEventListener('mouseup', onDragEnd);

    if (slider) {
      slider.addEventListener('input', () => {
        updateDimensionsFromScale(parseInt(slider.value, 10));
      });
    }

    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('selection');
        const scale = parseInt(btn.dataset.scale, 10);
        updateDimensionsFromScale(scale);
      });
    });

    if (lockRatioCheck) {
      lockRatioCheck.addEventListener('change', () => {
        if (lockRatioCheck.checked && originalWidth && originalHeight && widthInput && heightInput) {
          const w = parseInt(widthInput.value, 10) || originalWidth;
          heightInput.value = Math.max(1, Math.round((w * originalHeight) / originalWidth));
        }
      });
    }

    if (widthInput) {
      widthInput.addEventListener('input', () => {
        const w = parseInt(widthInput.value, 10) || 1;
        if (originalWidth) {
          const scale = (w / originalWidth) * 100;
          if (lockRatioCheck && lockRatioCheck.checked && heightInput) {
            heightInput.value = Math.max(1, Math.round((w * originalHeight) / originalWidth));
          }
          currentScalePct = Math.round(scale);
          if (slider) slider.value = currentScalePct;
          if (valSlider) valSlider.textContent = `${currentScalePct}%`;
          if (badgePct) badgePct.textContent = `${currentScalePct}%`;
        }
      });
    }

    if (heightInput) {
      heightInput.addEventListener('input', () => {
        const h = parseInt(heightInput.value, 10) || 1;
        if (originalHeight) {
          const scale = (h / originalHeight) * 100;
          if (lockRatioCheck && lockRatioCheck.checked && widthInput) {
            widthInput.value = Math.max(1, Math.round((originalWidth * h) / originalHeight));
          }
          currentScalePct = Math.round(scale);
          if (slider) slider.value = currentScalePct;
          if (valSlider) valSlider.textContent = `${currentScalePct}%`;
          if (badgePct) badgePct.textContent = `${currentScalePct}%`;
        }
      });
    }

    if (input) {
      input.addEventListener('change', async () => {
        if (input.files && input.files[0]) {
          MobileUtils.triggerHaptic('light');
          currentFile = input.files[0];
          fileNameEl.textContent = currentFile.name;
          const dataUrl = await MobileUtils.readFileAsDataURL(currentFile);
          const img = await MobileUtils.loadImageFromSrc(dataUrl);
          resizerImgObj = img;
          originalWidth = img.width;
          originalHeight = img.height;
          originalDimsEl.textContent = `${originalWidth} × ${originalHeight} px`;

          if (touchThumb) touchThumb.src = dataUrl;
          updateDimensionsFromScale(100);

          box.classList.add('hidden');
          selectedSec.classList.remove('hidden');
          resultBox.classList.add('hidden');
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Resizing...';

        try {
          const targetW = parseInt(widthInput.value, 10) || originalWidth;
          const targetH = parseInt(heightInput.value, 10) || originalHeight;
          resizedResult = await MobileImageEngine.resizeImage(currentFile, {
            width: targetW,
            height: targetH
          });

          resultDimsEl.textContent = `${resizedResult.width} × ${resizedResult.height} px (${MobileUtils.formatBytes(resizedResult.size)})`;
          previewImg.src = resizedResult.previewUrl;
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast('Image Resized!', 'success');
        } catch (err) {
          MobileUtils.showToast(err.message || 'Resize failed', 'error');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Resize & Save Image';
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (resizedResult && resizedResult.blob) {
          const ext = MobileUtils.getExtension(currentFile.name) || 'png';
          MobileUtils.downloadBlob(resizedResult.blob, `${MobileUtils.getBaseName(currentFile.name)}_resized.${ext}`);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (resizedResult && resizedResult.blob) {
          const ext = MobileUtils.getExtension(currentFile.name) || 'png';
          MobileUtils.shareBlob(resizedResult.blob, `${MobileUtils.getBaseName(currentFile.name)}_resized.${ext}`, 'Resized Image');
        }
      });
    }

    function resetImageResizer() {
      currentFile = null;
      resizerImgObj = null;
      originalWidth = 0;
      originalHeight = 0;
      currentScalePct = 100;
      if (resizedResult && resizedResult.previewUrl) {
        MobileUtils.revokeUrl(resizedResult.previewUrl);
      }
      resizedResult = null;
      isDragging = false;

      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (originalDimsEl) originalDimsEl.textContent = '';
      if (resultDimsEl) resultDimsEl.textContent = '';
      if (previewImg) previewImg.removeAttribute('src');
      if (touchThumb) touchThumb.removeAttribute('src');
      if (widthInput) widthInput.value = '';
      if (heightInput) heightInput.value = '';
      if (slider) slider.value = '100';
      if (valSlider) valSlider.textContent = '100%';
      if (badgePct) badgePct.textContent = '100%';
      if (lockRatioCheck) lockRatioCheck.checked = true;
      if (imageWrapper) {
        imageWrapper.style.transform = '';
        imageWrapper.style.transformOrigin = '';
      }
      if (resizerMagnifier) resizerMagnifier.classList.add('hidden');
      if (resizerMagCanvas) {
        const ctx = resizerMagCanvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, resizerMagCanvas.width, resizerMagCanvas.height);
      }
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = 'Resize & Save Image';
      }
      if (resultBox) resultBox.classList.add('hidden');
      presetBtns.forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.scale, 10) === 100);
      });
    }

    registerToolReset('image-resizer', resetImageResizer);
  }

  function initImageConverter() {
    const input = document.getElementById('input-image-converter');
    const box = document.getElementById('upload-image-converter');
    const changeBtn = document.getElementById('change-image-converter');
    const selectedSec = document.getElementById('selected-image-converter');
    const fileNameEl = document.getElementById('name-image-converter');
    const fileSizeEl = document.getElementById('size-image-converter');
    const formatSelect = document.getElementById('format-image-converter');
    const svgModeGroup = document.getElementById('svg-mode-group-image-converter');
    const svgModeSelect = document.getElementById('svg-mode-image-converter');
    const actionBtn = document.getElementById('btn-image-converter');
    const resultBox = document.getElementById('result-image-converter');
    const previewImg = document.getElementById('preview-image-converter');
    const downloadBtn = document.getElementById('dl-image-converter');
    const shareBtn = document.getElementById('share-image-converter');

    let currentFile = null;
    let convertedResult = null;

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    function syncSvgModeVisibility() {
      if (!svgModeGroup || !formatSelect) return;
      svgModeGroup.classList.toggle('hidden', formatSelect.value !== 'image/svg+xml');
    }

    if (formatSelect) {
      formatSelect.addEventListener('change', syncSvgModeVisibility);
    }

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files[0]) {
          MobileUtils.triggerHaptic('light');
          currentFile = input.files[0];
          fileNameEl.textContent = currentFile.name;
          fileSizeEl.textContent = MobileUtils.formatBytes(currentFile.size);
          box.classList.add('hidden');
          selectedSec.classList.remove('hidden');
          resultBox.classList.add('hidden');
          syncSvgModeVisibility();
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Converting...';

        try {
          const targetFmt = formatSelect ? formatSelect.value : 'image/png';
          const svgMode = svgModeSelect ? svgModeSelect.value : 'embed';
          convertedResult = await MobileImageEngine.convertImage(currentFile, targetFmt, 0.92, { svgMode });
          previewImg.src = convertedResult.previewUrl;
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast('Converted successfully!', 'success');
        } catch (err) {
          MobileUtils.showToast(err.message || 'Conversion failed', 'error');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Convert Image';
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (convertedResult && convertedResult.blob) {
          MobileUtils.downloadBlob(convertedResult.blob, convertedResult.filename, convertedResult.blob.type);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (convertedResult && convertedResult.blob) {
          MobileUtils.shareBlob(convertedResult.blob, convertedResult.filename, 'Converted Image');
        }
      });
    }

    function resetImageConverter() {
      currentFile = null;
      if (convertedResult && convertedResult.previewUrl) {
        MobileUtils.revokeUrl(convertedResult.previewUrl);
      }
      convertedResult = null;
      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (fileSizeEl) fileSizeEl.textContent = '';
      if (formatSelect) formatSelect.value = 'image/png';
      if (svgModeSelect) svgModeSelect.value = 'embed';
      if (svgModeGroup) svgModeGroup.classList.add('hidden');
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = 'Convert Image';
      }
      if (resultBox) resultBox.classList.add('hidden');
      if (previewImg) previewImg.removeAttribute('src');
    }

    registerToolReset('image-converter', resetImageConverter);
  }

  function initPdfMerger() {
    const input = document.getElementById('input-pdf-merger');
    const triggerBtn = document.getElementById('btn-trigger-pdf-merger');
    const listEl = document.getElementById('list-pdf-merger');
    const actionBtn = document.getElementById('btn-pdf-merger');
    const resultBox = document.getElementById('result-pdf-merger');
    const resultInfo = document.getElementById('info-pdf-merger');
    const downloadBtn = document.getElementById('dl-pdf-merger');
    const shareBtn = document.getElementById('share-pdf-merger');

    let pdfFiles = [];
    let mergedResult = null;

    bindFileTrigger(triggerBtn, input);

    function renderList() {
      if (!listEl) return;
      if (pdfFiles.length === 0) {
        listEl.innerHTML = '<div class="mobile-empty-hint" style="color: var(--text-muted); font-size: 0.84rem; text-align: center; padding: 20px 0;">Add at least 2 PDF files to combine them.</div>';
        if (actionBtn) actionBtn.disabled = true;
        return;
      }

      if (actionBtn) actionBtn.disabled = pdfFiles.length < 2;

      listEl.innerHTML = pdfFiles.map((file, idx) => `
        <div class="mobile-reorder-item">
          <div class="reorder-icon">📄</div>
          <div class="reorder-info">
            <div class="reorder-name">${idx + 1}. ${file.name}</div>
            <div class="reorder-size">${MobileUtils.formatBytes(file.size)}</div>
          </div>
          <div class="reorder-actions">
            <button type="button" class="btn-icon btn-move-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="Move Up">↑</button>
            <button type="button" class="btn-icon btn-move-down" data-idx="${idx}" ${idx === pdfFiles.length - 1 ? 'disabled' : ''} aria-label="Move Down">↓</button>
            <button type="button" class="btn-icon btn-remove" data-idx="${idx}" aria-label="Remove">✕</button>
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('.btn-move-up').forEach(b => {
        b.addEventListener('click', () => {
          MobileUtils.triggerHaptic('light');
          const idx = parseInt(b.dataset.idx, 10);
          if (idx > 0) {
            const tmp = pdfFiles[idx];
            pdfFiles[idx] = pdfFiles[idx - 1];
            pdfFiles[idx - 1] = tmp;
            renderList();
          }
        });
      });

      listEl.querySelectorAll('.btn-move-down').forEach(b => {
        b.addEventListener('click', () => {
          MobileUtils.triggerHaptic('light');
          const idx = parseInt(b.dataset.idx, 10);
          if (idx < pdfFiles.length - 1) {
            const tmp = pdfFiles[idx];
            pdfFiles[idx] = pdfFiles[idx + 1];
            pdfFiles[idx + 1] = tmp;
            renderList();
          }
        });
      });

      listEl.querySelectorAll('.btn-remove').forEach(b => {
        b.addEventListener('click', () => {
          MobileUtils.triggerHaptic('light');
          const idx = parseInt(b.dataset.idx, 10);
          pdfFiles.splice(idx, 1);
          renderList();
        });
      });
    }

    async function addPdfFiles(added) {
      if (!added || added.length === 0) return;
      MobileUtils.triggerHaptic('light');
      added.forEach(f => pdfFiles.push(f));
      renderList();
      for (const f of added) {
        await preflightPdfFile(f);
      }
    }

    registerToolOpener('pdf-merger', (files) => addPdfFiles(files));

    if (input) {
      input.addEventListener('change', async () => {
        if (input.files && input.files.length > 0) {
          const added = Array.from(input.files);
          input.value = '';
          await addPdfFiles(added);
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (pdfFiles.length < 2) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Merging PDFs...';

        try {
          mergedResult = await MobilePdfEngine.mergePdfs(pdfFiles);
          resultInfo.textContent = `Merged ${pdfFiles.length} files (${mergedResult.pageCount} pages, ${MobileUtils.formatBytes(mergedResult.size)})`;
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast('PDFs merged successfully!', 'success');
        } catch (err) {
          handlePdfToolError(err, 'Merge failed');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Merge PDFs';
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (mergedResult && mergedResult.blob) {
          MobileUtils.downloadBlob(mergedResult.blob, mergedResult.filename);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (mergedResult && mergedResult.blob) {
          MobileUtils.shareBlob(mergedResult.blob, mergedResult.filename, 'Merged PDF');
        }
      });
    }

    function resetPdfMerger() {
      pdfFiles = [];
      mergedResult = null;
      if (input) input.value = '';
      renderList();
      if (actionBtn) {
        actionBtn.disabled = true;
        actionBtn.textContent = 'Merge PDFs';
      }
      if (resultBox) resultBox.classList.add('hidden');
      if (resultInfo) resultInfo.textContent = '';
    }

    registerToolReset('pdf-merger', resetPdfMerger);
  }

  function initPdfSplitter() {
    const input = document.getElementById('input-pdf-splitter');
    const box = document.getElementById('upload-pdf-splitter');
    const changeBtn = document.getElementById('change-pdf-splitter');
    const selectedSec = document.getElementById('selected-pdf-splitter');
    const fileNameEl = document.getElementById('name-pdf-splitter');
    const fileSizeEl = document.getElementById('size-pdf-splitter');
    const rangeInput = document.getElementById('range-pdf-splitter');
    const actionBtn = document.getElementById('btn-pdf-splitter');
    const resultBox = document.getElementById('result-pdf-splitter');
    const downloadBtn = document.getElementById('dl-pdf-splitter');
    const shareBtn = document.getElementById('share-pdf-splitter');

    let currentFile = null;
    let splitResult = null;

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    function loadSelectedFile(file) {
      if (!file) return;
      MobileUtils.triggerHaptic('light');
      currentFile = file;
      fileNameEl.textContent = currentFile.name;
      fileSizeEl.textContent = MobileUtils.formatBytes(currentFile.size);
      box.classList.add('hidden');
      selectedSec.classList.remove('hidden');
      resultBox.classList.add('hidden');
      preflightPdfFile(currentFile);
    }

    registerToolOpener('pdf-splitter', (files) => files[0] && loadSelectedFile(files[0]));

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files[0]) {
          loadSelectedFile(input.files[0]);
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Splitting...';

        try {
          const rangeStr = rangeInput ? rangeInput.value : '';
          splitResult = await MobilePdfEngine.splitPdf(currentFile, 'ranges', rangeStr);
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast(`Extracted ${splitResult.pageCount} pages!`, 'success');
        } catch (err) {
          handlePdfToolError(err, 'Split failed');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Split PDF';
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (splitResult && splitResult.blob) {
          MobileUtils.downloadBlob(splitResult.blob, splitResult.filename);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (splitResult && splitResult.blob) {
          MobileUtils.shareBlob(splitResult.blob, splitResult.filename, 'Split PDF');
        }
      });
    }

    function resetPdfSplitter() {
      currentFile = null;
      splitResult = null;
      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (fileSizeEl) fileSizeEl.textContent = '';
      if (rangeInput) rangeInput.value = '';
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = 'Split PDF';
      }
      if (resultBox) resultBox.classList.add('hidden');
    }

    registerToolReset('pdf-splitter', resetPdfSplitter);
  }

  function initPdfPageExtractor() {
    const input = document.getElementById('input-pdf-page-extractor');
    const box = document.getElementById('upload-pdf-page-extractor');
    const selectedSec = document.getElementById('selected-pdf-page-extractor');
    const thumbGrid = document.getElementById('thumbs-pdf-page-extractor');
    const selectAllBtn = document.getElementById('all-pdf-page-extractor');
    const actionBtn = document.getElementById('btn-pdf-page-extractor');
    const resultBox = document.getElementById('result-pdf-page-extractor');
    const downloadBtn = document.getElementById('dl-pdf-page-extractor');
    const shareBtn = document.getElementById('share-pdf-page-extractor');

    let currentFile = null;
    let selectedIndices = new Set();
    let extractedResult = null;

    bindFileTrigger(box, input);

    async function renderExtractorThumbnails() {
      if (!thumbGrid || !currentFile) return;
      thumbGrid.innerHTML = '<div class="mobile-loading">Loading page thumbnails...</div>';
      try {
        const thumbs = await MobilePdfEngine.loadPdfThumbnails(currentFile);
        thumbGrid.innerHTML = thumbs.map((t, idx) => `
          <div class="mobile-thumb-card" data-idx="${idx}">
            <img src="${t.dataUrl}" alt="Page ${t.pageNumber}" />
            <div class="thumb-badge">${t.pageNumber}</div>
          </div>
        `).join('');

        thumbGrid.querySelectorAll('.mobile-thumb-card').forEach(card => {
          card.addEventListener('click', () => {
            MobileUtils.triggerHaptic('light');
            const idx = parseInt(card.dataset.idx, 10);
            if (selectedIndices.has(idx)) {
              selectedIndices.delete(idx);
              card.classList.remove('selected');
            } else {
              selectedIndices.add(idx);
              card.classList.add('selected');
            }
            if (actionBtn) {
              actionBtn.disabled = selectedIndices.size === 0;
              actionBtn.textContent = `Extract (${selectedIndices.size}) Pages`;
            }
          });
        });
      } catch (e) {
        if (MobileUtils.isPasswordCancelledError && MobileUtils.isPasswordCancelledError(e)) {
          thumbGrid.innerHTML = `
            <div class="mobile-error" style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px;text-align:center;">
              <span>This PDF is password protected.</span>
              <button type="button" class="btn btn-primary btn-sm" id="btn-retry-unlock-extractor">Enter Password to Open</button>
            </div>`;
          const retryBtn = document.getElementById('btn-retry-unlock-extractor');
          if (retryBtn) {
            retryBtn.addEventListener('click', () => renderExtractorThumbnails());
          }
        } else {
          thumbGrid.innerHTML = '<div class="mobile-error">Failed to load thumbnails.</div>';
        }
      }
    }

    async function loadSelectedFile(file) {
      if (!file) return;
      MobileUtils.triggerHaptic('light');
      currentFile = file;
      selectedIndices.clear();
      box.classList.add('hidden');
      selectedSec.classList.remove('hidden');
      resultBox.classList.add('hidden');
      await renderExtractorThumbnails();
    }

    registerToolOpener('pdf-page-extractor', (files) => files[0] && loadSelectedFile(files[0]));

    if (input) {
      input.addEventListener('change', async () => {
        if (input.files && input.files[0]) {
          await loadSelectedFile(input.files[0]);
        }
      });
    }

    if (selectAllBtn) {
      selectAllBtn.addEventListener('click', () => {
        MobileUtils.triggerHaptic('light');
        const cards = thumbGrid.querySelectorAll('.mobile-thumb-card');
        const shouldSelectAll = selectedIndices.size < cards.length;
        selectedIndices.clear();
        cards.forEach(c => {
          const idx = parseInt(c.dataset.idx, 10);
          if (shouldSelectAll) {
            selectedIndices.add(idx);
            c.classList.add('selected');
          } else {
            c.classList.remove('selected');
          }
        });
        if (actionBtn) {
          actionBtn.disabled = selectedIndices.size === 0;
          actionBtn.textContent = selectedIndices.size > 0 ? `Extract (${selectedIndices.size}) Pages` : 'Extract Pages';
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (!currentFile || selectedIndices.size === 0) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Extracting...';

        try {
          const sortedIndices = Array.from(selectedIndices).sort((a, b) => a - b);
          extractedResult = await MobilePdfEngine.extractPages(currentFile, sortedIndices);
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast(`Extracted ${extractedResult.pageCount} pages into PDF!`, 'success');
        } catch (err) {
          handlePdfToolError(err, 'Extraction failed');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = `Extract (${selectedIndices.size}) Pages`;
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (extractedResult && extractedResult.blob) {
          MobileUtils.downloadBlob(extractedResult.blob, extractedResult.filename);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (extractedResult && extractedResult.blob) {
          MobileUtils.shareBlob(extractedResult.blob, extractedResult.filename, 'Extracted PDF Pages');
        }
      });
    }

    function resetPdfPageExtractor() {
      currentFile = null;
      selectedIndices.clear();
      extractedResult = null;
      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (fileSizeEl) fileSizeEl.textContent = '';
      if (thumbGrid) thumbGrid.innerHTML = '';
      if (actionBtn) {
        actionBtn.disabled = true;
        actionBtn.textContent = 'Extract Pages';
      }
      if (resultBox) resultBox.classList.add('hidden');
    }

    registerToolReset('pdf-page-extractor', resetPdfPageExtractor);
  }

  function initZipCreator() {
    const input = document.getElementById('input-zip-creator');
    const folderInput = document.getElementById('input-folder-zip-creator');
    const addFilesBtn = document.getElementById('add-files-zip-creator');
    const addFolderBtn = document.getElementById('add-folder-zip-creator');
    const listEl = document.getElementById('list-zip-creator');
    const zipNameInput = document.getElementById('name-input-zip-creator');
    const actionBtn = document.getElementById('btn-zip-creator');
    const resultBox = document.getElementById('result-zip-creator');
    const downloadBtn = document.getElementById('dl-zip-creator');
    const shareBtn = document.getElementById('share-zip-creator');

    let fileItems = [];
    let generatedZip = null;

    bindFileTrigger(addFilesBtn, input);
    bindFileTrigger(addFolderBtn, folderInput);

    function renderList() {
      if (!listEl) return;
      if (fileItems.length === 0) {
        listEl.innerHTML = '<div class="mobile-empty-hint" style="color: var(--text-muted); font-size: 0.84rem; text-align: center; padding: 20px 0;">Add files or a folder to package into a ZIP.</div>';
        if (actionBtn) actionBtn.disabled = true;
        return;
      }

      if (actionBtn) actionBtn.disabled = false;

      listEl.innerHTML = fileItems.map((item, idx) => `
        <div class="mobile-reorder-item">
          <div class="reorder-icon">📁</div>
          <div class="reorder-info">
            <div class="reorder-name">${item.path}</div>
            <div class="reorder-size">${MobileUtils.formatBytes(item.file.size)}</div>
          </div>
          <div class="reorder-actions">
            <button type="button" class="btn-icon btn-remove" data-idx="${idx}" aria-label="Remove">✕</button>
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('.btn-remove').forEach(b => {
        b.addEventListener('click', () => {
          MobileUtils.triggerHaptic('light');
          const idx = parseInt(b.dataset.idx, 10);
          fileItems.splice(idx, 1);
          renderList();
        });
      });
    }

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files.length > 0) {
          MobileUtils.triggerHaptic('light');
          Array.from(input.files).forEach(f => {
            fileItems.push({ file: f, path: f.name });
          });
          renderList();
          input.value = '';
        }
      });
    }

    if (folderInput) {
      folderInput.addEventListener('change', () => {
        if (folderInput.files && folderInput.files.length > 0) {
          MobileUtils.triggerHaptic('light');
          Array.from(folderInput.files).forEach(f => {
            fileItems.push({ file: f, path: f.webkitRelativePath || f.name });
          });
          renderList();
          folderInput.value = '';
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (fileItems.length === 0) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Creating ZIP...';

        try {
          const zipName = (zipNameInput && zipNameInput.value.trim()) || 'archive.zip';
          generatedZip = await MobileZipEngine.createZip(fileItems, zipName);
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast(`ZIP created with ${fileItems.length} files!`, 'success');
        } catch (err) {
          MobileUtils.showToast(err.message || 'ZIP creation failed', 'error');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Create ZIP Archive';
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (generatedZip && generatedZip.blob) {
          MobileUtils.downloadBlob(generatedZip.blob, generatedZip.filename);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (generatedZip && generatedZip.blob) {
          MobileUtils.shareBlob(generatedZip.blob, generatedZip.filename, 'Created ZIP Archive');
        }
      });
    }

    function resetZipCreator() {
      fileItems = [];
      generatedZip = null;
      if (input) input.value = '';
      if (folderInput) folderInput.value = '';
      renderList();
      if (zipNameInput) zipNameInput.value = 'archive.zip';
      if (actionBtn) {
        actionBtn.disabled = true;
        actionBtn.textContent = 'Create ZIP Archive';
      }
      if (resultBox) resultBox.classList.add('hidden');
    }

    registerToolReset('zip-creator', resetZipCreator);
  }

  function initZipExtractor() {
    const input = document.getElementById('input-zip-extractor');
    const box = document.getElementById('upload-zip-extractor');
    const changeBtn = document.getElementById('change-zip-extractor');
    const selectedSec = document.getElementById('selected-zip-extractor');
    const fileNameEl = document.getElementById('name-zip-extractor');
    const entriesList = document.getElementById('list-zip-extractor');

    let currentZipData = null;

    bindFileTrigger(box, input);
    bindFileTrigger(changeBtn, input);

    if (input) {
      input.addEventListener('change', async () => {
        if (input.files && input.files[0]) {
          MobileUtils.triggerHaptic('light');
          const file = input.files[0];
          fileNameEl.textContent = `${file.name} (${MobileUtils.formatBytes(file.size)})`;
          box.classList.add('hidden');
          selectedSec.classList.remove('hidden');
          entriesList.innerHTML = '<div class="mobile-loading">Reading ZIP contents...</div>';

          try {
            currentZipData = await MobileZipEngine.readZip(file);
            entriesList.innerHTML = currentZipData.entries.map((e, idx) => `
              <div class="mobile-reorder-item">
                <div class="reorder-icon">${e.isDir ? '📁' : '📄'}</div>
                <div class="reorder-info">
                  <div class="reorder-name">${e.path}</div>
                  <div class="reorder-size">${e.isDir ? 'Folder' : 'File'}</div>
                </div>
                <div class="reorder-actions">
                  ${!e.isDir ? `<button type="button" class="btn btn-xs btn-secondary btn-dl-entry" data-idx="${idx}">Download</button>` : ''}
                </div>
              </div>
            `).join('');

            entriesList.querySelectorAll('.btn-dl-entry').forEach(b => {
              b.addEventListener('click', async () => {
                MobileUtils.triggerHaptic('light');
                const idx = parseInt(b.dataset.idx, 10);
                const entryObj = currentZipData.entries[idx];
                if (entryObj && !entryObj.isDir) {
                  const fileRes = await MobileZipEngine.extractSingleFile(entryObj.entry);
                  if (fileRes) MobileUtils.downloadBlob(fileRes.blob, fileRes.filename);
                }
              });
            });

            MobileUtils.triggerHaptic('success');
            MobileUtils.showToast(`Found ${currentZipData.fileCount} files in archive!`, 'success');
          } catch (err) {
            entriesList.innerHTML = '<div class="mobile-error">Failed to read ZIP file.</div>';
            MobileUtils.showToast('Invalid ZIP file', 'error');
          }
        }
      });
    }

    function resetZipExtractor() {
      currentZipData = null;
      if (input) input.value = '';
      if (box) box.classList.remove('hidden');
      if (selectedSec) selectedSec.classList.add('hidden');
      if (fileNameEl) fileNameEl.textContent = '';
      if (entriesList) entriesList.innerHTML = '';
    }

    registerToolReset('zip-extractor', resetZipExtractor);
  }

  function initDownloadAllZip() {
    const input = document.getElementById('input-download-all-zip');
    const triggerBtn = document.getElementById('btn-trigger-download-all-zip');
    const listEl = document.getElementById('list-download-all-zip');
    const zipNameInput = document.getElementById('name-download-all-zip');
    const actionBtn = document.getElementById('btn-download-all-zip');
    const resultBox = document.getElementById('result-download-all-zip');
    const downloadBtn = document.getElementById('dl-download-all-zip');
    const shareBtn = document.getElementById('share-download-all-zip');

    let filesList = [];
    let packagedZip = null;

    bindFileTrigger(triggerBtn, input);

    function renderList() {
      if (!listEl) return;
      if (filesList.length === 0) {
        listEl.innerHTML = '<div class="mobile-empty-hint" style="color: var(--text-muted); font-size: 0.84rem; text-align: center; padding: 20px 0;">Select any files you wish to compress into one ZIP download.</div>';
        if (actionBtn) actionBtn.disabled = true;
        return;
      }

      if (actionBtn) actionBtn.disabled = false;

      listEl.innerHTML = filesList.map((f, idx) => `
        <div class="mobile-reorder-item">
          <div class="reorder-icon">📦</div>
          <div class="reorder-info">
            <div class="reorder-name">${f.name}</div>
            <div class="reorder-size">${MobileUtils.formatBytes(f.size)}</div>
          </div>
          <div class="reorder-actions">
            <button type="button" class="btn-icon btn-remove" data-idx="${idx}" aria-label="Remove">✕</button>
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('.btn-remove').forEach(b => {
        b.addEventListener('click', () => {
          MobileUtils.triggerHaptic('light');
          const idx = parseInt(b.dataset.idx, 10);
          filesList.splice(idx, 1);
          renderList();
        });
      });
    }

    if (input) {
      input.addEventListener('change', () => {
        if (input.files && input.files.length > 0) {
          MobileUtils.triggerHaptic('light');
          Array.from(input.files).forEach(f => filesList.push(f));
          renderList();
          input.value = '';
        }
      });
    }

    if (actionBtn) {
      actionBtn.addEventListener('click', async () => {
        if (filesList.length === 0) return;
        MobileUtils.triggerHaptic('light');
        actionBtn.disabled = true;
        actionBtn.textContent = 'Packaging ZIP...';

        try {
          const zipName = (zipNameInput && zipNameInput.value.trim()) || 'bundle.zip';
          packagedZip = await MobileZipEngine.createZip(filesList, zipName);
          resultBox.classList.remove('hidden');
          MobileUtils.triggerHaptic('success');
          MobileUtils.showToast('Packaged into ZIP successfully!', 'success');
        } catch (err) {
          MobileUtils.showToast(err.message || 'ZIP packaging failed', 'error');
        } finally {
          actionBtn.disabled = false;
          actionBtn.textContent = 'Package & Download as ZIP';
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (packagedZip && packagedZip.blob) {
          MobileUtils.downloadBlob(packagedZip.blob, packagedZip.filename);
        }
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        if (packagedZip && packagedZip.blob) {
          MobileUtils.shareBlob(packagedZip.blob, packagedZip.filename, 'Packaged ZIP Archive');
        }
      });
    }

    function resetDownloadAllZip() {
      filesList = [];
      packagedZip = null;
      if (input) input.value = '';
      renderList();
      if (zipNameInput) zipNameInput.value = 'bundle.zip';
      if (actionBtn) {
        actionBtn.disabled = true;
        actionBtn.textContent = 'Package & Download as ZIP';
      }
      if (resultBox) resultBox.classList.add('hidden');
    }

    registerToolReset('download-all-zip', resetDownloadAllZip);
  }

  function initQrGenerator() {
    if (window.MobileQRCodeGenerator && typeof window.MobileQRCodeGenerator.init === 'function') {
      window.MobileQRCodeGenerator.init();
    }
    registerToolReset('qr-generator', () => {
      if (window.MobileQRCodeGenerator && typeof window.MobileQRCodeGenerator.reset === 'function') {
        window.MobileQRCodeGenerator.reset();
      }
    });
  }

  function handleAndroidBack() {

    const openModals = document.querySelectorAll('.mobile-modal-overlay:not(.hidden)');
    if (openModals.length > 0) {
      openModals.forEach(m => m.classList.add('hidden'));
      return true;
    }

    const fbModal = document.getElementById('mobile-feedback-modal');
    if (fbModal && !fbModal.classList.contains('hidden')) {
      const closeFbBtn = document.getElementById('mobile-fb-close-btn');
      if (closeFbBtn) closeFbBtn.click();
      else fbModal.classList.add('hidden');
      document.body.classList.remove('modal-open');
      return true;
    }

    const pwdModal = document.getElementById('mobile-pdf-password-modal');
    if (pwdModal && !pwdModal.classList.contains('hidden')) {
      const cancelPwdBtn = document.getElementById('mobile-pdf-pwd-cancel-btn');
      if (cancelPwdBtn) cancelPwdBtn.click();
      else pwdModal.classList.add('hidden');
      return true;
    }

    const openSheet = document.querySelector('.ff-sheet-backdrop:not(.hidden)');
    if (openSheet) {
      openSheet.classList.add('hidden');
      document.body.classList.remove('modal-open');
      return true;
    }

    if (isExitModalOpen()) {
      hideExitModal();
      return true;
    }

    const cropPanel = document.getElementById('panel-i2p-crop');
    if (cropPanel && !cropPanel.classList.contains('hidden')) {
      cropPanel.classList.add('hidden');
      return true;
    }

    const searchBar = document.getElementById('search-bar-pdf-viewer');
    if (searchBar && !searchBar.classList.contains('hidden')) {
      const closeSearch = document.getElementById('search-close-pdf-viewer');
      if (closeSearch) closeSearch.click();
      else searchBar.classList.add('hidden');
      return true;
    }

    if (currentToolId === 'pdf-viewer' && launchedFromExternalNativePdf) {
      resetState('pdf-viewer');
      launchedFromExternalNativePdf = false;
      currentToolId = null;
      if (window.AndroidBridge && typeof window.AndroidBridge.closeApp === 'function') {
        window.AndroidBridge.closeApp();
        return true;
      }
    }

    const hash = (window.location.hash || '').replace('#', '').trim();

    if (hash && hash !== 'home' && hash !== 'settings' && !['about', 'privacy', 'terms'].includes(hash)) {
      if (isAndroidApp()) {
        resetState(hash);
      } else {
        const activeToolView = document.getElementById(`tool-view-${hash}`);
        if (activeToolView) {
          const visibleResult = activeToolView.querySelector('.mobile-result-box:not(.hidden)');
          if (visibleResult) {
            visibleResult.classList.add('hidden');
            return true;
          }
        }
      }
      window.location.hash = '';
      return true;
    }

    if (['about', 'privacy', 'terms'].includes(hash)) {
      window.location.hash = '#settings';
      return true;
    }

    if (hash === 'settings') {
      window.location.hash = '';
      return true;
    }

    if (hash && hash !== 'home') {
      window.location.hash = '';
      return true;
    }

    if (!hash || hash === 'home') {
      const confirmExit = localStorage.getItem('fileforge_mobile_confirm_exit') !== 'false';
      if (confirmExit) {
        showExitModal();
        return true;
      }
      return false;
    }

    return false;
  }

  return {
    init,
    showHomeView,
    showToolView,
    showSettingsView,
    resetState,
    openToolWithFiles,
    handleNativeIncomingFiles,
    handleAndroidBack
  };
})();

if (typeof window !== 'undefined') {
  window.MobileApp = MobileApp;
}

document.addEventListener('DOMContentLoaded', () => {
  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.js';
  }
  MobileApp.init();
});
