(() => {
  'use strict';

  const PRIVACY_NOTICE_HTML = `
    <div class="sec-privacy-note" role="note">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
      <span>Your data stays on your device. Processing happens locally in your browser. Your files and sensitive information are never uploaded to our servers.</span>
    </div>`;

  const ENC_FILE_MAGIC = [86, 76, 84, 69, 78, 67, 48, 49]; // "VLTENC01"

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function toast(msg, type = 'info') {
    if (window.Utils && typeof window.Utils.showToast === 'function') {
      window.Utils.showToast(msg, type);
    }
  }

  function fmtBytes(n) {
    if (!Number.isFinite(n) || n < 0) return '0 B';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function flashCopyButton(btn, ok) {
    if (!btn) return;
    if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
    if (btn._copyTimer) clearTimeout(btn._copyTimer);
    btn.classList.remove('is-copied', 'is-copy-err');
    btn.classList.add(ok ? 'is-copied' : 'is-copy-err');
    btn.textContent = ok ? '✓ Copied!' : 'Copy Failed';
    btn.setAttribute('aria-label', ok ? 'Copied to clipboard' : 'Copy failed');
    btn._copyTimer = setTimeout(() => {
      btn.classList.remove('is-copied', 'is-copy-err');
      btn.textContent = btn.dataset.origLabel || 'Copy';
      btn.removeAttribute('aria-label');
      btn._copyTimer = null;
    }, 1800);
  }

  async function copyText(text, btn) {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); }
      catch (e) { ok = false; }
      ta.remove();
    }
    flashCopyButton(btn, ok);
    toast(ok ? 'Copied to clipboard.' : 'Copy failed — please copy manually.', ok ? 'success' : 'error');
    return ok;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function downloadTxt(content, filename) {
    downloadBlob(new Blob([content], { type: 'text/plain;charset=utf-8' }), filename);
  }

  function bytesToHex(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
    return out;
  }

  function hexToBytes(hex) {
    const clean = String(hex || '').replace(/\s+/g, '');
    if (!clean || clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) return null;
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  function base64UrlToBytes(str) {
    let s = String(str || '').trim().replace(/-/g, '+').replace(/_/g, '/');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('Invalid Base64URL encoding.');
    while (s.length % 4) s += '=';
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function wirePwToggle(btn, input) {
    if (!btn || !input) return;
    btn.addEventListener('click', () => {
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      btn.textContent = hidden ? 'Hide' : 'Show';
      btn.setAttribute('aria-label', hidden ? 'Hide secret' : 'Show secret');
    });
  }

  function wireDropzone(dropEl, inputEl, onFiles) {
    if (!dropEl || !inputEl) return;
    dropEl.addEventListener('click', () => inputEl.click());
    dropEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputEl.click(); }
    });
    inputEl.addEventListener('change', () => {
      if (inputEl.files && inputEl.files.length) onFiles(Array.from(inputEl.files));
      inputEl.value = '';
    });
    dropEl.addEventListener('dragover', (e) => { e.preventDefault(); dropEl.classList.add('drag-over'); });
    dropEl.addEventListener('dragleave', () => dropEl.classList.remove('drag-over'));
    dropEl.addEventListener('drop', (e) => {
      e.preventDefault();
      dropEl.classList.remove('drag-over');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        onFiles(Array.from(e.dataTransfer.files));
      }
    });
  }

  async function deriveAesKeyForDecrypt(password, salt, iterations) {
    const baseKey = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
  }

  function parseVeltoraContainer(uint8) {
    if (!uint8 || uint8.length < 13) {
      throw new Error('File is too small to be a valid .veltora encrypted container.');
    }
    for (let i = 0; i < ENC_FILE_MAGIC.length; i++) {
      if (uint8[i] !== ENC_FILE_MAGIC[i]) {
        throw new Error('Invalid file header — not a Veltora .veltora encrypted file.');
      }
    }
    const headerLen = new DataView(uint8.buffer, uint8.byteOffset, uint8.byteLength).getUint32(8, false);
    if (headerLen <= 0 || headerLen > 1024 * 1024 || 12 + headerLen >= uint8.length) {
      throw new Error('Corrupted .veltora container metadata length.');
    }
    const headerBytes = uint8.slice(12, 12 + headerLen);
    let header;
    try {
      header = JSON.parse(new TextDecoder().decode(headerBytes));
    } catch (_) {
      throw new Error('Corrupted .veltora JSON metadata header.');
    }
    if (
      !header ||
      header.version !== 1 ||
      header.algo !== 'AES-256-GCM' ||
      header.kdf !== 'PBKDF2-SHA256' ||
      !Number.isInteger(header.iterations) ||
      header.iterations < 1000 ||
      header.iterations > 5000000 ||
      typeof header.salt !== 'string' ||
      typeof header.iv !== 'string'
    ) {
      throw new Error('Unsupported or invalid .veltora encryption parameters.');
    }
    const salt = base64UrlToBytes(header.salt);
    const iv = base64UrlToBytes(header.iv);
    if (salt.length < 8 || iv.length !== 12) {
      throw new Error('Invalid salt or IV size in .veltora header.');
    }
    const cipherBytes = uint8.slice(12 + headerLen);
    if (cipherBytes.length < 16) {
      throw new Error('Encrypted payload is truncated or missing authentication tag.');
    }
    return { header, headerBytes, salt, iv, cipherBytes };
  }

  function initFileDecryptor() {
    const root = document.getElementById('tool-file-decryptor');
    if (!root) return null;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-card">
          <div id="fd-drop" class="sec-dropzone" tabindex="0" role="button" aria-label="Upload .veltora encrypted files">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>
            <strong>Drop .veltora files here or click to browse</strong>
            <span>Compatible with Veltora File Encryptor (VLTENC01 · AES-256-GCM · PBKDF2-SHA256)</span>
            <input id="fd-input" type="file" multiple class="sec-hidden" accept=".veltora,application/octet-stream">
          </div>
          <div id="fd-list" class="sec-file-list"></div>
          <div class="sec-grid-2">
            <div class="sec-field">
              <label for="fd-pw">Decryption Password</label>
              <div class="sec-pw-wrap">
                <input id="fd-pw" type="password" class="form-control" autocomplete="current-password" placeholder="Enter encryption password">
                <button type="button" id="fd-pw-tog" class="sec-pw-toggle">Show</button>
              </div>
            </div>
            <div class="sec-alert warn" style="align-self:end;">
              Without the exact password used during encryption, .veltora files cannot be recovered. Corrupted or modified files are rejected by AES-GCM authentication.
            </div>
          </div>
          <div id="fd-progress-wrap" class="sec-field sec-hidden">
            <div class="sec-row-between">
              <span id="fd-progress-lbl" style="font-size:0.8rem;color:var(--text-secondary);">Decrypting...</span>
              <button type="button" id="fd-cancel" class="btn btn-xs btn-ghost">Cancel</button>
            </div>
            <div class="sec-progress"><div id="fd-progress-bar" class="sec-progress-bar"></div></div>
          </div>
          <div id="fd-err" class="sec-alert err sec-hidden"></div>
          <div id="fd-ok" class="sec-alert ok sec-hidden"></div>
          <div id="fd-outputs" class="sec-file-list"></div>
          <div class="sec-row">
            <button type="button" id="fd-decrypt" class="btn btn-primary">Decrypt File(s)</button>
            <button type="button" id="fd-clear" class="btn btn-ghost">Clear All Files</button>
          </div>
        </div>
      </div>`;

    wirePwToggle(root.querySelector('#fd-pw-tog'), root.querySelector('#fd-pw'));
    const listEl = root.querySelector('#fd-list');
    const outEl = root.querySelector('#fd-outputs');
    const errEl = root.querySelector('#fd-err');
    const okEl = root.querySelector('#fd-ok');
    let files = [];
    let activeUrls = [];
    let cancelled = false;

    function revokeUrls() {
      activeUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (_) {} });
      activeUrls = [];
    }

    function renderFiles() {
      listEl.innerHTML = '';
      files.forEach((f, idx) => {
        const row = document.createElement('div');
        row.className = 'sec-file-item';
        row.innerHTML = `
          <div class="sec-file-meta">
            <strong>${esc(f.name)}</strong>
            <span>${fmtBytes(f.size)}</span>
          </div>
          <button type="button" class="sec-copy-mini" data-rm="${idx}">Remove</button>`;
        row.querySelector('[data-rm]').addEventListener('click', () => {
          files.splice(idx, 1);
          renderFiles();
        });
        listEl.appendChild(row);
      });
    }

    function addFiles(newFiles) {
      errEl.classList.add('sec-hidden');
      okEl.classList.add('sec-hidden');
      Array.from(newFiles || []).forEach((f) => files.push(f));
      renderFiles();
    }

    wireDropzone(root.querySelector('#fd-drop'), root.querySelector('#fd-input'), addFiles);

    root.querySelector('#fd-cancel').addEventListener('click', () => { cancelled = true; });
    root.querySelector('#fd-clear').addEventListener('click', () => {
      files = [];
      revokeUrls();
      renderFiles();
      outEl.innerHTML = '';
      errEl.classList.add('sec-hidden');
      okEl.classList.add('sec-hidden');
    });

    root.querySelector('#fd-decrypt').addEventListener('click', async () => {
      errEl.classList.add('sec-hidden');
      okEl.classList.add('sec-hidden');
      revokeUrls();
      outEl.innerHTML = '';

      if (!files.length) {
        errEl.textContent = 'Select at least one .veltora file to decrypt.';
        return errEl.classList.remove('sec-hidden');
      }
      const pw = root.querySelector('#fd-pw').value;
      if (!pw) {
        errEl.textContent = 'Enter the decryption password.';
        return errEl.classList.remove('sec-hidden');
      }

      const pWrap = root.querySelector('#fd-progress-wrap');
      const pLbl = root.querySelector('#fd-progress-lbl');
      const pBar = root.querySelector('#fd-progress-bar');
      pWrap.classList.remove('sec-hidden');
      cancelled = false;

      let okCount = 0;
      const errors = [];

      for (let i = 0; i < files.length; i++) {
        if (cancelled) break;
        const f = files[i];
        pLbl.textContent = `Decrypting ${i + 1} of ${files.length}: ${f.name}`;
        pBar.style.width = `${Math.round((i / files.length) * 100)}%`;

        try {
          const raw = new Uint8Array(await f.arrayBuffer());
          const { header, headerBytes, salt, iv, cipherBytes } = parseVeltoraContainer(raw);
          const key = await deriveAesKeyForDecrypt(pw, salt, header.iterations);
          const plainBuf = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv, additionalData: headerBytes },
            key,
            cipherBytes
          );
          const origName = (typeof header.name === 'string' && header.name.trim())
            ? header.name.trim().replace(/[\\/]/g, '_')
            : f.name.replace(/\.veltora$/i, '') || 'decrypted-file';
          const origMime = (typeof header.mime === 'string' && header.mime.trim())
            ? header.mime.trim()
            : 'application/octet-stream';
          const outBlob = new Blob([plainBuf], { type: origMime });
          const objUrl = URL.createObjectURL(outBlob);
          activeUrls.push(objUrl);

          const outRow = document.createElement('div');
          outRow.className = 'sec-file-item';
          const meta = document.createElement('div');
          meta.className = 'sec-file-meta';
          const title = document.createElement('strong');
          title.textContent = origName;
          const info = document.createElement('span');
          info.textContent = `${origMime} · ${fmtBytes(plainBuf.byteLength)} · PBKDF2 ${header.iterations.toLocaleString()} iter`;
          meta.appendChild(title);
          meta.appendChild(info);

          const dlBtn = document.createElement('a');
          dlBtn.className = 'btn btn-xs btn-primary';
          dlBtn.href = objUrl;
          dlBtn.download = origName;
          dlBtn.textContent = 'Download';
          outRow.appendChild(meta);
          outRow.appendChild(dlBtn);
          outEl.appendChild(outRow);
          okCount++;
        } catch (err) {
          const msg = err && err.name === 'OperationError'
            ? 'Wrong password or corrupted/tampered encrypted data.'
            : (err && err.message) || 'Failed to decrypt file.';
          errors.push(`${f.name}: ${msg}`);
        }
      }

      pBar.style.width = '100%';
      pWrap.classList.add('sec-hidden');

      if (okCount > 0) {
        okEl.textContent = `Successfully decrypted ${okCount} file(s). Click Download to save.`;
        okEl.classList.remove('sec-hidden');
      }
      if (errors.length) {
        errEl.textContent = errors.join(' | ');
        errEl.classList.remove('sec-hidden');
      }
    });

    return { handleFiles: addFiles };
  }

  function initHashGenerator() {
    const root = document.getElementById('tool-hash-generator');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-grid-2">
          <div class="sec-card">
            <h3 class="sec-card-title">Input &amp; Algorithm</h3>
            <div class="sec-tabs">
              <button type="button" id="hg-tab-text" class="sec-tab active">Text Input</button>
              <button type="button" id="hg-tab-file" class="sec-tab">File Input</button>
            </div>
            <div id="hg-text-pane" class="sec-field">
              <label for="hg-text">Text to Hash (Unicode supported)</label>
              <textarea id="hg-text" rows="6" class="form-control sec-mono-area" placeholder="Type or paste text to hash..."></textarea>
            </div>
            <div id="hg-file-pane" class="sec-field sec-hidden">
              <div id="hg-drop" class="sec-dropzone" tabindex="0" role="button" aria-label="Upload file to hash">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                <strong>Drop a file here or click to browse</strong>
                <span>Processed via Web Crypto digest (loads file into browser memory — not streamed)</span>
                <input id="hg-input" type="file" class="sec-hidden">
              </div>
              <div id="hg-file-info" class="sec-meta-box sec-hidden"></div>
            </div>
            <div class="sec-field">
              <label for="hg-algo">Algorithm</label>
              <select id="hg-algo" class="form-control">
                <option value="SHA-256" selected>SHA-256 (Recommended)</option>
                <option value="SHA-384">SHA-384</option>
                <option value="SHA-512">SHA-512</option>
              </select>
            </div>
            <div id="hg-err" class="sec-alert err sec-hidden"></div>
            <div class="sec-row">
              <button type="button" id="hg-gen" class="btn btn-primary">Generate Hash</button>
              <button type="button" id="hg-clear" class="btn btn-ghost">Clear</button>
            </div>
          </div>
          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Calculated Hash</h3>
              <div class="sec-row" style="gap:6px;">
                <button type="button" id="hg-copy" class="btn btn-xs btn-secondary">Copy</button>
                <button type="button" id="hg-dl" class="btn btn-xs btn-secondary">Download TXT</button>
              </div>
            </div>
            <div class="sec-stats-row">
              <div class="sec-stat"><span>Input Type</span><strong id="hg-stat-type">Text</strong></div>
              <div class="sec-stat"><span>Size</span><strong id="hg-stat-size">0 B</strong></div>
              <div class="sec-stat"><span>Algorithm</span><strong id="hg-stat-algo">SHA-256</strong></div>
            </div>
            <textarea id="hg-out" rows="4" readonly class="form-control sec-mono-area" placeholder="Hexadecimal hash output will appear here..."></textarea>
            <div class="sec-field">
              <label for="hg-compare">Compare with another hash (optional)</label>
              <input id="hg-compare" type="text" class="form-control sec-mono-input" placeholder="Paste second hash to compare...">
            </div>
            <div id="hg-cmp-res" class="sec-alert sec-hidden"></div>
            <p style="font-size:0.75rem;color:var(--text-muted);margin:0;">
              Legacy algorithms MD5 and SHA-1 are intentionally excluded as they are vulnerable to collision attacks.
            </p>
          </div>
        </div>
      </div>`;

    let mode = 'text';
    let selectedFile = null;
    const outEl = root.querySelector('#hg-out');
    const errEl = root.querySelector('#hg-err');
    const cmpIn = root.querySelector('#hg-compare');
    const cmpRes = root.querySelector('#hg-cmp-res');

    function setMode(m) {
      mode = m;
      root.querySelector('#hg-tab-text').classList.toggle('active', m === 'text');
      root.querySelector('#hg-tab-file').classList.toggle('active', m === 'file');
      root.querySelector('#hg-text-pane').classList.toggle('sec-hidden', m !== 'text');
      root.querySelector('#hg-file-pane').classList.toggle('sec-hidden', m !== 'file');
      root.querySelector('#hg-stat-type').textContent = m === 'text' ? 'Text' : 'File';
    }

    function updateCompare() {
      const a = outEl.value.trim().toLowerCase();
      const b = cmpIn.value.trim().toLowerCase().replace(/\s+/g, '');
      if (!a || !b) return cmpRes.classList.add('sec-hidden');
      cmpRes.classList.remove('sec-hidden', 'ok', 'err');
      if (a === b) {
        cmpRes.classList.add('ok');
        cmpRes.textContent = 'MATCH — Both hash values are identical.';
      } else {
        cmpRes.classList.add('err');
        cmpRes.textContent = 'MISMATCH — Hash values do not match.';
      }
    }

    root.querySelector('#hg-tab-text').addEventListener('click', () => setMode('text'));
    root.querySelector('#hg-tab-file').addEventListener('click', () => setMode('file'));
    cmpIn.addEventListener('input', updateCompare);

    wireDropzone(root.querySelector('#hg-drop'), root.querySelector('#hg-input'), (list) => {
      selectedFile = list[0] || null;
      const info = root.querySelector('#hg-file-info');
      if (selectedFile) {
        info.textContent = `${selectedFile.name} (${fmtBytes(selectedFile.size)})`;
        info.classList.remove('sec-hidden');
        root.querySelector('#hg-stat-size').textContent = fmtBytes(selectedFile.size);
      }
    });

    root.querySelector('#hg-gen').addEventListener('click', async () => {
      errEl.classList.add('sec-hidden');
      const algo = root.querySelector('#hg-algo').value;
      root.querySelector('#hg-stat-algo').textContent = algo;
      try {
        let buf;
        if (mode === 'file') {
          if (!selectedFile) {
            errEl.textContent = 'Please select a file first.';
            return errEl.classList.remove('sec-hidden');
          }
          if (selectedFile.size > 512 * 1024 * 1024) {
            errEl.textContent = 'File exceeds 512 MB browser-memory hashing limit.';
            return errEl.classList.remove('sec-hidden');
          }
          buf = await selectedFile.arrayBuffer();
          root.querySelector('#hg-stat-size').textContent = fmtBytes(selectedFile.size);
        } else {
          const encoded = new TextEncoder().encode(root.querySelector('#hg-text').value);
          buf = encoded.buffer;
          root.querySelector('#hg-stat-size').textContent = fmtBytes(encoded.byteLength);
        }
        const digest = await crypto.subtle.digest(algo, buf);
        outEl.value = bytesToHex(digest);
        updateCompare();
      } catch (_) {
        errEl.textContent = 'Hashing failed — check available memory and try again.';
        errEl.classList.remove('sec-hidden');
      }
    });

    root.querySelector('#hg-copy').addEventListener('click', (e) => {
      if (!outEl.value) return toast('Generate a hash first.', 'warning');
      copyText(outEl.value, e.currentTarget);
    });
    root.querySelector('#hg-dl').addEventListener('click', () => {
      if (!outEl.value) return toast('Generate a hash first.', 'warning');
      const algo = root.querySelector('#hg-algo').value;
      const label = mode === 'file' && selectedFile ? selectedFile.name : 'text-input';
      downloadTxt(`${algo} (${label})\n${outEl.value}\n`, `veltora-hash-${algo.toLowerCase()}.txt`);
    });
    root.querySelector('#hg-clear').addEventListener('click', () => {
      root.querySelector('#hg-text').value = '';
      selectedFile = null;
      root.querySelector('#hg-file-info').classList.add('sec-hidden');
      outEl.value = '';
      cmpIn.value = '';
      cmpRes.classList.add('sec-hidden');
      errEl.classList.add('sec-hidden');
      root.querySelector('#hg-stat-size').textContent = '0 B';
    });
  }

  function initFileChecksumVerifier() {
    const root = document.getElementById('tool-file-checksum-verifier');
    if (!root) return null;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-card">
          <div id="fcv-drop" class="sec-dropzone" tabindex="0" role="button" aria-label="Upload file to verify checksum">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
            <strong>Drop a file here or click to browse</strong>
            <span>Calculate SHA-256 / SHA-384 / SHA-512 locally (file loaded into browser RAM)</span>
            <input id="fcv-input" type="file" class="sec-hidden">
          </div>
          <div id="fcv-file-meta" class="sec-meta-box sec-hidden"></div>
          <div class="sec-grid-2">
            <div class="sec-field">
              <label for="fcv-algo">Checksum Algorithm</label>
              <select id="fcv-algo" class="form-control">
                <option value="SHA-256" selected>SHA-256 (64 hex chars)</option>
                <option value="SHA-384">SHA-384 (96 hex chars)</option>
                <option value="SHA-512">SHA-512 (128 hex chars)</option>
              </select>
            </div>
            <div class="sec-field">
              <label for="fcv-expected">Expected Checksum</label>
              <input id="fcv-expected" type="text" class="form-control sec-mono-input" placeholder="Paste trusted expected hex checksum...">
            </div>
          </div>
          <div id="fcv-verdict" class="sec-alert sec-hidden" role="status"></div>
          <div class="sec-field">
            <div class="sec-row-between">
              <label for="fcv-calc">Calculated Checksum</label>
              <div class="sec-row" style="gap:6px;">
                <button type="button" id="fcv-copy" class="btn btn-xs btn-secondary">Copy</button>
                <button type="button" id="fcv-dl" class="btn btn-xs btn-secondary">Download Report</button>
              </div>
            </div>
            <input id="fcv-calc" type="text" readonly class="form-control sec-mono-input" placeholder="Calculated checksum will appear here...">
          </div>
          <div class="sec-row">
            <button type="button" id="fcv-verify" class="btn btn-primary">Verify Checksum</button>
            <button type="button" id="fcv-clear" class="btn btn-ghost">Clear</button>
          </div>
          <p style="font-size:0.75rem;color:var(--text-muted);margin:0;">
            Note: A matching checksum confirms file integrity against a trusted expected value — it does not prove who created the file or guarantee it is safe from malware.
          </p>
        </div>
      </div>`;

    const EXPECTED_HEX_LEN = { 'SHA-256': 64, 'SHA-384': 96, 'SHA-512': 128 };
    let file = null;
    const metaEl = root.querySelector('#fcv-file-meta');
    const calcEl = root.querySelector('#fcv-calc');
    const expEl = root.querySelector('#fcv-expected');
    const verdictEl = root.querySelector('#fcv-verdict');

    function setFile(list) {
      file = list && list[0] ? list[0] : null;
      calcEl.value = '';
      verdictEl.classList.add('sec-hidden');
      if (file) {
        metaEl.textContent = `Selected: ${file.name} (${fmtBytes(file.size)})`;
        metaEl.classList.remove('sec-hidden');
      } else {
        metaEl.classList.add('sec-hidden');
      }
    }

    wireDropzone(root.querySelector('#fcv-drop'), root.querySelector('#fcv-input'), setFile);

    root.querySelector('#fcv-verify').addEventListener('click', async () => {
      verdictEl.classList.remove('sec-hidden', 'ok', 'err', 'warn');
      if (!file) {
        verdictEl.classList.add('warn');
        verdictEl.textContent = 'Please select a file first.';
        return;
      }
      const algo = root.querySelector('#fcv-algo').value;
      const expected = expEl.value.trim().toLowerCase().replace(/\s+/g, '');
      const neededLen = EXPECTED_HEX_LEN[algo];
      try {
        const buf = await file.arrayBuffer();
        const digest = await crypto.subtle.digest(algo, buf);
        const calc = bytesToHex(digest);
        calcEl.value = calc;

        if (!expected) {
          verdictEl.classList.add('warn');
          verdictEl.textContent = `${algo} checksum calculated. Paste an expected checksum to compare.`;
          return;
        }
        if (!/^[0-9a-f]+$/.test(expected) || expected.length !== neededLen) {
          verdictEl.classList.add('warn');
          verdictEl.textContent = `INVALID — Expected ${algo} checksum must be exactly ${neededLen} hexadecimal characters.`;
          return;
        }
        if (calc === expected) {
          verdictEl.classList.add('ok');
          verdictEl.textContent = `MATCH — File ${algo} checksum matches the expected value.`;
        } else {
          verdictEl.classList.add('err');
          verdictEl.textContent = `MISMATCH — File ${algo} checksum does NOT match the expected value.`;
        }
      } catch (_) {
        verdictEl.classList.add('err');
        verdictEl.textContent = 'Failed to compute checksum in browser memory.';
      }
    });

    root.querySelector('#fcv-copy').addEventListener('click', (e) => {
      if (!calcEl.value) return toast('Calculate a checksum first.', 'warning');
      copyText(calcEl.value, e.currentTarget);
    });
    root.querySelector('#fcv-dl').addEventListener('click', () => {
      if (!calcEl.value || !file) return toast('Calculate a checksum first.', 'warning');
      const algo = root.querySelector('#fcv-algo').value;
      const report = [
        'Veltora File Checksum Report',
        `File: ${file.name}`,
        `Size: ${fmtBytes(file.size)}`,
        `Algorithm: ${algo}`,
        `Calculated: ${calcEl.value}`,
        `Expected: ${expEl.value.trim() || '(not provided)'}`,
        `Verdict: ${verdictEl.textContent || ''}`,
        ''
      ].join('\n');
      downloadTxt(report, `veltora-checksum-${file.name}.txt`);
    });
    root.querySelector('#fcv-clear').addEventListener('click', () => {
      setFile([]);
      expEl.value = '';
    });

    return { handleFiles: setFile };
  }

  function initHmacGenerator() {
    const root = document.getElementById('tool-hmac-generator');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-card">
          <div class="sec-tabs">
            <button type="button" id="hm-tab-gen" class="sec-tab active">Generate HMAC</button>
            <button type="button" id="hm-tab-ver" class="sec-tab">Verify HMAC</button>
          </div>
          <div class="sec-grid-2">
            <div class="sec-field">
              <label for="hm-msg">Message</label>
              <textarea id="hm-msg" rows="5" class="form-control sec-mono-area" placeholder="Enter message to sign or verify..."></textarea>
            </div>
            <div class="sec-field" style="gap:10px;">
              <div class="sec-field">
                <label for="hm-key">Secret Key</label>
                <div class="sec-pw-wrap">
                  <input id="hm-key" type="password" class="form-control" autocomplete="off" placeholder="Enter shared secret key">
                  <button type="button" id="hm-key-tog" class="sec-pw-toggle">Show</button>
                </div>
              </div>
              <div class="sec-field">
                <label for="hm-algo">Algorithm</label>
                <select id="hm-algo" class="form-control">
                  <option value="SHA-256" selected>HMAC-SHA-256</option>
                  <option value="SHA-384">HMAC-SHA-384</option>
                  <option value="SHA-512">HMAC-SHA-512</option>
                </select>
              </div>
            </div>
          </div>
          <div id="hm-gen-pane" class="sec-field">
            <div class="sec-row-between">
              <label for="hm-out">HMAC Signature (Hex)</label>
              <button type="button" id="hm-copy" class="btn btn-xs btn-secondary">Copy</button>
            </div>
            <textarea id="hm-out" rows="3" readonly class="form-control sec-mono-area" placeholder="Generated HMAC will appear here..."></textarea>
          </div>
          <div id="hm-ver-pane" class="sec-field sec-hidden">
            <label for="hm-exp">Expected HMAC Signature (Hex)</label>
            <input id="hm-exp" type="text" class="form-control sec-mono-input" placeholder="Paste expected hexadecimal HMAC...">
          </div>
          <div id="hm-res" class="sec-alert sec-hidden" role="status"></div>
          <div class="sec-row">
            <button type="button" id="hm-run" class="btn btn-primary">Generate HMAC</button>
            <button type="button" id="hm-clear" class="btn btn-ghost">Clear</button>
          </div>
          <p style="font-size:0.75rem;color:var(--text-muted);margin:0;">
            HMAC uses Web Crypto <code>sign()</code> / <code>verify()</code> locally. Both parties must share the exact same secret key to generate and verify signatures.
          </p>
        </div>
      </div>`;

    wirePwToggle(root.querySelector('#hm-key-tog'), root.querySelector('#hm-key'));
    let mode = 'gen';
    const resEl = root.querySelector('#hm-res');
    const outEl = root.querySelector('#hm-out');
    const runBtn = root.querySelector('#hm-run');

    function setMode(m) {
      mode = m;
      root.querySelector('#hm-tab-gen').classList.toggle('active', m === 'gen');
      root.querySelector('#hm-tab-ver').classList.toggle('active', m === 'ver');
      root.querySelector('#hm-gen-pane').classList.toggle('sec-hidden', m !== 'gen');
      root.querySelector('#hm-ver-pane').classList.toggle('sec-hidden', m !== 'ver');
      runBtn.textContent = m === 'gen' ? 'Generate HMAC' : 'Verify HMAC';
      resEl.classList.add('sec-hidden');
    }

    root.querySelector('#hm-tab-gen').addEventListener('click', () => setMode('gen'));
    root.querySelector('#hm-tab-ver').addEventListener('click', () => setMode('ver'));

    runBtn.addEventListener('click', async () => {
      resEl.classList.add('sec-hidden');
      const msg = root.querySelector('#hm-msg').value;
      const keyStr = root.querySelector('#hm-key').value;
      const hash = root.querySelector('#hm-algo').value;
      if (!keyStr) {
        resEl.className = 'sec-alert err';
        resEl.textContent = 'Enter a secret key.';
        return resEl.classList.remove('sec-hidden');
      }
      try {
        const enc = new TextEncoder();
        const key = await crypto.subtle.importKey(
          'raw', enc.encode(keyStr), { name: 'HMAC', hash }, false, ['sign', 'verify']
        );
        if (mode === 'gen') {
          const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
          outEl.value = bytesToHex(sig);
          resEl.className = 'sec-alert ok';
          resEl.textContent = `HMAC-${hash} signature generated locally.`;
        } else {
          const sigBytes = hexToBytes(root.querySelector('#hm-exp').value);
          if (!sigBytes) {
            resEl.className = 'sec-alert warn';
            resEl.textContent = 'Expected HMAC must be a valid even-length hexadecimal string.';
            return resEl.classList.remove('sec-hidden');
          }
          const ok = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(msg));
          resEl.className = ok ? 'sec-alert ok' : 'sec-alert err';
          resEl.textContent = ok
            ? `MATCH — Valid HMAC-${hash} signature.`
            : `MISMATCH — Signature does not match this message and secret key.`;
        }
        resEl.classList.remove('sec-hidden');
      } catch (_) {
        resEl.className = 'sec-alert err';
        resEl.textContent = 'HMAC operation failed.';
        resEl.classList.remove('sec-hidden');
      }
    });

    root.querySelector('#hm-copy').addEventListener('click', (e) => {
      if (!outEl.value) return toast('Generate an HMAC first.', 'warning');
      copyText(outEl.value, e.currentTarget);
    });
    root.querySelector('#hm-clear').addEventListener('click', () => {
      root.querySelector('#hm-msg').value = '';
      root.querySelector('#hm-key').value = '';
      root.querySelector('#hm-exp').value = '';
      outEl.value = '';
      resEl.classList.add('sec-hidden');
    });
  }

  function makeUuidV4() {
    if (typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = bytesToHex(b);
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  function initUuidGenerator() {
    const root = document.getElementById('tool-uuid-generator');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-grid-2">
          <div class="sec-card">
            <h3 class="sec-card-title">UUID v4 Settings</h3>
            <div class="sec-field">
              <label for="uu-qty">Quantity (1–1000)</label>
              <input id="uu-qty" type="number" min="1" max="1000" value="5" class="form-control">
            </div>
            <div class="sec-checks">
              <label class="sec-check"><input type="checkbox" id="uu-upper"> Uppercase (A–F)</label>
              <label class="sec-check"><input type="checkbox" id="uu-hyphen" checked> Include hyphens</label>
            </div>
            <div class="sec-row">
              <button type="button" id="uu-gen" class="btn btn-primary">Generate UUIDs</button>
              <button type="button" id="uu-clear" class="btn btn-ghost">Clear</button>
            </div>
            <p style="font-size:0.76rem;color:var(--text-muted);margin:0;">
              UUID v4 identifiers use 122 bits of cryptographically secure randomness via <code>crypto.randomUUID()</code> / <code>crypto.getRandomValues()</code>.
            </p>
          </div>
          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Generated UUIDs</h3>
              <div class="sec-row" style="gap:6px;">
                <button type="button" id="uu-copy-all" class="btn btn-xs btn-secondary">Copy All</button>
                <button type="button" id="uu-dl" class="btn btn-xs btn-secondary">Download TXT</button>
              </div>
            </div>
            <div id="uu-list" class="sec-output-list"></div>
          </div>
        </div>
      </div>`;

    let last = [];
    const listEl = root.querySelector('#uu-list');

    function render() {
      listEl.innerHTML = '';
      if (!last.length) {
        listEl.innerHTML = '<div class="sec-alert">No UUIDs yet. Click Generate UUIDs.</div>';
        return;
      }
      last.slice(0, 200).forEach((u) => {
        const row = document.createElement('div');
        row.className = 'sec-output-item';
        const span = document.createElement('span');
        span.className = 'sec-output-val';
        span.textContent = u;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sec-copy-mini';
        btn.textContent = 'Copy';
        btn.addEventListener('click', () => copyText(u, btn));
        row.appendChild(span);
        row.appendChild(btn);
        listEl.appendChild(row);
      });
      if (last.length > 200) {
        const more = document.createElement('div');
        more.className = 'sec-meta-box';
        more.textContent = `Showing first 200 of ${last.length} UUIDs. Use Copy All or Download TXT for the full list.`;
        listEl.appendChild(more);
      }
    }

    function generate() {
      const qty = Math.max(1, Math.min(1000, parseInt(root.querySelector('#uu-qty').value, 10) || 1));
      const upper = root.querySelector('#uu-upper').checked;
      const hyphens = root.querySelector('#uu-hyphen').checked;
      last = [];
      for (let i = 0; i < qty; i++) {
        let u = makeUuidV4();
        if (!hyphens) u = u.replace(/-/g, '');
        if (upper) u = u.toUpperCase();
        last.push(u);
      }
      render();
    }

    root.querySelector('#uu-gen').addEventListener('click', generate);
    root.querySelector('#uu-clear').addEventListener('click', () => { last = []; render(); });
    root.querySelector('#uu-copy-all').addEventListener('click', (e) => {
      if (!last.length) return toast('Generate UUIDs first.', 'warning');
      copyText(last.join('\n'), e.currentTarget);
    });
    root.querySelector('#uu-dl').addEventListener('click', () => {
      if (!last.length) return toast('Generate UUIDs first.', 'warning');
      downloadTxt(last.join('\n') + '\n', 'veltora-uuids.txt');
    });
    generate();
  }

  function initJwtDecoder() {
    const root = document.getElementById('tool-jwt-decoder');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-card">
          <div class="sec-field">
            <label for="jw-in">JWT Token</label>
            <textarea id="jw-in" rows="4" class="form-control sec-mono-area" placeholder="Paste eyJhbGciOi... token here"></textarea>
          </div>
          <div class="sec-row">
            <button type="button" id="jw-decode" class="btn btn-primary">Decode JWT</button>
            <button type="button" id="jw-copy-all" class="btn btn-secondary">Copy Decoded JSON</button>
            <button type="button" id="jw-clear" class="btn btn-ghost">Clear</button>
          </div>
          <div id="jw-status" class="sec-alert sec-hidden" role="status"></div>
          <div id="jw-badges" class="sec-row sec-hidden">
            <span class="sec-badge">Decoded Locally</span>
            <span class="sec-badge">Structurally Valid</span>
            <span class="sec-badge sec-badge-warn">Signature NOT Verified</span>
          </div>
          <div class="sec-grid-2">
            <div class="sec-field">
              <div class="sec-row-between">
                <label>Header</label>
                <button type="button" id="jw-copy-h" class="btn btn-xs btn-secondary">Copy Header</button>
              </div>
              <pre id="jw-header" class="sec-pre"></pre>
            </div>
            <div class="sec-field">
              <div class="sec-row-between">
                <label>Payload</label>
                <button type="button" id="jw-copy-p" class="btn btn-xs btn-secondary">Copy Payload</button>
              </div>
              <pre id="jw-payload" class="sec-pre"></pre>
            </div>
          </div>
          <div class="sec-field">
            <label>Signature (Base64URL — raw, unverified)</label>
            <pre id="jw-sig" class="sec-pre"></pre>
          </div>
          <div id="jw-claims" class="sec-kv-grid"></div>
          <p style="font-size:0.75rem;color:var(--text-muted);margin:0;">
            JWT payloads are Base64URL-encoded, not encrypted. Never assume a decoded token is authentic — signature verification requires the issuer's secret or public key.
          </p>
        </div>
      </div>`;

    const statusEl = root.querySelector('#jw-status');
    const badgesEl = root.querySelector('#jw-badges');
    const hEl = root.querySelector('#jw-header');
    const pEl = root.querySelector('#jw-payload');
    const sEl = root.querySelector('#jw-sig');
    const claimsEl = root.querySelector('#jw-claims');
    let decodedObj = null;

    function fmtEpoch(val) {
      if (typeof val !== 'number' || !Number.isFinite(val)) return String(val);
      return `${val} (${new Date(val * 1000).toLocaleString()})`;
    }

    function decode() {
      decodedObj = null;
      hEl.textContent = '';
      pEl.textContent = '';
      sEl.textContent = '';
      claimsEl.innerHTML = '';
      badgesEl.classList.add('sec-hidden');
      const token = root.querySelector('#jw-in').value.trim();
      if (!token) {
        statusEl.className = 'sec-alert warn';
        statusEl.textContent = 'Paste a JWT token to decode.';
        return statusEl.classList.remove('sec-hidden');
      }
      const parts = token.split('.');
      if (parts.length !== 3) {
        statusEl.className = 'sec-alert err';
        statusEl.textContent = `Invalid JWT structure: expected 3 dot-separated parts, got ${parts.length}.`;
        return statusEl.classList.remove('sec-hidden');
      }
      try {
        const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0])));
        const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1])));
        decodedObj = { header, payload, signature: parts[2] };
        hEl.textContent = JSON.stringify(header, null, 2);
        pEl.textContent = JSON.stringify(payload, null, 2);
        sEl.textContent = parts[2] || '(empty)';
        badgesEl.classList.remove('sec-hidden');

        const known = [
          ['iss', 'Issuer'], ['sub', 'Subject'], ['aud', 'Audience'],
          ['exp', 'Expires At'], ['nbf', 'Not Before'], ['iat', 'Issued At'], ['jti', 'JWT ID']
        ];
        known.forEach(([k, lbl]) => {
          if (payload && Object.prototype.hasOwnProperty.call(payload, k)) {
            const box = document.createElement('div');
            box.className = 'sec-kv';
            const lk = document.createElement('span');
            lk.textContent = `${k} · ${lbl}`;
            const lv = document.createElement('strong');
            lv.textContent = (k === 'exp' || k === 'nbf' || k === 'iat') ? fmtEpoch(payload[k]) : String(payload[k]);
            box.appendChild(lk);
            box.appendChild(lv);
            claimsEl.appendChild(box);
          }
        });

        const nowSec = Math.floor(Date.now() / 1000);
        if (payload && typeof payload.exp === 'number' && payload.exp < nowSec) {
          statusEl.className = 'sec-alert warn';
          statusEl.textContent = 'Token is EXPIRED based on your device clock. Signature has NOT been verified.';
        } else {
          statusEl.className = 'sec-alert ok';
          statusEl.textContent = 'Decoded locally. Structure is valid — signature has NOT been verified.';
        }
        statusEl.classList.remove('sec-hidden');
      } catch (err) {
        statusEl.className = 'sec-alert err';
        statusEl.textContent = `Decoding failed: ${(err && err.message) || 'Invalid Base64URL or JSON payload.'}`;
        statusEl.classList.remove('sec-hidden');
      }
    }

    root.querySelector('#jw-decode').addEventListener('click', decode);
    root.querySelector('#jw-copy-h').addEventListener('click', (e) => {
      if (!decodedObj) return toast('Decode a JWT first.', 'warning');
      copyText(JSON.stringify(decodedObj.header, null, 2), e.currentTarget);
    });
    root.querySelector('#jw-copy-p').addEventListener('click', (e) => {
      if (!decodedObj) return toast('Decode a JWT first.', 'warning');
      copyText(JSON.stringify(decodedObj.payload, null, 2), e.currentTarget);
    });
    root.querySelector('#jw-copy-all').addEventListener('click', (e) => {
      if (!decodedObj) return toast('Decode a JWT first.', 'warning');
      copyText(JSON.stringify(decodedObj, null, 2), e.currentTarget);
    });
    root.querySelector('#jw-clear').addEventListener('click', () => {
      root.querySelector('#jw-in').value = '';
      decodedObj = null;
      hEl.textContent = ''; pEl.textContent = ''; sEl.textContent = '';
      claimsEl.innerHTML = '';
      statusEl.classList.add('sec-hidden');
      badgesEl.classList.add('sec-hidden');
    });
  }

  function base32ToBytes(input) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const clean = String(input || '').toUpperCase().replace(/[\s=-]+/g, '');
    if (!clean) throw new Error('Secret key is empty.');
    let bits = 0, val = 0;
    const out = [];
    for (let i = 0; i < clean.length; i++) {
      const idx = alphabet.indexOf(clean[i]);
      if (idx === -1) throw new Error(`Invalid Base32 character "${clean[i]}".`);
      val = (val << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        out.push((val >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }
    return new Uint8Array(out);
  }

  async function computeTotp(secretBase32, { digits = 6, period = 30, algo = 'SHA-1', timestampMs = Date.now() } = {}) {
    const keyBytes = base32ToBytes(secretBase32);
    const counter = Math.floor(Math.floor(timestampMs / 1000) / period);
    const counterBuf = new ArrayBuffer(8);
    const view = new DataView(counterBuf);
    const hi = Math.floor(counter / 0x100000000);
    const lo = counter >>> 0;
    view.setUint32(0, hi, false);
    view.setUint32(4, lo, false);

    const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: algo }, false, ['sign']);
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counterBuf));
    const offset = mac[mac.length - 1] & 0x0f;
    const binCode =
      ((mac[offset] & 0x7f) << 24) |
      ((mac[offset + 1] & 0xff) << 16) |
      ((mac[offset + 2] & 0xff) << 8) |
      (mac[offset + 3] & 0xff);
    const mod = Math.pow(10, digits);
    return String(binCode % mod).padStart(digits, '0');
  }

  function initTotpAuthenticator() {
    const root = document.getElementById('tool-totp-authenticator');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-grid-2">
          <div class="sec-card">
            <h3 class="sec-card-title">TOTP Secret (RFC 6238)</h3>
            <div class="sec-field">
              <label for="tp-secret">Base32 Secret Key</label>
              <div class="sec-pw-wrap">
                <input id="tp-secret" type="password" class="form-control sec-mono-input" autocomplete="off" placeholder="e.g. JBSWY3DPEHPK3PXP">
                <button type="button" id="tp-tog" class="sec-pw-toggle">Show</button>
              </div>
            </div>
            <div class="sec-grid-2" style="gap:8px;">
              <div class="sec-field">
                <label for="tp-digits">Digits</label>
                <select id="tp-digits" class="form-control">
                  <option value="6" selected>6 digits</option>
                  <option value="8">8 digits</option>
                </select>
              </div>
              <div class="sec-field">
                <label for="tp-period">Period (sec)</label>
                <input id="tp-period" type="number" min="10" max="120" value="30" class="form-control">
              </div>
            </div>
            <div class="sec-field">
              <label for="tp-algo">Algorithm</label>
              <select id="tp-algo" class="form-control">
                <option value="SHA-1" selected>SHA-1 (Standard)</option>
                <option value="SHA-256">SHA-256</option>
                <option value="SHA-512">SHA-512</option>
              </select>
            </div>
            <div class="sec-grid-2" style="gap:8px;">
              <input id="tp-issuer" type="text" class="form-control" placeholder="Issuer (optional, e.g. GitHub)">
              <input id="tp-account" type="text" class="form-control" placeholder="Account (optional)">
            </div>
            <div id="tp-err" class="sec-alert err sec-hidden"></div>
            <div class="sec-row">
              <button type="button" id="tp-start" class="btn btn-primary">Generate OTP</button>
              <button type="button" id="tp-add" class="btn btn-secondary">Add to Session List</button>
              <button type="button" id="tp-clear" class="btn btn-ghost">Clear</button>
            </div>
            <p style="font-size:0.74rem;color:var(--text-muted);margin:0;">
              Secrets are kept only in RAM during this session (never saved to localStorage). Accurate device clock is required for valid OTP codes.
            </p>
          </div>
          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Live OTP Code</h3>
              <span id="tp-timer" class="sec-badge">--s</span>
            </div>
            <div class="sec-otp-box">
              <strong id="tp-code" class="sec-otp-code">------</strong>
              <button type="button" id="tp-copy" class="btn btn-sm btn-secondary">Copy</button>
            </div>
            <div class="sec-progress"><div id="tp-bar" class="sec-progress-bar"></div></div>
            <div class="sec-row-between" style="margin-top:6px;">
              <h4 style="margin:0;font-size:0.86rem;color:var(--text-secondary);">Session Accounts (Memory Only)</h4>
              <button type="button" id="tp-clear-all" class="btn btn-xs btn-ghost">Delete All</button>
            </div>
            <div id="tp-accounts" class="sec-output-list"></div>
          </div>
        </div>
      </div>`;

    wirePwToggle(root.querySelector('#tp-tog'), root.querySelector('#tp-secret'));
    const errEl = root.querySelector('#tp-err');
    const codeEl = root.querySelector('#tp-code');
    const timerEl = root.querySelector('#tp-timer');
    const barEl = root.querySelector('#tp-bar');
    const accEl = root.querySelector('#tp-accounts');
    const accounts = [];
    let currentOtp = '';

    async function refreshLive() {
      const secret = root.querySelector('#tp-secret').value.trim();
      const digits = parseInt(root.querySelector('#tp-digits').value, 10) || 6;
      const period = Math.max(10, Math.min(120, parseInt(root.querySelector('#tp-period').value, 10) || 30));
      const algo = root.querySelector('#tp-algo').value;
      const nowSec = Math.floor(Date.now() / 1000);
      const rem = period - (nowSec % period);
      timerEl.textContent = `${rem}s`;
      barEl.style.width = `${Math.round((rem / period) * 100)}%`;

      if (secret) {
        try {
          const otp = await computeTotp(secret, { digits, period, algo });
          currentOtp = otp;
          codeEl.textContent = otp.length === 6 ? `${otp.slice(0, 3)} ${otp.slice(3)}` : `${otp.slice(0, 4)} ${otp.slice(4)}`;
          errEl.classList.add('sec-hidden');
        } catch (err) {
          currentOtp = '';
          codeEl.textContent = digits === 8 ? '--------' : '------';
          errEl.textContent = err.message || 'Invalid Base32 secret.';
          errEl.classList.remove('sec-hidden');
        }
      }

      if (accounts.length) {
        for (const item of accounts) {
          try {
            item.otp = await computeTotp(item.secret, item);
          } catch (_) {
            item.otp = 'ERR';
          }
          item.rem = item.period - (nowSec % item.period);
        }
        renderAccounts();
      }
    }

    function renderAccounts() {
      accEl.innerHTML = '';
      accounts.forEach((a, idx) => {
        const row = document.createElement('div');
        row.className = 'sec-output-item';
        const info = document.createElement('div');
        info.className = 'sec-file-meta';
        const lbl = document.createElement('strong');
        lbl.textContent = `${a.issuer || 'Account'}${a.account ? ' · ' + a.account : ''}`;
        const sub = document.createElement('span');
        sub.className = 'sec-output-val';
        sub.textContent = `${a.otp} (${a.rem}s)`;
        info.appendChild(lbl);
        info.appendChild(sub);

        const actions = document.createElement('div');
        actions.className = 'sec-row';
        actions.style.gap = '6px';
        const cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = 'sec-copy-mini';
        cBtn.textContent = 'Copy';
        cBtn.addEventListener('click', () => copyText(a.otp, cBtn));
        const rBtn = document.createElement('button');
        rBtn.type = 'button';
        rBtn.className = 'sec-copy-mini';
        rBtn.textContent = 'Remove';
        rBtn.addEventListener('click', () => { accounts.splice(idx, 1); renderAccounts(); });
        actions.appendChild(cBtn);
        actions.appendChild(rBtn);
        row.appendChild(info);
        row.appendChild(actions);
        accEl.appendChild(row);
      });
    }

    root.querySelector('#tp-start').addEventListener('click', refreshLive);
    root.querySelector('#tp-add').addEventListener('click', () => {
      const secret = root.querySelector('#tp-secret').value.trim();
      try { base32ToBytes(secret); } catch (e) {
        errEl.textContent = e.message;
        return errEl.classList.remove('sec-hidden');
      }
      accounts.push({
        secret,
        digits: parseInt(root.querySelector('#tp-digits').value, 10) || 6,
        period: Math.max(10, Math.min(120, parseInt(root.querySelector('#tp-period').value, 10) || 30)),
        algo: root.querySelector('#tp-algo').value,
        issuer: root.querySelector('#tp-issuer').value.trim(),
        account: root.querySelector('#tp-account').value.trim(),
        otp: '',
        rem: 30
      });
      refreshLive();
    });
    root.querySelector('#tp-copy').addEventListener('click', (e) => {
      if (!currentOtp) return toast('Enter a valid Base32 secret first.', 'warning');
      copyText(currentOtp, e.currentTarget);
    });
    root.querySelector('#tp-clear').addEventListener('click', () => {
      root.querySelector('#tp-secret').value = '';
      currentOtp = '';
      codeEl.textContent = '------';
      errEl.classList.add('sec-hidden');
    });
    root.querySelector('#tp-clear-all').addEventListener('click', () => {
      accounts.length = 0;
      renderAccounts();
    });

    setInterval(refreshLive, 1000);
  }

  const OIDS = {
    '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST',
    '2.5.4.10': 'O', '2.5.4.11': 'OU',
    '1.2.840.113549.1.1.1': 'RSA',
    '1.2.840.113549.1.1.5': 'SHA1withRSA',
    '1.2.840.113549.1.1.11': 'SHA256withRSA',
    '1.2.840.113549.1.1.12': 'SHA384withRSA',
    '1.2.840.113549.1.1.13': 'SHA512withRSA',
    '1.2.840.10045.2.1': 'EC',
    '1.2.840.10045.3.1.7': 'P-256',
    '1.3.132.0.34': 'P-384',
    '1.3.132.0.35': 'P-521',
    '1.2.840.10045.4.3.2': 'ECDSA-SHA256',
    '1.2.840.10045.4.3.3': 'ECDSA-SHA384',
    '1.2.840.10045.4.3.4': 'ECDSA-SHA512',
    '1.3.101.112': 'Ed25519',
    '2.5.29.15': 'keyUsage',
    '2.5.29.17': 'subjectAltName',
    '2.5.29.19': 'basicConstraints',
    '2.5.29.37': 'extKeyUsage',
    '1.3.6.1.5.5.7.3.1': 'Server Auth',
    '1.3.6.1.5.5.7.3.2': 'Client Auth',
    '1.3.6.1.5.5.7.3.3': 'Code Signing',
    '1.3.6.1.5.5.7.3.4': 'Email Protection',
    '1.3.6.1.5.5.7.3.8': 'Time Stamping'
  };

  function readAsn1(bytes, offset = 0) {
    if (offset >= bytes.length) throw new Error('Unexpected end of ASN.1 data.');
    const tag = bytes[offset];
    let len = bytes[offset + 1];
    let hdr = 2;
    if (len === undefined) throw new Error('Truncated ASN.1 length.');
    if (len & 0x80) {
      const n = len & 0x7f;
      if (n === 0 || n > 4 || offset + 2 + n > bytes.length) throw new Error('Invalid ASN.1 length.');
      len = 0;
      for (let i = 0; i < n; i++) len = (len << 8) | bytes[offset + 2 + i];
      hdr = 2 + n;
    }
    const start = offset + hdr;
    const end = start + len;
    if (end > bytes.length) throw new Error('ASN.1 element extends past end of certificate.');
    const node = { tag, start, end, len, headerStart: offset, bytes: bytes.subarray(start, end), children: null };
    if (tag & 0x20) {
      const children = [];
      let p = start;
      while (p < end) {
        const c = readAsn1(bytes, p);
        children.push(c);
        p = c.end;
      }
      node.children = children;
    }
    return node;
  }

  function decodeOid(b) {
    if (!b.length) return '';
    const out = [Math.floor(b[0] / 40), b[0] % 40];
    let val = 0;
    for (let i = 1; i < b.length; i++) {
      val = (val << 7) | (b[i] & 0x7f);
      if (!(b[i] & 0x80)) { out.push(val); val = 0; }
    }
    return out.join('.');
  }

  function decodeStr(node) {
    return new TextDecoder('utf-8', { fatal: false }).decode(node.bytes);
  }

  function decodeName(node) {
    if (!node || !node.children) return '';
    const parts = [];
    for (const rdn of node.children) {
      if (!rdn.children) continue;
      for (const atv of rdn.children) {
        if (atv.children && atv.children.length >= 2) {
          const oid = decodeOid(atv.children[0].bytes);
          parts.push(`${OIDS[oid] || oid}=${decodeStr(atv.children[1])}`);
        }
      }
    }
    return parts.join(', ');
  }

  function decodeAsn1Time(node) {
    const s = decodeStr(node);
    if (node.tag === 0x17) {
      const yy = parseInt(s.slice(0, 2), 10);
      const yr = yy >= 50 ? 1900 + yy : 2000 + yy;
      return new Date(Date.UTC(yr, +s.slice(2, 4) - 1, +s.slice(4, 6), +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12)));
    }
    return new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12), +s.slice(12, 14)));
  }

  function parseX509Der(der) {
    const root = readAsn1(der, 0);
    if (root.tag !== 0x30 || !root.children || root.children.length < 3) {
      throw new Error('Not a valid X.509 certificate SEQUENCE.');
    }
    const tbs = root.children[0];
    const sigAlgNode = root.children[1];
    if (!tbs.children || tbs.children.length < 6) throw new Error('Invalid TBSCertificate structure.');
    let i = 0;
    let version = 'v1';
    if (tbs.children[0].tag === 0xa0) {
      const vBytes = tbs.children[0].children && tbs.children[0].children[0] ? tbs.children[0].children[0].bytes : null;
      if (vBytes && vBytes.length) version = `v${vBytes[vBytes.length - 1] + 1}`;
      i = 1;
    }
    const serial = bytesToHex(tbs.children[i++].bytes).toUpperCase().replace(/(..)(?=.)/g, '$1:');
    i++; // tbs signature alg
    const issuer = decodeName(tbs.children[i++]);
    const validity = tbs.children[i++];
    const validFrom = decodeAsn1Time(validity.children[0]);
    const validUntil = decodeAsn1Time(validity.children[1]);
    const subject = decodeName(tbs.children[i++]);
    const spki = tbs.children[i++];

    const sigOid = sigAlgNode.children && sigAlgNode.children[0] ? decodeOid(sigAlgNode.children[0].bytes) : '';
    const pkOid = spki.children && spki.children[0] && spki.children[0].children ? decodeOid(spki.children[0].children[0].bytes) : '';
    let pkDetail = OIDS[pkOid] || pkOid;
    if (spki.children[0].children && spki.children[0].children[1] && spki.children[0].children[1].tag === 0x06) {
      const curveOid = decodeOid(spki.children[0].children[1].bytes);
      pkDetail += ` (${OIDS[curveOid] || curveOid})`;
    } else if (spki.children[1] && pkOid === '1.2.840.113549.1.1.1') {
      try {
        const rsaSeq = readAsn1(spki.children[1].bytes.subarray(1), 0);
        if (rsaSeq.children && rsaSeq.children[0]) {
          let m = rsaSeq.children[0].bytes;
          if (m[0] === 0) m = m.subarray(1);
          pkDetail += ` (${m.length * 8} bits)`;
        }
      } catch (_) {}
    }

    const san = [];
    let keyUsage = [];
    let extKeyUsage = [];
    let basicConstraints = 'Not present';

    for (let k = i; k < tbs.children.length; k++) {
      if (tbs.children[k].tag === 0xa3 && tbs.children[k].children && tbs.children[k].children[0]) {
        const exts = tbs.children[k].children[0].children || [];
        for (const ext of exts) {
          if (!ext.children || ext.children.length < 2) continue;
          const oid = decodeOid(ext.children[0].bytes);
          const valNode = ext.children[ext.children.length - 1];
          if (valNode.tag !== 0x04) continue;
          try {
            const inner = readAsn1(valNode.bytes, 0);
            if (oid === '2.5.29.17' && inner.children) {
              for (const g of inner.children) {
                if (g.tag === 0x82) san.push(`DNS:${decodeStr(g)}`);
                else if (g.tag === 0x81) san.push(`Email:${decodeStr(g)}`);
                else if (g.tag === 0x86) san.push(`URI:${decodeStr(g)}`);
                else if (g.tag === 0x87 && g.bytes.length === 4) san.push(`IP:${Array.from(g.bytes).join('.')}`);
              }
            } else if (oid === '2.5.29.19') {
              const isCa = inner.children && inner.children[0] && inner.children[0].tag === 0x01 && inner.children[0].bytes[0] !== 0;
              basicConstraints = isCa ? 'CA: TRUE' : 'CA: FALSE';
            } else if (oid === '2.5.29.37' && inner.children) {
              extKeyUsage = inner.children.map((o) => {
                const u = decodeOid(o.bytes);
                return OIDS[u] || u;
              });
            } else if (oid === '2.5.29.15' && inner.bytes.length >= 2) {
              const unused = inner.bytes[0];
              const flags = ['Digital Signature','Non-Repudiation','Key Encipherment','Data Encipherment','Key Agreement','Key Cert Sign','CRL Sign','Encipher Only','Decipher Only'];
              const bits = ((inner.bytes[1] << 8) | (inner.bytes[2] || 0));
              const maxBit = Math.min(flags.length, 16 - unused);
              for (let b = 0; b < maxBit; b++) if (bits & (0x8000 >> b)) keyUsage.push(flags[b]);
            }
          } catch (_) {}
        }
      }
    }

    return {
      version,
      serial,
      signatureAlgorithm: OIDS[sigOid] || sigOid,
      issuer: issuer || '(empty)',
      subject: subject || '(empty)',
      validFrom: validFrom.toISOString(),
      validUntil: validUntil.toISOString(),
      isExpired: validUntil.getTime() < Date.now(),
      publicKey: pkDetail,
      san,
      keyUsage,
      extKeyUsage,
      basicConstraints
    };
  }

  function decodePemToDer(text) {
    const m = String(text || '').match(/-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/);
    if (!m) throw new Error('No valid PEM CERTIFICATE block found.');
    const b64 = m[1].replace(/\s+/g, '');
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function initCertificateDecoder() {
    const root = document.getElementById('tool-certificate-decoder');
    if (!root) return null;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-card">
          <div class="sec-grid-2">
            <div class="sec-field">
              <label for="cd-pem">Paste PEM Certificate</label>
              <textarea id="cd-pem" rows="8" class="form-control sec-mono-area" placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"></textarea>
            </div>
            <div class="sec-field">
              <label>Or Upload Certificate File (.pem, .crt, .cer, .der)</label>
              <div id="cd-drop" class="sec-dropzone" tabindex="0" role="button" aria-label="Upload X.509 certificate">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
                <strong>Drop certificate file here</strong>
                <span>Supports PEM &amp; DER X.509 certificates</span>
                <input id="cd-input" type="file" class="sec-hidden" accept=".pem,.crt,.cer,.der,application/x-x509-ca-cert">
              </div>
            </div>
          </div>
          <div id="cd-status" class="sec-alert sec-hidden" role="status"></div>
          <div class="sec-row">
            <button type="button" id="cd-decode" class="btn btn-primary">Decode Certificate</button>
            <button type="button" id="cd-dl-txt" class="btn btn-secondary">Download TXT</button>
            <button type="button" id="cd-dl-json" class="btn btn-secondary">Download JSON</button>
            <button type="button" id="cd-clear" class="btn btn-ghost">Clear</button>
          </div>
          <div id="cd-fields" class="sec-kv-grid"></div>
          <p style="font-size:0.75rem;color:var(--text-muted);margin:0;">
            Decoding inspects X.509 fields locally — it does NOT verify the certificate trust chain, CA signature, or revocation status (CRL/OCSP).
          </p>
        </div>
      </div>`;

    const statusEl = root.querySelector('#cd-status');
    const fieldsEl = root.querySelector('#cd-fields');
    let parsedReport = null;

    function renderReport(rep) {
      fieldsEl.innerHTML = '';
      const entries = [
        ['Subject', rep.subject],
        ['Issuer', rep.issuer],
        ['Version', rep.version],
        ['Serial Number', rep.serial],
        ['Valid From', rep.validFrom],
        ['Valid Until', rep.validUntil + (rep.isExpired ? ' (EXPIRED)' : '')],
        ['Public Key', rep.publicKey],
        ['Signature Algorithm', rep.signatureAlgorithm],
        ['Basic Constraints', rep.basicConstraints],
        ['Subject Alternative Names (SAN)', rep.san.length ? rep.san.join(', ') : 'None'],
        ['Key Usage', rep.keyUsage.length ? rep.keyUsage.join(', ') : 'None'],
        ['Extended Key Usage', rep.extKeyUsage.length ? rep.extKeyUsage.join(', ') : 'None'],
        ['SHA-256 Fingerprint', rep.sha256],
        ['SHA-1 Fingerprint', rep.sha1]
      ];
      entries.forEach(([k, v]) => {
        const card = document.createElement('div');
        card.className = 'sec-kv';
        const top = document.createElement('div');
        top.className = 'sec-row-between';
        const lbl = document.createElement('span');
        lbl.textContent = k;
        const cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = 'sec-copy-mini';
        cBtn.textContent = 'Copy';
        cBtn.addEventListener('click', () => copyText(String(v), cBtn));
        top.appendChild(lbl);
        top.appendChild(cBtn);
        const val = document.createElement('strong');
        val.textContent = v;
        card.appendChild(top);
        card.appendChild(val);
        fieldsEl.appendChild(card);
      });
    }

    async function decodeDer(derBytes) {
      const rep = parseX509Der(derBytes);
      rep.sha256 = bytesToHex(await crypto.subtle.digest('SHA-256', derBytes)).toUpperCase().replace(/(..)(?=.)/g, '$1:');
      rep.sha1 = bytesToHex(await crypto.subtle.digest('SHA-1', derBytes)).toUpperCase().replace(/(..)(?=.)/g, '$1:');
      parsedReport = rep;
      renderReport(rep);
      statusEl.className = rep.isExpired ? 'sec-alert warn' : 'sec-alert ok';
      statusEl.textContent = rep.isExpired
        ? 'Certificate decoded — WARNING: certificate is EXPIRED based on your device clock.'
        : 'Certificate decoded locally (trust chain and revocation are not verified).';
      statusEl.classList.remove('sec-hidden');
    }

    async function handleFiles(list) {
      const f = list && list[0];
      if (!f) return;
      try {
        const buf = new Uint8Array(await f.arrayBuffer());
        const asText = new TextDecoder().decode(buf);
        if (asText.includes('BEGIN CERTIFICATE')) {
          root.querySelector('#cd-pem').value = asText;
          await decodeDer(decodePemToDer(asText));
        } else {
          await decodeDer(buf);
        }
      } catch (e) {
        statusEl.className = 'sec-alert err';
        statusEl.textContent = `Certificate decode failed: ${e.message}`;
        statusEl.classList.remove('sec-hidden');
      }
    }

    wireDropzone(root.querySelector('#cd-drop'), root.querySelector('#cd-input'), handleFiles);

    root.querySelector('#cd-decode').addEventListener('click', async () => {
      try {
        const pem = root.querySelector('#cd-pem').value.trim();
        if (!pem) {
          statusEl.className = 'sec-alert warn';
          statusEl.textContent = 'Paste a PEM certificate or upload a certificate file.';
          return statusEl.classList.remove('sec-hidden');
        }
        await decodeDer(decodePemToDer(pem));
      } catch (e) {
        parsedReport = null;
        fieldsEl.innerHTML = '';
        statusEl.className = 'sec-alert err';
        statusEl.textContent = `Certificate decode failed: ${e.message}`;
        statusEl.classList.remove('sec-hidden');
      }
    });
    root.querySelector('#cd-dl-txt').addEventListener('click', () => {
      if (!parsedReport) return toast('Decode a certificate first.', 'warning');
      downloadTxt(Object.entries(parsedReport).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('\n') + '\n', 'veltora-certificate.txt');
    });
    root.querySelector('#cd-dl-json').addEventListener('click', () => {
      if (!parsedReport) return toast('Decode a certificate first.', 'warning');
      downloadBlob(new Blob([JSON.stringify(parsedReport, null, 2)], { type: 'application/json' }), 'veltora-certificate.json');
    });
    root.querySelector('#cd-clear').addEventListener('click', () => {
      root.querySelector('#cd-pem').value = '';
      parsedReport = null;
      fieldsEl.innerHTML = '';
      statusEl.classList.add('sec-hidden');
    });

    return { handleFiles };
  }

  function initAllP2() {
    const fdApi = initFileDecryptor();
    initHashGenerator();
    const fcvApi = initFileChecksumVerifier();
    initHmacGenerator();
    initUuidGenerator();
    initJwtDecoder();
    initTotpAuthenticator();
    const cdApi = initCertificateDecoder();

    window.SecurityToolsP2 = {
      handleFileDecryptorFiles: fdApi ? fdApi.handleFiles : null,
      handleChecksumFiles: fcvApi ? fcvApi.handleFiles : null,
      handleCertFiles: cdApi ? cdApi.handleFiles : null,
      computeTotp,
      parseX509Der,
      decodePemToDer
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllP2);
  } else {
    initAllP2();
  }
})();
