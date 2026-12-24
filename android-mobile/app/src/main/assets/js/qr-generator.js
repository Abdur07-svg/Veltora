/**
 * Veltora Mobile - Advanced Unified Multi-Purpose QR Code Generator Studio
 * Fully client-side, mobile touch-optimized QR generator controller
 * 
 * Features:
 *  - 6 QR Types: Website URL, UPI Payment, Wi-Fi Network, Plain Text, Email, Phone
 *  - Dynamic Input Forms with Real-time Validation (UPI VPA format, Wi-Fi security toggle)
 *  - Unified Customization Engine (Preserves styles & frames across all QR types)
 *  - 45 Style Presets across 9 Themes with visual QR thumbnails
 *  - 52 Frame Presets across 7 Themes with visual preview thumbnails
 *  - Fine-tune Design Studio with "Reset to Preset" option
 *  - Dedicated Label Text Customizer (position, typography, padding, colors)
 *  - Real-time Preview with contrast & quiet-zone warnings
 *  - Mobile QR Download Fix: Synchronous canvas-to-blob conversion to preserve user gesture token
 *  - Comprehensive Exports: High-res PNG, Vector SVG, Client-side A4 PDF (PDFLib), Print, Copy Image & Text
 */

const MobileQRCodeGenerator = (() => {
  let qrInstance = null;
  let updateDebounceTimer = null;
  let cachedBaseQRCanvas = null;
  let currentCompositeCanvas = null;
  let cachedQrMatrix = null;
  let scanCheckSeq = 0;
  let barcodeDetectorInstance = null;
  const imageRuntime = {
    img: null,
    dataUrl: '',
    fileName: '',
    width: 0,
    height: 0
  };
  const styleThumbnailSvgCache = new Map();
  const frameThumbnailSvgCache = new Map();

  const DEFAULT_OPTIONS = {
    qrType: 'url',
    typeData: {
      url: { url: 'https://abdur07-svg.github.io/Veltora/' },
      upi: { pa: '', pn: '', am: '', tn: '' },
      wifi: { ssid: '', auth: 'WPA', pass: '', hidden: false },
      text: { text: 'Welcome to Veltora Mobile!' },
      email: { addr: '', sub: '', body: '' },
      phone: { number: '' }
    },

    // Style presets & fine-tune
    activePresetId: 'classic-pure',
    patternStyle: 'square',
    cornerSquareStyle: 'square',
    cornerDotStyle: 'square',
    colorFg: '#121214',
    colorBg: '#ffffff',
    colorEye: '#121214',
    customEyeColor: false,
    gradientEnabled: false,
    colorFg2: '#9333ea',
    bgTransparent: false,
    isFineTuneModified: false,

    // Frames & CTA
    activeFrameId: 'frame-none',
    frameText: 'SCAN ME',
    userHasEditedCtaText: false,
    frameColor: '#121214',
    frameTextColor: '#ffffff',
    frameBg: '#ffffff',

    // Output Settings
    size: 280,
    margin: 8,
    errorCorrection: 'M',

    // Label Typography
    labelText: '',
    labelPosition: 'bottom',
    labelFontSize: 16,
    labelFontFamily: 'Inter, sans-serif',
    labelFontWeight: '600',
    labelTextColor: '#121214',
    labelBgColor: 'transparent',
    labelAlign: 'center',
    labelPadding: 12,

    // Custom Image Art & Center Logo
    imageArt: {
      enabled: false,
      renderMode: 'visual',
      zoom: 1,
      posX: 0,
      posY: 0,
      brightness: 1,
      contrast: 1,
      saturation: 1,
      opacity: 100,
      subject: {
        shape: 'ellipse',
        showOutline: false,
        x: 0,
        y: 0,
        width: 60,
        height: 75,
        softEdge: 35,
        dotsOnSubject: 40,
        dotsOnBg: 100,
        scanProtection: 55
      },
      centerLogo: {
        sizePct: 28,
        marginPx: 6,
        hideDots: true
      }
    }
  };

  let state = JSON.parse(JSON.stringify(DEFAULT_OPTIONS));
  let eventsBound = false;

  function init() {
    const container = document.getElementById('tool-view-qr-generator');
    if (!container) return;

    renderStylePresetsGallery('all');
    renderFramesGallery('all');
    if (!eventsBound) {
      bindEvents();
      eventsBound = true;
    }
    renderLiveQR();
  }

  function getFrameRenderer() {
    return window.QRFrameRenderer || (typeof QRFrameRenderer !== 'undefined' ? QRFrameRenderer : null);
  }

  function getPresetsData() {
    return window.QR_PRESETS_DATA || (typeof QR_PRESETS_DATA !== 'undefined' ? QR_PRESETS_DATA : null);
  }

  /**
   * Generates effective string payload based on active QR Type
   */
  function getEffectiveData() {
    const type = state.qrType || 'url';
    const td = state.typeData || {};

    if (type === 'url') {
      const urlInput = document.getElementById('mqr-url-input');
      let raw = urlInput ? urlInput.value.trim() : (td.url ? td.url.url : '');
      if (!raw) return 'https://abdur07-svg.github.io/Veltora/';
      if (!/^https?:\/\//i.test(raw) && !/^mailto:/i.test(raw) && !/^tel:/i.test(raw)) {
        return 'https://' + raw;
      }
      return raw;
    }

    if (type === 'upi') {
      const paInput = document.getElementById('mqr-upi-pa');
      const pnInput = document.getElementById('mqr-upi-pn');
      const amInput = document.getElementById('mqr-upi-am');
      const tnInput = document.getElementById('mqr-upi-tn');

      const pa = paInput ? paInput.value.trim() : (td.upi ? td.upi.pa : '');
      const pn = pnInput ? pnInput.value.trim() : (td.upi ? td.upi.pn : '');
      const am = amInput ? amInput.value.trim() : (td.upi ? td.upi.am : '');
      const tn = tnInput ? tnInput.value.trim() : (td.upi ? td.upi.tn : '');

      if (!pa) return 'upi://pay?pa=merchant@upi&cu=INR';

      let upi = `upi://pay?pa=${encodeURIComponent(pa)}&cu=INR`;
      if (pn) upi += `&pn=${encodeURIComponent(pn)}`;
      if (am && !isNaN(Number(am)) && Number(am) > 0) {
        upi += `&am=${encodeURIComponent(Number(am).toFixed(2))}`;
      }
      if (tn) upi += `&tn=${encodeURIComponent(tn)}`;
      return upi;
    }

    if (type === 'wifi') {
      const ssidInput = document.getElementById('mqr-wifi-ssid');
      const authInput = document.getElementById('mqr-wifi-auth');
      const passInput = document.getElementById('mqr-wifi-pass');
      const hiddenInput = document.getElementById('mqr-wifi-hidden');

      const ssid = ssidInput ? ssidInput.value : (td.wifi ? td.wifi.ssid : '');
      const auth = authInput ? authInput.value : (td.wifi ? td.wifi.auth : 'WPA');
      const pass = passInput ? passInput.value : (td.wifi ? td.wifi.pass : '');
      const hidden = hiddenInput ? hiddenInput.checked : (td.wifi ? td.wifi.hidden : false);

      const escapeWifi = (str) => (str || '').replace(/([\\;,":])/g, '\\$1');

      if (!ssid) return 'WIFI:S:MyWiFi;T:WPA;P:password;;';

      if (auth === 'nopass') {
        return `WIFI:S:${escapeWifi(ssid)};T:nopass;${hidden ? 'H:true;' : ''};`;
      }
      return `WIFI:S:${escapeWifi(ssid)};T:${auth};P:${escapeWifi(pass)};${hidden ? 'H:true;' : ''};`;
    }

    if (type === 'text') {
      const textInput = document.getElementById('mqr-text-input');
      const raw = textInput ? textInput.value : (td.text ? td.text.text : '');
      return raw || 'Welcome to Veltora Mobile!';
    }

    if (type === 'email') {
      const addrInput = document.getElementById('mqr-email-addr');
      const subInput = document.getElementById('mqr-email-sub');
      const bodyInput = document.getElementById('mqr-email-body');

      const addr = addrInput ? addrInput.value.trim() : (td.email ? td.email.addr : '');
      const sub = subInput ? subInput.value.trim() : (td.email ? td.email.sub : '');
      const body = bodyInput ? bodyInput.value : (td.email ? td.email.body : '');

      if (!addr) return 'mailto:contact@example.com';

      const params = [];
      if (sub) params.push(`subject=${encodeURIComponent(sub)}`);
      if (body) params.push(`body=${encodeURIComponent(body)}`);

      return `mailto:${addr}${params.length ? '?' + params.join('&') : ''}`;
    }

    if (type === 'phone') {
      const phoneInput = document.getElementById('mqr-phone-number');
      const num = phoneInput ? phoneInput.value.trim() : (td.phone ? td.phone.number : '');
      if (!num) return 'tel:+18005550199';
      return `tel:${num.replace(/[^0-9+]/g, '')}`;
    }

    return 'https://abdur07-svg.github.io/Veltora/';
  }

  /**
   * Validate UPI VPA syntax (without claiming external bank check)
   */
  function validateUpiId(pa) {
    if (!pa) return { valid: false, message: 'Format check' };
    const valid = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(pa);
    return {
      valid,
      message: valid ? 'Valid format' : 'Invalid format (e.g. name@bank)'
    };
  }

  function updateUpiValidationUI() {
    const paInput = document.getElementById('mqr-upi-pa');
    const badge = document.getElementById('mqr-upi-validation-badge');
    if (!badge) return;

    const pa = paInput ? paInput.value.trim() : '';
    if (!pa) {
      badge.textContent = 'Format check';
      badge.className = 'qr-syntax-badge';
      return;
    }
    const res = validateUpiId(pa);
    badge.textContent = res.message;
    badge.className = `qr-syntax-badge ${res.valid ? 'valid' : 'invalid'}`;
  }

  /**
   * Cache current inputs into typeData
   */
  function cacheInputs() {
    if (!state.typeData) state.typeData = {};
    const type = state.qrType || 'url';

    if (type === 'url') {
      const el = document.getElementById('mqr-url-input');
      if (el) state.typeData.url = { url: el.value };
    } else if (type === 'upi') {
      const pa = document.getElementById('mqr-upi-pa');
      const pn = document.getElementById('mqr-upi-pn');
      const am = document.getElementById('mqr-upi-am');
      const tn = document.getElementById('mqr-upi-tn');
      state.typeData.upi = {
        pa: pa ? pa.value : '',
        pn: pn ? pn.value : '',
        am: am ? am.value : '',
        tn: tn ? tn.value : ''
      };
    } else if (type === 'wifi') {
      const ssid = document.getElementById('mqr-wifi-ssid');
      const auth = document.getElementById('mqr-wifi-auth');
      const pass = document.getElementById('mqr-wifi-pass');
      const hidden = document.getElementById('mqr-wifi-hidden');
      state.typeData.wifi = {
        ssid: ssid ? ssid.value : '',
        auth: auth ? auth.value : 'WPA',
        pass: pass ? pass.value : '',
        hidden: hidden ? hidden.checked : false
      };
    } else if (type === 'text') {
      const el = document.getElementById('mqr-text-input');
      if (el) state.typeData.text = { text: el.value };
    } else if (type === 'email') {
      const addr = document.getElementById('mqr-email-addr');
      const sub = document.getElementById('mqr-email-sub');
      const body = document.getElementById('mqr-email-body');
      state.typeData.email = {
        addr: addr ? addr.value : '',
        sub: sub ? sub.value : '',
        body: body ? body.value : ''
      };
    } else if (type === 'phone') {
      const el = document.getElementById('mqr-phone-number');
      if (el) state.typeData.phone = { number: el.value };
    }
  }

  /**
   * Restore cached inputs into form fields
   */
  function restoreInputs(type) {
    if (!state.typeData) return;
    const td = state.typeData;

    if (type === 'url' && td.url) {
      const el = document.getElementById('mqr-url-input');
      if (el && td.url.url !== undefined) el.value = td.url.url;
    } else if (type === 'upi' && td.upi) {
      const pa = document.getElementById('mqr-upi-pa');
      const pn = document.getElementById('mqr-upi-pn');
      const am = document.getElementById('mqr-upi-am');
      const tn = document.getElementById('mqr-upi-tn');
      if (pa && td.upi.pa !== undefined) pa.value = td.upi.pa;
      if (pn && td.upi.pn !== undefined) pn.value = td.upi.pn;
      if (am && td.upi.am !== undefined) am.value = td.upi.am;
      if (tn && td.upi.tn !== undefined) tn.value = td.upi.tn;
      updateUpiValidationUI();
    } else if (type === 'wifi' && td.wifi) {
      const ssid = document.getElementById('mqr-wifi-ssid');
      const auth = document.getElementById('mqr-wifi-auth');
      const pass = document.getElementById('mqr-wifi-pass');
      const hidden = document.getElementById('mqr-wifi-hidden');
      if (ssid && td.wifi.ssid !== undefined) ssid.value = td.wifi.ssid;
      if (auth && td.wifi.auth !== undefined) auth.value = td.wifi.auth;
      if (pass && td.wifi.pass !== undefined) pass.value = td.wifi.pass;
      if (hidden && td.wifi.hidden !== undefined) hidden.checked = td.wifi.hidden;

      const passGroup = document.getElementById('mqr-wifi-pass-group');
      if (passGroup) {
        passGroup.style.display = (auth && auth.value === 'nopass') ? 'none' : '';
      }
    } else if (type === 'text' && td.text) {
      const el = document.getElementById('mqr-text-input');
      const counter = document.getElementById('mqr-text-counter');
      if (el && td.text.text !== undefined) {
        el.value = td.text.text;
        if (counter) counter.textContent = `${el.value.length} chars`;
      }
    } else if (type === 'email' && td.email) {
      const addr = document.getElementById('mqr-email-addr');
      const sub = document.getElementById('mqr-email-sub');
      const body = document.getElementById('mqr-email-body');
      if (addr && td.email.addr !== undefined) addr.value = td.email.addr;
      if (sub && td.email.sub !== undefined) sub.value = td.email.sub;
      if (body && td.email.body !== undefined) body.value = td.email.body;
    } else if (type === 'phone' && td.phone) {
      const el = document.getElementById('mqr-phone-number');
      if (el && td.phone.number !== undefined) el.value = td.phone.number;
    }
  }

  /**
   * Switch active QR Type
   */
  function switchQRType(type) {
    if (state.qrType === type) return;

    cacheInputs();
    state.qrType = type;

    // Update active card highlight
    const grid = document.getElementById('mqr-type-selector');
    if (grid) {
      grid.querySelectorAll('.mqr-type-card').forEach(c => {
        c.classList.toggle('active', c.getAttribute('data-type') === type);
      });
    }

    // Toggle dynamic form display
    const types = ['url', 'upi', 'wifi', 'text', 'email', 'phone'];
    types.forEach(t => {
      const pane = document.getElementById(`mqr-pane-${t}`);
      if (pane) {
        pane.classList.toggle('hidden', t !== type);
      }
    });

    restoreInputs(type);
    renderLiveQR();
  }

  /**
   * Build QRCodeStyling configuration
   */
  function buildQRConfig(pixelSize) {
    const size = pixelSize || state.size || 280;
    const data = getEffectiveData();
    const ecLevel = state.errorCorrection || 'M';

    const cornerSquareColor = state.customEyeColor ? state.colorEye : state.colorFg;
    const cornerDotColor = state.customEyeColor ? state.colorEye : state.colorFg;

    const dotsOptions = {
      type: state.patternStyle
    };

    if (state.gradientEnabled) {
      dotsOptions.gradient = {
        type: 'linear',
        rotation: 0,
        colorStops: [
          { offset: 0, color: state.colorFg },
          { offset: 1, color: state.colorFg2 || '#9333ea' }
        ]
      };
    } else {
      dotsOptions.color = state.colorFg;
    }

    const config = {
      width: size,
      height: size,
      type: 'canvas',
      data: data,
      margin: parseInt(state.margin, 10) || 8,
      qrOptions: {
        typeNumber: 0,
        mode: 'Byte',
        errorCorrectionLevel: ecLevel
      },
      dotsOptions: dotsOptions,
      cornersSquareOptions: {
        type: state.cornerSquareStyle,
        color: cornerSquareColor
      },
      cornersDotOptions: {
        type: state.cornerDotStyle,
        color: cornerDotColor
      },
      backgroundOptions: {
        color: state.bgTransparent ? 'transparent' : state.colorBg
      }
    };

    return config;
  }

  /**
   * Re-composite preview using cached base QR
   */
  function updateCompositePreview() {
    if (!cachedBaseQRCanvas) {
      renderLiveQR();
      return;
    }

    const renderer = getFrameRenderer();
    const presetsData = getPresetsData();

    const framePreset = (presetsData && presetsData.FRAME_PRESETS)
      ? presetsData.FRAME_PRESETS.find(f => f.id === state.activeFrameId)
      : null;

    const frameOptions = {
      color: state.frameColor,
      textColor: state.frameTextColor,
      bgColor: state.frameBg,
      text: state.frameText !== undefined ? state.frameText : (framePreset ? framePreset.defaultText : 'SCAN ME')
    };

    const labelOptions = {
      text: state.labelText,
      position: state.labelPosition,
      fontSize: state.labelFontSize,
      fontFamily: state.labelFontFamily,
      fontWeight: state.labelFontWeight,
      textColor: state.labelTextColor,
      bgColor: state.labelBgColor,
      align: state.labelAlign,
      padding: state.labelPadding
    };

    let composite = cachedBaseQRCanvas;
    if (renderer && typeof renderer.renderComposite === 'function') {
      composite = renderer.renderComposite(cachedBaseQRCanvas, framePreset, frameOptions, labelOptions);
    }
    composite = ensureSolidQuietMarginIfOpaque(composite, framePreset);

    currentCompositeCanvas = composite;

    const mount = document.getElementById('mobile-qr-preview-mount');
    if (mount) {
      mount.innerHTML = '';
      const stageInner = document.createElement('div');
      stageInner.className = 'mqr-canvas-stage-inner';
      stageInner.appendChild(composite);

      const overlaySvg = buildSubjectOutlineOverlaySvg(
        composite,
        cachedBaseQRCanvas,
        framePreset,
        labelOptions
      );
      if (overlaySvg) {
        stageInner.appendChild(overlaySvg);
      }

      mount.appendChild(stageInner);
    }

    updateInfoSection();
    runScannabilityCheck(composite, getEffectiveData());
    const zoomModal = document.getElementById('mqr-zoom-modal');
    if (zoomModal && !zoomModal.classList.contains('hidden')) {
      renderZoomPreviewModal();
    }
  }

  async function renderZoomPreviewModal() {
    const mount = document.getElementById('mqr-zoom-mount');
    if (!mount || typeof window.QRCodeStyling === 'undefined') return;

    try {
      const previewDim = Math.max(520, state.size || 280);
      const zoomConfig = buildQRConfig(previewDim);
      const zoomQR = new window.QRCodeStyling(zoomConfig);
      const rawCanvas = await zoomQR._getElement('png');
      if (!rawCanvas) return;

      const baseCanvas = applyImageArtToQrCanvas(rawCanvas, zoomQR._qr || null, previewDim);
      const presetsData = getPresetsData();
      const framePreset = (presetsData && presetsData.FRAME_PRESETS)
        ? presetsData.FRAME_PRESETS.find(f => f.id === state.activeFrameId)
        : null;
      const frameOptions = {
        color: state.frameColor,
        textColor: state.frameTextColor,
        bgColor: state.frameBg,
        text: state.frameText !== undefined ? state.frameText : (framePreset ? framePreset.defaultText : 'SCAN ME')
      };
      const fontScale = previewDim / 240;
      const labelOptions = {
        text: state.labelText,
        position: state.labelPosition,
        fontSize: Math.round(state.labelFontSize * fontScale),
        fontFamily: state.labelFontFamily,
        fontWeight: state.labelFontWeight,
        textColor: state.labelTextColor,
        bgColor: state.labelBgColor,
        align: state.labelAlign,
        padding: Math.round(state.labelPadding * fontScale)
      };

      const renderer = getFrameRenderer();
      let composite = (renderer && typeof renderer.renderComposite === 'function')
        ? renderer.renderComposite(baseCanvas, framePreset, frameOptions, labelOptions)
        : baseCanvas;
      composite = ensureSolidQuietMarginIfOpaque(composite, framePreset);

      mount.innerHTML = '';
      const stageInner = document.createElement('div');
      stageInner.className = 'mqr-canvas-stage-inner';
      stageInner.appendChild(composite);

      const overlaySvg = buildSubjectOutlineOverlaySvg(composite, baseCanvas, framePreset, labelOptions);
      if (overlaySvg) stageInner.appendChild(overlaySvg);

      mount.appendChild(stageInner);

      const zoomScan = document.getElementById('mqr-zoom-scan-status');
      const stickyScan = document.getElementById('mqr-scan-status-pill');
      if (zoomScan && stickyScan) {
        zoomScan.className = stickyScan.className;
        zoomScan.textContent = stickyScan.textContent;
      }
    } catch (e) {
      console.error('Zoom preview error:', e);
    }
  }

  function openZoomPreview() {
    const modal = document.getElementById('mqr-zoom-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    renderZoomPreviewModal();
  }

  function closeZoomPreview() {
    const modal = document.getElementById('mqr-zoom-modal');
    if (modal) modal.classList.add('hidden');
  }

  function getScaledMargin(size) {
    const baseMargin = parseInt(state.margin, 10);
    const m = isNaN(baseMargin) ? 8 : baseMargin;
    return Math.round(m * (size / 280));
  }

  function ensureSolidQuietMarginIfOpaque(canvas, framePreset) {
    if (!canvas || state.bgTransparent || (framePreset && framePreset.type !== 'none')) return canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = state.colorBg || '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    return canvas;
  }

  function isInsideFinderZone(r, c, N) {
    return (r < 8 && c < 8) || (r < 8 && c >= N - 8) || (r >= N - 8 && c < 8);
  }

  function getQrAlignmentCenters(N) {
    const version = Math.round((N - 17) / 4);
    if (version < 2 || version > 40) return [];
    const numAlign = Math.floor(version / 7) + 2;
    const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
    const pos = [6];
    let curr = N - 7;
    for (let i = 1; i < numAlign; i++) {
      pos.push(curr);
      curr -= step;
    }
    return pos;
  }

  function isInsideAlignmentZone(r, c, alignCoords, N) {
    for (let i = 0; i < alignCoords.length; i++) {
      for (let j = 0; j < alignCoords.length; j++) {
        const cr = alignCoords[i];
        const cc = alignCoords[j];
        if (isInsideFinderZone(cr, cc, N)) continue;
        if (Math.abs(r - cr) <= 2 && Math.abs(c - cc) <= 2) return true;
      }
    }
    return false;
  }

  function computeSubjectMaskWeight(r, c, N, sub) {
    if (!sub || sub.shape === 'off') return 0;
    const nx = (c + 0.5) / N - 0.5;
    const ny = (r + 0.5) / N - 0.5;
    const halfW = Math.max(0.05, (sub.width / 100) * 0.5);
    const halfH = Math.max(0.05, (sub.height / 100) * 0.5);
    const dx = (nx - sub.x / 100) / halfW;
    const dy = (ny - sub.y / 100) / halfH;
    const dist = sub.shape === 'rect' ? Math.max(Math.abs(dx), Math.abs(dy)) : Math.hypot(dx, dy);
    const fade = 0.02 + (sub.softEdge / 100) * 0.65;
    const inner = 1 - fade * 0.5;
    const outer = 1 + fade * 0.5;
    if (dist <= inner) return 1;
    if (dist >= outer) return 0;
    const t = (outer - dist) / (outer - inner);
    return t * t * (3 - 2 * t);
  }

  function parseHexLum(hex) {
    if (!hex || hex === 'transparent') return 255;
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return 255;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function getImageCoverRect(boxX, boxY, boxW, boxH, img, imgArtCfg) {
    const iw = img.naturalWidth || img.width || boxW;
    const ih = img.naturalHeight || img.height || boxH;
    const baseScale = Math.max(boxW / iw, boxH / ih);
    const zoom = Math.min(3, Math.max(0.5, Number(imgArtCfg.zoom) || 1));
    const drawW = iw * baseScale * zoom;
    const drawH = ih * baseScale * zoom;
    const offsetX = ((Number(imgArtCfg.posX) || 0) / 100) * (boxW * 0.5);
    const offsetY = ((Number(imgArtCfg.posY) || 0) / 100) * (boxH * 0.5);
    const drawX = boxX + (boxW - drawW) / 2 + offsetX;
    const drawY = boxY + (boxH - drawH) / 2 + offsetY;
    return { drawX, drawY, drawW, drawH };
  }

  function drawFilteredImageInBox(ctx, boxX, boxY, boxW, boxH, img, imgArtCfg, applyOpacity) {
    const rect = getImageCoverRect(boxX, boxY, boxW, boxH, img, imgArtCfg);
    ctx.save();
    ctx.beginPath();
    ctx.rect(boxX, boxY, boxW, boxH);
    ctx.clip();
    ctx.filter = `brightness(${imgArtCfg.brightness}) contrast(${imgArtCfg.contrast}) saturate(${imgArtCfg.saturation})`;
    if (applyOpacity) {
      ctx.globalAlpha = Math.min(1, Math.max(0, (Number(imgArtCfg.opacity) ?? 100) / 100));
    }
    ctx.drawImage(img, rect.drawX, rect.drawY, rect.drawW, rect.drawH);
    ctx.restore();
    return rect;
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawCanvasDot(ctx, cx, cy, cellSize, style, scale) {
    const s = cellSize * scale;
    const half = s / 2;
    const x = cx - half;
    const y = cy - half;
    if (style === 'dots') {
      ctx.beginPath();
      ctx.arc(cx, cy, half, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'rounded' || style === 'flower') {
      drawRoundedRectPath(ctx, x, y, s, s, s * 0.28);
      ctx.fill();
    } else if (style === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - half);
      ctx.lineTo(cx + half, cy);
      ctx.lineTo(cx, cy + half);
      ctx.lineTo(cx - half, cy);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'heart') {
      const r = s * 0.45;
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.85);
      ctx.bezierCurveTo(cx - r * 1.4, cy, cx - r * 0.9, cy - r * 1.15, cx, cy - r * 0.35);
      ctx.bezierCurveTo(cx + r * 0.9, cy - r * 1.15, cx + r * 1.4, cy, cx, cy + r * 0.85);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(x, y, s, s);
    }
  }

  function drawCornerFinderCanvas(ctx, row0, col0, margin, cellSize, eyeColor, bgColor, scanProt, sqStyle, dotStyle) {
    const sepPadX = col0 === 0 ? 0 : -1;
    const sepPadY = row0 === 0 ? 0 : -1;
    const sepW = 8 * cellSize;
    const sepX = margin + (col0 + sepPadX) * cellSize;
    const sepY = margin + (row0 + sepPadY) * cellSize;
    const boxX = margin + col0 * cellSize;
    const boxY = margin + row0 * cellSize;
    const boxS = 7 * cellSize;

    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.globalAlpha = 0.42 + 0.58 * scanProt;
    ctx.fillRect(sepX, sepY, sepW, sepW);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = eyeColor;
    const ringRadius = (sqStyle === 'dot')
      ? boxS * 0.5
      : (sqStyle === 'extra-rounded' || sqStyle === 'flower' || sqStyle === 'leaf') ? boxS * 0.24 : 0;
    if (ringRadius > 0) {
      drawRoundedRectPath(ctx, boxX, boxY, boxS, boxS, ringRadius);
      ctx.fill();
      ctx.fillStyle = bgColor;
      const inPad = cellSize;
      drawRoundedRectPath(ctx, boxX + inPad, boxY + inPad, boxS - 2 * inPad, boxS - 2 * inPad, Math.max(0, ringRadius * 0.65));
      ctx.fill();
    } else {
      ctx.fillRect(boxX, boxY, boxS, boxS);
      ctx.fillStyle = bgColor;
      ctx.fillRect(boxX + cellSize, boxY + cellSize, 5 * cellSize, 5 * cellSize);
    }

    ctx.fillStyle = eyeColor;
    drawCanvasDot(ctx, boxX + 3.5 * cellSize, boxY + 3.5 * cellSize, 3 * cellSize, dotStyle === 'dot' ? 'dots' : dotStyle, 1);
    ctx.restore();
  }

  function computeVisualModulePaint(isDark, isStruct, subWeight, bgLum, imgArt, dotsBg, dotsSub, scanProt) {
    const baseDensity = dotsBg * (1 - subWeight) + dotsSub * subWeight;
    const density = isStruct ? Math.max(baseDensity, 0.65 + 0.35 * scanProt) : baseDensity;

    if (isDark) {
      if (density <= 0.01 && !isStruct && (scanProt < 0.65 || bgLum < 80)) return null;
      const effDensity = Math.max(
        density,
        isStruct ? (0.72 + 0.28 * scanProt) : (scanProt > 0.4 && bgLum > 105 ? 0.44 * scanProt : 0)
      );
      if (effDensity <= 0.01) return null;
      const scale = isStruct
        ? Math.min(1, 0.74 + 0.26 * scanProt)
        : Math.min(1, 0.46 + 0.42 * effDensity + scanProt * 0.16);
      const alpha = Math.min(1, 0.78 + 0.22 * Math.max(effDensity, scanProt));
      return { isDarkModule: true, scale, alpha };
    }

    if (scanProt <= 0.04) return null;
    if (!isStruct && bgLum >= 195) return null;

    const darknessNeed = bgLum < 120 ? 1 : Math.max(0.28, (195 - bgLum) / 145);
    const structBoost = isStruct ? 0.3 : 0;
    const subPenalty = isStruct ? 1 : (1 - subWeight * (1 - scanProt) * 0.32);
    const alpha = Math.min(1, (0.68 + 0.32 * scanProt) * darknessNeed * subPenalty + structBoost);
    if (alpha <= 0.06) return null;
    const scale = isStruct
      ? Math.min(0.96, 0.68 + 0.28 * scanProt)
      : Math.min(0.92, 0.56 + 0.32 * scanProt);
    return { isDarkModule: false, scale, alpha };
  }

  function renderVisualQrCanvas(qrMatrix, size) {
    const N = qrMatrix.getModuleCount();
    const margin = getScaledMargin(size);
    const gridSize = Math.max(64, size - 2 * margin);
    const cellSize = gridSize / N;
    const imgArt = state.imageArt;
    const sub = imgArt.subject;
    const bgColor = state.bgTransparent ? '#ffffff' : state.colorBg;
    const eyeColor = state.customEyeColor ? state.colorEye : state.colorFg;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = size;
    outCanvas.height = size;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return null;

    if (!state.bgTransparent) {
      ctx.fillStyle = state.colorBg;
      ctx.fillRect(0, 0, size, size);
    }

    const bufSide = Math.max(32, Math.round(gridSize));
    const imgBuf = document.createElement('canvas');
    imgBuf.width = bufSide;
    imgBuf.height = bufSide;
    const imgCtx = imgBuf.getContext('2d');
    if (!state.bgTransparent) {
      imgCtx.fillStyle = state.colorBg;
      imgCtx.fillRect(0, 0, bufSide, bufSide);
    }
    drawFilteredImageInBox(imgCtx, 0, 0, bufSide, bufSide, imageRuntime.img, imgArt, true);
    const imgPixels = imgCtx.getImageData(0, 0, bufSide, bufSide).data;

    ctx.drawImage(imgBuf, margin, margin, gridSize, gridSize);

    let fgFill = state.colorFg;
    if (state.gradientEnabled) {
      const grad = ctx.createLinearGradient(margin, margin, margin + gridSize, margin + gridSize);
      grad.addColorStop(0, state.colorFg);
      grad.addColorStop(1, state.colorFg2 || '#9333ea');
      fgFill = grad;
    }

    const alignCoords = getQrAlignmentCenters(N);
    const dotsSub = (Number(sub.dotsOnSubject) ?? 40) / 100;
    const dotsBg = (Number(sub.dotsOnBg) ?? 100) / 100;
    const scanProt = (Number(sub.scanProtection) ?? 55) / 100;
    const bgHexLum = parseHexLum(bgColor);
    const opFrac = Math.min(1, Math.max(0, (Number(imgArt.opacity) ?? 100) / 100));

    [[0, 0], [0, N - 7], [N - 7, 0]].forEach(([fr, fc]) => {
      drawCornerFinderCanvas(
        ctx, fr, fc, margin, cellSize, eyeColor, bgColor,
        scanProt, state.cornerSquareStyle, state.cornerDotStyle
      );
    });

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (isInsideFinderZone(r, c, N)) continue;
        const isDark = qrMatrix.isDark(r, c);
        const isStruct = (r === 6 || c === 6 || isInsideAlignmentZone(r, c, alignCoords, N));
        const subWeight = computeSubjectMaskWeight(r, c, N, sub);

        const cx = margin + (c + 0.5) * cellSize;
        const cy = margin + (r + 0.5) * cellSize;
        const px = Math.min(bufSide - 1, Math.max(0, Math.round(((c + 0.5) / N) * bufSide)));
        const py = Math.min(bufSide - 1, Math.max(0, Math.round(((r + 0.5) / N) * bufSide)));
        const pIdx = (py * bufSide + px) * 4;
        const rawLum = 0.299 * imgPixels[pIdx] + 0.587 * imgPixels[pIdx + 1] + 0.114 * imgPixels[pIdx + 2];
        const pixAlpha = (imgPixels[pIdx + 3] / 255) * opFrac;
        const bgLum = rawLum * pixAlpha + bgHexLum * (1 - pixAlpha);

        const paint = computeVisualModulePaint(isDark, isStruct, subWeight, bgLum, imgArt, dotsBg, dotsSub, scanProt);
        if (!paint) continue;

        ctx.save();
        ctx.fillStyle = paint.isDarkModule ? fgFill : bgColor;
        ctx.globalAlpha = paint.alpha;
        drawCanvasDot(ctx, cx, cy, cellSize, state.patternStyle, paint.scale);
        ctx.restore();
      }
    }

    return outCanvas;
  }

  function renderCenterLogoQrCanvas(rawCanvas, size) {
    const outCanvas = document.createElement('canvas');
    outCanvas.width = size;
    outCanvas.height = size;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return rawCanvas;

    ctx.drawImage(rawCanvas, 0, 0, size, size);

    const imgArt = state.imageArt;
    const cfg = imgArt.centerLogo;
    const margin = getScaledMargin(size);
    const gridSize = Math.max(64, size - 2 * margin);
    const logoSize = Math.round(gridSize * ((Number(cfg.sizePct) || 28) / 100));
    const pad = Math.round((Number(cfg.marginPx) || 0) * (size / 280));
    const totalBox = logoSize + pad * 2;
    const bx = (size - totalBox) / 2;
    const by = (size - totalBox) / 2;
    const lx = (size - logoSize) / 2;
    const ly = (size - logoSize) / 2;
    const cornerR = Math.max(4, Math.round(totalBox * 0.14));

    if (cfg.hideDots) {
      ctx.save();
      drawRoundedRectPath(ctx, bx, by, totalBox, totalBox, cornerR);
      if (state.bgTransparent) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = '#000000';
      } else {
        ctx.fillStyle = state.colorBg || '#ffffff';
      }
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    drawRoundedRectPath(ctx, lx, ly, logoSize, logoSize, Math.max(3, Math.round(logoSize * 0.12)));
    ctx.clip();
    drawFilteredImageInBox(ctx, lx, ly, logoSize, logoSize, imageRuntime.img, imgArt, true);
    ctx.restore();

    return outCanvas;
  }

  function buildSubjectOutlineOverlaySvg(composite, baseQRCanvas, framePreset, labelOptions) {
    const imgArt = state.imageArt;
    if (!imgArt.enabled || !imageRuntime.img || imgArt.renderMode !== 'visual') return null;
    if (!imgArt.subject || imgArt.subject.shape === 'off' || !imgArt.subject.showOutline) return null;

    const qrW = baseQRCanvas.width || state.size || 280;
    const frameSize = Math.max(480, qrW);
    const hasLabel = Boolean(labelOptions && labelOptions.text && labelOptions.text.trim().length > 0);
    const labelPos = (labelOptions && labelOptions.position) || 'bottom';
    const labelPad = (labelOptions && typeof labelOptions.padding === 'number') ? labelOptions.padding : 12;
    const labelFontSize = (labelOptions && labelOptions.fontSize) ? parseInt(labelOptions.fontSize, 10) : 16;
    const labelExtraH = hasLabel && (labelPos === 'top' || labelPos === 'bottom') ? Math.round(labelFontSize * 1.5 + labelPad * 2) : 0;
    const labelExtraW = hasLabel && (labelPos === 'left' || labelPos === 'right') ? Math.round(labelFontSize * 1.5 + labelPad * 2) : 0;
    const frameOffsetX = (hasLabel && labelPos === 'left') ? labelExtraW : 0;
    const frameOffsetY = (hasLabel && labelPos === 'top') ? labelExtraH : 0;

    let destX = 0;
    let destY = 0;
    let drawSize = qrW;
    const renderer = getFrameRenderer();
    if (!framePreset || framePreset.type === 'none' || !renderer || !renderer.FRAME_TEMPLATES) {
      const centerScale = Math.min((frameSize * 0.88) / qrW, (frameSize * 0.88) / qrW);
      drawSize = qrW * centerScale;
      destX = frameOffsetX + (frameSize - drawSize) / 2;
      destY = frameOffsetY + (frameSize - drawSize) / 2;
    } else {
      const def = renderer.FRAME_TEMPLATES[framePreset.type] || renderer.FRAME_TEMPLATES['banner-bottom'];
      const S = frameSize / 48;
      destX = frameOffsetX + def.qrBox.x * S;
      destY = frameOffsetY + def.qrBox.y * S;
      drawSize = def.qrBox.size * S;
    }

    const scaledMarginRatio = getScaledMargin(qrW) / qrW;
    const inset = scaledMarginRatio * drawSize;
    const gridDrawSize = drawSize - 2 * inset;
    const sub = imgArt.subject;
    const cx = destX + inset + gridDrawSize * (0.5 + sub.x / 100);
    const cy = destY + inset + gridDrawSize * (0.5 + sub.y / 100);
    const sw = gridDrawSize * (sub.width / 100);
    const sh = gridDrawSize * (sub.height / 100);

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'mqr-subject-outline-overlay');
    svg.setAttribute('viewBox', `0 0 ${composite.width} ${composite.height}`);
    svg.setAttribute('aria-hidden', 'true');

    const shapeEl = document.createElementNS(svgNS, sub.shape === 'rect' ? 'rect' : 'ellipse');
    if (sub.shape === 'rect') {
      shapeEl.setAttribute('x', (cx - sw / 2).toFixed(2));
      shapeEl.setAttribute('y', (cy - sh / 2).toFixed(2));
      shapeEl.setAttribute('width', sw.toFixed(2));
      shapeEl.setAttribute('height', sh.toFixed(2));
      shapeEl.setAttribute('rx', '8');
    } else {
      shapeEl.setAttribute('cx', cx.toFixed(2));
      shapeEl.setAttribute('cy', cy.toFixed(2));
      shapeEl.setAttribute('rx', (sw / 2).toFixed(2));
      shapeEl.setAttribute('ry', (sh / 2).toFixed(2));
    }
    shapeEl.setAttribute('fill', 'rgba(255, 87, 51, 0.08)');
    shapeEl.setAttribute('stroke', '#ff5733');
    shapeEl.setAttribute('stroke-width', String(Math.max(3, composite.width * 0.008)));
    shapeEl.setAttribute('stroke-dasharray', `${Math.max(6, composite.width * 0.02)} ${Math.max(4, composite.width * 0.012)}`);
    svg.appendChild(shapeEl);
    return svg;
  }

  async function runScannabilityCheck(compositeCanvas, expectedData) {
    const pill = document.getElementById('mqr-scan-status-pill');
    if (!pill) return;

    const seq = ++scanCheckSeq;
    const hasImage = state.imageArt.enabled && imageRuntime.img;
    if (!hasImage) {
      pill.className = 'mqr-scan-status-pill hidden';
      pill.textContent = '';
      return;
    }

    pill.className = 'mqr-scan-status-pill info';
    pill.textContent = 'Checking scan readiness...';

    if (typeof window.BarcodeDetector === 'function') {
      try {
        if (!barcodeDetectorInstance) {
          barcodeDetectorInstance = new window.BarcodeDetector({ formats: ['qr_code'] });
        }
        const results = await barcodeDetectorInstance.detect(compositeCanvas);
        if (seq !== scanCheckSeq) return;
        if (results && results.length > 0) {
          const exact = results.some(r => r.rawValue === expectedData);
          pill.className = 'mqr-scan-status-pill pass';
          pill.textContent = exact ? '✓ Scannable — Verified live' : '✓ QR detected';
          return;
        }
        pill.className = 'mqr-scan-status-pill warn';
        pill.textContent = '⚠ Raise Scan Protection to improve scan';
        return;
      } catch (err) {
        if (seq !== scanCheckSeq) return;
      }
    }

    pill.className = state.errorCorrection === 'H' ? 'mqr-scan-status-pill info' : 'mqr-scan-status-pill warn';
    pill.textContent = state.errorCorrection === 'H'
      ? 'ECC H Active — Verify with camera'
      : 'Use ECC H for image QR';
  }

  function applyImageArtToQrCanvas(rawCanvas, qrMatrix, size) {
    const imgArt = state.imageArt;
    if (!imgArt || !imgArt.enabled || !imageRuntime.img) return rawCanvas;
    if (imgArt.renderMode === 'visual' && qrMatrix && typeof qrMatrix.getModuleCount === 'function') {
      return renderVisualQrCanvas(qrMatrix, size) || rawCanvas;
    }
    return renderCenterLogoQrCanvas(rawCanvas, size) || rawCanvas;
  }

  /**
   * Render Live QR code from scratch
   */
  async function renderLiveQR() {
    const mount = document.getElementById('mobile-qr-preview-mount');
    if (!mount) return;

    if (typeof window.QRCodeStyling === 'undefined') {
      mount.innerHTML = '<div style="padding:15px; color:#ef4444; text-align:center; font-size:0.8rem;">Loading engine...</div>';
      return;
    }

    try {
      const config = buildQRConfig(state.size);
      qrInstance = new window.QRCodeStyling(config);

      const rawCanvas = await qrInstance._getElement('png');
      if (!rawCanvas) return;

      cachedQrMatrix = qrInstance._qr || null;
      cachedBaseQRCanvas = applyImageArtToQrCanvas(rawCanvas, cachedQrMatrix, state.size);
      updateCompositePreview();
    } catch (e) {
      console.error('Error generating Mobile QR Code:', e);
      mount.innerHTML = `<div style="padding:15px; color:#ef4444; font-size:0.75rem; text-align:center;">Error: ${e.message}</div>`;
    }
  }

  function scheduleUpdate() {
    if (updateDebounceTimer) clearTimeout(updateDebounceTimer);
    updateDebounceTimer = setTimeout(() => {
      renderLiveQR();
    }, 120);
  }

  function updateInfoSection() {
    const warnEl = document.getElementById('mobile-qr-contrast-warn');
    if (warnEl) {
      const isLowContrast = checkLowContrast(state.colorFg, state.colorBg);
      if (isLowContrast) {
        warnEl.textContent = 'Low contrast. QR may scan slowly.';
        warnEl.classList.remove('hidden');
      } else {
        warnEl.classList.add('hidden');
      }
    }
  }

  function checkLowContrast(hex1, hex2) {
    function getLum(hex) {
      if (!hex || hex === 'transparent') return 1;
      const c = hex.replace('#', '');
      if (c.length !== 6) return 0.5;
      const r = parseInt(c.substr(0, 2), 16) / 255;
      const g = parseInt(c.substr(2, 2), 16) / 255;
      const b = parseInt(c.substr(4, 2), 16) / 255;
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const l1 = getLum(hex1);
    const l2 = getLum(hex2);
    return Math.abs(l1 - l2) < 0.22;
  }

  /**
   * Fallback inline SVG generator for preset thumbnails
   */
  function generatePresetThumbnailFallback(preset) {
    const fg = preset.fgColor || '#121214';
    const bg = preset.bgColor || '#ffffff';
    const eye = preset.eyeColor || fg;
    return `<svg viewBox="0 0 48 48" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="border-radius: 6px; background: ${bg};">
      <rect width="48" height="48" fill="${bg}" rx="6"/>
      <rect x="5" y="5" width="12" height="12" rx="3" fill="none" stroke="${eye}" stroke-width="2.5"/>
      <circle cx="11" cy="11" r="2.8" fill="${eye}"/>
      <rect x="31" y="5" width="12" height="12" rx="3" fill="none" stroke="${eye}" stroke-width="2.5"/>
      <circle cx="37" cy="11" r="2.8" fill="${eye}"/>
      <rect x="5" y="31" width="12" height="12" rx="3" fill="none" stroke="${eye}" stroke-width="2.5"/>
      <circle cx="11" cy="37" r="2.8" fill="${eye}"/>
      <rect x="20" y="8" width="2.4" height="2.4" fill="${fg}"/> <rect x="24" y="8" width="2.4" height="2.4" fill="${fg}"/>
      <rect x="20" y="20" width="2.4" height="2.4" fill="${fg}"/> <rect x="24" y="20" width="2.4" height="2.4" fill="${fg}"/>
      <rect x="28" y="20" width="2.4" height="2.4" fill="${fg}"/> <rect x="32" y="20" width="2.4" height="2.4" fill="${fg}"/>
      <rect x="20" y="32" width="2.4" height="2.4" fill="${fg}"/> <rect x="24" y="32" width="2.4" height="2.4" fill="${fg}"/>
    </svg>`;
  }

  /**
   * Fallback inline SVG generator for frame thumbnails
   */
  function generateFrameThumbnailFallback(frame) {
    const text = (frame.defaultText || 'SCAN').toUpperCase();
    return `<svg viewBox="0 0 48 48" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="3" width="40" height="42" rx="5" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2"/>
      <rect x="12" y="35" width="24" height="6.5" rx="3" fill="#1E293B"/>
      <text x="24" y="39.5" fill="#FFFFFF" font-size="3.5" font-weight="bold" font-family="sans-serif" text-anchor="middle">${text}</text>
      <g transform="translate(14, 9) scale(0.42)">
        <rect x="0" y="0" width="14" height="14" rx="2" fill="none" stroke="#334155" stroke-width="2.6"/>
        <rect x="4" y="4" width="6" height="6" fill="#334155"/>
        <rect x="34" y="0" width="14" height="14" rx="2" fill="none" stroke="#334155" stroke-width="2.6"/>
        <rect x="38" y="4" width="6" height="6" fill="#334155"/>
        <rect x="0" y="34" width="14" height="14" rx="2" fill="none" stroke="#334155" stroke-width="2.6"/>
        <rect x="4" y="38" width="6" height="6" fill="#334155"/>
        <rect x="18" y="16" width="12" height="12" fill="#334155"/>
      </g>
    </svg>`;
  }

  /**
   * Render 45 Style Preset Cards
   */
  function renderStylePresetsGallery(filterTheme = 'all') {
    const container = document.getElementById('mqr-style-presets-gallery');
    const presetsData = getPresetsData();
    if (!container || !presetsData) return;

    container.innerHTML = '';
    const presets = presetsData.STYLE_PRESETS;
    const renderer = getFrameRenderer();

    presets.forEach(preset => {
      if (filterTheme !== 'all' && preset.theme !== filterTheme) return;

      const card = document.createElement('div');
      card.className = `qr-gallery-card ${state.activePresetId === preset.id ? 'active' : ''}`;
      card.setAttribute('data-preset-id', preset.id);

      let thumbSvg = styleThumbnailSvgCache.get(preset.id);
      if (!thumbSvg) {
        if (renderer && typeof renderer.generateStyleThumbnailSvg === 'function') {
          thumbSvg = renderer.generateStyleThumbnailSvg(preset);
        }
        if (!thumbSvg) {
          thumbSvg = generatePresetThumbnailFallback(preset);
        }
        if (thumbSvg) styleThumbnailSvgCache.set(preset.id, thumbSvg);
      }

      card.innerHTML = `
        <div class="qr-gallery-thumb">
          ${thumbSvg}
        </div>
        <span class="qr-gallery-name">${preset.name}</span>
      `;

      card.addEventListener('click', () => {
        applyStylePreset(preset);
      });

      container.appendChild(card);
    });
  }

  /**
   * Apply a Style Preset
   */
  function applyStylePreset(preset) {
    state.activePresetId = preset.id;
    state.patternStyle = preset.pattern;
    state.cornerSquareStyle = preset.cornerSq;
    state.cornerDotStyle = preset.cornerDot;
    state.colorFg = preset.fgColor;
    state.colorBg = preset.bgColor;
    state.colorEye = preset.eyeColor || preset.fgColor;
    state.customEyeColor = (preset.eyeColor !== preset.fgColor);
    state.gradientEnabled = false;
    state.bgTransparent = false;
    state.isFineTuneModified = false;

    syncUIWithState();

    const container = document.getElementById('mqr-style-presets-gallery');
    if (container) {
      container.querySelectorAll('.qr-gallery-card').forEach(c => {
        c.classList.toggle('active', c.getAttribute('data-preset-id') === preset.id);
      });
    }

    scheduleUpdate();
  }

  /**
   * Render 52 Frame Preset Cards
   */
  function renderFramesGallery(filterTheme = 'all') {
    const container = document.getElementById('mqr-frames-gallery');
    const presetsData = getPresetsData();
    if (!container || !presetsData) return;

    container.innerHTML = '';
    const frames = presetsData.FRAME_PRESETS;
    const renderer = getFrameRenderer();

    frames.forEach(frame => {
      if (filterTheme !== 'all' && frame.theme !== filterTheme) return;

      const card = document.createElement('div');
      card.className = `qr-gallery-card ${state.activeFrameId === frame.id ? 'active' : ''}`;
      card.setAttribute('data-frame-id', frame.id);

      let thumbSvg = frameThumbnailSvgCache.get(frame.id);
      if (!thumbSvg) {
        if (renderer && typeof renderer.generateFrameThumbnailSvg === 'function') {
          thumbSvg = renderer.generateFrameThumbnailSvg(frame);
        }
        if (!thumbSvg) {
          thumbSvg = generateFrameThumbnailFallback(frame);
        }
        if (thumbSvg) frameThumbnailSvgCache.set(frame.id, thumbSvg);
      }

      card.innerHTML = `
        <div class="qr-gallery-thumb">
          ${thumbSvg}
        </div>
        <span class="qr-gallery-name">${frame.name}</span>
      `;

      card.addEventListener('click', () => {
        applyFramePreset(frame);
      });

      container.appendChild(card);
    });
  }

  /**
   * Apply a Frame Preset
   */
  function applyFramePreset(frame) {
    state.activeFrameId = frame.id;

    const renderer = getFrameRenderer();
    const supportsCta = (renderer && typeof renderer.isFrameCtaSupported === 'function')
      ? renderer.isFrameCtaSupported(frame.type)
      : (frame.type !== 'none');

    const frameTextInput = document.getElementById('mqr-frame-text-input');
    if (frameTextInput) {
      if (!supportsCta) {
        frameTextInput.disabled = true;
        frameTextInput.placeholder = 'Selected frame has no banner';
        frameTextInput.title = 'This frame design does not include a CTA text banner';
      } else {
        frameTextInput.disabled = false;
        frameTextInput.placeholder = 'e.g. SCAN ME, ORDER HERE';
        frameTextInput.title = '';
        if (!state.userHasEditedCtaText) {
          state.frameText = (frame.defaultText !== undefined) ? frame.defaultText : 'SCAN ME';
          frameTextInput.value = state.frameText;
        } else {
          frameTextInput.value = state.frameText;
        }
      }
    }

    const container = document.getElementById('mqr-frames-gallery');
    if (container) {
      container.querySelectorAll('.qr-gallery-card').forEach(c => {
        c.classList.toggle('active', c.getAttribute('data-frame-id') === frame.id);
      });
    }

    updateCompositePreview();
  }

  function resetToPreset() {
    const presetsData = getPresetsData();
    if (!presetsData) return;

    const preset = presetsData.STYLE_PRESETS.find(p => p.id === state.activePresetId);
    if (preset) {
      applyStylePreset(preset);
      showToast('Reset to ' + preset.name, 'info');
    }
  }

  /**
   * Synchronize UI Controls with current State
   */
  function syncUIWithState() {
    syncColorPair('mqr-color-fg', 'mqr-color-fg-hex', state.colorFg);
    syncColorPair('mqr-color-bg', 'mqr-color-bg-hex', state.colorBg);
    syncColorPair('mqr-color-eye', 'mqr-color-eye-hex', state.colorEye);
    syncColorPair('mqr-color-fg2', 'mqr-color-fg2-hex', state.colorFg2 || '#9333ea');
    updateSwatchDisplay('mqr-fg-swatch', state.colorFg);
    updateSwatchDisplay('mqr-bg-swatch', state.colorBg);
    updateSwatchDisplay('mqr-eye-swatch', state.colorEye);
    updateSwatchDisplay('mqr-fg2-swatch', state.colorFg2 || '#9333ea');

    const eyeCheck = document.getElementById('mqr-eye-custom-check');
    const eyeRow = document.getElementById('mqr-eye-color-wrap');
    if (eyeCheck) eyeCheck.checked = state.customEyeColor;
    if (eyeRow) eyeRow.classList.toggle('disabled-control', !state.customEyeColor);

    const gradCheck = document.getElementById('mqr-gradient-check');
    const gradRow = document.getElementById('mqr-gradient-color-wrap');
    if (gradCheck) gradCheck.checked = state.gradientEnabled;
    if (gradRow) gradRow.classList.toggle('disabled-control', !state.gradientEnabled);

    const bgTransCheck = document.getElementById('mqr-bg-trans-check');
    const bgRow = document.getElementById('mqr-bg-color-wrap');
    if (bgTransCheck) bgTransCheck.checked = state.bgTransparent;
    if (bgRow) bgRow.classList.toggle('disabled-control', state.bgTransparent);

    document.querySelectorAll('#mqr-pattern-group [data-pattern]').forEach(c => {
      c.classList.toggle('active', c.getAttribute('data-pattern') === state.patternStyle);
    });
    document.querySelectorAll('#mqr-corner-sq-group [data-corner-sq]').forEach(c => {
      c.classList.toggle('active', c.getAttribute('data-corner-sq') === state.cornerSquareStyle);
    });
    document.querySelectorAll('#mqr-corner-dot-group [data-corner-dot]').forEach(c => {
      c.classList.toggle('active', c.getAttribute('data-corner-dot') === state.cornerDotStyle);
    });
  }

  function bindEvents() {
    // 1. Choose QR Type Selection
    const typeCards = document.querySelectorAll('#mqr-type-selector .mqr-type-card');
    typeCards.forEach(card => {
      card.addEventListener('click', () => {
        const type = card.getAttribute('data-type');
        switchQRType(type);
      });
    });

    // Content inputs live sync
    const inputIds = [
      'mqr-url-input',
      'mqr-upi-pa', 'mqr-upi-pn', 'mqr-upi-am', 'mqr-upi-tn',
      'mqr-wifi-ssid', 'mqr-wifi-pass',
      'mqr-text-input',
      'mqr-email-addr', 'mqr-email-sub', 'mqr-email-body',
      'mqr-phone-number'
    ];

    inputIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => {
          if (id === 'mqr-upi-pa') updateUpiValidationUI();
          scheduleUpdate();
        });
      }
    });

    const wifiAuth = document.getElementById('mqr-wifi-auth');
    if (wifiAuth) {
      wifiAuth.addEventListener('change', () => {
        const passGroup = document.getElementById('mqr-wifi-pass-group');
        if (passGroup) {
          passGroup.style.display = wifiAuth.value === 'nopass' ? 'none' : '';
        }
        scheduleUpdate();
      });
    }

    const wifiHidden = document.getElementById('mqr-wifi-hidden');
    if (wifiHidden) {
      wifiHidden.addEventListener('change', () => scheduleUpdate());
    }

    const textInput = document.getElementById('mqr-text-input');
    const textCounter = document.getElementById('mqr-text-counter');
    if (textInput && textCounter) {
      textInput.addEventListener('input', () => {
        textCounter.textContent = `${textInput.value.length} chars`;
      });
    }

    // 2. Mobile Studio Section Tabs
    const studioTabs = document.querySelectorAll('#mobile-studio-tabs .mqr-tab-btn');
    studioTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        studioTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.getAttribute('data-tab');

        document.querySelectorAll('.mqr-mobile-panel').forEach(p => p.classList.add('hidden'));
        const activePanel = document.getElementById(`mqr-panel-${target}`);
        if (activePanel) activePanel.classList.remove('hidden');
      });
    });

    // 3. Style Presets Theme Pills
    const styleThemePills = document.querySelectorAll('#mqr-style-theme-nav .mqr-theme-pill');
    styleThemePills.forEach(pill => {
      pill.addEventListener('click', () => {
        styleThemePills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        const theme = pill.getAttribute('data-style-theme');
        renderStylePresetsGallery(theme);
      });
    });

    // 4. Frame Presets Theme Pills
    const frameThemePills = document.querySelectorAll('#mqr-frame-theme-nav .mqr-theme-pill');
    frameThemePills.forEach(pill => {
      pill.addEventListener('click', () => {
        frameThemePills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        const theme = pill.getAttribute('data-frame-theme');
        renderFramesGallery(theme);
      });
    });

    // Frame CTA text & colors
    const frameTextInput = document.getElementById('mqr-frame-text-input');
    if (frameTextInput) {
      frameTextInput.addEventListener('input', () => {
        state.userHasEditedCtaText = true;
        state.frameText = frameTextInput.value;
        updateCompositePreview();
      });
    }

    bindSwatchTrigger('mqr-frame-swatch', 'mqr-frame-color');
    bindColorPair('mqr-frame-color', 'mqr-frame-color-hex', (c) => {
      state.frameColor = c;
      updateSwatchDisplay('mqr-frame-swatch', c);
      updateCompositePreview();
    });

    bindSwatchTrigger('mqr-frame-text-swatch', 'mqr-frame-text-color');
    bindColorPair('mqr-frame-text-color', 'mqr-frame-text-hex', (c) => {
      state.frameTextColor = c;
      updateSwatchDisplay('mqr-frame-text-swatch', c);
      updateCompositePreview();
    });

    bindSwatchTrigger('mqr-frame-bg-swatch', 'mqr-frame-bg-color');
    bindColorPair('mqr-frame-bg-color', 'mqr-frame-bg-hex', (c) => {
      state.frameBg = c;
      updateSwatchDisplay('mqr-frame-bg-swatch', c);
      updateCompositePreview();
    });

    // 5. Label Text Controls
    const labelInput = document.getElementById('mqr-label-text-input');
    if (labelInput) {
      labelInput.addEventListener('input', () => {
        state.labelText = labelInput.value;
        updateCompositePreview();
      });
    }

    const labelPosBtns = document.querySelectorAll('#mqr-label-pos-group .mqr-segmented-btn');
    labelPosBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        labelPosBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.labelPosition = btn.getAttribute('data-pos');
        updateCompositePreview();
      });
    });

    const labelFont = document.getElementById('mqr-label-font');
    if (labelFont) {
      labelFont.addEventListener('change', () => {
        state.labelFontFamily = labelFont.value;
        updateCompositePreview();
      });
    }

    const labelWeightBtns = document.querySelectorAll('#mqr-label-weight-group .mqr-segmented-btn');
    labelWeightBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        labelWeightBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.labelFontWeight = btn.getAttribute('data-weight');
        updateCompositePreview();
      });
    });

    const labelSizeSlider = document.getElementById('mqr-label-size');
    const labelSizeVal = document.getElementById('mqr-label-size-val');
    if (labelSizeSlider && labelSizeVal) {
      labelSizeSlider.addEventListener('input', () => {
        const val = parseInt(labelSizeSlider.value, 10);
        state.labelFontSize = val;
        labelSizeVal.textContent = `${val}px`;
        updateCompositePreview();
      });
    }

    const labelPadSlider = document.getElementById('mqr-label-pad');
    const labelPadVal = document.getElementById('mqr-label-pad-val');
    if (labelPadSlider && labelPadVal) {
      labelPadSlider.addEventListener('input', () => {
        const val = parseInt(labelPadSlider.value, 10);
        state.labelPadding = val;
        labelPadVal.textContent = `${val}px`;
        updateCompositePreview();
      });
    }

    const labelAlignBtns = document.querySelectorAll('#mqr-label-align-group .mqr-segmented-btn');
    labelAlignBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        labelAlignBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.labelAlign = btn.getAttribute('data-align');
        updateCompositePreview();
      });
    });

    bindSwatchTrigger('mqr-label-color-swatch', 'mqr-label-color');
    bindColorPair('mqr-label-color', 'mqr-label-color-hex', (c) => {
      state.labelTextColor = c;
      updateSwatchDisplay('mqr-label-color-swatch', c);
      updateCompositePreview();
    });

    bindSwatchTrigger('mqr-label-bg-swatch', 'mqr-label-bg');
    bindColorPair('mqr-label-bg', 'mqr-label-bg-hex', (c) => {
      state.labelBgColor = c;
      updateSwatchDisplay('mqr-label-bg-swatch', c);
      updateCompositePreview();
    });

    const labelBgTransCheck = document.getElementById('mqr-label-bg-trans-check');
    const labelBgWrap = document.getElementById('mqr-label-bg-wrap');
    if (labelBgTransCheck) {
      labelBgTransCheck.addEventListener('change', () => {
        if (labelBgWrap) labelBgWrap.classList.toggle('disabled-control', labelBgTransCheck.checked);
        state.labelBgColor = labelBgTransCheck.checked ? 'transparent' : (document.getElementById('mqr-label-bg')?.value || '#ffffff');
        updateCompositePreview();
      });
    }

    // 6. Fine-tune Design Controls
    const resetPresetBtn = document.getElementById('mqr-reset-preset-btn');
    if (resetPresetBtn) {
      resetPresetBtn.addEventListener('click', () => resetToPreset());
    }

    bindSwatchTrigger('mqr-fg-swatch', 'mqr-color-fg');
    bindSwatchTrigger('mqr-bg-swatch', 'mqr-color-bg');
    bindSwatchTrigger('mqr-eye-swatch', 'mqr-color-eye');
    bindSwatchTrigger('mqr-fg2-swatch', 'mqr-color-fg2');

    bindColorPair('mqr-color-fg', 'mqr-color-fg-hex', (c) => {
      state.colorFg = c;
      updateSwatchDisplay('mqr-fg-swatch', c);
      if (!state.customEyeColor) {
        state.colorEye = c;
        updateSwatchDisplay('mqr-eye-swatch', c);
      }
      state.isFineTuneModified = true;
      scheduleUpdate();
    });

    bindColorPair('mqr-color-bg', 'mqr-color-bg-hex', (c) => {
      state.colorBg = c;
      updateSwatchDisplay('mqr-bg-swatch', c);
      state.isFineTuneModified = true;
      scheduleUpdate();
    });

    bindColorPair('mqr-color-eye', 'mqr-color-eye-hex', (c) => {
      state.colorEye = c;
      updateSwatchDisplay('mqr-eye-swatch', c);
      state.customEyeColor = true;
      const eyeCheck = document.getElementById('mqr-eye-custom-check');
      if (eyeCheck) eyeCheck.checked = true;
      const eyeRow = document.getElementById('mqr-eye-color-wrap');
      if (eyeRow) eyeRow.classList.remove('disabled-control');
      state.isFineTuneModified = true;
      scheduleUpdate();
    });

    const eyeCheck = document.getElementById('mqr-eye-custom-check');
    const eyeRow = document.getElementById('mqr-eye-color-wrap');
    if (eyeCheck) {
      eyeCheck.addEventListener('change', () => {
        state.customEyeColor = eyeCheck.checked;
        if (eyeRow) eyeRow.classList.toggle('disabled-control', !eyeCheck.checked);
        if (!eyeCheck.checked) {
          state.colorEye = state.colorFg;
          syncColorPair('mqr-color-eye', 'mqr-color-eye-hex', state.colorFg);
          updateSwatchDisplay('mqr-eye-swatch', state.colorFg);
        }
        state.isFineTuneModified = true;
        scheduleUpdate();
      });
    }

    const gradCheck = document.getElementById('mqr-gradient-check');
    const gradRow = document.getElementById('mqr-gradient-color-wrap');
    if (gradCheck) {
      gradCheck.addEventListener('change', () => {
        state.gradientEnabled = gradCheck.checked;
        if (gradRow) gradRow.classList.toggle('disabled-control', !gradCheck.checked);
        state.isFineTuneModified = true;
        scheduleUpdate();
      });
    }

    bindColorPair('mqr-color-fg2', 'mqr-color-fg2-hex', (c) => {
      state.colorFg2 = c;
      updateSwatchDisplay('mqr-fg2-swatch', c);
      state.isFineTuneModified = true;
      scheduleUpdate();
    });

    const bgTransCheck = document.getElementById('mqr-bg-trans-check');
    const bgRow = document.getElementById('mqr-bg-color-wrap');
    if (bgTransCheck) {
      bgTransCheck.addEventListener('change', () => {
        state.bgTransparent = bgTransCheck.checked;
        if (bgRow) bgRow.classList.toggle('disabled-control', bgTransCheck.checked);
        state.isFineTuneModified = true;
        scheduleUpdate();
      });
    }

    // Pattern style selector
    const patternCards = document.querySelectorAll('#mqr-pattern-group [data-pattern]');
    patternCards.forEach(card => {
      card.addEventListener('click', () => {
        patternCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        state.patternStyle = card.getAttribute('data-pattern');
        state.isFineTuneModified = true;
        scheduleUpdate();
      });
    });

    // Corner square selector
    const cornerSqCards = document.querySelectorAll('#mqr-corner-sq-group [data-corner-sq]');
    cornerSqCards.forEach(card => {
      card.addEventListener('click', () => {
        cornerSqCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        state.cornerSquareStyle = card.getAttribute('data-corner-sq');
        state.isFineTuneModified = true;
        scheduleUpdate();
      });
    });

    // Corner dot selector
    const cornerDotCards = document.querySelectorAll('#mqr-corner-dot-group [data-corner-dot]');
    cornerDotCards.forEach(card => {
      card.addEventListener('click', () => {
        cornerDotCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        state.cornerDotStyle = card.getAttribute('data-corner-dot');
        state.isFineTuneModified = true;
        scheduleUpdate();
      });
    });

    // 7. Settings Panel Controls
    const sizeBtns = document.querySelectorAll('#mqr-size-group .mqr-segmented-btn');
    sizeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        sizeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.size = parseInt(btn.getAttribute('data-size'), 10) || 280;
        scheduleUpdate();
      });
    });

    const marginBtns = document.querySelectorAll('#mqr-margin-group .mqr-segmented-btn');
    marginBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        marginBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.margin = parseInt(btn.getAttribute('data-margin'), 10);
        scheduleUpdate();
      });
    });

    const ecBtns = document.querySelectorAll('#mqr-ec-group .mqr-segmented-btn');
    ecBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        ecBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.errorCorrection = btn.getAttribute('data-ec');
        scheduleUpdate();
      });
    });

    const resetBtn = document.getElementById('mqr-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        reset();
        showToast('QR settings restored to defaults', 'info');
      });
    }

    // 8. Downloads
    const dlPngBtn = document.getElementById('mqr-dl-png');
    if (dlPngBtn) {
      dlPngBtn.addEventListener('click', () => downloadExport('png'));
    }

    const dlSvgBtn = document.getElementById('mqr-dl-svg');
    if (dlSvgBtn) {
      dlSvgBtn.addEventListener('click', () => downloadExport('svg'));
    }

    const stickyMount = document.getElementById('mobile-qr-preview-mount');
    if (stickyMount) {
      stickyMount.addEventListener('click', () => openZoomPreview());
      stickyMount.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openZoomPreview();
        }
      });
    }

    const zoomModal = document.getElementById('mqr-zoom-modal');
    const zoomClose = document.getElementById('mqr-zoom-close');
    if (zoomClose) zoomClose.addEventListener('click', () => closeZoomPreview());
    if (zoomModal) {
      zoomModal.addEventListener('click', (e) => {
        if (e.target === zoomModal) closeZoomPreview();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeZoomPreview();
    });

    const zoomDlPng = document.getElementById('mqr-zoom-dl-png');
    if (zoomDlPng) zoomDlPng.addEventListener('click', () => downloadExport('png'));
    const zoomDlSvg = document.getElementById('mqr-zoom-dl-svg');
    if (zoomDlSvg) zoomDlSvg.addEventListener('click', () => downloadExport('svg'));
    const zoomDlPdf = document.getElementById('mqr-zoom-dl-pdf');
    if (zoomDlPdf) zoomDlPdf.addEventListener('click', () => downloadExport('pdf'));

    bindImageArtEvents();
  }

  function setImgCardCollapsed(cardId, collapsed) {
    const card = document.getElementById(cardId);
    if (!card) return;
    card.classList.toggle('mqr-img-collapsed', collapsed);
    const btn = card.querySelector('.mqr-img-card-toggle');
    if (btn) btn.setAttribute('aria-expanded', String(!collapsed));
  }

  function handleCustomImageFile(file) {
    if (!file) return;
    const validTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (file.type && !validTypes.includes(file.type)) {
      showToast('Please select a PNG, JPG, WebP, or SVG image.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        imageRuntime.img = img;
        imageRuntime.dataUrl = dataUrl;
        imageRuntime.fileName = file.name || 'custom-image';
        imageRuntime.width = img.naturalWidth || img.width || 0;
        imageRuntime.height = img.naturalHeight || img.height || 0;
        state.imageArt.enabled = true;

        if (state.errorCorrection !== 'H') {
          state.errorCorrection = 'H';
          document.querySelectorAll('#mqr-ec-group .mqr-segmented-btn').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-ec') === 'H');
          });
        }

        syncImageArtUI();
        renderLiveQR();
        showToast('Image loaded cleanly. Error correction set to High (H).', 'success');
      };
      img.onerror = () => showToast('Could not decode selected image.', 'error');
      img.src = dataUrl;
    };
    reader.onerror = () => showToast('Failed to read image file.', 'error');
    reader.readAsDataURL(file);
  }

  function removeCustomImage() {
    imageRuntime.img = null;
    imageRuntime.dataUrl = '';
    imageRuntime.fileName = '';
    imageRuntime.width = 0;
    imageRuntime.height = 0;
    state.imageArt.enabled = false;
    const fileInput = document.getElementById('mqr-img-file-input');
    if (fileInput) fileInput.value = '';
    syncImageArtUI();
    renderLiveQR();
  }

  function syncImageArtUI() {
    const imgArt = state.imageArt;
    const hasImg = Boolean(imgArt.enabled && imageRuntime.img);

    const dropzone = document.getElementById('mqr-img-dropzone');
    const loadedBar = document.getElementById('mqr-img-loaded-bar');
    const controlsWrap = document.getElementById('mqr-img-controls-wrap');
    const activeBadge = document.getElementById('mqr-img-active-badge');

    if (dropzone) dropzone.classList.toggle('hidden', hasImg);
    if (loadedBar) loadedBar.classList.toggle('hidden', !hasImg);
    if (controlsWrap) controlsWrap.classList.toggle('hidden', !hasImg);
    if (activeBadge) activeBadge.classList.toggle('hidden', !hasImg);

    if (hasImg) {
      const thumb = document.getElementById('mqr-img-thumb');
      const fname = document.getElementById('mqr-img-filename');
      const dims = document.getElementById('mqr-img-dims');
      if (thumb) thumb.src = imageRuntime.dataUrl;
      if (fname) fname.textContent = imageRuntime.fileName;
      if (dims) dims.textContent = `${imageRuntime.width} × ${imageRuntime.height} px`;
    }

    document.querySelectorAll('#mqr-img-mode-group .mqr-segmented-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-img-mode') === imgArt.renderMode);
    });

    const subjectCard = document.getElementById('mqr-img-subject-card');
    const logoCard = document.getElementById('mqr-img-logo-card');
    if (subjectCard) subjectCard.classList.toggle('hidden', imgArt.renderMode !== 'visual');
    if (logoCard) logoCard.classList.toggle('hidden', imgArt.renderMode !== 'center');

    const sliderBindings = [
      ['mqr-img-zoom', 'mqr-img-zoom-val', imgArt.zoom, v => `${Number(v).toFixed(2)}×`],
      ['mqr-img-pos-x', 'mqr-img-pos-x-val', imgArt.posX, v => `${v}%`],
      ['mqr-img-pos-y', 'mqr-img-pos-y-val', imgArt.posY, v => `${v}%`],
      ['mqr-img-brightness', 'mqr-img-brightness-val', imgArt.brightness, v => `${Number(v).toFixed(2)}×`],
      ['mqr-img-contrast', 'mqr-img-contrast-val', imgArt.contrast, v => `${Number(v).toFixed(2)}×`],
      ['mqr-img-saturation', 'mqr-img-saturation-val', imgArt.saturation, v => `${Number(v).toFixed(2)}×`],
      ['mqr-img-opacity', 'mqr-img-opacity-val', imgArt.opacity, v => `${v}%`],
      ['mqr-img-sub-x', 'mqr-img-sub-x-val', imgArt.subject.x, v => `${v}%`],
      ['mqr-img-sub-y', 'mqr-img-sub-y-val', imgArt.subject.y, v => `${v}%`],
      ['mqr-img-sub-w', 'mqr-img-sub-w-val', imgArt.subject.width, v => `${v}%`],
      ['mqr-img-sub-h', 'mqr-img-sub-h-val', imgArt.subject.height, v => `${v}%`],
      ['mqr-img-sub-soft', 'mqr-img-sub-soft-val', imgArt.subject.softEdge, v => `${v}%`],
      ['mqr-img-dots-sub', 'mqr-img-dots-sub-val', imgArt.subject.dotsOnSubject, v => `${v}%`],
      ['mqr-img-dots-bg', 'mqr-img-dots-bg-val', imgArt.subject.dotsOnBg, v => `${v}%`],
      ['mqr-img-scan-prot', 'mqr-img-scan-prot-val', imgArt.subject.scanProtection, v => `${v}%`],
      ['mqr-img-logo-size', 'mqr-img-logo-size-val', imgArt.centerLogo.sizePct, v => `${v}%`],
      ['mqr-img-logo-margin', 'mqr-img-logo-margin-val', imgArt.centerLogo.marginPx, v => `${v}px`]
    ];
    sliderBindings.forEach(([inputId, valId, val, fmt]) => {
      const inp = document.getElementById(inputId);
      const lbl = document.getElementById(valId);
      if (inp) inp.value = String(val);
      if (lbl) lbl.textContent = fmt(val);
    });

    document.querySelectorAll('#mqr-img-subject-shape .mqr-segmented-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-sub-shape') === imgArt.subject.shape);
    });

    const geomWrap = document.getElementById('mqr-img-subject-geom');
    if (geomWrap) geomWrap.classList.toggle('hidden', imgArt.subject.shape === 'off');

    const outlineCheck = document.getElementById('mqr-img-subject-outline');
    if (outlineCheck) outlineCheck.checked = Boolean(imgArt.subject.showOutline);

    const hideDotsCheck = document.getElementById('mqr-img-logo-hide-dots');
    if (hideDotsCheck) hideDotsCheck.checked = Boolean(imgArt.centerLogo.hideDots);
  }

  function bindImageArtEvents() {
    const dropzone = document.getElementById('mqr-img-dropzone');
    const fileInput = document.getElementById('mqr-img-file-input');
    const changeBtn = document.getElementById('mqr-img-change-btn');
    const removeBtn = document.getElementById('mqr-img-remove-btn');

    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files[0]) handleCustomImageFile(fileInput.files[0]);
      });
    }
    if (changeBtn && fileInput) changeBtn.addEventListener('click', () => fileInput.click());
    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        removeCustomImage();
        showToast('Custom image removed.', 'info');
      });
    }

    document.querySelectorAll('#mqr-img-mode-group .mqr-segmented-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.imageArt.renderMode = btn.getAttribute('data-img-mode') || 'visual';
        syncImageArtUI();
        renderLiveQR();
      });
    });

    const bindSlider = (inputId, valId, fmt, setter) => {
      const inp = document.getElementById(inputId);
      const lbl = document.getElementById(valId);
      if (!inp) return;
      inp.addEventListener('input', () => {
        const num = parseFloat(inp.value);
        setter(num);
        if (lbl) lbl.textContent = fmt(num);
        scheduleUpdate();
      });
    };

    bindSlider('mqr-img-zoom', 'mqr-img-zoom-val', v => `${v.toFixed(2)}×`, v => { state.imageArt.zoom = v; });
    bindSlider('mqr-img-pos-x', 'mqr-img-pos-x-val', v => `${v}%`, v => { state.imageArt.posX = v; });
    bindSlider('mqr-img-pos-y', 'mqr-img-pos-y-val', v => `${v}%`, v => { state.imageArt.posY = v; });
    bindSlider('mqr-img-brightness', 'mqr-img-brightness-val', v => `${v.toFixed(2)}×`, v => { state.imageArt.brightness = v; });
    bindSlider('mqr-img-contrast', 'mqr-img-contrast-val', v => `${v.toFixed(2)}×`, v => { state.imageArt.contrast = v; });
    bindSlider('mqr-img-saturation', 'mqr-img-saturation-val', v => `${v.toFixed(2)}×`, v => { state.imageArt.saturation = v; });
    bindSlider('mqr-img-opacity', 'mqr-img-opacity-val', v => `${v}%`, v => { state.imageArt.opacity = v; });

    bindSlider('mqr-img-sub-x', 'mqr-img-sub-x-val', v => `${v}%`, v => { state.imageArt.subject.x = v; });
    bindSlider('mqr-img-sub-y', 'mqr-img-sub-y-val', v => `${v}%`, v => { state.imageArt.subject.y = v; });
    bindSlider('mqr-img-sub-w', 'mqr-img-sub-w-val', v => `${v}%`, v => { state.imageArt.subject.width = v; });
    bindSlider('mqr-img-sub-h', 'mqr-img-sub-h-val', v => `${v}%`, v => { state.imageArt.subject.height = v; });
    bindSlider('mqr-img-sub-soft', 'mqr-img-sub-soft-val', v => `${v}%`, v => { state.imageArt.subject.softEdge = v; });
    bindSlider('mqr-img-dots-sub', 'mqr-img-dots-sub-val', v => `${v}%`, v => { state.imageArt.subject.dotsOnSubject = v; });
    bindSlider('mqr-img-dots-bg', 'mqr-img-dots-bg-val', v => `${v}%`, v => { state.imageArt.subject.dotsOnBg = v; });
    bindSlider('mqr-img-scan-prot', 'mqr-img-scan-prot-val', v => `${v}%`, v => { state.imageArt.subject.scanProtection = v; });

    bindSlider('mqr-img-logo-size', 'mqr-img-logo-size-val', v => `${v}%`, v => { state.imageArt.centerLogo.sizePct = v; });
    bindSlider('mqr-img-logo-margin', 'mqr-img-logo-margin-val', v => `${v}px`, v => { state.imageArt.centerLogo.marginPx = v; });

    document.querySelectorAll('#mqr-img-subject-shape .mqr-segmented-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.imageArt.subject.shape = btn.getAttribute('data-sub-shape') || 'ellipse';
        syncImageArtUI();
        renderLiveQR();
      });
    });

    const outlineCheck = document.getElementById('mqr-img-subject-outline');
    if (outlineCheck) {
      outlineCheck.addEventListener('change', () => {
        state.imageArt.subject.showOutline = outlineCheck.checked;
        updateCompositePreview();
      });
    }

    const hideDotsCheck = document.getElementById('mqr-img-logo-hide-dots');
    if (hideDotsCheck) {
      hideDotsCheck.addEventListener('change', () => {
        state.imageArt.centerLogo.hideDots = hideDotsCheck.checked;
        renderLiveQR();
      });
    }

    const resetAdjBtn = document.getElementById('mqr-img-reset-adj-btn');
    if (resetAdjBtn) {
      resetAdjBtn.addEventListener('click', () => {
        const d = DEFAULT_OPTIONS.imageArt;
        Object.assign(state.imageArt, {
          zoom: d.zoom, posX: d.posX, posY: d.posY,
          brightness: d.brightness, contrast: d.contrast, saturation: d.saturation, opacity: d.opacity
        });
        syncImageArtUI();
        renderLiveQR();
      });
    }

    const resetSubBtn = document.getElementById('mqr-img-reset-sub-btn');
    if (resetSubBtn) {
      resetSubBtn.addEventListener('click', () => {
        state.imageArt.subject = JSON.parse(JSON.stringify(DEFAULT_OPTIONS.imageArt.subject));
        syncImageArtUI();
        renderLiveQR();
      });
    }

    document.querySelectorAll('#mqr-panel-image .mqr-img-card-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const cardId = btn.getAttribute('data-target');
        const card = cardId ? document.getElementById(cardId) : null;
        if (!card) return;
        setImgCardCollapsed(cardId, !card.classList.contains('mqr-img-collapsed'));
      });
    });
  }

  /**
   * Synchronous Canvas to Blob converter to preserve mobile gesture activation
   */
  function canvasToBlobSync(canvas, mimeType = 'image/png') {
    try {
      const dataUrl = canvas.toDataURL(mimeType);
      const parts = dataUrl.split(';base64,');
      const contentType = parts[0].split(':')[1] || mimeType;
      const raw = atob(parts[1]);
      const rawLength = raw.length;
      const uInt8Array = new Uint8Array(rawLength);
      for (let i = 0; i < rawLength; ++i) {
        uInt8Array[i] = raw.charCodeAt(i);
      }
      return new Blob([uInt8Array], { type: contentType });
    } catch (e) {
      console.warn('Sync canvas-to-blob fallback:', e);
      return null;
    }
  }

  /**
   * Client-side PDF export using PDFLib
   */
  async function exportToPDF(finalCanvas, filename = 'Veltora-QR-Code.pdf') {
    if (!finalCanvas) return;
    try {
      const PDFLib = window.PDFLib;
      if (!PDFLib || !PDFLib.PDFDocument) {
        showToast('PDF library not loaded', 'error');
        return;
      }

      const dataUrl = finalCanvas.toDataURL('image/png');
      const base64Data = dataUrl.split(',')[1];
      const binaryStr = atob(base64Data);
      const len = binaryStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }

      const pdfDoc = await PDFLib.PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 841.89]);
      const pngImage = await pdfDoc.embedPng(bytes);

      const displaySize = 340;
      const x = (595.28 - displaySize) / 2;
      const y = (841.89 - displaySize) / 2 + 20;

      page.drawImage(pngImage, {
        x: x,
        y: y,
        width: displaySize,
        height: displaySize
      });

      page.drawText('Generated by Veltora Mobile — Private Client-Side QR Generator', {
        x: 130,
        y: 40,
        size: 9,
        color: PDFLib.rgb(0.4, 0.4, 0.4)
      });

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      saveExportBlob(blob, filename, 'application/pdf');
    } catch (e) {
      console.error('PDF Export Error:', e);
      showToast('Failed to generate PDF: ' + e.message, 'error');
    }
  }

  function svgDotElement(cx, cy, cellSize, style, scale, fillAttr, opacity) {
    const s = cellSize * scale;
    const half = s / 2;
    const x = cx - half;
    const y = cy - half;
    const opAttr = opacity < 0.995 ? ` fill-opacity="${opacity.toFixed(3)}"` : '';
    if (style === 'dots') {
      return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${half.toFixed(2)}" fill="${fillAttr}"${opAttr}/>`;
    }
    if (style === 'rounded' || style === 'flower') {
      const rx = (s * 0.28).toFixed(2);
      return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" rx="${rx}" fill="${fillAttr}"${opAttr}/>`;
    }
    if (style === 'diamond') {
      const pts = `${cx.toFixed(2)},${(cy - half).toFixed(2)} ${(cx + half).toFixed(2)},${cy.toFixed(2)} ${cx.toFixed(2)},${(cy + half).toFixed(2)} ${(cx - half).toFixed(2)},${cy.toFixed(2)}`;
      return `<polygon points="${pts}" fill="${fillAttr}"${opAttr}/>`;
    }
    if (style === 'heart') {
      const r = s * 0.45;
      const d = `M ${cx.toFixed(2)} ${(cy + r * 0.85).toFixed(2)} C ${(cx - r * 1.4).toFixed(2)} ${cy.toFixed(2)}, ${(cx - r * 0.9).toFixed(2)} ${(cy - r * 1.15).toFixed(2)}, ${cx.toFixed(2)} ${(cy - r * 0.35).toFixed(2)} C ${(cx + r * 0.9).toFixed(2)} ${(cy - r * 1.15).toFixed(2)}, ${(cx + r * 1.4).toFixed(2)} ${cy.toFixed(2)}, ${cx.toFixed(2)} ${(cy + r * 0.85).toFixed(2)} Z`;
      return `<path d="${d}" fill="${fillAttr}"${opAttr}/>`;
    }
    return `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" fill="${fillAttr}"${opAttr}/>`;
  }

  function renderVisualQrSvgString(qrMatrix, size) {
    const N = qrMatrix.getModuleCount();
    const margin = getScaledMargin(size);
    const gridSize = Math.max(64, size - 2 * margin);
    const cellSize = gridSize / N;
    const imgArt = state.imageArt;
    const sub = imgArt.subject;
    const bgColor = state.bgTransparent ? '#ffffff' : state.colorBg;
    const eyeColor = state.customEyeColor ? state.colorEye : state.colorFg;

    const bufSide = Math.max(32, Math.round(gridSize));
    const imgBuf = document.createElement('canvas');
    imgBuf.width = bufSide;
    imgBuf.height = bufSide;
    const imgCtx = imgBuf.getContext('2d');
    if (!state.bgTransparent) {
      imgCtx.fillStyle = state.colorBg;
      imgCtx.fillRect(0, 0, bufSide, bufSide);
    }
    drawFilteredImageInBox(imgCtx, 0, 0, bufSide, bufSide, imageRuntime.img, imgArt, true);
    const imgPixels = imgCtx.getImageData(0, 0, bufSide, bufSide).data;

    const coverRect = getImageCoverRect(margin, margin, gridSize, gridSize, imageRuntime.img, imgArt);
    const b = Number(imgArt.brightness) || 1;
    const k = Number(imgArt.contrast) || 1;
    const sat = Number(imgArt.saturation) ?? 1;
    const opFrac = Math.min(1, Math.max(0, (Number(imgArt.opacity) ?? 100) / 100));
    const slope = (b * k).toFixed(4);
    const intercept = (0.5 * (1 - k)).toFixed(4);

    const alignCoords = getQrAlignmentCenters(N);
    const dotsSub = (Number(sub.dotsOnSubject) ?? 40) / 100;
    const dotsBg = (Number(sub.dotsOnBg) ?? 100) / 100;
    const scanProt = (Number(sub.scanProtection) ?? 55) / 100;
    const bgHexLum = parseHexLum(bgColor);

    const fgFillAttr = state.gradientEnabled ? 'url(#mqr-dot-grad)' : state.colorFg;
    const parts = [];

    if (!state.bgTransparent) {
      parts.push(`<rect width="${size}" height="${size}" fill="${state.colorBg}"/>`);
    }
    parts.push(`<image x="${coverRect.drawX.toFixed(2)}" y="${coverRect.drawY.toFixed(2)}" width="${coverRect.drawW.toFixed(2)}" height="${coverRect.drawH.toFixed(2)}" preserveAspectRatio="none" clip-path="url(#mqr-grid-clip)" filter="url(#mqr-img-tone)" opacity="${opFrac.toFixed(3)}" xlink:href="${imageRuntime.dataUrl}"/>`);

    [[0, 0], [0, N - 7], [N - 7, 0]].forEach(([fr, fc]) => {
      const sepPadX = fc === 0 ? 0 : -1;
      const sepPadY = fr === 0 ? 0 : -1;
      const sepX = (margin + (fc + sepPadX) * cellSize).toFixed(2);
      const sepY = (margin + (fr + sepPadY) * cellSize).toFixed(2);
      const sepW = (8 * cellSize).toFixed(2);
      const boxX = margin + fc * cellSize;
      const boxY = margin + fr * cellSize;
      const boxS = 7 * cellSize;
      const sepOp = (0.42 + 0.58 * scanProt).toFixed(3);
      parts.push(`<rect x="${sepX}" y="${sepY}" width="${sepW}" height="${sepW}" fill="${bgColor}" fill-opacity="${sepOp}"/>`);
      const ringRadius = (state.cornerSquareStyle === 'dot')
        ? boxS * 0.5
        : (state.cornerSquareStyle === 'extra-rounded' || state.cornerSquareStyle === 'flower' || state.cornerSquareStyle === 'leaf') ? boxS * 0.24 : 0;
      const rxAttr = ringRadius > 0 ? ` rx="${ringRadius.toFixed(2)}"` : '';
      const inRxAttr = ringRadius > 0 ? ` rx="${Math.max(0, ringRadius * 0.65).toFixed(2)}"` : '';
      parts.push(`<rect x="${boxX.toFixed(2)}" y="${boxY.toFixed(2)}" width="${boxS.toFixed(2)}" height="${boxS.toFixed(2)}"${rxAttr} fill="${eyeColor}"/>`);
      parts.push(`<rect x="${(boxX + cellSize).toFixed(2)}" y="${(boxY + cellSize).toFixed(2)}" width="${(5 * cellSize).toFixed(2)}" height="${(5 * cellSize).toFixed(2)}"${inRxAttr} fill="${bgColor}"/>`);
      parts.push(svgDotElement(boxX + 3.5 * cellSize, boxY + 3.5 * cellSize, 3 * cellSize, state.cornerDotStyle === 'dot' ? 'dots' : state.cornerDotStyle, 1, eyeColor, 1));
    });

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (isInsideFinderZone(r, c, N)) continue;
        const isDark = qrMatrix.isDark(r, c);
        const isStruct = (r === 6 || c === 6 || isInsideAlignmentZone(r, c, alignCoords, N));
        const subWeight = computeSubjectMaskWeight(r, c, N, sub);
        const cx = margin + (c + 0.5) * cellSize;
        const cy = margin + (r + 0.5) * cellSize;
        const px = Math.min(bufSide - 1, Math.max(0, Math.round(((c + 0.5) / N) * bufSide)));
        const py = Math.min(bufSide - 1, Math.max(0, Math.round(((r + 0.5) / N) * bufSide)));
        const pIdx = (py * bufSide + px) * 4;
        const rawLum = 0.299 * imgPixels[pIdx] + 0.587 * imgPixels[pIdx + 1] + 0.114 * imgPixels[pIdx + 2];
        const pixAlpha = (imgPixels[pIdx + 3] / 255) * opFrac;
        const bgLum = rawLum * pixAlpha + bgHexLum * (1 - pixAlpha);
        const paint = computeVisualModulePaint(isDark, isStruct, subWeight, bgLum, imgArt, dotsBg, dotsSub, scanProt);
        if (!paint) continue;
        parts.push(svgDotElement(cx, cy, cellSize, state.patternStyle, paint.scale, paint.isDarkModule ? fgFillAttr : bgColor, paint.alpha));
      }
    }

    const gradDef = state.gradientEnabled
      ? `<linearGradient id="mqr-dot-grad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${state.colorFg}"/><stop offset="100%" stop-color="${state.colorFg2 || '#9333ea'}"/></linearGradient>`
      : '';

    return `<?xml version="1.0" encoding="utf-8"?>
<svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    ${gradDef}
    <clipPath id="mqr-grid-clip">
      <rect x="${margin}" y="${margin}" width="${gridSize.toFixed(2)}" height="${gridSize.toFixed(2)}"/>
    </clipPath>
    <filter id="mqr-img-tone" color-interpolation-filters="sRGB">
      <feComponentTransfer>
        <feFuncR type="linear" slope="${slope}" intercept="${intercept}"/>
        <feFuncG type="linear" slope="${slope}" intercept="${intercept}"/>
        <feFuncB type="linear" slope="${slope}" intercept="${intercept}"/>
      </feComponentTransfer>
      <feColorMatrix type="saturate" values="${sat.toFixed(3)}"/>
    </filter>
  </defs>
  ${parts.join('\n  ')}
</svg>`;
  }

  /**
   * Download export handler - preserves gesture activation for mobile saving
   */
  async function downloadExport(format) {
    try {
      const exportDimension = state.size >= 480 ? state.size : 600;
      const exportConfig = buildQRConfig(exportDimension);
      const exportQR = new window.QRCodeStyling(exportConfig);
      const rawExportCanvas = await exportQR._getElement('png');
      if (!rawExportCanvas) {
        showToast('QR Code not ready', 'error');
        return;
      }

      const exportCanvas = applyImageArtToQrCanvas(rawExportCanvas, exportQR._qr || null, exportDimension);

      const presetsData = getPresetsData();
      const framePreset = (presetsData && presetsData.FRAME_PRESETS)
        ? presetsData.FRAME_PRESETS.find(f => f.id === state.activeFrameId)
        : null;

      const frameOptions = {
        color: state.frameColor,
        textColor: state.frameTextColor,
        bgColor: state.frameBg,
        text: state.frameText !== undefined ? state.frameText : (framePreset ? framePreset.defaultText : 'SCAN ME')
      };

      const fontScale = exportDimension / 240;
      const labelOptions = {
        text: state.labelText,
        position: state.labelPosition,
        fontSize: Math.round(state.labelFontSize * fontScale),
        fontFamily: state.labelFontFamily,
        fontWeight: state.labelFontWeight,
        textColor: state.labelTextColor,
        bgColor: state.labelBgColor,
        align: state.labelAlign,
        padding: Math.round(state.labelPadding * fontScale)
      };

      const renderer = getFrameRenderer();
      let finalCanvas = (renderer && typeof renderer.renderComposite === 'function')
        ? renderer.renderComposite(exportCanvas, framePreset, frameOptions, labelOptions)
        : exportCanvas;
      finalCanvas = ensureSolidQuietMarginIfOpaque(finalCanvas, framePreset);

      if (!finalCanvas) {
        showToast('QR Code not ready', 'error');
        return;
      }

      if (format === 'pdf') {
        await exportToPDF(finalCanvas, 'Veltora-QR-Code.pdf');
        return;
      }

      const ext = format === 'svg' ? 'svg' : 'png';
      const filename = `Veltora-QR-Code.${ext}`;

      if (format === 'svg') {
        let svgContent = '';
        const hasLabel = Boolean(state.labelText && state.labelText.trim().length > 0);
        if (state.imageArt.enabled && imageRuntime.img && state.imageArt.renderMode === 'visual' && exportQR._qr && (!framePreset || framePreset.type === 'none') && !hasLabel) {
          svgContent = renderVisualQrSvgString(exportQR._qr, exportDimension);
        } else if (renderer && typeof renderer.getCompositeSvg === 'function' && framePreset && framePreset.type !== 'none') {
          svgContent = renderer.getCompositeSvg(exportCanvas, framePreset, frameOptions, labelOptions);
        } else {
          const dataUrl = finalCanvas.toDataURL('image/png');
          svgContent = `<?xml version="1.0" encoding="utf-8"?>
<svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${finalCanvas.width}" height="${finalCanvas.height}" viewBox="0 0 ${finalCanvas.width} ${finalCanvas.height}">
  <image width="${finalCanvas.width}" height="${finalCanvas.height}" xlink:href="${dataUrl}"/>
</svg>`;
        }
        const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
        saveExportBlob(blob, filename, 'image/svg+xml');
      } else {
        // High-res synchronous PNG blob conversion without token expiration
        const syncBlob = canvasToBlobSync(finalCanvas, 'image/png');
        if (syncBlob) {
          saveExportBlob(syncBlob, filename, 'image/png');
        } else {
          finalCanvas.toBlob(blob => {
            if (blob) {
              saveExportBlob(blob, filename, 'image/png');
            }
          }, 'image/png');
        }
      }
    } catch (e) {
      console.error('Download QR error:', e);
      showToast('Error saving QR code: ' + e.message, 'error');
    }
  }

  function saveExportBlob(blob, filename, mimeType = 'image/png') {
    const downloadFn = (typeof MobileUtils !== 'undefined' && typeof MobileUtils.downloadBlob === 'function')
      ? MobileUtils.downloadBlob
      : (window.MobileUtils && typeof window.MobileUtils.downloadBlob === 'function')
        ? window.MobileUtils.downloadBlob
        : null;

    if (downloadFn) {
      downloadFn(blob, filename, mimeType);
    } else if (window.FileForgeDownloadManager && typeof window.FileForgeDownloadManager.save === 'function') {
      window.FileForgeDownloadManager.save({
        blob: blob,
        filename: filename,
        mimeType: mimeType || (blob ? blob.type : 'application/octet-stream')
      });
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      showToast(`Saved ${filename}`, 'success');
    }
  }

  function bindSwatchTrigger(swatchId, pickerId) {
    const swatch = document.getElementById(swatchId);
    const picker = document.getElementById(pickerId);
    if (swatch && picker) {
      swatch.addEventListener('click', () => picker.click());
    }
  }

  function updateSwatchDisplay(swatchId, color) {
    const el = document.getElementById(swatchId);
    if (el) el.style.backgroundColor = color;
  }

  function bindColorPair(pickerId, hexId, onChange) {
    const picker = document.getElementById(pickerId);
    const hex = document.getElementById(hexId);
    if (!picker || !hex) return;

    picker.addEventListener('input', () => {
      hex.value = picker.value.toUpperCase();
      onChange(picker.value);
    });

    hex.addEventListener('input', () => {
      let val = hex.value.trim();
      if (!val.startsWith('#')) val = '#' + val;
      if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
        picker.value = val;
        onChange(val);
      }
    });
  }

  function syncColorPair(pickerId, hexId, color) {
    const picker = document.getElementById(pickerId);
    const hex = document.getElementById(hexId);
    if (picker) picker.value = color;
    if (hex) hex.value = color.toUpperCase();
  }

  function showToast(msg, type = 'info') {
    if (typeof MobileUtils !== 'undefined' && typeof MobileUtils.showToast === 'function') {
      MobileUtils.showToast(msg, type);
    } else if (window.MobileUtils && typeof window.MobileUtils.showToast === 'function') {
      window.MobileUtils.showToast(msg, type);
    } else {
      console.log(`[Toast ${type}]: ${msg}`);
    }
  }

  /**
   * Reset QR Tool completely to fresh default state
   */
  function reset() {
    if (updateDebounceTimer) {
      clearTimeout(updateDebounceTimer);
      updateDebounceTimer = null;
    }
    state = JSON.parse(JSON.stringify(DEFAULT_OPTIONS));
    cachedBaseQRCanvas = null;
    currentCompositeCanvas = null;
    cachedQrMatrix = null;
    qrInstance = null;
    imageRuntime.img = null;
    imageRuntime.dataUrl = '';
    imageRuntime.fileName = '';
    imageRuntime.width = 0;
    imageRuntime.height = 0;
    const imgFileInput = document.getElementById('mqr-img-file-input');
    if (imgFileInput) imgFileInput.value = '';
    setImgCardCollapsed('mqr-img-transform-card', true);
    setImgCardCollapsed('mqr-img-subject-card', true);
    setImgCardCollapsed('mqr-img-logo-card', false);
    closeZoomPreview();
    syncImageArtUI();

    try {
      const qrStorageKeys = [
        'fileforge_qr_data',
        'fileforge_qr_state',
        'fileforge_qr_config',
        'qr_generator_state',
        'qr_state'
      ];
      qrStorageKeys.forEach(key => {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
      });
    } catch (e) {}

    const urlInput = document.getElementById('mqr-url-input');
    if (urlInput) urlInput.value = DEFAULT_OPTIONS.typeData.url.url;

    const upiPa = document.getElementById('mqr-upi-pa');
    if (upiPa) upiPa.value = '';
    const upiPn = document.getElementById('mqr-upi-pn');
    if (upiPn) upiPn.value = '';
    const upiAm = document.getElementById('mqr-upi-am');
    if (upiAm) upiAm.value = '';
    const upiTn = document.getElementById('mqr-upi-tn');
    if (upiTn) upiTn.value = '';
    updateUpiValidationUI();

    const wifiSsid = document.getElementById('mqr-wifi-ssid');
    if (wifiSsid) wifiSsid.value = '';
    const wifiAuth = document.getElementById('mqr-wifi-auth');
    if (wifiAuth) wifiAuth.value = 'WPA';
    const wifiPass = document.getElementById('mqr-wifi-pass');
    if (wifiPass) wifiPass.value = '';
    const wifiHidden = document.getElementById('mqr-wifi-hidden');
    if (wifiHidden) wifiHidden.checked = false;
    const wifiPassGroup = document.getElementById('mqr-wifi-pass-group');
    if (wifiPassGroup) wifiPassGroup.style.display = '';

    const textInput = document.getElementById('mqr-text-input');
    if (textInput) textInput.value = DEFAULT_OPTIONS.typeData.text.text;

    const textCounter = document.getElementById('mqr-text-counter');
    if (textCounter) textCounter.textContent = '29 chars';

    const emailAddr = document.getElementById('mqr-email-addr');
    if (emailAddr) emailAddr.value = '';
    const emailSub = document.getElementById('mqr-email-sub');
    if (emailSub) emailSub.value = '';
    const emailBody = document.getElementById('mqr-email-body');
    if (emailBody) emailBody.value = '';

    const phoneNum = document.getElementById('mqr-phone-number');
    if (phoneNum) phoneNum.value = '';

    const typeCards = document.querySelectorAll('#mqr-type-selector .mqr-type-card');
    typeCards.forEach(c => c.classList.toggle('active', c.getAttribute('data-type') === 'url'));

    const types = ['url', 'upi', 'wifi', 'text', 'email', 'phone'];
    types.forEach(t => {
      const pane = document.getElementById(`mqr-pane-${t}`);
      if (pane) pane.classList.toggle('hidden', t !== 'url');
    });

    const studioTabs = document.querySelectorAll('#mobile-studio-tabs .mqr-tab-btn');
    studioTabs.forEach(t => t.classList.toggle('active', t.getAttribute('data-tab') === 'presets'));

    const panels = document.querySelectorAll('.mqr-mobile-panel');
    panels.forEach(p => p.classList.add('hidden'));
    const panelPresets = document.getElementById('mqr-panel-presets');
    if (panelPresets) panelPresets.classList.remove('hidden');

    const styleThemePills = document.querySelectorAll('#mqr-style-theme-nav .mqr-theme-pill');
    styleThemePills.forEach(p => p.classList.toggle('active', p.getAttribute('data-style-theme') === 'all'));
    renderStylePresetsGallery('all');

    const frameThemePills = document.querySelectorAll('#mqr-frame-theme-nav .mqr-theme-pill');
    frameThemePills.forEach(p => p.classList.toggle('active', p.getAttribute('data-frame-theme') === 'all'));
    renderFramesGallery('all');

    const frameTextInput = document.getElementById('mqr-frame-text-input');
    if (frameTextInput) {
      frameTextInput.value = DEFAULT_OPTIONS.frameText;
      frameTextInput.disabled = true;
      frameTextInput.placeholder = 'Selected frame has no text banner';
      frameTextInput.title = 'This frame design does not include a CTA text banner';
    }

    syncColorPair('mqr-frame-color', 'mqr-frame-color-hex', DEFAULT_OPTIONS.frameColor);
    updateSwatchDisplay('mqr-frame-swatch', DEFAULT_OPTIONS.frameColor);
    syncColorPair('mqr-frame-text-color', 'mqr-frame-text-hex', DEFAULT_OPTIONS.frameTextColor);
    updateSwatchDisplay('mqr-frame-text-swatch', DEFAULT_OPTIONS.frameTextColor);
    syncColorPair('mqr-frame-bg-color', 'mqr-frame-bg-hex', DEFAULT_OPTIONS.frameBg);
    updateSwatchDisplay('mqr-frame-bg-swatch', DEFAULT_OPTIONS.frameBg);

    const labelInput = document.getElementById('mqr-label-text-input');
    if (labelInput) labelInput.value = '';

    const labelPosBtns = document.querySelectorAll('#mqr-label-pos-group .mqr-segmented-btn');
    labelPosBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-pos') === 'bottom'));

    const labelFont = document.getElementById('mqr-label-font');
    if (labelFont) labelFont.value = 'Inter, sans-serif';

    const labelWeightBtns = document.querySelectorAll('#mqr-label-weight-group .mqr-segmented-btn');
    labelWeightBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-weight') === '600'));

    const labelSizeSlider = document.getElementById('mqr-label-size');
    const labelSizeVal = document.getElementById('mqr-label-size-val');
    if (labelSizeSlider) labelSizeSlider.value = '16';
    if (labelSizeVal) labelSizeVal.textContent = '16px';

    const labelPadSlider = document.getElementById('mqr-label-pad');
    const labelPadVal = document.getElementById('mqr-label-pad-val');
    if (labelPadSlider) labelPadSlider.value = '12';
    if (labelPadVal) labelPadVal.textContent = '12px';

    const labelAlignBtns = document.querySelectorAll('#mqr-label-align-group .mqr-segmented-btn');
    labelAlignBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-align') === 'center'));

    syncColorPair('mqr-label-color', 'mqr-label-color-hex', DEFAULT_OPTIONS.labelTextColor);
    updateSwatchDisplay('mqr-label-color-swatch', DEFAULT_OPTIONS.labelTextColor);

    const labelBgTransCheck = document.getElementById('mqr-label-bg-trans-check');
    const labelBgWrap = document.getElementById('mqr-label-bg-wrap');
    if (labelBgTransCheck) labelBgTransCheck.checked = true;
    if (labelBgWrap) labelBgWrap.classList.add('disabled-control');
    syncColorPair('mqr-label-bg', 'mqr-label-bg-hex', '#FFFFFF');
    updateSwatchDisplay('mqr-label-bg-swatch', '#FFFFFF');

    syncUIWithState();

    const sizeBtns = document.querySelectorAll('#mqr-size-group .mqr-segmented-btn');
    sizeBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-size') === '280'));

    const marginBtns = document.querySelectorAll('#mqr-margin-group .mqr-segmented-btn');
    marginBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-margin') === '8'));

    const ecBtns = document.querySelectorAll('#mqr-ec-group .mqr-segmented-btn');
    ecBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-ec') === 'M'));

    renderLiveQR();
  }

  return {
    init,
    reset,
    renderLiveQR,
    scheduleUpdate,
    downloadExport,
    switchQRType,
    applyStylePreset,
    applyFramePreset,
    resetToPreset,
    getState: () => state,
    setState: (newState) => { state = { ...state, ...newState }; }
  };
})();

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => MobileQRCodeGenerator.init());
  } else {
    MobileQRCodeGenerator.init();
  }
}

if (typeof window !== 'undefined') {
  window.MobileQRCodeGenerator = MobileQRCodeGenerator;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = MobileQRCodeGenerator;
}
