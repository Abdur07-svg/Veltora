const JSONFormatter = (() => {
  'use strict';

  let dom = {};
  let indentMode = '2';

  function init() {
    dom = {
      container: document.getElementById('tool-json-formatter'),
      input: document.getElementById('jf-input'),
      output: document.getElementById('jf-output'),
      status: document.getElementById('jf-status'),
      fileInput: document.getElementById('jf-file-input'),
      uploadBtn: document.getElementById('jf-upload-btn'),
      formatBtn: document.getElementById('jf-format-btn'),
      minifyBtn: document.getElementById('jf-minify-btn'),
      validateBtn: document.getElementById('jf-validate-btn'),
      copyBtn: document.getElementById('jf-copy-btn'),
      downloadBtn: document.getElementById('jf-download-btn'),
      clearBtn: document.getElementById('jf-clear-btn'),
      resetBtn: document.getElementById('jf-reset-btn'),
      sampleBtn: document.getElementById('jf-sample-btn'),
      indentBtns: document.querySelectorAll('.jf-indent-btn'),
      statInChars: document.getElementById('jf-stat-in'),
      statOutChars: document.getElementById('jf-stat-out'),
      statKeys: document.getElementById('jf-stat-keys'),
      statDepth: document.getElementById('jf-stat-depth')
    };
    if (!dom.container) return;
    bindEvents();
  }

  function bindEvents() {
    if (dom.input) {
      let t = null;
      dom.input.addEventListener('input', () => {
        updateCharStats();
        clearTimeout(t);
        t = setTimeout(() => validateOnly(true), 220);
      });
    }
    dom.indentBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        indentMode = btn.dataset.indent || '2';
        dom.indentBtns.forEach((b) => b.classList.toggle('active', b === btn));
        if (dom.input && dom.input.value.trim()) formatJson();
      });
    });
    if (dom.formatBtn) dom.formatBtn.addEventListener('click', formatJson);
    if (dom.minifyBtn) dom.minifyBtn.addEventListener('click', minifyJson);
    if (dom.validateBtn) dom.validateBtn.addEventListener('click', () => validateOnly(false));
    if (dom.copyBtn) dom.copyBtn.addEventListener('click', copyOutput);
    if (dom.downloadBtn) dom.downloadBtn.addEventListener('click', downloadJson);
    if (dom.clearBtn) dom.clearBtn.addEventListener('click', clearAll);
    if (dom.resetBtn) dom.resetBtn.addEventListener('click', reset);
    if (dom.sampleBtn) dom.sampleBtn.addEventListener('click', loadSample);
    if (dom.uploadBtn && dom.fileInput) {
      dom.uploadBtn.addEventListener('click', () => dom.fileInput.click());
      dom.fileInput.addEventListener('change', (e) => {
        handleFiles(Array.from(e.target.files || []));
        dom.fileInput.value = '';
      });
    }
  }

  function getIndent() {
    return indentMode === 'tab' ? '\t' : parseInt(indentMode, 10) || 2;
  }

  function computeJsonStats(value) {
    let keys = 0;
    let maxDepth = 0;
    function walk(node, depth) {
      if (depth > maxDepth) maxDepth = depth;
      if (Array.isArray(node)) {
        for (const item of node) walk(item, depth + 1);
      } else if (node !== null && typeof node === 'object') {
        const k = Object.keys(node);
        keys += k.length;
        for (const key of k) walk(node[key], depth + 1);
      }
    }
    walk(value, 1);
    return { keys, maxDepth };
  }

  function getErrorLocation(raw, errMsg) {
    const posMatch = /position\s+(\d+)/i.exec(errMsg || '');
    if (posMatch) {
      const pos = Math.min(raw.length, Math.max(0, parseInt(posMatch[1], 10)));
      const before = raw.slice(0, pos);
      const lines = before.split('\n');
      return { line: lines.length, col: lines[lines.length - 1].length + 1 };
    }
    const lcMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(errMsg || '');
    if (lcMatch) {
      return { line: parseInt(lcMatch[1], 10), col: parseInt(lcMatch[2], 10) };
    }
    return null;
  }

  function setStatus(kind, msg) {
    if (!dom.status) return;
    dom.status.className = 'v2-status-box' + (kind ? ` ${kind}` : '');
    dom.status.textContent = msg;
  }

  function updateCharStats(parsed) {
    const inLen = dom.input ? dom.input.value.length : 0;
    const outLen = dom.output ? dom.output.value.length : 0;
    if (dom.statInChars) dom.statInChars.textContent = `${inLen.toLocaleString()} in`;
    if (dom.statOutChars) dom.statOutChars.textContent = `${outLen.toLocaleString()} out`;
    if (parsed !== undefined) {
      const st = computeJsonStats(parsed);
      if (dom.statKeys) dom.statKeys.textContent = `${st.keys.toLocaleString()} keys`;
      if (dom.statDepth) dom.statDepth.textContent = `depth ${st.maxDepth}`;
    } else if (!inLen) {
      if (dom.statKeys) dom.statKeys.textContent = '0 keys';
      if (dom.statDepth) dom.statDepth.textContent = 'depth 0';
    }
  }

  function parseSafe(raw) {
    return JSON.parse(raw);
  }

  function handleParseError(raw, err) {
    const msg = err && err.message ? err.message : 'Invalid JSON syntax.';
    const loc = getErrorLocation(raw, msg);
    const detail = loc ? ` (line ${loc.line}, column ${loc.col})` : '';
    setStatus('err', `Invalid JSON${detail}: ${msg}`);
  }

  function validateOnly(silent) {
    if (!dom.input) return;
    const raw = dom.input.value;
    if (!raw.trim()) {
      setStatus('', 'Paste JSON or upload a .json file to validate and format.');
      updateCharStats();
      return;
    }
    try {
      const parsed = parseSafe(raw);
      updateCharStats(parsed);
      const kind = Array.isArray(parsed) ? 'Array' : (parsed === null ? 'Null' : typeof parsed);
      setStatus('ok', `Valid JSON (${kind}). All Unicode and Bengali characters preserved safely.`);
      if (!silent) Utils.showToast('Valid JSON!', 'success');
    } catch (err) {
      handleParseError(raw, err);
      if (!silent) Utils.showToast('Invalid JSON detected.', 'error');
    }
  }

  function formatJson() {
    if (!dom.input || !dom.output) return;
    const raw = dom.input.value;
    if (!raw.trim()) {
      Utils.showToast('Enter JSON text first.', 'warning');
      return;
    }
    try {
      const parsed = parseSafe(raw);
      dom.output.value = JSON.stringify(parsed, null, getIndent());
      updateCharStats(parsed);
      setStatus('ok', 'Formatted successfully with strict safe JSON.parse.');
    } catch (err) {
      handleParseError(raw, err);
    }
  }

  function minifyJson() {
    if (!dom.input || !dom.output) return;
    const raw = dom.input.value;
    if (!raw.trim()) {
      Utils.showToast('Enter JSON text first.', 'warning');
      return;
    }
    try {
      const parsed = parseSafe(raw);
      dom.output.value = JSON.stringify(parsed);
      updateCharStats(parsed);
      setStatus('ok', 'Minified JSON ready to copy or download.');
    } catch (err) {
      handleParseError(raw, err);
    }
  }

  async function handleFiles(files) {
    if (!files || !files.length) return;
    const f = files[0];
    try {
      const text = await f.text();
      if (dom.input) dom.input.value = text;
      formatJson();
      Utils.showToast(`Loaded "${f.name}".`, 'success');
    } catch (err) {
      setStatus('err', `Could not read file: ${err.message}`);
    }
  }

  function copyOutput() {
    const val = (dom.output && dom.output.value) || (dom.input && dom.input.value) || '';
    if (!val.trim()) {
      Utils.showToast('Nothing to copy.', 'warning');
      return;
    }
    navigator.clipboard.writeText(val).then(() => {
      Utils.showToast('JSON copied to clipboard!', 'success');
    }).catch(() => {
      const ta = dom.output && dom.output.value ? dom.output : dom.input;
      ta.select();
      document.execCommand('copy');
      Utils.showToast('JSON copied!', 'success');
    });
  }

  function downloadJson() {
    const val = (dom.output && dom.output.value) || (dom.input && dom.input.value) || '';
    if (!val.trim()) {
      Utils.showToast('Nothing to download.', 'warning');
      return;
    }
    const blob = new Blob([val], { type: 'application/json;charset=utf-8' });
    Utils.downloadBlob(blob, 'formatted.json');
  }

  function loadSample() {
    if (!dom.input) return;
    dom.input.value = JSON.stringify({
      app: 'Veltora',
      version: '2.0',
      privacy: '100% client-side',
      languages: ['English', 'বাংলা', 'हिन्दी'],
      toolsCount: 60,
      offlineReady: true
    });
    formatJson();
  }

  function clearAll() {
    if (dom.input) dom.input.value = '';
    if (dom.output) dom.output.value = '';
    updateCharStats();
    setStatus('', 'Cleared. Paste JSON or upload a file.');
  }

  function reset() {
    indentMode = '2';
    dom.indentBtns.forEach((b) => b.classList.toggle('active', b.dataset.indent === '2'));
    clearAll();
  }

  return { init, handleFiles, reset };
})();

window.JSONFormatter = JSONFormatter;
