const MobilePdfEngine = (() => {

  async function compressPdf(file, qualityLevel = 'medium', onProgress = null) {
    if (!window.PDFLib || !window.pdfjsLib) {
      throw new Error('PDF libraries are not loaded');
    }

    const presets = {
      extreme: { scale: 1.0, quality: 0.45 },
      medium:  { scale: 1.25, quality: 0.65 },
      low:     { scale: 1.5, quality: 0.80 }
    };
    const { scale, quality } = presets[qualityLevel] || presets.medium;

    const arrayBuffer = await MobileUtils.readFileAsArrayBuffer(file);
    const pdfDoc = await MobileUtils.openPdfJsWithPassword(arrayBuffer, file);
    const numPages = pdfDoc.numPages;

    const newPdfDoc = await PDFLib.PDFDocument.create();

    for (let i = 1; i <= numPages; i++) {
      if (onProgress) onProgress(i, numPages);

      const page = await pdfDoc.getPage(i);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      const jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
      const jpegBytes = await fetch(jpegDataUrl).then(res => res.arrayBuffer());
      const embeddedImage = await newPdfDoc.embedJpg(jpegBytes);

      const origViewport = page.getViewport({ scale: 1.0 });
      const newPage = newPdfDoc.addPage([origViewport.width, origViewport.height]);
      newPage.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: origViewport.width,
        height: origViewport.height
      });
    }

    const compressedPdfBytes = await newPdfDoc.save();
    const blob = new Blob([compressedPdfBytes], { type: 'application/pdf' });
    const originalSize = file.size;
    const newSize = blob.size;
    const savingsPercent = originalSize > 0
      ? Math.max(0, Math.round(((originalSize - newSize) / originalSize) * 100))
      : 0;

    return {
      blob,
      originalSize,
      newSize,
      savingsPercent,
      filename: `${MobileUtils.getBaseName(file.name)}_compressed.pdf`
    };
  }

  async function mergePdfs(files, onProgress = null) {
    if (!window.PDFLib) throw new Error('PDF-Lib is not loaded');
    if (!files || files.length < 2) throw new Error('Please select at least 2 PDF files');

    const mergedDoc = await PDFLib.PDFDocument.create();

    for (let fIdx = 0; fIdx < files.length; fIdx++) {
      if (onProgress) onProgress(fIdx + 1, files.length);

      const file = files[fIdx];
      const arrayBuffer = await MobileUtils.readFileAsArrayBuffer(file);
      const srcDoc = await MobileUtils.loadPdfLibWithPassword(arrayBuffer, file);
      const copiedPages = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());

      copiedPages.forEach((page) => mergedDoc.addPage(page));
    }

    const mergedBytes = await mergedDoc.save();
    const blob = new Blob([mergedBytes], { type: 'application/pdf' });

    return {
      blob,
      filename: 'merged_document.pdf',
      size: blob.size,
      pageCount: mergedDoc.getPageCount()
    };
  }

  async function splitPdf(file, mode = 'ranges', rangeStr = '', onProgress = null) {
    if (!window.PDFLib) throw new Error('PDF-Lib is not loaded');

    const arrayBuffer = await MobileUtils.readFileAsArrayBuffer(file);
    const srcDoc = await MobileUtils.loadPdfLibWithPassword(arrayBuffer, file);
    const totalPages = srcDoc.getPageCount();

    if (mode === 'all') {

      const splitFiles = [];
      for (let i = 0; i < totalPages; i++) {
        if (onProgress) onProgress(i + 1, totalPages);

        const singleDoc = await PDFLib.PDFDocument.create();
        const [page] = await singleDoc.copyPages(srcDoc, [i]);
        singleDoc.addPage(page);

        const bytes = await singleDoc.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        splitFiles.push({
          blob,
          filename: `${MobileUtils.getBaseName(file.name)}_page_${i + 1}.pdf`,
          pageNumber: i + 1
        });
      }
      return { type: 'multi', files: splitFiles };
    }

    const selectedIndices = parsePageRanges(rangeStr, totalPages);
    if (selectedIndices.length === 0) {
      throw new Error('Please enter valid page numbers or ranges (e.g. 1-3, 5)');
    }

    const newDoc = await PDFLib.PDFDocument.create();
    const copiedPages = await newDoc.copyPages(srcDoc, selectedIndices);
    copiedPages.forEach(p => newDoc.addPage(p));

    const bytes = await newDoc.save();
    const blob = new Blob([bytes], { type: 'application/pdf' });

    return {
      type: 'single',
      blob,
      filename: `${MobileUtils.getBaseName(file.name)}_split.pdf`,
      size: blob.size,
      pageCount: selectedIndices.length
    };
  }

  async function extractPages(file, pageIndices = []) {
    if (!window.PDFLib) throw new Error('PDF-Lib is not loaded');
    if (!pageIndices || pageIndices.length === 0) {
      throw new Error('No pages selected for extraction');
    }

    const arrayBuffer = await MobileUtils.readFileAsArrayBuffer(file);
    const srcDoc = await MobileUtils.loadPdfLibWithPassword(arrayBuffer, file);
    const totalPages = srcDoc.getPageCount();

    const validIndices = pageIndices.filter(idx => idx >= 0 && idx < totalPages);
    if (validIndices.length === 0) {
      throw new Error('Selected pages are out of range');
    }

    const newDoc = await PDFLib.PDFDocument.create();
    const copiedPages = await newDoc.copyPages(srcDoc, validIndices);
    copiedPages.forEach(p => newDoc.addPage(p));

    const bytes = await newDoc.save();
    const blob = new Blob([bytes], { type: 'application/pdf' });

    return {
      blob,
      filename: `${MobileUtils.getBaseName(file.name)}_extracted.pdf`,
      size: blob.size,
      pageCount: validIndices.length
    };
  }

  async function pdfToImages(file, format = 'image/jpeg', scale = 1.5, onProgress = null) {
    if (!window.pdfjsLib) throw new Error('PDF.js library is not loaded');

    const arrayBuffer = await MobileUtils.readFileAsArrayBuffer(file);
    const pdfDoc = await MobileUtils.openPdfJsWithPassword(arrayBuffer, file);
    const numPages = pdfDoc.numPages;

    const ext = format === 'image/png' ? 'png' : 'jpg';
    const images = [];

    for (let i = 1; i <= numPages; i++) {
      if (onProgress) onProgress(i, numPages);

      const page = await pdfDoc.getPage(i);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');

      if (format === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      await page.render({ canvasContext: ctx, viewport }).promise;

      const blob = await new Promise(resolve => canvas.toBlob(resolve, format, 0.92));
      const previewUrl = URL.createObjectURL(blob);
      MobileUtils.trackUrl(previewUrl);

      images.push({
        pageNumber: i,
        blob,
        previewUrl,
        filename: `${MobileUtils.getBaseName(file.name)}_page_${i}.${ext}`
      });
    }

    return {
      images,
      totalCount: numPages
    };
  }

  function parsePageRanges(rangeStr, totalPages) {
    if (!rangeStr || !rangeStr.trim()) {
      return Array.from({ length: totalPages }, (_, i) => i);
    }

    const indices = new Set();
    const parts = rangeStr.split(/[,;\s]+/).map(p => p.trim()).filter(Boolean);

    for (const part of parts) {
      if (part.includes('-')) {
        const [startStr, endStr] = part.split('-');
        let start = parseInt(startStr, 10);
        let end = parseInt(endStr, 10);
        if (!isNaN(start) && !isNaN(end)) {
          start = Math.max(1, Math.min(start, totalPages));
          end = Math.max(1, Math.min(end, totalPages));
          for (let p = Math.min(start, end); p <= Math.max(start, end); p++) {
            indices.add(p - 1);
          }
        }
      } else {
        const num = parseInt(part, 10);
        if (!isNaN(num) && num >= 1 && num <= totalPages) {
          indices.add(num - 1);
        }
      }
    }

    return Array.from(indices).sort((a, b) => a - b);
  }

  async function loadPdfThumbnails(file, scale = 0.3) {
    if (!window.pdfjsLib) throw new Error('PDF.js library is not loaded');

    const arrayBuffer = await MobileUtils.readFileAsArrayBuffer(file);
    const pdfDoc = await MobileUtils.openPdfJsWithPassword(arrayBuffer, file);
    const numPages = pdfDoc.numPages;

    const thumbnails = [];
    for (let i = 1; i <= numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      thumbnails.push({
        pageNumber: i,
        dataUrl: canvas.toDataURL('image/jpeg', 0.65)
      });
    }

    return thumbnails;
  }

  const PDF_PADDING = new Uint8Array([
    0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
    0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
    0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
    0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a
  ]);

  function md5Bytes(input) {
    let bytes;
    if (typeof input === 'string') {
      bytes = new Uint8Array(input.length);
      for (let i = 0; i < input.length; i++) bytes[i] = input.charCodeAt(i) & 0xff;
    } else if (input instanceof Uint8Array) {
      bytes = input;
    } else {
      bytes = new Uint8Array(input);
    }

    function safeAdd(x, y) {
      const lsw = (x & 0xffff) + (y & 0xffff);
      const msw = (x >> 16) + (y >> 16) + (lsw >> 16);
      return (msw << 16) | (lsw & 0xffff);
    }
    function bitRotateLeft(num, cnt) { return (num << cnt) | (num >>> (32 - cnt)); }
    function md5cmn(q, a, b, x, s, t) { return safeAdd(bitRotateLeft(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b); }
    function md5ff(a, b, c, d, x, s, t) { return md5cmn((b & c) | (~b & d), a, b, x, s, t); }
    function md5gg(a, b, c, d, x, s, t) { return md5cmn((b & d) | (c & ~d), a, b, x, s, t); }
    function md5hh(a, b, c, d, x, s, t) { return md5cmn(b ^ c ^ d, a, b, x, s, t); }
    function md5ii(a, b, c, d, x, s, t) { return md5cmn(c ^ (b | ~d), a, b, x, s, t); }

    const bitLength = bytes.length * 8;
    const paddingLength = (bytes.length % 64 < 56) ? (56 - (bytes.length % 64)) : (120 - (bytes.length % 64));
    const totalLength = bytes.length + paddingLength + 8;
    const padded = new Uint8Array(totalLength);
    padded.set(bytes, 0);
    padded[bytes.length] = 0x80;

    padded[totalLength - 8] = bitLength & 0xff;
    padded[totalLength - 7] = (bitLength >>> 8) & 0xff;
    padded[totalLength - 6] = (bitLength >>> 16) & 0xff;
    padded[totalLength - 5] = (bitLength >>> 24) & 0xff;

    let a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    const x = new Int32Array(16);

    for (let offset = 0; offset < totalLength; offset += 64) {
      for (let k = 0; k < 16; k++) {
        const idx = offset + (k * 4);
        x[k] = padded[idx] | (padded[idx + 1] << 8) | (padded[idx + 2] << 16) | (padded[idx + 3] << 24);
      }
      const olda = a, oldb = b, oldc = c, oldd = d;
      a = md5ff(a, b, c, d, x[0], 7, -680876936); d = md5ff(d, a, b, c, x[1], 12, -389564586);
      c = md5ff(c, d, a, b, x[2], 17, 606105819); b = md5ff(b, c, d, a, x[3], 22, -1044525330);
      a = md5ff(a, b, c, d, x[4], 7, -176418897); d = md5ff(d, a, b, c, x[5], 12, 1200080426);
      c = md5ff(c, d, a, b, x[6], 17, -1473231341); b = md5ff(b, c, d, a, x[7], 22, -45705983);
      a = md5ff(a, b, c, d, x[8], 7, 1770035416); d = md5ff(d, a, b, c, x[9], 12, -1958414417);
      c = md5ff(c, d, a, b, x[10], 17, -42063); b = md5ff(b, c, d, a, x[11], 22, -1990404162);
      a = md5ff(a, b, c, d, x[12], 7, 1804603682); d = md5ff(d, a, b, c, x[13], 12, -40341101);
      c = md5ff(c, d, a, b, x[14], 17, -1502002290); b = md5ff(b, c, d, a, x[15], 22, 1236535329);

      a = md5gg(a, b, c, d, x[1], 5, -165796510); d = md5gg(d, a, b, c, x[6], 9, -1069501632);
      c = md5gg(c, d, a, b, x[11], 14, 643717713); b = md5gg(b, c, d, a, x[0], 20, -373897302);
      a = md5gg(a, b, c, d, x[5], 5, -701558691); d = md5gg(d, a, b, c, x[10], 9, 38016083);
      c = md5gg(c, d, a, b, x[15], 14, -660478335); b = md5gg(b, c, d, a, x[4], 20, -405537848);
      a = md5gg(a, b, c, d, x[9], 5, 568446438); d = md5gg(d, a, b, c, x[14], 9, -1019803690);
      c = md5gg(c, d, a, b, x[3], 14, -187363961); b = md5gg(b, c, d, a, x[8], 20, 1163531501);
      a = md5gg(a, b, c, d, x[13], 5, -1444681467); d = md5gg(d, a, b, c, x[2], 9, -51403784);
      c = md5gg(c, d, a, b, x[7], 14, 1735328473); b = md5gg(b, c, d, a, x[12], 20, -1926607734);

      a = md5hh(a, b, c, d, x[5], 4, -378558); d = md5hh(d, a, b, c, x[8], 11, -2022574463);
      c = md5hh(c, d, a, b, x[11], 16, 1839030562); b = md5hh(b, c, d, a, x[14], 23, -35309556);
      a = md5hh(a, b, c, d, x[1], 4, -1530992060); d = md5hh(d, a, b, c, x[4], 11, 1272893353);
      c = md5hh(c, d, a, b, x[7], 16, -155497632); b = md5hh(b, c, d, a, x[10], 23, -1094730640);
      a = md5hh(a, b, c, d, x[13], 4, 681279174); d = md5hh(d, a, b, c, x[0], 11, -358537222);
      c = md5hh(c, d, a, b, x[3], 16, -722521979); b = md5hh(b, c, d, a, x[6], 23, 76029189);
      a = md5hh(a, b, c, d, x[9], 4, -640364487); d = md5hh(d, a, b, c, x[12], 11, -421815835);
      c = md5hh(c, d, a, b, x[15], 16, 530742520); b = md5hh(b, c, d, a, x[2], 23, -995338651);

      a = md5ii(a, b, c, d, x[0], 6, -198630844); d = md5ii(d, a, b, c, x[7], 10, 1126891415);
      c = md5ii(c, d, a, b, x[14], 15, -1416354905); b = md5ii(b, c, d, a, x[5], 21, -57434055);
      a = md5ii(a, b, c, d, x[12], 6, 1700485571); d = md5ii(d, a, b, c, x[3], 10, -1894986606);
      c = md5ii(c, d, a, b, x[10], 15, -1051523); b = md5ii(b, c, d, a, x[1], 21, -2054922799);
      a = md5ii(a, b, c, d, x[8], 6, 1873313359); d = md5ii(d, a, b, c, x[15], 10, -30611744);
      c = md5ii(c, d, a, b, x[6], 15, -1560198380); b = md5ii(b, c, d, a, x[13], 21, 1309151649);
      a = md5ii(a, b, c, d, x[4], 6, -145523070); d = md5ii(d, a, b, c, x[11], 10, -1120210379);
      c = md5ii(c, d, a, b, x[2], 15, 718787259); b = md5ii(b, c, d, a, x[9], 21, -343485551);

      a = safeAdd(a, olda); b = safeAdd(b, oldb); c = safeAdd(c, oldc); d = safeAdd(d, oldd);
    }

    const out = new Uint8Array(16);
    out[0] = a & 0xff; out[1] = (a >>> 8) & 0xff; out[2] = (a >>> 16) & 0xff; out[3] = (a >>> 24) & 0xff;
    out[4] = b & 0xff; out[5] = (b >>> 8) & 0xff; out[6] = (b >>> 16) & 0xff; out[7] = (b >>> 24) & 0xff;
    out[8] = c & 0xff; out[9] = (c >>> 8) & 0xff; out[10] = (c >>> 16) & 0xff; out[11] = (c >>> 24) & 0xff;
    out[12] = d & 0xff; out[13] = (d >>> 8) & 0xff; out[14] = (d >>> 16) & 0xff; out[15] = (d >>> 24) & 0xff;
    return out;
  }

  function rc4Encrypt(key, data) {
    const s = new Uint8Array(256);
    for (let i = 0; i < 256; i++) s[i] = i;
    let j = 0;
    for (let i = 0; i < 256; i++) {
      j = (j + s[i] + key[i % key.length]) & 255;
      const tmp = s[i]; s[i] = s[j]; s[j] = tmp;
    }
    let i = 0; j = 0;
    const out = new Uint8Array(data.length);
    for (let k = 0; k < data.length; k++) {
      i = (i + 1) & 255;
      j = (j + s[i]) & 255;
      const tmp = s[i]; s[i] = s[j]; s[j] = tmp;
      out[k] = data[k] ^ s[(s[i] + s[j]) & 255];
    }
    return out;
  }

  function pwdToBytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str || '');
    }
    const bytes = [];
    for (let i = 0; i < (str || '').length; i++) {
      const code = str.charCodeAt(i);
      if (code < 0x80) bytes.push(code);
      else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      else bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
    return new Uint8Array(bytes);
  }

  function padPdfPassword(pwdStr) {
    const out = new Uint8Array(32);
    const pwdBytes = typeof pwdStr === 'string' ? pwdToBytes(pwdStr) : (pwdStr || new Uint8Array(0));
    for (let i = 0; i < 32; i++) {
      out[i] = i < pwdBytes.length ? pwdBytes[i] : PDF_PADDING[i - pwdBytes.length];
    }
    return out;
  }

  function computePdfOwnerKey(userPassword, ownerPassword, keyLength = 16) {
    let hash = md5Bytes(padPdfPassword(ownerPassword || userPassword));
    for (let i = 0; i < 50; i++) {
      hash = md5Bytes(hash.subarray(0, keyLength));
    }
    const key = hash.subarray(0, keyLength);
    let oValue = rc4Encrypt(key, padPdfPassword(userPassword));
    for (let i = 1; i <= 19; i++) {
      const xorKey = new Uint8Array(key.length);
      for (let k = 0; k < key.length; k++) xorKey[k] = key[k] ^ i;
      oValue = rc4Encrypt(xorKey, oValue);
    }
    return oValue;
  }

  function computePdfEncryptionKey(userPassword, oValue, permissions, fileIdBytes, keyLength = 16) {
    const userPadded = padPdfPassword(userPassword);
    const permBytes = new Uint8Array([
      permissions & 0xff,
      (permissions >> 8) & 0xff,
      (permissions >> 16) & 0xff,
      (permissions >> 24) & 0xff
    ]);
    const totalLen = userPadded.length + oValue.length + 4 + (fileIdBytes ? fileIdBytes.length : 0);
    const combined = new Uint8Array(totalLen);
    combined.set(userPadded, 0);
    combined.set(oValue, userPadded.length);
    combined.set(permBytes, userPadded.length + oValue.length);
    if (fileIdBytes && fileIdBytes.length > 0) {
      combined.set(fileIdBytes, userPadded.length + oValue.length + 4);
    }
    let hash = md5Bytes(combined);
    for (let i = 0; i < 50; i++) {
      hash = md5Bytes(hash.subarray(0, keyLength));
    }
    return hash.subarray(0, keyLength);
  }

  function computePdfUserKey(encryptionKey, fileIdBytes) {
    const totalLen = PDF_PADDING.length + (fileIdBytes ? fileIdBytes.length : 0);
    const combined = new Uint8Array(totalLen);
    combined.set(PDF_PADDING, 0);
    if (fileIdBytes && fileIdBytes.length > 0) {
      combined.set(fileIdBytes, PDF_PADDING.length);
    }
    const hash = md5Bytes(combined);
    let uValue = rc4Encrypt(encryptionKey, hash);
    for (let i = 1; i <= 19; i++) {
      const xorKey = new Uint8Array(encryptionKey.length);
      for (let k = 0; k < encryptionKey.length; k++) xorKey[k] = encryptionKey[k] ^ i;
      uValue = rc4Encrypt(xorKey, uValue);
    }
    const result = new Uint8Array(32);
    result.set(uValue.subarray(0, 16), 0);
    result.set(PDF_PADDING.subarray(0, 16), 16);
    return result;
  }

  function computePdfObjectKey(encryptionKey, objNum, genNum) {
    const combined = new Uint8Array(encryptionKey.length + 5);
    combined.set(encryptionKey, 0);
    combined[encryptionKey.length] = objNum & 0xff;
    combined[encryptionKey.length + 1] = (objNum >> 8) & 0xff;
    combined[encryptionKey.length + 2] = (objNum >> 16) & 0xff;
    combined[encryptionKey.length + 3] = genNum & 0xff;
    combined[encryptionKey.length + 4] = (genNum >> 8) & 0xff;
    const hash = md5Bytes(combined);
    return hash.subarray(0, Math.min(16, encryptionKey.length + 5));
  }

  function toHexBytes(uint8Array) {
    let hex = '';
    for (let i = 0; i < uint8Array.length; i++) {
      hex += uint8Array[i].toString(16).padStart(2, '0');
    }
    return hex;
  }

  function bytesToBinaryString(src) {
    const chunks = [];
    const CHUNK = 16384;
    for (let i = 0; i < src.length; i += CHUNK) {
      chunks.push(String.fromCharCode.apply(null, src.subarray(i, i + CHUNK)));
    }
    return chunks.join('');
  }

  function binaryStringToBytes(str) {
    const arr = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) arr[i] = str.charCodeAt(i) & 0xff;
    return arr;
  }

  function encryptRawPdfBytes(pdfBytes, userPassword, ownerPassword = '', permissions = -4) {
    const fileIdBytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(fileIdBytes);
    } else {
      for (let i = 0; i < 16; i++) fileIdBytes[i] = (Math.random() * 256) | 0;
    }
    const fileIdHex = toHexBytes(fileIdBytes);

    const oValue = computePdfOwnerKey(userPassword, ownerPassword || userPassword, 16);
    const encKey = computePdfEncryptionKey(userPassword, oValue, permissions, fileIdBytes, 16);
    const uValue = computePdfUserKey(encKey, fileIdBytes);

    const src = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes);
    const srcStr = bytesToBinaryString(src);

    const objRegex = /(\d+)\s+(\d+)\s+obj([\s\S]*?)endobj/g;
    let match;
    const objects = [];
    let maxObjNum = 0;

    while ((match = objRegex.exec(srcStr)) !== null) {
      const objNum = parseInt(match[1], 10);
      const genNum = parseInt(match[2], 10);
      const bodyStr = match[3];
      const fullMatchStart = match.index;

      if (objNum > maxObjNum) maxObjNum = objNum;

      const streamIdx = bodyStr.indexOf('stream');
      if (streamIdx !== -1) {
        let streamDataStart = fullMatchStart + (match[0].indexOf('stream') + 6);
        if (src[streamDataStart] === 0x0d && src[streamDataStart + 1] === 0x0a) {
          streamDataStart += 2;
        } else if (src[streamDataStart] === 0x0a || src[streamDataStart] === 0x0d) {
          streamDataStart += 1;
        }

        const endStreamIdx = srcStr.indexOf('endstream', streamDataStart);
        let streamDataEnd = endStreamIdx;
        if (src[streamDataEnd - 2] === 0x0d && src[streamDataEnd - 1] === 0x0a) {
          streamDataEnd -= 2;
        } else if (src[streamDataEnd - 1] === 0x0a || src[streamDataEnd - 1] === 0x0d) {
          streamDataEnd -= 1;
        }

        objects.push({
          objNum,
          genNum,
          hasStream: true,
          dictPart: bodyStr.substring(0, streamIdx),
          streamBytes: src.subarray(streamDataStart, streamDataEnd)
        });
      } else {
        objects.push({
          objNum,
          genNum,
          hasStream: false,
          body: bodyStr
        });
      }
    }

    function encryptStringsInDict(dictText, objKey) {
      let res = '';
      let i = 0;
      while (i < dictText.length) {
        if (dictText[i] === '(') {
          let depth = 1;
          const strBytes = [];
          let j = i + 1;
          while (j < dictText.length && depth > 0) {
            if (dictText[j] === '\\' && j + 1 < dictText.length) {
              const next = dictText[j + 1];
              if (next === 'n') strBytes.push(10);
              else if (next === 'r') strBytes.push(13);
              else if (next === 't') strBytes.push(9);
              else if (next === 'b') strBytes.push(8);
              else if (next === 'f') strBytes.push(12);
              else if (next === '(') strBytes.push(40);
              else if (next === ')') strBytes.push(41);
              else if (next === '\\') strBytes.push(92);
              else strBytes.push(dictText.charCodeAt(j + 1));
              j += 2;
            } else if (dictText[j] === '(') {
              depth++;
              strBytes.push(dictText.charCodeAt(j));
              j++;
            } else if (dictText[j] === ')') {
              depth--;
              if (depth > 0) strBytes.push(dictText.charCodeAt(j));
              j++;
            } else {
              strBytes.push(dictText.charCodeAt(j));
              j++;
            }
          }
          const encStr = rc4Encrypt(objKey, new Uint8Array(strBytes));
          res += '<' + toHexBytes(encStr) + '>';
          i = j;
        } else {
          res += dictText[i];
          i++;
        }
      }
      return res;
    }

    const encryptObjNum = maxObjNum + 1;
    const encryptObjStr = `${encryptObjNum} 0 obj\n<< /Filter /Standard /V 2 /R 3 /Length 128 /P ${permissions} /O <${toHexBytes(oValue)}> /U <${toHexBytes(uValue)}> >>\nendobj\n`;

    const chunks = [];
    let totalSize = 0;
    function pushChunk(uint8) {
      chunks.push(uint8);
      totalSize += uint8.length;
    }

    const xrefOffsets = {};
    pushChunk(binaryStringToBytes('%PDF-1.7\n%\xFF\xFF\xFF\xFF\n'));

    for (const obj of objects) {
      xrefOffsets[obj.objNum] = totalSize;
      const objKey = computePdfObjectKey(encKey, obj.objNum, obj.genNum);

      if (obj.hasStream) {
        const encStream = rc4Encrypt(objKey, obj.streamBytes);
        let dictText = encryptStringsInDict(obj.dictPart, objKey);
        dictText = dictText.replace(/\/Length\s+\d+/, `/Length ${encStream.length}`);

        pushChunk(binaryStringToBytes(`${obj.objNum} ${obj.genNum} obj\n${dictText.trim()}\nstream\r\n`));
        pushChunk(encStream);
        pushChunk(binaryStringToBytes(`\r\nendstream\nendobj\n`));
      } else {
        const encBody = encryptStringsInDict(obj.body, objKey);
        pushChunk(binaryStringToBytes(`${obj.objNum} ${obj.genNum} obj\n${encBody.trim()}\nendobj\n`));
      }
    }

    xrefOffsets[encryptObjNum] = totalSize;
    pushChunk(binaryStringToBytes(encryptObjStr));

    const trailerMatch = srcStr.match(/trailer[\s\S]*?<<([\s\S]*?)>>/);
    let rootRef = '/Root 1 0 R';
    let infoRef = '';
    if (trailerMatch) {
      const rootMatch = trailerMatch[1].match(/\/Root\s+(\d+\s+\d+\s+R)/);
      if (rootMatch) rootRef = `/Root ${rootMatch[1]}`;
      const infoMatch = trailerMatch[1].match(/\/Info\s+(\d+\s+\d+\s+R)/);
      if (infoMatch) infoRef = `/Info ${infoMatch[1]}`;
    }

    const startXref = totalSize;
    const totalObjs = encryptObjNum + 1;
    let xrefStr = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
    for (let i = 1; i <= encryptObjNum; i++) {
      const off = xrefOffsets[i] || 0;
      xrefStr += off.toString().padStart(10, '0') + ' 00000 n \n';
    }

    const trailerStr = `trailer\n<<\n  /Size ${totalObjs}\n  ${rootRef}\n  ${infoRef}\n  /Encrypt ${encryptObjNum} 0 R\n  /ID [<${fileIdHex}> <${fileIdHex}>]\n>>\nstartxref\n${startXref}\n%%EOF\n`;
    pushChunk(binaryStringToBytes(xrefStr + trailerStr));

    const finalPdf = new Uint8Array(totalSize);
    let ptr = 0;
    for (const ch of chunks) {
      finalPdf.set(ch, ptr);
      ptr += ch.length;
    }
    return finalPdf;
  }

  async function protectPdf(file, password, options = {}, onProgress = null) {
    if (!window.PDFLib) throw new Error('PDF-Lib is not loaded');
    if (!file) throw new Error('Please select a PDF file');
    if (!password || password.length < 3) {
      throw new Error('Password must be at least 3 characters');
    }

    if (onProgress) onProgress(25, 'Reading PDF structure...');
    const arrayBuffer = await MobileUtils.readFileAsArrayBuffer(file);
    const srcDoc = await MobileUtils.loadPdfLibWithPassword(arrayBuffer, file);
    const pageCount = srcDoc.getPageCount();

    if (onProgress) onProgress(50, 'Preparing document objects...');
    const rawPdfBytes = await srcDoc.save({ useObjectStreams: false, addDefaultPage: false });

    if (onProgress) onProgress(75, 'Applying 128-bit password encryption...');
    let permissions = -4;
    if (options.restrictPrinting) {
      permissions &= ~((1 << 2) | (1 << 11));
    }
    if (options.restrictModifying) {
      permissions &= ~((1 << 3) | (1 << 5) | (1 << 8) | (1 << 10));
    }
    if (options.restrictCopying) {
      permissions &= ~((1 << 4) | (1 << 9));
    }

    const ownerPassword = password + '_owner_' + Date.now();
    const encryptedBytes = encryptRawPdfBytes(rawPdfBytes, password, ownerPassword, permissions);

    if (onProgress) onProgress(95, 'Packaging encrypted PDF...');
    const blob = new Blob([encryptedBytes], { type: 'application/pdf' });

    return {
      blob,
      filename: `${MobileUtils.getBaseName(file.name)}_protected.pdf`,
      originalSize: file.size,
      newSize: blob.size,
      pageCount
    };
  }

  async function openViewerDocument(file) {
    if (!window.pdfjsLib) throw new Error('PDF.js library is not loaded');
    const arrayBuffer = await MobileUtils.readFileAsArrayBuffer(file);
    return MobileUtils.openPdfJsWithPassword(arrayBuffer, file);
  }

  return {
    compressPdf,
    mergePdfs,
    splitPdf,
    extractPages,
    pdfToImages,
    loadPdfThumbnails,
    protectPdf,
    openViewerDocument,
    parsePageRanges
  };
})();
