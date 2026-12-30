const PhotoSignatureResizer = (() => {
  'use strict';

  const PRESETS = {
    passport: { label: 'Passport Photo', unit: 'mm', width: 35, height: 45, dpi: 300, maxKb: 100, format: 'image/jpeg', bg: '#FFFFFF' },
    govt: { label: 'Govt Form Photo', unit: 'px', width: 200, height: 230, dpi: 200, maxKb: 50, format: 'image/jpeg', bg: '#FFFFFF' },
    signature: { label: 'Signature Image', unit: 'px', width: 140, height: 60, dpi: 200, maxKb: 20, format: 'image/jpeg', bg: '#FFFFFF' },
    custom: { label: 'Custom', unit: 'px', width: 300, height: 300, dpi: 300, maxKb: 50, format: 'image/jpeg', bg: '#FFFFFF' }
  };

  let dom = {};
  let sourceFile = null;
  let sourceImg = null;
  let sourceUrl = null;
  let outputBlob = null;
  let outputUrl = null;
  let outputWidth = 0;
  let outputHeight = 0;

  function init() {
    dom = {
      container: document.getElementById('tool-photo-signature-resizer'),
      emptyState: document.getElementById('psr-empty-state'),
      dropzone: document.getElementById('psr-dropzone'),
      fileInput: document.getElementById('psr-file-input'),
      browseBtn: document.getElementById('psr-browse-btn'),
      workspace: document.getElementById('psr-workspace'),

      presetBtns: document.querySelectorAll('.psr-preset-btn'),
      unitSelect: document.getElementById('psr-unit'),
      widthInput: document.getElementById('psr-width'),
      heightInput: document.getElementById('psr-height'),
      dpiSelect: document.getElementById('psr-dpi'),
      lockRatio: document.getElementById('psr-lock-ratio'),
      fitMode: document.getElementById('psr-fit-mode'),
      formatSelect: document.getElementById('psr-format'),
      targetKbInput: document.getElementById('psr-target-kb'),
      qualityRange: document.getElementById('psr-quality'),
      qualityVal: document.getElementById('psr-quality-val'),
      bgColorInput: document.getElementById('psr-bg-color'),
      bgTransparent: document.getElementById('psr-bg-transparent'),

      processBtn: document.getElementById('psr-process-btn'),
      downloadBtn: document.getElementById('psr-download-btn'),
      replaceBtn: document.getElementById('psr-replace-btn'),
      resetBtn: document.getElementById('psr-reset-btn'),

      origImg: document.getElementById('psr-orig-img'),
      outImg: document.getElementById('psr-out-img'),
      origDims: document.getElementById('psr-orig-dims'),
      origSize: document.getElementById('psr-orig-size'),
      outDims: document.getElementById('psr-out-dims'),
      outSize: document.getElementById('psr-out-size'),
      outFmt: document.getElementById('psr-out-fmt'),
      status: document.getElementById('psr-status')
    };
    if (!dom.container) return;
    bindEvents();
  }

  function bindEvents() {
    if (dom.dropzone) Utils.setupDropZone(dom.dropzone, handleFiles, ['image/jpeg', 'image/png', 'image/webp', '.jpg', '.jpeg', '.png', '.webp']);
    if (dom.browseBtn && dom.fileInput) {
      dom.browseBtn.addEventListener('click', () => dom.fileInput.click());
      dom.fileInput.addEventListener('change', (e) => {
        handleFiles(Array.from(e.target.files || []));
        dom.fileInput.value = '';
      });
    }
    if (dom.replaceBtn && dom.fileInput) dom.replaceBtn.addEventListener('click', () => dom.fileInput.click());
    if (dom.resetBtn) dom.resetBtn.addEventListener('click', reset);

    dom.presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        const p = PRESETS[key];
        if (!p) return;
        dom.presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
        if (dom.unitSelect) dom.unitSelect.value = p.unit;
        if (dom.widthInput) dom.widthInput.value = p.width;
        if (dom.heightInput) dom.heightInput.value = p.height;
        if (dom.dpiSelect) dom.dpiSelect.value = String(p.dpi);
        if (dom.targetKbInput) dom.targetKbInput.value = String(p.maxKb);
        if (dom.formatSelect) dom.formatSelect.value = p.format;
        if (dom.bgColorInput) dom.bgColorInput.value = p.bg;
        if (sourceImg) processImage();
      });
    });

    if (dom.widthInput) {
      dom.widthInput.addEventListener('input', () => {
        if (dom.lockRatio && dom.lockRatio.checked && sourceImg && dom.heightInput) {
          const w = parseFloat(dom.widthInput.value);
          if (w > 0) dom.heightInput.value = Math.round((w * sourceImg.naturalHeight) / sourceImg.naturalWidth * 100) / 100;
        }
      });
    }
    if (dom.heightInput) {
      dom.heightInput.addEventListener('input', () => {
        if (dom.lockRatio && dom.lockRatio.checked && sourceImg && dom.widthInput) {
          const h = parseFloat(dom.heightInput.value);
          if (h > 0) dom.widthInput.value = Math.round((h * sourceImg.naturalWidth) / sourceImg.naturalHeight * 100) / 100;
        }
      });
    }
    if (dom.qualityRange && dom.qualityVal) {
      dom.qualityRange.addEventListener('input', () => { dom.qualityVal.textContent = `${dom.qualityRange.value}%`; });
    }
    if (dom.processBtn) dom.processBtn.addEventListener('click', processImage);
    if (dom.downloadBtn) dom.downloadBtn.addEventListener('click', downloadResult);
  }

  function setStatus(kind, msg) {
    if (!dom.status) return;
    dom.status.className = 'v2-status-box' + (kind ? ` ${kind}` : '');
    dom.status.textContent = msg;
  }

  function toPixels(val, unit, dpi) {
    const num = Math.max(1, parseFloat(val) || 1);
    if (unit === 'mm') return Math.round((num * dpi) / 25.4);
    if (unit === 'in') return Math.round(num * dpi);
    return Math.round(num);
  }

  async function handleFiles(files) {
    if (!files || !files.length) return;
    const f = files[0];
    if (!/^image\/(jpeg|png|webp)$/i.test(f.type) && !/\.(jpe?g|png|webp)$/i.test(f.name)) {
      Utils.showToast('Please upload a JPG, PNG, or WebP image.', 'warning');
      return;
    }
    cleanupUrls();
    sourceFile = f;
    sourceUrl = URL.createObjectURL(f);
    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = sourceUrl; });
      sourceImg = img;
      if (dom.emptyState) dom.emptyState.classList.add('hidden');
      if (dom.workspace) dom.workspace.classList.remove('hidden');
      if (dom.origImg) dom.origImg.src = sourceUrl;
      if (dom.origDims) dom.origDims.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
      if (dom.origSize) dom.origSize.textContent = Utils.formatBytes(f.size);
      await processImage();
    } catch (err) {
      Utils.showToast('Could not read image: ' + err.message, 'error');
      reset();
    }
  }

  async function canvasEncode(canvas, mime, q) {
    return new Promise((res) => canvas.toBlob(res, mime, q));
  }

  async function processImage() {
    if (!sourceImg) return;
    const unit = dom.unitSelect ? dom.unitSelect.value : 'px';
    const dpi = parseInt(dom.dpiSelect ? dom.dpiSelect.value : '300', 10) || 300;
    const tw = Math.max(16, Math.min(4000, toPixels(dom.widthInput.value, unit, dpi)));
    const th = Math.max(16, Math.min(4000, toPixels(dom.heightInput.value, unit, dpi)));
    const mime = dom.formatSelect ? dom.formatSelect.value : 'image/jpeg';
    const fit = dom.fitMode ? dom.fitMode.value : 'cover';
    const targetKb = parseFloat(dom.targetKbInput ? dom.targetKbInput.value : '0') || 0;
    const manualQ = (parseInt(dom.qualityRange ? dom.qualityRange.value : '90', 10) || 90) / 100;
    const transparent = Boolean(mime === 'image/png' && dom.bgTransparent && dom.bgTransparent.checked);
    const bgHex = dom.bgColorInput ? dom.bgColorInput.value : '#FFFFFF';

    const c = document.createElement('canvas');
    c.width = tw;
    c.height = th;
    const ctx = c.getContext('2d');
    if (!transparent) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, tw, th);
    }

    const iw = sourceImg.naturalWidth, ih = sourceImg.naturalHeight;
    if (fit === 'cover') {
      const scale = Math.max(tw / iw, th / ih);
      const sw = tw / scale, sh = th / scale;
      const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
      ctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, tw, th);
    } else if (fit === 'contain') {
      const scale = Math.min(tw / iw, th / ih);
      const dw = iw * scale, dh = ih * scale;
      ctx.drawImage(sourceImg, (tw - dw) / 2, (th - dh) / 2, dw, dh);
    } else {
      ctx.drawImage(sourceImg, 0, 0, tw, th);
    }

    let blob = null;
    let note = '';
    let kind = 'ok';

    if (mime === 'image/png') {
      blob = await canvasEncode(c, 'image/png', 1);
      if (targetKb > 0 && blob.size > targetKb * 1024) {
        kind = 'warn';
        note = `PNG is lossless (${Utils.formatBytes(blob.size)} > ${targetKb} KB target). Switch to JPG or WebP to hit smaller target file sizes.`;
      } else {
        note = `PNG rendered at ${tw}×${th} px (${Utils.formatBytes(blob.size)})${transparent ? ' with transparency preserved' : ''}.`;
      }
    } else if (targetKb > 0) {
      const targetBytes = targetKb * 1024;
      let lo = 0.08, hi = 0.98;
      let best = await canvasEncode(c, mime, hi);
      if (best.size > targetBytes) {
        let candidate = best;
        for (let iter = 0; iter < 9; iter++) {
          const mid = (lo + hi) / 2;
          const b = await canvasEncode(c, mime, mid);
          if (b.size <= targetBytes) {
            candidate = b;
            lo = mid;
          } else {
            hi = mid;
            if (iter === 8 && candidate === best) candidate = b;
          }
        }
        blob = candidate;
      } else {
        blob = best;
      }

      if (blob.size > targetBytes) {
        kind = 'warn';
        note = `Smallest achievable quality is ${Utils.formatBytes(blob.size)} (above ${targetKb} KB target). Try smaller dimensions or WebP.`;
      } else {
        note = `Optimized to ${Utils.formatBytes(blob.size)} (within ${targetKb} KB limit) at ${tw}×${th} px (${dpi} DPI ref).`;
      }
    } else {
      blob = await canvasEncode(c, mime, manualQ);
      note = `Output ready: ${tw}×${th} px, ${Utils.formatBytes(blob.size)}.`;
    }

    c.width = 0; c.height = 0;
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    outputBlob = blob;
    outputUrl = URL.createObjectURL(blob);
    outputWidth = tw;
    outputHeight = th;

    if (dom.outImg) dom.outImg.src = outputUrl;
    if (dom.outDims) dom.outDims.textContent = `${tw} × ${th} px`;
    if (dom.outSize) dom.outSize.textContent = Utils.formatBytes(blob.size);
    if (dom.outFmt) dom.outFmt.textContent = mime.replace('image/', '').toUpperCase();
    if (dom.downloadBtn) dom.downloadBtn.disabled = false;
    setStatus(kind, note);
  }

  function downloadResult() {
    if (!outputBlob || !sourceFile) return;
    const ext = outputBlob.type === 'image/png' ? 'png' : outputBlob.type === 'image/webp' ? 'webp' : 'jpg';
    const base = Utils.getBaseName(sourceFile.name);
    Utils.downloadBlob(outputBlob, `${base}-${outputWidth}x${outputHeight}.${ext}`);
  }

  function cleanupUrls() {
    if (sourceUrl) { URL.revokeObjectURL(sourceUrl); sourceUrl = null; }
    if (outputUrl) { URL.revokeObjectURL(outputUrl); outputUrl = null; }
  }

  function reset() {
    cleanupUrls();
    sourceFile = null;
    sourceImg = null;
    outputBlob = null;
    if (dom.emptyState) dom.emptyState.classList.remove('hidden');
    if (dom.workspace) dom.workspace.classList.add('hidden');
    if (dom.downloadBtn) dom.downloadBtn.disabled = true;
    setStatus('', 'Upload a photo or signature to begin.');
  }

  return { init, handleFiles, reset };
})();

window.PhotoSignatureResizer = PhotoSignatureResizer;
