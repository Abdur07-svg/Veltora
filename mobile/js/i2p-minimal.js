(() => {
  'use strict';

  const FILTERS = [
    { id: 'original', name: 'Original', css: 'none' },
    { id: 'grayscale', name: 'Grayscale', css: 'grayscale(100%) contrast(1.08)' },
    { id: 'high-contrast', name: 'B&W', css: 'grayscale(100%) contrast(1.9) brightness(1.05)' },
    { id: 'vibrant', name: 'Auto', css: 'saturate(1.28) contrast(1.12) brightness(1.03)' },
    { id: 'clean-document', name: 'Document', css: 'contrast(1.42) brightness(1.12) saturate(0.85)' }
  ];

  const QUALITY_MAP = { standard: 0.84, high: 0.94, original: 0.99 };

  function init() {
    const view = document.getElementById('tool-view-image-to-pdf');
    if (!view || !document.getElementById('mi2p-grid')) return;

    const addTrigger = document.getElementById('mi2p-add-trigger');
    const addMoreBtn = document.getElementById('mi2p-add-more-btn');
    const clearBtn = document.getElementById('mi2p-clear-btn');
    const fileInput = document.getElementById('mi2p-file-input');
    const workspace = document.getElementById('mi2p-workspace');
    const emptyBox = document.getElementById('mi2p-empty-box');
    const gridEl = document.getElementById('mi2p-grid');
    const countEl = document.getElementById('mi2p-count');
    const createBtn = document.getElementById('mi2p-create-btn');
    const resultBox = document.getElementById('mi2p-result');
    const resultMeta = document.getElementById('mi2p-result-meta');
    const dlBtn = document.getElementById('mi2p-dl-btn');
    const shareBtn = document.getElementById('mi2p-share-btn');

    const sizeSel = document.getElementById('mi2p-size');
    const orientSel = document.getElementById('mi2p-orient');
    const placeSel = document.getElementById('mi2p-placement');
    const marginSel = document.getElementById('mi2p-margin');
    const qualitySel = document.getElementById('mi2p-quality');

    const modal = document.getElementById('mi2p-modal');
    const mTitle = document.getElementById('mi2p-m-filename');
    const mClose = document.getElementById('mi2p-m-close');
    const mCancel = document.getElementById('mi2p-m-cancel');
    const mDone = document.getElementById('mi2p-m-done');
    const mCanvas = document.getElementById('mi2p-m-canvas');
    const mImgWrap = document.getElementById('mi2p-m-img-wrap');
    const mSigBox = document.getElementById('mi2p-m-sig-box');
    const mSigImg = document.getElementById('mi2p-m-sig-img');
    const mSigX = document.getElementById('mi2p-m-sig-x');
    const mSigHandle = document.getElementById('mi2p-m-sig-handle');
    const mTabFilters = document.getElementById('mi2p-tab-filters');
    const mTabSig = document.getElementById('mi2p-tab-sig');
    const mPanelFilters = document.getElementById('mi2p-panel-filters');
    const mPanelSig = document.getElementById('mi2p-panel-sig');
    const mFilterRow = document.getElementById('mi2p-filter-row');

    const sTabDraw = document.getElementById('mi2p-sig-tab-draw');
    const sTabUp = document.getElementById('mi2p-sig-tab-upload');
    const sDrawPane = document.getElementById('mi2p-sig-draw-pane');
    const sUpPane = document.getElementById('mi2p-sig-upload-pane');
    const sDrawCanvas = document.getElementById('mi2p-sig-draw-canvas');
    const sUndo = document.getElementById('mi2p-sig-undo');
    const sClear = document.getElementById('mi2p-sig-clear');
    const sBrowse = document.getElementById('mi2p-sig-browse');
    const sFile = document.getElementById('mi2p-sig-file');
    const sUpName = document.getElementById('mi2p-sig-up-name');
    const sRmBg = document.getElementById('mi2p-sig-rm-bg');
    const sPlaceBtn = document.getElementById('mi2p-sig-place');
    const sRemoveBtn = document.getElementById('mi2p-sig-remove');
    const sHint = document.getElementById('mi2p-sig-hint');

    let items = [];
    let generated = null;
    let editIdx = -1;
    let tempFilter = 'original';
    let tempSig = null;
    let sigMode = 'draw';
    let sigColor = '#111827';
    let strokes = [];
    let activeStroke = null;
    let uploadedSigDataUrl = null;
    let uploadedSigRatio = 2.4;

    const triggerPick = () => fileInput && fileInput.click();
    addTrigger?.addEventListener('click', triggerPick);
    addMoreBtn?.addEventListener('click', triggerPick);

    fileInput?.addEventListener('change', async () => {
      const files = Array.from(fileInput.files || []).filter((f) => f.type.startsWith('image/'));
      fileInput.value = '';
      if (!files.length) return;
      for (const f of files) {
        try {
          const dataUrl = await new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(r.result);
            r.onerror = rej;
            r.readAsDataURL(f);
          });
          const img = await MobileUtils.loadImageFromSrc(dataUrl);
          items.push({
            file: f,
            dataUrl,
            previewUrl: dataUrl,
            width: img.naturalWidth,
            height: img.naturalHeight,
            editState: { filter: 'original', rotate: 0, flipH: false, flipV: false, crop: null },
            signature: null
          });
        } catch (_) {}
      }
      generated = null;
      resultBox?.classList.add('hidden');
      renderGrid();
    });

    function resetTool() {
      items = [];
      generated = null;
      editIdx = -1;
      tempFilter = 'original';
      tempSig = null;
      strokes = [];
      uploadedSigRawUrl = null;
      uploadedSigDataUrl = null;
      if (fileInput) fileInput.value = '';
      modal?.classList.add('hidden');
      resultBox?.classList.add('hidden');
      renderGrid();
    }

    clearBtn?.addEventListener('click', resetTool);

    view.querySelector('.mobile-back-btn')?.addEventListener('click', resetTool);

    let wasHidden = view.classList.contains('hidden');
    new MutationObserver(() => {
      const nowHidden = view.classList.contains('hidden');
      if (!wasHidden && nowHidden) {
        resetTool();
      } else if (wasHidden && !nowHidden) {
        renderGrid();
      }
      wasHidden = nowHidden;
    }).observe(view, { attributes: true, attributeFilter: ['class'] });

    function renderGrid() {
      const has = items.length > 0;
      emptyBox?.classList.toggle('hidden', has);
      workspace?.classList.toggle('hidden', !has);
      if (countEl) countEl.textContent = `${items.length} ${items.length === 1 ? 'Page' : 'Pages'}`;
      if (!gridEl) return;
      gridEl.innerHTML = '';
      items.forEach((it, idx) => {
        const card = document.createElement('div');
        card.className = 'mi2p-thumb-card';
        const fMeta = FILTERS.find((f) => f.id === it.editState.filter) || FILTERS[0];
        card.innerHTML = `
          <div class="mi2p-thumb-media">
            <img src="${it.dataUrl}" alt="Page ${idx + 1}" style="filter:${fMeta.css};">
            <button type="button" class="mi2p-thumb-x" aria-label="Remove">&times;</button>
            <span class="mi2p-thumb-num">${idx + 1}</span>
            <button type="button" class="mi2p-thumb-edit">Edit</button>
          </div>`;
        card.querySelector('.mi2p-thumb-x').addEventListener('click', (e) => {
          e.stopPropagation();
          items.splice(idx, 1);
          renderGrid();
        });
        card.querySelector('.mi2p-thumb-media').addEventListener('click', () => openModal(idx));
        gridEl.appendChild(card);
      });
    }

    function setModalTab(tab) {
      const isF = tab === 'filters';
      mTabFilters?.classList.toggle('active', isF);
      mTabSig?.classList.toggle('active', !isF);
      mPanelFilters?.classList.toggle('hidden', !isF);
      mPanelSig?.classList.toggle('hidden', isF);
    }
    mTabFilters?.addEventListener('click', () => setModalTab('filters'));
    mTabSig?.addEventListener('click', () => setModalTab('signature'));

    function setSigSubTab(mode) {
      sigMode = mode;
      const isD = mode === 'draw';
      sTabDraw?.classList.toggle('active', isD);
      sTabUp?.classList.toggle('active', !isD);
      sDrawPane?.classList.toggle('hidden', !isD);
      sUpPane?.classList.toggle('hidden', isD);
    }
    sTabDraw?.addEventListener('click', () => setSigSubTab('draw'));
    sTabUp?.addEventListener('click', () => setSigSubTab('upload'));

    function drawPreview() {
      const it = items[editIdx];
      if (!it || !mCanvas) return;
      MobileUtils.loadImageFromSrc(it.dataUrl).then((img) => {
        const maxW = 420;
        const scale = Math.min(1, maxW / img.naturalWidth);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        MobileImageToPdf.renderEditedImageToCanvas(mCanvas, img, { filter: tempFilter, rotate: 0, flipH: false, flipV: false, crop: null }, w, h);
        syncSigOverlay();
      });
    }

    function syncSigOverlay() {
      if (!mSigBox || !mSigImg) return;
      if (tempSig && tempSig.active && tempSig.dataUrl) {
        mSigImg.src = tempSig.dataUrl;
        mSigBox.style.left = `${(tempSig.relX * 100).toFixed(2)}%`;
        mSigBox.style.top = `${(tempSig.relY * 100).toFixed(2)}%`;
        mSigBox.style.width = `${(tempSig.relW * 100).toFixed(2)}%`;
        mSigBox.classList.remove('hidden');
        sRemoveBtn?.classList.remove('hidden');
        sHint?.classList.remove('hidden');
      } else {
        mSigBox.classList.add('hidden');
        sRemoveBtn?.classList.add('hidden');
        sHint?.classList.add('hidden');
      }
    }

    function renderFilterCards() {
      const it = items[editIdx];
      if (!it || !mFilterRow) return;
      mFilterRow.innerHTML = '';
      FILTERS.forEach((f) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `mi2p-f-card${tempFilter === f.id ? ' active' : ''}`;
        b.innerHTML = `<img src="${it.dataUrl}" style="filter:${f.css};" alt="${f.name}"><span>${f.name}</span>`;
        b.addEventListener('click', () => {
          tempFilter = f.id;
          renderFilterCards();
          drawPreview();
        });
        mFilterRow.appendChild(b);
      });
    }

    function openModal(idx) {
      editIdx = idx;
      const it = items[idx];
      if (!it || !modal) return;
      tempFilter = it.editState.filter || 'original';
      tempSig = it.signature ? Object.assign({}, it.signature) : null;
      if (mTitle) mTitle.textContent = it.file.name || `Page ${idx + 1}`;
      setModalTab('filters');
      renderFilterCards();
      drawPreview();
      modal.classList.remove('hidden');
    }

    function closeModal() {
      modal?.classList.add('hidden');
      editIdx = -1;
    }

    mClose?.addEventListener('click', closeModal);
    mCancel?.addEventListener('click', closeModal);
    mDone?.addEventListener('click', () => {
      if (editIdx >= 0 && items[editIdx]) {
        items[editIdx].editState.filter = tempFilter;
        items[editIdx].signature = tempSig ? Object.assign({}, tempSig) : null;
        renderGrid();
      }
      closeModal();
    });

    function redrawSigPad() {
      if (!sDrawCanvas) return;
      const ctx = sDrawCanvas.getContext('2d');
      ctx.clearRect(0, 0, sDrawCanvas.width, sDrawCanvas.height);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const st of strokes) {
        if (!st.pts.length) continue;
        ctx.strokeStyle = st.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(st.pts[0].x, st.pts[0].y);
        for (let i = 1; i < st.pts.length; i++) ctx.lineTo(st.pts[i].x, st.pts[i].y);
        ctx.stroke();
      }
    }

    if (sDrawCanvas) {
      const getPt = (e) => {
        const r = sDrawCanvas.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / (r.width || 1)) * sDrawCanvas.width, y: ((e.clientY - r.top) / (r.height || 1)) * sDrawCanvas.height };
      };
      sDrawCanvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { sDrawCanvas.setPointerCapture(e.pointerId); } catch (_) {}
        activeStroke = { color: sigColor, pts: [getPt(e)] };
        strokes.push(activeStroke);
        redrawSigPad();
      });
      sDrawCanvas.addEventListener('pointermove', (e) => {
        if (!activeStroke) return;
        e.preventDefault();
        activeStroke.pts.push(getPt(e));
        redrawSigPad();
      });
      const end = () => { activeStroke = null; };
      sDrawCanvas.addEventListener('pointerup', end);
      sDrawCanvas.addEventListener('pointercancel', end);
    }

    modal?.querySelectorAll('.mi2p-ink-dot').forEach((d) => {
      d.addEventListener('click', () => {
        sigColor = d.dataset.ink || '#111827';
        modal.querySelectorAll('.mi2p-ink-dot').forEach((x) => x.classList.toggle('active', x === d));
      });
    });
    sUndo?.addEventListener('click', () => { strokes.pop(); redrawSigPad(); });
    sClear?.addEventListener('click', () => { strokes = []; redrawSigPad(); });

    let uploadedSigRawUrl = null;
    async function processUploadedMobSig() {
      if (!uploadedSigRawUrl) return;
      const img = await MobileUtils.loadImageFromSrc(uploadedSigRawUrl);
      if (sRmBg && sRmBg.checked && typeof MobileImageToPdf.extractSignature === 'function') {
        const ex = MobileImageToPdf.extractSignature(img, { sensitivity: 55, inkColor: 'original', autoCrop: true });
        uploadedSigDataUrl = ex.dataUrl;
        uploadedSigRatio = ex.aspectRatio;
      } else {
        uploadedSigDataUrl = uploadedSigRawUrl;
        uploadedSigRatio = img.naturalWidth / (img.naturalHeight || 1);
      }
    }
    sRmBg?.addEventListener('change', () => { processUploadedMobSig(); });

    sBrowse?.addEventListener('click', () => sFile && sFile.click());
    sFile?.addEventListener('change', async () => {
      const f = sFile.files && sFile.files[0];
      sFile.value = '';
      if (!f) return;
      if (sUpName) sUpName.textContent = f.name;
      uploadedSigRawUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
      await processUploadedMobSig();
    });

    sPlaceBtn?.addEventListener('click', () => {
      if (sigMode === 'draw') {
        if (!strokes.length || !sDrawCanvas) return MobileUtils.showToast('Draw your signature first.', 'warning');
        tempSig = { active: true, dataUrl: sDrawCanvas.toDataURL('image/png'), aspectRatio: sDrawCanvas.width / (sDrawCanvas.height || 1), relX: 0.56, relY: 0.72, relW: 0.34 };
      } else {
        if (!uploadedSigDataUrl) return MobileUtils.showToast('Choose a signature image first.', 'warning');
        tempSig = { active: true, dataUrl: uploadedSigDataUrl, aspectRatio: uploadedSigRatio, relX: 0.56, relY: 0.72, relW: 0.34 };
      }
      syncSigOverlay();
    });

    const clearSig = () => { tempSig = null; syncSigOverlay(); };
    sRemoveBtn?.addEventListener('click', clearSig);
    mSigX?.addEventListener('click', (e) => { e.stopPropagation(); clearSig(); });

    if (mSigBox && mImgWrap) {
      let dragMode = null;
      let start = { x: 0, y: 0, relX: 0, relY: 0, relW: 0 };
      const onDown = (mode, e) => {
        if (!tempSig) return;
        e.preventDefault(); e.stopPropagation();
        dragMode = mode;
        start = { x: e.clientX, y: e.clientY, relX: tempSig.relX, relY: tempSig.relY, relW: tempSig.relW };
      };
      mSigBox.addEventListener('pointerdown', (e) => { if (e.target !== mSigHandle && e.target !== mSigX) onDown('move', e); });
      mSigHandle?.addEventListener('pointerdown', (e) => onDown('resize', e));
      window.addEventListener('pointermove', (e) => {
        if (!dragMode || !tempSig) return;
        const r = mImgWrap.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const dx = (e.clientX - start.x) / r.width;
        const dy = (e.clientY - start.y) / r.height;
        if (dragMode === 'move') {
          tempSig.relX = Math.max(0, Math.min(0.95 - tempSig.relW, start.relX + dx));
          tempSig.relY = Math.max(0, Math.min(0.95, start.relY + dy));
        } else {
          tempSig.relW = Math.max(0.12, Math.min(0.85, start.relW + dx));
        }
        syncSigOverlay();
      });
      window.addEventListener('pointerup', () => { dragMode = null; });
    }

    createBtn?.addEventListener('click', async () => {
      if (!items.length) return;
      createBtn.disabled = true;
      createBtn.textContent = 'Creating PDF...';
      try {
        const res = await MobileImageToPdf.generatePdf(items, {
          pageSize: sizeSel?.value || 'a4',
          globalOrientation: orientSel?.value || 'auto',
          placement: placeSel?.value || 'fit',
          margin: marginSel?.value || 'none',
          quality: QUALITY_MAP[qualitySel?.value] || 0.84,
          printLayout: 'fit',
          filename: 'veltora-images.pdf'
        });
        generated = res;
        if (resultMeta) resultMeta.textContent = `${res.pageCount} page(s) · ${(res.size / 1024).toFixed(1)} KB`;
        resultBox?.classList.remove('hidden');
        MobileUtils.showToast('PDF ready!', 'success');
      } catch (err) {
        MobileUtils.showToast((err && err.message) || 'PDF creation failed.', 'error');
      } finally {
        createBtn.disabled = false;
        createBtn.textContent = 'Create PDF';
      }
    });

    dlBtn?.addEventListener('click', () => {
      if (!generated) return;
      MobileUtils.downloadBlob(generated.blob, generated.filename);
    });
    shareBtn?.addEventListener('click', async () => {
      if (!generated || !navigator.share) return MobileUtils.downloadBlob(generated.blob, generated.filename);
      try {
        await navigator.share({ files: [new File([generated.blob], generated.filename, { type: 'application/pdf' })], title: generated.filename });
      } catch (_) {}
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
