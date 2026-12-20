
window.CardCraftCropper = (function () {
  'use strict';

  const CR80_RATIO = 85.6 / 53.98;

  function attachHoldRepeat(elem, callback, intervalMs = 70, initialDelayMs = 320) {
    if (!elem) return;
    let timer = null;
    let interval = null;
    let handledByPointer = false;

    const start = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      handledByPointer = true;
      callback();
      timer = setTimeout(() => {
        interval = setInterval(() => {
          callback();
        }, intervalMs);
      }, initialDelayMs);
    };

    const stop = () => {
      if (timer) clearTimeout(timer);
      if (interval) clearInterval(interval);
      timer = null;
      interval = null;
      setTimeout(() => { handledByPointer = false; }, 100);
    };

    elem.addEventListener('pointerdown', start);
    elem.addEventListener('pointerup', stop);
    elem.addEventListener('pointerleave', stop);
    elem.addEventListener('pointercancel', stop);

    elem.addEventListener('click', (e) => {
      e.preventDefault();
      if (!handledByPointer) {
        callback();
      }
    });
  }

  class CropEditor {
    constructor(options = {}) {
      this.container = options.container;
      this.previewCanvas = options.previewCanvas;
      this.onCropChange = options.onCropChange || (() => {});
      this.onModeChange = options.onModeChange || (() => {});

      this.sourceCanvas = null;
      this.originalSource = null;
      this.rotation = 0;
      this.fineRotation = 0;

      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;

      this.cropBox = {
        x: 0,
        y: 0,
        width: 100,
        height: 100
      };

      this.aspectRatioMode = 'cr80';
      this.targetAspectRatio = CR80_RATIO;
      this.customRatio = null;

      this.keyboardStepNormal = typeof options.keyboardStepNormal === 'number' ? options.keyboardStepNormal : 5;
      this.keyboardStepLarge = typeof options.keyboardStepLarge === 'number' ? options.keyboardStepLarge : 25;

      this.mode = 'auto';

      this.advancedMode = false;

      this.snappingEnabled = true;
      this.snapTargets = [];
      this.showGrid = true;

      this.history = [];
      this.historyIndex = -1;

      this.redactions = [];

      this.dragMode = null;
      this.dragStart = { x: 0, y: 0 };
      this.cropStart = { x: 0, y: 0, width: 0, height: 0 };
      this.panStart = { x: 0, y: 0 };

      this.activePointers = new Map();
      this.initialPinchDist = 0;
      this.initialPinchZoom = 1.0;
      this.initialPinchCenter = { x: 0, y: 0 };

      this.viewportElem = null;
      this.stageInner = null;
      this.displayCanvas = null;
      this.displayCtx = null;
      this.cropBoxElem = null;
      this.magnifierElem = null;
      this.magnifierCanvas = null;
      this.magnifierCtx = null;
      this.snapIndicatorElem = null;

      this.initDOM();
      this.bindEvents();
    }

    initDOM() {
      if (!this.container) return;
      this.container.innerHTML = `
        <div class="crop-stage-container" id="crop-stage-viewport" tabindex="0" role="region" aria-label="Card Crop Workspace">
          <div class="crop-stage" id="crop-stage-inner">
            <canvas id="crop-display-canvas"></canvas>
            <div class="crop-box simple-mode" id="crop-selection-box">
              <div class="crop-grid-h line-1"></div>
              <div class="crop-grid-h line-2"></div>
              <div class="crop-grid-v line-1"></div>
              <div class="crop-grid-v line-2"></div>

              <!-- Rotation Stem and Handle -->
              <div class="crop-rotation-stem"></div>
              <div class="crop-rotation-handle" data-handle="rotate" title="Drag to rotate crop selection (-10° to +10°)"></div>

              <!-- Center Alignment Indicator -->
              <div class="crop-center-mark" title="Center Alignment Indicator"></div>

              <!-- 8 Resize handles (Hidden in simple mode, shown in advanced mode) -->
              <div class="crop-handle crop-handle-corner handle-nw" data-handle="nw" title="Resize NW"></div>
              <div class="crop-handle crop-handle-corner handle-ne" data-handle="ne" title="Resize NE"></div>
              <div class="crop-handle crop-handle-corner handle-se" data-handle="se" title="Resize SE"></div>
              <div class="crop-handle crop-handle-corner handle-sw" data-handle="sw" title="Resize SW"></div>
              <div class="crop-handle handle-n" data-handle="n" title="Resize North"></div>
              <div class="crop-handle handle-s" data-handle="s" title="Resize South"></div>
              <div class="crop-handle handle-w" data-handle="w" title="Resize West"></div>
              <div class="crop-handle handle-e" data-handle="e" title="Resize East"></div>
            </div>
          </div>

          <!-- Magnifier Loupe -->
          <div class="magnifier-loupe" id="crop-magnifier">
            <canvas width="130" height="130"></canvas>
            <div class="magnifier-crosshair"></div>
          </div>

          <!-- Snapping Visual Guide -->
          <div class="crop-snap-indicator" id="crop-snap-indicator" style="display: none;"></div>
        </div>
      `;

      this.viewportElem = this.container.querySelector('#crop-stage-viewport');
      this.stageInner = this.container.querySelector('#crop-stage-inner');
      this.displayCanvas = this.container.querySelector('#crop-display-canvas');
      this.displayCtx = this.displayCanvas.getContext('2d');
      this.cropBoxElem = this.container.querySelector('#crop-selection-box');
      this.magnifierElem = this.container.querySelector('#crop-magnifier');
      this.magnifierCanvas = this.magnifierElem.querySelector('canvas');
      this.magnifierCtx = this.magnifierCanvas.getContext('2d');
      this.snapIndicatorElem = this.container.querySelector('#crop-snap-indicator');

      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ root: this.container });
      }
    }

    loadSource(canvas, initialCrop = null, snapTargets = []) {
      this.sourceCanvas = canvas;
      if (!this.originalSource) {

        const copy = document.createElement('canvas');
        copy.width = canvas.width;
        copy.height = canvas.height;
        copy.getContext('2d').drawImage(canvas, 0, 0);
        this.originalSource = copy;
      }

      this.rotation = 0;
      this.fineRotation = 0;
      this.updateFineRotationUI();
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;
      this.redactions = [];
      this.history = [];
      this.historyIndex = -1;
      this.snapTargets = snapTargets || [];

      const W = canvas.width;
      const H = canvas.height;

      if (initialCrop) {
        this.cropBox = {
          x: Math.max(0, Math.min(W - 20, Math.round(initialCrop.x))),
          y: Math.max(0, Math.min(H - 20, Math.round(initialCrop.y))),
          width: Math.min(W - Math.round(initialCrop.x), Math.round(initialCrop.width)),
          height: Math.min(H - Math.round(initialCrop.y), Math.round(initialCrop.height))
        };
        this.setMode('auto');
      } else {

        let cw = Math.round(W * 0.7);
        let ch = Math.round(cw / CR80_RATIO);
        if (ch > H * 0.9) {
          ch = Math.round(H * 0.8);
          cw = Math.round(ch * CR80_RATIO);
        }
        this.cropBox = {
          x: Math.round((W - cw) / 2),
          y: Math.round((H - ch) / 2),
          width: cw,
          height: ch
        };
        this.setMode('manual');
      }

      this.recordHistory();
      this.fitToScreen();
      this.render();
    }

    loadSlotData(canvas, cropBox = null, fineRotation = 0, snapTargets = []) {
      this.sourceCanvas = canvas;
      this.snapTargets = snapTargets || [];
      this.fineRotation = typeof fineRotation === 'number' ? fineRotation : 0;
      this.updateFineRotationUI();

      if (cropBox) {
        const W = canvas.width;
        const H = canvas.height;
        this.cropBox = {
          x: Math.max(0, Math.min(W - 20, Math.round(cropBox.x))),
          y: Math.max(0, Math.min(H - 20, Math.round(cropBox.y))),
          width: Math.min(W - Math.round(cropBox.x), Math.round(cropBox.width)),
          height: Math.min(H - Math.round(cropBox.y), Math.round(cropBox.height))
        };
      }
      this.recordHistory();
      this.fitToScreen();
      this.render();
    }

    setFineRotation(degrees, recordHistory = true) {
      if (!this.sourceCanvas) return;
      let deg = parseFloat(degrees);
      if (isNaN(deg)) deg = 0;
      deg = Math.max(-10.0, Math.min(10.0, deg));
      deg = Math.round(deg * 10) / 10;
      this.fineRotation = deg;
      this.updateFineRotationUI();
      this.updateCropBoxDOM();
      this.updateLivePreview();
      if (recordHistory) {
        this.recordHistory();
      }
    }

    adjustFineRotation(delta = 0.5) {
      this.setFineRotation(this.fineRotation + delta, true);
    }

    resetFineRotation() {
      this.setFineRotation(0, true);
    }

    updateFineRotationUI() {
      const slider = document.getElementById('crop-fine-rotation-slider');
      const label = document.getElementById('crop-rotation-angle');
      if (slider) slider.value = this.fineRotation.toFixed(1);
      if (label) {
        const sign = this.fineRotation > 0 ? '+' : '';
        label.textContent = `${sign}${this.fineRotation.toFixed(1)}°`;
      }
    }

    toggleAdvancedMode(forceState = null) {
      this.advancedMode = (forceState !== null) ? forceState : !this.advancedMode;
      if (this.cropBoxElem) {
        this.cropBoxElem.classList.toggle('simple-mode', !this.advancedMode);
        this.cropBoxElem.classList.toggle('advanced-mode', this.advancedMode);
      }
      return this.advancedMode;
    }

    adjustWidth(delta = 6) {
      if (!this.sourceCanvas) return;
      const W = this.sourceCanvas.width;
      const H = this.sourceCanvas.height;
      const minW = 50;

      let newW = Math.max(minW, Math.min(W, this.cropBox.width + delta));
      let diff = newW - this.cropBox.width;
      let newX = Math.max(0, Math.min(W - newW, this.cropBox.x - Math.round(diff / 2)));

      this.cropBox.x = Math.round(newX);
      this.cropBox.width = Math.round(newW);

      if (this.targetAspectRatio) {
        let newH = Math.round(newW / this.targetAspectRatio);
        if (this.cropBox.y + newH > H) {
          this.cropBox.y = Math.max(0, H - newH);
        }
        this.cropBox.height = newH;
      }

      this.setMode('manual');
      this.updateCropBoxDOM();
      this.updateLivePreview();
      this.recordHistory();
    }

    adjustHeight(delta = 6) {
      if (!this.sourceCanvas) return;
      const W = this.sourceCanvas.width;
      const H = this.sourceCanvas.height;
      const minH = 40;

      let newH = Math.max(minH, Math.min(H, this.cropBox.height + delta));
      let diff = newH - this.cropBox.height;
      let newY = Math.max(0, Math.min(H - newH, this.cropBox.y - Math.round(diff / 2)));

      this.cropBox.y = Math.round(newY);
      this.cropBox.height = Math.round(newH);

      if (this.targetAspectRatio) {
        let newW = Math.round(newH * this.targetAspectRatio);
        if (this.cropBox.x + newW > W) {
          this.cropBox.x = Math.max(0, W - newW);
        }
        this.cropBox.width = newW;
      }

      this.setMode('manual');
      this.updateCropBoxDOM();
      this.updateLivePreview();
      this.recordHistory();
    }

    setZoom(zoomVal) {
      if (!this.sourceCanvas) return;
      this.zoom = Math.max(0.15, Math.min(4.5, zoomVal));
      this.render();
      this.updateZoomControlsUI();
    }

    zoomBy(factor, focalClientX = null, focalClientY = null) {
      if (!this.sourceCanvas || !this.displayCanvas) return;

      const oldZoom = this.zoom;
      const newZoom = Math.max(0.15, Math.min(4.5, oldZoom * factor));
      if (newZoom === oldZoom) return;

      if (focalClientX !== null && focalClientY !== null) {
        const rect = this.displayCanvas.getBoundingClientRect();
        const sourceX = (focalClientX - rect.left) / oldZoom;
        const sourceY = (focalClientY - rect.top) / oldZoom;
        const deltaZoom = newZoom - oldZoom;

        this.panX -= sourceX * deltaZoom;
        this.panY -= sourceY * deltaZoom;
      }

      this.zoom = newZoom;
      this.render();
      this.updateZoomControlsUI();
    }

    zoomIn() {
      this.zoomBy(1.18);
    }

    zoomOut() {
      this.zoomBy(0.85);
    }

    updateZoomControlsUI() {
      const slider = document.getElementById('crop-zoom-slider');
      const label = document.getElementById('crop-zoom-label');
      const pct = Math.round(this.zoom * 100);
      if (slider) slider.value = pct;
      if (label) label.textContent = `${pct}%`;
    }

    isEditorActive() {
      if (!this.sourceCanvas) return false;
      if (!this.container || !this.viewportElem) return false;
      const stepPanel = document.querySelector('.step-panel[data-step="3"]');
      if (stepPanel && (stepPanel.style.display === 'none' || stepPanel.hidden)) {
        return false;
      }
      return this.viewportElem.offsetParent !== null;
    }

    focus() {
      if (this.viewportElem && typeof this.viewportElem.focus === 'function') {
        this.viewportElem.focus();
      }
    }

    nudge(dx = 0, dy = 0, recordNow = true) {
      if (!this.sourceCanvas) return;
      const W = this.sourceCanvas.width;
      const H = this.sourceCanvas.height;

      this.cropBox.x = Math.max(0, Math.min(W - this.cropBox.width, this.cropBox.x + dx));
      this.cropBox.y = Math.max(0, Math.min(H - this.cropBox.height, this.cropBox.y + dy));

      this.setMode('manual');
      this.updateCropBoxDOM();
      this.updateLivePreview();
      if (recordNow) {
        this.recordHistory();
      }
    }

    async autoFix(docType = 'auto', slotIndex = 0) {
      if (!this.sourceCanvas || !window.CardCraftDetector) return;
      const detectResult = await window.CardCraftDetector.detectCard(this.sourceCanvas, docType);
      if (detectResult && detectResult.boxes && detectResult.boxes.length > 0) {
        const idx = (slotIndex >= 0 && slotIndex < detectResult.boxes.length) ? slotIndex : 0;
        const targetBox = detectResult.boxes[idx];

        const refined = window.CardCraftDetector.refineCardBoundaries
          ? window.CardCraftDetector.refineCardBoundaries(this.sourceCanvas, targetBox, 6)
          : targetBox;
        this.setCropBox(refined);
        this.setMode('auto');
      }
    }

    setMode(mode) {
      this.mode = mode;
      const modeBadge = document.getElementById('crop-mode-badge');
      const btnAuto = document.getElementById('btn-mode-auto');
      const btnManual = document.getElementById('btn-mode-manual');

      if (modeBadge) {
        if (mode === 'auto') {
          modeBadge.innerHTML = `<i data-lucide="sparkles" style="width: 12px; height: 12px;"></i> AUTO CROP`;
          modeBadge.className = 'badge badge-green';
        } else {
          modeBadge.innerHTML = `<i data-lucide="sliders" style="width: 12px; height: 12px;"></i> MANUAL CROP`;
          modeBadge.className = 'badge badge-purple';
        }
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
          window.lucide.createIcons();
        }
      }

      if (btnAuto && btnManual) {
        btnAuto.classList.toggle('active', mode === 'auto');
        btnManual.classList.toggle('active', mode === 'manual');
      }

      this.onModeChange(mode);
    }

    setAspectRatio(mode, customVal = null) {
      this.aspectRatioMode = mode;

      if (mode === 'cr80') {
        this.targetAspectRatio = CR80_RATIO;
      } else if (mode === 'original') {
        this.targetAspectRatio = this.sourceCanvas ? (this.sourceCanvas.width / this.sourceCanvas.height) : CR80_RATIO;
      } else if (mode === '1:1') {
        this.targetAspectRatio = 1.0;
      } else if (mode === 'custom') {
        if (typeof customVal === 'number' && customVal > 0) {
          this.targetAspectRatio = customVal;
          this.customRatio = customVal;
        } else if (this.customRatio) {
          this.targetAspectRatio = this.customRatio;
        } else {
          this.targetAspectRatio = CR80_RATIO;
        }
      } else {
        this.targetAspectRatio = null;
      }

      if (this.targetAspectRatio && this.sourceCanvas) {
        const W = this.sourceCanvas.width;
        const H = this.sourceCanvas.height;
        let newH = Math.round(this.cropBox.width / this.targetAspectRatio);
        if (this.cropBox.y + newH > H) {
          newH = H - this.cropBox.y;
          this.cropBox.width = Math.min(W - this.cropBox.x, Math.round(newH * this.targetAspectRatio));
        }
        this.cropBox.height = newH;
      }

      this.recordHistory();
      this.updateCropBoxDOM();
      this.updateLivePreview();
    }

    rotate(direction = 90) {
      if (!this.sourceCanvas) return;
      const prevW = this.sourceCanvas.width;
      const prevH = this.sourceCanvas.height;
      const prevBox = { ...this.cropBox };

      const normDir = direction > 0 ? 90 : -90;

      const rotated = document.createElement('canvas');
      rotated.width = prevH;
      rotated.height = prevW;

      const rCtx = rotated.getContext('2d');
      rCtx.save();
      rCtx.translate(rotated.width / 2, rotated.height / 2);
      rCtx.rotate((normDir * Math.PI) / 180);
      rCtx.drawImage(this.sourceCanvas, -prevW / 2, -prevH / 2);
      rCtx.restore();

      this.sourceCanvas = rotated;

      let newX, newY, newW, newH;
      if (normDir === 90) {
        newX = prevH - (prevBox.y + prevBox.height);
        newY = prevBox.x;
        newW = prevBox.height;
        newH = prevBox.width;
      } else {
        newX = prevBox.y;
        newY = prevW - (prevBox.x + prevBox.width);
        newW = prevBox.height;
        newH = prevBox.width;
      }

      newX = Math.max(0, Math.min(rotated.width - 20, Math.round(newX)));
      newY = Math.max(0, Math.min(rotated.height - 20, Math.round(newY)));
      newW = Math.max(20, Math.min(rotated.width - newX, Math.round(newW)));
      newH = Math.max(20, Math.min(rotated.height - newY, Math.round(newH)));

      this.cropBox = { x: newX, y: newY, width: newW, height: newH };

      this.recordHistory();
      this.fitToScreen();
      this.render();
    }

    rotateRight() {
      this.rotate(90);
    }

    rotateLeft() {
      this.rotate(-90);
    }

    centerSelection() {
      if (!this.sourceCanvas) return;
      const W = this.sourceCanvas.width;
      const H = this.sourceCanvas.height;

      this.cropBox.x = Math.max(0, Math.round((W - this.cropBox.width) / 2));
      this.cropBox.y = Math.max(0, Math.round((H - this.cropBox.height) / 2));

      this.recordHistory();
      this.updateCropBoxDOM();
      this.updateLivePreview();
    }

    toggleGrid(forceState = null) {
      this.showGrid = (forceState !== null) ? forceState : !this.showGrid;
      if (this.cropBoxElem) {
        this.cropBoxElem.classList.toggle('hide-grid', !this.showGrid);
      }
      const btnGrid = document.getElementById('btn-crop-grid-toggle');
      if (btnGrid) {
        btnGrid.classList.toggle('active', this.showGrid);
      }
      return this.showGrid;
    }

    fitToScreen() {
      if (!this.sourceCanvas || !this.viewportElem) return;
      const vRect = this.viewportElem.getBoundingClientRect();
      const pad = 48;
      const availW = Math.max(100, (vRect.width || 800) - pad);
      const availH = Math.max(100, (vRect.height || 520) - pad);

      const scaleX = availW / this.sourceCanvas.width;
      const scaleY = availH / this.sourceCanvas.height;
      this.zoom = Math.min(scaleX, scaleY, 1.0);
      this.panX = 0;
      this.panY = 0;
      this.render();
      this.updateZoomControlsUI();
    }

    reset() {
      if (!this.sourceCanvas) return;
      const W = this.sourceCanvas.width;
      const H = this.sourceCanvas.height;
      let cw = Math.round(W * 0.75);
      let ch = this.targetAspectRatio ? Math.round(cw / this.targetAspectRatio) : Math.round(H * 0.75);
      if (ch > H * 0.9) {
        ch = Math.round(H * 0.85);
        cw = this.targetAspectRatio ? Math.round(ch * this.targetAspectRatio) : cw;
      }

      this.cropBox = {
        x: Math.round((W - cw) / 2),
        y: Math.round((H - ch) / 2),
        width: cw,
        height: ch
      };
      this.fineRotation = 0;
      this.updateFineRotationUI();
      this.redactions = [];
      this.setMode('manual');
      this.recordHistory();
      this.fitToScreen();
      this.render();
    }

    recordHistory() {
      if (this.historyIndex < this.history.length - 1) {
        this.history = this.history.slice(0, this.historyIndex + 1);
      }
      this.history.push({
        sourceCanvas: this.sourceCanvas,
        cropBox: { ...this.cropBox },
        fineRotation: this.fineRotation,
        aspectRatioMode: this.aspectRatioMode,
        targetAspectRatio: this.targetAspectRatio,
        mode: this.mode,
        redactions: JSON.parse(JSON.stringify(this.redactions))
      });
      if (this.history.length > 30) this.history.shift();
      this.historyIndex = this.history.length - 1;
      this.updateUndoRedoButtons();
    }

    undo() {
      if (this.historyIndex > 0) {
        this.historyIndex--;
        const state = this.history[this.historyIndex];
        if (state.sourceCanvas) this.sourceCanvas = state.sourceCanvas;
        this.cropBox = { ...state.cropBox };
        this.fineRotation = typeof state.fineRotation === 'number' ? state.fineRotation : 0;
        this.aspectRatioMode = state.aspectRatioMode;
        this.targetAspectRatio = state.targetAspectRatio;
        this.mode = state.mode || 'manual';
        this.redactions = JSON.parse(JSON.stringify(state.redactions));
        this.updateFineRotationUI();
        this.render();
        this.updateUndoRedoButtons();
      }
    }

    redo() {
      if (this.historyIndex < this.history.length - 1) {
        this.historyIndex++;
        const state = this.history[this.historyIndex];
        if (state.sourceCanvas) this.sourceCanvas = state.sourceCanvas;
        this.cropBox = { ...state.cropBox };
        this.fineRotation = typeof state.fineRotation === 'number' ? state.fineRotation : 0;
        this.aspectRatioMode = state.aspectRatioMode;
        this.targetAspectRatio = state.targetAspectRatio;
        this.mode = state.mode || 'manual';
        this.redactions = JSON.parse(JSON.stringify(state.redactions));
        this.updateFineRotationUI();
        this.render();
        this.updateUndoRedoButtons();
      }
    }

    updateUndoRedoButtons() {
      const btnUndo = document.getElementById('btn-crop-undo');
      const btnRedo = document.getElementById('btn-crop-redo');
      if (btnUndo) btnUndo.disabled = this.historyIndex <= 0;
      if (btnRedo) btnRedo.disabled = this.historyIndex >= this.history.length - 1;
    }

    addAadhaarMaskPreset() {
      const rx = Math.round(this.cropBox.width * 0.22);
      const ry = Math.round(this.cropBox.height * 0.72);
      const rw = Math.round(this.cropBox.width * 0.45);
      const rh = Math.round(this.cropBox.height * 0.12);

      this.redactions.push({ x: rx, y: ry, width: rw, height: rh, label: 'Mask 8 Digits' });
      this.recordHistory();
      this.updateLivePreview();
    }

    clearRedactions() {
      this.redactions = [];
      this.recordHistory();
      this.updateLivePreview();
    }

    render() {
      if (!this.sourceCanvas) return;

      const dw = Math.round(this.sourceCanvas.width * this.zoom);
      const dh = Math.round(this.sourceCanvas.height * this.zoom);

      this.displayCanvas.width = dw;
      this.displayCanvas.height = dh;
      this.displayCanvas.style.width = `${dw}px`;
      this.displayCanvas.style.height = `${dh}px`;
      this.displayCtx.imageSmoothingEnabled = true;
      this.displayCtx.imageSmoothingQuality = 'high';
      this.displayCtx.drawImage(this.sourceCanvas, 0, 0, dw, dh);

      if (this.stageInner) {
        this.stageInner.style.width = `${dw}px`;
        this.stageInner.style.height = `${dh}px`;
        this.stageInner.style.transform = `translate(${Math.round(this.panX)}px, ${Math.round(this.panY)}px)`;
      }

      this.updateCropBoxDOM();
      this.updateLivePreview();
    }

    updateCropBoxDOM() {
      if (!this.cropBoxElem) return;
      const domX = Math.round(this.cropBox.x * this.zoom);
      const domY = Math.round(this.cropBox.y * this.zoom);
      const domW = Math.round(this.cropBox.width * this.zoom);
      const domH = Math.round(this.cropBox.height * this.zoom);

      this.cropBoxElem.style.left = `${domX}px`;
      this.cropBoxElem.style.top = `${domY}px`;
      this.cropBoxElem.style.width = `${domW}px`;
      this.cropBoxElem.style.height = `${domH}px`;
      this.cropBoxElem.style.transform = `rotate(${this.fineRotation}deg)`;
      this.cropBoxElem.style.transformOrigin = 'center center';
      this.cropBoxElem.classList.toggle('hide-grid', !this.showGrid);
    }

    updateLivePreview() {
      if (!this.previewCanvas || !this.sourceCanvas) return;

      const pCtx = this.previewCanvas.getContext('2d');
      const targetW = 600;
      const ar = (this.cropBox.width && this.cropBox.height) ? (this.cropBox.width / this.cropBox.height) : CR80_RATIO;
      const targetH = Math.max(10, Math.round(targetW / ar));

      this.previewCanvas.width = targetW;
      this.previewCanvas.height = targetH;

      pCtx.imageSmoothingEnabled = true;
      pCtx.imageSmoothingQuality = 'high';

      const cx = this.cropBox.x + this.cropBox.width / 2;
      const cy = this.cropBox.y + this.cropBox.height / 2;
      const scaleX = targetW / this.cropBox.width;
      const scaleY = targetH / this.cropBox.height;

      pCtx.save();
      pCtx.translate(targetW / 2, targetH / 2);
      if (this.fineRotation && Math.abs(this.fineRotation) > 0.01) {
        const rad = (this.fineRotation * Math.PI) / 180;
        pCtx.rotate(-rad);
      }
      pCtx.scale(scaleX, scaleY);
      pCtx.drawImage(this.sourceCanvas, -cx, -cy);
      pCtx.restore();

      if (this.redactions.length > 0) {
        pCtx.fillStyle = '#0F172A';
        for (const red of this.redactions) {
          pCtx.fillRect(red.x * scaleX, red.y * scaleY, red.width * scaleX, red.height * scaleY);
          pCtx.fillStyle = '#FFFFFF';
          pCtx.font = 'bold 12px Inter, sans-serif';
          pCtx.fillText('CONFIDENTIAL (MASKED)', red.x * scaleX + 8, red.y * scaleY + (red.height * scaleY) / 2 + 4);
          pCtx.fillStyle = '#0F172A';
        }
      }

      const pxElem = document.getElementById('crop-metric-pixels');
      const mmElem = document.getElementById('crop-metric-mm');
      const arElem = document.getElementById('crop-metric-ar');

      if (pxElem) pxElem.textContent = `${Math.round(this.cropBox.width)} × ${Math.round(this.cropBox.height)} px`;
      if (arElem) arElem.textContent = (this.cropBox.width / this.cropBox.height).toFixed(3);
      if (mmElem) {
        mmElem.textContent = `85.6 × 54.0 mm`;
      }

      this.onCropChange(this.getCroppedCanvas());
    }

    updateMagnifier(screenX, screenY, sourceX, sourceY) {
      if (!this.magnifierElem || !this.sourceCanvas) return;
      this.magnifierElem.style.display = 'block';

      const offset = 80;
      let lx = screenX + 20;
      let ly = screenY - offset;
      if (lx + 140 > window.innerWidth) lx = screenX - 150;
      if (ly < 20) ly = screenY + 40;

      this.magnifierElem.style.left = `${lx}px`;
      this.magnifierElem.style.top = `${ly}px`;

      const mSize = 130;
      const mZoom = 3.0;
      const sampleSize = mSize / mZoom;

      this.magnifierCtx.fillStyle = '#FFFFFF';
      this.magnifierCtx.fillRect(0, 0, mSize, mSize);

      this.magnifierCtx.imageSmoothingEnabled = false;
      this.magnifierCtx.drawImage(
        this.sourceCanvas,
        sourceX - sampleSize / 2,
        sourceY - sampleSize / 2,
        sampleSize,
        sampleSize,
        0,
        0,
        mSize,
        mSize
      );
    }

    hideMagnifier() {
      if (this.magnifierElem) {
        this.magnifierElem.style.display = 'none';
      }
    }

    setCropBox(newBox) {
      if (!newBox || !this.sourceCanvas) return;
      const W = this.sourceCanvas.width;
      const H = this.sourceCanvas.height;
      const minSize = 40;

      const x = Math.max(0, Math.min(W - minSize, Math.round(newBox.x)));
      const y = Math.max(0, Math.min(H - minSize, Math.round(newBox.y)));
      const w = Math.max(minSize, Math.min(W - x, Math.round(newBox.width)));
      const h = Math.max(minSize, Math.min(H - y, Math.round(newBox.height)));

      this.cropBox = { x, y, width: w, height: h };
      this.recordHistory();
      this.updateCropBoxDOM();
      this.updateLivePreview();
    }

    extractCropFromSource(sourceCanvas, box, fineRotation = 0) {
      if (!sourceCanvas || !box) return null;
      const sw = sourceCanvas.width;
      const sh = sourceCanvas.height;
      const w = Math.max(10, Math.min(sw, Math.round(box.width)));
      const h = Math.max(10, Math.min(sh, Math.round(box.height)));
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;

      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.save();
      ctx.translate(w / 2, h / 2);
      if (fineRotation && Math.abs(fineRotation) > 0.01) {
        const rad = (fineRotation * Math.PI) / 180;
        ctx.rotate(-rad);
      }
      ctx.drawImage(sourceCanvas, -cx, -cy);
      ctx.restore();
      return out;
    }

    getCroppedCanvas() {
      if (!this.sourceCanvas) return null;
      const sw = this.sourceCanvas.width;
      const sh = this.sourceCanvas.height;

      const w = Math.max(10, Math.min(sw, Math.round(this.cropBox.width)));
      const h = Math.max(10, Math.min(sh, Math.round(this.cropBox.height)));
      const cx = this.cropBox.x + this.cropBox.width / 2;
      const cy = this.cropBox.y + this.cropBox.height / 2;

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.save();
      ctx.translate(w / 2, h / 2);
      if (this.fineRotation && Math.abs(this.fineRotation) > 0.01) {
        const rad = (this.fineRotation * Math.PI) / 180;
        ctx.rotate(-rad);
      }
      ctx.drawImage(this.sourceCanvas, -cx, -cy);
      ctx.restore();

      if (this.redactions.length > 0) {
        ctx.fillStyle = '#0F172A';
        for (const red of this.redactions) {
          ctx.fillRect(red.x, red.y, red.width, red.height);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 16px Inter, sans-serif';
          ctx.fillText('CONFIDENTIAL (MASKED)', red.x + 10, red.y + red.height / 2 + 6);
          ctx.fillStyle = '#0F172A';
        }
      }

      return canvas;
    }

    applyEdgeSnapping(box) {
      if (!this.snappingEnabled || !this.sourceCanvas) return box;
      const W = this.sourceCanvas.width;
      const H = this.sourceCanvas.height;
      const snapThreshold = Math.max(6, Math.round(14 / this.zoom));

      let { x, y, width, height } = box;
      let right = x + width;
      let bottom = y + height;

      const snapX = [0, W, Math.round(W / 2)];
      const snapY = [0, H, Math.round(H / 2)];

      for (const t of this.snapTargets) {
        snapX.push(t.x, t.x + t.width);
        snapY.push(t.y, t.y + t.height);
      }

      for (const sx of snapX) {
        if (Math.abs(x - sx) <= snapThreshold) {
          x = sx;
          break;
        }
      }

      for (const sx of snapX) {
        if (Math.abs(right - sx) <= snapThreshold) {
          if (this.targetAspectRatio) {
            width = sx - x;
            height = Math.round(width / this.targetAspectRatio);
          } else {
            width = sx - x;
          }
          break;
        }
      }

      for (const sy of snapY) {
        if (Math.abs(y - sy) <= snapThreshold) {
          y = sy;
          break;
        }
      }

      for (const sy of snapY) {
        if (Math.abs(bottom - sy) <= snapThreshold) {
          if (this.targetAspectRatio) {
            height = sy - y;
            width = Math.round(height * this.targetAspectRatio);
          } else {
            height = sy - y;
          }
          break;
        }
      }

      return { x, y, width, height };
    }

    bindEvents() {
      const self = this;

      function getSourceCoords(clientX, clientY) {
        const rect = self.displayCanvas.getBoundingClientRect();
        const displayX = clientX - rect.left;
        const displayY = clientY - rect.top;
        return {
          x: displayX / self.zoom,
          y: displayY / self.zoom
        };
      }

      this.viewportElem.addEventListener('wheel', (e) => {
        if (!self.sourceCanvas) return;
        if (!e.ctrlKey && !e.metaKey) {

          return;
        }
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        self.zoomBy(factor, e.clientX, e.clientY);
      }, { passive: false });

      this.viewportElem.addEventListener('pointerdown', (e) => {
        if (!self.sourceCanvas) return;

        if (e.pointerType === 'touch') {
          self.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        if (self.activePointers.size === 2) {
          e.preventDefault();
          const pts = Array.from(self.activePointers.values());
          self.dragMode = 'pinch';
          self.initialPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          self.initialPinchZoom = self.zoom;
          self.initialPinchCenter = {
            x: (pts[0].x + pts[1].x) / 2,
            y: (pts[0].y + pts[1].y) / 2
          };
          self.panStart = { x: self.panX, y: self.panY };
          return;
        }

        const rotHandle = e.target.closest('.crop-rotation-handle');
        const handleElem = e.target.closest('.crop-handle');
        const boxElem = e.target.closest('#crop-selection-box');

        if (rotHandle) {
          e.preventDefault();
          e.stopPropagation();
          self.dragMode = 'rotate';
          const rect = self.cropBoxElem.getBoundingClientRect();
          self.rotCenter = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2
          };
          rotHandle.setPointerCapture(e.pointerId);
          self.setMode('manual');
        } else if (handleElem) {
          e.preventDefault();
          e.stopPropagation();
          self.dragMode = 'handle-' + handleElem.dataset.handle;
          self.dragStart = { x: e.clientX, y: e.clientY };
          self.cropStart = { ...self.cropBox };
          handleElem.setPointerCapture(e.pointerId);
          self.setMode('manual');
        } else if (boxElem) {

          e.preventDefault();
          e.stopPropagation();
          self.dragMode = 'move';
          self.dragStart = { x: e.clientX, y: e.clientY };
          self.cropStart = { ...self.cropBox };
          boxElem.setPointerCapture(e.pointerId);
          self.setMode('manual');
        } else {

          self.dragMode = 'pan';
          self.dragStart = { x: e.clientX, y: e.clientY };
          self.panStart = { x: self.panX, y: self.panY };
          self.viewportElem.classList.add('panning');
          self.viewportElem.setPointerCapture(e.pointerId);
        }
      });

      window.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' && self.activePointers.has(e.pointerId)) {
          self.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        if (!self.dragMode || !self.sourceCanvas) return;
        e.preventDefault();

        if (self.dragMode === 'pinch' && self.activePointers.size === 2) {
          const pts = Array.from(self.activePointers.values());
          const currentDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (self.initialPinchDist > 0) {
            const scaleRatio = currentDist / self.initialPinchDist;
            const newZoom = Math.max(0.2, Math.min(4.5, self.initialPinchZoom * scaleRatio));

            const currentCenter = {
              x: (pts[0].x + pts[1].x) / 2,
              y: (pts[0].y + pts[1].y) / 2
            };
            self.panX = self.panStart.x + (currentCenter.x - self.initialPinchCenter.x);
            self.panY = self.panStart.y + (currentCenter.y - self.initialPinchCenter.y);
            self.zoom = newZoom;
            self.render();
            self.updateZoomControlsUI();
          }
          return;
        }

        if (self.dragMode === 'pan') {
          self.panX = self.panStart.x + (e.clientX - self.dragStart.x);
          self.panY = self.panStart.y + (e.clientY - self.dragStart.y);
          if (self.stageInner) {
            self.stageInner.style.transform = `translate(${Math.round(self.panX)}px, ${Math.round(self.panY)}px)`;
          }
          return;
        }

        if (self.dragMode === 'rotate') {
          if (!self.rotCenter) return;
          const rad = Math.atan2(e.clientY - self.rotCenter.y, e.clientX - self.rotCenter.x);
          let deg = (rad * 180 / Math.PI) + 90;
          while (deg > 180) deg -= 360;
          while (deg < -180) deg += 360;
          deg = Math.max(-10, Math.min(10, deg));
          self.setFineRotation(Math.round(deg * 10) / 10, false);
          return;
        }

        const dx = (e.clientX - self.dragStart.x) / self.zoom;
        const dy = (e.clientY - self.dragStart.y) / self.zoom;
        const W = self.sourceCanvas.width;
        const H = self.sourceCanvas.height;

        let { x, y, width, height } = self.cropStart;
        const minSize = 40;

        if (self.dragMode === 'move') {
          x = Math.max(0, Math.min(W - width, x + dx));
          y = Math.max(0, Math.min(H - height, y + dy));
          const snapped = self.applyEdgeSnapping({ x, y, width, height });
          self.cropBox.x = Math.round(snapped.x);
          self.cropBox.y = Math.round(snapped.y);
        } else if (self.dragMode.startsWith('handle-')) {
          const handle = self.dragMode.replace('handle-', '');

          if (handle === 'se') {
            width = Math.max(minSize, Math.min(W - x, width + dx));
            if (self.targetAspectRatio) {
              height = Math.round(width / self.targetAspectRatio);
              if (y + height > H) {
                height = H - y;
                width = Math.round(height * self.targetAspectRatio);
              }
            } else {
              height = Math.max(minSize, Math.min(H - y, height + dy));
            }
          } else if (handle === 'nw') {
            const anchorX = x + width;
            const anchorY = y + height;
            let newX = Math.max(0, Math.min(anchorX - minSize, x + dx));
            let newWidth = anchorX - newX;
            if (self.targetAspectRatio) {
              let newHeight = Math.round(newWidth / self.targetAspectRatio);
              let newY = anchorY - newHeight;
              if (newY < 0) {
                newY = 0;
                newHeight = anchorY;
                newWidth = Math.round(newHeight * self.targetAspectRatio);
                newX = anchorX - newWidth;
              }
              x = newX;
              y = newY;
              width = newWidth;
              height = newHeight;
            } else {
              const newY = Math.max(0, Math.min(anchorY - minSize, y + dy));
              x = newX;
              y = newY;
              width = anchorX - newX;
              height = anchorY - newY;
            }
          } else if (handle === 'ne') {
            const anchorX = x;
            const anchorY = y + height;
            let newWidth = Math.max(minSize, Math.min(W - anchorX, width + dx));
            if (self.targetAspectRatio) {
              let newHeight = Math.round(newWidth / self.targetAspectRatio);
              let newY = anchorY - newHeight;
              if (newY < 0) {
                newY = 0;
                newHeight = anchorY;
                newWidth = Math.round(newHeight * self.targetAspectRatio);
              }
              x = anchorX;
              y = newY;
              width = newWidth;
              height = newHeight;
            } else {
              const newY = Math.max(0, Math.min(anchorY - minSize, y + dy));
              x = anchorX;
              y = newY;
              width = newWidth;
              height = anchorY - newY;
            }
          } else if (handle === 'sw') {
            const anchorX = x + width;
            const anchorY = y;
            let newX = Math.max(0, Math.min(anchorX - minSize, x + dx));
            let newWidth = anchorX - newX;
            if (self.targetAspectRatio) {
              let newHeight = Math.round(newWidth / self.targetAspectRatio);
              if (anchorY + newHeight > H) {
                newHeight = H - anchorY;
                newWidth = Math.round(newHeight * self.targetAspectRatio);
                newX = anchorX - newWidth;
              }
              x = newX;
              y = anchorY;
              width = newWidth;
              height = newHeight;
            } else {
              const newHeight = Math.max(minSize, Math.min(H - anchorY, height + dy));
              x = newX;
              y = anchorY;
              width = newWidth;
              height = newHeight;
            }
          } else if (handle === 'e') {
            width = Math.max(minSize, Math.min(W - x, width + dx));
            if (self.targetAspectRatio) {
              height = Math.round(width / self.targetAspectRatio);
              if (y + height > H) {
                height = H - y;
                width = Math.round(height * self.targetAspectRatio);
              }
            }
          } else if (handle === 's') {
            height = Math.max(minSize, Math.min(H - y, height + dy));
            if (self.targetAspectRatio) {
              width = Math.round(height * self.targetAspectRatio);
              if (x + width > W) {
                width = W - x;
                height = Math.round(width / self.targetAspectRatio);
              }
            }
          } else if (handle === 'w') {
            const anchorX = x + width;
            let newX = Math.max(0, Math.min(anchorX - minSize, x + dx));
            let newWidth = anchorX - newX;
            x = newX;
            width = newWidth;
            if (self.targetAspectRatio) {
              const newHeight = Math.round(width / self.targetAspectRatio);
              const cy = y + height / 2;
              y = Math.max(0, Math.min(H - newHeight, Math.round(cy - newHeight / 2)));
              height = newHeight;
            }
          } else if (handle === 'n') {
            const anchorY = y + height;
            let newY = Math.max(0, Math.min(anchorY - minSize, y + dy));
            let newHeight = anchorY - newY;
            y = newY;
            height = newHeight;
            if (self.targetAspectRatio) {
              const newWidth = Math.round(height * self.targetAspectRatio);
              const cx = x + width / 2;
              x = Math.max(0, Math.min(W - newWidth, Math.round(cx - newWidth / 2)));
              width = newWidth;
            }
          }

          x = Math.max(0, Math.min(W - minSize, x));
          y = Math.max(0, Math.min(H - minSize, y));
          width = Math.max(minSize, Math.min(W - x, width));
          height = Math.max(minSize, Math.min(H - y, height));

          const snapped = self.applyEdgeSnapping({ x, y, width, height });
          self.cropBox = {
            x: Math.round(snapped.x),
            y: Math.round(snapped.y),
            width: Math.round(snapped.width),
            height: Math.round(snapped.height)
          };

          const cornerCoord = getSourceCoords(e.clientX, e.clientY);
          self.updateMagnifier(e.clientX, e.clientY, cornerCoord.x, cornerCoord.y);
        }

        self.updateCropBoxDOM();
        self.updateLivePreview();
      });

      const endPointer = (e) => {
        if (e && e.pointerId) {
          self.activePointers.delete(e.pointerId);
        }
        if (self.dragMode) {
          if (self.dragMode === 'pan') {
            self.viewportElem.classList.remove('panning');
          }
          self.dragMode = null;
          self.hideMagnifier();
          self.recordHistory();
        }
      };

      window.addEventListener('pointerup', endPointer);
      window.addEventListener('pointercancel', endPointer);

      this.viewportElem.addEventListener('pointerdown', () => {
        self.focus();
      }, { passive: true });

      this.bindKeyboardShortcuts();
    }

    bindKeyboardShortcuts() {
      const self = this;
      let historyTimer = null;

      function recordHistoryDebounced() {
        if (historyTimer) clearTimeout(historyTimer);
        historyTimer = setTimeout(() => {
          self.recordHistory();
          historyTimer = null;
        }, 320);
      }

      this.handleKeyDown = (e) => {

        if (!self.isEditorActive()) return;

        const target = e.target;
        if (target) {
          const tag = target.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
            return;
          }
        }

        const key = e.key;
        const isShift = !!e.shiftKey;
        const isCtrlOrMeta = !!(e.ctrlKey || e.metaKey);

        if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();

          const step = isShift ? self.keyboardStepLarge : self.keyboardStepNormal;
          let dx = 0;
          let dy = 0;

          if (key === 'ArrowLeft') dx = -step;
          else if (key === 'ArrowRight') dx = step;
          else if (key === 'ArrowUp') dy = -step;
          else if (key === 'ArrowDown') dy = step;

          self.nudge(dx, dy, false);
          recordHistoryDebounced();
          return;
        }

        if ((key === '+' || key === '=' || key === 'Add') && !isCtrlOrMeta) {
          e.preventDefault();
          e.stopPropagation();
          self.zoomIn();
          return;
        }

        if ((key === '-' || key === '_' || key === 'Subtract') && !isCtrlOrMeta) {
          e.preventDefault();
          e.stopPropagation();
          self.zoomOut();
          return;
        }

        if ((key === 'r' || key === 'R') && !isCtrlOrMeta && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          self.rotateRight();
          return;
        }

        if (isCtrlOrMeta && !isShift && (key === 'z' || key === 'Z')) {
          e.preventDefault();
          e.stopPropagation();
          self.undo();
          return;
        }

        if (isCtrlOrMeta && (key === 'y' || key === 'Y' || (isShift && (key === 'z' || key === 'Z')))) {
          e.preventDefault();
          e.stopPropagation();
          self.redo();
          return;
        }

        if (key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          const applyBtn = document.getElementById('btn-crop-apply');
          if (applyBtn) applyBtn.click();
          return;
        }

        if (key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          const backBtn = document.getElementById('btn-crop-back');
          if (backBtn) backBtn.click();
          return;
        }
      };

      this.handleKeyUp = (e) => {
        if (!self.isEditorActive()) return;
        const key = e.key;
        if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
          if (historyTimer) {
            clearTimeout(historyTimer);
            self.recordHistory();
            historyTimer = null;
          }
        }
      };

      window.addEventListener('keydown', this.handleKeyDown, { passive: false });
      window.addEventListener('keyup', this.handleKeyUp, { passive: true });
    }

    destroy() {
      if (this.handleKeyDown) {
        window.removeEventListener('keydown', this.handleKeyDown);
        this.handleKeyDown = null;
      }
      if (this.handleKeyUp) {
        window.removeEventListener('keyup', this.handleKeyUp);
        this.handleKeyUp = null;
      }
    }
  }

  return {
    CropEditor,
    CR80_RATIO,
    attachHoldRepeat
  };
})();
