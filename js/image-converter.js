const ImageConverter = (() => {
  let files = [];
  let currentPreset = 'general';

  let dom = {};

  function init() {
    dom = {
      container: document.getElementById('tool-image-converter'),
      dropzone: document.getElementById('iconv-dropzone'),
      fileInput: document.getElementById('iconv-file-input'),
      browseBtn: document.getElementById('iconv-browse-btn'),
      workspace: document.getElementById('iconv-workspace'),
      emptyState: document.getElementById('iconv-empty-state'),
      fileGrid: document.getElementById('iconv-file-grid'),

      targetFormatSelect: document.getElementById('iconv-target-format'),
      svgModeRow: document.getElementById('iconv-svg-row'),
      svgModeSelect: document.getElementById('iconv-svg-mode'),
      qualitySlider: document.getElementById('iconv-quality'),
      qualityVal: document.getElementById('iconv-quality-val'),
      qualityRow: document.getElementById('iconv-quality-row'),
      bgColorRow: document.getElementById('iconv-bg-row'),
      bgColorPicker: document.getElementById('iconv-bg-color'),
      bgColorPresets: document.querySelectorAll('.iconv-bg-preset'),

      convertBtn: document.getElementById('iconv-convert-btn'),
      downloadAllBtn: document.getElementById('iconv-download-all-btn'),
      resetBtn: document.getElementById('iconv-reset-btn'),
      progressBar: document.getElementById('iconv-progress-bar'),
      progressContainer: document.getElementById('iconv-progress-container'),
      progressText: document.getElementById('iconv-progress-text')
    };

    if (!dom.container) return;

    bindEvents();
  }

  function bindEvents() {
    Utils.setupDropZone(dom.dropzone, handleFiles, ['image/', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.svg']);
    dom.browseBtn.addEventListener('click', () => dom.fileInput.click());
    dom.fileInput.addEventListener('change', (e) => {
      handleFiles(Array.from(e.target.files));
      dom.fileInput.value = '';
    });

    dom.targetFormatSelect.addEventListener('change', () => {
      updateSettingsVisibility();
    });

    dom.qualitySlider.addEventListener('input', (e) => {
      dom.qualityVal.textContent = e.target.value + '%';
    });

    dom.bgColorPresets.forEach(btn => {
      btn.addEventListener('click', () => {
        const color = btn.dataset.color;
        dom.bgColorPicker.value = color;
      });
    });

    dom.convertBtn.addEventListener('click', convertAll);
    dom.downloadAllBtn.addEventListener('click', downloadAllAsZip);
    dom.resetBtn.addEventListener('click', resetTool);
  }

  const PRESET_MAP = {
    'jpg-to-png': { target: 'png', accept: '.jpg,.jpeg,image/jpeg', srcName: 'JPG/JPEG', validFn: (ext, mime) => mime === 'image/jpeg' || /^(jpg|jpeg)$/i.test(ext) },
    'png-to-jpg': { target: 'jpeg', accept: '.png,image/png', srcName: 'PNG', validFn: (ext, mime) => mime === 'image/png' || /^png$/i.test(ext) },
    'webp-to-jpg': { target: 'jpeg', accept: '.webp,image/webp', srcName: 'WebP', validFn: (ext, mime) => mime === 'image/webp' || /^webp$/i.test(ext) },
    'webp-to-png': { target: 'png', accept: '.webp,image/webp', srcName: 'WebP', validFn: (ext, mime) => mime === 'image/webp' || /^webp$/i.test(ext) },
    'jpg-to-webp': { target: 'webp', accept: '.jpg,.jpeg,image/jpeg', srcName: 'JPG/JPEG', validFn: (ext, mime) => mime === 'image/jpeg' || /^(jpg|jpeg)$/i.test(ext) },
    'png-to-webp': { target: 'webp', accept: '.png,image/png', srcName: 'PNG', validFn: (ext, mime) => mime === 'image/png' || /^png$/i.test(ext) },
    'gif-to-jpg': { target: 'jpeg', accept: '.gif,image/gif', srcName: 'GIF', validFn: (ext, mime) => mime === 'image/gif' || /^gif$/i.test(ext) },
    'gif-to-png': { target: 'png', accept: '.gif,image/gif', srcName: 'GIF', validFn: (ext, mime) => mime === 'image/gif' || /^gif$/i.test(ext) },
    'bmp-to-jpg': { target: 'jpeg', accept: '.bmp,image/bmp', srcName: 'BMP', validFn: (ext, mime) => mime === 'image/bmp' || /^bmp$/i.test(ext) },
    'bmp-to-png': { target: 'png', accept: '.bmp,image/bmp', srcName: 'BMP', validFn: (ext, mime) => mime === 'image/bmp' || /^bmp$/i.test(ext) },
    'svg-to-png': { target: 'png', accept: '.svg,image/svg+xml', srcName: 'SVG', validFn: (ext, mime) => mime === 'image/svg+xml' || /^svg$/i.test(ext) },
    'svg-to-jpg': { target: 'jpeg', accept: '.svg,image/svg+xml', srcName: 'SVG', validFn: (ext, mime) => mime === 'image/svg+xml' || /^svg$/i.test(ext) }
  };

  function setPreset(preset) {
    currentPreset = preset;
    const config = PRESET_MAP[preset];
    if (config) {
      if (dom.targetFormatSelect) dom.targetFormatSelect.value = config.target;
      if (dom.fileInput) dom.fileInput.accept = config.accept;
    } else {
      if (dom.fileInput) dom.fileInput.accept = 'image/*,.svg';
    }
    updateSettingsVisibility();
  }

  function updateSettingsVisibility() {
    const format = dom.targetFormatSelect.value;

    if (format === 'png' || format === 'svg' || format === 'gif' || format === 'bmp') {
      dom.qualityRow.classList.add('hidden');
    } else {
      dom.qualityRow.classList.remove('hidden');
    }

    if (dom.svgModeRow) {
      if (format === 'svg') {
        dom.svgModeRow.classList.remove('hidden');
      } else {
        dom.svgModeRow.classList.add('hidden');
      }
    }

    if (format === 'jpeg' || format === 'bmp') {
      dom.bgColorRow.classList.remove('hidden');
    } else {
      dom.bgColorRow.classList.add('hidden');
    }
  }

  async function handleFiles(newFiles) {
    if (!newFiles || newFiles.length === 0) return;

    let validImages = [];
    let invalidFiles = [];

    const config = PRESET_MAP[currentPreset];

    for (const file of newFiles) {
      const ext = Utils.getExtension(file.name);
      const isImage = file.type.startsWith('image/') || /^(jpg|jpeg|png|webp|gif|bmp|svg)$/i.test(ext);

      if (config) {
        if (config.validFn(ext, file.type)) {
          validImages.push(file);
        } else {
          invalidFiles.push({
            name: file.name,
            msg: `"${file.name}" is not a ${config.srcName} file. Please upload ${config.srcName} files for this tool.`
          });
        }
      } else {
        if (isImage) {
          validImages.push(file);
        } else {
          invalidFiles.push({ name: file.name, msg: `"${file.name}" is not a supported image file.` });
        }
      }
    }

    if (invalidFiles.length > 0) {
      Utils.showToast(invalidFiles[0].msg, 'warning');
    }

    if (validImages.length === 0) {
      return;
    }

    showProgress(15, 'Reading images...');
    Utils.setProcessing(true);

    try {
      for (const file of validImages) {
        const dataUrl = await Utils.readFileAsDataURL(file);
        files.push({
          file,
          name: file.name,
          dataUrl,
          convertedBlob: null,
          convertedUrl: null,
          outputExt: null
        });
      }

      dom.emptyState.classList.add('hidden');
      dom.workspace.classList.remove('hidden');
      updateSettingsVisibility();
      renderGrid();
      Utils.showToast(`Added ${validImages.length} image(s). Choose target format and click Convert.`, 'success');
    } catch (err) {
      console.error(err);
      Utils.showToast('Error loading images: ' + err.message, 'error');
    } finally {
      Utils.setProcessing(false);
      hideProgress();
    }
  }

  function renderGrid() {
    dom.fileGrid.innerHTML = '';
    files.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'conv-card';

      const origExt = Utils.getExtension(item.name).toUpperCase();
      const statusBadge = item.convertedBlob
        ? `<span class="badge badge-success">Converted (${Utils.formatBytes(item.convertedBlob.size)})</span>`
        : `<span class="badge badge-neutral">${Utils.formatBytes(item.file.size)}</span>`;

      card.innerHTML = `
        <div class="conv-card-preview">
          <img src="${item.convertedUrl || item.dataUrl}" alt="${item.name}">
        </div>
        <div class="conv-card-info">
          <p class="conv-card-name" title="${item.name}">${item.name}</p>
          <div class="conv-card-meta">
            <span class="badge badge-info">${origExt}</span>
            ${statusBadge}
          </div>
        </div>
        <div class="conv-card-actions">
          ${item.convertedBlob
            ? `<button class="btn btn-sm btn-primary conv-dl-btn" data-index="${index}">Download</button>`
            : ''
          }
          <button class="btn btn-sm btn-ghost conv-del-btn" data-index="${index}" title="Remove">&times;</button>
        </div>
      `;

      card.querySelector('.conv-del-btn').addEventListener('click', () => {
        removeFile(index);
      });

      const dlBtn = card.querySelector('.conv-dl-btn');
      if (dlBtn) {
        dlBtn.addEventListener('click', () => {
          downloadSingle(index);
        });
      }

      dom.fileGrid.appendChild(card);
    });

    const hasConverted = files.some(f => f.convertedBlob);
    dom.downloadAllBtn.disabled = !hasConverted;
  }

  function removeFile(index) {
    if (files[index].convertedUrl) {
      URL.revokeObjectURL(files[index].convertedUrl);
    }
    files.splice(index, 1);
    if (files.length === 0) {
      resetTool();
      return;
    }
    renderGrid();
  }

  /**
   * Trace raster canvas into grouped vector SVG <path> layers for logos/icons,
   * or wrap lossless PNG inside a standard SVG container for exact photos.
   */
  function canvasToSvgBlob(canvas, mode = 'embed') {
    const w = Math.max(1, canvas.width);
    const h = Math.max(1, canvas.height);

    if (mode !== 'trace') {
      const pngDataUrl = canvas.toDataURL('image/png');
      const svg =
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n` +
        `  <image width="${w}" height="${h}" href="${pngDataUrl}"/>\n` +
        `</svg>\n`;
      return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    }

    // Vector trace mode: quantize top colors at bounded trace grid and merge horizontal scan runs
    const maxDim = 220;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const tw = Math.max(1, Math.round(w * scale));
    const th = Math.max(1, Math.round(h * scale));
    const sx = w / tw;
    const sy = h / th;

    const tmp = document.createElement('canvas');
    tmp.width = tw;
    tmp.height = th;
    const tCtx = tmp.getContext('2d', { willReadFrequently: true });
    tCtx.drawImage(canvas, 0, 0, tw, th);
    const data = tCtx.getImageData(0, 0, tw, th).data;

    // 4-bit quantized palette histogram (skip mostly transparent pixels)
    const buckets = new Map();
    const pixKeys = new Int32Array(tw * th);
    pixKeys.fill(-1);

    for (let i = 0; i < tw * th; i++) {
      const p = i * 4;
      if (data[p + 3] < 96) continue;
      const qr = data[p] >> 4;
      const qg = data[p + 1] >> 4;
      const qb = data[p + 2] >> 4;
      const key = (qr << 8) | (qg << 4) | qb;
      pixKeys[i] = key;
      let entry = buckets.get(key);
      if (!entry) {
        entry = { count: 0, sr: 0, sg: 0, sb: 0 };
        buckets.set(key, entry);
      }
      entry.count++;
      entry.sr += data[p];
      entry.sg += data[p + 1];
      entry.sb += data[p + 2];
    }

    const palette = Array.from(buckets.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 18);

    // Map every non-transparent pixel to nearest palette color
    const paletteInfo = palette.map(([key, e]) => ({
      key,
      r: Math.round(e.sr / e.count),
      g: Math.round(e.sg / e.count),
      b: Math.round(e.sb / e.count),
      runs: []
    }));

    const keyToIdx = new Map();
    paletteInfo.forEach((p, idx) => keyToIdx.set(p.key, idx));

    const findNearestIdx = (r, g, b) => {
      let best = 0;
      let bestD = Infinity;
      for (let k = 0; k < paletteInfo.length; k++) {
        const p = paletteInfo[k];
        const dr = r - p.r, dg = g - p.g, db = b - p.b;
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) { bestD = d; best = k; }
      }
      return best;
    };

    const assigned = new Int16Array(tw * th);
    assigned.fill(-1);
    for (let i = 0; i < tw * th; i++) {
      const k = pixKeys[i];
      if (k === -1) continue;
      if (keyToIdx.has(k)) {
        assigned[i] = keyToIdx.get(k);
      } else {
        const p = i * 4;
        assigned[i] = findNearestIdx(data[p], data[p + 1], data[p + 2]);
      }
    }

    const paths = [];
    for (let k = 0; k < paletteInfo.length; k++) {
      const dParts = [];
      for (let y = 0; y < th; y++) {
        let x = 0;
        while (x < tw) {
          if (assigned[y * tw + x] !== k) {
            x++;
            continue;
          }
          const startX = x;
          while (x < tw && assigned[y * tw + x] === k) x++;
          const runW = x - startX;
          const vx = (startX * sx).toFixed(2);
          const vy = (y * sy).toFixed(2);
          const vw = (runW * sx + 0.05).toFixed(2);
          const vh = (sy + 0.05).toFixed(2);
          dParts.push(`M${vx} ${vy}h${vw}v${vh}h-${vw}z`);
        }
      }
      if (dParts.length > 0) {
        const col = paletteInfo[k];
        const hex = `#${[col.r, col.g, col.b].map(v => v.toString(16).padStart(2, '0')).join('')}`;
        paths.push(`  <path fill="${hex}" d="${dParts.join('')}"/>`);
      }
    }

    const svg =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">\n` +
      `${paths.join('\n')}\n` +
      `</svg>\n`;
    return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  }

  /**
   * Encode raster canvas as standard uncompressed 24-bit Windows BMP binary (image/bmp).
   */
  function canvasToBmpBlob(canvas) {
    const w = Math.max(1, canvas.width);
    const h = Math.max(1, canvas.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const rgba = ctx.getImageData(0, 0, w, h).data;

    const rowStride = Math.ceil((w * 3) / 4) * 4;
    const pixelBytes = rowStride * h;
    const fileSize = 54 + pixelBytes;
    const buf = new ArrayBuffer(fileSize);
    const dv = new DataView(buf);
    const out = new Uint8Array(buf);

    // BITMAPFILEHEADER (14 bytes)
    dv.setUint8(0, 0x42); // 'B'
    dv.setUint8(1, 0x4D); // 'M'
    dv.setUint32(2, fileSize, true);
    dv.setUint32(6, 0, true);
    dv.setUint32(10, 54, true);

    // BITMAPINFOHEADER (40 bytes)
    dv.setUint32(14, 40, true);
    dv.setInt32(18, w, true);
    dv.setInt32(22, h, true); // bottom-up rows
    dv.setUint16(26, 1, true);
    dv.setUint16(28, 24, true);
    dv.setUint32(30, 0, true);
    dv.setUint32(34, pixelBytes, true);
    dv.setInt32(38, 2835, true);
    dv.setInt32(42, 2835, true);

    for (let y = 0; y < h; y++) {
      const srcY = h - 1 - y;
      const dstRow = 54 + y * rowStride;
      for (let x = 0; x < w; x++) {
        const s = (srcY * w + x) * 4;
        const d = dstRow + x * 3;
        out[d] = rgba[s + 2];     // B
        out[d + 1] = rgba[s + 1]; // G
        out[d + 2] = rgba[s];     // R
      }
    }

    return new Blob([buf], { type: 'image/bmp' });
  }

  /**
   * Encode raster canvas as valid GIF89a image with adaptive 255-color palette, transparency & LZW compression.
   */
  function canvasToGifBlob(canvas) {
    const w = Math.max(1, canvas.width);
    const h = Math.max(1, canvas.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const totalPixels = w * h;

    // Build 5-bit quantized color frequency histogram
    const buckets = new Map();
    let hasTransparency = false;
    for (let i = 0; i < totalPixels; i++) {
      const p = i * 4;
      if (rgba[p + 3] < 128) {
        hasTransparency = true;
        continue;
      }
      const key = ((rgba[p] >> 3) << 10) | ((rgba[p + 1] >> 3) << 5) | (rgba[p + 2] >> 3);
      let entry = buckets.get(key);
      if (!entry) {
        entry = { count: 0, sr: 0, sg: 0, sb: 0 };
        buckets.set(key, entry);
      }
      entry.count++;
      entry.sr += rgba[p];
      entry.sg += rgba[p + 1];
      entry.sb += rgba[p + 2];
    }

    const maxColors = hasTransparency ? 255 : 256;
    const topColors = Array.from(buckets.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, maxColors)
      .map((e) => [
        Math.round(e.sr / e.count),
        Math.round(e.sg / e.count),
        Math.round(e.sb / e.count)
      ]);
    if (topColors.length === 0) topColors.push([255, 255, 255]);

    const palette = new Uint8Array(256 * 3);
    for (let i = 0; i < topColors.length; i++) {
      palette[i * 3] = topColors[i][0];
      palette[i * 3 + 1] = topColors[i][1];
      palette[i * 3 + 2] = topColors[i][2];
    }
    const transIndex = 255;

    // Fast nearest-color cache keyed by 5-bit RGB (32768 entries max)
    const lut = new Int16Array(32768);
    lut.fill(-1);
    const indices = new Uint8Array(totalPixels);
    for (let i = 0; i < totalPixels; i++) {
      const p = i * 4;
      if (rgba[p + 3] < 128) {
        indices[i] = transIndex;
        continue;
      }
      const key = ((rgba[p] >> 3) << 10) | ((rgba[p + 1] >> 3) << 5) | (rgba[p + 2] >> 3);
      let idx = lut[key];
      if (idx === -1) {
        const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
        let best = 0, bestD = Infinity;
        for (let k = 0; k < topColors.length; k++) {
          const dr = r - topColors[k][0], dg = g - topColors[k][1], db = b - topColors[k][2];
          const d = dr * dr + dg * dg + db * db;
          if (d < bestD) { bestD = d; best = k; if (d === 0) break; }
        }
        idx = best;
        lut[key] = idx;
      }
      indices[i] = idx;
    }

    const bytes = [];
    const pushStr = (s) => { for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i)); };
    const pushU16 = (v) => { bytes.push(v & 0xFF, (v >> 8) & 0xFF); };

    // Header + Logical Screen Descriptor (256 colors: 0xF7)
    pushStr('GIF89a');
    pushU16(w);
    pushU16(h);
    bytes.push(0xF7, 0x00, 0x00);
    for (let i = 0; i < palette.length; i++) bytes.push(palette[i]);

    // Graphic Control Extension for transparency if needed
    if (hasTransparency) {
      bytes.push(0x21, 0xF9, 0x04, 0x01, 0x00, 0x00, transIndex, 0x00);
    }

    // Image Descriptor
    bytes.push(0x2C);
    pushU16(0);
    pushU16(0);
    pushU16(w);
    pushU16(h);
    bytes.push(0x00);

    // LZW encoder (minCodeSize = 8)
    const minCodeSize = 8;
    bytes.push(minCodeSize);
    const lzwData = [];
    let bitBuf = 0;
    let bitCount = 0;
    const writeBits = (code, size) => {
      bitBuf |= (code << bitCount);
      bitCount += size;
      while (bitCount >= 8) {
        lzwData.push(bitBuf & 0xFF);
        bitBuf >>= 8;
        bitCount -= 8;
      }
    };

    const clearCode = 256;
    const eoiCode = 257;
    let codeSize = 9;
    let nextCode = 258;
    let dict = new Map();

    writeBits(clearCode, codeSize);
    let prefix = indices[0];
    for (let i = 1; i < totalPixels; i++) {
      const k = indices[i];
      const combined = (prefix << 8) | k;
      const hit = dict.get(combined);
      if (hit !== undefined) {
        prefix = hit;
      } else {
        writeBits(prefix, codeSize);
        if (nextCode < 4096) {
          dict.set(combined, nextCode);
          if (nextCode === (1 << codeSize) && codeSize < 12) codeSize++;
          nextCode++;
        } else {
          writeBits(clearCode, codeSize);
          dict.clear();
          codeSize = 9;
          nextCode = 258;
        }
        prefix = k;
      }
    }
    writeBits(prefix, codeSize);
    writeBits(eoiCode, codeSize);
    if (bitCount > 0) lzwData.push(bitBuf & 0xFF);

    // Write LZW sub-blocks (max 255 bytes each) + block terminator + GIF trailer ';'
    for (let pos = 0; pos < lzwData.length; pos += 255) {
      const chunkLen = Math.min(255, lzwData.length - pos);
      bytes.push(chunkLen);
      for (let j = 0; j < chunkLen; j++) bytes.push(lzwData[pos + j]);
    }
    bytes.push(0x00, 0x3B);

    return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
  }

  async function convertAll() {
    if (files.length === 0) return;

    const targetFormat = dom.targetFormatSelect.value;
    const svgMode = dom.svgModeSelect ? dom.svgModeSelect.value : 'embed';
    const quality = parseInt(dom.qualitySlider.value, 10) / 100;
    const bgColor = dom.bgColorPicker.value || '#FFFFFF';

    const mimeMap = {
      png: 'image/png',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      svg: 'image/svg+xml',
      gif: 'image/gif',
      bmp: 'image/bmp'
    };
    const mime = mimeMap[targetFormat] || `image/${targetFormat}`;
    const targetExt = targetFormat === 'jpeg' ? 'jpg' : targetFormat;

    Utils.setProcessing(true);
    showProgress(10, `Converting files to ${targetExt.toUpperCase()}...`);

    try {
      for (let i = 0; i < files.length; i++) {
        const item = files[i];
        const pct = Math.round(((i + 1) / files.length) * 90);
        showProgress(pct, `Converting (${i + 1}/${files.length}): ${item.name}`);

        const img = await Utils.loadImage(item.dataUrl);
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width || 512;
        canvas.height = img.naturalHeight || img.height || 512;
        const ctx = canvas.getContext('2d');

        if (targetFormat === 'jpeg' || targetFormat === 'bmp') {
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let blob;
        if (targetFormat === 'svg') {
          blob = canvasToSvgBlob(canvas, svgMode);
        } else if (targetFormat === 'bmp') {
          blob = canvasToBmpBlob(canvas);
        } else if (targetFormat === 'gif') {
          blob = canvasToGifBlob(canvas);
        } else {
          blob = await Utils.canvasToBlob(canvas, mime, quality);
        }

        if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl);
        item.convertedBlob = blob;
        item.convertedUrl = URL.createObjectURL(blob);
        item.outputExt = targetExt;
      }

      renderGrid();
      showProgress(100, 'Conversion Complete!');
      setTimeout(hideProgress, 800);
      Utils.showToast(`Successfully converted ${files.length} file(s) to ${targetExt.toUpperCase()}!`, 'success');
    } catch (err) {
      console.error(err);
      Utils.showToast('Conversion failed: ' + err.message, 'error');
      hideProgress();
    } finally {
      Utils.setProcessing(false);
    }
  }

  function downloadSingle(index) {
    const item = files[index];
    if (!item || !item.convertedBlob) return;
    const base = Utils.getBaseName(item.name);
    const filename = `${base}-converted.${item.outputExt}`;
    Utils.downloadBlob(item.convertedBlob, filename);
  }

  async function downloadAllAsZip() {
    const convertedItems = files.filter(f => f.convertedBlob);
    if (convertedItems.length === 0) return;

    if (convertedItems.length === 1) {
      downloadSingle(files.indexOf(convertedItems[0]));
      return;
    }

    const zipFiles = convertedItems.map((item, idx) => ({
      name: `${Utils.getBaseName(item.name)}.${item.outputExt}`,
      blob: item.convertedBlob
    }));

    showProgress(50, 'Packaging ZIP archive...');
    await Utils.downloadAsZip(zipFiles, `veltora-converted-images.zip`, (pct, txt) => {
      showProgress(pct, txt);
    });
    hideProgress();
  }

  function resetTool() {
    files.forEach(f => {
      if (f.convertedUrl) URL.revokeObjectURL(f.convertedUrl);
    });
    files = [];
    dom.emptyState.classList.remove('hidden');
    dom.workspace.classList.add('hidden');
    dom.downloadAllBtn.disabled = true;
    dom.fileGrid.innerHTML = '';
  }

  function showProgress(percent, text) {
    if (dom.progressContainer) dom.progressContainer.classList.remove('hidden');
    if (dom.progressBar) dom.progressBar.style.width = `${percent}%`;
    if (dom.progressText) dom.progressText.textContent = text;
  }

  function hideProgress() {
    if (dom.progressContainer) dom.progressContainer.classList.add('hidden');
  }

  return {
    init,
    handleFiles,
    setPreset,
    reset: resetTool
  };
})();

window.ImageConverter = ImageConverter;
