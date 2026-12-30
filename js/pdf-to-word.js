const PDFToWord = (() => {
  'use strict';

  const MAX_RECOMMENDED_BYTES = 60 * 1024 * 1024;
  const MAX_CANVAS_DIM = 2400;
  const TEXT_PAGE_MIN_CHARS = 25;
  const MAX_HISTORY = 40;
  const HYBRID_MAX_OVERLAY_LINES = 85;
  const HYBRID_MIN_AVG_CONF = 30;
  const PT_TO_TWIP = 20;
  const PT_TO_PX = 96 / 72;

  let dom = {};
  let state = createInitialState();
  let libPromises = { docx: null, tesseract: null };

  function createInitialState() {
    return {
      file: null,
      pdfDoc: null,
      pageCount: 0,
      docType: null, // 'text' | 'scanned' | 'mixed'
      pageAnalysis: [],
      conversionMode: 'editable', // 'editable' | 'original' | 'hybrid'
      detectMode: 'auto', // 'auto' | 'ocr'
      ocrLang: 'eng',
      imageQuality: 2.0,
      pageRangeText: '',
      orientation: 'auto', // 'auto' | 'portrait' | 'landscape'
      preservePageBreaks: true,
      keepParagraphs: true,
      basicFormatting: true,
      isProcessing: false,
      cancelRequested: false,
      ocrWorker: null,
      ocrWorkerLang: null,
      pages: [], // [{ pageNum, source, originalText, text, headings, ptW, ptH, rotation, imageBytes, imageMime, previewUrl, canvasW, canvasH, overlayLines, avgConf, hybridFallback, fallbackReason }]
      warnings: [],
      viewMode: 'all',
      activePageIdx: 0,
      history: [],
      historyIndex: -1,
      applyingHistory: false,
      thumbUrl: null,
      initialized: false
    };
  }

  function init() {
    dom = {
      container: document.getElementById('tool-pdf-to-word'),
      emptyState: document.getElementById('p2w-empty-state'),
      dropzone: document.getElementById('p2w-dropzone'),
      fileInput: document.getElementById('p2w-file-input'),
      browseBtn: document.getElementById('p2w-browse-btn'),
      workspace: document.getElementById('p2w-workspace'),

      step1: document.getElementById('p2w-step-1'),
      step2: document.getElementById('p2w-step-2'),
      step3: document.getElementById('p2w-step-3'),
      step4: document.getElementById('p2w-step-4'),

      thumbImg: document.getElementById('p2w-thumb-img'),
      fileIconFallback: document.getElementById('p2w-file-icon-fallback'),
      fileName: document.getElementById('p2w-filename'),
      fileSize: document.getElementById('p2w-file-size'),
      filePages: document.getElementById('p2w-file-pages'),
      replaceBtn: document.getElementById('p2w-replace-btn'),
      removeBtn: document.getElementById('p2w-remove-btn'),

      cmodeEditable: document.getElementById('p2w-cmode-editable'),
      cmodeOriginal: document.getElementById('p2w-cmode-original'),
      cmodeHybrid: document.getElementById('p2w-cmode-hybrid'),

      errorBanner: document.getElementById('p2w-error-banner'),
      warningsBox: document.getElementById('p2w-warnings-box'),

      detectBadge: document.getElementById('p2w-detect-badge'),
      detectTitle: document.getElementById('p2w-detect-title'),
      detectDesc: document.getElementById('p2w-detect-desc'),

      ocrModeGroup: document.getElementById('p2w-ocr-mode-group'),
      ocrLangGroup: document.getElementById('p2w-ocr-lang-group'),
      imgQualityGroup: document.getElementById('p2w-img-quality-group'),
      structGroup: document.getElementById('p2w-struct-group'),
      modeCaveat: document.getElementById('p2w-mode-caveat'),

      modeAutoBtn: document.getElementById('p2w-mode-auto'),
      modeOcrBtn: document.getElementById('p2w-mode-ocr'),
      ocrLangSelect: document.getElementById('p2w-ocr-lang'),
      ocrLangNote: document.getElementById('p2w-ocr-lang-note'),
      imgQualitySelect: document.getElementById('p2w-img-quality'),
      pageRangeInput: document.getElementById('p2w-page-range'),
      orientationSelect: document.getElementById('p2w-orientation'),
      optPageBreaks: document.getElementById('p2w-opt-page-breaks'),
      optParagraphs: document.getElementById('p2w-opt-paragraphs'),
      optFormatting: document.getElementById('p2w-opt-formatting'),
      convertBtn: document.getElementById('p2w-convert-btn'),

      progressCard: document.getElementById('p2w-progress-card'),
      progressStatus: document.getElementById('p2w-progress-status'),
      progressPct: document.getElementById('p2w-progress-pct'),
      progressFill: document.getElementById('p2w-progress-fill'),
      progressDetail: document.getElementById('p2w-progress-detail'),
      cancelBtn: document.getElementById('p2w-cancel-btn'),

      emptyPreview: document.getElementById('p2w-empty-preview'),
      editorWrap: document.getElementById('p2w-editor-wrap'),
      visualPreview: document.getElementById('p2w-visual-preview'),
      visualImg: document.getElementById('p2w-visual-img'),
      visualCaption: document.getElementById('p2w-visual-caption'),
      textEditorSection: document.getElementById('p2w-text-editor-section'),

      viewAllBtn: document.getElementById('p2w-view-all-btn'),
      viewPageBtn: document.getElementById('p2w-view-page-btn'),
      prevPageBtn: document.getElementById('p2w-prev-page-btn'),
      nextPageBtn: document.getElementById('p2w-next-page-btn'),
      pageIndicator: document.getElementById('p2w-page-indicator'),
      pageSourceBadge: document.getElementById('p2w-page-source-badge'),
      textarea: document.getElementById('p2w-textarea'),

      undoBtn: document.getElementById('p2w-undo-btn'),
      redoBtn: document.getElementById('p2w-redo-btn'),
      selectAllBtn: document.getElementById('p2w-select-all-btn'),
      clearTextBtn: document.getElementById('p2w-clear-text-btn'),
      restoreBtn: document.getElementById('p2w-restore-btn'),

      statWords: document.getElementById('p2w-stat-words'),
      statChars: document.getElementById('p2w-stat-chars'),
      statPages: document.getElementById('p2w-stat-pages'),

      downloadDocxBtn: document.getElementById('p2w-download-docx-btn'),
      downloadTxtBtn: document.getElementById('p2w-download-txt-btn'),
      newDocBtn: document.getElementById('p2w-new-doc-btn')
    };

    if (!dom.container) return;
    bindEvents();
    state.initialized = true;
    syncSettingsUI();
  }

  function bindEvents() {
    if (dom.dropzone) {
      Utils.setupDropZone(dom.dropzone, handleFiles, ['.pdf', 'application/pdf']);
    }
    if (dom.browseBtn && dom.fileInput) {
      dom.browseBtn.addEventListener('click', () => dom.fileInput.click());
      dom.fileInput.addEventListener('change', (e) => {
        handleFiles(Array.from(e.target.files || []));
        dom.fileInput.value = '';
      });
    }
    if (dom.replaceBtn && dom.fileInput) {
      dom.replaceBtn.addEventListener('click', () => {
        if (!state.isProcessing) dom.fileInput.click();
      });
    }
    if (dom.removeBtn) dom.removeBtn.addEventListener('click', () => reset());
    if (dom.newDocBtn) dom.newDocBtn.addEventListener('click', () => reset());

    // 3 conversion mode cards
    [dom.cmodeEditable, dom.cmodeOriginal, dom.cmodeHybrid].forEach((btn) => {
      if (!btn) return;
      btn.addEventListener('click', () => {
        if (state.isProcessing) return;
        state.conversionMode = btn.dataset.cmode || 'editable';
        syncSettingsUI();
      });
    });

    if (dom.modeAutoBtn) dom.modeAutoBtn.addEventListener('click', () => { state.detectMode = 'auto'; syncSettingsUI(); });
    if (dom.modeOcrBtn) dom.modeOcrBtn.addEventListener('click', () => { state.detectMode = 'ocr'; syncSettingsUI(); });
    if (dom.ocrLangSelect) dom.ocrLangSelect.addEventListener('change', () => { state.ocrLang = dom.ocrLangSelect.value; syncSettingsUI(); });
    if (dom.imgQualitySelect) dom.imgQualitySelect.addEventListener('change', () => { state.imageQuality = parseFloat(dom.imgQualitySelect.value) || 2.0; });
    if (dom.pageRangeInput) dom.pageRangeInput.addEventListener('input', () => { state.pageRangeText = dom.pageRangeInput.value; });
    if (dom.orientationSelect) dom.orientationSelect.addEventListener('change', () => { state.orientation = dom.orientationSelect.value; });
    if (dom.optPageBreaks) dom.optPageBreaks.addEventListener('change', () => { state.preservePageBreaks = dom.optPageBreaks.checked; });
    if (dom.optParagraphs) dom.optParagraphs.addEventListener('change', () => { state.keepParagraphs = dom.optParagraphs.checked; });
    if (dom.optFormatting) dom.optFormatting.addEventListener('change', () => { state.basicFormatting = dom.optFormatting.checked; });

    if (dom.convertBtn) dom.convertBtn.addEventListener('click', startConversion);
    if (dom.cancelBtn) dom.cancelBtn.addEventListener('click', cancelProcessing);

    if (dom.viewAllBtn) dom.viewAllBtn.addEventListener('click', () => switchViewMode('all'));
    if (dom.viewPageBtn) dom.viewPageBtn.addEventListener('click', () => switchViewMode('page'));
    if (dom.prevPageBtn) dom.prevPageBtn.addEventListener('click', () => navigatePage(-1));
    if (dom.nextPageBtn) dom.nextPageBtn.addEventListener('click', () => navigatePage(1));

    if (dom.textarea) {
      let timer = null;
      dom.textarea.addEventListener('input', () => {
        if (state.applyingHistory) return;
        applyTextareaToState();
        updateEditorStats();
        clearTimeout(timer);
        timer = setTimeout(() => pushHistorySnapshot(), 250);
      });
    }
    if (dom.undoBtn) dom.undoBtn.addEventListener('click', undoEdit);
    if (dom.redoBtn) dom.redoBtn.addEventListener('click', redoEdit);
    if (dom.selectAllBtn) dom.selectAllBtn.addEventListener('click', () => { if (dom.textarea) { dom.textarea.focus(); dom.textarea.select(); } });
    if (dom.clearTextBtn) dom.clearTextBtn.addEventListener('click', clearEditorText);
    if (dom.restoreBtn) dom.restoreBtn.addEventListener('click', restoreOriginalText);

    if (dom.downloadDocxBtn) dom.downloadDocxBtn.addEventListener('click', () => downloadDocx());
    if (dom.downloadTxtBtn) dom.downloadTxtBtn.addEventListener('click', () => downloadTxt());
  }

  function syncSettingsUI() {
    const mode = state.conversionMode;
    [
      [dom.cmodeEditable, 'editable'],
      [dom.cmodeOriginal, 'original'],
      [dom.cmodeHybrid, 'hybrid']
    ].forEach(([el, key]) => {
      if (!el) return;
      const active = mode === key;
      el.classList.toggle('active', active);
      el.setAttribute('aria-checked', active ? 'true' : 'false');
    });

    if (dom.modeAutoBtn) dom.modeAutoBtn.classList.toggle('active', state.detectMode === 'auto');
    if (dom.modeOcrBtn) dom.modeOcrBtn.classList.toggle('active', state.detectMode === 'ocr');

    const showOcr = mode !== 'original';
    const showImgQuality = mode !== 'editable';
    const showStruct = mode === 'editable';

    if (dom.ocrModeGroup) dom.ocrModeGroup.classList.toggle('hidden', !showOcr);
    if (dom.ocrLangGroup) dom.ocrLangGroup.classList.toggle('hidden', !showOcr);
    if (dom.imgQualityGroup) dom.imgQualityGroup.classList.toggle('hidden', !showImgQuality);
    if (dom.structGroup) dom.structGroup.classList.toggle('hidden', !showStruct);

    if (dom.ocrLangNote && showOcr) {
      const lbl = state.ocrLang === 'ben' ? 'Bengali' : state.ocrLang === 'hin' ? 'Hindi' : 'English';
      const needOcr = state.detectMode === 'ocr' || state.docType === 'scanned' || state.docType === 'mixed' || mode === 'hybrid';
      dom.ocrLangNote.textContent = needOcr
        ? `Local ${lbl} OCR data hosted in browser (no uploads). First run caches data locally.`
        : 'Selectable text pages are extracted directly without OCR unless you pick Force OCR.';
    }

    if (dom.modeCaveat) {
      if (mode === 'editable') {
        dom.modeCaveat.textContent = 'Editable Word creates real editable paragraphs and headings. Complex multi-column PDF layouts may shift slightly.';
      } else if (mode === 'original') {
        dom.modeCaveat.textContent = 'Original Layout embeds each PDF page as a sharp full-page image to preserve visual appearance. Text inside the image is NOT directly editable.';
      } else {
        dom.modeCaveat.textContent = 'Hybrid Word (Experimental) keeps the page image behind OCR-positioned text. Pages with complex/rotated layouts automatically fall back to image + companion editable text page.';
      }
    }

    if (dom.convertBtn) {
      if (state.isProcessing) {
        dom.convertBtn.disabled = true;
        dom.convertBtn.textContent = 'Converting...';
      } else {
        dom.convertBtn.disabled = !state.pdfDoc;
        dom.convertBtn.textContent = mode === 'original'
          ? 'Render Original Layout Pages'
          : mode === 'hybrid'
            ? 'Run Hybrid Conversion (OCR)'
            : 'Extract Editable Text';
      }
    }
  }

  function setStep(activeNum) {
    [dom.step1, dom.step2, dom.step3, dom.step4].forEach((el, idx) => {
      if (!el) return;
      const n = idx + 1;
      el.classList.toggle('active', n === activeNum);
      el.classList.toggle('done', n < activeNum);
    });
  }

  function showError(msg) {
    if (!dom.errorBanner) return;
    if (!msg) {
      dom.errorBanner.textContent = '';
      dom.errorBanner.classList.add('hidden');
      return;
    }
    dom.errorBanner.textContent = msg;
    dom.errorBanner.classList.remove('hidden');
  }

  function renderWarnings() {
    if (!dom.warningsBox) return;
    if (!state.warnings.length) {
      dom.warningsBox.textContent = '';
      dom.warningsBox.classList.add('hidden');
      return;
    }
    dom.warningsBox.textContent = state.warnings.join(' ');
    dom.warningsBox.classList.remove('hidden');
  }

  function showProgress(percent, status, detail) {
    if (dom.progressCard) dom.progressCard.classList.remove('hidden');
    if (typeof percent === 'number' && !Number.isNaN(percent)) {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      if (dom.progressFill) dom.progressFill.style.width = `${clamped}%`;
      if (dom.progressPct) dom.progressPct.textContent = `${clamped}%`;
    }
    if (dom.progressStatus && status) dom.progressStatus.textContent = status;
    if (dom.progressDetail && detail !== undefined) dom.progressDetail.textContent = detail;
  }

  function hideProgress() {
    if (dom.progressCard) dom.progressCard.classList.add('hidden');
  }

  function loadLocalScript(src, key, checkGlobal) {
    if (checkGlobal()) return Promise.resolve();
    if (libPromises[key]) return libPromises[key];
    const absSrc = new URL(src, window.location.href).href;
    libPromises[key] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = absSrc;
      s.async = true;
      s.onload = () => checkGlobal() ? resolve() : (libPromises[key] = null, reject(new Error(`Missing global export from ${src}`)));
      s.onerror = () => { libPromises[key] = null; reject(new Error(`Failed to load local library: ${src}`)); };
      document.head.appendChild(s);
    });
    return libPromises[key];
  }

  function ensureDocxLibrary() {
    return loadLocalScript('./vendor/docx.umd.js', 'docx', () => Boolean(window.docx && window.docx.Document));
  }

  function ensureTesseractLibrary() {
    return loadLocalScript('./vendor/tesseract/tesseract.min.js', 'tesseract', () => Boolean(window.Tesseract && window.Tesseract.createWorker));
  }

  function parsePageRange(input, total) {
    const raw = (input || '').trim();
    if (!raw) return Array.from({ length: total }, (_, i) => i + 1);
    const set = new Set();
    const parts = raw.split(',');
    for (const part of parts) {
      const t = part.trim();
      if (!t) continue;
      if (/^\d+$/.test(t)) {
        const n = parseInt(t, 10);
        if (n >= 1 && n <= total) set.add(n);
      } else if (/^(\d+)\s*-\s*(\d+)$/.test(t)) {
        const [, aStr, bStr] = t.match(/^(\d+)\s*-\s*(\d+)$/);
        let a = parseInt(aStr, 10);
        let b = parseInt(bStr, 10);
        if (a > b) { const tmp = a; a = b; b = tmp; }
        for (let n = Math.max(1, a); n <= Math.min(total, b); n++) set.add(n);
      } else {
        throw new Error(`Invalid page range "${t}". Use format like "1-3, 5".`);
      }
    }
    const list = Array.from(set).sort((a, b) => a - b);
    if (!list.length) throw new Error(`Page range produced no valid pages (document has ${total} pages).`);
    return list;
  }

  async function renderFirstPageThumbnail(pdfDoc) {
    try {
      const page = await pdfDoc.getPage(1);
      const vp = page.getViewport({ scale: 0.28 });
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(vp.width));
      c.height = Math.max(1, Math.round(vp.height));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.72));
      c.width = 0; c.height = 0;
      if (blob && dom.thumbImg) {
        if (state.thumbUrl) URL.revokeObjectURL(state.thumbUrl);
        state.thumbUrl = URL.createObjectURL(blob);
        dom.thumbImg.src = state.thumbUrl;
        dom.thumbImg.classList.remove('hidden');
        if (dom.fileIconFallback) dom.fileIconFallback.classList.add('hidden');
      }
    } catch (_) {
      // Keep fallback icon silently
    }
  }

  async function handleFiles(files) {
    if (!files || !files.length) return;
    if (state.isProcessing) {
      Utils.showToast('Wait for current conversion to finish or cancel it first.', 'warning');
      return;
    }

    const file = files[0];
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      Utils.showToast(`Invalid file "${file.name}". Please upload a valid PDF.`, 'warning');
      return;
    }
    if (file.size === 0) {
      Utils.showToast(`"${file.name}" is empty (0 bytes).`, 'error');
      return;
    }

    await cleanupResources();
    showError('');
    state.warnings = [];
    renderWarnings();

    dom.emptyState.classList.add('hidden');
    dom.workspace.classList.remove('hidden');
    if (dom.emptyPreview) dom.emptyPreview.classList.remove('hidden');
    if (dom.editorWrap) dom.editorWrap.classList.add('hidden');
    if (dom.thumbImg) dom.thumbImg.classList.add('hidden');
    if (dom.fileIconFallback) dom.fileIconFallback.classList.remove('hidden');

    if (dom.fileName) dom.fileName.textContent = file.name;
    if (dom.fileSize) dom.fileSize.textContent = Utils.formatBytes(file.size);
    if (dom.filePages) dom.filePages.textContent = 'Analyzing...';

    if (file.size > MAX_RECOMMENDED_BYTES) {
      Utils.showToast('Large PDF detected. Browser memory limits apply; consider using a page range.', 'warning');
    }

    setStep(2);
    showProgress(10, 'Opening PDF locally...', file.name);
    Utils.setProcessing(true);

    try {
      const { pdfDoc } = await Utils.loadPdfWithPassword(file, {
        needWritableBuffer: false,
        needPdfJs: true,
        onStatus: (msg) => showProgress(15, msg, file.name)
      });

      if (!pdfDoc || !pdfDoc.numPages) throw new Error('This PDF contains zero readable pages.');

      state.file = file;
      state.pdfDoc = pdfDoc;
      state.pageCount = pdfDoc.numPages;

      if (dom.filePages) {
        dom.filePages.textContent = `${state.pageCount} ${state.pageCount === 1 ? 'page' : 'pages'}`;
      }

      renderFirstPageThumbnail(pdfDoc);
      await analyzePdfDocument();
      syncSettingsUI();
    } catch (err) {
      if (err && err.code === 'PASSWORD_CANCELLED') {
        Utils.showToast('Password entry cancelled.', 'info');
        reset();
      } else {
        console.error('PDF to Word load error:', err);
        const msg = err && err.message ? err.message : 'Unable to read this PDF file.';
        showError(`Could not open PDF: ${msg}`);
        Utils.showToast('Failed to open PDF: ' + msg, 'error');
        if (dom.filePages) dom.filePages.textContent = 'Error';
        if (dom.detectBadge) { dom.detectBadge.className = 'badge badge-danger'; dom.detectBadge.textContent = 'Invalid PDF'; }
        if (dom.detectTitle) dom.detectTitle.textContent = 'Document could not be analyzed';
        if (dom.detectDesc) dom.detectDesc.textContent = msg;
      }
    } finally {
      hideProgress();
      Utils.setProcessing(false);
    }
  }

  function extractStructuredLines(textContent, pageHeightPt, pageWidthPt) {
    const items = (textContent && textContent.items) ? textContent.items : [];
    const validItems = items.filter((it) => it && typeof it.str === 'string' && it.str.length > 0);
    if (!validItems.length) return { text: '', charCount: 0, headings: [], positionedLines: [] };

    const heights = [];
    for (const it of validItems) {
      const h = Math.abs((it.transform && it.transform[3]) || it.height || 0);
      if (h > 0 && it.str.trim()) heights.push(h);
    }
    heights.sort((a, b) => a - b);
    const medianHeight = heights.length ? heights[Math.floor(heights.length / 2)] : 12;

    const lineGroups = [];
    for (const it of validItems) {
      const y = (it.transform && it.transform[5]) || 0;
      const x = (it.transform && it.transform[4]) || 0;
      const h = Math.abs((it.transform && it.transform[3]) || it.height || medianHeight);
      const fontName = String(it.fontName || '');

      let group = lineGroups.find((g) => Math.abs(g.y - y) <= Math.max(3, medianHeight * 0.35));
      if (!group) {
        group = { y, minX: x, maxX: x + (it.width || 0), items: [], maxH: h, isBold: false };
        lineGroups.push(group);
      }
      group.items.push({ x, str: it.str, width: it.width || 0, h, fontName });
      group.minX = Math.min(group.minX, x);
      group.maxX = Math.max(group.maxX, x + (it.width || 0));
      if (h > group.maxH) group.maxH = h;
      if (/bold|black|heavy|semibold|demi/i.test(fontName)) group.isBold = true;
    }

    lineGroups.sort((a, b) => b.y - a.y);

    const paragraphs = [];
    const headings = [];
    const positionedLines = [];
    let currentPara = [];
    let prevY = null;

    for (const group of lineGroups) {
      group.items.sort((a, b) => a.x - b.x);
      let lineStr = '';
      let prevEnd = null;
      for (const piece of group.items) {
        if (!piece.str) continue;
        if (prevEnd !== null && (piece.x - prevEnd) > Math.max(2, medianHeight * 0.18) && !lineStr.endsWith(' ') && !piece.str.startsWith(' ')) {
          lineStr += ' ';
        }
        lineStr += piece.str;
        prevEnd = piece.x + (piece.width || 0);
      }
      const cleanLine = lineStr.replace(/\s+/g, ' ').trim();
      if (!cleanLine) continue;

      if (pageWidthPt && pageHeightPt) {
        const yTop = Math.max(0, pageHeightPt - group.y - group.maxH);
        positionedLines.push({
          text: cleanLine,
          xPct: Math.max(0, Math.min(0.95, group.minX / pageWidthPt)),
          yPct: Math.max(0, Math.min(0.97, yTop / pageHeightPt)),
          wPct: Math.max(0.12, Math.min(0.98, (group.maxX - group.minX) / pageWidthPt)),
          hPt: Math.max(7, Math.min(36, group.maxH)),
          isBold: group.isBold,
          confidence: 99
        });
      }

      const isHeading = (group.maxH >= medianHeight * 1.25 && cleanLine.length <= 120) ||
                        (group.isBold && cleanLine.length <= 90 && !/[.,;]$/.test(cleanLine));
      const yGap = prevY !== null ? Math.abs(prevY - group.y) : 0;
      if (prevY !== null && (yGap > medianHeight * 1.55 || isHeading) && currentPara.length) {
        paragraphs.push(currentPara.join(' '));
        currentPara = [];
      }
      if (isHeading) {
        if (currentPara.length) { paragraphs.push(currentPara.join(' ')); currentPara = []; }
        paragraphs.push(cleanLine);
        headings.push(cleanLine);
      } else {
        currentPara.push(cleanLine);
      }
      prevY = group.y;
    }

    if (currentPara.length) paragraphs.push(currentPara.join(' '));
    const joined = paragraphs.join('\n\n').trim();
    return { text: joined, charCount: joined.replace(/\s+/g, '').length, headings, positionedLines };
  }

  async function analyzePdfDocument() {
    const total = state.pageCount;
    const analysis = [];
    let textPages = 0;
    let scannedPages = 0;

    for (let i = 1; i <= total; i++) {
      showProgress(20 + (i / total) * 75, `Analyzing page ${i} of ${total}...`, 'Checking selectable text & page geometry');
      await yieldToUI();

      const page = await state.pdfDoc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();
      const extracted = extractStructuredLines(textContent, vp.height, vp.width);
      const hasText = extracted.charCount >= TEXT_PAGE_MIN_CHARS;
      if (hasText) textPages++;
      else scannedPages++;

      analysis.push({
        pageNum: i,
        hasText,
        charCount: extracted.charCount,
        text: extracted.text,
        headings: extracted.headings,
        positionedLines: extracted.positionedLines,
        ptW: vp.width,
        ptH: vp.height,
        rotation: page.rotate || 0
      });
    }

    state.pageAnalysis = analysis;
    if (textPages === total) {
      state.docType = 'text';
      if (dom.detectBadge) { dom.detectBadge.className = 'badge badge-success'; dom.detectBadge.textContent = 'Normal Text PDF'; }
      if (dom.detectTitle) dom.detectTitle.textContent = 'Selectable Text Detected';
      if (dom.detectDesc) dom.detectDesc.textContent = `All ${total} ${total === 1 ? 'page contains' : 'pages contain'} selectable text. Direct extraction works without OCR.`;
    } else if (scannedPages === total) {
      state.docType = 'scanned';
      if (dom.detectBadge) { dom.detectBadge.className = 'badge badge-warning'; dom.detectBadge.textContent = 'Scanned / Image PDF'; }
      if (dom.detectTitle) dom.detectTitle.textContent = 'OCR Recommended';
      if (dom.detectDesc) dom.detectDesc.textContent = `No selectable text found across ${total} page(s). Editable/Hybrid modes will run local Tesseract OCR.`;
    } else {
      state.docType = 'mixed';
      if (dom.detectBadge) { dom.detectBadge.className = 'badge badge-info'; dom.detectBadge.textContent = 'Mixed PDF'; }
      if (dom.detectTitle) dom.detectTitle.textContent = 'Text & Scanned Pages Detected';
      if (dom.detectDesc) dom.detectDesc.textContent = `${textPages} text page(s) and ${scannedPages} scanned page(s). Auto Detect handles each page optimally.`;
    }
  }

  async function ensureOcrWorker(lang) {
    await ensureTesseractLibrary();
    if (state.ocrWorker && state.ocrWorkerLang === lang) return state.ocrWorker;
    if (state.ocrWorker) {
      try { await state.ocrWorker.terminate(); } catch (_) {}
      state.ocrWorker = null;
      state.ocrWorkerLang = null;
    }

    const base = new URL('./vendor/tesseract/', window.location.href).href;
    const worker = await window.Tesseract.createWorker(lang, 1, {
      workerPath: base + 'worker.min.js',
      corePath: base.replace(/\/$/, ''),
      langPath: base + 'lang',
      gzip: true,
      logger: (m) => {
        if (!state.isProcessing || !m) return;
        if (m.status === 'loading tesseract core' || m.status === 'initializing tesseract') {
          showProgress(null, 'Initializing local OCR engine...', m.status);
        } else if (m.status === 'loading language traineddata') {
          showProgress(null, `Loading ${lang.toUpperCase()} OCR language (${Math.round((m.progress || 0) * 100)}%)...`, 'Local language cache');
        }
      }
    });
    state.ocrWorker = worker;
    state.ocrWorkerLang = lang;
    return worker;
  }

  async function renderPageToCanvas(pageNum, requestedScale) {
    const page = await state.pdfDoc.getPage(pageNum);
    const baseVp = page.getViewport({ scale: 1 });
    let scale = requestedScale || 2.0;
    const maxBase = Math.max(baseVp.width, baseVp.height);
    if (maxBase * scale > MAX_CANVAS_DIM) scale = MAX_CANVAS_DIM / maxBase;
    scale = Math.max(1.2, scale);

    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(vp.width);
    canvas.height = Math.ceil(vp.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return { canvas, ptW: baseVp.width, ptH: baseVp.height, rotation: page.rotate || 0 };
  }

  async function canvasToJpegBytes(canvas, quality) {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality || 0.88));
    if (!blob) throw new Error('Failed to encode rendered PDF page image.');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const previewUrl = URL.createObjectURL(blob);
    return { bytes, previewUrl };
  }

  function releaseCanvas(canvas) {
    if (!canvas) return;
    canvas.width = 0;
    canvas.height = 0;
  }

  function normalizeOcrText(raw) {
    return (raw || '').replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function extractOcrBoundingLines(data, canvasW, canvasH, pageHeightPt) {
    const rawLines = (data && Array.isArray(data.lines)) ? data.lines : [];
    const lines = [];
    let confSum = 0;
    let confCount = 0;

    for (const ln of rawLines) {
      const text = (ln.text || '').replace(/\s+/g, ' ').trim();
      if (!text || !ln.bbox) continue;
      const x0 = Math.max(0, ln.bbox.x0 || 0);
      const y0 = Math.max(0, ln.bbox.y0 || 0);
      const x1 = Math.min(canvasW, ln.bbox.x1 || canvasW);
      const y1 = Math.min(canvasH, ln.bbox.y1 || canvasH);
      const w = x1 - x0;
      const h = y1 - y0;
      if (w < 4 || h < 4) continue;

      const conf = typeof ln.confidence === 'number' ? ln.confidence : 0;
      confSum += conf;
      confCount++;

      lines.push({
        text,
        xPct: Math.max(0, Math.min(0.95, x0 / canvasW)),
        yPct: Math.max(0, Math.min(0.97, y0 / canvasH)),
        wPct: Math.max(0.10, Math.min(0.98, w / canvasW)),
        hPt: Math.max(7, Math.min(34, (h / canvasH) * pageHeightPt)),
        isBold: false,
        confidence: conf
      });
    }

    const avgConf = confCount ? confSum / confCount : 0;
    return { lines, avgConf };
  }

  function revokePagePreviewUrls() {
    state.pages.forEach((p) => {
      if (p.previewUrl) {
        try { URL.revokeObjectURL(p.previewUrl); } catch (_) {}
        p.previewUrl = null;
      }
    });
  }

  async function startConversion() {
    if (!state.pdfDoc || state.isProcessing) return;

    let selectedPageNums;
    try {
      selectedPageNums = parsePageRange(dom.pageRangeInput ? dom.pageRangeInput.value : state.pageRangeText, state.pageCount);
    } catch (err) {
      showError(err.message);
      Utils.showToast(err.message, 'warning');
      return;
    }

    showError('');
    state.warnings = [];
    revokePagePreviewUrls();

    state.isProcessing = true;
    state.cancelRequested = false;
    setStep(3);
    syncSettingsUI();
    Utils.setProcessing(true);

    const mode = state.conversionMode;
    const forceOcr = state.detectMode === 'ocr';
    const scale = parseFloat(dom.imgQualitySelect ? dom.imgQualitySelect.value : state.imageQuality) || 2.0;
    const total = selectedPageNums.length;
    const results = [];

    const ocrNeeded = mode !== 'original' && (
      forceOcr || selectedPageNums.some((n) => !state.pageAnalysis[n - 1].hasText)
    );

    try {
      let worker = null;
      if (ocrNeeded) {
        showProgress(4, 'Preparing local OCR worker...', `Language: ${state.ocrLang.toUpperCase()}`);
        worker = await ensureOcrWorker(state.ocrLang);
      }

      const fallbackPages = [];

      for (let idx = 0; idx < total; idx++) {
        if (state.cancelRequested) throw { code: 'USER_CANCELLED', message: 'Cancelled by user.' };
        const pageNum = selectedPageNums[idx];
        const analysis = state.pageAnalysis[pageNum - 1];
        const pctBase = (idx / total) * 100;

        if (mode === 'original') {
          showProgress(pctBase + 5, `Rendering page ${pageNum} (${idx + 1}/${total})...`, 'Preserving original visual layout');
          await yieldToUI();
          let rendered = null;
          try {
            rendered = await renderPageToCanvas(pageNum, scale);
            const { bytes, previewUrl } = await canvasToJpegBytes(rendered.canvas, scale >= 2.5 ? 0.92 : 0.86);
            results.push({
              pageNum,
              source: 'image',
              originalText: '',
              text: '',
              headings: [],
              ptW: rendered.ptW,
              ptH: rendered.ptH,
              rotation: rendered.rotation,
              imageBytes: bytes,
              imageMime: 'image/jpeg',
              previewUrl,
              canvasW: rendered.canvas.width,
              canvasH: rendered.canvas.height,
              overlayLines: [],
              hybridFallback: false
            });
          } finally {
            if (rendered) releaseCanvas(rendered.canvas);
          }
        } else if (mode === 'editable') {
          const useOcr = forceOcr || !analysis.hasText;
          if (!useOcr) {
            showProgress(pctBase + (0.8 / total) * 100, `Extracting text from page ${pageNum} (${idx + 1}/${total})...`, 'Direct PDF text layer');
            await yieldToUI();
            results.push({
              pageNum,
              source: 'text',
              originalText: analysis.text,
              text: analysis.text,
              headings: analysis.headings || [],
              ptW: analysis.ptW,
              ptH: analysis.ptH,
              rotation: analysis.rotation,
              overlayLines: [],
              hybridFallback: false
            });
          } else {
            showProgress(pctBase + 2, `Running OCR on page ${pageNum} (${idx + 1}/${total})...`, `Tesseract (${state.ocrLang.toUpperCase()})`);
            await yieldToUI();
            let rendered = null;
            try {
              rendered = await renderPageToCanvas(pageNum, 2.0);
              const { data } = await worker.recognize(rendered.canvas);
              const cleaned = normalizeOcrText(data && data.text ? data.text : '');
              results.push({
                pageNum,
                source: 'ocr',
                originalText: cleaned,
                text: cleaned,
                headings: [],
                ptW: rendered.ptW,
                ptH: rendered.ptH,
                rotation: rendered.rotation,
                overlayLines: [],
                hybridFallback: false
              });
            } finally {
              if (rendered) releaseCanvas(rendered.canvas);
            }
          }
        } else {
          // HYBRID MODE: high-res page image + positioned OCR/text bounding boxes (with honest companion fallback!)
          showProgress(pctBase + 4, `Hybrid processing page ${pageNum} (${idx + 1}/${total})...`, 'Rendering page image + bounding-box analysis');
          await yieldToUI();
          let rendered = null;
          try {
            rendered = await renderPageToCanvas(pageNum, scale);
            const { bytes, previewUrl } = await canvasToJpegBytes(rendered.canvas, scale >= 2.5 ? 0.90 : 0.84);
            const useOcr = forceOcr || !analysis.hasText;

            let text = '';
            let source = 'text';
            let overlayLines = [];
            let avgConf = 99;

            if (!useOcr) {
              text = analysis.text;
              overlayLines = analysis.positionedLines || [];
              source = 'text';
            } else {
              showProgress(pctBase + (0.4 / total) * 100, `Running OCR bounding-box scan on page ${pageNum}...`, `Tesseract (${state.ocrLang.toUpperCase()})`);
              const { data } = await worker.recognize(rendered.canvas);
              text = normalizeOcrText(data && data.text ? data.text : '');
              const bboxRes = extractOcrBoundingLines(data, rendered.canvas.width, rendered.canvas.height, rendered.ptH);
              overlayLines = bboxRes.lines;
              avgConf = bboxRes.avgConf;
              source = 'ocr';
            }

            let hybridFallback = false;
            let fallbackReason = '';
            if (rendered.rotation % 360 !== 0) {
              hybridFallback = true;
              fallbackReason = 'rotated page';
            } else if (!overlayLines.length) {
              hybridFallback = true;
              fallbackReason = 'no bounding boxes found';
            } else if (overlayLines.length > HYBRID_MAX_OVERLAY_LINES) {
              hybridFallback = true;
              fallbackReason = 'high text density';
            } else if (source === 'ocr' && avgConf < HYBRID_MIN_AVG_CONF) {
              hybridFallback = true;
              fallbackReason = 'low OCR confidence';
            }

            if (hybridFallback) {
              fallbackPages.push(`Page ${pageNum} (${fallbackReason})`);
            }

            results.push({
              pageNum,
              source,
              originalText: text,
              text,
              headings: [],
              ptW: rendered.ptW,
              ptH: rendered.ptH,
              rotation: rendered.rotation,
              imageBytes: bytes,
              imageMime: 'image/jpeg',
              previewUrl,
              canvasW: rendered.canvas.width,
              canvasH: rendered.canvas.height,
              overlayLines,
              avgConf,
              hybridFallback,
              fallbackReason
            });
          } finally {
            if (rendered) releaseCanvas(rendered.canvas);
          }
        }

        showProgress(((idx + 1) / total) * 100, `Completed page ${idx + 1} of ${total}`, `${total - idx - 1} remaining`);
      }

      if (mode === 'original') {
        state.warnings.push('Original Layout mode embeds each PDF page as a full-page image to match appearance. Text inside the image is not directly editable.');
      } else if (mode === 'hybrid') {
        if (fallbackPages.length) {
          state.warnings.push(`Hybrid fallback applied to ${fallbackPages.join(', ')}: original image kept intact with editable text placed on a companion page to avoid broken overlays.`);
        } else {
          state.warnings.push('Hybrid Word (Experimental) positioned OCR/text frames over each page image. Review spacing in Word if your scan uses complex columns.');
        }
      }

      state.pages = results;
      state.activePageIdx = 0;
      state.viewMode = (mode === 'original' || total === 1) ? 'page' : 'all';
      state.history = [];
      state.historyIndex = -1;

      renderWarnings();
      renderEditorFromState();
      pushHistorySnapshot();

      if (dom.emptyPreview) dom.emptyPreview.classList.add('hidden');
      if (dom.editorWrap) dom.editorWrap.classList.remove('hidden');
      setStep(4);

      Utils.showToast(`Converted ${total} ${total === 1 ? 'page' : 'pages'} in ${mode === 'editable' ? 'Editable Word' : mode === 'original' ? 'Original Layout' : 'Hybrid Word'} mode!`, 'success');
    } catch (err) {
      if (err && err.code === 'USER_CANCELLED') {
        Utils.showToast('Conversion cancelled.', 'info');
      } else {
        console.error('PDF to Word error:', err);
        const msg = err && err.message ? err.message : 'Unexpected conversion error.';
        showError(`Conversion error: ${msg}`);
        Utils.showToast('Conversion failed: ' + msg, 'error');
      }
      if (state.ocrWorker) {
        try { await state.ocrWorker.terminate(); } catch (_) {}
        state.ocrWorker = null;
        state.ocrWorkerLang = null;
      }
    } finally {
      state.isProcessing = false;
      state.cancelRequested = false;
      hideProgress();
      syncSettingsUI();
      Utils.setProcessing(false);
    }
  }

  async function cancelProcessing() {
    if (!state.isProcessing) return;
    state.cancelRequested = true;
    showProgress(null, 'Cancelling...', 'Stopping active worker');
    if (state.ocrWorker) {
      try { await state.ocrWorker.terminate(); } catch (_) {}
      state.ocrWorker = null;
      state.ocrWorkerLang = null;
    }
  }

  function getCombinedText() {
    if (!state.pages.length) return '';
    return state.pages.map((p) => state.pages.length === 1 ? p.text : `=== Page ${p.pageNum} ===\n${p.text}`).join('\n\n').trim();
  }

  function parseCombinedTextBack(val) {
    if (state.pages.length <= 1) {
      if (state.pages[0]) state.pages[0].text = val;
      return;
    }
    const regex = /^===\s*Page\s+(\d+)\s*===\s*$/gm;
    const matches = [];
    let m;
    while ((m = regex.exec(val)) !== null) {
      matches.push({ pageNum: parseInt(m[1], 10), start: m.index, contentStart: regex.lastIndex });
    }
    if (matches.length === state.pages.length) {
      for (let i = 0; i < matches.length; i++) {
        const end = i + 1 < matches.length ? matches[i + 1].start : val.length;
        const target = state.pages.find((p) => p.pageNum === matches[i].pageNum) || state.pages[i];
        target.text = val.slice(matches[i].contentStart, end).trim();
      }
    } else {
      state.pages[0].text = val.trim();
      for (let i = 1; i < state.pages.length; i++) state.pages[i].text = '';
    }
  }

  function applyTextareaToState() {
    if (!dom.textarea || !state.pages.length || state.conversionMode === 'original') return;
    if (state.viewMode === 'all') parseCombinedTextBack(dom.textarea.value);
    else if (state.pages[state.activePageIdx]) state.pages[state.activePageIdx].text = dom.textarea.value;
  }

  function renderEditorFromState() {
    if (!state.pages.length) return;
    state.applyingHistory = true;

    const isOriginal = state.conversionMode === 'original';
    const isAll = !isOriginal && state.viewMode === 'all';
    const activePage = state.pages[state.activePageIdx] || state.pages[0];

    if (dom.viewAllBtn) {
      dom.viewAllBtn.classList.toggle('hidden', isOriginal);
      dom.viewAllBtn.classList.toggle('active', isAll);
    }
    if (dom.viewPageBtn) dom.viewPageBtn.classList.toggle('active', !isAll);
    if (dom.textEditorSection) dom.textEditorSection.classList.toggle('hidden', isOriginal);
    if (dom.downloadTxtBtn) dom.downloadTxtBtn.classList.toggle('hidden', isOriginal);

    if (dom.visualPreview) {
      const showVisual = Boolean(activePage && activePage.previewUrl && (isOriginal || state.conversionMode === 'hybrid'));
      dom.visualPreview.classList.toggle('hidden', !showVisual);
      if (showVisual) {
        dom.visualImg.src = activePage.previewUrl;
        const modeTag = activePage.hybridFallback
          ? `Companion fallback (${activePage.fallbackReason})`
          : state.conversionMode === 'hybrid'
            ? `${activePage.overlayLines.length} positioned text lines`
            : `${Math.round(activePage.ptW)}×${Math.round(activePage.ptH)} pt image`;
        dom.visualCaption.textContent = `Page ${activePage.pageNum} — ${modeTag}`;
      }
    }

    if (isAll) {
      dom.textarea.value = getCombinedText();
      if (dom.prevPageBtn) dom.prevPageBtn.disabled = true;
      if (dom.nextPageBtn) dom.nextPageBtn.disabled = true;
      if (dom.pageIndicator) dom.pageIndicator.textContent = `All ${state.pages.length} pages`;
      if (dom.pageSourceBadge) {
        const ocrCount = state.pages.filter((p) => p.source === 'ocr').length;
        dom.pageSourceBadge.textContent = ocrCount === 0 ? 'Direct Text' : ocrCount === state.pages.length ? 'Local OCR' : `Mixed (${ocrCount} OCR)`;
      }
    } else {
      if (!isOriginal && dom.textarea) dom.textarea.value = activePage.text || '';
      if (dom.prevPageBtn) dom.prevPageBtn.disabled = state.activePageIdx <= 0;
      if (dom.nextPageBtn) dom.nextPageBtn.disabled = state.activePageIdx >= state.pages.length - 1;
      if (dom.pageIndicator) dom.pageIndicator.textContent = `Page ${activePage.pageNum} (${state.activePageIdx + 1}/${state.pages.length})`;
      if (dom.pageSourceBadge) {
        dom.pageSourceBadge.textContent = activePage.source === 'image'
          ? 'Page Image'
          : activePage.source === 'ocr'
            ? (activePage.hybridFallback ? 'OCR Companion' : 'Local OCR')
            : 'Direct Text';
      }
    }

    state.applyingHistory = false;
    updateEditorStats();
    updateHistoryButtons();
  }

  function switchViewMode(mode) {
    if (state.viewMode === mode || state.conversionMode === 'original') return;
    applyTextareaToState();
    state.viewMode = mode;
    renderEditorFromState();
  }

  function navigatePage(delta) {
    applyTextareaToState();
    const next = Math.max(0, Math.min(state.pages.length - 1, state.activePageIdx + delta));
    state.viewMode = 'page';
    state.activePageIdx = next;
    renderEditorFromState();
  }

  function updateEditorStats() {
    const full = state.pages.map((p) => p.text).join('\n').trim();
    const words = full ? (full.match(/\S+/g) || []).length : 0;
    if (dom.statWords) dom.statWords.textContent = `${words.toLocaleString()} words`;
    if (dom.statChars) dom.statChars.textContent = `${full.length.toLocaleString()} chars`;
    if (dom.statPages) dom.statPages.textContent = `${state.pages.length} ${state.pages.length === 1 ? 'page' : 'pages'}`;
  }

  function pushHistorySnapshot() {
    const snap = state.pages.map((p) => p.text);
    const last = state.history[state.historyIndex];
    if (last && last.length === snap.length && last.every((v, i) => v === snap[i])) return;
    if (state.historyIndex < state.history.length - 1) state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(snap);
    if (state.history.length > MAX_HISTORY) state.history.shift();
    else state.historyIndex++;
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    if (dom.undoBtn) dom.undoBtn.disabled = state.historyIndex <= 0;
    if (dom.redoBtn) dom.redoBtn.disabled = state.historyIndex >= state.history.length - 1;
  }

  function undoEdit() {
    if (state.historyIndex <= 0) return;
    state.historyIndex--;
    state.history[state.historyIndex].forEach((t, i) => { if (state.pages[i]) state.pages[i].text = t; });
    renderEditorFromState();
  }

  function redoEdit() {
    if (state.historyIndex >= state.history.length - 1) return;
    state.historyIndex++;
    state.history[state.historyIndex].forEach((t, i) => { if (state.pages[i]) state.pages[i].text = t; });
    renderEditorFromState();
  }

  function clearEditorText() {
    if (!state.pages.length) return;
    if (state.viewMode === 'all') state.pages.forEach((p) => { p.text = ''; });
    else if (state.pages[state.activePageIdx]) state.pages[state.activePageIdx].text = '';
    renderEditorFromState();
    pushHistorySnapshot();
  }

  function restoreOriginalText() {
    if (!state.pages.length) return;
    if (state.viewMode === 'all') state.pages.forEach((p) => { p.text = p.originalText; });
    else if (state.pages[state.activePageIdx]) state.pages[state.activePageIdx].text = state.pages[state.activePageIdx].originalText;
    renderEditorFromState();
    pushHistorySnapshot();
    Utils.showToast('Original extracted text restored.', 'info');
  }

  function detectDefaultFont(text) {
    if (/[\u0980-\u09FF\u0900-\u097F]/.test(text)) return 'Nirmala UI';
    return 'Calibri';
  }

  function resolvePageSizePt(ptW, ptH) {
    const orient = dom.orientationSelect ? dom.orientationSelect.value : state.orientation;
    let w = ptW || 595.28;
    let h = ptH || 841.89;
    if (orient === 'portrait' && w > h) return { w: h, h: w };
    if (orient === 'landscape' && h > w) return { w: h, h: w };
    return { w, h };
  }

  function fitImageInsidePagePx(imgW, imgH, pagePtW, pagePtH) {
    const pagePxW = pagePtW * PT_TO_PX;
    const pagePxH = pagePtH * PT_TO_PX;
    const scale = Math.min(pagePxW / imgW, pagePxH / imgH);
    return { width: Math.round(imgW * scale), height: Math.round(imgH * scale) };
  }

  function buildEditableParagraphs(page, fontName, preserveBreaks, keepParas, useFormatting, pIdx) {
    const { Paragraph, TextRun, HeadingLevel } = window.docx;
    const text = (page.text || '').trim();
    const headingSet = new Set((page.headings || []).map((h) => h.trim()));
    if (!text && !preserveBreaks) return [];

    const blocks = (keepParas ? text.split(/\n{2,}/) : text.split(/\n+/)).map((b) => b.trim()).filter(Boolean);
    if (!blocks.length) {
      return [new Paragraph({ pageBreakBefore: preserveBreaks && pIdx > 0, children: [new TextRun({ text: '', font: fontName })] })];
    }

    return blocks.map((block, bIdx) => {
      const isPageStart = preserveBreaks && pIdx > 0 && bIdx === 0;
      if (useFormatting && headingSet.has(block)) {
        return new Paragraph({
          heading: HeadingLevel.HEADING_2,
          pageBreakBefore: isPageStart,
          spacing: { before: 200, after: 120 },
          children: [new TextRun({ text: block, bold: true, size: 28, font: { ascii: fontName, hAnsi: fontName, cs: fontName, eastAsia: fontName } })]
        });
      }
      const lines = block.split('\n');
      const runs = lines.map((ln, lIdx) => new TextRun({
        text: ln,
        size: 22,
        break: lIdx > 0 ? 1 : 0,
        font: { ascii: fontName, hAnsi: fontName, cs: fontName, eastAsia: fontName }
      }));
      return new Paragraph({ pageBreakBefore: isPageStart, spacing: { after: keepParas ? 140 : 60, line: 276 }, children: runs });
    });
  }

  async function downloadDocx() {
    if (!state.pages.length) {
      Utils.showToast('Please convert a PDF first.', 'warning');
      return;
    }
    applyTextareaToState();

    try {
      Utils.setProcessing(true);
      await ensureDocxLibrary();
      const { Document, Packer, Paragraph, TextRun, ImageRun, FrameAnchorType, HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom } = window.docx;

      const mode = state.conversionMode;
      const allText = state.pages.map((p) => p.text).join('\n').trim();
      const fontName = detectDefaultFont(allText);
      const docTitle = state.file ? Utils.getBaseName(state.file.name) : 'Converted Document';
      let sections = [];

      if (mode === 'editable') {
        if (!allText) {
          Utils.showToast('No text available to export. Try Force OCR or Original Layout.', 'warning');
          return;
        }
        const preserveBreaks = dom.optPageBreaks ? dom.optPageBreaks.checked : state.preservePageBreaks;
        const keepParas = dom.optParagraphs ? dom.optParagraphs.checked : state.keepParagraphs;
        const useFormatting = dom.optFormatting ? dom.optFormatting.checked : state.basicFormatting;
        const children = [];
        state.pages.forEach((p, idx) => {
          children.push(...buildEditableParagraphs(p, fontName, preserveBreaks, keepParas, useFormatting, idx));
        });
        sections = [{ properties: {}, children }];
      } else if (mode === 'original') {
        sections = state.pages.map((p) => {
          const { w, h } = resolvePageSizePt(p.ptW, p.ptH);
          const fit = fitImageInsidePagePx(p.canvasW, p.canvasH, w, h);
          return {
            properties: {
              page: {
                size: { width: Math.round(w * PT_TO_TWIP), height: Math.round(h * PT_TO_TWIP) },
                margin: { top: 0, right: 0, bottom: 0, left: 0 }
              }
            },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [new ImageRun({
                  data: p.imageBytes,
                  transformation: { width: fit.width, height: fit.height }
                })]
              })
            ]
          };
        });
      } else {
        // HYBRID MODE
        for (const p of state.pages) {
          const { w, h } = resolvePageSizePt(p.ptW, p.ptH);
          const pageTwW = Math.round(w * PT_TO_TWIP);
          const pageTwH = Math.round(h * PT_TO_TWIP);
          const fit = fitImageInsidePagePx(p.canvasW, p.canvasH, w, h);

          const bgParagraph = new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [
              new ImageRun({
                data: p.imageBytes,
                transformation: { width: fit.width, height: fit.height },
                floating: {
                  behindDocument: true,
                  horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
                  verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 }
                }
              })
            ]
          });

          if (!p.hybridFallback && p.overlayLines && p.overlayLines.length) {
            const frames = p.overlayLines.map((ln) => {
              const xTw = Math.round(ln.xPct * pageTwW);
              const yTw = Math.round(ln.yPct * pageTwH);
              const wTw = Math.max(800, Math.min(pageTwW - xTw - 100, Math.round(ln.wPct * pageTwW) + 240));
              const sizeHalfPt = Math.max(14, Math.min(48, Math.round(ln.hPt * 1.45)));
              return new Paragraph({
                frame: {
                  type: 'absolute',
                  position: { x: xTw, y: yTw },
                  width: wTw,
                  anchor: { horizontal: FrameAnchorType.PAGE, vertical: FrameAnchorType.PAGE }
                },
                spacing: { before: 0, after: 0 },
                children: [new TextRun({
                  text: ln.text,
                  bold: Boolean(ln.isBold),
                  size: sizeHalfPt,
                  font: { ascii: fontName, hAnsi: fontName, cs: fontName, eastAsia: fontName }
                })]
              });
            });
            sections.push({
              properties: {
                page: {
                  size: { width: pageTwW, height: pageTwH },
                  margin: { top: 0, right: 0, bottom: 0, left: 0 }
                }
              },
              children: [bgParagraph, ...frames]
            });
          } else {
            // Honest companion fallback: Page image intact + separate editable OCR text section!
            sections.push({
              properties: {
                page: {
                  size: { width: pageTwW, height: pageTwH },
                  margin: { top: 0, right: 0, bottom: 0, left: 0 }
                }
              },
              children: [new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [new ImageRun({ data: p.imageBytes, transformation: { width: fit.width, height: fit.height } })]
              })]
            });
            if ((p.text || '').trim()) {
              const compTitle = new Paragraph({
                spacing: { before: 0, after: 140 },
                children: [new TextRun({
                  text: `Editable OCR Text — Page ${p.pageNum}`,
                  bold: true,
                  size: 26,
                  font: { ascii: fontName, hAnsi: fontName, cs: fontName, eastAsia: fontName }
                })]
              });
              sections.push({
                properties: {},
                children: [compTitle, ...buildEditableParagraphs(p, fontName, false, true, false, 0)]
              });
            }
          }
        }
      }

      const doc = new Document({ creator: 'Veltora PDF to Word', title: docTitle, sections });
      const blob = await Packer.toBlob(doc);
      const suffix = mode === 'original' ? '-original-layout' : mode === 'hybrid' ? '-hybrid' : '';
      Utils.downloadBlob(blob, `${docTitle}${suffix}.docx`);
      Utils.showToast('Word document (.docx) downloaded!', 'success');
    } catch (err) {
      console.error('DOCX generation error:', err);
      Utils.showToast('Failed to generate DOCX: ' + (err.message || err), 'error');
    } finally {
      Utils.setProcessing(false);
    }
  }

  function downloadTxt() {
    if (!state.pages.length || state.conversionMode === 'original') {
      Utils.showToast('Plain text export is available for Editable and Hybrid modes.', 'warning');
      return;
    }
    applyTextareaToState();
    const output = state.pages.map((p) => {
      if (state.pages.length > 1) return `--- Page ${p.pageNum} ---\n${(p.text || '').trim()}`;
      return (p.text || '').trim();
    }).filter(Boolean).join('\n\n').trim();
    if (!output) {
      Utils.showToast('No text to download.', 'warning');
      return;
    }
    const base = state.file ? Utils.getBaseName(state.file.name) : 'document';
    Utils.downloadBlob(new Blob(['\uFEFF' + output], { type: 'text/plain;charset=utf-8' }), `${base}.txt`);
    Utils.showToast('Plain text (.txt) downloaded!', 'success');
  }

  async function cleanupResources() {
    state.cancelRequested = true;
    revokePagePreviewUrls();
    if (state.thumbUrl) {
      try { URL.revokeObjectURL(state.thumbUrl); } catch (_) {}
      state.thumbUrl = null;
    }
    if (state.ocrWorker) {
      try { await state.ocrWorker.terminate(); } catch (_) {}
      state.ocrWorker = null;
      state.ocrWorkerLang = null;
    }
    if (state.pdfDoc && typeof state.pdfDoc.destroy === 'function') {
      try { await state.pdfDoc.destroy(); } catch (_) {}
    }
    state.pdfDoc = null;
    state.file = null;
    state.pageCount = 0;
    state.docType = null;
    state.pageAnalysis = [];
    state.pages = [];
    state.warnings = [];
    state.history = [];
    state.historyIndex = -1;
    state.isProcessing = false;
  }

  function reset() {
    cleanupResources();
    showError('');
    hideProgress();
    renderWarnings();
    if (dom.textarea) dom.textarea.value = '';
    if (dom.pageRangeInput) dom.pageRangeInput.value = '';
    if (dom.emptyState) dom.emptyState.classList.remove('hidden');
    if (dom.workspace) dom.workspace.classList.add('hidden');
    if (dom.emptyPreview) dom.emptyPreview.classList.remove('hidden');
    if (dom.editorWrap) dom.editorWrap.classList.add('hidden');
    if (dom.thumbImg) dom.thumbImg.classList.add('hidden');
    if (dom.fileIconFallback) dom.fileIconFallback.classList.remove('hidden');
    if (dom.detectBadge) { dom.detectBadge.className = 'badge badge-neutral'; dom.detectBadge.textContent = 'Waiting'; }
    if (dom.detectTitle) dom.detectTitle.textContent = 'Upload a PDF to analyze';
    if (dom.detectDesc) dom.detectDesc.textContent = 'Automatically detects normal text, scanned images, or mixed PDFs.';
    setStep(1);
    syncSettingsUI();
  }

  function yieldToUI() {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  return { init, handleFiles, reset };
})();

window.PDFToWord = PDFToWord;
