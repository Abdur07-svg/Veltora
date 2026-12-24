
(function () {
  'use strict';

  let eventsBound = false;

  const state = {
    currentStep: 1,
    docType: 'pan',
    uploadedFile: null,
    pdfDoc: null,
    selectedPdfPage: 1,
    sourceCanvas: null,
    backSourceCanvas: null,

    activeSlot: 'front',
    slots: {
      front: {
        canvas: null,
        cropBox: null,
        source: 'primary',
        label: 'Front Side'
      },
      back: {
        canvas: null,
        cropBox: null,
        source: 'primary',
        label: 'Back Side'
      }
    },

    isDoubleSided: true,
    detectedBoxes: []
  };

  let cropEditor = null;
  let pvcPrintEngine = null;

  const elements = {};

  function initElements() {
    elements.landingView = document.getElementById('view-landing');
    elements.workspaceView = document.getElementById('view-workspace');
    elements.stepperContainer = document.getElementById('stepper-container');
    elements.stepperProgress = document.getElementById('stepper-progress-fill');
    elements.stepItems = document.querySelectorAll('.step-item');
    elements.stepPanels = document.querySelectorAll('.step-panel');

    elements.btnStartWorkspace = document.getElementById('btn-start-workspace');
    elements.btnHowItWorks = document.getElementById('btn-how-it-works');
    elements.btnBackLanding = document.getElementById('btn-back-landing');

    elements.docCards = document.querySelectorAll('.doc-card');
    elements.btnDocContinue = document.getElementById('btn-step1-continue');

    elements.dropzone = document.getElementById('upload-dropzone');
    elements.fileInput = document.getElementById('file-input');
    elements.uploadProgress = document.getElementById('upload-progress-container');
    elements.progressBar = document.getElementById('upload-progress-bar');
    elements.progressText = document.getElementById('upload-progress-text');
    elements.pdfPagesSection = document.getElementById('pdf-pages-section');
    elements.pdfPagesGrid = document.getElementById('pdf-pages-grid');

    elements.cropContainer = document.getElementById('crop-workspace-container');
    elements.cropLivePreview = document.getElementById('crop-live-preview-canvas');
    elements.slotToggleGroup = document.getElementById('slot-toggle-group');
    elements.btnSlotFront = document.getElementById('btn-slot-front');
    elements.btnSlotBack = document.getElementById('btn-slot-back');
    elements.btnUploadBackSide = document.getElementById('btn-upload-back-side');
    elements.fileInputBack = document.getElementById('file-input-back');

    elements.pvcStage = document.getElementById('pvc-cards-stage');
    elements.btnViewBoth = document.getElementById('btn-view-both');
    elements.btnViewFront = document.getElementById('btn-view-front');
    elements.btnViewBack = document.getElementById('btn-view-back');
    elements.btnRotateFront = document.getElementById('btn-pvc-rotate-front');
    elements.btnRotateBack = document.getElementById('btn-pvc-rotate-back');

    elements.selectCardPreset = document.getElementById('select-card-preset');
    elements.selectPvcFitMode = document.getElementById('select-pvc-fit-mode');
    elements.inputCardWidth = document.getElementById('input-card-width');
    elements.inputCardHeight = document.getElementById('input-card-height');
    elements.btnOriLandscape = document.getElementById('btn-ori-landscape');
    elements.btnOriPortrait = document.getElementById('btn-ori-portrait');

    elements.selectPvcPrintMode = document.getElementById('select-pvc-print-mode');
    elements.selectPvcDuplexEdge = document.getElementById('select-pvc-duplex-edge');
    elements.inputOffsetX = document.getElementById('input-offset-x');
    elements.inputOffsetY = document.getElementById('input-offset-y');

    elements.btnDownloadBothPdf = document.getElementById('btn-download-both-pdf');
    elements.btnDownloadA4Pdf = document.getElementById('btn-download-a4-pdf');
    elements.btnDownloadFrontPdf = document.getElementById('btn-download-front-pdf');
    elements.btnDownloadBackPdf = document.getElementById('btn-download-back-pdf');
    elements.btnDownloadFrontPng = document.getElementById('btn-download-front-png');
    elements.btnDownloadBackPng = document.getElementById('btn-download-back-png');
    elements.btnPrintNow = document.getElementById('btn-print-now');

    elements.privacyModal = document.getElementById('modal-privacy');
    elements.passwordModal = document.getElementById('modal-password');
  }

  function goToStep(stepNumber) {
    if (stepNumber === 5) stepNumber = 4;
    if (stepNumber < 1 || stepNumber > 4) return;
    state.currentStep = stepNumber;

    if (elements.landingView) elements.landingView.style.display = 'none';
    if (elements.workspaceView) elements.workspaceView.style.display = 'block';
    if (elements.stepperContainer) elements.stepperContainer.style.display = 'block';

    const totalSteps = elements.stepItems.length || 4;
    elements.stepItems.forEach((item, idx) => {
      const stepIdx = parseInt(item.dataset.step, 10) || (idx + 1);
      item.classList.remove('active', 'completed');
      if (stepIdx === stepNumber) {
        item.classList.add('active');
      } else if (stepIdx < stepNumber) {
        item.classList.add('completed');
      }
    });

    if (elements.stepperProgress) {
      const ratio = totalSteps > 1 ? (stepNumber - 1) / (totalSteps - 1) : 0;
      elements.stepperProgress.style.width = `calc((100% - 80px) * ${ratio})`;
    }

    elements.stepPanels.forEach(panel => {
      const panelStep = parseInt(panel.dataset.step, 10);
      if (panelStep === stepNumber) {
        panel.style.display = 'block';
      } else {
        panel.style.display = 'none';
      }
    });

    if (stepNumber === 3) {
      initCropStep();
    } else if (stepNumber === 4) {
      initPrintStudioStep();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function showLandingView() {
    if (window.FileForgeApp && typeof window.FileForgeApp.showHomeView === 'function') {
      window.FileForgeApp.showHomeView();
      return;
    }
    window.location.hash = '';
  }

  function selectDocumentType(type) {
    state.docType = type;
    elements.docCards.forEach(card => {
      if (card.dataset.doctype === type) {
        card.classList.add('selected');
      } else {
        card.classList.remove('selected');
      }
    });

    state.isDoubleSided = true;

    const typeLabels = {
      pan: 'PAN Card',
      aadhaar: 'Aadhaar Card',
      voter: 'Voter ID (e-EPIC)',
      ayushman: 'Ayushman Card (PM-JAY)'
    };
    const descElem = document.getElementById('selected-doc-badge');
    if (descElem) descElem.textContent = typeLabels[type] || 'Selected Document';
  }

  async function handleFileSelected(file) {
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      showToast('error', 'File Too Large', 'Maximum file size is 25MB. Please upload a smaller file.');
      return;
    }

    const name = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || name.endsWith('.pdf');
    const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(name);

    if (!isPdf && !isImage) {
      showToast('error', 'Unsupported Format', 'Please upload a PDF (.pdf) or image (.jpg, .jpeg, .png, .webp) file.');
      return;
    }

    state.uploadedFile = file;

    if (elements.uploadProgress) {
      elements.uploadProgress.style.display = 'block';
      elements.progressBar.style.width = '30%';
      elements.progressText.textContent = 'Reading document locally in browser...';
    }

    try {
      if (isPdf) {
        await processPdfFile(file);
      } else {
        await processImageFile(file);
      }
    } catch (err) {
      console.error('File processing error:', err);
      if (err.code === 'PASSWORD_REQUIRED') {
        promptPdfPassword(file);
      } else {
        showToast('error', 'Processing Failed', err.message || 'Unable to render the uploaded document.');
      }
      if (elements.uploadProgress) elements.uploadProgress.style.display = 'none';
    }
  }

  async function computeAdaptivePdfScale(pdfDoc, pageNum) {
    const page = await pdfDoc.getPage(pageNum);
    const vp = page.getViewport({ scale: 1.0 });
    return {
      vp,
      scale: Math.max(2.5, Math.min(6.0, 1800 / Math.max(vp.width, 100)))
    };
  }

  async function processPdfFile(file, password = '') {
    if (elements.progressBar) elements.progressBar.style.width = '60%';
    if (elements.progressText) elements.progressText.textContent = 'Rendering PDF pages at 300 DPI...';

    const pdfDoc = await CardCraftPDF.loadPdf(file, password);
    state.pdfDoc = pdfDoc;
    state.selectedPdfPage = 1;
    state.backSourceCanvas = null;
    state.activeSlot = 'front';
    state.slots.front.canvas = null;
    state.slots.front.source = 'primary';
    state.slots.back.canvas = null;
    state.slots.back.cropBox = null;
    state.slots.back.source = 'primary';

    if (pdfDoc.numPages > 1) {
      await renderPdfPageThumbnails(pdfDoc);
    } else {
      if (elements.pdfPagesSection) elements.pdfPagesSection.style.display = 'none';
    }

    const p1Info = await computeAdaptivePdfScale(pdfDoc, 1);
    const highResCanvas = await CardCraftPDF.renderPageToCanvas(pdfDoc, 1, p1Info.scale);
    state.sourceCanvas = highResCanvas;

    // Auto-load Page 2 as Back Side for 2-page card PDFs (like Ayushman Card Front + Back PDFs)
    if (pdfDoc.numPages >= 2) {
      const p2Info = await computeAdaptivePdfScale(pdfDoc, 2);
      const isTwoPageCardPdf =
        (state.docType === 'ayushman' && (p1Info.vp.width >= p1Info.vp.height * 1.15 || pdfDoc.numPages === 2)) ||
        (pdfDoc.numPages === 2 && p1Info.vp.width > p1Info.vp.height * 1.25 && p2Info.vp.width > p2Info.vp.height * 1.25);
      if (isTwoPageCardPdf) {
        if (elements.progressBar) elements.progressBar.style.width = '82%';
        if (elements.progressText) elements.progressText.textContent = 'Rendering Back Side (Page 2) at 300 DPI...';
        state.backSourceCanvas = await CardCraftPDF.renderPageToCanvas(pdfDoc, 2, p2Info.scale);
        state.slots.back.source = 'secondary';
      }
    }

    if (elements.progressBar) elements.progressBar.style.width = '100%';
    setTimeout(() => {
      if (elements.uploadProgress) elements.uploadProgress.style.display = 'none';
      goToStep(3);
    }, 300);
  }

  async function processImageFile(file) {
    if (elements.progressBar) elements.progressBar.style.width = '75%';
    if (elements.progressText) elements.progressText.textContent = 'Loading high-res image...';

    const canvas = await CardCraftPDF.loadImageToCanvas(file);
    state.sourceCanvas = canvas;
    state.pdfDoc = null;
    state.backSourceCanvas = null;
    state.activeSlot = 'front';
    state.slots.front.canvas = null;
    state.slots.back.canvas = null;
    state.slots.back.cropBox = null;
    if (elements.pdfPagesSection) elements.pdfPagesSection.style.display = 'none';

    if (elements.progressBar) elements.progressBar.style.width = '100%';
    setTimeout(() => {
      if (elements.uploadProgress) elements.uploadProgress.style.display = 'none';
      goToStep(3);
    }, 300);
  }

  async function renderPdfPageThumbnails(pdfDoc) {
    if (!elements.pdfPagesSection || !elements.pdfPagesGrid) return;
    elements.pdfPagesGrid.innerHTML = '';
    elements.pdfPagesSection.style.display = 'block';

    for (let p = 1; p <= pdfDoc.numPages; p++) {
      const thumb = await CardCraftPDF.renderPageThumbnail(pdfDoc, p, 110);
      const thumbWrap = document.createElement('div');
      thumbWrap.className = `pdf-page-thumb ${p === 1 ? 'active' : ''}`;
      thumbWrap.dataset.page = p;

      thumbWrap.appendChild(thumb);
      const lbl = document.createElement('span');
      lbl.className = 'pdf-page-number';
      lbl.textContent = `Page ${p}`;
      thumbWrap.appendChild(lbl);

      thumbWrap.addEventListener('click', async () => {
        elements.pdfPagesGrid.querySelectorAll('.pdf-page-thumb').forEach(t => t.classList.remove('active'));
        thumbWrap.classList.add('active');
        state.selectedPdfPage = p;
        const pInfo = await computeAdaptivePdfScale(pdfDoc, p);
        state.sourceCanvas = await CardCraftPDF.renderPageToCanvas(pdfDoc, p, pInfo.scale);
        showToast('info', 'Page Selected', `Switched to Page ${p}`);
      });

      elements.pdfPagesGrid.appendChild(thumbWrap);
    }
  }

  function promptPdfPassword(file) {
    if (!elements.passwordModal) return;
    elements.passwordModal.classList.add('open');
    const pwdInput = document.getElementById('input-pdf-password');
    const pwdSubmit = document.getElementById('btn-submit-password');
    if (pwdInput) {
      pwdInput.value = '';
      pwdInput.focus();
    }

    pwdSubmit.onclick = async () => {
      const pwd = pwdInput ? pwdInput.value : '';
      elements.passwordModal.classList.remove('open');
      try {
        await processPdfFile(file, pwd);
      } catch (err) {
        showToast('error', 'Incorrect Password', 'The password provided for this PDF was incorrect. Please try again.');
      }
    };
  }

  async function initCropStep() {
    if (!state.sourceCanvas) {
      showToast('error', 'No Document', 'Please upload a document first.');
      goToStep(2);
      return;
    }

    if (!cropEditor) {
      cropEditor = new CardCraftCropper.CropEditor({
        container: elements.cropContainer,
        previewCanvas: elements.cropLivePreview,
        onCropChange: (croppedCanvas) => {
          state.slots[state.activeSlot].canvas = croppedCanvas;
        },
        onModeChange: (mode) => {

        }
      });
      state.cropEditor = cropEditor;
    }

    if (elements.slotToggleGroup) elements.slotToggleGroup.style.display = 'grid';
    if (elements.btnUploadBackSide) elements.btnUploadBackSide.style.display = 'inline-flex';

    const W = state.sourceCanvas.width;
    const H = state.sourceCanvas.height;

    const detectResult = await CardCraftDetector.detectCard(state.sourceCanvas, state.docType);
    state.detectedBoxes = detectResult.boxes || [];

    if (state.detectedBoxes.length >= 2) {
      state.isDoubleSided = true;
      state.backSourceCanvas = null;
      state.slots.front.cropBox = state.detectedBoxes[0];
      state.slots.back.cropBox = state.detectedBoxes[1];
      state.slots.front.fineRotation = 0;
      state.slots.back.fineRotation = 0;
      state.slots.front.canvas = cropEditor.extractCropFromSource(state.sourceCanvas, state.slots.front.cropBox, 0);
      state.slots.back.canvas = cropEditor.extractCropFromSource(state.sourceCanvas, state.slots.back.cropBox, 0);
    } else if (state.detectedBoxes.length === 1) {
      state.slots.front.cropBox = state.detectedBoxes[0];
      state.slots.front.fineRotation = 0;
      state.slots.front.canvas = cropEditor.extractCropFromSource(state.sourceCanvas, state.slots.front.cropBox, 0);

      if (state.backSourceCanvas) {
        const backDetectType = state.docType === 'ayushman' ? 'ayushman' : 'single';
        const backDetect = await CardCraftDetector.detectCard(state.backSourceCanvas, backDetectType);
        const bw = state.backSourceCanvas.width;
        const bh = state.backSourceCanvas.height;
        const backBox = (backDetect && backDetect.boxes && backDetect.boxes[0])
          ? backDetect.boxes[0]
          : { x: 0, y: 0, width: bw, height: bh, label: 'Back Side' };
        state.isDoubleSided = true;
        state.slots.back.cropBox = backBox;
        state.slots.back.fineRotation = 0;
        state.slots.back.canvas = cropEditor.extractCropFromSource(state.backSourceCanvas, backBox, 0);
      } else {
        state.isDoubleSided = false;
        state.slots.back.cropBox = null;
        state.slots.back.fineRotation = 0;
        state.slots.back.canvas = null;
        state.activeSlot = 'front';
      }
    } else {
      state.isDoubleSided = false;
      const cw = Math.round(W * 0.44);
      const ch = Math.round(cw / 1.5858);
      const cy = (state.docType === 'aadhaar' || state.docType === 'pan') ? Math.round(H * 0.65) : Math.round(H * 0.08);
      state.slots.front.cropBox = { x: Math.round((W - cw) / 2), y: Math.min(H - ch - 10, cy), width: cw, height: ch, label: 'Front Side' };
      state.slots.front.fineRotation = 0;
      state.slots.back.cropBox = null;
      state.slots.back.fineRotation = 0;
      state.slots.back.canvas = null;
      state.slots.front.canvas = cropEditor.extractCropFromSource(state.sourceCanvas, state.slots.front.cropBox, 0);
      state.activeSlot = 'front';
    }

    if (!state.isDoubleSided && !state.backSourceCanvas) {
      if (elements.btnSlotBack) elements.btnSlotBack.style.display = 'none';
      if (elements.slotToggleGroup) elements.slotToggleGroup.style.gridTemplateColumns = '1fr';
    } else {
      if (elements.btnSlotBack) elements.btnSlotBack.style.display = 'inline-flex';
      if (elements.slotToggleGroup) elements.slotToggleGroup.style.gridTemplateColumns = '1fr 1fr';
    }

    const currentSource = (state.activeSlot === 'back' && state.backSourceCanvas) ? state.backSourceCanvas : state.sourceCanvas;
    const activeCrop = (state.activeSlot === 'back' && state.slots.back.cropBox) ? state.slots.back.cropBox : state.slots.front.cropBox;
    const activeRot = (state.activeSlot === 'back' && typeof state.slots.back.fineRotation === 'number') ? state.slots.back.fineRotation : (state.slots.front.fineRotation || 0);
    cropEditor.loadSlotData(currentSource, activeCrop, activeRot, state.detectedBoxes);

    const aspectSelect = document.getElementById('select-crop-aspect');
    if (activeCrop && activeCrop.width > 0 && activeCrop.height > 0) {
      const boxRatio = activeCrop.width / activeCrop.height;
      const isWideNonCr80 = Math.abs(boxRatio - 1.5858) > 0.14;
      cropEditor.aspectRatioMode = isWideNonCr80 ? 'free' : 'cr80';
      cropEditor.targetAspectRatio = isWideNonCr80 ? null : CardCraftCropper.CR80_RATIO;
      if (aspectSelect) aspectSelect.value = isWideNonCr80 ? 'free' : 'cr80';
    }
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        if (cropEditor) cropEditor.fitToScreen();
      });
    }

    if (cropEditor && typeof cropEditor.focus === 'function') {
      cropEditor.focus();
    }

    updateSlotButtonsUI();
  }

  function switchActiveSlot(slotName) {
    if (slotName !== 'front' && slotName !== 'back') return;
    if (!cropEditor) return;

    if (slotName === 'back' && !state.isDoubleSided && !state.backSourceCanvas && !state.slots.back.cropBox) {
      if (elements.fileInputBack) {
        elements.fileInputBack.click();
      }
      return;
    }

    state.slots[state.activeSlot].cropBox = { ...cropEditor.cropBox };
    state.slots[state.activeSlot].fineRotation = cropEditor.fineRotation || 0;
    state.slots[state.activeSlot].canvas = cropEditor.getCroppedCanvas();

    state.activeSlot = slotName;
    const nextSource = (slotName === 'back' && state.backSourceCanvas) ? state.backSourceCanvas : state.sourceCanvas;
    const nextSlotData = state.slots[slotName];

    cropEditor.loadSlotData(nextSource, nextSlotData.cropBox, nextSlotData.fineRotation || 0, (slotName === 'back' && state.backSourceCanvas) ? [] : state.detectedBoxes);

    if (cropEditor && typeof cropEditor.focus === 'function') {
      cropEditor.focus();
    }

    updateSlotButtonsUI();
  }

  function updateSlotButtonsUI() {
    if (elements.btnSlotFront && elements.btnSlotBack) {
      elements.btnSlotFront.classList.toggle('active', state.activeSlot === 'front');
      elements.btnSlotBack.classList.toggle('active', state.activeSlot === 'back');

      if (!state.isDoubleSided && !state.backSourceCanvas) {
        elements.btnSlotBack.style.display = 'none';
        if (elements.slotToggleGroup) elements.slotToggleGroup.style.gridTemplateColumns = '1fr';
      } else {
        elements.btnSlotBack.style.display = 'inline-flex';
        if (elements.slotToggleGroup) elements.slotToggleGroup.style.gridTemplateColumns = '1fr 1fr';
        elements.btnSlotBack.title = 'Switch to Back Side crop';
        elements.btnSlotBack.style.opacity = '1.0';
      }
    }

    if (elements.btnUploadBackSide) {
      const lbl = elements.btnUploadBackSide.querySelector('span');
      if (lbl) {
        lbl.textContent = state.backSourceCanvas ? 'Change Back Side' : 'Upload Back Side';
      }
    }

    const badge = document.getElementById('current-slot-badge');
    const desc = document.getElementById('current-slot-desc');
    if (badge && desc) {
      if (!state.isDoubleSided && !state.backSourceCanvas) {
        badge.textContent = 'SINGLE CARD DETECTED';
        badge.className = 'badge badge-blue';
        desc.innerHTML = 'Single card boundary detected. Adjust crop as needed. To add a Back Side, click <strong>Upload Back Side</strong> above.';
      } else if (state.activeSlot === 'front') {
        badge.textContent = 'FRONT SIDE ACTIVE';
        badge.className = 'badge badge-blue';
        desc.innerHTML = 'Adjust the 8 crop handles around your <strong>Front Card</strong>. Click <strong>Back Side</strong> above to crop the <strong>Back Card</strong> on this document.';
      } else {
        badge.textContent = 'BACK SIDE ACTIVE';
        badge.className = 'badge badge-green';
        desc.innerHTML = 'Adjust the 8 crop handles around your <strong>Back Card</strong> on this document. Both sides will be printed onto your CR80 PVC card.';
      }
    }
  }

  async function handleBackSideUpload(file) {
    if (!file) return;

    showToast('info', 'Loading Back Side', 'Reading second document for Back side...');
    try {
      let canvas;
      const name = file.name.toLowerCase();
      const isPdf = file.type === 'application/pdf' || name.endsWith('.pdf');

      if (isPdf) {
        const pdfDoc = await CardCraftPDF.loadPdf(file);
        canvas = await CardCraftPDF.renderPageToCanvas(pdfDoc, 1, 2.5);
      } else {
        canvas = await CardCraftPDF.loadImageToCanvas(file);
      }

      state.backSourceCanvas = canvas;
      state.slots.back.source = 'secondary';
      state.isDoubleSided = true;
      if (elements.btnSlotBack) elements.btnSlotBack.style.display = 'inline-flex';
      if (elements.slotToggleGroup) elements.slotToggleGroup.style.gridTemplateColumns = '1fr 1fr';

      const detectResult = await CardCraftDetector.detectCard(canvas, 'single');
      if (detectResult.success && detectResult.boxes.length > 0) {
        state.slots.back.cropBox = detectResult.boxes[0];
        state.slots.back.fineRotation = 0;
        if (cropEditor) {
          state.slots.back.canvas = cropEditor.extractCropFromSource(canvas, state.slots.back.cropBox, 0);
        }
      } else {
        const w = canvas.width;
        const h = canvas.height;
        const cardW = Math.round(w * 0.88);
        const cardH = Math.round(cardW / 1.5858);
        state.slots.back.cropBox = {
          x: Math.round((w - cardW) / 2),
          y: Math.round((h - cardH) / 2),
          width: cardW,
          height: cardH,
          label: 'Back Side'
        };
        state.slots.back.fineRotation = 0;
      }

      switchActiveSlot('back');
      showToast('success', 'Back Side Loaded', 'Separate document loaded for Back side card.');
    } catch (err) {
      console.error('Back side upload error:', err);
      showToast('error', 'Upload Failed', err.message || 'Could not process second file.');
    }
  }

  function initPrintStudioStep() {
    if (cropEditor) {
      state.slots[state.activeSlot].cropBox = { ...cropEditor.cropBox };
      state.slots[state.activeSlot].fineRotation = cropEditor.fineRotation || 0;
      state.slots[state.activeSlot].canvas = cropEditor.getCroppedCanvas();

      if (!state.slots.front.canvas && state.slots.front.cropBox && state.sourceCanvas) {
        state.slots.front.canvas = cropEditor.extractCropFromSource(state.sourceCanvas, state.slots.front.cropBox, state.slots.front.fineRotation || 0);
      }

      if (state.isDoubleSided && state.slots.back.cropBox) {
        const backSource = state.backSourceCanvas || state.sourceCanvas;
        if (!state.slots.back.canvas && backSource) {
          state.slots.back.canvas = cropEditor.extractCropFromSource(backSource, state.slots.back.cropBox, state.slots.back.fineRotation || 0);
        }
      } else {
        state.slots.back.canvas = null;
      }
    }

    if (!pvcPrintEngine) {
      pvcPrintEngine = new CardCraftPrint.PVCPrintEngine({
        stageElement: elements.pvcStage
      });
    }

    state.pvcPrintEngine = pvcPrintEngine;

    const hasBack = state.isDoubleSided && !!state.slots.back.canvas;
    pvcPrintEngine.setCards({
      frontCanvas: state.slots.front.canvas,
      backCanvas: hasBack ? state.slots.back.canvas : null,
      docType: state.docType
    });

    const btnDownloadBoth = document.getElementById('btn-download-both-pdf');
    const btnDownloadA4 = document.getElementById('btn-download-a4-pdf');
    const btnDownloadBack = document.getElementById('btn-download-back-pdf');
    const btnDownloadBackPng = document.getElementById('btn-download-back-png');
    const btnDownloadFront = document.getElementById('btn-download-front-pdf');

    if (elements.selectPvcPrintMode) {
      const optBoth = elements.selectPvcPrintMode.querySelector('option[value="both"]');
      const optBack = elements.selectPvcPrintMode.querySelector('option[value="back"]');
      if (optBoth) optBoth.disabled = !hasBack;
      if (optBack) optBack.disabled = !hasBack;
    }

    if (!hasBack) {

      if (elements.selectPvcPrintMode) elements.selectPvcPrintMode.value = 'front';
      if (btnDownloadBoth) btnDownloadBoth.style.display = 'none';
      if (btnDownloadA4) btnDownloadA4.style.display = 'none';
      if (btnDownloadBack) btnDownloadBack.style.display = 'none';
      if (btnDownloadBackPng) btnDownloadBackPng.style.display = 'none';
      if (btnDownloadFront) {
        btnDownloadFront.classList.remove('btn-secondary');
        btnDownloadFront.classList.add('btn-primary');
        btnDownloadFront.style.gridColumn = '1 / -1';
        btnDownloadFront.style.height = '46px';
        btnDownloadFront.innerHTML = '<i data-lucide="file-down" style="width: 18px; height: 18px;"></i><span>Download CR80 PVC PDF (Front Side)</span>';
      }
      if (elements.btnViewBoth) elements.btnViewBoth.style.display = 'none';
      if (elements.btnViewBack) elements.btnViewBack.style.display = 'none';
      if (elements.btnViewFront) elements.btnViewFront.classList.add('active');
      pvcPrintEngine.updateConfig({ viewMode: 'front', printMode: 'front' });
    } else {

      if (elements.selectPvcPrintMode) elements.selectPvcPrintMode.value = 'both';
      if (btnDownloadBoth) {
        btnDownloadBoth.style.display = 'inline-flex';
        btnDownloadBoth.innerHTML = '<i data-lucide="layers" style="width: 18px; height: 18px;"></i><span>Download Both Sides PDF (2-Page CR80)</span>';
      }
      if (btnDownloadA4) {
        btnDownloadA4.style.display = 'inline-flex';
      }
      if (btnDownloadBack) btnDownloadBack.style.display = 'inline-flex';
      if (btnDownloadBackPng) btnDownloadBackPng.style.display = 'inline-flex';
      if (btnDownloadFront) {
        btnDownloadFront.classList.remove('btn-primary');
        btnDownloadFront.classList.add('btn-secondary');
        btnDownloadFront.style.gridColumn = '';
        btnDownloadFront.style.height = '';
        btnDownloadFront.innerHTML = '<i data-lucide="file-down" style="width: 14px; height: 14px;"></i><span>Front PDF</span>';
      }
      if (elements.btnViewBoth) {
        elements.btnViewBoth.style.display = 'inline-flex';
        elements.btnViewBoth.classList.add('active');
      }
      if (elements.btnViewBack) elements.btnViewBack.style.display = 'inline-flex';
      if (elements.btnViewFront) elements.btnViewFront.classList.remove('active');
      pvcPrintEngine.updateConfig({ viewMode: 'both', printMode: 'both' });
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }

    syncPvcSettingsToEngine();
  }

  function syncPvcSettingsToEngine() {
    if (!pvcPrintEngine) return;

    const preset = elements.selectCardPreset?.value || 'cr80';
    let width = 85.60;
    let height = 53.98;

    if (preset === 'custom') {
      width = parseFloat(elements.inputCardWidth?.value || '85.60');
      height = parseFloat(elements.inputCardHeight?.value || '53.98');
    } else {
      if (elements.inputCardWidth) elements.inputCardWidth.value = '85.60';
      if (elements.inputCardHeight) elements.inputCardHeight.value = '53.98';
    }

    const isLandscape = elements.btnOriLandscape?.classList.contains('active') ?? true;
    const fitMode = elements.selectPvcFitMode?.value || 'auto';
    const printMode = elements.selectPvcPrintMode?.value || 'both';
    const duplexEdge = elements.selectPvcDuplexEdge?.value || 'long';
    const offsetX = parseFloat(elements.inputOffsetX?.value || '0.0');
    const offsetY = parseFloat(elements.inputOffsetY?.value || '0.0');

    pvcPrintEngine.updateConfig({
      cardWidth: width,
      cardHeight: height,
      orientation: isLandscape ? 'landscape' : 'portrait',
      fitMode: fitMode,
      printMode: printMode,
      duplexEdge: duplexEdge,
      offsetX: offsetX,
      offsetY: offsetY
    });
  }

  async function loadSampleDocument(type) {
    selectDocumentType(type);

    state.pdfDoc = null;
    state.activeSlot = 'front';
    state.slots.front.canvas = null;
    state.slots.back.canvas = null;
    state.slots.back.cropBox = null;

    if (type === 'pan') {
      state.sourceCanvas = CardCraftSamples.createSamplePanCanvas();
      state.backSourceCanvas = null;
    } else if (type === 'aadhaar') {
      state.sourceCanvas = CardCraftSamples.createSampleAadhaarCanvas();
      state.backSourceCanvas = null;
    } else if (type === 'ayushman') {
      state.sourceCanvas = CardCraftSamples.createSampleAyushmanCanvas('front');
      state.backSourceCanvas = CardCraftSamples.createSampleAyushmanCanvas('back');
    } else {
      state.sourceCanvas = CardCraftSamples.createSampleVoterCanvas();
      state.backSourceCanvas = null;
    }

    if (elements.pdfPagesSection) elements.pdfPagesSection.style.display = 'none';

    goToStep(3);
  }

  async function loadSingleCardSample(type = 'pan') {
    selectDocumentType(type);
    const sampleCanvas = CardCraftSamples.createSampleSingleCardCanvas(type);
    state.sourceCanvas = sampleCanvas;
    state.backSourceCanvas = null;
    state.pdfDoc = null;
    if (elements.pdfPagesSection) elements.pdfPagesSection.style.display = 'none';

    goToStep(3);
  }

  function showToast(type = 'info', title = '', message = '') {
    const formatted = title && message
      ? `${title}: ${message}`
      : (title || message || '');

    if (window.Utils && typeof window.Utils.showToast === 'function') {
      window.Utils.showToast(formatted, type);
      return;
    }

    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast-message toast-${type}`;

    const textEl = document.createElement('span');
    textEl.className = 'toast-text';
    textEl.textContent = formatted;

    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Close notification');
    closeBtn.textContent = '\u00d7';

    toast.appendChild(textEl);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    const removeToast = () => {
      toast.classList.add('toast-dismissing');
      setTimeout(() => {
        if (typeof toast.remove === 'function') {
          toast.remove();
        } else if (toast.parentElement) {
          toast.parentElement.removeChild(toast);
        }
      }, 250);
    };

    closeBtn.addEventListener('click', removeToast);
    setTimeout(() => {
      if (toast.parentElement) removeToast();
    }, 3500);
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    if (elements.btnStartWorkspace) {
      elements.btnStartWorkspace.addEventListener('click', () => goToStep(1));
    }
    if (elements.btnHowItWorks) {
      elements.btnHowItWorks.addEventListener('click', () => {
        const section = document.getElementById('section-how-it-works');
        if (section) section.scrollIntoView({ behavior: 'smooth' });
      });
    }
    if (elements.btnBackLanding) {
      elements.btnBackLanding.addEventListener('click', showLandingView);
    }

    elements.docCards.forEach(card => {
      card.addEventListener('click', () => {
        selectDocumentType(card.dataset.doctype);
      });
    });

    if (elements.btnDocContinue) {
      elements.btnDocContinue.addEventListener('click', () => goToStep(2));
    }

    const btnSamplePan = document.getElementById('btn-sample-pan');
    const btnSampleAadhaar = document.getElementById('btn-sample-aadhaar');
    const btnSampleVoter = document.getElementById('btn-sample-voter');
    const btnSampleAyushman = document.getElementById('btn-sample-ayushman');

    if (btnSamplePan) btnSamplePan.addEventListener('click', () => loadSampleDocument('pan'));
    if (btnSampleAadhaar) btnSampleAadhaar.addEventListener('click', () => loadSampleDocument('aadhaar'));
    if (btnSampleVoter) btnSampleVoter.addEventListener('click', () => loadSampleDocument('voter'));
    if (btnSampleAyushman) btnSampleAyushman.addEventListener('click', () => loadSampleDocument('ayushman'));

    if (elements.dropzone && elements.fileInput) {
      elements.dropzone.addEventListener('click', () => elements.fileInput.click());

      elements.dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        elements.dropzone.classList.add('dragover');
      });

      elements.dropzone.addEventListener('dragleave', () => {
        elements.dropzone.classList.remove('dragover');
      });

      elements.dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        elements.dropzone.classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          handleFileSelected(e.dataTransfer.files[0]);
        }
      });

      elements.fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          handleFileSelected(e.target.files[0]);
        }
      });
    }

    const btnWidthDec = document.getElementById('btn-crop-width-dec');
    const btnWidthInc = document.getElementById('btn-crop-width-inc');
    const btnHeightDec = document.getElementById('btn-crop-height-dec');
    const btnHeightInc = document.getElementById('btn-crop-height-inc');

    if (window.CardCraftCropper && window.CardCraftCropper.attachHoldRepeat) {
      if (btnWidthDec) window.CardCraftCropper.attachHoldRepeat(btnWidthDec, () => cropEditor && cropEditor.adjustWidth(-6));
      if (btnWidthInc) window.CardCraftCropper.attachHoldRepeat(btnWidthInc, () => cropEditor && cropEditor.adjustWidth(6));
      if (btnHeightDec) window.CardCraftCropper.attachHoldRepeat(btnHeightDec, () => cropEditor && cropEditor.adjustHeight(-6));
      if (btnHeightInc) window.CardCraftCropper.attachHoldRepeat(btnHeightInc, () => cropEditor && cropEditor.adjustHeight(6));
    }

    const btnCropZoomIn = document.getElementById('btn-crop-zoom-in');
    const btnCropZoomOut = document.getElementById('btn-crop-zoom-out');
    const cropZoomSlider = document.getElementById('crop-zoom-slider');
    const btnCropFit = document.getElementById('btn-crop-fit');
    const btnCropCenter = document.getElementById('btn-crop-center');

    if (window.CardCraftCropper && window.CardCraftCropper.attachHoldRepeat) {
      if (btnCropZoomIn) window.CardCraftCropper.attachHoldRepeat(btnCropZoomIn, () => cropEditor && cropEditor.zoomIn());
      if (btnCropZoomOut) window.CardCraftCropper.attachHoldRepeat(btnCropZoomOut, () => cropEditor && cropEditor.zoomOut());
    }
    if (cropZoomSlider) {
      cropZoomSlider.addEventListener('input', (e) => {
        if (cropEditor) cropEditor.setZoom(parseFloat(e.target.value) / 100);
      });
    }
    if (btnCropFit) btnCropFit.addEventListener('click', () => cropEditor && cropEditor.fitToScreen());
    if (btnCropCenter) btnCropCenter.addEventListener('click', () => cropEditor && cropEditor.centerSelection());

    const btnNudgeLeft = document.getElementById('btn-nudge-left');
    const btnNudgeRight = document.getElementById('btn-nudge-right');
    const btnNudgeUp = document.getElementById('btn-nudge-up');
    const btnNudgeDown = document.getElementById('btn-nudge-down');

    if (window.CardCraftCropper && window.CardCraftCropper.attachHoldRepeat) {
      if (btnNudgeLeft) window.CardCraftCropper.attachHoldRepeat(btnNudgeLeft, () => cropEditor && cropEditor.nudge(-6, 0));
      if (btnNudgeRight) window.CardCraftCropper.attachHoldRepeat(btnNudgeRight, () => cropEditor && cropEditor.nudge(6, 0));
      if (btnNudgeUp) window.CardCraftCropper.attachHoldRepeat(btnNudgeUp, () => cropEditor && cropEditor.nudge(0, -6));
      if (btnNudgeDown) window.CardCraftCropper.attachHoldRepeat(btnNudgeDown, () => cropEditor && cropEditor.nudge(0, 6));
    }

    const btnToggleHandles = document.getElementById('btn-toggle-handles');
    const btnToggleHandlesText = document.getElementById('btn-toggle-handles-text');
    if (btnToggleHandles) {
      btnToggleHandles.addEventListener('click', () => {
        if (cropEditor) {
          const isAdvanced = cropEditor.toggleAdvancedMode();
          if (btnToggleHandlesText) {
            btnToggleHandlesText.textContent = isAdvanced ? 'Hide 8 Handles' : 'Show 8 Handles';
          }
          btnToggleHandles.classList.toggle('active', isAdvanced);
        }
      });
    }

    const sliderFineRot = document.getElementById('crop-fine-rotation-slider');
    const btnFineRotLeft = document.getElementById('btn-rotate-fine-left');
    const btnFineRotRight = document.getElementById('btn-rotate-fine-right');
    const btnFineRotReset = document.getElementById('btn-rotate-reset');

    if (sliderFineRot) {
      sliderFineRot.addEventListener('input', (e) => {
        if (cropEditor) cropEditor.setFineRotation(parseFloat(e.target.value), false);
      });
      sliderFineRot.addEventListener('change', () => {
        if (cropEditor) cropEditor.recordHistory();
      });
    }

    if (window.CardCraftCropper && window.CardCraftCropper.attachHoldRepeat) {
      if (btnFineRotLeft) window.CardCraftCropper.attachHoldRepeat(btnFineRotLeft, () => cropEditor && cropEditor.adjustFineRotation(-0.5));
      if (btnFineRotRight) window.CardCraftCropper.attachHoldRepeat(btnFineRotRight, () => cropEditor && cropEditor.adjustFineRotation(0.5));
    }
    if (btnFineRotReset) {
      btnFineRotReset.addEventListener('click', () => cropEditor && cropEditor.resetFineRotation());
    }

    const btnCropRotate = document.getElementById('btn-crop-rotate');
    const btnCropRotateLeft = document.getElementById('btn-crop-rotate-left');
    const btnCropRotateRight = document.getElementById('btn-crop-rotate-right');

    if (btnCropRotateLeft) btnCropRotateLeft.addEventListener('click', () => cropEditor && cropEditor.rotateLeft());
    if (btnCropRotateRight) btnCropRotateRight.addEventListener('click', () => cropEditor && cropEditor.rotateRight());
    if (btnCropRotate) btnCropRotate.addEventListener('click', () => cropEditor && cropEditor.rotateRight());

    const btnCropGridToggle = document.getElementById('btn-crop-grid-toggle');
    if (btnCropGridToggle) {
      btnCropGridToggle.addEventListener('click', () => {
        if (cropEditor) {
          const isShown = cropEditor.toggleGrid();
          btnCropGridToggle.classList.toggle('active', isShown);
        }
      });
    }

    const btnCropUndo = document.getElementById('btn-crop-undo');
    const btnCropRedo = document.getElementById('btn-crop-redo');
    const btnCropReset = document.getElementById('btn-crop-reset');
    const btnCropAuto = document.getElementById('btn-crop-auto');
    const btnCropApply = document.getElementById('btn-crop-apply');
    const selectCropAspect = document.getElementById('select-crop-aspect');
    const btnMaskAadhaar = document.getElementById('btn-mask-aadhaar');
    const btnClearMask = document.getElementById('btn-clear-mask');

    if (btnCropUndo) btnCropUndo.addEventListener('click', () => cropEditor && cropEditor.undo());
    if (btnCropRedo) btnCropRedo.addEventListener('click', () => cropEditor && cropEditor.redo());
    if (btnCropReset) btnCropReset.addEventListener('click', () => cropEditor && cropEditor.reset());

    if (btnCropAuto) {
      btnCropAuto.addEventListener('click', async () => {
        if (cropEditor) {
          const isBackSingleFile = state.activeSlot === 'back' && Boolean(state.backSourceCanvas);
          const detectType = (isBackSingleFile && state.docType !== 'ayushman') ? 'single' : state.docType;
          const slotIdx = (state.activeSlot === 'back' && !state.backSourceCanvas) ? 1 : 0;
          await cropEditor.autoFix(detectType, slotIdx);
        } else {
          initCropStep();
        }
      });
    }

    const btnModeAuto = document.getElementById('btn-mode-auto');
    const btnModeManual = document.getElementById('btn-mode-manual');
    if (btnModeAuto) {
      btnModeAuto.addEventListener('click', () => {
        if (cropEditor) {
          const isBackSingleFile = state.activeSlot === 'back' && Boolean(state.backSourceCanvas);
          const detectType = (isBackSingleFile && state.docType !== 'ayushman') ? 'single' : state.docType;
          const slotIdx = (state.activeSlot === 'back' && !state.backSourceCanvas) ? 1 : 0;
          cropEditor.autoFix(detectType, slotIdx);
          cropEditor.setMode('auto');
        } else {
          initCropStep();
        }
      });
    }
    if (btnModeManual) {
      btnModeManual.addEventListener('click', () => {
        if (cropEditor) {
          cropEditor.setMode('manual');
        }
      });
    }

    if (selectCropAspect) {
      selectCropAspect.addEventListener('change', (e) => {
        if (!cropEditor) return;
        const val = e.target.value;
        if (val === 'custom') {
          const input = prompt('Enter custom aspect ratio as Width:Height (e.g. 16:9, 4:3, or 1.586):', '16:9');
          if (input) {
            let ratio = parseFloat(input);
            if (input.includes(':')) {
              const parts = input.split(':').map(Number);
              if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
                ratio = parts[0] / parts[1];
              }
            }
            if (ratio > 0.1 && ratio < 10) {
              cropEditor.setAspectRatio('custom', ratio);
              showToast('info', 'Custom Aspect Ratio', `Ratio set to ${ratio.toFixed(3)}:1`);
            } else {
              selectCropAspect.value = cropEditor.aspectRatioMode || 'cr80';
            }
          } else {
            selectCropAspect.value = cropEditor.aspectRatioMode || 'cr80';
          }
        } else {
          cropEditor.setAspectRatio(val);
        }
      });
    }

    if (btnMaskAadhaar) {
      btnMaskAadhaar.addEventListener('click', () => {
        if (cropEditor) {
          cropEditor.addAadhaarMaskPreset();
          showToast('success', 'Privacy Mask Applied', 'Redacted first 8 digits for privacy.');
        }
      });
    }

    if (btnClearMask) {
      btnClearMask.addEventListener('click', () => {
        if (cropEditor) {
          cropEditor.clearRedactions();
          showToast('info', 'Masks Cleared', 'Removed all redaction masks.');
        }
      });
    }

    if (elements.btnSlotFront) {
      elements.btnSlotFront.addEventListener('click', () => switchActiveSlot('front'));
    }
    if (elements.btnSlotBack) {
      elements.btnSlotBack.addEventListener('click', () => switchActiveSlot('back'));
    }

    if (elements.btnUploadBackSide && elements.fileInputBack) {
      elements.btnUploadBackSide.addEventListener('click', () => elements.fileInputBack.click());
      elements.fileInputBack.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          handleBackSideUpload(e.target.files[0]);
        }
      });
    }

    if (btnCropApply) {
      btnCropApply.addEventListener('click', () => {
        if (cropEditor) {
          state.slots[state.activeSlot].cropBox = { ...cropEditor.cropBox };
          state.slots[state.activeSlot].fineRotation = cropEditor.fineRotation || 0;
          state.slots[state.activeSlot].canvas = cropEditor.getCroppedCanvas();
        }
        goToStep(4);
      });
    }

    const btnEditCrop = document.getElementById('btn-edit-crop');
    const btnBackToCrop = document.getElementById('btn-back-to-crop');
    const btnReplaceDoc = document.getElementById('btn-replace-doc');
    const btnReplaceDocBottom = document.getElementById('btn-replace-doc-bottom');

    if (btnEditCrop) {
      btnEditCrop.addEventListener('click', () => {
        goToStep(3);
        showToast('info', 'Crop Editor', 'Adjust card boundaries without re-uploading.');
      });
    }
    if (btnBackToCrop) {
      btnBackToCrop.addEventListener('click', () => goToStep(3));
    }

    const handleReplaceDoc = () => {
      if (elements.fileInput) elements.fileInput.value = '';
      if (elements.fileInputBack) elements.fileInputBack.value = '';
      state.uploadedFile = null;
      state.pdfDoc = null;
      state.selectedPdfPage = 1;
      state.sourceCanvas = null;
      state.backSourceCanvas = null;
      state.detectedBoxes = [];
      state.isDoubleSided = false;
      state.activeSlot = 'front';
      state.slots.front = { canvas: null, cropBox: null, fineRotation: 0, source: 'primary', label: 'Front Side' };
      state.slots.back = { canvas: null, cropBox: null, fineRotation: 0, source: 'primary', label: 'Back Side' };
      if (cropEditor) {
        cropEditor.sourceCanvas = null;
        cropEditor.originalSource = null;
        cropEditor.fineRotation = 0;
        cropEditor.updateFineRotationUI();
        cropEditor.history = [];
        cropEditor.historyIndex = -1;
        cropEditor.redactions = [];
      }
      goToStep(2);
      showToast('info', 'Replace Document', 'Please upload or drop your new document.');
    };

    if (btnReplaceDoc) btnReplaceDoc.addEventListener('click', handleReplaceDoc);
    if (btnReplaceDocBottom) btnReplaceDocBottom.addEventListener('click', handleReplaceDoc);

    elements.stepItems.forEach(item => {
      item.addEventListener('click', () => {
        const targetStep = parseInt(item.dataset.step, 10);
        if (targetStep < state.currentStep || (targetStep === 3 && state.sourceCanvas) || (targetStep === 4 && cropEditor)) {
          goToStep(targetStep);
        }
      });
    });

    document.querySelectorAll('.btn-step-back').forEach(btn => {
      btn.addEventListener('click', () => {
        goToStep(state.currentStep - 1);
      });
    });

    if (elements.btnViewBoth) {
      elements.btnViewBoth.addEventListener('click', () => {
        setActiveViewBtn(elements.btnViewBoth);
        if (pvcPrintEngine) pvcPrintEngine.updateConfig({ viewMode: 'both' });
      });
    }
    if (elements.btnViewFront) {
      elements.btnViewFront.addEventListener('click', () => {
        setActiveViewBtn(elements.btnViewFront);
        if (pvcPrintEngine) pvcPrintEngine.updateConfig({ viewMode: 'front' });
      });
    }
    if (elements.btnViewBack) {
      elements.btnViewBack.addEventListener('click', () => {
        setActiveViewBtn(elements.btnViewBack);
        if (pvcPrintEngine) pvcPrintEngine.updateConfig({ viewMode: 'back' });
      });
    }

    function setActiveViewBtn(activeBtn) {
      [elements.btnViewBoth, elements.btnViewFront, elements.btnViewBack].forEach(b => {
        if (b) b.classList.remove('active');
      });
      if (activeBtn) activeBtn.classList.add('active');
    }

    if (elements.btnRotateFront) {
      elements.btnRotateFront.addEventListener('click', () => {
        if (pvcPrintEngine) pvcPrintEngine.rotateCard('front', 90);
      });
    }
    if (elements.btnRotateBack) {
      elements.btnRotateBack.addEventListener('click', () => {
        if (pvcPrintEngine) pvcPrintEngine.rotateCard('back', 90);
      });
    }

    const btnZoomIn = document.getElementById('btn-zoom-in');
    const btnZoomOut = document.getElementById('btn-zoom-out');
    const btnZoomFit = document.getElementById('btn-zoom-fit');

    if (btnZoomIn) btnZoomIn.addEventListener('click', () => pvcPrintEngine && pvcPrintEngine.setZoom(pvcPrintEngine.zoom + 0.15));
    if (btnZoomOut) btnZoomOut.addEventListener('click', () => pvcPrintEngine && pvcPrintEngine.setZoom(pvcPrintEngine.zoom - 0.15));
    if (btnZoomFit) btnZoomFit.addEventListener('click', () => pvcPrintEngine && pvcPrintEngine.setZoom(1.0));

    if (elements.btnOriLandscape && elements.btnOriPortrait) {
      elements.btnOriLandscape.addEventListener('click', () => {
        elements.btnOriLandscape.classList.add('active');
        elements.btnOriPortrait.classList.remove('active');
        syncPvcSettingsToEngine();
      });
      elements.btnOriPortrait.addEventListener('click', () => {
        elements.btnOriPortrait.classList.add('active');
        elements.btnOriLandscape.classList.remove('active');
        syncPvcSettingsToEngine();
      });
    }

    if (elements.selectCardPreset) {
      elements.selectCardPreset.addEventListener('change', () => {
        syncPvcSettingsToEngine();
      });
    }

    [
      elements.selectPvcFitMode,
      elements.inputCardWidth,
      elements.inputCardHeight,
      elements.selectPvcPrintMode,
      elements.selectPvcDuplexEdge,
      elements.inputOffsetX,
      elements.inputOffsetY
    ].forEach(el => {
      if (el) {
        el.addEventListener('input', syncPvcSettingsToEngine);
        el.addEventListener('change', syncPvcSettingsToEngine);
      }
    });

    function bindPrintDownload(btn, loadingText, iconName, label, successTitle, formatSuccessMessage, errorTitle, errorFallback, exportFn) {
      if (!btn) return;
      btn.addEventListener('click', async () => {
        if (!pvcPrintEngine || btn.dataset.loadingActive === '1') return;
        setButtonLoading(btn, loadingText);
        try {
          await new Promise(resolve => {
            if (typeof window.requestAnimationFrame === 'function') {
              window.requestAnimationFrame(() => setTimeout(resolve, 45));
            } else {
              setTimeout(resolve, 60);
            }
          });
          const fn = await exportFn();
          showToast('success', successTitle, formatSuccessMessage(fn));
        } catch (err) {
          console.error(err);
          showToast('error', errorTitle, (err && err.message) || errorFallback);
        } finally {
          resetButtonLoading(btn, iconName, label);
        }
      });
    }

    bindPrintDownload(
      elements.btnDownloadBothPdf,
      'Compiling 2-Page CR80 PDF...',
      'layers',
      'Download Both Sides PDF (2-Page CR80)',
      'Both Sides PDF Exported',
      fn => `Generated 2-page exact CR80 physical PDF: ${fn}`,
      'Export Failed',
      'Could not compile Both Sides PDF.',
      () => pvcPrintEngine.downloadBothSidesPdf(`CARDCRAFT_${state.docType.toUpperCase()}`)
    );

    bindPrintDownload(
      elements.btnDownloadA4Pdf,
      'Compiling A4 Two-Side PDF...',
      'file-text',
      'A4 Two-Side PDF',
      'A4 Two-Side PDF Exported',
      fn => `Generated 1-page A4 side-by-side sheet: ${fn}`,
      'Export Failed',
      'Could not export A4 Two-Side PDF.',
      () => pvcPrintEngine.downloadA4TwoSidePdf(`CARDCRAFT_${state.docType.toUpperCase()}`)
    );

    bindPrintDownload(
      elements.btnDownloadFrontPdf,
      'Exporting Front...',
      'file-down',
      'Front PDF',
      'Front PDF Exported',
      fn => `Exported Front CR80 PDF: ${fn}`,
      'Export Failed',
      'Could not export Front PDF.',
      () => pvcPrintEngine.downloadFrontPdf(`CARDCRAFT_${state.docType.toUpperCase()}`)
    );

    bindPrintDownload(
      elements.btnDownloadBackPdf,
      'Exporting Back...',
      'file-down',
      'Back PDF',
      'Back PDF Exported',
      fn => `Exported Back CR80 PDF: ${fn}`,
      'Export Failed',
      'Could not export Back PDF.',
      () => pvcPrintEngine.downloadBackPdf(`CARDCRAFT_${state.docType.toUpperCase()}`)
    );

    bindPrintDownload(
      elements.btnDownloadFrontPng,
      'Exporting Front PNG...',
      'image',
      'Front PNG',
      'Front PNG Downloaded',
      fn => `Saved 300 DPI image: ${fn}`,
      'PNG Export Failed',
      'Could not export Front PNG.',
      () => pvcPrintEngine.downloadFrontPng(`CARDCRAFT_${state.docType.toUpperCase()}`)
    );

    bindPrintDownload(
      elements.btnDownloadBackPng,
      'Exporting Back PNG...',
      'image',
      'Back PNG',
      'Back PNG Downloaded',
      fn => `Saved 300 DPI image: ${fn}`,
      'PNG Export Failed',
      'Could not export Back PNG.',
      () => pvcPrintEngine.downloadBackPng(`CARDCRAFT_${state.docType.toUpperCase()}`)
    );

    if (elements.btnPrintNow) {
      elements.btnPrintNow.addEventListener('click', () => {
        if (!pvcPrintEngine) return;
        try {
          pvcPrintEngine.printNow();
        } catch (err) {
          showToast('error', 'Print Error', err.message);
        }
      });
    }

    function setButtonLoading(btn, text) {
      if (!btn || btn.dataset.loadingActive === '1') return;
      btn.dataset.loadingActive = '1';
      btn.dataset.prevHtml = btn.innerHTML;
      btn.disabled = true;
      btn.classList.add('is-loading');
      btn.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span> <span>${text}</span>`;
    }

    function resetButtonLoading(btn, iconName, label) {
      if (!btn) return;
      const prevHtml = btn.dataset.prevHtml;
      delete btn.dataset.loadingActive;
      delete btn.dataset.prevHtml;
      btn.classList.remove('is-loading');
      btn.disabled = false;
      if (prevHtml) {
        btn.innerHTML = prevHtml;
      } else {
        btn.innerHTML = `<i data-lucide="${iconName}" style="width: 14px; height: 14px;"></i> <span>${label}</span>`;
      }
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    }

    const btnOpenPrivacy = document.getElementById('btn-open-privacy');
    const btnClosePrivacy = document.getElementById('btn-close-privacy');
    if (btnOpenPrivacy && elements.privacyModal) {
      btnOpenPrivacy.addEventListener('click', () => elements.privacyModal.classList.add('open'));
    }
    if (btnClosePrivacy && elements.privacyModal) {
      btnClosePrivacy.addEventListener('click', () => elements.privacyModal.classList.remove('open'));
    }

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('open');
        }
      });
    });

    function purgeMemory() {
      state.uploadedFile = null;
      state.pdfDoc = null;
      state.sourceCanvas = null;
      state.backSourceCanvas = null;
      state.slots.front.canvas = null;
      state.slots.front.cropBox = null;
      state.slots.back.canvas = null;
      state.slots.back.cropBox = null;
      state.detectedBoxes = [];
      if (elements.fileInput) elements.fileInput.value = '';
      if (elements.fileInputBack) elements.fileInputBack.value = '';
      if (cropEditor && typeof cropEditor.destroy === 'function') {
        try { cropEditor.destroy(); } catch (e) {}
      }
      cropEditor = null;
      goToStep(1);
    }

    const btnResetWorkspace = document.getElementById('btn-reset-workspace');
    if (btnResetWorkspace) {
      btnResetWorkspace.addEventListener('click', () => {
        if (confirm('Reset workspace and purge all uploaded document data from browser memory?')) {
          purgeMemory();
          showToast('info', 'Workspace Purged', 'All document images and memory safely cleared.');
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initElements();
    bindEvents();
    selectDocumentType('pan');

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  });

  function resetToolState() {
    state.uploadedFile = null;
    state.pdfDoc = null;
    state.sourceCanvas = null;
    state.backSourceCanvas = null;
    state.slots.front.canvas = null;
    state.slots.front.cropBox = null;
    state.slots.back.canvas = null;
    state.slots.back.cropBox = null;
    state.detectedBoxes = [];
    if (elements.fileInput) elements.fileInput.value = '';
    if (elements.fileInputBack) elements.fileInputBack.value = '';
    if (cropEditor && typeof cropEditor.destroy === 'function') {
      try { cropEditor.destroy(); } catch (e) {}
    }
    cropEditor = null;
    goToStep(1);
  }

  window.CardCraftApp = {
    state,
    goToStep,
    loadSampleDocument,
    loadSingleCardSample,
    showToast,
    reset: resetToolState,
    handleFileSelected,
    getCropEditor: () => cropEditor,
    getPvcPrintEngine: () => pvcPrintEngine
  };

  window.PVCCardMaker = {
    init: () => {
      initElements();
      bindEvents();
      selectDocumentType('pan');
    },
    open: () => {
      if (!elements.workspaceView) {
        initElements();
        bindEvents();
        selectDocumentType('pan');
      }
      goToStep(state.currentStep || 1);
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    },
    reset: resetToolState,
    handleFiles: (files) => {
      if (files && files.length > 0) {
        goToStep(2);
        handleFileSelected(files[0]);
      }
    },
    app: window.CardCraftApp
  };
})();
