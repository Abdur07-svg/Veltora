const ColorPaletteGenerator = (() => {
  'use strict';

  let dom = {};
  let palette = ['#A6331B', '#2C694E', '#FDF9F1', '#1C1C17', '#D97706'];
  let harmony = 'analogous';
  let baseColor = '#A6331B';

  function init() {
    dom = {
      container: document.getElementById('tool-color-palette-generator'),
      baseInput: document.getElementById('cpg-base-color'),
      baseHex: document.getElementById('cpg-base-hex'),
      harmonySelect: document.getElementById('cpg-harmony'),
      generateBtn: document.getElementById('cpg-generate-btn'),
      randomBtn: document.getElementById('cpg-random-btn'),
      addBtn: document.getElementById('cpg-add-btn'),
      imgBtn: document.getElementById('cpg-img-btn'),
      imgInput: document.getElementById('cpg-img-input'),
      swatches: document.getElementById('cpg-swatches'),
      copyAllBtn: document.getElementById('cpg-copy-all-btn'),
      exportCssBtn: document.getElementById('cpg-export-css-btn'),
      exportJsonBtn: document.getElementById('cpg-export-json-btn'),
      exportPngBtn: document.getElementById('cpg-export-png-btn'),
      resetBtn: document.getElementById('cpg-reset-btn'),
      status: document.getElementById('cpg-status')
    };
    if (!dom.container) return;
    bindEvents();
    renderSwatches();
  }

  function bindEvents() {
    if (dom.baseInput) {
      dom.baseInput.addEventListener('input', () => {
        baseColor = dom.baseInput.value.toUpperCase();
        if (dom.baseHex) dom.baseHex.value = baseColor;
      });
    }
    if (dom.baseHex) {
      dom.baseHex.addEventListener('input', () => {
        const v = dom.baseHex.value.trim();
        if (/^#[0-9a-f]{6}$/i.test(v)) {
          baseColor = v.toUpperCase();
          if (dom.baseInput) dom.baseInput.value = baseColor;
        }
      });
    }
    if (dom.harmonySelect) dom.harmonySelect.addEventListener('change', () => { harmony = dom.harmonySelect.value; generateHarmony(); });
    if (dom.generateBtn) dom.generateBtn.addEventListener('click', generateHarmony);
    if (dom.randomBtn) dom.randomBtn.addEventListener('click', generateRandom);
    if (dom.addBtn) dom.addBtn.addEventListener('click', () => {
      if (palette.length >= 12) { Utils.showToast('Maximum 12 colors per palette.', 'warning'); return; }
      palette.push(randomHex());
      renderSwatches();
    });
    if (dom.imgBtn && dom.imgInput) {
      dom.imgBtn.addEventListener('click', () => dom.imgInput.click());
      dom.imgInput.addEventListener('change', (e) => {
        handleFiles(Array.from(e.target.files || []));
        dom.imgInput.value = '';
      });
    }
    if (dom.copyAllBtn) dom.copyAllBtn.addEventListener('click', copyAllHex);
    if (dom.exportCssBtn) dom.exportCssBtn.addEventListener('click', exportCss);
    if (dom.exportJsonBtn) dom.exportJsonBtn.addEventListener('click', exportJson);
    if (dom.exportPngBtn) dom.exportPngBtn.addEventListener('click', exportPng);
    if (dom.resetBtn) dom.resetBtn.addEventListener('click', reset);
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex(r, g, b) {
    const to = (x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0');
    return (`#${to(r)}${to(g)}${to(b)}`).toUpperCase();
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color);
    };
    return rgbToHex(f(0), f(8), f(4));
  }

  function randomHex() {
    return hslToHex(Math.floor(Math.random() * 360), 45 + Math.floor(Math.random() * 40), 30 + Math.floor(Math.random() * 42));
  }

  function generateHarmony() {
    const rgb = hexToRgb(baseColor);
    const { h, s, l } = rgbToHsl(rgb.r, rgb.g, rgb.b);
    let out = [];
    if (harmony === 'monochromatic') {
      out = [20, 35, 50, 68, 84].map((lv) => hslToHex(h, Math.max(18, s), lv));
    } else if (harmony === 'complementary') {
      out = [
        hslToHex(h, s, Math.max(22, l - 14)),
        hslToHex(h, s, l),
        hslToHex(h, Math.max(15, s - 22), Math.min(86, l + 24)),
        hslToHex(h + 180, s, l),
        hslToHex(h + 180, Math.max(20, s - 12), Math.max(24, l - 14))
      ];
    } else if (harmony === 'analogous') {
      out = [-40, -20, 0, 20, 40].map((d) => hslToHex(h + d, s, l));
    } else if (harmony === 'triadic') {
      out = [
        hslToHex(h, s, l),
        hslToHex(h, Math.max(18, s - 20), Math.min(84, l + 20)),
        hslToHex(h + 120, s, l),
        hslToHex(h + 240, s, l),
        hslToHex(h + 240, Math.max(18, s - 15), Math.max(24, l - 14))
      ];
    } else if (harmony === 'tetradic') {
      out = [
        hslToHex(h, s, l),
        hslToHex(h + 90, s, l),
        hslToHex(h + 180, s, l),
        hslToHex(h + 270, s, l),
        hslToHex(h, Math.max(10, s - 30), 86)
      ];
    } else {
      out = Array.from({ length: 5 }, () => randomHex());
    }
    palette = out;
    renderSwatches();
    if (dom.status) dom.status.textContent = `Generated ${harmony} palette from ${baseColor}.`;
  }

  function generateRandom() {
    baseColor = randomHex();
    if (dom.baseInput) dom.baseInput.value = baseColor;
    if (dom.baseHex) dom.baseHex.value = baseColor;
    generateHarmony();
  }

  async function handleFiles(files) {
    if (!files || !files.length) return;
    const f = files[0];
    if (!f.type.startsWith('image/')) {
      Utils.showToast('Please select a valid image file.', 'warning');
      return;
    }
    const url = URL.createObjectURL(f);
    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      const c = document.createElement('canvas');
      const maxDim = 96;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      c.width = 0; c.height = 0;

      // Simple quantized bucket histogram for dominant distinct colors
      const buckets = new Map();
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 180) continue;
        const rq = Math.round(data[i] / 24) * 24;
        const gq = Math.round(data[i + 1] / 24) * 24;
        const bq = Math.round(data[i + 2] / 24) * 24;
        const key = `${rq},${gq},${bq}`;
        buckets.set(key, (buckets.get(key) || 0) + 1);
      }
      const sorted = Array.from(buckets.entries()).sort((a, b) => b[1] - a[1]);
      const picked = [];
      for (const [key] of sorted) {
        const [r, g, b] = key.split(',').map(Number);
        const tooClose = picked.some((p) => Math.hypot(p.r - r, p.g - g, p.b - b) < 42);
        if (!tooClose) picked.push({ r, g, b });
        if (picked.length >= 6) break;
      }
      if (!picked.length) throw new Error('No opaque colors detected.');
      palette = picked.map((p) => rgbToHex(p.r, p.g, p.b));
      baseColor = palette[0];
      if (dom.baseInput) dom.baseInput.value = baseColor;
      if (dom.baseHex) dom.baseHex.value = baseColor;
      renderSwatches();
      if (dom.status) dom.status.textContent = `Extracted ${palette.length} dominant colors from "${f.name}" locally.`;
      Utils.showToast(`Extracted ${palette.length} colors!`, 'success');
    } catch (err) {
      Utils.showToast('Failed to extract colors: ' + err.message, 'error');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function renderSwatches() {
    if (!dom.swatches) return;
    dom.swatches.innerHTML = '';
    palette.forEach((hex, idx) => {
      const rgb = hexToRgb(hex);
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      const rgbStr = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
      const hslStr = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;

      const card = document.createElement('div');
      card.className = 'cpg-swatch';

      const colorBox = document.createElement('div');
      colorBox.className = 'cpg-swatch-color';
      colorBox.style.backgroundColor = hex;

      const picker = document.createElement('input');
      picker.type = 'color';
      picker.value = hex;
      picker.setAttribute('aria-label', `Edit color ${idx + 1}`);
      picker.addEventListener('input', () => {
        palette[idx] = picker.value.toUpperCase();
        renderSwatches();
      });
      colorBox.appendChild(picker);

      if (palette.length > 2) {
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'cpg-swatch-remove';
        rm.textContent = '×';
        rm.title = 'Remove color';
        rm.addEventListener('click', (e) => {
          e.stopPropagation();
          palette.splice(idx, 1);
          renderSwatches();
        });
        colorBox.appendChild(rm);
      }

      const body = document.createElement('div');
      body.className = 'cpg-swatch-body';
      [
        ['HEX', hex],
        ['RGB', rgbStr],
        ['HSL', hslStr]
      ].forEach(([, val]) => {
        const row = document.createElement('div');
        row.className = 'cpg-code-row';
        const span = document.createElement('span');
        span.textContent = val;
        const cp = document.createElement('button');
        cp.type = 'button';
        cp.textContent = 'Copy';
        cp.addEventListener('click', () => copyValue(val));
        row.appendChild(span);
        row.appendChild(cp);
        body.appendChild(row);
      });

      card.appendChild(colorBox);
      card.appendChild(body);
      dom.swatches.appendChild(card);
    });
  }

  function copyValue(text) {
    navigator.clipboard.writeText(text).then(() => {
      Utils.showToast(`Copied ${text}`, 'success');
    }).catch(() => Utils.showToast('Copy failed. Please copy manually.', 'warning'));
  }

  function copyAllHex() {
    copyValue(palette.join(', '));
  }

  function exportCss() {
    const css = `:root {\n${palette.map((h, i) => `  --palette-${i + 1}: ${h};`).join('\n')}\n}\n`;
    Utils.downloadBlob(new Blob([css], { type: 'text/css;charset=utf-8' }), 'veltora-palette.css');
  }

  function exportJson() {
    const data = palette.map((hex, i) => {
      const rgb = hexToRgb(hex);
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      return { name: `color-${i + 1}`, hex, rgb, hsl };
    });
    Utils.downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }), 'veltora-palette.json');
  }

  function exportPng() {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 420;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    const sw = c.width / palette.length;
    palette.forEach((hex, i) => {
      ctx.fillStyle = hex;
      ctx.fillRect(i * sw, 0, sw, 320);
      ctx.fillStyle = '#1C1C17';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(hex, i * sw + sw / 2, 378);
    });
    c.toBlob((blob) => {
      if (blob) Utils.downloadBlob(blob, 'veltora-palette.png');
      c.width = 0; c.height = 0;
    }, 'image/png');
  }

  function reset() {
    palette = ['#A6331B', '#2C694E', '#FDF9F1', '#1C1C17', '#D97706'];
    baseColor = '#A6331B';
    harmony = 'analogous';
    if (dom.baseInput) dom.baseInput.value = baseColor;
    if (dom.baseHex) dom.baseHex.value = baseColor;
    if (dom.harmonySelect) dom.harmonySelect.value = harmony;
    renderSwatches();
    if (dom.status) dom.status.textContent = 'Default Veltora palette restored.';
  }

  return { init, handleFiles, reset };
})();

window.ColorPaletteGenerator = ColorPaletteGenerator;
