
window.CardCraftPDF = (function () {
  'use strict';

  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.js';
  }

  function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = (err) => reject(new Error('Failed to read file: ' + (err.message || 'Unknown read error')));
      reader.readAsArrayBuffer(file);
    });
  }

  async function loadPdf(source, password = '') {
    if (!window.pdfjsLib) {
      throw new Error('PDF.js library is not loaded');
    }

    let data;
    if (source instanceof File || source instanceof Blob) {
      data = await readFileAsArrayBuffer(source);
    } else if (source instanceof ArrayBuffer) {
      data = source;
    } else if (source instanceof Uint8Array) {
      data = source.buffer;
    } else {
      throw new Error('Unsupported source format for PDF loading');
    }

    const loadingTask = window.pdfjsLib.getDocument({
      data: data,
      password: password || undefined,
      cMapUrl: './vendor/cmaps/',
      cMapPacked: true
    });

    try {
      const pdfDoc = await loadingTask.promise;
      return pdfDoc;
    } catch (err) {
      if (err.name === 'PasswordException') {
        const error = new Error('This PDF is password-protected.');
        error.code = 'PASSWORD_REQUIRED';
        throw error;
      }
      throw new Error('Failed to load PDF document: ' + err.message);
    }
  }

  async function renderPageToCanvas(pdfDoc, pageNum = 1, scale = 2.5) {
    if (!pdfDoc) throw new Error('No PDF document loaded');
    if (pageNum < 1 || pageNum > pdfDoc.numPages) {
      throw new Error(`Invalid page number: ${pageNum}. Document has ${pdfDoc.numPages} pages.`);
    }

    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale: scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false });

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const renderContext = {
      canvasContext: ctx,
      viewport: viewport
    };

    await page.render(renderContext).promise;
    return canvas;
  }

  async function renderPageThumbnail(pdfDoc, pageNum = 1, thumbWidth = 140) {
    const page = await pdfDoc.getPage(pageNum);
    const unscaledViewport = page.getViewport({ scale: 1.0 });
    const scale = thumbWidth / unscaledViewport.width;
    const viewport = page.getViewport({ scale: scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false });

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport: viewport
    }).promise;

    return canvas;
  }

  function loadImageToCanvas(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        resolve(canvas);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image file. Please provide a valid JPG, PNG, or WebP image.'));
      };
      img.src = url;
    });
  }

  return {
    loadPdf,
    renderPageToCanvas,
    renderPageThumbnail,
    loadImageToCanvas
  };
})();
