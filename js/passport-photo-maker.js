/* ==========================================================================
   Veltora — Passport Photo Maker (100% Client-Side, 300 DPI Export)
   Upload -> Edit & Frame -> Background & Size Settings -> Print Grid -> Export
   ========================================================================== */

const PassportPhotoMaker = (() => {
  'use strict';

  const DPI = 300;
  const PREVIEW_DPI = 96;
  const MINI_PREVIEW_DPI = 56;
  const MM_PER_INCH = 25.4;
  const MAX_PHOTOS_PER_ROW = 6;
  const MAX_FILE_BYTES = 50 * 1024 * 1024;
  const WORKING_MAX_PX = 2400;
  const IMGLY_VERSION = '1.7.0';
  const IMGLY_ESM_URL = `https://cdn.jsdelivr.net/npm/@imgly/background-removal@${IMGLY_VERSION}/+esm`;
  const IMGLY_PUBLIC_PATH = `https://staticimgly.com/@imgly/background-removal-data/${IMGLY_VERSION}/dist/`;
  const TASKS_VISION_VERSION = '0.10.18';
  const TASKS_VISION_ESM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/+esm`;
  const TASKS_VISION_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`;
  const SELFIE_TFLITE_URL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
  const SEG_MAX_DIM = 1024;
  const IMGLY_MAX_DIM = 1400;
  const TRANSFORMERS_VERSION = '3.3.3';
  const TRANSFORMERS_ESM = `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${TRANSFORMERS_VERSION}/+esm`;
  const RMBG_MODEL_ID = 'briaai/RMBG-1.4';
  const MEDIAPIPE_VERSION = '0.1.1675465747';
  const MEDIAPIPE_BASE_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@${MEDIAPIPE_VERSION}`;

  const ALLOWED_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp']);
  const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

  const PHOTO_PRESETS = {
    'indian-passport': { id: 'indian-passport', label: 'Indian Passport', w: 35, h: 45, unit: 'mm' },
    'standard-passport': { id: 'standard-passport', label: 'Standard Passport', w: 35, h: 45, unit: 'mm' },
    'visa': { id: 'visa', label: 'Visa Photo', w: 2, h: 2, unit: 'in' },
    'us-passport': { id: 'us-passport', label: 'US Passport', w: 2, h: 2, unit: 'in' },
    'custom': { id: 'custom', label: 'Custom Size', w: 35, h: 45, unit: 'mm' }
  };

  const PAPER_PRESETS = {
    'a4': { id: 'a4', label: 'A4', w: 210, h: 297 },
    'a5': { id: 'a5', label: 'A5', w: 148, h: 210 },
    '4r': { id: '4r', label: '4R (4×6 in)', w: 102, h: 152 },
    '5r': { id: '5r', label: '5R (5×7 in)', w: 127, h: 178 },
    'custom': { id: 'custom', label: 'Custom Paper', w: 210, h: 297 }
  };

  const BG_PRESETS = {
    'original': { id: 'original', label: 'Original', color: null },
    'white': { id: 'white', label: 'White', color: '#FFFFFF' },
    'light-blue': { id: 'light-blue', label: 'Light Blue', color: '#CBE6FF' },
    'blue': { id: 'blue', label: 'Blue', color: '#2563EB' },
    'red': { id: 'red', label: 'Red', color: '#DC2626' },
    'grey': { id: 'grey', label: 'Grey', color: '#D1D5DB' },
    'custom': { id: 'custom', label: 'Custom', color: '#E2E8F0' }
  };

  const DEFAULT_STATE = () => ({
    step: 1,
    hasImage: false,
    objectUrl: null,
    fileName: '',
    fileSize: 0,
    fileType: '',
    origWidth: 0,
    origHeight: 0,
    sourceCanvas: null,
    hasSourceAlpha: false,
    foregroundCanvas: null,
    alphaMaskCanvas: null,
    compositedCanvas: null,
    segState: 'idle', // 'idle' | 'loading' | 'ready' | 'native-alpha' | 'unavailable'
    segEngine: '',
    segProgressText: '',
    segError: '',
    edgeFeather: 0.5,
    matteTrim: 0,

    // Transform inside target aspect ratio
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    rotateQuarter: 0, // multiple of 90
    fineAngle: 0,
    showGuide: true,

    // Step 2: Photo Settings
    photoPreset: 'indian-passport',
    customPhotoW: 35,
    customPhotoH: 45,
    customPhotoUnit: 'mm',
    bgPreset: 'original',
    customBgColor: '#CBE6FF',

    // Step 3: Print Sheet Config
    paperPreset: 'a4',
    customPaperW: 210,
    customPaperH: 297,
    orientation: 'portrait',
    copies: 6,
    gapXMm: 4.5,
    gapYMm: 4,
    marginMm: 5,
    cutLines: true,

    // Step 4: Preview & Export
    previewPageIndex: 0,
    previewZoom: 'fit', // 'fit' or number (0.5..1.5)
    isExporting: false
  });

  let state = DEFAULT_STATE();
  let initialized = false;
  let segModelPromise = null;
  let segInstance = null;
  let rmbgPipelinePromise = null;
  let mpVisionSegmenterPromise = null;
  let activeSegToken = 0;
  let dragPointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartOffX = 0;
  let dragStartOffY = 0;
  let printCleanupTimer = null;

  const $ = (id) => document.getElementById(id);

  /**
   * Convert length value from mm or inches into millimeters.
   */
  function toMm(val, unit) {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return unit === 'in' ? n * MM_PER_INCH : n;
  }

  /**
   * Convert millimeters to exact integer pixels at target DPI (default 300).
   */
  function mmToPx(mm, dpi = DPI) {
    return Math.max(1, Math.round((mm / MM_PER_INCH) * dpi));
  }

  /**
   * Resolve active physical passport photo width/height in millimeters.
   */
  function getPhotoDimensionsMm(cfg = state) {
    const preset = PHOTO_PRESETS[cfg.photoPreset] || PHOTO_PRESETS['indian-passport'];
    let wMm;
    let hMm;
    if (cfg.photoPreset === 'custom') {
      wMm = Math.min(180, Math.max(10, toMm(cfg.customPhotoW, cfg.customPhotoUnit) || 35));
      hMm = Math.min(220, Math.max(10, toMm(cfg.customPhotoH, cfg.customPhotoUnit) || 45));
    } else {
      wMm = toMm(preset.w, preset.unit);
      hMm = toMm(preset.h, preset.unit);
    }
    return {
      widthMm: Number(wMm.toFixed(2)),
      heightMm: Number(hMm.toFixed(2)),
      unit: cfg.photoPreset === 'custom' ? cfg.customPhotoUnit : preset.unit,
      rawW: cfg.photoPreset === 'custom' ? Number(cfg.customPhotoW) || 35 : preset.w,
      rawH: cfg.photoPreset === 'custom' ? Number(cfg.customPhotoH) || 45 : preset.h
    };
  }

  /**
   * Resolve active physical print paper width/height in millimeters with orientation applied.
   */
  function getPaperDimensionsMm(cfg = state) {
    const preset = PAPER_PRESETS[cfg.paperPreset] || PAPER_PRESETS['a4'];
    let baseW = cfg.paperPreset === 'custom' ? Math.min(600, Math.max(40, Number(cfg.customPaperW) || 210)) : preset.w;
    let baseH = cfg.paperPreset === 'custom' ? Math.min(800, Math.max(40, Number(cfg.customPaperH) || 297)) : preset.h;
    const minSide = Math.min(baseW, baseH);
    const maxSide = Math.max(baseW, baseH);
    if (cfg.orientation === 'landscape') {
      return { widthMm: Number(maxSide.toFixed(2)), heightMm: Number(minSide.toFixed(2)) };
    }
    return { widthMm: Number(minSide.toFixed(2)), heightMm: Number(maxSide.toFixed(2)) };
  }

  /**
   * Compute multi-page grid geometry strictly enforcing <= 6 photos per row,
   * starting from the left side of the page, equal spacing, and zero shrinking or paper overflow.
   */
  function computeSheetLayout(options = {}) {
    const paperW = Math.max(10, Number(options.paperWidthMm) || 210);
    const paperH = Math.max(10, Number(options.paperHeightMm) || 297);
    const photoW = Math.max(5, Number(options.photoWidthMm) || 35);
    const photoH = Math.max(5, Number(options.photoHeightMm) || 45);
    const copies = Math.min(500, Math.max(1, Math.floor(Number(options.copies) || 1)));
    const gapX = Math.max(0, Number(options.gapXMm ?? 4.5));
    const gapY = Math.max(0, Number(options.gapYMm ?? 4));
    const margin = Math.max(0, Number(options.marginMm ?? 5));

    const availW = paperW - margin * 2;
    const availH = paperH - margin * 2;

    if (photoW > availW + 0.05 || photoH > availH + 0.05) {
      return {
        fits: false,
        reason: `Photo (${photoW.toFixed(1)}×${photoH.toFixed(1)} mm) exceeds printable area (${Math.max(0, availW).toFixed(1)}×${Math.max(0, availH).toFixed(1)} mm). Reduce outer margin or pick a larger paper size.`,
        cols: 0,
        rowsPerPage: 0,
        perPage: 0,
        totalPages: 0,
        pages: []
      };
    }

    const fitCols = Math.max(1, Math.floor((availW + gapX + 1e-6) / (photoW + gapX)));
    const maxCols = Math.min(MAX_PHOTOS_PER_ROW, fitCols);
    const rowsPerPage = Math.max(1, Math.floor((availH + gapY + 1e-6) / (photoH + gapY)));
    const perPage = maxCols * rowsPerPage;
    const totalPages = Math.max(1, Math.ceil(copies / perPage));

    const pages = [];
    let assigned = 0;

    for (let p = 0; p < totalPages; p++) {
      const remaining = copies - assigned;
      const countOnPage = Math.min(perPage, remaining);
      const gridCols = countOnPage <= maxCols ? countOnPage : maxCols;
      const gridWidthMm = gridCols * photoW + Math.max(0, gridCols - 1) * gapX;
      const startXMm = margin;
      const startYMm = margin;
      const rowsUsed = Math.ceil(countOnPage / maxCols);
      const slots = [];

      for (let idx = 0; idx < countOnPage; idx++) {
        const row = Math.floor(idx / maxCols);
        const col = idx % maxCols;
        slots.push({
          copyNumber: assigned + idx + 1,
          row,
          col,
          xMm: startXMm + col * (photoW + gapX),
          yMm: startYMm + row * (photoH + gapY),
          wMm: photoW,
          hMm: photoH
        });
      }

      assigned += countOnPage;
      pages.push({
        pageIndex: p,
        pageNumber: p + 1,
        countOnPage,
        colsUsed: Math.min(maxCols, countOnPage),
        rowsUsed,
        gridWidthMm,
        startXMm,
        startYMm,
        slots
      });
    }

    return {
      fits: true,
      paperW,
      paperH,
      photoW,
      photoH,
      gapX,
      gapY,
      margin,
      copies,
      maxCols,
      rowsPerPage,
      perPage,
      totalPages,
      pages
    };
  }

  /**
   * Release current uploaded image resources and blob URLs cleanly.
   */
  function releaseCurrentImage() {
    if (state.objectUrl) {
      if (window.Utils && typeof Utils.revokeUrl === 'function') {
        Utils.revokeUrl(state.objectUrl);
      } else {
        try { URL.revokeObjectURL(state.objectUrl); } catch (_) {}
      }
      state.objectUrl = null;
    }
    state.sourceCanvas = null;
    state.foregroundCanvas = null;
    state.alphaMaskCanvas = null;
    state.compositedCanvas = null;
    state.hasImage = false;
    state.hasSourceAlpha = false;
    state.segState = 'idle';
    state.segEngine = '';
    state.segProgressText = '';
    state.segError = '';
  }

  /**
   * Detect whether a source canvas contains meaningful transparent background pixels.
   */
  function detectAlphaChannel(canvas) {
    const w = Math.min(canvas.width, 160);
    const h = Math.min(canvas.height, 160);
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const ctx = tmp.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let transparentCount = 0;
    const total = w * h;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 245) transparentCount++;
    }
    return transparentCount > total * 0.015;
  }

  /**
   * Validate an uploaded file against supported image types and size guardrails.
   */
  function validateImageFile(file) {
    if (!file) return 'No file selected.';
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const mime = (file.type || '').toLowerCase();
    if (!ALLOWED_EXTS.has(ext) && !ALLOWED_MIMES.has(mime)) {
      return `Unsupported format "${file.name}". Please upload a JPG, JPEG, PNG, or WebP photograph.`;
    }
    if (!file.size || file.size <= 0) {
      return `The file "${file.name}" appears empty (0 bytes).`;
    }
    if (file.size > MAX_FILE_BYTES) {
      return `File is too large (${Utils.formatBytes(file.size)}). Maximum supported size is 50 MB.`;
    }
    return null;
  }

  /**
   * Load an image File locally into working canvas memory without storing persistently.
   */
  async function loadPhotoFile(file) {
    const validationErr = validateImageFile(file);
    if (validationErr) {
      showError(validationErr);
      return false;
    }

    hideError();
    const prevUrl = state.objectUrl;
    const url = URL.createObjectURL(file);
    if (window.Utils && typeof Utils.trackUrl === 'function') {
      Utils.trackUrl(url);
    }

    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not decode image. The file may be corrupted or in an unsupported encoding.'));
        el.src = url;
      });

      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      if (!natW || !natH) {
        throw new Error('Image dimensions could not be read.');
      }

      // Preserve high resolution while capping oversized camera images to keep browser responsive
      const scale = Math.min(1, WORKING_MAX_PX / Math.max(natW, natH));
      const workW = Math.max(1, Math.round(natW * scale));
      const workH = Math.max(1, Math.round(natH * scale));

      const workCanvas = document.createElement('canvas');
      workCanvas.width = workW;
      workCanvas.height = workH;
      const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
      wCtx.imageSmoothingEnabled = true;
      wCtx.imageSmoothingQuality = 'high';
      wCtx.drawImage(img, 0, 0, workW, workH);

      // Revoke immediately now that pixels are safely in canvas RAM
      if (window.Utils && typeof Utils.revokeUrl === 'function') {
        Utils.revokeUrl(url);
        if (prevUrl) Utils.revokeUrl(prevUrl);
      } else {
        URL.revokeObjectURL(url);
        if (prevUrl) try { URL.revokeObjectURL(prevUrl); } catch (_) {}
      }

      activeSegToken++;
      state.objectUrl = null;
      state.hasImage = true;
      state.fileName = file.name;
      state.fileSize = file.size;
      state.fileType = (file.type || (file.name.split('.').pop() || 'IMAGE')).toUpperCase().replace('IMAGE/', '');
      state.origWidth = natW;
      state.origHeight = natH;
      state.sourceCanvas = workCanvas;
      state.hasSourceAlpha = detectAlphaChannel(workCanvas);
      state.foregroundCanvas = null;
      state.alphaMaskCanvas = null;
      state.compositedCanvas = null;
      state.segState = state.hasSourceAlpha ? 'native-alpha' : 'idle';
      state.segEngine = state.hasSourceAlpha ? 'native-alpha' : '';
      state.segProgressText = '';
      state.segError = '';

      // Reset geometric framing for new image
      state.zoom = 1;
      state.offsetX = 0;
      state.offsetY = 0;
      state.rotateQuarter = 0;
      state.fineAngle = 0;

      // Re-run background segmentation automatically if user already selected a non-original bg
      if (state.bgPreset !== 'original') {
        triggerBackgroundSegmentation();
      } else {
        rebuildCompositedCanvas();
      }

      renderAll();
      if (window.Utils) {
        Utils.showToast(`Loaded "${file.name}" (${natW}×${natH} px)`, 'success', 2400);
      }
      return true;
    } catch (err) {
      if (window.Utils && typeof Utils.revokeUrl === 'function') {
        Utils.revokeUrl(url);
      } else {
        try { URL.revokeObjectURL(url); } catch (_) {}
      }
      showError(err && err.message ? err.message : 'Unable to read image file.');
      return false;
    }
  }

  /**
   * Run high-precision browser ONNX portrait matting via pinned @imgly/background-removal.
   */
  async function runImglyMatting(inputCanvas, onStatus) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('Browser is offline.');
    }

    const scale = Math.min(1, IMGLY_MAX_DIM / Math.max(inputCanvas.width, inputCanvas.height));
    const scaled = document.createElement('canvas');
    scaled.width = Math.max(64, Math.round(inputCanvas.width * scale));
    scaled.height = Math.max(64, Math.round(inputCanvas.height * scale));
    const sCtx = scaled.getContext('2d');
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(inputCanvas, 0, 0, scaled.width, scaled.height);

    const pngBlob = await new Promise((resolve) => scaled.toBlob(resolve, 'image/png'));
    if (!pngBlob) throw new Error('Could not encode image for background removal.');

    const mod = await import(/* webpackIgnore: true */ IMGLY_ESM_URL);
    const removeBg = mod.removeBackground || (mod.default && (mod.default.removeBackground || mod.default));
    if (typeof removeBg !== 'function') {
      throw new Error('@imgly/background-removal module loaded without removeBackground().');
    }

    const runCfg = {
      publicPath: IMGLY_PUBLIC_PATH,
      model: 'isnet_fp16',
      proxyToWorker: true,
      output: { format: 'image/png', type: 'foreground' },
      progress: (key, current, total) => {
        if (!onStatus || !total || total <= 0) return;
        const pct = Math.min(100, Math.round((current / total) * 100));
        const label = String(key || '').toLowerCase().includes('fetch')
          ? `Downloading Deep Hair AI model (${pct}% — cached after first use)...`
          : `Separating subject & fine hair (${pct}%)...`;
        onStatus(label);
      }
    };

    let resultBlob;
    try {
      resultBlob = await Promise.race([
        removeBg(pngBlob, runCfg),
        new Promise((_, rej) => setTimeout(() => rej(new Error('Studio AI model load timed out.')), 90000))
      ]);
    } catch (workerErr) {
      // Retry on main thread if worker spawn is blocked on host CSP
      resultBlob = await Promise.race([
        removeBg(pngBlob, { ...runCfg, proxyToWorker: false }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('Studio AI model timed out.')), 60000))
      ]);
    }

    const outUrl = URL.createObjectURL(resultBlob);
    try {
      const cutImg = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to decode cutout PNG.'));
        img.src = outUrl;
      });

      const fgCanvas = document.createElement('canvas');
      fgCanvas.width = inputCanvas.width;
      fgCanvas.height = inputCanvas.height;
      const fCtx = fgCanvas.getContext('2d', { willReadFrequently: true });
      fCtx.imageSmoothingEnabled = true;
      fCtx.imageSmoothingQuality = 'high';
      fCtx.drawImage(cutImg, 0, 0, fgCanvas.width, fgCanvas.height);

      // Extract normalized alpha channel into alphaMaskCanvas for fast feather/trim edits
      const rawMaskCanvas = document.createElement('canvas');
      rawMaskCanvas.width = scaled.width;
      rawMaskCanvas.height = scaled.height;
      const mCtx = rawMaskCanvas.getContext('2d', { willReadFrequently: true });
      mCtx.drawImage(cutImg, 0, 0, scaled.width, scaled.height);
      const md = mCtx.getImageData(0, 0, scaled.width, scaled.height);
      const px = md.data;
      for (let i = 0; i < px.length; i += 4) {
        const a = px[i + 3];
        px[i] = a;
        px[i + 1] = a;
        px[i + 2] = a;
        px[i + 3] = 255;
      }
      mCtx.putImageData(md, 0, 0);

      return { foregroundCanvas: fgCanvas, alphaMaskCanvas: rawMaskCanvas, engine: 'IS-Net FP16 AI' };
    } finally {
      try { URL.revokeObjectURL(outUrl); } catch (_) {}
    }
  }

  /**
   * Secondary portrait segmentation via pinned @mediapipe/tasks-vision ImageSegmenter.
   */
  async function runTasksVisionSegmentation(inputCanvas) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('Browser is offline.');
    }

    const scale = Math.min(1, SEG_MAX_DIM / Math.max(inputCanvas.width, inputCanvas.height));
    const segIn = document.createElement('canvas');
    segIn.width = Math.max(64, Math.round(inputCanvas.width * scale));
    segIn.height = Math.max(64, Math.round(inputCanvas.height * scale));
    segIn.getContext('2d').drawImage(inputCanvas, 0, 0, segIn.width, segIn.height);

    if (!mpVisionSegmenterPromise) {
      mpVisionSegmenterPromise = (async () => {
        const mod = await import(/* webpackIgnore: true */ TASKS_VISION_ESM);
        const { ImageSegmenter, FilesetResolver } = mod;
        if (!ImageSegmenter || !FilesetResolver) {
          throw new Error('@mediapipe/tasks-vision API unavailable.');
        }
        const vision = await FilesetResolver.forVisionTasks(TASKS_VISION_WASM);
        return ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: SELFIE_TFLITE_URL,
            delegate: 'CPU'
          },
          runningMode: 'IMAGE',
          outputConfidenceMasks: true,
          outputCategoryMask: false
        });
      })().catch((err) => {
        mpVisionSegmenterPromise = null;
        throw err;
      });
    }

    const segmenter = await mpVisionSegmenterPromise;
    const result = segmenter.segment(segIn);
    const mask = result && result.confidenceMasks && result.confidenceMasks[0];
    if (!mask) throw new Error('ImageSegmenter returned no confidence mask.');
    try {
      const mw = mask.width;
      const mh = mask.height;
      const arr = mask.getAsFloat32Array();
      const rawMaskCanvas = document.createElement('canvas');
      rawMaskCanvas.width = mw;
      rawMaskCanvas.height = mh;
      const rCtx = rawMaskCanvas.getContext('2d');
      const imgData = rCtx.createImageData(mw, mh);
      const dst = imgData.data;
      for (let idx = 0; idx < mw * mh; idx++) {
        const val = Math.max(0, Math.min(255, Math.round(arr[idx] * 255)));
        const p = idx * 4;
        dst[p] = val;
        dst[p + 1] = val;
        dst[p + 2] = val;
        dst[p + 3] = 255;
      }
      rCtx.putImageData(imgData, 0, 0);
      return { foregroundCanvas: null, alphaMaskCanvas: rawMaskCanvas, engine: 'MediaPipe Vision' };
    } finally {
      if (typeof mask.close === 'function') mask.close();
    }
  }

  /**
   * Dynamically load pinned @mediapipe/selfie_segmentation script once on demand.
   */
  function loadMediaPipeScript() {
    if (window.SelfieSegmentation) {
      return Promise.resolve(window.SelfieSegmentation);
    }
    if (segModelPromise) return segModelPromise;

    segModelPromise = new Promise((resolve, reject) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        reject(new Error('Browser is offline. Background segmentation requires loading the model over HTTPS.'));
        return;
      }

      const existing = document.getElementById('ppm-mediapipe-script');
      if (existing) existing.remove();

      const script = document.createElement('script');
      script.id = 'ppm-mediapipe-script';
      script.src = `${MEDIAPIPE_BASE_URL}/selfie_segmentation.js`;
      script.async = true;
      script.crossOrigin = 'anonymous';

      const timer = setTimeout(() => {
        segModelPromise = null;
        reject(new Error('Segmentation model download timed out.'));
      }, 20000);

      script.onload = () => {
        clearTimeout(timer);
        if (window.SelfieSegmentation) {
          resolve(window.SelfieSegmentation);
        } else {
          segModelPromise = null;
          reject(new Error('Segmentation library loaded but SelfieSegmentation API was not found.'));
        }
      };

      script.onerror = () => {
        clearTimeout(timer);
        segModelPromise = null;
        reject(new Error('Unable to download background segmentation model from CDN (blocked or offline).'));
      };

      document.head.appendChild(script);
    });

    return segModelPromise;
  }

  /**
   * Tertiary portrait fallback using fixed dual-channel extraction on @mediapipe/selfie_segmentation.
   */
  async function runLegacyMediaPipeSegmentation(inputCanvas) {
    const SelfieSeg = await loadMediaPipeScript();
    if (!segInstance) {
      segInstance = new SelfieSeg({
        locateFile: (file) => `${MEDIAPIPE_BASE_URL}/${file}`
      });
      segInstance.setOptions({ modelSelection: 1 });
    }

    const scale = Math.min(1, SEG_MAX_DIM / Math.max(inputCanvas.width, inputCanvas.height));
    const segIn = document.createElement('canvas');
    segIn.width = Math.max(64, Math.round(inputCanvas.width * scale));
    segIn.height = Math.max(64, Math.round(inputCanvas.height * scale));
    segIn.getContext('2d').drawImage(inputCanvas, 0, 0, segIn.width, segIn.height);

    const maskResult = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Background segmentation timed out.')), 20000);
      segInstance.onResults((results) => {
        clearTimeout(timeout);
        if (results && results.segmentationMask) resolve(results.segmentationMask);
        else reject(new Error('Segmentation returned no mask.'));
      });
      Promise.resolve(segInstance.send({ image: segIn })).catch((err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    const rawMaskCanvas = document.createElement('canvas');
    rawMaskCanvas.width = segIn.width;
    rawMaskCanvas.height = segIn.height;
    const rCtx = rawMaskCanvas.getContext('2d', { willReadFrequently: true });
    rCtx.clearRect(0, 0, segIn.width, segIn.height);
    rCtx.drawImage(maskResult, 0, 0, segIn.width, segIn.height);

    // MediaPipe WebGL masks may populate EITHER alpha (0,0,0,m) OR red luminance (m,m,m,255)
    const imgData = rCtx.getImageData(0, 0, segIn.width, segIn.height);
    const d = imgData.data;
    let minR = 255, maxR = 0, minA = 255, maxA = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] < minR) minR = d[i];
      if (d[i] > maxR) maxR = d[i];
      if (d[i + 3] < minA) minA = d[i + 3];
      if (d[i + 3] > maxA) maxA = d[i + 3];
    }
    const useAlpha = (maxA - minA) >= (maxR - minR);
    for (let i = 0; i < d.length; i += 4) {
      const m = useAlpha ? d[i + 3] : d[i];
      d[i] = m;
      d[i + 1] = m;
      d[i + 2] = m;
      d[i + 3] = 255;
    }
    rCtx.putImageData(imgData, 0, 0);

    return { foregroundCanvas: null, alphaMaskCanvas: rawMaskCanvas, engine: 'Selfie Segmentation' };
  }

  /**
   * Deep studio segmentation using briaai/RMBG-1.4 (1024x1024 quantized ONNX via Transformers.js).
   */
  async function runRmbgSegmentation(inputCanvas, onStatus) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('Browser is offline.');
    }

    if (!rmbgPipelinePromise) {
      rmbgPipelinePromise = (async () => {
        const { AutoModel, AutoProcessor, RawImage, env } = await import(/* webpackIgnore: true */ TRANSFORMERS_ESM);
        if (env) env.allowLocalModels = false;

        const model = await AutoModel.from_pretrained(RMBG_MODEL_ID, {
          dtype: 'q8',
          config: { model_type: 'custom' },
          progress_callback: (info) => {
            if (!onStatus || !info) return;
            if (typeof info.progress === 'number') {
              onStatus(`Refining fine hair & complex edges (${Math.round(info.progress)}%)...`);
            }
          }
        });

        const processor = await AutoProcessor.from_pretrained(RMBG_MODEL_ID, {
          config: {
            do_normalize: true,
            do_pad: false,
            do_rescale: true,
            do_resize: true,
            image_mean: [0.5, 0.5, 0.5],
            feature_extractor_type: 'ImageFeatureExtractor',
            image_std: [1, 1, 1],
            resample: 2,
            rescale_factor: 0.00392156862745098,
            size: { width: 1024, height: 1024 }
          }
        });

        return { model, processor, RawImage };
      })().catch((err) => {
        rmbgPipelinePromise = null;
        throw err;
      });
    }

    const { model, processor, RawImage } = await Promise.race([
      rmbgPipelinePromise,
      new Promise((_, rej) => setTimeout(() => rej(new Error('Studio AI model load timed out.')), 90000))
    ]);

    if (onStatus) onStatus('Generating high-resolution 1024px cutout mask...');
    const scale = Math.min(1, 1024 / Math.max(inputCanvas.width, inputCanvas.height));
    const segIn = document.createElement('canvas');
    segIn.width = Math.max(64, Math.round(inputCanvas.width * scale));
    segIn.height = Math.max(64, Math.round(inputCanvas.height * scale));
    segIn.getContext('2d').drawImage(inputCanvas, 0, 0, segIn.width, segIn.height);

    const pngBlob = await new Promise((resolve) => segIn.toBlob(resolve, 'image/png'));
    const blobUrl = URL.createObjectURL(pngBlob);
    try {
      const rawImg = await RawImage.fromURL(blobUrl);
      const { pixel_values } = await processor(rawImg);
      const { output } = await model({ input: pixel_values });
      const maskImg = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(segIn.width, segIn.height);

      const rawMaskCanvas = document.createElement('canvas');
      rawMaskCanvas.width = segIn.width;
      rawMaskCanvas.height = segIn.height;
      const mCtx = rawMaskCanvas.getContext('2d');
      const imgData = mCtx.createImageData(segIn.width, segIn.height);
      for (let i = 0; i < maskImg.data.length; i++) {
        const v = maskImg.data[i];
        const p = i * 4;
        imgData.data[p] = v;
        imgData.data[p + 1] = v;
        imgData.data[p + 2] = v;
        imgData.data[p + 3] = 255;
      }
      mCtx.putImageData(imgData, 0, 0);
      return { foregroundCanvas: null, alphaMaskCanvas: rawMaskCanvas, engine: 'Deep Studio AI' };
    } finally {
      try { URL.revokeObjectURL(blobUrl); } catch (_) {}
    }
  }

  /**
   * Separable O(N) box filter for Fast Guided Image Filtering.
   */
  function boxFilterFloat(arr, w, h, r) {
    const out = new Float32Array(w * h);
    const tmp = new Float32Array(w * h);
    const inv = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += arr[row + Math.max(0, Math.min(w - 1, x))];
      for (let x = 0; x < w; x++) {
        tmp[row + x] = sum * inv;
        sum += arr[row + Math.min(w - 1, x + r + 1)] - arr[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += tmp[Math.max(0, Math.min(h - 1, y)) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = sum * inv;
        sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
    return out;
  }

  /**
   * Snap low-resolution segmentation boundaries cleanly onto sharp RGB hair/cloth gradients.
   */
  function guidedFilterMask(srcCanvas, maskFloat, w, h, radius = 5, eps = 0.008) {
    const n = w * h;
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    tmp.getContext('2d', { willReadFrequently: true }).drawImage(srcCanvas, 0, 0, w, h);
    const srcD = tmp.getContext('2d').getImageData(0, 0, w, h).data;
    const I = new Float32Array(n);
    const II = new Float32Array(n);
    const IP = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const lum = (0.299 * srcD[i * 4] + 0.587 * srcD[i * 4 + 1] + 0.114 * srcD[i * 4 + 2]) / 255;
      I[i] = lum;
      II[i] = lum * lum;
      IP[i] = lum * maskFloat[i];
    }
    const meanI = boxFilterFloat(I, w, h, radius);
    const meanP = boxFilterFloat(maskFloat, w, h, radius);
    const corrI = boxFilterFloat(II, w, h, radius);
    const corrIP = boxFilterFloat(IP, w, h, radius);
    const a = new Float32Array(n);
    const b = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const varI = corrI[i] - meanI[i] * meanI[i];
      const covIP = corrIP[i] - meanI[i] * meanP[i];
      a[i] = covIP / (varI + eps);
      b[i] = meanP[i] - a[i] * meanI[i];
    }
    const meanA = boxFilterFloat(a, w, h, radius);
    const meanB = boxFilterFloat(b, w, h, radius);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      out[i] = Math.max(0, Math.min(1, meanA[i] * I[i] + meanB[i]));
    }
    return out;
  }

  /**
   * Refine soft grayscale segmentation mask preserving fine hair wisps with edge threshold control.
   */
  function refineMaskCanvas(rawMaskImage, targetW, targetH, featherAmount = 0.5, trimOffset = 0, useGuided = true) {
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = targetW;
    maskCanvas.height = targetH;
    const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    mCtx.imageSmoothingEnabled = true;
    mCtx.imageSmoothingQuality = 'high';
    if (featherAmount > 0 && !useGuided) {
      mCtx.filter = `blur(${(featherAmount * 0.9).toFixed(2)}px)`;
    }
    mCtx.drawImage(rawMaskImage, 0, 0, targetW, targetH);
    mCtx.filter = 'none';

    const imgData = mCtx.getImageData(0, 0, targetW, targetH);
    const d = imgData.data;
    const n = targetW * targetH;
    let prob = new Float32Array(n);
    for (let i = 0; i < n; i++) prob[i] = d[i * 4] / 255;

    if (useGuided && state.sourceCanvas && targetW * targetH <= 1800 * 1800) {
      const gfRadius = Math.max(3, Math.round(4 + featherAmount * 2));
      prob = guidedFilterMask(state.sourceCanvas, prob, targetW, targetH, gfRadius, 0.008);
    }

    const shift = Math.max(-0.22, Math.min(0.22, (Number(trimOffset) || 0) * 0.008));
    const low = Math.max(0.02, Math.min(0.45, 0.14 + shift));
    const high = Math.max(low + 0.18, Math.min(0.98, 0.86 + shift));
    const span = high - low;

    for (let i = 0; i < n; i++) {
      const m = prob[i];
      let alpha;
      if (m <= low) alpha = 0;
      else if (m >= high) alpha = 1;
      else {
        const t = (m - low) / span;
        alpha = t * t * (3 - 2 * t);
      }
      const p = i * 4;
      d[p] = 255;
      d[p + 1] = 255;
      d[p + 2] = 255;
      d[p + 3] = Math.round(alpha * 255);
    }
    mCtx.putImageData(imgData, 0, 0);
    return maskCanvas;
  }

  /**
   * Suppress background color spill on semi-transparent boundary pixels using opaque neighbor colors.
   */
  function applyForegroundEdgeClean(cutCanvas) {
    const w = cutCanvas.width;
    const h = cutCanvas.height;
    if (w > 1800 || h > 1800) return cutCanvas;
    const ctx = cutCanvas.getContext('2d', { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const copy = new Uint8ClampedArray(d);
    const stride = w * 4;

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const idx = y * stride + x * 4;
        const a = copy[idx + 3];
        if (a <= 10 || a >= 235) continue;

        let sr = 0, sg = 0, sb = 0, weight = 0;
        const offsets = [-8, 8, -stride * 2, stride * 2, -stride - 4, -stride + 4, stride - 4, stride + 4];
        for (let k = 0; k < offsets.length; k++) {
          const n = idx + offsets[k];
          if (n >= 0 && n < copy.length && copy[n + 3] > 235) {
            sr += copy[n];
            sg += copy[n + 1];
            sb += copy[n + 2];
            weight++;
          }
        }
        if (weight > 0) {
          const mix = (235 - a) / 235 * 0.72;
          d[idx] = Math.round(copy[idx] * (1 - mix) + (sr / weight) * mix);
          d[idx + 1] = Math.round(copy[idx + 1] * (1 - mix) + (sg / weight) * mix);
          d[idx + 2] = Math.round(copy[idx + 2] * (1 - mix) + (sb / weight) * mix);
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return cutCanvas;
  }

  /**
   * Remove disconnected floating background islands so only the main portrait silhouette stays opaque.
   */
  function removeSmallMaskIslands(prob, w, h) {
    const n = w * h;
    const visited = new Uint8Array(n);
    const compIds = new Int32Array(n);
    compIds.fill(-1);
    const sizes = [];
    const queue = new Int32Array(n);

    let compId = 0;
    for (let i = 0; i < n; i++) {
      if (visited[i] || prob[i] <= 0.25) continue;
      let head = 0, tail = 0;
      queue[tail++] = i;
      visited[i] = 1;
      compIds[i] = compId;
      let count = 0;
      while (head < tail) {
        const idx = queue[head++];
        count++;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0) { const ni = idx - 1; if (!visited[ni] && prob[ni] > 0.25) { visited[ni] = 1; compIds[ni] = compId; queue[tail++] = ni; } }
        if (x + 1 < w) { const ni = idx + 1; if (!visited[ni] && prob[ni] > 0.25) { visited[ni] = 1; compIds[ni] = compId; queue[tail++] = ni; } }
        if (y > 0) { const ni = idx - w; if (!visited[ni] && prob[ni] > 0.25) { visited[ni] = 1; compIds[ni] = compId; queue[tail++] = ni; } }
        if (y + 1 < h) { const ni = idx + w; if (!visited[ni] && prob[ni] > 0.25) { visited[ni] = 1; compIds[ni] = compId; queue[tail++] = ni; } }
      }
      sizes.push(count);
      compId++;
    }

    if (sizes.length <= 1) return prob;
    let maxSize = 0, mainId = 0;
    for (let c = 0; c < sizes.length; c++) {
      if (sizes[c] > maxSize) { maxSize = sizes[c]; mainId = c; }
    }
    const minKeep = maxSize * 0.15;
    for (let i = 0; i < n; i++) {
      const c = compIds[i];
      if (c !== -1 && c !== mainId && sizes[c] < minKeep) {
        prob[i] = 0;
      }
    }
    return prob;
  }

  /**
   * Fuse RMBG-1.4 high-resolution mask with MediaPipe portrait torso safety & island removal automatically.
   */
  function fusePortraitMasks(rmbgMaskCanvas, mpMaskCanvas, srcCanvas) {
    const w = rmbgMaskCanvas.width;
    const h = rmbgMaskCanvas.height;
    const n = w * h;

    const rmD = rmbgMaskCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = rmD[i * 4] / 255;

    if (mpMaskCanvas) {
      const mpScaled = document.createElement('canvas');
      mpScaled.width = w;
      mpScaled.height = h;
      const mpCtx = mpScaled.getContext('2d', { willReadFrequently: true });
      mpCtx.imageSmoothingEnabled = true;
      mpCtx.imageSmoothingQuality = 'high';
      mpCtx.drawImage(mpMaskCanvas, 0, 0, w, h);
      const mpD = mpCtx.getImageData(0, 0, w, h).data;
      const mpF = new Float32Array(n);
      for (let i = 0; i < n; i++) mpF[i] = mpD[i * 4] / 255;
      const mpGuided = srcCanvas ? guidedFilterMask(srcCanvas, mpF, w, h, 5, 0.008) : mpF;

      // Guard against white-shirt loss against light walls in lower-center torso
      let rmTorso = 0, mpTorso = 0, cnt = 0;
      for (let y = Math.floor(h * 0.68); y < Math.floor(h * 0.96); y++) {
        for (let x = Math.floor(w * 0.24); x < Math.floor(w * 0.76); x++) {
          const idx = y * w + x;
          rmTorso += out[idx];
          mpTorso += mpGuided[idx];
          cnt++;
        }
      }
      if (cnt > 0 && mpTorso / cnt > 0.65 && (rmTorso / cnt) < (mpTorso / cnt) * 0.65) {
        for (let y = Math.floor(h * 0.58); y < h; y++) {
          const blend = Math.min(1, (y / h - 0.58) / 0.14);
          for (let x = 0; x < w; x++) {
            const i = y * w + x;
            if (mpGuided[i] > out[i]) {
              out[i] = out[i] * (1 - blend) + mpGuided[i] * blend;
            }
          }
        }
      }
    }

    removeSmallMaskIslands(out, w, h);

    const fusedCanvas = document.createElement('canvas');
    fusedCanvas.width = w;
    fusedCanvas.height = h;
    const fCtx = fusedCanvas.getContext('2d');
    const fd = fCtx.createImageData(w, h);
    for (let i = 0; i < n; i++) {
      const v = Math.max(0, Math.min(255, Math.round(out[i] * 255)));
      const p = i * 4;
      fd.data[p] = v;
      fd.data[p + 1] = v;
      fd.data[p + 2] = v;
      fd.data[p + 3] = 255;
    }
    fCtx.putImageData(fd, 0, 0);
    return fusedCanvas;
  }

  /**
   * Automatically run multi-stage AI background removal:
   * 1) Immediate fast portrait preview (MediaPipe Vision + Guided Filter)
   * 2) Automatic background upgrade to 1024px Deep Studio AI (RMBG-1.4) + White-Shirt Torso Guard + Island Clean
   */
  async function triggerBackgroundSegmentation() {
    if (!state.hasImage || !state.sourceCanvas) return;

    if (state.hasSourceAlpha) {
      state.segState = 'native-alpha';
      state.segEngine = 'native-alpha';
      state.segError = '';
      rebuildCompositedCanvas();
      renderStep2Status();
      renderEditCanvas();
      return;
    }

    if (state.alphaMaskCanvas && state.segState === 'ready') {
      rebuildCompositedCanvas();
      renderStep2Status();
      renderEditCanvas();
      return;
    }

    const token = ++activeSegToken;
    state.segState = 'loading';
    state.segProgressText = 'Removing background automatically in your browser...';
    state.segError = '';
    syncControlValues();
    renderStep2Status();

    const updateProgress = (msg) => {
      if (token !== activeSegToken) return;
      state.segProgressText = msg;
      renderStep2Status();
    };

    try {
      let fastOutput = null;
      let rmbgOutput = null;

      // Stage 1: Get fast portrait segmentation first (fallback cleanly if blocked)
      try {
        fastOutput = await runTasksVisionSegmentation(state.sourceCanvas);
      } catch (errFast) {
        try {
          fastOutput = await runLegacyMediaPipeSegmentation(state.sourceCanvas);
        } catch (_) {
          fastOutput = null;
        }
      }

      if (token !== activeSegToken) return;

      if (fastOutput && fastOutput.alphaMaskCanvas) {
        state.foregroundCanvas = null;
        state.alphaMaskCanvas = fastOutput.alphaMaskCanvas;
        state.segEngine = fastOutput.engine;
        state.segState = 'ready';
        state.segProgressText = 'Refining fine hair & complex edges automatically...';
        rebuildCompositedCanvas();
        syncControlValues();
        renderStep2Status();
        renderEditCanvas();
        if (state.step >= 3) renderPreviewCanvases();
      }

      // Stage 2: Automatically upgrade to 1024px Studio AI (RMBG-1.4) + torso guard + island removal
      try {
        rmbgOutput = await runRmbgSegmentation(state.sourceCanvas, updateProgress);
      } catch (errRmbg) {
        if (!fastOutput) {
          rmbgOutput = await runImglyMatting(state.sourceCanvas, updateProgress);
        }
      }

      if (token !== activeSegToken) return;

      if (rmbgOutput && rmbgOutput.alphaMaskCanvas) {
        const finalMask = fusePortraitMasks(
          rmbgOutput.alphaMaskCanvas,
          fastOutput ? fastOutput.alphaMaskCanvas : null,
          state.sourceCanvas
        );
        state.foregroundCanvas = rmbgOutput.foregroundCanvas;
        state.alphaMaskCanvas = finalMask;
        state.segEngine = 'Auto Studio AI';
        state.segState = 'ready';
        state.segProgressText = '';
        state.segError = '';
        rebuildCompositedCanvas();
        syncControlValues();
        renderStep2Status();
        renderEditCanvas();
        if (state.step >= 3) renderPreviewCanvases();
        return;
      }

      if (fastOutput) {
        state.segProgressText = '';
        syncControlValues();
        renderStep2Status();
        return;
      }

      throw new Error('Automatic background removal models could not load.');
    } catch (err) {
      if (token !== activeSegToken) return;
      state.segState = 'unavailable';
      state.segEngine = '';
      state.segProgressText = '';
      state.segError = (err && err.message)
        ? `${err.message} Showing your original background without modification.`
        : 'Automatic background removal is unavailable in this browser/network session. Original background is preserved.';
      state.bgPreset = 'original';
      rebuildCompositedCanvas();
      syncControlValues();
      renderStep2Status();
      renderEditCanvas();
      if (window.Utils) {
        Utils.showToast('Background segmentation unavailable — keeping original background', 'warning', 4000);
      }
    }
  }

  /**
   * Resolve active hex color string or null when original photo background is chosen.
   */
  function getActiveBgColor() {
    if (state.bgPreset === 'original') return null;
    if (state.bgPreset === 'custom') return state.customBgColor || '#FFFFFF';
    return (BG_PRESETS[state.bgPreset] && BG_PRESETS[state.bgPreset].color) || '#FFFFFF';
  }

  /**
   * Composite foreground subject + selected background color cleanly onto source-sized canvas.
   */
  function rebuildCompositedCanvas() {
    if (!state.hasImage || !state.sourceCanvas) {
      state.compositedCanvas = null;
      return;
    }

    const src = state.sourceCanvas;
    const w = src.width;
    const h = src.height;
    const bgHex = getActiveBgColor();

    if (!bgHex) {
      state.compositedCanvas = src;
      return;
    }

    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    if (state.hasSourceAlpha) {
      ctx.drawImage(src, 0, 0);
      state.compositedCanvas = out;
      return;
    }

    const activeMask = state.alphaMaskCanvas;
    if (state.segState === 'ready' && (state.foregroundCanvas || activeMask)) {
      const cutCanvas = document.createElement('canvas');
      cutCanvas.width = w;
      cutCanvas.height = h;
      const cCtx = cutCanvas.getContext('2d');

      const fgSrc = state.foregroundCanvas || src;
      const useGuided = state.segEngine === 'MediaPipe Vision' || state.segEngine === 'Selfie Segmentation';
      const refinedMask = refineMaskCanvas(activeMask, w, h, state.edgeFeather, state.matteTrim, useGuided);
      cCtx.drawImage(fgSrc, 0, 0, w, h);
      cCtx.globalCompositeOperation = 'destination-in';
      cCtx.drawImage(refinedMask, 0, 0, w, h);
      cCtx.globalCompositeOperation = 'source-over';
      applyForegroundEdgeClean(cutCanvas);
      ctx.drawImage(cutCanvas, 0, 0);
      state.compositedCanvas = out;
      return;
    }

    // Segmentation not ready yet — fall back to original unedited pixels cleanly
    state.compositedCanvas = src;
  }

  /**
   * Draw transformed subject (zoom, drag pan, rotate, aspect-ratio preserved cover fit) onto target canvas.
   */
  function drawPhotoFrame(ctx, outW, outH) {
    const img = state.compositedCanvas || state.sourceCanvas;
    if (!img) return;

    const bgHex = getActiveBgColor();
    ctx.save();
    ctx.fillStyle = bgHex || '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const totalRad = ((state.rotateQuarter + state.fineAngle) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(totalRad));
    const sin = Math.abs(Math.sin(totalRad));
    const rotBBoxW = img.width * cos + img.height * sin;
    const rotBBoxH = img.width * sin + img.height * cos;

    // Cover scaling maintains exact original aspect ratio — zero stretching
    const baseCoverScale = Math.max(outW / rotBBoxW, outH / rotBBoxH);
    const drawScale = baseCoverScale * state.zoom;

    ctx.translate(outW / 2 + state.offsetX * outW, outH / 2 + state.offsetY * outH);
    ctx.rotate(totalRad);
    ctx.scale(drawScale, drawScale);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }

  /**
   * Render a clean cropped passport photo canvas at desired DPI (default 300 DPI).
   */
  function renderSinglePhotoCanvas(dpi = DPI) {
    const dims = getPhotoDimensionsMm();
    const outW = mmToPx(dims.widthMm, dpi);
    const outH = mmToPx(dims.heightMm, dpi);
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    drawPhotoFrame(ctx, outW, outH);
    return canvas;
  }

  /**
   * Render a specific print sheet page at target DPI with optional thin cut lines.
   */
  function renderSheetPageCanvas(layout, pageIndex, dpi = PREVIEW_DPI, preRenderedPhotoCanvas = null) {
    const page = layout.pages[pageIndex];
    const pxW = mmToPx(layout.paperW, dpi);
    const pxH = mmToPx(layout.paperH, dpi);
    const canvas = document.createElement('canvas');
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pxW, pxH);

    if (!page) return canvas;

    const photoSrc = preRenderedPhotoCanvas || renderSinglePhotoCanvas(dpi >= 200 ? DPI : Math.max(150, dpi * 2));
    const pxPerMm = pxW / layout.paperW;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    for (let i = 0; i < page.slots.length; i++) {
      const slot = page.slots[i];
      const sx = slot.xMm * pxPerMm;
      const sy = slot.yMm * pxPerMm;
      const sw = slot.wMm * pxPerMm;
      const sh = slot.hMm * pxPerMm;
      ctx.drawImage(photoSrc, sx, sy, sw, sh);

      if (state.cutLines) {
        ctx.save();
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
        ctx.lineWidth = Math.max(1, 0.2 * pxPerMm);
        ctx.strokeRect(sx, sy, sw, sh);
        ctx.restore();
      }
    }

    return canvas;
  }

  /**
   * Render live Step 1 & Step 2 interactive framed photo canvas with optional head/eye alignment guide.
   */
  function renderEditCanvas() {
    const targets = [$('ppm-edit-canvas'), $('ppm-settings-preview-canvas')].filter(Boolean);
    if (!state.hasImage) return;

    const dims = getPhotoDimensionsMm();
    const aspect = dims.widthMm / dims.heightMm;

    targets.forEach((canvas) => {
      const isSettingsMirror = canvas.id === 'ppm-settings-preview-canvas';
      const maxH = isSettingsMirror ? 320 : 380;
      const maxW = 360;
      let cw = Math.round(maxH * aspect);
      let ch = maxH;
      if (cw > maxW) {
        cw = maxW;
        ch = Math.round(maxW / aspect);
      }
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext('2d');
      drawPhotoFrame(ctx, cw, ch);

      // Interactive guide overlay stays on editor view only — excluded from print exports
      if (!isSettingsMirror && state.showGuide) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 4;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);

        // Head oval guide (~60% frame height centered gently above center)
        ctx.beginPath();
        ctx.ellipse(cw * 0.5, ch * 0.42, cw * 0.24, ch * 0.27, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Shoulder arc + eye line ticks
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.moveTo(cw * 0.14, ch * 0.43);
        ctx.lineTo(cw * 0.86, ch * 0.43);
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  /**
   * Build active sheet layout using current photo + paper state.
   */
  function getCurrentSheetLayout() {
    const photo = getPhotoDimensionsMm();
    const paper = getPaperDimensionsMm();
    return computeSheetLayout({
      paperWidthMm: paper.widthMm,
      paperHeightMm: paper.heightMm,
      photoWidthMm: photo.widthMm,
      photoHeightMm: photo.heightMm,
      copies: state.copies,
      gapXMm: state.gapXMm,
      gapYMm: state.gapYMm,
      marginMm: state.marginMm
    });
  }

  /**
   * Render Step 3 mini grid preview and Step 4 full print preview + page indicator.
   */
  function renderPreviewCanvases() {
    const layout = getCurrentSheetLayout();
    const miniCanvas = $('ppm-mini-sheet-canvas');
    const finalCanvas = $('ppm-final-sheet-canvas');
    const step3Warn = $('ppm-layout-warning');
    const step4Warn = $('ppm-final-warning');
    const layoutSummaryEl = $('ppm-layout-summary');
    const totalPagesEl = $('ppm-total-pages-badge');
    const pageNavBar = $('ppm-page-nav-bar');
    const pageLabel = $('ppm-page-indicator');
    const prevPageBtn = $('ppm-prev-page-btn');
    const nextPageBtn = $('ppm-next-page-btn');
    const finalSpecs = $('ppm-final-specs');

    if (state.previewPageIndex >= Math.max(1, layout.totalPages)) {
      state.previewPageIndex = Math.max(0, layout.totalPages - 1);
    }

    if (!layout.fits) {
      if (step3Warn) {
        step3Warn.textContent = layout.reason;
        step3Warn.classList.remove('hidden');
      }
      if (step4Warn) {
        step4Warn.textContent = layout.reason;
        step4Warn.classList.remove('hidden');
      }
      if (layoutSummaryEl) layoutSummaryEl.textContent = 'Photos exceed paper margin bounds';
      if (totalPagesEl) totalPagesEl.textContent = '0 pages';
      if (miniCanvas) miniCanvas.classList.add('hidden');
      if (finalCanvas) finalCanvas.classList.add('hidden');
      if (pageNavBar) pageNavBar.classList.add('hidden');
      return;
    }

    if (step3Warn) step3Warn.classList.add('hidden');
    if (step4Warn) step4Warn.classList.add('hidden');
    if (miniCanvas) miniCanvas.classList.remove('hidden');
    if (finalCanvas) finalCanvas.classList.remove('hidden');

    if (layoutSummaryEl) {
      layoutSummaryEl.textContent = `Up to ${layout.maxCols} per row × ${layout.rowsPerPage} rows (${layout.perPage}/sheet)`;
    }
    if (totalPagesEl) {
      totalPagesEl.textContent = `${layout.totalPages} page${layout.totalPages > 1 ? 's' : ''}`;
    }

    if (!state.hasImage) return;

    const thumbPhoto = renderSinglePhotoCanvas(180);

    if (miniCanvas) {
      const mini = renderSheetPageCanvas(layout, 0, MINI_PREVIEW_DPI, thumbPhoto);
      miniCanvas.width = mini.width;
      miniCanvas.height = mini.height;
      miniCanvas.getContext('2d').drawImage(mini, 0, 0);
    }

    if (finalCanvas) {
      const fullPhoto = renderSinglePhotoCanvas(220);
      const rendered = renderSheetPageCanvas(layout, state.previewPageIndex, PREVIEW_DPI, fullPhoto);
      finalCanvas.width = rendered.width;
      finalCanvas.height = rendered.height;
      finalCanvas.getContext('2d').drawImage(rendered, 0, 0);
      applyPreviewZoom();
    }

    if (pageNavBar) {
      pageNavBar.classList.toggle('hidden', layout.totalPages <= 1);
    }
    if (pageLabel) {
      const activePage = layout.pages[state.previewPageIndex];
      const countTxt = activePage ? ` (${activePage.countOnPage} photo${activePage.countOnPage > 1 ? 's' : ''})` : '';
      pageLabel.textContent = `Page ${state.previewPageIndex + 1} of ${layout.totalPages}${countTxt}`;
    }
    if (prevPageBtn) prevPageBtn.disabled = state.previewPageIndex <= 0;
    if (nextPageBtn) nextPageBtn.disabled = state.previewPageIndex >= layout.totalPages - 1;

    if (finalSpecs) {
      const paperMeta = PAPER_PRESETS[state.paperPreset] || PAPER_PRESETS.custom;
      finalSpecs.textContent =
        `${paperMeta.label} ${state.orientation} (${layout.paperW}×${layout.paperH} mm) · ` +
        `${layout.copies} copies · ${layout.photoW}×${layout.photoH} mm photo · 300 DPI`;
    }
  }

  /**
   * Apply selected zoom scale to Step 4 print sheet preview canvas cleanly without distortion.
   */
  function applyPreviewZoom() {
    const canvas = $('ppm-final-sheet-canvas');
    const stage = $('ppm-final-stage');
    if (!canvas || !stage) return;

    if (state.previewZoom === 'fit') {
      canvas.style.width = '';
      canvas.style.height = '';
      canvas.classList.add('is-fit');
    } else {
      const factor = Number(state.previewZoom) || 1;
      canvas.classList.remove('is-fit');
      canvas.style.width = `${Math.round(canvas.width * factor)}px`;
      canvas.style.height = 'auto';
    }
  }

  /**
   * Export multi-page print sheet PDF at exact millimeter coordinates and 300 DPI resolution.
   */
  async function exportPdf() {
    if (!state.hasImage || state.isExporting) return;
    const layout = getCurrentSheetLayout();
    if (!layout.fits) {
      showError(layout.reason);
      return;
    }
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showError('PDF library (jsPDF) failed to load. Please reload the page.');
      return;
    }

    state.isExporting = true;
    setExportButtonsBusy(true);

    try {
      const hiResPhoto = renderSinglePhotoCanvas(DPI);
      const photoDataUrl = hiResPhoto.toDataURL('image/png');
      const orient = layout.paperW > layout.paperH ? 'landscape' : 'portrait';
      const doc = new window.jspdf.jsPDF({
        orientation: orient,
        unit: 'mm',
        format: [layout.paperW, layout.paperH],
        compress: true
      });

      layout.pages.forEach((page, pIdx) => {
        if (pIdx > 0) {
          doc.addPage([layout.paperW, layout.paperH], orient);
        }

        page.slots.forEach((slot) => {
          doc.addImage(photoDataUrl, 'PNG', slot.xMm, slot.yMm, slot.wMm, slot.hMm, 'passport-photo', 'NONE');
          if (state.cutLines) {
            doc.setDrawColor(148, 163, 184);
            doc.setLineWidth(0.2);
            doc.rect(slot.xMm, slot.yMm, slot.wMm, slot.hMm, 'S');
          }
        });
      });

      const pdfBlob = doc.output('blob');
      const baseName = window.Utils ? Utils.getBaseName(state.fileName || 'passport') : 'passport';
      const outName = `${baseName}-passport-sheet-${layout.copies}x.pdf`;
      if (window.Utils && typeof Utils.downloadBlob === 'function') {
        Utils.downloadBlob(pdfBlob, outName);
      }
      if (window.Utils) {
        Utils.showToast(`Prepared ${layout.totalPages}-page 300 DPI PDF (${outName})`, 'success', 3000);
      }
    } catch (err) {
      showError('PDF generation failed: ' + (err && err.message ? err.message : 'Unknown error'));
    } finally {
      state.isExporting = false;
      setExportButtonsBusy(false);
    }
  }

  /**
   * Export 300 DPI JPG or PNG print sheet (downloads ZIP automatically if multi-page).
   */
  async function exportRasterSheet(format = 'jpg') {
    if (!state.hasImage || state.isExporting) return;
    const layout = getCurrentSheetLayout();
    if (!layout.fits) {
      showError(layout.reason);
      return;
    }

    state.isExporting = true;
    setExportButtonsBusy(true);

    try {
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const ext = format === 'png' ? 'png' : 'jpg';
      const quality = format === 'png' ? 1 : 0.96;
      const hiResPhoto = renderSinglePhotoCanvas(DPI);
      const baseName = window.Utils ? Utils.getBaseName(state.fileName || 'passport') : 'passport';

      if (layout.totalPages === 1) {
        const sheetCanvas = renderSheetPageCanvas(layout, 0, DPI, hiResPhoto);
        const blob = await new Promise((res) => sheetCanvas.toBlob(res, mime, quality));
        if (!blob) throw new Error('Browser could not encode output sheet.');
        Utils.downloadBlob(blob, `${baseName}-passport-sheet.${ext}`);
        Utils.showToast(`Exported 300 DPI ${ext.toUpperCase()} print sheet`, 'success', 2800);
      } else if (typeof window.JSZip !== 'undefined' && Utils.downloadAsZip) {
        const pageFiles = [];
        for (let p = 0; p < layout.totalPages; p++) {
          const sheetCanvas = renderSheetPageCanvas(layout, p, DPI, hiResPhoto);
          const blob = await new Promise((res) => sheetCanvas.toBlob(res, mime, quality));
          if (blob) {
            pageFiles.push({
              name: `${baseName}-passport-page-${p + 1}.${ext}`,
              blob
            });
          }
        }
        await Utils.downloadAsZip(pageFiles, `${baseName}-passport-sheets-${ext}.zip`);
      } else {
        const sheetCanvas = renderSheetPageCanvas(layout, state.previewPageIndex, DPI, hiResPhoto);
        const blob = await new Promise((res) => sheetCanvas.toBlob(res, mime, quality));
        if (blob) Utils.downloadBlob(blob, `${baseName}-passport-page-${state.previewPageIndex + 1}.${ext}`);
      }
    } catch (err) {
      showError(`${format.toUpperCase()} export failed: ` + (err && err.message ? err.message : 'Unknown error'));
    } finally {
      state.isExporting = false;
      setExportButtonsBusy(false);
    }
  }

  /**
   * Print exact physical paper sheets via temporary body print stage and @page sizing.
   */
  function printSheets() {
    if (!state.hasImage) return;
    const layout = getCurrentSheetLayout();
    if (!layout.fits) {
      showError(layout.reason);
      return;
    }

    let root = $('ppm-print-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'ppm-print-root';
      root.setAttribute('aria-hidden', 'true');
      document.body.appendChild(root);
    }
    root.innerHTML = '';

    let dynStyle = $('ppm-dynamic-page-style');
    if (!dynStyle) {
      dynStyle = document.createElement('style');
      dynStyle.id = 'ppm-dynamic-page-style';
      document.head.appendChild(dynStyle);
    }
    dynStyle.textContent = `@media print { @page { size: ${layout.paperW}mm ${layout.paperH}mm; margin: 0; } }`;

    const hiResPhoto = renderSinglePhotoCanvas(DPI);
    for (let p = 0; p < layout.totalPages; p++) {
      const sheetCanvas = renderSheetPageCanvas(layout, p, DPI, hiResPhoto);
      const pageDiv = document.createElement('div');
      pageDiv.className = 'ppm-print-page';
      pageDiv.style.width = `${layout.paperW}mm`;
      pageDiv.style.height = `${layout.paperH}mm`;

      const img = document.createElement('img');
      img.src = sheetCanvas.toDataURL('image/png');
      img.alt = `Passport Sheet Page ${p + 1}`;
      img.style.width = `${layout.paperW}mm`;
      img.style.height = `${layout.paperH}mm`;
      img.style.display = 'block';
      pageDiv.appendChild(img);
      root.appendChild(pageDiv);
    }

    const cleanupPrint = () => {
      document.body.classList.remove('is-printing-ppm');
      if (root) root.innerHTML = '';
      if (printCleanupTimer) {
        clearTimeout(printCleanupTimer);
        printCleanupTimer = null;
      }
    };

    window.addEventListener('afterprint', cleanupPrint, { once: true });
    document.body.classList.add('is-printing-ppm');
    printCleanupTimer = setTimeout(cleanupPrint, 60000);
    window.print();
  }

  function setExportButtonsBusy(busy) {
    ['ppm-dl-pdf-btn', 'ppm-dl-jpg-btn', 'ppm-dl-png-btn', 'ppm-print-btn'].forEach((id) => {
      const btn = $(id);
      if (btn) btn.disabled = busy;
    });
  }

  function showError(msg) {
    const box = $('ppm-error-banner');
    if (box) {
      box.textContent = msg;
      box.classList.remove('hidden');
    }
    if (window.Utils) Utils.showToast(msg, 'error', 3600);
  }

  function hideError() {
    const box = $('ppm-error-banner');
    if (box) {
      box.textContent = '';
      box.classList.add('hidden');
    }
  }

  /**
   * Build crisp rotating SVG spinner arc element for background removal progress UI.
   */
  function createSpinnerArcSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ppm-spinner-arc');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');

    const track = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    track.setAttribute('class', 'ppm-arc-track');
    track.setAttribute('cx', '12');
    track.setAttribute('cy', '12');
    track.setAttribute('r', '9');

    const sweep = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    sweep.setAttribute('class', 'ppm-arc-sweep');
    sweep.setAttribute('d', 'M12 3a9 9 0 0 1 9 9');

    svg.appendChild(track);
    svg.appendChild(sweep);
    return svg;
  }

  /**
   * Update background segmentation status message inside Step 2 honestly.
   */
  function renderStep2Status() {
    const statusBox = $('ppm-seg-status');
    const featherWrap = $('ppm-feather-group');
    const procPill = $('ppm-settings-processing-pill');
    const procPillText = $('ppm-processing-pill-text');
    if (!statusBox) return;

    const setStatusDisplay = (msg, showSpinner = false) => {
      statusBox.textContent = '';
      if (showSpinner) statusBox.appendChild(createSpinnerArcSvg());
      const span = document.createElement('span');
      span.textContent = msg;
      statusBox.appendChild(span);
    };

    const isActivelyProcessing = state.segState === 'loading' || (state.segState === 'ready' && Boolean(state.segProgressText));
    if (procPill) {
      procPill.classList.toggle('hidden', !isActivelyProcessing || state.bgPreset === 'original');
      if (procPillText && isActivelyProcessing) {
        const pctMatch = (state.segProgressText || '').match(/(\d+%)/);
        if (state.segState === 'ready') {
          procPillText.textContent = pctMatch ? `Refining edges (${pctMatch[1]})...` : 'Refining edges...';
        } else {
          procPillText.textContent = pctMatch ? `Removing BG (${pctMatch[1]})...` : 'Removing background...';
        }
      }
    }

    statusBox.className = 'ppm-seg-status';
    if (state.bgPreset === 'original' && state.segState !== 'unavailable') {
      setStatusDisplay('Original photograph background is preserved with zero masking.', false);
      if (featherWrap) featherWrap.classList.add('hidden');
      return;
    }

    if (state.segState === 'loading') {
      statusBox.classList.add('is-loading');
      setStatusDisplay(state.segProgressText || 'Removing background automatically in your browser...', true);
      if (featherWrap) featherWrap.classList.add('hidden');
    } else if (state.segState === 'ready') {
      statusBox.classList.add('is-ready');
      const engineTag = state.segEngine ? ` (${state.segEngine})` : '';
      const refineMsg = state.segProgressText ? ` · ${state.segProgressText}` : '';
      setStatusDisplay(`Background removed automatically in browser RAM${engineTag}${refineMsg}`, Boolean(state.segProgressText));
      if (featherWrap) featherWrap.classList.remove('hidden');
    } else if (state.segState === 'native-alpha') {
      statusBox.classList.add('is-ready');
      setStatusDisplay('Transparent PNG/WebP detected — composited cleanly over selected color.', false);
      if (featherWrap) featherWrap.classList.add('hidden');
    } else if (state.segState === 'unavailable') {
      statusBox.classList.add('is-warning');
      setStatusDisplay(state.segError || 'Background segmentation is unavailable right now. Keeping original background.', false);
      if (featherWrap) featherWrap.classList.add('hidden');
    } else {
      setStatusDisplay('Select any color swatch above to segment foreground and replace the background locally.', false);
      if (featherWrap) featherWrap.classList.add('hidden');
    }
  }

  /**
   * Determine whether background removal is finished/valid so Step 3 Print Layout can be opened.
   */
  function canProceedPastSettings() {
    if (!state.hasImage) return false;
    if (state.bgPreset === 'original') {
      return state.segState !== 'unavailable';
    }
    return (state.segState === 'ready' && !state.segProgressText) || state.segState === 'native-alpha';
  }

  /**
   * Synchronize all HTML inputs, badges, and step buttons with state.
   */
  function syncControlValues() {
    const dropWrap = $('ppm-upload-empty');
    const studioWrap = $('ppm-studio-shell');
    if (dropWrap) dropWrap.classList.toggle('hidden', state.hasImage);
    if (studioWrap) studioWrap.classList.toggle('hidden', !state.hasImage);

    const allowPrintSteps = canProceedPastSettings();

    // Stepper & step panels
    document.querySelectorAll('#tool-passport-photo-maker .ppm-step-tab').forEach((btn) => {
      const s = Number(btn.dataset.step);
      btn.classList.toggle('is-active', s === state.step);
      btn.classList.toggle('is-done', s < state.step && state.hasImage);
      btn.disabled = (!state.hasImage && s > 1) || (s >= 3 && !allowPrintSteps);
    });

    const nextStep3Btn = $('ppm-next-step3-btn');
    if (nextStep3Btn) {
      nextStep3Btn.disabled = !allowPrintSteps;
    }

    document.querySelectorAll('#tool-passport-photo-maker .ppm-step-panel').forEach((panel) => {
      panel.classList.toggle('hidden', Number(panel.dataset.step) !== state.step);
    });

    // File meta
    const metaEl = $('ppm-file-meta');
    if (metaEl && state.hasImage) {
      metaEl.textContent = `${state.fileName} · ${state.origWidth}×${state.origHeight} px · ${Utils.formatBytes(state.fileSize)}`;
    }

    // Transform inputs
    const zoomInput = $('ppm-zoom-range');
    const zoomBadge = $('ppm-zoom-val');
    if (zoomInput) zoomInput.value = Math.round(state.zoom * 100);
    if (zoomBadge) zoomBadge.textContent = `${Math.round(state.zoom * 100)}%`;

    const fineInput = $('ppm-tilt-range');
    const fineBadge = $('ppm-tilt-val');
    if (fineInput) fineInput.value = state.fineAngle;
    if (fineBadge) fineBadge.textContent = `${state.fineAngle > 0 ? '+' : ''}${state.fineAngle}°`;

    const guideChk = $('ppm-guide-toggle');
    if (guideChk) guideChk.checked = state.showGuide;

    // Step 2: Size presets & dimensions
    document.querySelectorAll('#tool-passport-photo-maker .ppm-size-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === state.photoPreset);
    });
    const customSizeRow = $('ppm-custom-size-row');
    if (customSizeRow) customSizeRow.classList.toggle('hidden', state.photoPreset !== 'custom');

    const dims = getPhotoDimensionsMm();
    const dimReadout = $('ppm-photo-dims-readout');
    if (dimReadout) {
      const pxW = mmToPx(dims.widthMm, DPI);
      const pxH = mmToPx(dims.heightMm, DPI);
      const inStr = dims.unit === 'in'
        ? `${dims.rawW} × ${dims.rawH} in (${dims.widthMm} × ${dims.heightMm} mm)`
        : `${dims.widthMm} × ${dims.heightMm} mm`;
      dimReadout.textContent = `${inStr} · ${pxW}×${pxH} px @ 300 DPI`;
    }

    // Background swatches
    document.querySelectorAll('#tool-passport-photo-maker .ppm-bg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.bg === state.bgPreset);
    });
    const customColorPick = $('ppm-custom-bg-input');
    if (customColorPick) customColorPick.value = state.customBgColor;
    const featherRange = $('ppm-feather-range');
    const featherVal = $('ppm-feather-val');
    if (featherRange) featherRange.value = state.edgeFeather;
    if (featherVal) featherVal.textContent = `${state.edgeFeather}px`;
    const trimRange = $('ppm-trim-range');
    const trimVal = $('ppm-trim-val');
    if (trimRange) trimRange.value = state.matteTrim;
    if (trimVal) trimVal.textContent = `${state.matteTrim > 0 ? '+' : ''}${state.matteTrim}`;

    // Step 3: Paper, orientation, copies, margins
    document.querySelectorAll('#tool-passport-photo-maker .ppm-paper-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.paper === state.paperPreset);
    });
    const customPaperRow = $('ppm-custom-paper-row');
    if (customPaperRow) customPaperRow.classList.toggle('hidden', state.paperPreset !== 'custom');

    document.querySelectorAll('#tool-passport-photo-maker .ppm-orient-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.orient === state.orientation);
    });

    const copyInput = $('ppm-copies-input');
    if (copyInput && Number(copyInput.value) !== state.copies) copyInput.value = state.copies;

    document.querySelectorAll('#tool-passport-photo-maker .ppm-copy-chip').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.copies) === state.copies);
    });

    const gapXEl = $('ppm-gapx-input');
    const gapYEl = $('ppm-gapy-input');
    const marginEl = $('ppm-margin-input');
    const cutEl = $('ppm-cutlines-toggle');
    if (gapXEl && Number(gapXEl.value) !== state.gapXMm) gapXEl.value = state.gapXMm;
    if (gapYEl && Number(gapYEl.value) !== state.gapYMm) gapYEl.value = state.gapYMm;
    if (marginEl && Number(marginEl.value) !== state.marginMm) marginEl.value = state.marginMm;
    if (cutEl) cutEl.checked = state.cutLines;

    document.querySelectorAll('#tool-passport-photo-maker .ppm-pzoom-btn').forEach((btn) => {
      const expected = state.previewZoom === 'fit' ? 'fit' : String(state.previewZoom);
      btn.classList.toggle('active', btn.dataset.pzoom === expected);
    });
  }

  /**
   * Re-render active UI controls and canvases for the current workflow step.
   */
  function renderAll() {
    syncControlValues();
    renderStep2Status();
    if (state.hasImage) {
      if (state.step === 1 || state.step === 2) {
        renderEditCanvas();
      }
      if (state.step === 3 || state.step === 4) {
        renderPreviewCanvases();
      }
    }
  }

  function goToStep(stepNum) {
    if (!state.hasImage && stepNum > 1) return;
    if (stepNum >= 3 && !canProceedPastSettings()) return;
    state.step = Math.min(4, Math.max(1, stepNum));
    if (state.step === 4) state.previewPageIndex = 0;
    renderAll();
  }

  /**
   * Attach pointer pan and mouse wheel zoom handlers to the Step 1 crop canvas.
   */
  function bindCropCanvasInteractions(canvas) {
    if (!canvas) return;

    canvas.addEventListener('pointerdown', (e) => {
      if (!state.hasImage) return;
      dragPointerId = e.pointerId;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartOffX = state.offsetX;
      dragStartOffY = state.offsetY;
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('is-dragging');
    });

    canvas.addEventListener('pointermove', (e) => {
      if (dragPointerId !== e.pointerId) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dx = (e.clientX - dragStartX) / rect.width;
      const dy = (e.clientY - dragStartY) / rect.height;
      state.offsetX = Math.max(-1.2, Math.min(1.2, dragStartOffX + dx));
      state.offsetY = Math.max(-1.2, Math.min(1.2, dragStartOffY + dy));
      renderEditCanvas();
    });

    const endDrag = (e) => {
      if (dragPointerId !== e.pointerId) return;
      dragPointerId = null;
      canvas.classList.remove('is-dragging');
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', (e) => {
      if (!state.hasImage) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      state.zoom = Number(Math.max(0.5, Math.min(3, state.zoom + delta)).toFixed(2));
      syncControlValues();
      renderEditCanvas();
    }, { passive: false });
  }

  /**
   * Initialize Passport Photo Maker DOM listeners once safely.
   */
  function init() {
    if (initialized) return;
    const root = $('tool-passport-photo-maker');
    if (!root) return;
    initialized = true;

    const dropzone = $('ppm-dropzone');
    const fileInput = $('ppm-file-input');
    const browseBtn = $('ppm-browse-btn');
    const replaceBtn = $('ppm-replace-btn');
    const removeBtn = $('ppm-remove-btn');

    if (window.Utils && dropzone) {
      Utils.setupDropZone(dropzone, (files) => {
        if (files && files[0]) loadPhotoFile(files[0]);
      });
    }

    if (browseBtn && fileInput) {
      browseBtn.addEventListener('click', () => fileInput.click());
    }
    if (replaceBtn && fileInput) {
      replaceBtn.addEventListener('click', () => fileInput.click());
    }
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        fileInput.value = '';
        if (f) loadPhotoFile(f);
      });
    }
    if (removeBtn) {
      removeBtn.addEventListener('click', () => reset());
    }

    const topResetBtn = $('ppm-workflow-reset-btn');
    if (topResetBtn) {
      topResetBtn.addEventListener('click', () => {
        reset();
        if (window.Utils) Utils.showToast('Passport Photo Maker cleared', 'info', 2000);
      });
    }

    // Step tabs & Next/Back navigation
    root.querySelectorAll('.ppm-step-tab').forEach((btn) => {
      btn.addEventListener('click', () => goToStep(Number(btn.dataset.step)));
    });
    const toStep2 = $('ppm-next-step2-btn');
    const backStep1 = $('ppm-back-step1-btn');
    const toStep3 = $('ppm-next-step3-btn');
    const backStep2 = $('ppm-back-step2-btn');
    const toStep4 = $('ppm-next-step4-btn');
    const backStep3 = $('ppm-back-step3-btn');
    if (toStep2) toStep2.addEventListener('click', () => goToStep(2));
    if (backStep1) backStep1.addEventListener('click', () => goToStep(1));
    if (toStep3) toStep3.addEventListener('click', () => goToStep(3));
    if (backStep2) backStep2.addEventListener('click', () => goToStep(2));
    if (toStep4) toStep4.addEventListener('click', () => goToStep(4));
    if (backStep3) backStep3.addEventListener('click', () => goToStep(3));

    // Step 1 transform controls
    bindCropCanvasInteractions($('ppm-edit-canvas'));
    const zoomRange = $('ppm-zoom-range');
    const zoomInBtn = $('ppm-zoom-in-btn');
    const zoomOutBtn = $('ppm-zoom-out-btn');
    const rotLeftBtn = $('ppm-rotate-left-btn');
    const rotRightBtn = $('ppm-rotate-right-btn');
    const tiltRange = $('ppm-tilt-range');
    const resetAdjBtn = $('ppm-reset-adjust-btn');
    const guideToggle = $('ppm-guide-toggle');

    if (zoomRange) {
      zoomRange.addEventListener('input', (e) => {
        state.zoom = Math.max(0.5, Math.min(3, Number(e.target.value) / 100));
        syncControlValues();
        renderEditCanvas();
      });
    }
    if (zoomInBtn) {
      zoomInBtn.addEventListener('click', () => {
        state.zoom = Number(Math.min(3, state.zoom + 0.1).toFixed(2));
        syncControlValues();
        renderEditCanvas();
      });
    }
    if (zoomOutBtn) {
      zoomOutBtn.addEventListener('click', () => {
        state.zoom = Number(Math.max(0.5, state.zoom - 0.1).toFixed(2));
        syncControlValues();
        renderEditCanvas();
      });
    }
    if (rotLeftBtn) {
      rotLeftBtn.addEventListener('click', () => {
        state.rotateQuarter = (state.rotateQuarter - 90) % 360;
        renderEditCanvas();
      });
    }
    if (rotRightBtn) {
      rotRightBtn.addEventListener('click', () => {
        state.rotateQuarter = (state.rotateQuarter + 90) % 360;
        renderEditCanvas();
      });
    }
    if (tiltRange) {
      tiltRange.addEventListener('input', (e) => {
        state.fineAngle = Number(e.target.value) || 0;
        syncControlValues();
        renderEditCanvas();
      });
    }
    if (resetAdjBtn) {
      resetAdjBtn.addEventListener('click', () => {
        state.zoom = 1;
        state.offsetX = 0;
        state.offsetY = 0;
        state.rotateQuarter = 0;
        state.fineAngle = 0;
        syncControlValues();
        renderEditCanvas();
      });
    }
    if (guideToggle) {
      guideToggle.addEventListener('change', (e) => {
        state.showGuide = Boolean(e.target.checked);
        renderEditCanvas();
      });
    }

    // Step 2: Size presets & custom size
    root.querySelectorAll('.ppm-size-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.photoPreset = btn.dataset.preset;
        state.previewPageIndex = 0;
        renderAll();
      });
    });

    const cwEl = $('ppm-custom-w-input');
    const chEl = $('ppm-custom-h-input');
    const cuEl = $('ppm-custom-unit-select');
    [cwEl, chEl, cuEl].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', () => {
        if (cwEl) state.customPhotoW = Number(cwEl.value) || 35;
        if (chEl) state.customPhotoH = Number(chEl.value) || 45;
        if (cuEl) state.customPhotoUnit = cuEl.value === 'in' ? 'in' : 'mm';
        state.previewPageIndex = 0;
        syncControlValues();
        renderEditCanvas();
      });
      el.addEventListener('change', () => {
        if (cwEl) state.customPhotoW = Number(cwEl.value) || 35;
        if (chEl) state.customPhotoH = Number(chEl.value) || 45;
        if (cuEl) state.customPhotoUnit = cuEl.value === 'in' ? 'in' : 'mm';
        syncControlValues();
        renderEditCanvas();
      });
    });

    // Step 2: Background swatches & custom picker
    root.querySelectorAll('.ppm-bg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextBg = btn.dataset.bg;
        state.bgPreset = nextBg;
        if (nextBg === 'original') {
          activeSegToken++;
          state.segProgressText = '';
          state.segError = '';
          state.segState = state.hasSourceAlpha ? 'native-alpha' : 'idle';
          syncControlValues();
          rebuildCompositedCanvas();
          renderStep2Status();
          renderEditCanvas();
        } else {
          syncControlValues();
          triggerBackgroundSegmentation();
        }
      });
    });

    const customBgInput = $('ppm-custom-bg-input');
    if (customBgInput) {
      customBgInput.addEventListener('input', (e) => {
        state.customBgColor = e.target.value || '#FFFFFF';
        state.bgPreset = 'custom';
        syncControlValues();
        if (state.segState === 'ready' || state.hasSourceAlpha) {
          rebuildCompositedCanvas();
          renderEditCanvas();
        } else {
          triggerBackgroundSegmentation();
        }
      });
    }

    const featherRange = $('ppm-feather-range');
    if (featherRange) {
      featherRange.addEventListener('input', (e) => {
        state.edgeFeather = Number(e.target.value) || 0;
        syncControlValues();
        rebuildCompositedCanvas();
        renderEditCanvas();
      });
    }

    const trimRange = $('ppm-trim-range');
    if (trimRange) {
      trimRange.addEventListener('input', (e) => {
        state.matteTrim = Number(e.target.value) || 0;
        syncControlValues();
        rebuildCompositedCanvas();
        renderEditCanvas();
      });
    }

    // Step 3: Paper, orientation, copies, spacing
    root.querySelectorAll('.ppm-paper-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.paperPreset = btn.dataset.paper;
        state.previewPageIndex = 0;
        renderAll();
      });
    });

    const pwEl = $('ppm-paper-w-input');
    const phEl = $('ppm-paper-h-input');
    [pwEl, phEl].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', () => {
        if (pwEl) state.customPaperW = Number(pwEl.value) || 210;
        if (phEl) state.customPaperH = Number(phEl.value) || 297;
        state.previewPageIndex = 0;
        renderPreviewCanvases();
      });
    });

    root.querySelectorAll('.ppm-orient-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.orientation = btn.dataset.orient === 'landscape' ? 'landscape' : 'portrait';
        state.previewPageIndex = 0;
        renderAll();
      });
    });

    const copyInput = $('ppm-copies-input');
    const decCopies = $('ppm-copies-dec-btn');
    const incCopies = $('ppm-copies-inc-btn');

    const updateCopies = (val) => {
      state.copies = Math.min(500, Math.max(1, Math.floor(Number(val) || 1)));
      state.previewPageIndex = 0;
      renderAll();
    };

    if (copyInput) {
      copyInput.addEventListener('input', (e) => updateCopies(e.target.value));
    }
    if (decCopies) {
      decCopies.addEventListener('click', () => updateCopies(state.copies - 1));
    }
    if (incCopies) {
      incCopies.addEventListener('click', () => updateCopies(state.copies + 1));
    }

    root.querySelectorAll('.ppm-copy-chip').forEach((btn) => {
      btn.addEventListener('click', () => updateCopies(Number(btn.dataset.copies)));
    });

    const gapXInput = $('ppm-gapx-input');
    const gapYInput = $('ppm-gapy-input');
    const marginInput = $('ppm-margin-input');
    const cutToggle = $('ppm-cutlines-toggle');

    if (gapXInput) {
      gapXInput.addEventListener('input', (e) => {
        state.gapXMm = Math.min(30, Math.max(0, Number(e.target.value) || 0));
        state.previewPageIndex = 0;
        renderPreviewCanvases();
      });
    }
    if (gapYInput) {
      gapYInput.addEventListener('input', (e) => {
        state.gapYMm = Math.min(30, Math.max(0, Number(e.target.value) || 0));
        state.previewPageIndex = 0;
        renderPreviewCanvases();
      });
    }
    if (marginInput) {
      marginInput.addEventListener('input', (e) => {
        state.marginMm = Math.min(40, Math.max(0, Number(e.target.value) || 0));
        state.previewPageIndex = 0;
        renderPreviewCanvases();
      });
    }
    if (cutToggle) {
      cutToggle.addEventListener('change', (e) => {
        state.cutLines = Boolean(e.target.checked);
        renderPreviewCanvases();
      });
    }

    // Step 4: Page navigation, preview zoom, exports & print
    const prevPageBtn = $('ppm-prev-page-btn');
    const nextPageBtn = $('ppm-next-page-btn');
    if (prevPageBtn) {
      prevPageBtn.addEventListener('click', () => {
        if (state.previewPageIndex > 0) {
          state.previewPageIndex--;
          renderPreviewCanvases();
        }
      });
    }
    if (nextPageBtn) {
      nextPageBtn.addEventListener('click', () => {
        const layout = getCurrentSheetLayout();
        if (state.previewPageIndex < layout.totalPages - 1) {
          state.previewPageIndex++;
          renderPreviewCanvases();
        }
      });
    }

    root.querySelectorAll('.ppm-pzoom-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.previewZoom = btn.dataset.pzoom === 'fit' ? 'fit' : Number(btn.dataset.pzoom);
        root.querySelectorAll('.ppm-pzoom-btn').forEach((b) => b.classList.toggle('active', b === btn));
        applyPreviewZoom();
      });
    });

    const dlPdfBtn = $('ppm-dl-pdf-btn');
    const dlJpgBtn = $('ppm-dl-jpg-btn');
    const dlPngBtn = $('ppm-dl-png-btn');
    const printBtn = $('ppm-print-btn');

    if (dlPdfBtn) dlPdfBtn.addEventListener('click', exportPdf);
    if (dlJpgBtn) dlJpgBtn.addEventListener('click', () => exportRasterSheet('jpg'));
    if (dlPngBtn) dlPngBtn.addEventListener('click', () => exportRasterSheet('png'));
    if (printBtn) printBtn.addEventListener('click', printSheets);

    renderAll();
  }

  /**
   * Handle preloaded image files passed from the homepage Quick Drop Zone.
   */
  function handleFiles(files) {
    init();
    if (files && files[0]) {
      loadPhotoFile(files[0]);
    }
  }

  /**
   * Clear uploaded photo, release memory & object URLs, and restore defaults.
   */
  function reset() {
    activeSegToken++;
    releaseCurrentImage();
    state = DEFAULT_STATE();
    hideError();
    const cw = $('ppm-custom-w-input');
    const ch = $('ppm-custom-h-input');
    const cu = $('ppm-custom-unit-select');
    const pw = $('ppm-paper-w-input');
    const ph = $('ppm-paper-h-input');
    if (cw) cw.value = '35';
    if (ch) ch.value = '45';
    if (cu) cu.value = 'mm';
    if (pw) pw.value = '210';
    if (ph) ph.value = '297';
    renderAll();
  }

  return {
    init,
    reset,
    handleFiles,
    computeSheetLayout,
    mmToPx,
    toMm,
    getPhotoDimensionsMm,
    getPaperDimensionsMm,
    validateImageFile
  };
})();

window.PassportPhotoMaker = PassportPhotoMaker;
