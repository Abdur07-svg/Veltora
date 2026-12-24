/**
 * CARDCRAFT Print Engine for Veltora PVC Card Maker
 * Generates true-to-scale CR80 print layouts (85.60 × 53.98 mm),
 * single and two-page PDFs, A4 side-by-side print sheets, 300 DPI PNGs,
 * and direct browser PVC card printing.
 * 100% Client-side. Zero server uploads.
 */
window.CardCraftPrint = (function () {
  'use strict';

  const CR80 = {
    width: 85.60,
    height: 53.98,
    dpi: 300,
    // 300 DPI dimensions: 85.6mm / 25.4 * 300 = 1011.02, 53.98mm / 25.4 * 300 = 637.56
    pixelWidth: 1011,
    pixelHeight: 638
  };

  function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
            return;
          }
          reject(new Error('Failed to encode PNG image.'));
        }, 'image/png');
        return;
      }
      try {
        const dataUrl = canvas.toDataURL('image/png');
        const byteString = atob(dataUrl.split(',')[1]);
        const bytes = new Uint8Array(byteString.length);
        for (let i = 0; i < byteString.length; i++) {
          bytes[i] = byteString.charCodeAt(i);
        }
        resolve(new Blob([bytes], { type: 'image/png' }));
      } catch (err) {
        reject(err);
      }
    });
  }

  function deliverPdfDownload(doc, fileName) {
    if (window.Utils && typeof window.Utils.downloadBlob === 'function') {
      const pdfBlob = doc.output('blob');
      window.Utils.downloadBlob(pdfBlob, fileName, 'application/pdf');
      return;
    }
    doc.save(fileName);
  }

  async function deliverPngDownload(canvas, fileName) {
    if (window.Utils && typeof window.Utils.downloadBlob === 'function') {
      const pngBlob = await canvasToPngBlob(canvas);
      window.Utils.downloadBlob(pngBlob, fileName, 'image/png');
      return;
    }
    const link = document.createElement('a');
    link.download = fileName;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  class PVCPrintEngine {
    constructor(options = {}) {
      this.stageElement = options.stageElement || document.getElementById('pvc-cards-stage');
      this.printStageElement = options.printStageElement || document.getElementById('pvc-print-stage');

      this.config = {
        cardWidth: CR80.width,
        cardHeight: CR80.height,
        orientation: 'landscape',
        fitMode: 'auto',
        viewMode: 'both',
        printMode: 'both',
        duplexEdge: 'long',
        offsetX: 0.0,
        offsetY: 0.0,
        rotationFront: 0,
        rotationBack: 0
      };

      this.frontCanvas = null;
      this.backCanvas = null;
      this.docType = 'pan';
      this.zoom = 1.0;
    }

    setCards(data = {}) {
      if (data.frontCanvas !== undefined) this.frontCanvas = data.frontCanvas;
      if (data.backCanvas !== undefined) this.backCanvas = data.backCanvas;
      if (data.docType) this.docType = data.docType;
      this.renderPreview();
    }

    updateConfig(newConfig = {}) {
      this.config = { ...this.config, ...newConfig };
      this.renderPreview();
    }

    rotateCard(side = 'front', degrees = 90) {
      if (side === 'front') {
        this.config.rotationFront = (this.config.rotationFront + degrees + 360) % 360;
      } else {
        this.config.rotationBack = (this.config.rotationBack + degrees + 360) % 360;
      }
      this.renderPreview();
    }

    setZoom(zoom) {
      this.zoom = Math.max(0.5, Math.min(1.8, zoom));
      if (this.stageElement) {
        this.stageElement.style.transform = `scale(${this.zoom})`;
        this.stageElement.style.transformOrigin = 'center center';
      }
    }

    shouldUseContain(srcCanvas, rotation, targetW, targetH) {
      const mode = this.config.fitMode || 'auto';
      if (mode === 'contain') return true;
      if (mode === 'fill') return false;
      if (!srcCanvas || !srcCanvas.width || !srcCanvas.height || !targetW || !targetH) return false;
      const isRotated90or270 = (rotation === 90 || rotation === 270);
      const effectiveSrcW = isRotated90or270 ? srcCanvas.height : srcCanvas.width;
      const effectiveSrcH = isRotated90or270 ? srcCanvas.width : srcCanvas.height;
      const srcRatio = effectiveSrcW / effectiveSrcH;
      const dstRatio = targetW / targetH;
      return Math.abs(srcRatio - dstRatio) > 0.10;
    }

    getHighResCanvas(side = 'front') {
      const srcCanvas = side === 'front' ? this.frontCanvas : this.backCanvas;
      if (!srcCanvas) return null;

      const isLandscape = this.config.orientation === 'landscape';
      const baseW = Number(this.config.cardWidth) > 10 ? Number(this.config.cardWidth) : CR80.width;
      const baseH = Number(this.config.cardHeight) > 10 ? Number(this.config.cardHeight) : CR80.height;
      const pxPerMm = CR80.dpi / 25.4;

      const outMmW = isLandscape ? baseW : baseH;
      const outMmH = isLandscape ? baseH : baseW;
      const targetW = Math.max(100, Math.round(outMmW * pxPerMm));
      const targetH = Math.max(100, Math.round(outMmH * pxPerMm));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = targetW;
      outCanvas.height = targetH;
      const ctx = outCanvas.getContext('2d');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);

      ctx.save();

      const shiftX = this.config.offsetX * pxPerMm;
      const shiftY = this.config.offsetY * pxPerMm;
      ctx.translate(targetW / 2 + shiftX, targetH / 2 + shiftY);

      const rotation = side === 'front' ? this.config.rotationFront : this.config.rotationBack;
      if (rotation !== 0) {
        ctx.rotate((rotation * Math.PI) / 180);
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const isRotated90or270 = (rotation === 90 || rotation === 270);
      const boxW = isRotated90or270 ? targetH : targetW;
      const boxH = isRotated90or270 ? targetW : targetH;

      if (this.shouldUseContain(srcCanvas, rotation, targetW, targetH)) {
        const scale = Math.min(boxW / srcCanvas.width, boxH / srcCanvas.height);
        const drawW = srcCanvas.width * scale;
        const drawH = srcCanvas.height * scale;
        ctx.drawImage(srcCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        ctx.drawImage(srcCanvas, -boxW / 2, -boxH / 2, boxW, boxH);
      }

      ctx.restore();
      return outCanvas;
    }

    renderPreview() {
      if (!this.stageElement) return;

      this.stageElement.innerHTML = '';
      const isLandscape = this.config.orientation === 'landscape';
      const baseW = Number(this.config.cardWidth) > 10 ? Number(this.config.cardWidth) : CR80.width;
      const baseH = Number(this.config.cardHeight) > 10 ? Number(this.config.cardHeight) : CR80.height;
      const displayW = isLandscape ? baseW : baseH;
      const displayH = isLandscape ? baseH : baseW;
      const viewMode = this.config.viewMode;
      const hasBack = !!this.backCanvas;

      const showFront = (viewMode === 'front' || viewMode === 'both' || !hasBack) && !!this.frontCanvas;
      const showBack = hasBack && (viewMode === 'back' || viewMode === 'both');

      if (showFront) {
        const frontItem = document.createElement('div');
        frontItem.className = 'pvc-card-item';

        const labelRow = document.createElement('div');
        labelRow.className = 'pvc-card-label';
        labelRow.innerHTML = `
          <span>FRONT SIDE</span>
          <span class="pvc-dim-badge">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
            ${displayW.toFixed(2)} × ${displayH.toFixed(2)} mm
          </span>
        `;
        frontItem.appendChild(labelRow);

        const chassis = document.createElement('div');
        chassis.className = `pvc-card-chassis ${!isLandscape ? 'portrait' : ''}`;
        chassis.style.aspectRatio = `${displayW} / ${displayH}`;

        if (this.frontCanvas) {
          const img = document.createElement('img');
          const useContain = this.shouldUseContain(this.frontCanvas, this.config.rotationFront, displayW, displayH);
          img.className = `pvc-card-image ${useContain ? '' : 'fit-fill'}`.trim();
          img.src = this.frontCanvas.toDataURL('image/png');
          if (this.config.rotationFront !== 0) {
            img.style.transform = `rotate(${this.config.rotationFront}deg)`;
          }
          chassis.appendChild(img);

          const crosshair = document.createElement('div');
          crosshair.className = 'pvc-calibration-crosshair';
          chassis.appendChild(crosshair);
        } else {
          chassis.innerHTML = `
            <div class="pvc-card-empty">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
              <div style="font-size: 0.875rem; font-weight: 600;">Front Side Not Available</div>
              <div style="font-size: 0.75rem; margin-top: 4px;">Upload or crop the front side</div>
            </div>
          `;
        }

        frontItem.appendChild(chassis);
        this.stageElement.appendChild(frontItem);
      }

      if (showBack && this.backCanvas) {
        const backItem = document.createElement('div');
        backItem.className = 'pvc-card-item';

        const labelRow = document.createElement('div');
        labelRow.className = 'pvc-card-label';
        labelRow.innerHTML = `
          <span>BACK SIDE</span>
          <span class="pvc-dim-badge">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg>
            ${displayW.toFixed(2)} × ${displayH.toFixed(2)} mm
          </span>
        `;
        backItem.appendChild(labelRow);

        const chassis = document.createElement('div');
        chassis.className = `pvc-card-chassis ${!isLandscape ? 'portrait' : ''}`;
        chassis.style.aspectRatio = `${displayW} / ${displayH}`;

        const img = document.createElement('img');
        const useContain = this.shouldUseContain(this.backCanvas, this.config.rotationBack, displayW, displayH);
        img.className = `pvc-card-image ${useContain ? '' : 'fit-fill'}`.trim();
        img.src = this.backCanvas.toDataURL('image/png');
        if (this.config.rotationBack !== 0) {
          img.style.transform = `rotate(${this.config.rotationBack}deg)`;
        }
        chassis.appendChild(img);

        const crosshair = document.createElement('div');
        crosshair.className = 'pvc-calibration-crosshair';
        chassis.appendChild(crosshair);

        backItem.appendChild(chassis);
        this.stageElement.appendChild(backItem);
      }

      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    }

    async downloadBothSidesPdf(filenamePrefix = 'card') {
      if (!this.frontCanvas && !this.backCanvas) {
        throw new Error('No card images available to export.');
      }

      if (!this.backCanvas) {
        return this.downloadFrontPdf(filenamePrefix);
      }

      const isLandscape = this.config.orientation === 'landscape';
      const w = isLandscape ? this.config.cardWidth : this.config.cardHeight;
      const h = isLandscape ? this.config.cardHeight : this.config.cardWidth;

      const jsPDF = window.jspdf ? window.jspdf.jsPDF : null;
      if (!jsPDF) throw new Error('PDF export library (jsPDF) is not loaded.');

      const doc = new jsPDF({
        orientation: this.config.orientation,
        unit: 'mm',
        format: [w, h],
        compress: true
      });

      const frontHighRes = this.getHighResCanvas('front');
      const frontData = frontHighRes.toDataURL('image/png');
      doc.addImage(frontData, 'PNG', 0, 0, w, h, undefined, 'FAST');

      doc.addPage([w, h], this.config.orientation);
      const backHighRes = this.getHighResCanvas('back');
      const backData = backHighRes.toDataURL('image/png');
      doc.addImage(backData, 'PNG', 0, 0, w, h, undefined, 'FAST');

      const fileName = `${filenamePrefix}_pvc_both_sides_cr80.pdf`;
      deliverPdfDownload(doc, fileName);
      return fileName;
    }

    async downloadA4TwoSidePdf(filenamePrefix = 'card') {
      if (!this.frontCanvas || !this.backCanvas) {
        throw new Error('Both Front and Back card sides are required for A4 Two-Side PDF.');
      }

      const jsPDF = window.jspdf ? window.jspdf.jsPDF : null;
      if (!jsPDF) throw new Error('PDF export library (jsPDF) is not loaded.');

      const pageWidth = 210.0;
      const pageHeight = 297.0;

      const isLandscape = this.config.orientation === 'landscape';
      const baseW = Number(this.config.cardWidth) > 10 ? Number(this.config.cardWidth) : CR80.width;
      const baseH = Number(this.config.cardHeight) > 10 ? Number(this.config.cardHeight) : CR80.height;
      const cardW = isLandscape ? baseW : baseH;
      const cardH = isLandscape ? baseH : baseW;
      const gap = 5.0;
      const topMargin = 10.0;

      const totalGroupWidth = (cardW * 2) + gap;
      const leftMargin = Math.max(5.0, (pageWidth - totalGroupWidth) / 2);
      const frontX = leftMargin;
      const backX = leftMargin + cardW + gap;
      const cardY = topMargin;

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const frontHighRes = this.getHighResCanvas('front');
      const frontData = frontHighRes.toDataURL('image/png');
      doc.addImage(frontData, 'PNG', frontX, cardY, cardW, cardH, undefined, 'FAST');

      const backHighRes = this.getHighResCanvas('back');
      const backData = backHighRes.toDataURL('image/png');
      doc.addImage(backData, 'PNG', backX, cardY, cardW, cardH, undefined, 'FAST');

      const fileName = filenamePrefix ? `${filenamePrefix}_A4_Front_Back.pdf` : 'Veltora_A4_PVC_Front_Back.pdf';
      deliverPdfDownload(doc, fileName);
      return fileName;
    }

    async downloadFrontPdf(filenamePrefix = 'card') {
      if (!this.frontCanvas) {
        throw new Error('Front side card has not been extracted.');
      }

      const isLandscape = this.config.orientation === 'landscape';
      const w = isLandscape ? this.config.cardWidth : this.config.cardHeight;
      const h = isLandscape ? this.config.cardHeight : this.config.cardWidth;

      const jsPDF = window.jspdf ? window.jspdf.jsPDF : null;
      if (!jsPDF) throw new Error('PDF export library (jsPDF) is not loaded.');

      const doc = new jsPDF({
        orientation: this.config.orientation,
        unit: 'mm',
        format: [w, h],
        compress: true
      });

      const frontHighRes = this.getHighResCanvas('front');
      const frontData = frontHighRes.toDataURL('image/png');
      doc.addImage(frontData, 'PNG', 0, 0, w, h, undefined, 'FAST');

      const fileName = `${filenamePrefix}_pvc_front_cr80.pdf`;
      deliverPdfDownload(doc, fileName);
      return fileName;
    }

    async downloadBackPdf(filenamePrefix = 'card') {
      if (!this.backCanvas) {
        throw new Error('Back side card has not been extracted yet.');
      }

      const isLandscape = this.config.orientation === 'landscape';
      const w = isLandscape ? this.config.cardWidth : this.config.cardHeight;
      const h = isLandscape ? this.config.cardHeight : this.config.cardWidth;

      const jsPDF = window.jspdf ? window.jspdf.jsPDF : null;
      if (!jsPDF) throw new Error('PDF export library (jsPDF) is not loaded.');

      const doc = new jsPDF({
        orientation: this.config.orientation,
        unit: 'mm',
        format: [w, h],
        compress: true
      });

      const backHighRes = this.getHighResCanvas('back');
      const backData = backHighRes.toDataURL('image/png');
      doc.addImage(backData, 'PNG', 0, 0, w, h, undefined, 'FAST');

      const fileName = `${filenamePrefix}_pvc_back_cr80.pdf`;
      deliverPdfDownload(doc, fileName);
      return fileName;
    }

    async downloadFrontPng(filenamePrefix = 'card') {
      if (!this.frontCanvas) {
        throw new Error('Front side card has not been extracted.');
      }
      const highRes = this.getHighResCanvas('front');
      const fileName = `${filenamePrefix}_pvc_front_300dpi.png`;
      await deliverPngDownload(highRes, fileName);
      return fileName;
    }

    async downloadBackPng(filenamePrefix = 'card') {
      if (!this.backCanvas) {
        throw new Error('Back side card has not been extracted.');
      }
      const highRes = this.getHighResCanvas('back');
      const fileName = `${filenamePrefix}_pvc_back_300dpi.png`;
      await deliverPngDownload(highRes, fileName);
      return fileName;
    }

    printNow() {
      let printStage = document.getElementById('pvc-print-stage');
      if (!printStage) {
        printStage = document.createElement('div');
        printStage.id = 'pvc-print-stage';
        document.body.appendChild(printStage);
      }
      printStage.innerHTML = '';

      const printMode = this.config.printMode;
      const hasBack = !!this.backCanvas;
      const shouldPrintFront = (printMode === 'both' || printMode === 'front' || !hasBack) && !!this.frontCanvas;
      const shouldPrintBack = hasBack && (printMode === 'both' || printMode === 'back');

      if (!shouldPrintFront && !shouldPrintBack) {
        throw new Error('No card images ready for printing.');
      }

      if (shouldPrintFront) {
        const page1 = document.createElement('div');
        page1.className = 'pvc-print-page';
        const img1 = document.createElement('img');
        img1.className = 'pvc-print-img';
        const frontHighRes = this.getHighResCanvas('front');
        img1.src = frontHighRes.toDataURL('image/png');
        page1.appendChild(img1);
        printStage.appendChild(page1);
      }

      if (shouldPrintBack) {
        const page2 = document.createElement('div');
        page2.className = 'pvc-print-page';
        const img2 = document.createElement('img');
        img2.className = 'pvc-print-img';
        const backHighRes = this.getHighResCanvas('back');
        img2.src = backHighRes.toDataURL('image/png');
        page2.appendChild(img2);
        printStage.appendChild(page2);
      }

      document.body.classList.add('is-printing-pvc');

      const cleanup = () => {
        document.body.classList.remove('is-printing-pvc');
        if (printStage) printStage.innerHTML = '';
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);

      window.print();
    }
  }

  return {
    PVCPrintEngine,
    CR80
  };
})();
