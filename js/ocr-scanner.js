const OCRScanner = (() => {
  'use strict';

  let dom = {};
  let items = []; // [{ id, name, type: 'image'|'pdf', file, url, pageNum, rotation, pdfDoc }]
  let activeIdx = 0;
  let ocrWorker = null;
  let ocrWorkerLang = null;
  let isProcessing = false;
  let cancelRequested = false;
  let libPromises = { tesseract: null, docx: null };
  let extractedText = '';

  function init() {
    dom = {
      container: document.getElementById('tool-ocr-scanner'),
      emptyState: document.getElementById('ocr-empty-state'),
      dropzone: document.getElementById('ocr-dropzone'),
      fileInput: document.getElementById('ocr-file-input'),
      browseBtn: document.getElementById('ocr-browse-btn'),
      workspace: document.getElementById('ocr-workspace'),

      addMoreBtn: document.getElementById('ocr-add-more-btn'),
      fileStrip: document.getElementById('ocr-file-strip'),
      previewImg: document.getElementById('ocr-preview-img'),
      rotateLeftBtn: document.getElementById('ocr-rot-left'),
      rotateRightBtn: document.getElementById('ocr-rot-right'),
      pdfPagesWrap: document.getElementById('ocr-pdf-pages-wrap'),
      pdfPagesInput: document.getElementById('ocr-pdf-pages'),
      langSelect: document.getElementById('ocr-lang'),
      startBtn: document.getElementById('ocr-start-btn'),
      cancelBtn: document.getElementById('ocr-cancel-btn'),
      progressWrap: document.getElementById('ocr-progress-wrap'),
      progressText: document.getElementById('ocr-progress-text'),
      progressPct: document.getElementById('ocr-progress-pct'),
      progressFill: document.getElementById('ocr-progress-fill'),
      status: document.getElementById('ocr-status'),
      outputArea: document.getElementById('ocr-output'),
      copyBtn: document.getElementById('ocr-copy-btn'),
      dlTxtBtn: document.getElementById('ocr-dl-txt'),
      dlDocxBtn: document.getElementById('ocr-dl-docx'),
      clearBtn: document.getElementById('ocr-clear-btn'),
      resetBtn: document.getElementById('ocr-reset-btn')
    };
    if (!dom.container) return;
    bindEvents();
  }

  function bindEvents() {
    if (dom.dropzone) Utils.setupDropZone(dom.dropzone, handleFiles, ['image/jpeg', 'image/png', 'image/webp', '.pdf', 'application/pdf']);
    if (dom.browseBtn && dom.fileInput) {
      dom.browseBtn.addEventListener('click', () => dom.fileInput.click());
      dom.fileInput.addEventListener('change', (e) => {
        handleFiles(Array.from(e.target.files || []));
        dom.fileInput.value = '';
      });
    }
    if (dom.addMoreBtn && dom.fileInput) dom.addMoreBtn.addEventListener('click', () => dom.fileInput.click());
    if (dom.rotateLeftBtn) dom.rotateLeftBtn.addEventListener('click', () => rotateActive(-90));
    if (dom.rotateRightBtn) dom.rotateRightBtn.addEventListener('click', () => rotateActive(90));
    if (dom.startBtn) dom.startBtn.addEventListener('click', runOcr);
    if (dom.cancelBtn) dom.cancelBtn.addEventListener('click', cancelOcr);
    if (dom.copyBtn) dom.copyBtn.addEventListener('click', copyText);
    if (dom.dlTxtBtn) dom.dlTxtBtn.addEventListener('click', downloadTxt);
    if (dom.dlDocxBtn) dom.dlDocxBtn.addEventListener('click', downloadDocx);
    if (dom.clearBtn) dom.clearBtn.addEventListener('click', () => { extractedText = ''; if (dom.outputArea) dom.outputArea.value = ''; });
    if (dom.resetBtn) dom.resetBtn.addEventListener('click', reset);
  }

  function loadLocalScript(src, key, check) {
    if (check()) return Promise.resolve();
    if (libPromises[key]) return libPromises[key];
    const abs = new URL(src, window.location.href).href;
    libPromises[key] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = abs;
      s.async = true;
      s.onload = () => check() ? resolve() : (libPromises[key] = null, reject(new Error(`Missing export in ${src}`)));
      s.onerror = () => { libPromises[key] = null; reject(new Error(`Failed to load ${src}`)); };
      document.head.appendChild(s);
    });
    return libPromises[key];
  }

  async function ensureWorker(lang) {
    await loadLocalScript('./vendor/tesseract/tesseract.min.js', 'tesseract', () => Boolean(window.Tesseract && window.Tesseract.createWorker));
    if (ocrWorker && ocrWorkerLang === lang) return ocrWorker;
    if (ocrWorker) {
      try { await ocrWorker.terminate(); } catch (_) {}
      ocrWorker = null;
    }
    const base = new URL('./vendor/tesseract/', window.location.href).href;
    ocrWorker = await window.Tesseract.createWorker(lang, 1, {
      workerPath: base + 'worker.min.js',
      corePath: base.replace(/\/$/, ''),
      langPath: base + 'lang',
      gzip: true,
      logger: (m) => {
        if (!isProcessing || !m) return;
        if (m.status === 'loading language traineddata') {
          setProgress(null, `Loading local ${lang.toUpperCase()} model (${Math.round((m.progress || 0) * 100)}%)...`);
        }
      }
    });
    ocrWorkerLang = lang;
    return ocrWorker;
  }

  function setStatus(kind, msg) {
    if (!dom.status) return;
    dom.status.className = 'v2-status-box' + (kind ? ` ${kind}` : '');
    dom.status.textContent = msg;
  }

  function setProgress(pct, text) {
    if (dom.progressWrap) dom.progressWrap.classList.remove('hidden');
    if (typeof pct === 'number' && !Number.isNaN(pct)) {
      const v = Math.max(0, Math.min(100, Math.round(pct)));
      if (dom.progressFill) dom.progressFill.style.width = `${v}%`;
      if (dom.progressPct) dom.progressPct.textContent = `${v}%`;
    }
    if (dom.progressText && text) dom.progressText.textContent = text;
  }

  function hideProgress() {
    if (dom.progressWrap) dom.progressWrap.classList.add('hidden');
  }

  async function handleFiles(files) {
    if (!files || !files.length) return;
    if (isProcessing) { Utils.showToast('Wait for current OCR to finish.', 'warning'); return; }
    let added = 0;

    for (const f of files) {
      const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
      const isImg = /^image\/(jpeg|png|webp)$/i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name);
      if (!isPdf && !isImg) {
        Utils.showToast(`Skipped unsupported file "${f.name}".`, 'warning');
        continue;
      }
      if (isPdf) {
        try {
          const { pdfDoc } = await Utils.loadPdfWithPassword(f, { needWritableBuffer: false, needPdfJs: true });
          const p = await pdfDoc.getPage(1);
          const vp = p.getViewport({ scale: 1.0 });
          const c = document.createElement('canvas');
          c.width = Math.round(vp.width); c.height = Math.round(vp.height);
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height);
          await p.render({ canvasContext: ctx, viewport: vp }).promise;
          const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
          c.width = 0; c.height = 0;
          items.push({ name: f.name, type: 'pdf', file: f, pdfDoc, pageCount: pdfDoc.numPages, url: URL.createObjectURL(blob), rotation: 0 });
          added++;
        } catch (err) {
          if (!err || err.code !== 'PASSWORD_CANCELLED') {
            Utils.showToast(`Failed to open PDF "${f.name}": ${err.message}`, 'error');
          }
        }
      } else {
        items.push({ name: f.name, type: 'image', file: f, url: URL.createObjectURL(f), rotation: 0 });
        added++;
      }
    }

    if (added > 0) {
      if (dom.emptyState) dom.emptyState.classList.add('hidden');
      if (dom.workspace) dom.workspace.classList.remove('hidden');
      activeIdx = items.length - 1;
      renderStrip();
      renderPreview();
      setStatus('', `Loaded ${items.length} item(s). Select OCR language and click Start OCR.`);
    }
  }

  function renderStrip() {
    if (!dom.fileStrip) return;
    dom.fileStrip.innerHTML = '';
    items.forEach((it, idx) => {
      const chip = document.createElement('div');
      chip.className = 'ocr-item-chip' + (idx === activeIdx ? ' active' : '');
      const label = document.createElement('span');
      label.textContent = it.type === 'pdf' ? `${it.name} (${it.pageCount}p)` : it.name;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'btn btn-ghost btn-sm';
      rm.style.padding = '0 5px';
      rm.textContent = '×';
      rm.addEventListener('click', (e) => {
        e.stopPropagation();
        URL.revokeObjectURL(it.url);
        if (it.pdfDoc && it.pdfDoc.destroy) it.pdfDoc.destroy();
        items.splice(idx, 1);
        if (!items.length) { reset(); return; }
        activeIdx = Math.min(activeIdx, items.length - 1);
        renderStrip(); renderPreview();
      });
      chip.addEventListener('click', () => { activeIdx = idx; renderStrip(); renderPreview(); });
      chip.appendChild(label);
      chip.appendChild(rm);
      dom.fileStrip.appendChild(chip);
    });
  }

  function renderPreview() {
    const it = items[activeIdx];
    if (!it || !dom.previewImg) return;
    dom.previewImg.src = it.url;
    dom.previewImg.style.transform = `rotate(${it.rotation}deg)`;
    const hasPdf = items.some((x) => x.type === 'pdf');
    if (dom.pdfPagesWrap) dom.pdfPagesWrap.classList.toggle('hidden', !hasPdf);
  }

  function rotateActive(delta) {
    const it = items[activeIdx];
    if (!it) return;
    it.rotation = (it.rotation + delta + 360) % 360;
    renderPreview();
  }

  function parsePages(raw, max) {
    const s = (raw || '').trim();
    if (!s) return Array.from({ length: max }, (_, i) => i + 1);
    const out = new Set();
    for (const part of s.split(',')) {
      const t = part.trim();
      if (/^\d+$/.test(t)) {
        const n = parseInt(t, 10);
        if (n >= 1 && n <= max) out.add(n);
      } else if (/^(\d+)\s*-\s*(\d+)$/.test(t)) {
        let [, a, b] = t.match(/^(\d+)\s*-\s*(\d+)$/).map(Number);
        if (a > b) { const z = a; a = b; b = z; }
        for (let n = Math.max(1, a); n <= Math.min(max, b); n++) out.add(n);
      }
    }
    return out.size ? Array.from(out).sort((a, b) => a - b) : Array.from({ length: max }, (_, i) => i + 1);
  }

  function drawRotatedToCanvas(source, deg) {
    const w = source.naturalWidth || source.width;
    const h = source.naturalHeight || source.height;
    const swapped = deg === 90 || deg === 270;
    const c = document.createElement('canvas');
    c.width = swapped ? h : w;
    c.height = swapped ? w : h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.drawImage(source, -w / 2, -h / 2, w, h);
    return c;
  }

  async function runOcr() {
    if (!items.length || isProcessing) return;
    isProcessing = true;
    cancelRequested = false;
    if (dom.startBtn) dom.startBtn.disabled = true;
    if (dom.cancelBtn) dom.cancelBtn.classList.remove('hidden');

    const lang = dom.langSelect ? dom.langSelect.value : 'eng';
    const tasks = [];
    for (const it of items) {
      if (it.type === 'pdf') {
        const pages = parsePages(dom.pdfPagesInput ? dom.pdfPagesInput.value : '', it.pageCount);
        pages.forEach((p) => tasks.push({ it, pageNum: p }));
      } else {
        tasks.push({ it, pageNum: null });
      }
    }

    try {
      setProgress(5, `Initializing local Tesseract OCR (${lang.toUpperCase()})...`);
      const worker = await ensureWorker(lang);
      const outputs = [];

      for (let i = 0; i < tasks.length; i++) {
        if (cancelRequested) throw { code: 'CANCELLED' };
        const { it, pageNum } = tasks[i];
        const label = pageNum ? `${it.name} — Page ${pageNum}` : it.name;
        setProgress((i / tasks.length) * 100, `Recognizing ${label} (${i + 1}/${tasks.length})...`);

        let canvas = null;
        try {
          if (it.type === 'pdf') {
            const p = await it.pdfDoc.getPage(pageNum);
            const vp = p.getViewport({ scale: 2.0 });
            const rawC = document.createElement('canvas');
            rawC.width = Math.round(vp.width); rawC.height = Math.round(vp.height);
            const ctx = rawC.getContext('2d');
            ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, rawC.width, rawC.height);
            await p.render({ canvasContext: ctx, viewport: vp }).promise;
            canvas = it.rotation ? drawRotatedToCanvas(rawC, it.rotation) : rawC;
            if (it.rotation) { rawC.width = 0; rawC.height = 0; }
          } else {
            const img = new Image();
            await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = it.url; });
            canvas = drawRotatedToCanvas(img, it.rotation);
          }

          const { data } = await worker.recognize(canvas);
          const text = (data && data.text ? data.text : '').trim();
          outputs.push(tasks.length > 1 ? `=== ${label} ===\n${text}` : text);
        } finally {
          if (canvas) { canvas.width = 0; canvas.height = 0; }
        }
      }

      extractedText = outputs.join('\n\n').trim();
      if (dom.outputArea) dom.outputArea.value = extractedText;
      setProgress(100, 'OCR completed!');
      setStatus('ok', `Recognized text from ${tasks.length} ${tasks.length === 1 ? 'item' : 'items'} locally using ${lang.toUpperCase()} model.`);
      Utils.showToast('OCR complete!', 'success');
    } catch (err) {
      if (err && err.code === 'CANCELLED') {
        setStatus('warn', 'OCR cancelled by user.');
      } else {
        setStatus('err', `OCR failed: ${err.message || err}`);
        Utils.showToast('OCR failed: ' + (err.message || err), 'error');
      }
      if (ocrWorker) {
        try { await ocrWorker.terminate(); } catch (_) {}
        ocrWorker = null;
      }
    } finally {
      isProcessing = false;
      cancelRequested = false;
      hideProgress();
      if (dom.startBtn) dom.startBtn.disabled = false;
      if (dom.cancelBtn) dom.cancelBtn.classList.add('hidden');
    }
  }

  async function cancelOcr() {
    cancelRequested = true;
    if (ocrWorker) {
      try { await ocrWorker.terminate(); } catch (_) {}
      ocrWorker = null;
    }
  }

  function copyText() {
    const val = (dom.outputArea && dom.outputArea.value) || '';
    if (!val.trim()) { Utils.showToast('No text to copy.', 'warning'); return; }
    navigator.clipboard.writeText(val).then(() => Utils.showToast('Text copied!', 'success')).catch(() => {
      dom.outputArea.select(); document.execCommand('copy'); Utils.showToast('Text copied!', 'success');
    });
  }

  function downloadTxt() {
    const val = (dom.outputArea && dom.outputArea.value) || '';
    if (!val.trim()) { Utils.showToast('No text to download.', 'warning'); return; }
    Utils.downloadBlob(new Blob(['\uFEFF' + val], { type: 'text/plain;charset=utf-8' }), 'ocr-extracted.txt');
  }

  async function downloadDocx() {
    const val = (dom.outputArea && dom.outputArea.value) || '';
    if (!val.trim()) { Utils.showToast('No text to export.', 'warning'); return; }
    try {
      await loadLocalScript('./vendor/docx.umd.js', 'docx', () => Boolean(window.docx && window.docx.Document));
      const { Document, Packer, Paragraph, TextRun } = window.docx;
      const font = /[\u0980-\u09FF\u0900-\u097F]/.test(val) ? 'Nirmala UI' : 'Calibri';
      const children = val.split(/\n{2,}/).map((blk) => new Paragraph({
        spacing: { after: 140 },
        children: blk.split('\n').map((ln, idx) => new TextRun({ text: ln, break: idx > 0 ? 1 : 0, size: 22, font: { ascii: font, hAnsi: font, cs: font } }))
      }));
      const doc = new Document({ creator: 'Veltora OCR Scanner', sections: [{ properties: {}, children }] });
      const blob = await Packer.toBlob(doc);
      Utils.downloadBlob(blob, 'ocr-extracted.docx');
    } catch (err) {
      Utils.showToast('DOCX export failed: ' + err.message, 'error');
    }
  }

  function reset() {
    cancelOcr();
    items.forEach((it) => {
      URL.revokeObjectURL(it.url);
      if (it.pdfDoc && it.pdfDoc.destroy) it.pdfDoc.destroy();
    });
    items = [];
    activeIdx = 0;
    extractedText = '';
    if (dom.outputArea) dom.outputArea.value = '';
    if (dom.emptyState) dom.emptyState.classList.remove('hidden');
    if (dom.workspace) dom.workspace.classList.add('hidden');
    hideProgress();
    setStatus('', 'Upload images or a scanned PDF to extract editable text.');
  }

  return { init, handleFiles, reset };
})();

window.OCRScanner = OCRScanner;
