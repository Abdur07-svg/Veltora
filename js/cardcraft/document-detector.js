/**
 * CARDCRAFT Document Detector for Veltora PVC Card Maker
 * Intelligent in-browser detection of PAN, Aadhaar, and Voter ID cards.
 * Combines OpenCV edge-detection with fallback heuristic scanning.
 * 100% Client-side processing. Zero cloud calls.
 */
window.CardCraftDetector = (function () {
  'use strict';

  const CR80_ASPECT_RATIO = 85.60 / 53.98; // 1.58577

  function isOpenCVReady() {
    return typeof window.cv !== 'undefined' && typeof window.cv.Mat === 'function';
  }

  function getExpectedRegion(docType, pageHeight) {
    if (docType === 'voter') {
      // e-EPIC / Voter ID cards are located in the UPPER portion
      return {
        name: 'top',
        minY: Math.round(pageHeight * 0.02),
        maxY: Math.round(pageHeight * 0.52),
        idealCenterY: Math.round(pageHeight * 0.22)
      };
    } else if (docType === 'pan' || docType === 'aadhaar') {
      // e-PAN and e-Aadhaar cards are located in the LOWER portion
      return {
        name: 'bottom',
        minY: Math.round(pageHeight * 0.48),
        maxY: Math.round(pageHeight * 0.98),
        idealCenterY: Math.round(pageHeight * 0.76)
      };
    }

    return {
      name: 'full',
      minY: 0,
      maxY: pageHeight,
      idealCenterY: Math.round(pageHeight * 0.5)
    };
  }

  function hasCardContent(ctx, x, y, w, h) {
    if (!ctx) return false;
    try {
      const sampleW = Math.max(10, Math.min(80, Math.round(w * 0.4)));
      const sampleH = Math.max(10, Math.min(80, Math.round(h * 0.4)));
      const sx = Math.max(0, Math.round(x + w * 0.3));
      const sy = Math.max(0, Math.round(y + h * 0.3));
      const imgData = ctx.getImageData(sx, sy, sampleW, sampleH).data;
      let nonWhiteCount = 0;
      let sumLum = 0;
      const totalPixels = sampleW * sampleH;

      for (let i = 0; i < imgData.length; i += 4) {
        const r = imgData[i];
        const g = imgData[i + 1];
        const b = imgData[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        sumLum += lum;
        if (r < 235 || g < 235 || b < 235) {
          nonWhiteCount++;
        }
      }

      const meanLum = sumLum / totalPixels;
      let variance = 0;
      for (let i = 0; i < imgData.length; i += 4) {
        const lum = 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
        variance += (lum - meanLum) * (lum - meanLum);
      }
      variance /= totalPixels;
      const stdDev = Math.sqrt(variance);

      return nonWhiteCount > totalPixels * 0.08 || stdDev > 12;
    } catch (e) {
      return true;
    }
  }

  function applySafetyMargin(box, imgW, imgH, marginPx = 4) {
    const x = Math.max(0, box.x - marginPx);
    const y = Math.max(0, box.y - marginPx);
    const w = Math.min(imgW - x, box.width + marginPx * 2);
    const h = Math.min(imgH - y, box.height + marginPx * 2);
    return {
      x,
      y,
      width: w,
      height: h,
      label: box.label || 'Card'
    };
  }

  async function detectCard(sourceCanvas, docType = 'auto') {
    if (!sourceCanvas || sourceCanvas.width === 0 || sourceCanvas.height === 0) {
      return {
        success: false,
        boxes: [],
        confidence: 0,
        message: 'Empty or invalid canvas provided'
      };
    }

    const W = sourceCanvas.width;
    const H = sourceCanvas.height;

    const pageAspectRatio = W / H;
    const isAlreadyCardSized =
      Math.abs(pageAspectRatio - CR80_ASPECT_RATIO) < 0.10 ||
      Math.abs(1 / pageAspectRatio - CR80_ASPECT_RATIO) < 0.10;

    if (isAlreadyCardSized) {
      return {
        success: true,
        boxes: [{
          x: Math.round(W * 0.02),
          y: Math.round(H * 0.02),
          width: Math.round(W * 0.96),
          height: Math.round(H * 0.96),
          label: 'Single Card'
        }],
        confidence: 0.95,
        method: 'pre-cropped-card',
        message: 'Document already matches card aspect ratio. Selected full card area.'
      };
    }

    // Explicit single-card mode (used for Back Side uploads and single camera photos)
    if (docType === 'single') {
      const singlePhotoResult = runSinglePhysicalCardDetection(sourceCanvas);
      if (singlePhotoResult && singlePhotoResult.success) {
        return singlePhotoResult;
      }
    }

    // For Ayushman Bharat / PM-JAY PDFs & card exports, trim white margins cleanly or detect A4 cutouts
    if (docType === 'ayushman') {
      const ayushmanResult = runHeuristicDetection(sourceCanvas, 'ayushman');
      if (ayushmanResult && ayushmanResult.success && ayushmanResult.boxes && ayushmanResult.boxes.length > 0) {
        return ayushmanResult;
      }
    }

    // For known Indian ID sheet formats (PAN, Voter e-EPIC, Aadhaar), check sheet layout first;
    // if input is a camera photo of a single physical card, fall back cleanly to single-card detection
    if (docType === 'pan' || docType === 'voter' || docType === 'aadhaar') {
      const layoutResult = runHeuristicDetection(sourceCanvas, docType);
      if (layoutResult && layoutResult.success && layoutResult.boxes && layoutResult.boxes.length > 0) {
        return layoutResult;
      }
    }

    // Try OpenCV edge detection for generic / auto / tilted card scans
    if (isOpenCVReady()) {
      try {
        const cvResult = runOpenCVDetection(sourceCanvas, docType);
        if (cvResult && cvResult.success) {
          if (cvResult.boxes.length >= 2) {
            cvResult.boxes = cvResult.boxes.map(b => applySafetyMargin(b, W, H, 2));
            return cvResult;
          }

          const heuristic = runHeuristicDetection(sourceCanvas, docType);
          if (heuristic && heuristic.success && heuristic.boxes.length >= 2) {
            return heuristic;
          }

          const b1 = cvResult.boxes[0];
          b1.label = 'Front Side';
          cvResult.boxes = [applySafetyMargin(b1, W, H, 2)];
          return cvResult;
        }
      } catch (err) {
        console.warn('OpenCV detection encountered an error, falling back to heuristic engine:', err);
      }
    }

    // Single physical card camera-photo fallback before generic center crop
    const singleFallback = runSinglePhysicalCardDetection(sourceCanvas);
    if (singleFallback && singleFallback.success) {
      return singleFallback;
    }

    // Run heuristic border & region detection
    const heuristicResult = runHeuristicDetection(sourceCanvas, docType);
    if (heuristicResult && heuristicResult.success) {
      return heuristicResult;
    }

    // Fallback: full page search if specific region had no result
    const fullPageResult = runHeuristicDetection(sourceCanvas, 'auto');
    if (fullPageResult && fullPageResult.boxes.length > 0) {
      return fullPageResult;
    }

    return heuristicResult;
  }

  function runOpenCVDetection(canvas, docType) {
    const W = canvas.width;
    const H = canvas.height;
    const totalArea = W * H;
    const expectedRegion = getExpectedRegion(docType, H);

    const maxDim = 1200;
    const scale = Math.min(1.0, maxDim / Math.max(W, H));
    const sw = Math.round(W * scale);
    const sh = Math.round(H * scale);

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = sw;
    tempCanvas.height = sh;
    const tCtx = tempCanvas.getContext('2d');
    tCtx.drawImage(canvas, 0, 0, sw, sh);

    const cv = window.cv;
    let src = cv.imread(tempCanvas);
    let gray = new cv.Mat();
    let blur = new cv.Mat();
    let edges = new cv.Mat();
    let dilated = new cv.Mat();
    let contours = new cv.MatVector();
    let hierarchy = new cv.Mat();

    try {
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY, 0);
      cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0, 0, cv.BORDER_DEFAULT);
      cv.Canny(blur, edges, 50, 150);

      let kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5));
      cv.dilate(edges, dilated, kernel);
      kernel.delete();

      cv.findContours(dilated, contours, hierarchy, cv.RETR_TREE, cv.CHAIN_APPROX_SIMPLE);

      const candidateBoxes = [];

      for (let i = 0; i < contours.size(); ++i) {
        let cnt = contours.get(i);
        let area = cv.contourArea(cnt);

        if (area < totalArea * scale * scale * 0.025 || area > totalArea * scale * scale * 0.8) {
          cnt.delete();
          continue;
        }

        let rect = cv.boundingRect(cnt);
        let rw = rect.width / scale;
        let rh = rect.height / scale;
        let rx = rect.x / scale;
        let ry = rect.y / scale;
        let ar = rw / rh;

        const arDiff = Math.abs(ar - CR80_ASPECT_RATIO);
        if (arDiff < 0.38 && rw > W * 0.22) {
          let score = 1.0 - arDiff;

          if (expectedRegion.name === 'top') {
            if (ry >= expectedRegion.minY && (ry + rh) <= expectedRegion.maxY + H * 0.08) {
              score += 0.5;
            } else {
              score -= 0.4;
            }
          } else if (expectedRegion.name === 'bottom') {
            if (ry >= expectedRegion.minY - H * 0.08) {
              score += 0.5;
            } else {
              score -= 0.4;
            }
          }

          // Verify candidate actually has non-blank card content
          if (hasCardContent(tCtx, rect.x, rect.y, rect.width, rect.height)) {
            candidateBoxes.push({
              x: Math.round(rx),
              y: Math.round(ry),
              width: Math.round(rw),
              height: Math.round(rh),
              score: score,
              label: 'Detected Card'
            });
          }
        }
        cnt.delete();
      }

      candidateBoxes.sort((a, b) => b.score - a.score);

      if (candidateBoxes.length > 0 && candidateBoxes[0].score >= 0.70) {
        const best = candidateBoxes[0];

        if ((docType === 'pan' || docType === 'aadhaar' || docType === 'voter') && candidateBoxes.length >= 2) {
          const second = candidateBoxes[1];
          const isSideBySide = Math.abs(best.y - second.y) < H * 0.12 &&
                               Math.abs(best.x - second.x) > best.width * 0.70 &&
                               Math.abs(best.width - second.width) < best.width * 0.35 &&
                               Math.abs(best.height - second.height) < best.height * 0.35 &&
                               second.score >= 0.70;
          if (isSideBySide) {
            const leftCard = best.x < second.x ? best : second;
            const rightCard = best.x < second.x ? second : best;
            leftCard.label = 'Front Side';
            rightCard.label = 'Back Side';
            return {
              success: true,
              boxes: [leftCard, rightCard],
              confidence: 0.94,
              method: `opencv-dual-${expectedRegion.name}`,
              message: `Detected both Front and Back card boundaries in ${expectedRegion.name.toUpperCase()} region.`
            };
          }
        }

        return {
          success: true,
          boxes: [best],
          confidence: Math.min(0.96, best.score),
          method: `opencv-${expectedRegion.name}`,
          message: `Card boundary identified in expected ${expectedRegion.name.toUpperCase()} region.`
        };
      }
    } finally {
      src.delete();
      gray.delete();
      blur.delete();
      edges.delete();
      dilated.delete();
      contours.delete();
      hierarchy.delete();
    }

    return null;
  }

  function findPanColoredCard(data, W, H, y0, y1, x0, x1) {
    const subH = y1 - y0;
    const subW = x1 - x0;
    if (subH < 20 || subW < 30) return null;

    const rowMeans = new Float32Array(subH);
    const mask = new Uint8Array(subH * subW);

    for (let dy = 0; dy < subH; dy++) {
      const y = y0 + dy;
      let count = 0;
      const rowOffset = dy * subW;
      for (let dx = 0; dx < subW; dx++) {
        const idx = (y * W + (x0 + dx)) * 4;
        const r = data[idx], g = data[idx + 1], b = data[idx + 2];
        const mean = (r + g + b) / 3;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        if (mean < 245 && sat > 12) {
          mask[rowOffset + dx] = 1;
          count++;
        }
      }
      rowMeans[dy] = count / subW;
    }

    // Group contiguous dense card rows (>= 30% coverage) & pick the tallest card cluster
    const segments = [];
    let inSeg = false;
    let segStart = 0;
    for (let dy = 0; dy < subH; dy++) {
      if (rowMeans[dy] > 0.30 && !inSeg) {
        inSeg = true;
        segStart = dy;
      } else if (rowMeans[dy] <= 0.30 && inSeg) {
        inSeg = false;
        segments.push([segStart, dy - 1]);
      }
    }
    if (inSeg) segments.push([segStart, subH - 1]);

    const cardSegs = segments.filter(s => (s[1] - s[0] + 1) >= H * 0.10);
    if (cardSegs.length === 0) return null;
    cardSegs.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
    const [top, bot] = cardSegs[0];
    const bandH = bot - top + 1;

    const minColPixels = bandH * 0.35;
    let left = -1, right = -1;
    for (let dx = 0; dx < subW; dx++) {
      let colCount = 0;
      for (let dy = top; dy <= bot; dy++) {
        if (mask[dy * subW + dx]) colCount++;
      }
      if (colCount > minColPixels) {
        if (left === -1) left = dx;
        right = dx;
      }
    }
    if (left === -1 || right - left < 30) return null;

    return {
      x: x0 + left,
      y: y0 + top,
      width: right - left + 1,
      height: bandH
    };
  }

  function findVoterRectCard(data, W, H, y0, y1, x0, x1) {
    const subH = y1 - y0;
    const subW = x1 - x0;
    if (subH < 20 || subW < 30) return null;

    // Estimate local bright paper luminance (85th percentile on strided samples)
    const samples = [];
    for (let dy = 0; dy < subH; dy += 2) {
      const y = y0 + dy;
      for (let dx = 0; dx < subW; dx += 3) {
        const idx = (y * W + (x0 + dx)) * 4;
        samples.push(0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]);
      }
    }
    if (samples.length === 0) return null;
    samples.sort((a, b) => a - b);
    const paperLum = samples[Math.floor(samples.length * 0.85)] || 250;
    const darkThr = paperLum * 0.68;

    const dark = new Uint8Array(subH * subW);
    const candRows = [];
    for (let dy = 0; dy < subH; dy++) {
      const y = y0 + dy;
      let darkCount = 0;
      const rowOffset = dy * subW;
      for (let dx = 0; dx < subW; dx++) {
        const idx = (y * W + (x0 + dx)) * 4;
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        if (lum < darkThr) {
          dark[rowOffset + dx] = 1;
          darkCount++;
        }
      }
      if (darkCount > subW * 0.40) {
        candRows.push(dy);
      }
    }
    if (candRows.length < 2) return null;

    let bestBox = null;
    let bestScore = -1;

    for (let c = 0; c < candRows.length; c++) {
      const top = candRows[c];
      if (top > subH * 0.65) break;
      const bandBot = Math.min(subH, top + Math.round(H * 0.24));
      const bandH = bandBot - top;
      if (bandH < Math.round(H * 0.12)) continue;

      let left = -1, right = -1;
      for (let dx = 0; dx < subW; dx++) {
        let colDark = 0;
        for (let dy = top; dy < bandBot; dy++) {
          if (dark[dy * subW + dx]) colDark++;
        }
        if (colDark > bandH * 0.40) {
          if (left === -1) left = dx;
          right = dx;
        }
      }
      if (left === -1) continue;

      const width = right - left + 1;
      if (width < W * 0.28 || width > W * 0.47) continue;

      const targetH = Math.round(width / CR80_ASPECT_RATIO);
      const localRowDark = new Float32Array(subH);
      for (let dy = top; dy < subH; dy++) {
        let cnt = 0;
        const off = dy * subW;
        for (let dx = left; dx <= right; dx++) {
          if (dark[off + dx]) cnt++;
        }
        localRowDark[dy] = cnt / width;
      }
      if (localRowDark[top] < 0.55) continue;

      const botStart = top + Math.round(targetH * 0.85);
      const botEnd = Math.min(subH - 1, top + Math.round(targetH * 1.15));
      let bestBot = -1;
      let bestDiff = Infinity;
      for (let r = botStart; r <= botEnd; r++) {
        if (localRowDark[r] > 0.50) {
          const diff = Math.abs((r - top + 1) - targetH);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestBot = r;
          }
        }
      }
      if (bestBot === -1) continue;

      let leftHits = 0, rightHits = 0;
      const sideH = bestBot - top + 1;
      for (let dy = top; dy <= bestBot; dy++) {
        const rOff = dy * subW;
        if (dark[rOff + left] || (left > 0 && dark[rOff + left - 1]) || (left + 1 < subW && dark[rOff + left + 1])) leftHits++;
        if (dark[rOff + right] || (right > 0 && dark[rOff + right - 1]) || (right + 1 < subW && dark[rOff + right + 1])) rightHits++;
      }
      const leftSpan = leftHits / sideH;
      const rightSpan = rightHits / sideH;
      if (leftSpan < 0.50 || rightSpan < 0.50) continue;

      const score = localRowDark[top] + localRowDark[bestBot] + leftSpan + rightSpan - Math.abs(width / sideH - CR80_ASPECT_RATIO);
      if (score > bestScore) {
        bestScore = score;
        bestBox = {
          x: x0 + left,
          y: y0 + top,
          width,
          height: Math.abs(sideH - targetH) <= 6 ? targetH : sideH
        };
      }
    }

    return bestBox;
  }

  function findAadhaarDarkestCol(data, W, vy0, vy1, cx0, cx1) {
    let bestX = Math.round((cx0 + cx1) / 2);
    let bestMean = Infinity;
    const rows = Math.max(1, vy1 - vy0);
    for (let x = cx0; x < cx1; x++) {
      let sum = 0;
      for (let y = vy0; y < vy1; y++) {
        const idx = (y * W + x) * 4;
        sum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }
      const mean = sum / rows;
      if (mean < bestMean) {
        bestMean = mean;
        bestX = x;
      }
    }
    return { x: bestX, mean: bestMean };
  }

  function findAadhaarThinCutY(data, W, H, cy0, cy1, x0, x1) {
    const gap = Math.max(2, Math.round(H * 0.004));
    const pad = gap + 1;
    const yStart = Math.max(0, cy0 - pad);
    const yEnd = Math.min(H, cy1 + pad);
    const len = yEnd - yStart;
    if (len < pad * 2 + 2 || x1 <= x0) return Math.round((cy0 + cy1) / 2);

    const rowMeans = new Float32Array(len);
    const span = x1 - x0;
    for (let k = 0; k < len; k++) {
      const y = yStart + k;
      let sum = 0;
      for (let x = x0; x < x1; x += 2) {
        const idx = (y * W + x) * 4;
        sum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }
      rowMeans[k] = sum / Math.max(1, Math.ceil(span / 2));
    }

    let bestScore = -Infinity;
    let bestY = Math.round((cy0 + cy1) / 2);
    for (let k = pad; k < len - pad; k++) {
      const score = Math.min(rowMeans[k - gap], rowMeans[k + gap]) - rowMeans[k];
      if (score > bestScore) {
        bestScore = score;
        bestY = yStart + k;
      }
    }
    return bestY;
  }

  function clampBox(x, y, w, h, W, H, label) {
    const cx = Math.max(0, Math.min(W - 20, Math.round(x)));
    const cy = Math.max(0, Math.min(H - 20, Math.round(y)));
    const cw = Math.max(20, Math.min(W - cx, Math.round(w)));
    const ch = Math.max(20, Math.min(H - cy, Math.round(h)));
    return { x: cx, y: cy, width: cw, height: ch, label };
  }

  function isLikelyWhitePrintableSheet(data, W, H) {
    if (!data) return false;
    const yEnd = Math.max(20, Math.round(H * 0.55));
    const stepX = Math.max(2, Math.round(W / 80));
    const stepY = Math.max(2, Math.round(H / 80));
    let total = 0;
    let bright = 0;
    for (let y = Math.round(H * 0.04); y < yEnd; y += stepY) {
      for (let x = Math.round(W * 0.04); x < Math.round(W * 0.96); x += stepX) {
        const idx = (y * W + x) * 4;
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        total++;
        if (lum >= 195) bright++;
      }
    }
    return total > 0 && (bright / total) >= 0.40;
  }

  function runSinglePhysicalCardDetection(sourceCanvas) {
    if (!sourceCanvas || !sourceCanvas.width || !sourceCanvas.height) return null;
    const W0 = sourceCanvas.width;
    const H0 = sourceCanvas.height;
    const maxDim = 240;
    const scale = Math.min(1.0, maxDim / Math.max(W0, H0));
    const W = Math.max(40, Math.round(W0 * scale));
    const H = Math.max(40, Math.round(H0 * scale));

    let imgData;
    try {
      const tmp = document.createElement('canvas');
      tmp.width = W;
      tmp.height = H;
      const tCtx = tmp.getContext('2d');
      tCtx.drawImage(sourceCanvas, 0, 0, W, H);
      imgData = tCtx.getImageData(0, 0, W, H).data;
    } catch (e) {
      return null;
    }

    const total = W * H;
    const eh = new Float32Array(total);
    const ev = new Float32Array(total);
    const d = 2;

    for (let y = d; y < H - d; y++) {
      const yUp = (y - d) * W;
      const yDn = (y + d) * W;
      const rowOff = y * W;
      for (let x = 0; x < W; x++) {
        const i1 = (yUp + x) * 4;
        const i2 = (yDn + x) * 4;
        const maxDiff = Math.max(
          Math.abs(imgData[i1] - imgData[i2]),
          Math.abs(imgData[i1 + 1] - imgData[i2 + 1]),
          Math.abs(imgData[i1 + 2] - imgData[i2 + 2])
        );
        const val = (maxDiff - 6) / 14;
        eh[rowOff + x] = val <= 0 ? 0 : (val >= 1 ? 1 : val);
      }
    }

    for (let y = 0; y < H; y++) {
      const rowOff = y * W;
      for (let x = d; x < W - d; x++) {
        const i1 = (rowOff + (x - d)) * 4;
        const i2 = (rowOff + (x + d)) * 4;
        const maxDiff = Math.max(
          Math.abs(imgData[i1] - imgData[i2]),
          Math.abs(imgData[i1 + 1] - imgData[i2 + 1]),
          Math.abs(imgData[i1 + 2] - imgData[i2 + 2])
        );
        const val = (maxDiff - 6) / 14;
        ev[rowOff + x] = val <= 0 ? 0 : (val >= 1 ? 1 : val);
      }
    }

    // +/- 1px tolerance band + prefix sums for O(1) perimeter coverage
    const W1 = W + 1;
    const pehb = new Float32Array(H * W1);
    const pevb = new Float32Array((H + 1) * W);

    for (let y = 0; y < H; y++) {
      const yPrev = y > 0 ? (y - 1) * W : y * W;
      const yCurr = y * W;
      const yNext = y < H - 1 ? (y + 1) * W : y * W;
      const pOff = y * W1;
      let run = 0;
      for (let x = 0; x < W; x++) {
        const v = Math.max(eh[yPrev + x], eh[yCurr + x], eh[yNext + x]);
        run += v;
        pehb[pOff + x + 1] = run;
      }
    }

    for (let x = 0; x < W; x++) {
      const xPrev = x > 0 ? x - 1 : x;
      const xNext = x < W - 1 ? x + 1 : x;
      let run = 0;
      for (let y = 0; y < H; y++) {
        const rowOff = y * W;
        const v = Math.max(ev[rowOff + xPrev], ev[rowOff + x], ev[rowOff + xNext]);
        run += v;
        pevb[(y + 1) * W + x] = run;
      }
    }

    let bestScore = -1;
    let bestBox = null;
    const step = Math.max(2, Math.round(Math.min(W, H) * 0.01));

    for (let k = 0; k < 26; k++) {
      const wFrac = 0.42 + (0.94 - 0.42) * (k / 25);
      const cw = Math.round(W * wFrac);
      const ch = Math.round(cw / CR80_ASPECT_RATIO);
      if (ch >= H - 4 || cw >= W - 4) continue;

      const mx = Math.max(2, Math.round(cw * 0.06));
      const my = Math.max(2, Math.round(ch * 0.06));
      const xSpan = Math.max(1, cw - 2 * mx);
      const ySpan = Math.max(1, ch - 2 * my);
      const areaPrior = Math.pow(cw / W, 0.15);

      for (let y = 2; y < H - ch - 2; y += step) {
        const topOff = y * W1;
        const botOff = (y + ch) * W1;
        const vTopOff = (y + my) * W;
        const vBotOff = (y + ch - my) * W;

        for (let x = 2; x < W - cw - 2; x += step) {
          const topCov = (pehb[topOff + x + cw - mx] - pehb[topOff + x + mx]) / xSpan;
          const botCov = (pehb[botOff + x + cw - mx] - pehb[botOff + x + mx]) / xSpan;
          const leftCov = (pevb[vBotOff + x] - pevb[vTopOff + x]) / ySpan;
          const rightCov = (pevb[vBotOff + x + cw] - pevb[vTopOff + x + cw]) / ySpan;

          const minCov = Math.min(topCov, botCov, leftCov, rightCov);
          const meanCov = (topCov + botCov + leftCov + rightCov) * 0.25;
          const score = (meanCov * 0.55 + minCov * 1.45) * areaPrior;
          if (score > bestScore) {
            bestScore = score;
            bestBox = { x, y, width: cw, height: ch };
          }
        }
      }
    }

    if (!bestBox || bestScore < 0.72) {
      return null;
    }

    return {
      success: true,
      boxes: [
        clampBox(
          bestBox.x / scale,
          bestBox.y / scale,
          bestBox.width / scale,
          bestBox.height / scale,
          W0,
          H0,
          'Single Card (Front Side)'
        )
      ],
      confidence: Math.min(0.96, bestScore / 2.0),
      method: 'single-physical-card-edge-detected',
      message: 'Detected single physical PVC card boundaries.'
    };
  }

  function runHeuristicDetection(canvas, docType) {
    const W = canvas.width;
    const H = canvas.height;
    const ctx = canvas.getContext('2d');
    let fullData = null;
    try {
      fullData = ctx.getImageData(0, 0, W, H).data;
    } catch (e) {
      fullData = null;
    }

    const isWhiteSheet = isLikelyWhitePrintableSheet(fullData, W, H);

    if (docType === 'pan') {
      // e-PAN sheet: Cyan Front & Back cards live side-by-side in the LOWER section (0.62*H .. 0.995*H)
      const y0 = Math.round(H * 0.62);
      const y1 = Math.round(H * 0.995);
      const detectedFront = fullData ? findPanColoredCard(fullData, W, H, y0, y1, Math.round(W * 0.02), Math.round(W * 0.50)) : null;
      const detectedBack = fullData ? findPanColoredCard(fullData, W, H, y0, y1, Math.round(W * 0.51), Math.round(W * 0.98)) : null;

      if (detectedFront && detectedBack && detectedFront.width <= W * 0.47 && detectedBack.width <= W * 0.47 &&
          Math.abs(detectedFront.y - detectedBack.y) <= H * 0.06 &&
          Math.abs(detectedFront.height - detectedBack.height) <= H * 0.06) {
        const commonTop = Math.min(detectedFront.y, detectedBack.y);
        const commonBot = Math.max(detectedFront.y + detectedFront.height, detectedBack.y + detectedBack.height);
        const centerY = (commonTop + commonBot) / 2;
        const boxW = Math.round((detectedFront.width + detectedBack.width) / 2) + 4;
        const boxH = Math.round(boxW / CR80_ASPECT_RATIO);
        const fCx = detectedFront.x + detectedFront.width / 2;
        const bCx = detectedBack.x + detectedBack.width / 2;

        return {
          success: true,
          boxes: [
            clampBox(fCx - boxW / 2, centerY - boxH / 2, boxW, boxH, W, H, 'Front Side (Bottom Left)'),
            clampBox(bCx - boxW / 2, centerY - boxH / 2, boxW, boxH, W, H, 'Back Side (Bottom Right)')
          ],
          confidence: 0.96,
          method: 'pan-bottom-dual-detected',
          message: 'Detected both Front & Back e-PAN cards at exact CR80 bounds.'
        };
      }

      if (detectedFront && isWhiteSheet && detectedFront.width <= W * 0.47) {
        const bw = detectedFront.width + 4;
        const bh = Math.round(bw / CR80_ASPECT_RATIO);
        const fCx = detectedFront.x + detectedFront.width / 2;
        const fCy = detectedFront.y + detectedFront.height / 2;
        return {
          success: true,
          boxes: [clampBox(fCx - bw / 2, fCy - bh / 2, bw, bh, W, H, 'PAN Card (Front Side)')],
          confidence: 0.92,
          method: 'pan-front-detected',
          message: 'Detected e-PAN card boundary.'
        };
      }

      // Secondary check for rectangular blue/dark-framed PAN sheets (e.g. Sample PAN / bordered sheets)
      if (fullData && isWhiteSheet) {
        const recFront = findVoterRectCard(fullData, W, H, y0, y1, Math.round(W * 0.01), Math.round(W * 0.495));
        const recBack = findVoterRectCard(fullData, W, H, y0, y1, Math.round(W * 0.505), Math.round(W * 0.99));
        if (recFront && recBack) {
          return {
            success: true,
            boxes: [
              clampBox(recFront.x, recFront.y, recFront.width, recFront.height, W, H, 'Front Side (Bottom Left)'),
              clampBox(recBack.x, recBack.y, recBack.width, recBack.height, W, H, 'Back Side (Bottom Right)')
            ],
            confidence: 0.93,
            method: 'pan-bottom-dual-rect-detected',
            message: 'Detected both Front & Back PAN card frames.'
          };
        }
      }

      // Check for single physical PAN card photo (e.g. phone camera photo on desk/keyboard)
      const singlePanPhoto = runSinglePhysicalCardDetection(canvas);
      if (singlePanPhoto && !isWhiteSheet) {
        return singlePanPhoto;
      }

      if (isWhiteSheet) {
        // Calibrated fallback matching full e-PAN sheet layout (works for B&W scanned sheets)
        const cardW = Math.round(W * 0.422);
        const cardH = Math.round(cardW / CR80_ASPECT_RATIO);
        const cardY = Math.min(H - cardH - 4, Math.round(H * 0.785));
        const frontX = Math.round(W * 0.086);
        const backX = Math.round(W * 0.522);
        const hasBack = hasCardContent(ctx, backX, cardY, cardW, cardH);

        if (hasBack) {
          return {
            success: true,
            boxes: [
              clampBox(frontX, cardY, cardW, cardH, W, H, 'Front Side (Bottom Left)'),
              clampBox(backX, cardY, cardW, cardH, W, H, 'Back Side (Bottom Right)')
            ],
            confidence: 0.90,
            method: 'pan-bottom-dual-calibrated',
            message: 'Both Front & Back e-PAN card boundaries selected.'
          };
        }
      }

      if (singlePanPhoto) {
        return singlePanPhoto;
      }
    }

    if (docType === 'voter') {
      // e-EPIC Voter Card sheet: Closed rectangular Front & Back cards in UPPER portion (0.02*H .. 0.40*H)
      const y0 = Math.round(H * 0.02);
      const y1 = Math.round(H * 0.40);
      const detectedFront = fullData ? findVoterRectCard(fullData, W, H, y0, y1, Math.round(W * 0.01), Math.round(W * 0.495)) : null;
      const detectedBack = fullData ? findVoterRectCard(fullData, W, H, y0, y1, Math.round(W * 0.515), Math.round(W * 0.99)) : null;

      if (detectedFront && detectedBack) {
        return {
          success: true,
          boxes: [
            clampBox(detectedFront.x, detectedFront.y, detectedFront.width, detectedFront.height, W, H, 'Front Side (Top Left)'),
            clampBox(detectedBack.x, detectedBack.y, detectedBack.width, detectedBack.height, W, H, 'Back Side (Top Right)')
          ],
          confidence: 0.97,
          method: 'voter-top-dual-detected',
          message: 'Detected exact Front & Back e-EPIC card frames.'
        };
      }

      if (detectedFront && isWhiteSheet) {
        return {
          success: true,
          boxes: [clampBox(detectedFront.x, detectedFront.y, detectedFront.width, detectedFront.height, W, H, 'Front Side (Top Left)')],
          confidence: 0.92,
          method: 'voter-top-single-detected',
          message: 'Detected e-EPIC Front card frame.'
        };
      }

      // Check for single physical Voter ID card photo (e.g. phone photo on desk)
      const singleVoterPhoto = runSinglePhysicalCardDetection(canvas);
      if (singleVoterPhoto && !isWhiteSheet) {
        return singleVoterPhoto;
      }

      if (isWhiteSheet) {
        const cardW = Math.round(W * 0.413);
        const cardH = Math.round(cardW / CR80_ASPECT_RATIO);
        const cardY = Math.round(H * 0.112);
        const frontX = Math.round(W * 0.052);
        const backX = Math.round(W * 0.546);

        if (hasCardContent(ctx, backX, cardY, cardW, cardH)) {
          return {
            success: true,
            boxes: [
              clampBox(frontX, cardY, cardW, cardH, W, H, 'Front Side (Top Left)'),
              clampBox(backX, cardY, cardW, cardH, W, H, 'Back Side (Top Right)')
            ],
            confidence: 0.90,
            method: 'voter-top-dual-calibrated',
            message: 'e-EPIC Voter Card Front & Back selected.'
          };
        }
      }

      if (singleVoterPhoto) {
        return singleVoterPhoto;
      }
    }

    if (docType === 'aadhaar') {
      // Aadhaar: LOWER portion bounded by vertical outer/center frame lines & horizontal -✂- cut line
      if (fullData) {
        const vy0 = Math.round(H * 0.68);
        const vy1 = Math.round(H * 0.84);
        const leftCol = findAadhaarDarkestCol(fullData, W, vy0, vy1, Math.round(W * 0.02), Math.round(W * 0.14));
        const midCol = findAadhaarDarkestCol(fullData, W, vy0, vy1, Math.round(W * 0.43), Math.round(W * 0.57));
        const rightCol = findAadhaarDarkestCol(fullData, W, vy0, vy1, Math.round(W * 0.86), Math.round(W * 0.98));

        // Verify ALL THREE vertical borders (outer left, center fold, outer right) exist compared to interior
        const xInStart = Math.min(W - 1, leftCol.x + Math.max(8, Math.round(W * 0.02)));
        const xInEnd = Math.max(xInStart + 1, rightCol.x - Math.max(8, Math.round(W * 0.02)));
        const interiorSamples = [];
        for (let x = xInStart; x < xInEnd; x += 4) {
          let s = 0;
          for (let y = vy0; y < vy1; y += 2) {
            const idx = (y * W + x) * 4;
            s += 0.299 * fullData[idx] + 0.587 * fullData[idx + 1] + 0.114 * fullData[idx + 2];
          }
          interiorSamples.push(s / Math.max(1, Math.ceil((vy1 - vy0) / 2)));
        }
        interiorSamples.sort((a, b) => a - b);
        const interiorMedian = interiorSamples[Math.floor(interiorSamples.length * 0.5)] || 220;
        const hasFrame = (interiorMedian - leftCol.mean > 20) &&
                         (interiorMedian - midCol.mean > 15) &&
                         (interiorMedian - rightCol.mean > 20);

        const fw = (midCol.x - 2) - (leftCol.x + 2);
        const bw = (rightCol.x - 2) - (midCol.x + 2);

        if (hasFrame && fw > W * 0.30 && bw > W * 0.30) {
          const cy0 = Math.round(H * 0.60);
          const cy1 = Math.round(H * 0.69);
          const xPad = Math.max(8, Math.round(W * 0.015));
          const cutYFront = findAadhaarThinCutY(fullData, W, H, cy0, cy1, leftCol.x + xPad, midCol.x - xPad);
          let cutYBack = findAadhaarThinCutY(fullData, W, H, cy0, cy1, midCol.x + xPad, rightCol.x - xPad);
          if (Math.abs(cutYBack - cutYFront) > H * 0.025) {
            cutYBack = cutYFront;
          }

          const commonH = Math.max(Math.round(fw / CR80_ASPECT_RATIO), Math.round(bw / CR80_ASPECT_RATIO));
          const fy = Math.min(H - commonH - 2, cutYFront);
          const by = Math.min(H - commonH - 2, cutYBack);

          return {
            success: true,
            boxes: [
              clampBox(leftCol.x + 2, fy, fw, commonH, W, H, 'Front Side (Bottom Left)'),
              clampBox(midCol.x + 2, by, bw, commonH, W, H, 'Back Side (Bottom Right)')
            ],
            confidence: 0.96,
            method: 'aadhaar-bottom-dual-detected',
            message: 'Detected both Front & Back Aadhaar cutouts along frame & scissor lines.'
          };
        }

        // Secondary Aadhaar detector for rectangular/bordered cards without full-page vertical borders (e.g. Sample Aadhaar)
        const recFront = findVoterRectCard(fullData, W, H, Math.round(H * 0.64), Math.round(H * 0.98), Math.round(W * 0.01), Math.round(W * 0.495));
        const recBack = findVoterRectCard(fullData, W, H, Math.round(H * 0.64), Math.round(H * 0.98), Math.round(W * 0.505), Math.round(W * 0.99));
        if (recFront && recBack) {
          return {
            success: true,
            boxes: [
              clampBox(recFront.x, recFront.y, recFront.width, recFront.height, W, H, 'Front Side (Bottom Left)'),
              clampBox(recBack.x, recBack.y, recBack.width, recBack.height, W, H, 'Back Side (Bottom Right)')
            ],
            confidence: 0.92,
            method: 'aadhaar-bottom-dual-rect-detected',
            message: 'Detected both Front & Back Aadhaar card boundaries.'
          };
        }
      }

      // Check for single physical Aadhaar card photo
      const singleAadhaarPhoto = runSinglePhysicalCardDetection(canvas);
      if (singleAadhaarPhoto && !isWhiteSheet) {
        return singleAadhaarPhoto;
      }

      if (isWhiteSheet) {
        const cardW = Math.round(W * 0.438);
        const cardH = Math.round(cardW / CR80_ASPECT_RATIO);
        const cardY = Math.min(H - cardH - 4, Math.round(H * 0.655));
        const frontX = Math.round(W * 0.056);
        const backX = Math.round(W * 0.503);

        if (hasCardContent(ctx, backX, cardY, cardW, cardH)) {
          return {
            success: true,
            boxes: [
              clampBox(frontX, cardY, cardW, cardH, W, H, 'Front Side (Bottom Left)'),
              clampBox(backX, cardY, cardW, cardH, W, H, 'Back Side (Bottom Right)')
            ],
            confidence: 0.90,
            method: 'aadhaar-bottom-dual-calibrated',
            message: 'Both Front & Back Aadhaar card boundaries selected.'
          };
        }
      }

      if (singleAadhaarPhoto) {
        return singleAadhaarPhoto;
      }
    }

    if (docType === 'ayushman') {
      const ratio = W / H;

      // Case 1: Full-bleed or thinly margined landscape Ayushman Card page (e.g. 2-page PM-JAY / MMSBY PDF)
      if (ratio >= 1.25 && ratio <= 2.45) {
        let trimX0 = 0, trimY0 = 0, trimX1 = W - 1, trimY1 = H - 1;
        if (fullData) {
          const isContentPixel = (idx) => {
            const r = fullData[idx], g = fullData[idx + 1], b = fullData[idx + 2];
            return r < 245 || g < 245 || b < 245;
          };

          const rowThreshold = Math.max(8, Math.round(W * 0.03));
          for (let y = 0; y < Math.round(H * 0.25); y++) {
            let cnt = 0;
            for (let x = 0; x < W; x += 2) {
              if (isContentPixel((y * W + x) * 4)) cnt += 2;
            }
            if (cnt >= rowThreshold) { trimY0 = y; break; }
          }
          for (let y = H - 1; y >= Math.round(H * 0.75); y--) {
            let cnt = 0;
            for (let x = 0; x < W; x += 2) {
              if (isContentPixel((y * W + x) * 4)) cnt += 2;
            }
            if (cnt >= rowThreshold) { trimY1 = y; break; }
          }

          const colThreshold = Math.max(6, Math.round(H * 0.03));
          for (let x = 0; x < Math.round(W * 0.25); x++) {
            let cnt = 0;
            for (let y = trimY0; y <= trimY1; y += 2) {
              if (isContentPixel((y * W + x) * 4)) cnt += 2;
            }
            if (cnt >= colThreshold) { trimX0 = x; break; }
          }
          for (let x = W - 1; x >= Math.round(W * 0.75); x--) {
            let cnt = 0;
            for (let y = trimY0; y <= trimY1; y += 2) {
              if (isContentPixel((y * W + x) * 4)) cnt += 2;
            }
            if (cnt >= colThreshold) { trimX1 = x; break; }
          }
        }

        const trimW = trimX1 - trimX0 + 1;
        const trimH = trimY1 - trimY0 + 1;
        if (trimW >= W * 0.65 && trimH >= H * 0.60) {
          const padX = trimX0 > 2 ? 2 : 0;
          const padY = trimY0 > 2 ? 2 : 0;
          return {
            success: true,
            boxes: [
              clampBox(trimX0 - padX, trimY0 - padY, trimW + padX * 2, trimH + padY * 2, W, H, 'Ayushman Card')
            ],
            confidence: 0.97,
            method: 'ayushman-card-page-detected',
            message: 'Detected full Ayushman Card boundaries with clean margin trim.'
          };
        }
      }

      // Case 2: A4 / portrait sheet containing Front & Back cards (side-by-side or stacked)
      if (fullData && isWhiteSheet) {
        const leftCard = findPanColoredCard(fullData, W, H, Math.round(H * 0.04), Math.round(H * 0.96), Math.round(W * 0.02), Math.round(W * 0.50));
        const rightCard = findVoterRectCard(fullData, W, H, Math.round(H * 0.04), Math.round(H * 0.96), Math.round(W * 0.50), Math.round(W * 0.98)) ||
                          findPanColoredCard(fullData, W, H, Math.round(H * 0.04), Math.round(H * 0.96), Math.round(W * 0.50), Math.round(W * 0.98));

        if (leftCard && rightCard && leftCard.width <= W * 0.48 && rightCard.width <= W * 0.48) {
          return {
            success: true,
            boxes: [
              clampBox(leftCard.x, leftCard.y, leftCard.width, leftCard.height, W, H, 'Ayushman Front Side'),
              clampBox(rightCard.x, rightCard.y, rightCard.width, rightCard.height, W, H, 'Ayushman Back Side')
            ],
            confidence: 0.92,
            method: 'ayushman-a4-dual-detected',
            message: 'Detected Front & Back Ayushman Cards on A4 sheet.'
          };
        }

        const topCard = findPanColoredCard(fullData, W, H, Math.round(H * 0.02), Math.round(H * 0.50), Math.round(W * 0.04), Math.round(W * 0.96)) ||
                        findVoterRectCard(fullData, W, H, Math.round(H * 0.02), Math.round(H * 0.50), Math.round(W * 0.04), Math.round(W * 0.96));
        const botCard = findVoterRectCard(fullData, W, H, Math.round(H * 0.48), Math.round(H * 0.98), Math.round(W * 0.04), Math.round(W * 0.96)) ||
                        findPanColoredCard(fullData, W, H, Math.round(H * 0.48), Math.round(H * 0.98), Math.round(W * 0.04), Math.round(W * 0.96));
        if (topCard && botCard) {
          return {
            success: true,
            boxes: [
              clampBox(topCard.x, topCard.y, topCard.width, topCard.height, W, H, 'Ayushman Front Side'),
              clampBox(botCard.x, botCard.y, botCard.width, botCard.height, W, H, 'Ayushman Back Side')
            ],
            confidence: 0.91,
            method: 'ayushman-stacked-dual-detected',
            message: 'Detected stacked Front & Back Ayushman Cards.'
          };
        }

        if (topCard || leftCard) {
          const singleSheetCard = topCard || leftCard;
          return {
            success: true,
            boxes: [
              clampBox(singleSheetCard.x, singleSheetCard.y, singleSheetCard.width, singleSheetCard.height, W, H, 'Ayushman Card')
            ],
            confidence: 0.90,
            method: 'ayushman-sheet-single-detected',
            message: 'Detected Ayushman Card cutout.'
          };
        }
      }

      // Case 3: Physical PVC Ayushman card photo taken with camera
      const singleAyushmanPhoto = runSinglePhysicalCardDetection(canvas);
      if (singleAyushmanPhoto) {
        return singleAyushmanPhoto;
      }
    }

    // Generic fallback for custom / auto / single card
    const singleGeneric = runSinglePhysicalCardDetection(canvas);
    if (singleGeneric) {
      return singleGeneric;
    }

    const genW = Math.round(W * 0.85);
    const genH = Math.round(genW / CR80_ASPECT_RATIO);
    return {
      success: true,
      boxes: [
        {
          x: Math.round((W - genW) / 2),
          y: Math.max(10, Math.round((H - genH) / 2)),
          width: genW,
          height: genH,
          label: 'Card Boundary'
        }
      ],
      confidence: 0.82,
      method: 'center-crop-fallback',
      message: 'Initial CR80 card bounding box placed in center.'
    };
  }

  return {
    detectCard,
    CR80_ASPECT_RATIO
  };
})();
