(() => {
  'use strict';

  // Code 128 patterns (0..106)
  const C128 = [
    '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
    '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
    '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
    '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
    '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
    '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
    '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
    '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
    '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
    '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
    '114131','311141','411131','211412','211214','211232','2331112'
  ];

  // EAN/UPC digit encodings
  const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
  const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
  const EAN13_PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

  // Code 39 narrow/wide patterns (9 bars+spaces, n/w)
  const C39 = {
    '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw','5':'wnnwwnnnn',
    '6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn','A':'wnnnnwnnw','B':'nnwnnwnnw',
    'C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn','F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn',
    'I':'nnwnnwwnn','J':'nnnnwwwnn','K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww',
    'O':'wnnnwnnwn','P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn',
    'U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn','Z':'nwwnwnnnn',
    '-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','$':'nwnwnwnnn','/':'nwnwnnnwn','+':'nwnnnwnwn',
    '%':'nnnwnwnwn','*':'nwnnwnwnn'
  };

  function encodeCode128B(text) {
    const str = String(text || '');
    if (!str.length) throw new Error('Enter text to encode.');
    const codes = [104]; // Start B
    let sum = 104;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      if (ch < 32 || ch > 126) throw new Error(`Unsupported character "${str[i]}" for Code 128B (use printable ASCII).`);
      const v = ch - 32;
      codes.push(v);
      sum += v * (i + 1);
    }
    codes.push(sum % 103);
    codes.push(106); // Stop
    let bits = '';
    for (const c of codes) {
      const pat = C128[c];
      for (let j = 0; j < pat.length; j++) {
        bits += (j % 2 === 0 ? '1' : '0').repeat(parseInt(pat[j], 10));
      }
    }
    return { bits, display: str, note: `Code 128B · ${str.length} chars · Checksum ${sum % 103}` };
  }

  function eanCheckDigit(digits) {
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
      const d = parseInt(digits[digits.length - 1 - i], 10);
      sum += d * (i % 2 === 0 ? 3 : 1);
    }
    return (10 - (sum % 10)) % 10;
  }

  function encodeEan13(text) {
    const clean = String(text || '').replace(/\s+/g, '');
    if (!/^\d{12,13}$/.test(clean)) throw new Error('EAN-13 requires 12 digits (auto check digit) or 13 digits.');
    const body = clean.slice(0, 12);
    const cd = eanCheckDigit(body);
    if (clean.length === 13 && parseInt(clean[12], 10) !== cd) {
      throw new Error(`Invalid check digit. Expected ${cd} (full code: ${body}${cd}).`);
    }
    const full = body + cd;
    const parity = EAN13_PARITY[parseInt(full[0], 10)];
    let bits = '101';
    for (let i = 0; i < 6; i++) {
      const d = parseInt(full[i + 1], 10);
      bits += parity[i] === 'L' ? EAN_L[d] : EAN_G[d];
    }
    bits += '01010';
    for (let i = 7; i < 13; i++) bits += EAN_R[parseInt(full[i], 10)];
    bits += '101';
    return { bits, display: `${full[0]} ${full.slice(1, 7)} ${full.slice(7)}`, note: `EAN-13 · Check digit: ${cd}` };
  }

  function encodeEan8(text) {
    const clean = String(text || '').replace(/\s+/g, '');
    if (!/^\d{7,8}$/.test(clean)) throw new Error('EAN-8 requires 7 digits (auto check digit) or 8 digits.');
    const body = clean.slice(0, 7);
    const cd = eanCheckDigit(body);
    if (clean.length === 8 && parseInt(clean[7], 10) !== cd) {
      throw new Error(`Invalid check digit. Expected ${cd} (full code: ${body}${cd}).`);
    }
    const full = body + cd;
    let bits = '101';
    for (let i = 0; i < 4; i++) bits += EAN_L[parseInt(full[i], 10)];
    bits += '01010';
    for (let i = 4; i < 8; i++) bits += EAN_R[parseInt(full[i], 10)];
    bits += '101';
    return { bits, display: `${full.slice(0, 4)} ${full.slice(4)}`, note: `EAN-8 · Check digit: ${cd}` };
  }

  function encodeUpcA(text) {
    const clean = String(text || '').replace(/\s+/g, '');
    if (!/^\d{11,12}$/.test(clean)) throw new Error('UPC-A requires 11 digits (auto check digit) or 12 digits.');
    const body = clean.slice(0, 11);
    const cd = eanCheckDigit(body);
    if (clean.length === 12 && parseInt(clean[11], 10) !== cd) {
      throw new Error(`Invalid check digit. Expected ${cd} (full code: ${body}${cd}).`);
    }
    const full = body + cd;
    let bits = '101';
    for (let i = 0; i < 6; i++) bits += EAN_L[parseInt(full[i], 10)];
    bits += '01010';
    for (let i = 6; i < 12; i++) bits += EAN_R[parseInt(full[i], 10)];
    bits += '101';
    return { bits, display: `${full[0]} ${full.slice(1, 6)} ${full.slice(6, 11)} ${full[11]}`, note: `UPC-A · Check digit: ${cd}` };
  }

  function encodeCode39(text) {
    const str = String(text || '').toUpperCase();
    if (!str.length) throw new Error('Enter text to encode.');
    const full = `*${str}*`;
    let bits = '';
    for (let i = 0; i < full.length; i++) {
      const p = C39[full[i]];
      if (!p) throw new Error(`Unsupported character "${str[i]}" for Code 39.`);
      for (let j = 0; j < 9; j++) {
        bits += (j % 2 === 0 ? '1' : '0').repeat(p[j] === 'w' ? 3 : 1);
      }
      if (i < full.length - 1) bits += '0';
    }
    return { bits, display: str, note: `Code 39 · ${str.length} chars` };
  }

  function encodeBarcode(format, value) {
    if (format === 'ean13') return encodeEan13(value);
    if (format === 'ean8') return encodeEan8(value);
    if (format === 'upca') return encodeUpcA(value);
    if (format === 'code39') return encodeCode39(value);
    return encodeCode128B(value);
  }

  function escXml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function buildSvg(encoded, opts) {
    const { barW, height, margin, fg, bg, showText, label } = opts;
    const labelH = label ? 22 : 0;
    const textH = showText ? 22 : 0;
    const w = encoded.bits.length * barW + margin * 2;
    const h = height + margin * 2 + labelH + textH;
    const barsY = margin + labelH;
    let rects = '';
    let x = 0;
    const bits = encoded.bits;
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === '1') {
        let run = 1;
        while (i + run < bits.length && bits[i + run] === '1') run++;
        rects += `<rect x="${margin + x * barW}" y="${barsY}" width="${run * barW}" height="${height}" fill="${fg}"/>`;
        x += run;
        i += run - 1;
      } else {
        x++;
      }
    }
    const labelEl = label ? `<text x="${w / 2}" y="${margin + 15}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="14" font-weight="700" fill="${fg}">${escXml(label)}</text>` : '';
    const textEl = showText ? `<text x="${w / 2}" y="${barsY + height + 17}" text-anchor="middle" font-family="monospace" font-size="14" font-weight="600" letter-spacing="2" fill="${fg}">${escXml(encoded.display)}</text>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${labelEl}${rects}${textEl}</svg>`;
  }

  function renderCanvas(canvas, encoded, opts) {
    const { barW, height, margin, fg, bg, showText, label } = opts;
    const labelH = label ? 22 : 0;
    const textH = showText ? 22 : 0;
    const w = encoded.bits.length * barW + margin * 2;
    const h = height + margin * 2 + labelH + textH;
    const barsY = margin + labelH;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    if (label) {
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, w / 2, margin + 15);
    }
    const bits = encoded.bits;
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === '1') {
        let run = 1;
        while (i + run < bits.length && bits[i + run] === '1') run++;
        ctx.fillRect(margin + i * barW, barsY, run * barW, height);
        i += run - 1;
      }
    }
    if (showText) {
      ctx.font = '600 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(encoded.display, w / 2, barsY + height + 17);
    }
  }

  function flashBtn(btn, ok, okLabel = '✓ Copied!') {
    if (!btn) return;
    if (!btn.dataset.orig) btn.dataset.orig = btn.textContent;
    if (btn._t) clearTimeout(btn._t);
    btn.textContent = ok ? okLabel : 'Copy Failed';
    btn.classList.toggle('is-copied', ok);
    btn.classList.toggle('is-copy-err', !ok);
    btn._t = setTimeout(() => {
      btn.textContent = btn.dataset.orig;
      btn.classList.remove('is-copied', 'is-copy-err');
    }, 1800);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function mountBarcodeUI(rootId, isMobile) {
    const root = document.getElementById(rootId);
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        <div class="sec-privacy-note" role="note">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
          <span>Generated 100% locally in your browser. Nothing is uploaded.</span>
        </div>
        <div class="${isMobile ? '' : 'sec-grid-2'}" style="${isMobile ? 'display:flex;flex-direction:column;gap:12px;' : ''}">
          <div class="sec-card">
            <h3 class="sec-card-title">Barcode Settings</h3>
            <div class="sec-field">
              <label for="${rootId}-fmt">Barcode Format</label>
              <select id="${rootId}-fmt" class="form-control">
                <option value="code128" selected>Code 128 (Letters &amp; Numbers)</option>
                <option value="ean13">EAN-13 (12 or 13 digits)</option>
                <option value="ean8">EAN-8 (7 or 8 digits)</option>
                <option value="upca">UPC-A (11 or 12 digits)</option>
                <option value="code39">Code 39 (Uppercase &amp; Digits)</option>
              </select>
            </div>
            <div class="sec-field">
              <label for="${rootId}-val">Value / Code</label>
              <input id="${rootId}-val" type="text" class="form-control sec-mono-input" value="VELTORA-2027" placeholder="Enter value...">
            </div>
            <div class="sec-field">
              <label for="${rootId}-lbl">Optional Title Above Barcode</label>
              <input id="${rootId}-lbl" type="text" class="form-control" placeholder="e.g. Product Name / SKU">
            </div>
            <div class="sec-grid-2" style="gap:8px;">
              <div class="sec-field">
                <label for="${rootId}-h">Height (<span id="${rootId}-hv">84</span>px)</label>
                <input id="${rootId}-h" type="range" min="40" max="180" value="84" class="form-range">
              </div>
              <div class="sec-field">
                <label for="${rootId}-w">Bar Width (<span id="${rootId}-wv">2</span>px)</label>
                <input id="${rootId}-w" type="range" min="1" max="4" value="2" class="form-range">
              </div>
            </div>
            <div class="sec-grid-2" style="gap:8px;">
              <div class="sec-field">
                <label for="${rootId}-fg">Bar Color</label>
                <input id="${rootId}-fg" type="color" value="#111827" class="form-control" style="height:38px;padding:3px;">
              </div>
              <div class="sec-field">
                <label for="${rootId}-bg">Background</label>
                <input id="${rootId}-bg" type="color" value="#ffffff" class="form-control" style="height:38px;padding:3px;">
              </div>
            </div>
            <label class="sec-check"><input id="${rootId}-txt" type="checkbox" checked> Show readable text below bars</label>
            <div id="${rootId}-err" class="sec-alert err sec-hidden"></div>
          </div>

          <div class="sec-card">
            <h3 class="sec-card-title">Live Barcode Preview</h3>
            <div style="background:#fff;border:1px solid var(--border-color);border-radius:12px;padding:18px 12px;display:flex;align-items:center;justify-content:center;overflow-x:auto;min-height:160px;">
              <canvas id="${rootId}-canvas" style="max-width:100%;height:auto;"></canvas>
            </div>
            <div id="${rootId}-note" class="sec-meta-box">Code 128B</div>
            <div class="sec-row">
              <button type="button" id="${rootId}-png" class="btn btn-primary">Download PNG</button>
              <button type="button" id="${rootId}-svg" class="btn btn-secondary">Download SVG</button>
              <button type="button" id="${rootId}-copy" class="btn btn-secondary">Copy Image</button>
            </div>
          </div>
        </div>
      </div>`;

    const fmtEl = root.querySelector(`#${rootId}-fmt`);
    const valEl = root.querySelector(`#${rootId}-val`);
    const lblEl = root.querySelector(`#${rootId}-lbl`);
    const hEl = root.querySelector(`#${rootId}-h`);
    const wEl = root.querySelector(`#${rootId}-w`);
    const fgEl = root.querySelector(`#${rootId}-fg`);
    const bgEl = root.querySelector(`#${rootId}-bg`);
    const txtEl = root.querySelector(`#${rootId}-txt`);
    const errEl = root.querySelector(`#${rootId}-err`);
    const noteEl = root.querySelector(`#${rootId}-note`);
    const canvas = root.querySelector(`#${rootId}-canvas`);

    let lastEncoded = null;
    let lastOpts = null;

    const defaults = { code128: 'VELTORA-2027', ean13: '890123456789', ean8: '1234567', upca: '01234567890', code39: 'VELTORA 123' };

    function render() {
      root.querySelector(`#${rootId}-hv`).textContent = hEl.value;
      root.querySelector(`#${rootId}-wv`).textContent = wEl.value;
      errEl.classList.add('sec-hidden');
      try {
        const opts = {
          barW: parseInt(wEl.value, 10) || 2,
          height: parseInt(hEl.value, 10) || 84,
          margin: 14,
          fg: fgEl.value || '#111827',
          bg: bgEl.value || '#ffffff',
          showText: !!txtEl.checked,
          label: lblEl.value.trim()
        };
        const enc = encodeBarcode(fmtEl.value, valEl.value);
        lastEncoded = enc;
        lastOpts = opts;
        renderCanvas(canvas, enc, opts);
        noteEl.textContent = enc.note;
      } catch (e) {
        lastEncoded = null;
        errEl.textContent = e.message;
        errEl.classList.remove('sec-hidden');
      }
    }

    fmtEl.addEventListener('change', () => {
      valEl.value = defaults[fmtEl.value] || '';
      render();
    });
    [valEl, lblEl, hEl, wEl, fgEl, bgEl, txtEl].forEach((el) => el.addEventListener('input', render));

    root.querySelector(`#${rootId}-png`).addEventListener('click', () => {
      if (!lastEncoded) return;
      canvas.toBlob((blob) => { if (blob) downloadBlob(blob, `veltora-barcode-${fmtEl.value}.png`); }, 'image/png');
    });
    root.querySelector(`#${rootId}-svg`).addEventListener('click', () => {
      if (!lastEncoded) return;
      downloadBlob(new Blob([buildSvg(lastEncoded, lastOpts)], { type: 'image/svg+xml;charset=utf-8' }), `veltora-barcode-${fmtEl.value}.svg`);
    });
    root.querySelector(`#${rootId}-copy`).addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (!lastEncoded) return flashBtn(btn, false);
      try {
        const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        flashBtn(btn, true);
      } catch (_) {
        flashBtn(btn, false);
      }
    });

    render();
  }

  function initBarcode() {
    mountBarcodeUI('tool-barcode-generator', false);
    mountBarcodeUI('mob-barcode-mount', true);
  }

  window.BarcodeGenerator = { encodeBarcode, buildSvg, renderCanvas, init: initBarcode };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBarcode);
  else initBarcode();
})();
