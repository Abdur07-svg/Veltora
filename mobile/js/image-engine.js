const MobileImageEngine = (() => {

  function applyPngQuantization(data, width, height, quality) {
    let levels = 32;
    if (quality >= 0.85) levels = 64;
    else if (quality >= 0.65) levels = 32;
    else if (quality >= 0.40) levels = 16;
    else levels = 8;

    const step = 256 / levels;
    const half = step / 2;
    const len = data.length;

    for (let i = 0; i < len; i += 4) {
      const a = data[i + 3];
      if (a < 16) {
        data[i + 3] = 0;
        continue;
      }
      data[i] = Math.min(255, Math.floor(data[i] / step) * step + half);
      data[i + 1] = Math.min(255, Math.floor(data[i + 1] / step) * step + half);
      data[i + 2] = Math.min(255, Math.floor(data[i + 2] / step) * step + half);
      if (a > 240) data[i + 3] = 255;
    }
  }

  function safeCanvasToBlob(canvas, mimeType, quality) {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob((blob) => {
          if (blob && blob.size > 0) {
            resolve(blob);
          } else {

            try {
              const dataUrl = canvas.toDataURL(mimeType, quality);
              const arr = dataUrl.split(',');
              const mime = arr[0].match(/:(.*?);/)[1];
              const bstr = atob(arr[1]);
              let n = bstr.length;
              const u8arr = new Uint8Array(n);
              while (n--) {
                u8arr[n] = bstr.charCodeAt(n);
              }
              const fallbackBlob = new Blob([u8arr], { type: mime });
              resolve(fallbackBlob);
            } catch (fallbackErr) {
              reject(new Error('Canvas encoding failed. Please try a different quality or image.'));
            }
          }
        }, mimeType, quality);
      } catch (err) {
        reject(err);
      }
    });
  }

  async function compressImage(file, options = {}) {
    const quality = options.quality !== undefined ? options.quality : 0.75;
    const maxWidth = options.maxWidth || null;
    const maxHeight = options.maxHeight || null;
    const isExplicitFormat = !!options.format && options.formatChoice !== 'original';

    let outputFormat = options.format;
    if (!outputFormat) {
      if (file.type === 'image/png' || /\.png$/i.test(file.name)) outputFormat = 'image/png';
      else if (file.type === 'image/webp' || /\.webp$/i.test(file.name)) outputFormat = 'image/webp';
      else outputFormat = 'image/jpeg';
    }

    const dataUrl = await MobileUtils.readFileAsDataURL(file);
    const img = await MobileUtils.loadImageFromSrc(dataUrl);

    let originalWidth = img.naturalWidth || img.width;
    let originalHeight = img.naturalHeight || img.height;
    let width = originalWidth;
    let height = originalHeight;

    if (maxWidth && width > maxWidth) {
      height = Math.round((height * maxWidth) / width);
      width = maxWidth;
    }
    if (maxHeight && height > maxHeight) {
      width = Math.round((width * maxHeight) / height);
      height = maxHeight;
    }

    const dimensionsUnchanged = (width === originalWidth && height === originalHeight);

    const masterCanvas = document.createElement('canvas');
    masterCanvas.width = width;
    masterCanvas.height = height;
    const masterCtx = masterCanvas.getContext('2d', { willReadFrequently: true });
    masterCtx.imageSmoothingEnabled = true;
    masterCtx.imageSmoothingQuality = 'high';

    if (outputFormat === 'image/jpeg') {
      masterCtx.fillStyle = '#FFFFFF';
      masterCtx.fillRect(0, 0, width, height);
    }
    masterCtx.drawImage(img, 0, 0, width, height);

    let finalBlob = null;
    let retainedOriginal = false;
    let isExplicitConversion = isExplicitFormat && (
      (outputFormat === 'image/jpeg' && !file.type.includes('jpeg') && !file.type.includes('jpg')) ||
      (outputFormat === 'image/png' && !file.type.includes('png')) ||
      (outputFormat === 'image/webp' && !file.type.includes('webp'))
    );

    if (outputFormat === 'image/png') {

      const workCanvas = document.createElement('canvas');
      workCanvas.width = width;
      workCanvas.height = height;
      const workCtx = workCanvas.getContext('2d');
      workCtx.drawImage(masterCanvas, 0, 0);

      const origImageData = masterCtx.getImageData(0, 0, width, height);
      const clonedData = new Uint8ClampedArray(origImageData.data);
      applyPngQuantization(clonedData, width, height, quality);
      const workingImageData = new ImageData(clonedData, width, height);
      workCtx.putImageData(workingImageData, 0, 0);

      let bestBlob = await safeCanvasToBlob(workCanvas, 'image/png', quality);

      if (bestBlob.size >= file.size && dimensionsUnchanged) {
        const testQualities = [0.65, 0.45, 0.25, 0.15];
        for (const testQ of testQualities) {
          if (testQ >= quality) continue;
          const freshCloned = new Uint8ClampedArray(origImageData.data);
          applyPngQuantization(freshCloned, width, height, testQ);
          workCtx.putImageData(new ImageData(freshCloned, width, height), 0, 0);
          const candidate = await safeCanvasToBlob(workCanvas, 'image/png', testQ);
          if (candidate && candidate.size < bestBlob.size) {
            bestBlob = candidate;
            if (bestBlob.size < file.size) break;
          }
        }
      }

      if (bestBlob.size >= file.size && dimensionsUnchanged && !isExplicitConversion) {
        finalBlob = file;
        retainedOriginal = true;
      } else {
        finalBlob = bestBlob;
      }
    } else {

      let bestBlob = await safeCanvasToBlob(masterCanvas, outputFormat, quality);

      if (bestBlob.size >= file.size && dimensionsUnchanged && !isExplicitConversion) {
        let tryQuality = quality;
        while (tryQuality > 0.18 && bestBlob.size >= file.size) {
          tryQuality -= 0.12;
          const candidate = await safeCanvasToBlob(masterCanvas, outputFormat, Math.max(0.1, tryQuality));
          if (candidate && candidate.size < bestBlob.size) {
            bestBlob = candidate;
          } else {
            break;
          }
        }
      }

      if (bestBlob.size >= file.size && dimensionsUnchanged && !isExplicitConversion) {
        finalBlob = file;
        retainedOriginal = true;
      } else {
        finalBlob = bestBlob;
      }
    }

    const originalSize = file.size;
    const newSize = finalBlob.size;
    const savingsPercent = originalSize > 0 && newSize < originalSize
      ? Math.round(((originalSize - newSize) / originalSize) * 100)
      : 0;

    const previewUrl = URL.createObjectURL(finalBlob);
    MobileUtils.trackUrl(previewUrl);

    return {
      blob: finalBlob,
      originalSize,
      newSize,
      savingsPercent,
      retainedOriginal,
      isExplicitConversion,
      dimensionsUnchanged,
      width,
      height,
      previewUrl
    };
  }

  async function resizeImage(file, options = {}) {
    const dataUrl = await MobileUtils.readFileAsDataURL(file);
    const img = await MobileUtils.loadImageFromSrc(dataUrl);

    let targetWidth = options.width;
    let targetHeight = options.height;
    const maintainAspect = options.maintainAspect !== false;

    if (options.scalePercent) {
      const scale = options.scalePercent / 100;
      targetWidth = Math.max(1, Math.round(img.width * scale));
      targetHeight = Math.max(1, Math.round(img.height * scale));
    } else {
      targetWidth = parseInt(targetWidth, 10) || img.width;
      targetHeight = parseInt(targetHeight, 10) || img.height;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const format = options.format || file.type || 'image/png';
    if (format === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Image resize failed'));
          return;
        }
        const previewUrl = URL.createObjectURL(blob);
        MobileUtils.trackUrl(previewUrl);

        resolve({
          blob,
          width: targetWidth,
          height: targetHeight,
          size: blob.size,
          previewUrl
        });
      }, format, options.quality || 0.92);
    });
  }

  /**
   * Trace raster canvas into vector SVG <path> layers or wrap lossless PNG inside SVG.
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

    const buckets = new Map();
    const pixKeys = new Int32Array(tw * th);
    pixKeys.fill(-1);

    for (let i = 0; i < tw * th; i++) {
      const p = i * 4;
      if (data[p + 3] < 96) continue;
      const key = ((data[p] >> 4) << 8) | ((data[p + 1] >> 4) << 4) | (data[p + 2] >> 4);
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

    const paletteInfo = palette.map(([key, e]) => ({
      key,
      r: Math.round(e.sr / e.count),
      g: Math.round(e.sg / e.count),
      b: Math.round(e.sb / e.count)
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
   * Encode raster canvas as valid GIF89a image with adaptive 255-color palette, transparency & LZW compression.
   */
  function canvasToGifBlob(canvas) {
    const w = Math.max(1, canvas.width);
    const h = Math.max(1, canvas.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const totalPixels = w * h;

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

    pushStr('GIF89a');
    pushU16(w);
    pushU16(h);
    bytes.push(0xF7, 0x00, 0x00);
    for (let i = 0; i < palette.length; i++) bytes.push(palette[i]);

    if (hasTransparency) {
      bytes.push(0x21, 0xF9, 0x04, 0x01, 0x00, 0x00, transIndex, 0x00);
    }

    bytes.push(0x2C);
    pushU16(0);
    pushU16(0);
    pushU16(w);
    pushU16(h);
    bytes.push(0x00);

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

    for (let pos = 0; pos < lzwData.length; pos += 255) {
      const chunkLen = Math.min(255, lzwData.length - pos);
      bytes.push(chunkLen);
      for (let j = 0; j < chunkLen; j++) bytes.push(lzwData[pos + j]);
    }
    bytes.push(0x00, 0x3B);

    return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
  }

  async function convertImage(file, targetFormat = 'image/png', quality = 0.92, options = {}) {
    const dataUrl = await MobileUtils.readFileAsDataURL(file);
    const img = await MobileUtils.loadImageFromSrc(dataUrl);

    const w = Math.max(1, img.naturalWidth || img.width || 512);
    const h = Math.max(1, img.naturalHeight || img.height || 512);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    if (targetFormat === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }

    ctx.drawImage(img, 0, 0, w, h);

    const finishResult = (blob, ext) => {
      const previewUrl = URL.createObjectURL(blob);
      MobileUtils.trackUrl(previewUrl);
      const outputName = `${MobileUtils.getBaseName(file.name)}.${ext}`;
      return {
        blob,
        filename: outputName,
        size: blob.size,
        previewUrl
      };
    };

    if (targetFormat === 'image/svg+xml') {
      return finishResult(canvasToSvgBlob(canvas, options.svgMode || 'embed'), 'svg');
    }

    if (targetFormat === 'image/gif') {
      return finishResult(canvasToGifBlob(canvas), 'gif');
    }

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Image conversion failed'));
          return;
        }
        let ext = 'png';
        if (targetFormat === 'image/jpeg') ext = 'jpg';
        if (targetFormat === 'image/webp') ext = 'webp';
        resolve(finishResult(blob, ext));
      }, targetFormat, quality);
    });
  }

  return {
    compressImage,
    resizeImage,
    convertImage
  };
})();
