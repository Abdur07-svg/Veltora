(() => {
  'use strict';

  const PRIVACY_NOTICE_HTML = `
    <div class="sec-privacy-note" role="note">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
      <span>Your data stays on your device. All processing happens locally in your browser. Your files and sensitive information are never uploaded to our servers.</span>
    </div>`;

  const WORDLIST = [
    'acorn','amber','anchor','apple','apron','arrow','aspen','atlas','autumn','badge','bamboo','banjo','barley','barrel','basin','beacon',
    'beech','berry','birch','blade','blank','bloom','bluff','board','boat','bonnet','bonus','border','boulder','branch','brass','breeze',
    'brick','bridge','bright','brook','brush','bucket','buffalo','bundle','cabin','cactus','camel','candle','canyon','carbon','cargo','carpet',
    'carrot','castle','cedar','cellar','chain','chalk','charm','cherry','chime','cider','circle','citrus','clam','clay','clean','cliff',
    'clock','cloud','clover','coast','cobalt','coffee','collar','comet','compass','copper','coral','cork','cotton','cradle','crane','creek',
    'crest','crisp','crown','crumb','crystal','cupid','curve','cypress','daisy','dawn','delta','denim','desert','dew','dial','diamond',
    'diner','dock','dolphin','dome','dove','draft','dragon','drift','drum','dune','dust','eagle','earth','echo','elbow','elder',
    'elm','ember','emerald','engine','epoch','falcon','fable','fawn','feather','fennel','fern','ferry','field','fig','finch','fjord',
    'flame','flask','flax','flint','flora','flute','focus','fog','forest','forge','fossil','fountain','fox','frame','frost','fruit',
    'garden','garlic','gate','gazelle','gem','ginger','glacier','glade','glass','glen','globe','glow','gold','goose','gorge','grain',
    'granite','grape','grass','gravel','grove','guitar','gull','harbor','harp','harvest','haven','hawk','hazel','hearth','heather','hedge',
    'helmet','heron','hickory','hill','hollow','honey','horizon','horn','hound','house','ice','icicle','indigo','inlet','iris','iron',
    'island','ivory','ivy','jacket','jade','jasmine','jaunt','jet','jigsaw','journal','juniper','kayak','kelp','kettle','key','kiosk',
    'kite','kitten','knoll','knot','label','ladder','lagoon','lake','lamp','larch','lark','latch','laurel','lava','lawn','leaf',
    'ledge','lemon','lentil','lichen','light','lilac','lily','lime','linen','lion','lizard','lodge','lofty','log','lotus','lumber',
    'lunar','lute','lynx','magnet','magpie','maple','marble','marsh','meadow','melon','mesa','metal','mint','mirror','mist','mitten',
    'moat','mocha','monarch','moon','moss','moth','mount','mulch','music','myrtle','nectar','needle','nest','nettle','nickel','night',
    'nimbus','noble','north','note','nutmeg','oak','oasis','oat','ocean','ochre','olive','onyx','opal','orange','orbit','orchid',
    'oriole','osprey','otter','owl','oxide','paddle','page','palace','palm','panda','panel','paper','park','parrot','patch','path',
    'pebble','pelican','pen','peony','pepper','perch','petal','pewter','phlox','piano','pine','piper','pitch','plaid','plain','planet',
    'plank','plant','plaza','plum','pocket','poem','point','pond','poplar','poppy','porch','portal','potter','prairie','prism','puffin',
    'pulse','pumpkin','quartz','quail','quilt','quiver','rabbit','radar','radish','raft','rain','range','raven','reed','reef','relay',
    'ribbon','ridge','ring','ripple','river','robin','rock','rocket','root','rope','rose','rowan','ruby','rudder','sage','sail',
    'salmon','salt','sand','sapphire','satin','scale','scent','scone','scout','scroll','sea','seal','seed','sequoia','shade','shell',
    'shield','shore','shrub','silk','silver','siren','sketch','sky','slate','slope','smoke','snow','socket','soil','solar','song',
    'sorrel','sound','sparrow','speck','spice','spindle','spire','spool','spring','spruce','squash','stable','staff','stage','star','steam',
    'steel','stem','steppe','stone','stork','storm','strand','stream','stride','string','sugar','summit','sun','surf','swallow','swan',
    'swift','syrup','table','tackle','taiga','tango','tarn','tassel','tea','teak','tempo','terrace','thistle','thorn','thrush','thyme',
    'ticket','tide','tiger','timber','toast','topaz','torch','tower','trail','train','tree','trefoil','trench','troll','trout','tulip',
    'tundra','tunnel','turtle','twig','umber','union','valley','valve','vault','velvet','verge','vessel','vine','violet','vista','voice',
    'voyage','wagon','walnut','warmth','water','wave','wax','weave','wheat','whistle','willow','wind','wing','winter','wire','wolf',
    'wood','wool','wren','yarn','yarrow','yew','zenith','zephyr','zinnia','zone'
  ];

  const COMMON_PASSWORDS = new Set([
    'password','123456','12345678','123456789','1234567890','qwerty','abc123','password1','password123',
    'admin','admin123','letmein','welcome','monkey','dragon','iloveyou','111111','000000','123123',
    'football','baseball','sunshine','princess','master','shadow','superman','michael','trustno1',
    'passw0rd','p@ssword','p@ssw0rd','qwerty123','1q2w3e4r','india123','bangladesh','kolkata','delhi'
  ]);

  const ENC_TEXT_MAGIC = 'VELTORA1';
  const ENC_FILE_MAGIC = new Uint8Array([86, 76, 84, 69, 78, 67, 48, 49]); // "VLTENC01"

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

  function secureRandomInt(maxExclusive) {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new Error('Invalid random range');
    }
    if (maxExclusive === 1) return 0;
    const range = 0x100000000;
    const limit = Math.floor(range / maxExclusive) * maxExclusive;
    const buf = new Uint32Array(1);
    let val;
    do {
      crypto.getRandomValues(buf);
      val = buf[0];
    } while (val >= limit);
    return val % maxExclusive;
  }

  function secureShuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = secureRandomInt(i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function bytesToBase64Url(bytes) {
    let bin = '';
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function base64UrlToBytes(b64u) {
    const norm = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
    const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
    const bin = atob(norm + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(2)} MB`;
    return `${(bytes / 1073741824).toFixed(2)} GB`;
  }

  function hasSequentialRun(str, minRun = 3) {
    const s = String(str || '').toLowerCase();
    for (let i = 0; i <= s.length - minRun; i++) {
      let asc = true;
      let desc = true;
      for (let j = 1; j < minRun; j++) {
        const diff = s.charCodeAt(i + j) - s.charCodeAt(i + j - 1);
        if (diff !== 1) asc = false;
        if (diff !== -1) desc = false;
      }
      if (asc || desc) return true;
    }
    return false;
  }

  function hasRepeatedRun(str, minRun = 3) {
    let run = 1;
    for (let i = 1; i < str.length; i++) {
      if (str[i] === str[i - 1]) {
        run++;
        if (run >= minRun) return true;
      } else {
        run = 1;
      }
    }
    return false;
  }

  function estimateCharsetSize(str) {
    let size = 0;
    if (/[a-z]/.test(str)) size += 26;
    if (/[A-Z]/.test(str)) size += 26;
    if (/[0-9]/.test(str)) size += 10;
    if (/[^a-zA-Z0-9]/.test(str)) size += 32;
    return Math.max(size, 0);
  }

  function strengthMetaFromBits(bits) {
    if (bits < 28) return { level: 0, label: 'Very Weak', pct: 18 };
    if (bits < 45) return { level: 1, label: 'Weak', pct: 38 };
    if (bits < 64) return { level: 2, label: 'Moderate', pct: 60 };
    if (bits < 84) return { level: 3, label: 'Strong', pct: 82 };
    return { level: 4, label: 'Very Strong', pct: 100 };
  }

  function formatCrackEstimate(bits) {
    const guesses = Math.pow(2, Math.max(0, bits - 1));
    const perSec = 1e10; // 10 billion offline guesses/sec assumption
    const sec = guesses / perSec;
    if (sec < 1) return 'Instant';
    if (sec < 60) return `${Math.round(sec)} sec`;
    if (sec < 3600) return `${Math.round(sec / 60)} min`;
    if (sec < 86400) return `${Math.round(sec / 3600)} hours`;
    if (sec < 31557600) return `${Math.round(sec / 86400)} days`;
    const years = sec / 31557600;
    if (years < 1e6) return `${Math.round(years).toLocaleString()} years`;
    if (years < 1e9) return `${(years / 1e6).toFixed(1)}M years`;
    return `${(years / 1e9).toFixed(1)}B+ years`;
  }

  async function deriveAesKey(password, saltBytes, iterations) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  function wirePwToggle(btn, input) {
    if (!btn || !input) return;
    btn.addEventListener('click', () => {
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      btn.textContent = hidden ? 'Hide' : 'Show';
      btn.setAttribute('aria-label', hidden ? 'Hide password' : 'Show password');
    });
  }

  function renderResultsList(container, items) {
    if (!container) return;
    container.innerHTML = '';
    if (!items.length) {
      container.innerHTML = '<div class="sec-alert">No results yet. Adjust settings and click Generate.</div>';
      return;
    }
    items.forEach((val) => {
      const row = document.createElement('div');
      row.className = 'sec-output-item';
      const span = document.createElement('span');
      span.className = 'sec-output-val';
      span.textContent = val;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sec-copy-mini';
      btn.textContent = 'Copy';
      btn.addEventListener('click', () => copyText(val, btn));
      row.appendChild(span);
      row.appendChild(btn);
      container.appendChild(row);
    });
  }

  function initPasswordGenerator() {
    const root = document.getElementById('tool-password-generator');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-grid-2">
          <div class="sec-card">
            <h3 class="sec-card-title">Password Settings</h3>
            <div class="sec-field">
              <div class="sec-row-between">
                <label for="pg-len">Length</label>
                <span id="pg-len-val" class="sec-badge">16 chars</span>
              </div>
              <input id="pg-len" type="range" min="4" max="128" value="16" class="form-range">
            </div>
            <div class="sec-field">
              <label for="pg-qty">Quantity (1–50)</label>
              <input id="pg-qty" type="number" min="1" max="50" value="5" class="form-control">
            </div>
            <div class="sec-checks">
              <label class="sec-check"><input type="checkbox" id="pg-upper" checked> Uppercase (A–Z)</label>
              <label class="sec-check"><input type="checkbox" id="pg-lower" checked> Lowercase (a–z)</label>
              <label class="sec-check"><input type="checkbox" id="pg-num" checked> Numbers (0–9)</label>
              <label class="sec-check"><input type="checkbox" id="pg-sym" checked> Symbols (!@#$%...)</label>
              <label class="sec-check"><input type="checkbox" id="pg-no-sim"> Exclude similar (O, 0, I, l)</label>
              <label class="sec-check"><input type="checkbox" id="pg-no-amb"> Exclude ambiguous symbols</label>
            </div>
            <div class="sec-field">
              <label for="pg-custom">Custom character set (optional — overrides checkboxes)</label>
              <input id="pg-custom" type="text" class="form-control" placeholder="e.g. abcXYZ123!@#" autocomplete="off">
            </div>
            <div id="pg-err" class="sec-alert err sec-hidden"></div>
            <div class="sec-row">
              <button type="button" id="pg-gen" class="btn btn-primary">Generate</button>
              <button type="button" id="pg-clear" class="btn btn-ghost">Clear</button>
            </div>
          </div>

          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Generated Passwords</h3>
              <div class="sec-row" style="gap:6px;">
                <button type="button" id="pg-copy-all" class="btn btn-xs btn-secondary">Copy All</button>
                <button type="button" id="pg-dl" class="btn btn-xs btn-secondary">Download TXT</button>
              </div>
            </div>
            <div class="sec-meter-wrap">
              <div class="sec-row-between">
                <span id="pg-strength-lbl" style="font-size:0.8rem;font-weight:700;">—</span>
                <span id="pg-entropy" class="sec-badge">0 bits</span>
              </div>
              <div class="sec-meter-track"><div id="pg-meter" class="sec-meter-fill"></div></div>
            </div>
            <div id="pg-results" class="sec-output-list"></div>
          </div>
        </div>
      </div>`;

    let last = [];
    const lenEl = root.querySelector('#pg-len');
    const lenVal = root.querySelector('#pg-len-val');
    const qtyEl = root.querySelector('#pg-qty');
    const errEl = root.querySelector('#pg-err');
    const resEl = root.querySelector('#pg-results');

    lenEl.addEventListener('input', () => {
      lenVal.textContent = `${lenEl.value} chars`;
    });

    function generate() {
      errEl.classList.add('sec-hidden');
      const length = Math.max(4, Math.min(128, parseInt(lenEl.value, 10) || 16));
      const qty = Math.max(1, Math.min(50, parseInt(qtyEl.value, 10) || 1));
      qtyEl.value = String(qty);

      const custom = root.querySelector('#pg-custom').value;
      const noSim = root.querySelector('#pg-no-sim').checked;
      const noAmb = root.querySelector('#pg-no-amb').checked;
      const stripSim = (s) => (noSim ? s.replace(/[O0Il1]/g, '') : s);

      let pools = [];
      let fullPool = '';
      if (custom.trim().length > 0) {
        fullPool = Array.from(new Set(custom.split(''))).join('');
        pools = [fullPool];
      } else {
        if (root.querySelector('#pg-upper').checked) pools.push(stripSim('ABCDEFGHIJKLMNOPQRSTUVWXYZ'));
        if (root.querySelector('#pg-lower').checked) pools.push(stripSim('abcdefghijklmnopqrstuvwxyz'));
        if (root.querySelector('#pg-num').checked) pools.push(stripSim('0123456789'));
        if (root.querySelector('#pg-sym').checked) {
          pools.push(noAmb ? '!@#$%^&*-_+=' : '!@#$%^&*()_+-=[]{}|;:,.<>?/~');
        }
        pools = pools.filter((p) => p.length > 0);
        fullPool = pools.join('');
      }

      if (!fullPool.length) {
        errEl.textContent = 'Select at least one character group or enter a custom character set.';
        errEl.classList.remove('sec-hidden');
        return;
      }

      last = [];
      for (let n = 0; n < qty; n++) {
        const chars = [];
        for (let p = 0; p < pools.length && chars.length < length; p++) {
          const pool = pools[p];
          chars.push(pool[secureRandomInt(pool.length)]);
        }
        while (chars.length < length) {
          chars.push(fullPool[secureRandomInt(fullPool.length)]);
        }
        last.push(secureShuffle(chars).join(''));
      }

      const bits = Math.round(length * Math.log2(new Set(fullPool).size));
      const meta = strengthMetaFromBits(bits);
      root.querySelector('#pg-strength-lbl').textContent = meta.label;
      root.querySelector('#pg-entropy').textContent = `~${bits} bits`;
      const fill = root.querySelector('#pg-meter');
      fill.className = `sec-meter-fill lvl-${meta.level}`;
      fill.style.width = `${meta.pct}%`;

      renderResultsList(resEl, last);
    }

    root.querySelector('#pg-gen').addEventListener('click', generate);
    root.querySelector('#pg-clear').addEventListener('click', () => {
      last = [];
      resEl.innerHTML = '';
      root.querySelector('#pg-strength-lbl').textContent = '—';
      root.querySelector('#pg-entropy').textContent = '0 bits';
      root.querySelector('#pg-meter').style.width = '0%';
    });
    root.querySelector('#pg-copy-all').addEventListener('click', (e) => {
      if (!last.length) return toast('Generate passwords first.', 'warning');
      copyText(last.join('\n'), e.currentTarget);
    });
    root.querySelector('#pg-dl').addEventListener('click', () => {
      if (!last.length) return toast('Generate passwords first.', 'warning');
      downloadTxt(last.join('\n') + '\n', 'veltora-passwords.txt');
    });

    generate();
  }

  function initPasswordStrengthChecker() {
    const root = document.getElementById('tool-password-strength-checker');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-card">
          <div class="sec-field">
            <label for="ps-input">Enter a password to analyze locally (never saved or logged)</label>
            <div class="sec-pw-wrap">
              <input id="ps-input" type="password" class="form-control" placeholder="Type or paste a password..." autocomplete="new-password" spellcheck="false">
              <button type="button" id="ps-toggle" class="sec-pw-toggle">Show</button>
            </div>
          </div>
          <div class="sec-row">
            <button type="button" id="ps-clear" class="btn btn-sm btn-ghost">Clear Input</button>
          </div>
          <div class="sec-meter-wrap">
            <div class="sec-row-between">
              <strong id="ps-level" style="font-size:0.95rem;">Waiting for input</strong>
              <span id="ps-bits" class="sec-badge">0 bits</span>
            </div>
            <div class="sec-meter-track"><div id="ps-meter" class="sec-meter-fill"></div></div>
          </div>
          <div class="sec-stats-row">
            <div class="sec-stat"><span>Length</span><strong id="ps-len">0</strong></div>
            <div class="sec-stat"><span>Pool Size</span><strong id="ps-pool">0</strong></div>
            <div class="sec-stat"><span>Est. Crack*</span><strong id="ps-crack">—</strong></div>
            <div class="sec-stat"><span>Classes</span><strong id="ps-classes">0 / 4</strong></div>
          </div>
          <div class="sec-grid-2">
            <div class="sec-alert">
              <strong>Detected Patterns</strong>
              <ul id="ps-warnings" class="sec-list" style="margin-top:6px;">
                <li>Enter a password to inspect strength and patterns.</li>
              </ul>
            </div>
            <div class="sec-alert">
              <strong>Suggestions</strong>
              <ul id="ps-tips" class="sec-list" style="margin-top:6px;">
                <li>Use 12+ characters with mixed character types or a multi-word passphrase.</li>
              </ul>
            </div>
          </div>
          <p style="font-size:0.76rem;color:var(--text-muted);margin:0;">
            *Entropy and cracking-time estimates assume an offline brute-force rate of 10 billion guesses/second against the estimated character pool. Length alone does not guarantee strength if a password is common or predictable. No external breach API is called.
          </p>
        </div>
      </div>`;

    const input = root.querySelector('#ps-input');
    wirePwToggle(root.querySelector('#ps-toggle'), input);

    function analyze() {
      const pw = input.value;
      const warnings = [];
      const tips = [];

      if (!pw.length) {
        root.querySelector('#ps-level').textContent = 'Waiting for input';
        root.querySelector('#ps-bits').textContent = '0 bits';
        root.querySelector('#ps-len').textContent = '0';
        root.querySelector('#ps-pool').textContent = '0';
        root.querySelector('#ps-crack').textContent = '—';
        root.querySelector('#ps-classes').textContent = '0 / 4';
        root.querySelector('#ps-meter').style.width = '0%';
        root.querySelector('#ps-warnings').innerHTML = '<li>Enter a password to inspect strength and patterns.</li>';
        root.querySelector('#ps-tips').innerHTML = '<li>Use 12+ characters with mixed character types or a multi-word passphrase.</li>';
        return;
      }

      const hasLower = /[a-z]/.test(pw);
      const hasUpper = /[A-Z]/.test(pw);
      const hasNum = /[0-9]/.test(pw);
      const hasSym = /[^a-zA-Z0-9]/.test(pw);
      const classCount = [hasLower, hasUpper, hasNum, hasSym].filter(Boolean).length;
      const pool = estimateCharsetSize(pw);
      let bits = pool > 0 ? Math.round(pw.length * Math.log2(pool)) : 0;

      const lower = pw.toLowerCase();
      if (COMMON_PASSWORDS.has(lower)) {
        warnings.push('Matches a commonly used password from the offline wordlist.');
        bits = Math.min(bits, 12);
      }
      if (hasRepeatedRun(pw, 3)) {
        warnings.push('Contains 3 or more repeated consecutive characters.');
        bits = Math.max(0, bits - 12);
      }
      if (hasSequentialRun(pw, 3)) {
        warnings.push('Contains a sequential character or digit run (e.g., abc or 123).');
        bits = Math.max(0, bits - 12);
      }
      if (pw.length < 8) warnings.push('Shorter than 8 characters.');

      if (pw.length < 12) tips.push('Increase length to at least 12–16 characters.');
      if (!hasUpper) tips.push('Add uppercase letters (A–Z).');
      if (!hasLower) tips.push('Add lowercase letters (a–z).');
      if (!hasNum) tips.push('Include numbers (0–9).');
      if (!hasSym) tips.push('Include symbols (e.g., !@#$%).');
      if (COMMON_PASSWORDS.has(lower)) tips.push('Replace common words with a random password or 5+ word passphrase.');
      if (!tips.length) tips.push('Strong composition. Avoid reusing this password across accounts.');
      if (!warnings.length) warnings.push('No obvious common-word, repeat, or sequential patterns detected.');

      const meta = strengthMetaFromBits(bits);
      root.querySelector('#ps-level').textContent = meta.label;
      root.querySelector('#ps-bits').textContent = `~${bits} bits`;
      root.querySelector('#ps-len').textContent = String(pw.length);
      root.querySelector('#ps-pool').textContent = String(pool);
      root.querySelector('#ps-crack').textContent = formatCrackEstimate(bits);
      root.querySelector('#ps-classes').textContent = `${classCount} / 4`;
      const fill = root.querySelector('#ps-meter');
      fill.className = `sec-meter-fill lvl-${meta.level}`;
      fill.style.width = `${meta.pct}%`;
      root.querySelector('#ps-warnings').innerHTML = warnings.map((w) => `<li>${esc(w)}</li>`).join('');
      root.querySelector('#ps-tips').innerHTML = tips.map((t) => `<li>${esc(t)}</li>`).join('');
    }

    input.addEventListener('input', analyze);
    root.querySelector('#ps-clear').addEventListener('click', () => {
      input.value = '';
      analyze();
    });
  }

  function initPassphraseGenerator() {
    const root = document.getElementById('tool-passphrase-generator');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-grid-2">
          <div class="sec-card">
            <h3 class="sec-card-title">Passphrase Settings</h3>
            <div class="sec-field">
              <div class="sec-row-between">
                <label for="pp-words">Word Count (3–12)</label>
                <span id="pp-words-val" class="sec-badge">4 words</span>
              </div>
              <input id="pp-words" type="range" min="3" max="12" value="4" class="form-range">
            </div>
            <div class="sec-field">
              <label for="pp-sep">Separator</label>
              <select id="pp-sep" class="form-control">
                <option value="-" selected>Hyphen (-)</option>
                <option value=" ">Space ( )</option>
                <option value=".">Dot (.)</option>
                <option value="_">Underscore (_)</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div class="sec-field sec-hidden" id="pp-custom-sep-wrap">
              <label for="pp-custom-sep">Custom separator</label>
              <input id="pp-custom-sep" type="text" maxlength="4" value="~" class="form-control">
            </div>
            <div class="sec-field">
              <label for="pp-qty">Quantity (1–50)</label>
              <input id="pp-qty" type="number" min="1" max="50" value="5" class="form-control">
            </div>
            <div class="sec-checks">
              <label class="sec-check"><input type="checkbox" id="pp-cap" checked> Capitalize words</label>
              <label class="sec-check"><input type="checkbox" id="pp-num"> Add random number</label>
              <label class="sec-check"><input type="checkbox" id="pp-sym"> Add random symbol</label>
            </div>
            <div class="sec-row">
              <button type="button" id="pp-gen" class="btn btn-primary">Generate</button>
              <button type="button" id="pp-clear" class="btn btn-ghost">Clear</button>
            </div>
            <p style="font-size:0.75rem;color:var(--text-muted);margin:0;">
              Uses an offline bundled list of <strong>${WORDLIST.length}</strong> words (~${Math.log2(WORDLIST.length).toFixed(1)} bits/word).
            </p>
          </div>
          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Generated Passphrases</h3>
              <div class="sec-row" style="gap:6px;">
                <button type="button" id="pp-copy-all" class="btn btn-xs btn-secondary">Copy All</button>
                <button type="button" id="pp-dl" class="btn btn-xs btn-secondary">Download TXT</button>
              </div>
            </div>
            <div class="sec-meter-wrap">
              <div class="sec-row-between">
                <span id="pp-strength-lbl" style="font-size:0.8rem;font-weight:700;">—</span>
                <span id="pp-entropy" class="sec-badge">0 bits</span>
              </div>
              <div class="sec-meter-track"><div id="pp-meter" class="sec-meter-fill"></div></div>
            </div>
            <div id="pp-results" class="sec-output-list"></div>
          </div>
        </div>
      </div>`;

    let last = [];
    const wordsEl = root.querySelector('#pp-words');
    const sepEl = root.querySelector('#pp-sep');
    const customWrap = root.querySelector('#pp-custom-sep-wrap');
    const syms = '!@#$%&*+?=';

    wordsEl.addEventListener('input', () => {
      root.querySelector('#pp-words-val').textContent = `${wordsEl.value} words`;
    });
    sepEl.addEventListener('change', () => {
      customWrap.classList.toggle('sec-hidden', sepEl.value !== 'custom');
    });

    function generate() {
      const count = Math.max(3, Math.min(12, parseInt(wordsEl.value, 10) || 4));
      const qty = Math.max(1, Math.min(50, parseInt(root.querySelector('#pp-qty').value, 10) || 1));
      const sep = sepEl.value === 'custom' ? (root.querySelector('#pp-custom-sep').value || '-') : sepEl.value;
      const cap = root.querySelector('#pp-cap').checked;
      const addNum = root.querySelector('#pp-num').checked;
      const addSym = root.querySelector('#pp-sym').checked;

      last = [];
      for (let i = 0; i < qty; i++) {
        const picked = [];
        for (let w = 0; w < count; w++) {
          let word = WORDLIST[secureRandomInt(WORDLIST.length)];
          if (cap) word = word[0].toUpperCase() + word.slice(1);
          picked.push(word);
        }
        let phrase = picked.join(sep);
        if (addNum) phrase += sep + String(secureRandomInt(100));
        if (addSym) phrase += syms[secureRandomInt(syms.length)];
        last.push(phrase);
      }

      let bits = count * Math.log2(WORDLIST.length);
      if (addNum) bits += Math.log2(100);
      if (addSym) bits += Math.log2(syms.length);
      bits = Math.round(bits);
      const meta = strengthMetaFromBits(bits);
      root.querySelector('#pp-strength-lbl').textContent = meta.label;
      root.querySelector('#pp-entropy').textContent = `~${bits} bits`;
      const fill = root.querySelector('#pp-meter');
      fill.className = `sec-meter-fill lvl-${meta.level}`;
      fill.style.width = `${meta.pct}%`;
      renderResultsList(root.querySelector('#pp-results'), last);
    }

    root.querySelector('#pp-gen').addEventListener('click', generate);
    root.querySelector('#pp-clear').addEventListener('click', () => {
      last = [];
      root.querySelector('#pp-results').innerHTML = '';
    });
    root.querySelector('#pp-copy-all').addEventListener('click', (e) => {
      if (!last.length) return toast('Generate passphrases first.', 'warning');
      copyText(last.join('\n'), e.currentTarget);
    });
    root.querySelector('#pp-dl').addEventListener('click', () => {
      if (!last.length) return toast('Generate passphrases first.', 'warning');
      downloadTxt(last.join('\n') + '\n', 'veltora-passphrases.txt');
    });

    generate();
  }

  function initPinGenerator() {
    const root = document.getElementById('tool-pin-generator');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-grid-2">
          <div class="sec-card">
            <h3 class="sec-card-title">PIN Settings</h3>
            <div class="sec-field">
              <label>Quick Length Presets</label>
              <div class="sec-preset-pills" id="pin-presets">
                ${[4, 5, 6, 8, 10, 12].map((n) => `<button type="button" class="sec-pill ${n === 6 ? 'active' : ''}" data-pin-len="${n}">${n}</button>`).join('')}
              </div>
            </div>
            <div class="sec-row">
              <div class="sec-field" style="flex:1;">
                <label for="pin-len">Custom Length (3–20)</label>
                <input id="pin-len" type="number" min="3" max="20" value="6" class="form-control">
              </div>
              <div class="sec-field" style="flex:1;">
                <label for="pin-qty">Quantity (1–100)</label>
                <input id="pin-qty" type="number" min="1" max="100" value="6" class="form-control">
              </div>
            </div>
            <div class="sec-checks">
              <label class="sec-check"><input type="checkbox" id="pin-no-rep"> Disallow repeated digits</label>
              <label class="sec-check"><input type="checkbox" id="pin-no-seq" checked> Disallow sequential (123/321)</label>
            </div>
            <div class="sec-field">
              <label for="pin-exclude">Exclude digits (optional, e.g. 0,1)</label>
              <input id="pin-exclude" type="text" class="form-control" placeholder="e.g. 01">
            </div>
            <div id="pin-err" class="sec-alert err sec-hidden"></div>
            <div class="sec-alert warn">Never reuse the same PIN for banking, SIM locks, and device passcodes.</div>
            <div class="sec-row">
              <button type="button" id="pin-gen" class="btn btn-primary">Generate PINs</button>
              <button type="button" id="pin-clear" class="btn btn-ghost">Clear</button>
            </div>
          </div>
          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Generated PINs</h3>
              <div class="sec-row" style="gap:6px;">
                <button type="button" id="pin-copy-all" class="btn btn-xs btn-secondary">Copy All</button>
                <button type="button" id="pin-dl" class="btn btn-xs btn-secondary">Download TXT</button>
              </div>
            </div>
            <div id="pin-results" class="sec-output-list"></div>
          </div>
        </div>
      </div>`;

    let last = [];
    const lenEl = root.querySelector('#pin-len');
    const errEl = root.querySelector('#pin-err');

    root.querySelectorAll('#pin-presets .sec-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        lenEl.value = btn.dataset.pinLen;
        root.querySelectorAll('#pin-presets .sec-pill').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    function generate() {
      errEl.classList.add('sec-hidden');
      const len = Math.max(3, Math.min(20, parseInt(lenEl.value, 10) || 6));
      const qty = Math.max(1, Math.min(100, parseInt(root.querySelector('#pin-qty').value, 10) || 1));
      const noRep = root.querySelector('#pin-no-rep').checked;
      const noSeq = root.querySelector('#pin-no-seq').checked;
      const excl = new Set((root.querySelector('#pin-exclude').value || '').replace(/[^0-9]/g, '').split(''));
      const pool = '0123456789'.split('').filter((d) => !excl.has(d));

      if (!pool.length) {
        errEl.textContent = 'At least one digit must remain allowed.';
        errEl.classList.remove('sec-hidden');
        return;
      }
      if (noRep && pool.length < len) {
        errEl.textContent = `Cannot generate a ${len}-digit PIN without repeating digits using only ${pool.length} allowed digits.`;
        errEl.classList.remove('sec-hidden');
        return;
      }

      last = [];
      let attempts = 0;
      const maxAttempts = qty * 400;
      while (last.length < qty && attempts < maxAttempts) {
        attempts++;
        let pin = '';
        if (noRep) {
          pin = secureShuffle(pool).slice(0, len).join('');
        } else {
          for (let i = 0; i < len; i++) pin += pool[secureRandomInt(pool.length)];
        }
        if (noSeq && hasSequentialRun(pin, 3)) continue;
        last.push(pin);
      }

      renderResultsList(root.querySelector('#pin-results'), last);
      if (last.length < qty) {
        errEl.textContent = `Generated ${last.length} of ${qty} PINs matching those strict rules.`;
        errEl.classList.remove('sec-hidden');
      }
    }

    root.querySelector('#pin-gen').addEventListener('click', generate);
    root.querySelector('#pin-clear').addEventListener('click', () => {
      last = [];
      root.querySelector('#pin-results').innerHTML = '';
    });
    root.querySelector('#pin-copy-all').addEventListener('click', (e) => {
      if (!last.length) return toast('Generate PINs first.', 'warning');
      copyText(last.join('\n'), e.currentTarget);
    });
    root.querySelector('#pin-dl').addEventListener('click', () => {
      if (!last.length) return toast('Generate PINs first.', 'warning');
      downloadTxt(last.join('\n') + '\n', 'veltora-pins.txt');
    });

    generate();
  }

  function initRandomTokenGenerator() {
    const root = document.getElementById('tool-random-token-generator');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-grid-2">
          <div class="sec-card">
            <h3 class="sec-card-title">Token Settings</h3>
            <div class="sec-field">
              <div class="sec-row-between">
                <label for="tk-len">Token Length (16–256 chars)</label>
                <span id="tk-len-val" class="sec-badge">32 chars</span>
              </div>
              <input id="tk-len" type="range" min="16" max="256" value="32" class="form-range">
            </div>
            <div class="sec-field">
              <label for="tk-fmt">Output Format</label>
              <select id="tk-fmt" class="form-control">
                <option value="hex" selected>Hexadecimal (0–9, a–f)</option>
                <option value="base64url">Base64URL (URL-safe)</option>
                <option value="alnum">Alphanumeric (A–Z, a–z, 0–9)</option>
                <option value="custom">Custom character set</option>
              </select>
            </div>
            <div class="sec-field sec-hidden" id="tk-custom-wrap">
              <label for="tk-custom">Custom character set</label>
              <input id="tk-custom" type="text" class="form-control" placeholder="e.g. ABCDEF0123456789-_">
            </div>
            <div class="sec-field">
              <label for="tk-qty">Quantity (1–50)</label>
              <input id="tk-qty" type="number" min="1" max="50" value="3" class="form-control">
            </div>
            <div id="tk-err" class="sec-alert err sec-hidden"></div>
            <div class="sec-row">
              <button type="button" id="tk-gen" class="btn btn-primary">Generate Tokens</button>
              <button type="button" id="tk-clear" class="btn btn-ghost">Clear</button>
            </div>
            <p style="font-size:0.75rem;color:var(--text-muted);margin:0;">
              Generated using cryptographically secure random bytes. Note: random tokens are not automatically registered or valid API credentials.
            </p>
          </div>
          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Generated Tokens</h3>
              <div class="sec-row" style="gap:6px;">
                <button type="button" id="tk-copy-all" class="btn btn-xs btn-secondary">Copy All</button>
                <button type="button" id="tk-dl" class="btn btn-xs btn-secondary">Download TXT</button>
              </div>
            </div>
            <div class="sec-stats-row">
              <div class="sec-stat"><span>Length</span><strong id="tk-stat-len">32</strong></div>
              <div class="sec-stat"><span>Entropy</span><strong id="tk-stat-bits">128 bits</strong></div>
            </div>
            <div id="tk-results" class="sec-output-list"></div>
          </div>
        </div>
      </div>`;

    let last = [];
    const lenEl = root.querySelector('#tk-len');
    const fmtEl = root.querySelector('#tk-fmt');
    const customWrap = root.querySelector('#tk-custom-wrap');
    const errEl = root.querySelector('#tk-err');

    lenEl.addEventListener('input', () => {
      root.querySelector('#tk-len-val').textContent = `${lenEl.value} chars`;
    });
    fmtEl.addEventListener('change', () => {
      customWrap.classList.toggle('sec-hidden', fmtEl.value !== 'custom');
    });

    function generate() {
      errEl.classList.add('sec-hidden');
      const len = Math.max(16, Math.min(256, parseInt(lenEl.value, 10) || 32));
      const qty = Math.max(1, Math.min(50, parseInt(root.querySelector('#tk-qty').value, 10) || 1));
      const fmt = fmtEl.value;
      last = [];
      let bitsPerChar = 4;

      if (fmt === 'custom') {
        const set = Array.from(new Set((root.querySelector('#tk-custom').value || '').split(''))).join('');
        if (set.length < 2) {
          errEl.textContent = 'Enter at least 2 unique characters for a custom charset.';
          errEl.classList.remove('sec-hidden');
          return;
        }
        bitsPerChar = Math.log2(set.length);
        for (let i = 0; i < qty; i++) {
          let t = '';
          for (let c = 0; c < len; c++) t += set[secureRandomInt(set.length)];
          last.push(t);
        }
      } else if (fmt === 'hex') {
        bitsPerChar = 4;
        for (let i = 0; i < qty; i++) {
          const bytes = new Uint8Array(Math.ceil(len / 2));
          crypto.getRandomValues(bytes);
          last.push(bytesToHex(bytes).slice(0, len));
        }
      } else if (fmt === 'base64url') {
        bitsPerChar = 6;
        for (let i = 0; i < qty; i++) {
          const bytes = new Uint8Array(Math.ceil((len * 3) / 4) + 2);
          crypto.getRandomValues(bytes);
          last.push(bytesToBase64Url(bytes).slice(0, len));
        }
      } else {
        const alnum = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        bitsPerChar = Math.log2(alnum.length);
        for (let i = 0; i < qty; i++) {
          let t = '';
          for (let c = 0; c < len; c++) t += alnum[secureRandomInt(alnum.length)];
          last.push(t);
        }
      }

      root.querySelector('#tk-stat-len').textContent = `${len} chars`;
      root.querySelector('#tk-stat-bits').textContent = `~${Math.round(len * bitsPerChar)} bits`;
      renderResultsList(root.querySelector('#tk-results'), last);
    }

    root.querySelector('#tk-gen').addEventListener('click', generate);
    root.querySelector('#tk-clear').addEventListener('click', () => {
      last = [];
      root.querySelector('#tk-results').innerHTML = '';
    });
    root.querySelector('#tk-copy-all').addEventListener('click', (e) => {
      if (!last.length) return toast('Generate tokens first.', 'warning');
      copyText(last.join('\n'), e.currentTarget);
    });
    root.querySelector('#tk-dl').addEventListener('click', () => {
      if (!last.length) return toast('Generate tokens first.', 'warning');
      downloadTxt(last.join('\n') + '\n', 'veltora-tokens.txt');
    });

    generate();
  }

  function initTextEncryptor() {
    const root = document.getElementById('tool-text-encryptor');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-grid-2">
          <div class="sec-card">
            <h3 class="sec-card-title">Plaintext &amp; Password</h3>
            <div class="sec-field">
              <label for="te-plain">Text to Encrypt</label>
              <textarea id="te-plain" rows="7" class="form-control sec-mono-area" placeholder="Type or paste sensitive text here..."></textarea>
            </div>
            <div class="sec-field">
              <label for="te-pw">Password</label>
              <div class="sec-pw-wrap">
                <input id="te-pw" type="password" class="form-control" autocomplete="new-password" placeholder="Enter encryption password">
                <button type="button" id="te-pw-tog" class="sec-pw-toggle">Show</button>
              </div>
            </div>
            <div class="sec-field">
              <label for="te-pw2">Confirm Password</label>
              <input id="te-pw2" type="password" class="form-control" autocomplete="new-password" placeholder="Re-enter password">
            </div>
            <div class="sec-field">
              <label for="te-iter">PBKDF2-SHA256 Iterations (default recommended: 210,000)</label>
              <input id="te-iter" type="number" min="10000" max="1000000" step="10000" value="210000" class="form-control">
            </div>
            <div id="te-err" class="sec-alert err sec-hidden"></div>
            <div class="sec-row">
              <button type="button" id="te-btn" class="btn btn-primary">Encrypt Text</button>
              <button type="button" id="te-clear" class="btn btn-ghost">Clear</button>
            </div>
          </div>
          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Encrypted Output (AES-256-GCM)</h3>
              <div class="sec-row" style="gap:6px;">
                <button type="button" id="te-copy" class="btn btn-xs btn-secondary">Copy</button>
                <button type="button" id="te-dl" class="btn btn-xs btn-secondary">Download TXT</button>
              </div>
            </div>
            <textarea id="te-out" rows="10" readonly class="form-control sec-mono-area" placeholder="Encrypted Veltora output will appear here..."></textarea>
            <div class="sec-meta-box">
              Format: <code>VELTORA1.AES-256-GCM.PBKDF2-SHA256.&lt;iterations&gt;.&lt;salt&gt;.&lt;iv&gt;.&lt;ciphertext&gt;</code><br>
              Uses a fresh random 16-byte salt and unique 96-bit IV every time you encrypt.
            </div>
            <div class="sec-alert warn">Store your password safely — encrypted text cannot be recovered without the exact password.</div>
          </div>
        </div>
      </div>`;

    wirePwToggle(root.querySelector('#te-pw-tog'), root.querySelector('#te-pw'));
    const errEl = root.querySelector('#te-err');
    const outEl = root.querySelector('#te-out');

    root.querySelector('#te-btn').addEventListener('click', async () => {
      errEl.classList.add('sec-hidden');
      const plain = root.querySelector('#te-plain').value;
      const pw = root.querySelector('#te-pw').value;
      const pw2 = root.querySelector('#te-pw2').value;
      const iterations = Math.max(10000, Math.min(1000000, parseInt(root.querySelector('#te-iter').value, 10) || 210000));

      if (!plain) {
        errEl.textContent = 'Please enter some text to encrypt.';
        return errEl.classList.remove('sec-hidden');
      }
      if (!pw) {
        errEl.textContent = 'Please enter a password.';
        return errEl.classList.remove('sec-hidden');
      }
      if (pw !== pw2) {
        errEl.textContent = 'Passwords do not match.';
        return errEl.classList.remove('sec-hidden');
      }

      try {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveAesKey(pw, salt, iterations);
        const cipherBuf = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          key,
          new TextEncoder().encode(plain)
        );
        const formatted = [
          ENC_TEXT_MAGIC,
          'AES-256-GCM',
          'PBKDF2-SHA256',
          String(iterations),
          bytesToBase64Url(salt),
          bytesToBase64Url(iv),
          bytesToBase64Url(new Uint8Array(cipherBuf))
        ].join('.');
        outEl.value = formatted;
        toast('Text encrypted locally.', 'success');
      } catch (e) {
        errEl.textContent = 'Encryption failed in this browser.';
        errEl.classList.remove('sec-hidden');
      }
    });

    root.querySelector('#te-copy').addEventListener('click', (e) => {
      if (!outEl.value) return toast('Nothing to copy yet.', 'warning');
      copyText(outEl.value, e.currentTarget);
    });
    root.querySelector('#te-dl').addEventListener('click', () => {
      if (!outEl.value) return toast('Nothing to download yet.', 'warning');
      downloadTxt(outEl.value, 'veltora-encrypted.txt');
    });
    root.querySelector('#te-clear').addEventListener('click', () => {
      root.querySelector('#te-plain').value = '';
      root.querySelector('#te-pw').value = '';
      root.querySelector('#te-pw2').value = '';
      outEl.value = '';
      errEl.classList.add('sec-hidden');
    });
  }

  function initTextDecryptor() {
    const root = document.getElementById('tool-text-decryptor');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-grid-2">
          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Encrypted Input</h3>
              <button type="button" id="td-import-btn" class="btn btn-xs btn-secondary">Import TXT</button>
              <input id="td-import-file" type="file" accept=".txt,text/plain" class="sec-hidden">
            </div>
            <div class="sec-field">
              <label for="td-in">Paste VELTORA1 encrypted payload</label>
              <textarea id="td-in" rows="7" class="form-control sec-mono-area" placeholder="VELTORA1.AES-256-GCM.PBKDF2-SHA256..."></textarea>
            </div>
            <div class="sec-field">
              <label for="td-pw">Decryption Password</label>
              <div class="sec-pw-wrap">
                <input id="td-pw" type="password" class="form-control" autocomplete="current-password" placeholder="Enter password">
                <button type="button" id="td-pw-tog" class="sec-pw-toggle">Show</button>
              </div>
            </div>
            <div id="td-meta" class="sec-meta-box sec-hidden"></div>
            <div id="td-err" class="sec-alert err sec-hidden"></div>
            <div class="sec-row">
              <button type="button" id="td-btn" class="btn btn-primary">Decrypt Text</button>
              <button type="button" id="td-clear" class="btn btn-ghost">Clear</button>
            </div>
          </div>
          <div class="sec-card">
            <div class="sec-row-between">
              <h3 class="sec-card-title">Decrypted Plaintext</h3>
              <div class="sec-row" style="gap:6px;">
                <button type="button" id="td-copy" class="btn btn-xs btn-secondary">Copy</button>
                <button type="button" id="td-dl" class="btn btn-xs btn-secondary">Download TXT</button>
              </div>
            </div>
            <textarea id="td-out" rows="11" readonly class="form-control sec-mono-area" placeholder="Decrypted text will appear here..."></textarea>
          </div>
        </div>
      </div>`;

    wirePwToggle(root.querySelector('#td-pw-tog'), root.querySelector('#td-pw'));
    const inEl = root.querySelector('#td-in');
    const outEl = root.querySelector('#td-out');
    const errEl = root.querySelector('#td-err');
    const metaEl = root.querySelector('#td-meta');

    function parsePayload(raw) {
      const cleaned = String(raw || '').trim();
      const parts = cleaned.split('.');
      if (parts.length !== 7 || parts[0] !== ENC_TEXT_MAGIC) {
        throw new Error('Invalid Veltora encrypted text format.');
      }
      const [, algo, kdf, iterStr, saltB64, ivB64, cipherB64] = parts;
      if (algo !== 'AES-256-GCM' || kdf !== 'PBKDF2-SHA256') {
        throw new Error('Unsupported encryption algorithm or KDF.');
      }
      const iterations = parseInt(iterStr, 10);
      if (!Number.isInteger(iterations) || iterations < 1000) {
        throw new Error('Invalid PBKDF2 iteration count in payload.');
      }
      return {
        version: parts[0],
        algo,
        kdf,
        iterations,
        salt: base64UrlToBytes(saltB64),
        iv: base64UrlToBytes(ivB64),
        cipher: base64UrlToBytes(cipherB64)
      };
    }

    inEl.addEventListener('input', () => {
      try {
        const p = parsePayload(inEl.value);
        metaEl.innerHTML = `Version: <strong>${esc(p.version)}</strong> &middot; Algorithm: <strong>${esc(p.algo)}</strong> &middot; KDF: <strong>${esc(p.kdf)}</strong> (${p.iterations.toLocaleString()} iter) &middot; Salt: ${p.salt.length}B &middot; IV: ${p.iv.length}B`;
        metaEl.classList.remove('sec-hidden');
      } catch (_) {
        metaEl.classList.add('sec-hidden');
      }
    });

    root.querySelector('#td-import-btn').addEventListener('click', () => {
      root.querySelector('#td-import-file').click();
    });
    root.querySelector('#td-import-file').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      inEl.value = await file.text();
      inEl.dispatchEvent(new Event('input'));
      e.target.value = '';
    });

    root.querySelector('#td-btn').addEventListener('click', async () => {
      errEl.classList.add('sec-hidden');
      outEl.value = '';
      const pw = root.querySelector('#td-pw').value;
      if (!pw) {
        errEl.textContent = 'Please enter the decryption password.';
        return errEl.classList.remove('sec-hidden');
      }
      let parsed;
      try {
        parsed = parsePayload(inEl.value);
      } catch (e) {
        errEl.textContent = e.message;
        return errEl.classList.remove('sec-hidden');
      }
      try {
        const key = await deriveAesKey(pw, parsed.salt, parsed.iterations);
        const plainBuf = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: parsed.iv },
          key,
          parsed.cipher
        );
        outEl.value = new TextDecoder().decode(plainBuf);
        toast('Decryption successful.', 'success');
      } catch (_) {
        errEl.textContent = 'Decryption failed. Incorrect password or tampered/corrupted ciphertext.';
        errEl.classList.remove('sec-hidden');
      }
    });

    root.querySelector('#td-copy').addEventListener('click', (e) => {
      if (!outEl.value) return toast('Nothing to copy yet.', 'warning');
      copyText(outEl.value, e.currentTarget);
    });
    root.querySelector('#td-dl').addEventListener('click', () => {
      if (!outEl.value) return toast('Nothing to download yet.', 'warning');
      downloadTxt(outEl.value, 'veltora-decrypted.txt');
    });
    root.querySelector('#td-clear').addEventListener('click', () => {
      inEl.value = '';
      root.querySelector('#td-pw').value = '';
      outEl.value = '';
      metaEl.classList.add('sec-hidden');
      errEl.classList.add('sec-hidden');
    });
  }

  function initFileEncryptor() {
    const root = document.getElementById('tool-file-encryptor');
    if (!root) return;
    root.innerHTML = `
      <div class="sec-wrap">
        ${PRIVACY_NOTICE_HTML}
        <div class="sec-card">
          <div id="fe-drop" class="sec-dropzone" tabindex="0" role="button" aria-label="Select files to encrypt">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.9" style="color:var(--color-primary);"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            <strong>Drop files here or click to browse</strong>
            <span style="font-size:0.8rem;color:var(--text-muted);">PDF, JPG, PNG, WebP, DOCX, XLSX, TXT, ZIP &amp; any binary file (original files are never modified)</span>
            <input id="fe-input" type="file" multiple class="sec-hidden">
          </div>

          <div id="fe-list" class="sec-file-list"></div>

          <div class="sec-grid-2">
            <div class="sec-field">
              <label for="fe-pw">Encryption Password</label>
              <div class="sec-pw-wrap">
                <input id="fe-pw" type="password" class="form-control" autocomplete="new-password" placeholder="Enter strong password">
                <button type="button" id="fe-pw-tog" class="sec-pw-toggle">Show</button>
              </div>
            </div>
            <div class="sec-field">
              <label for="fe-pw2">Confirm Password</label>
              <input id="fe-pw2" type="password" class="form-control" autocomplete="new-password" placeholder="Re-enter password">
            </div>
          </div>

          <div class="sec-field" style="max-width:340px;">
            <label for="fe-iter">PBKDF2-SHA256 Iterations</label>
            <input id="fe-iter" type="number" min="10000" max="1000000" step="10000" value="210000" class="form-control">
          </div>

          <div class="sec-alert warn">
            Encrypted <code>.veltora</code> files cannot be recovered without the correct password. Files are loaded into browser memory during encryption (not streamed), so very large files depend on available RAM.
          </div>

          <div id="fe-progress-wrap" class="sec-meter-wrap sec-hidden">
            <div class="sec-row-between">
              <span id="fe-progress-lbl" style="font-size:0.82rem;font-weight:700;">Encrypting...</span>
              <button type="button" id="fe-cancel" class="btn btn-xs btn-ghost">Cancel</button>
            </div>
            <div class="sec-meter-track"><div id="fe-progress-bar" class="sec-meter-fill lvl-3"></div></div>
          </div>

          <div id="fe-err" class="sec-alert err sec-hidden"></div>
          <div id="fe-ok" class="sec-alert ok sec-hidden"></div>

          <div class="sec-row">
            <button type="button" id="fe-encrypt" class="btn btn-primary">Encrypt &amp; Download (.veltora)</button>
            <button type="button" id="fe-clear" class="btn btn-ghost">Clear All Files</button>
          </div>
        </div>
      </div>`;

    let files = [];
    let cancelled = false;
    const drop = root.querySelector('#fe-drop');
    const fileInput = root.querySelector('#fe-input');
    const listEl = root.querySelector('#fe-list');
    const errEl = root.querySelector('#fe-err');
    const okEl = root.querySelector('#fe-ok');
    wirePwToggle(root.querySelector('#fe-pw-tog'), root.querySelector('#fe-pw'));

    function renderFiles() {
      listEl.innerHTML = '';
      files.forEach((f, idx) => {
        const row = document.createElement('div');
        row.className = 'sec-file-row';
        row.innerHTML = `
          <div class="sec-file-meta">
            <strong>${esc(f.name)}</strong>
            <span>${esc(f.type || 'application/octet-stream')} &middot; ${formatBytes(f.size)}</span>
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
      Array.from(newFiles || []).forEach((f) => files.push(f));
      renderFiles();
    }

    drop.addEventListener('click', () => fileInput.click());
    drop.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
    });
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('dragover'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
    drop.addEventListener('drop', (e) => {
      e.preventDefault();
      drop.classList.remove('dragover');
      addFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener('change', (e) => {
      addFiles(e.target.files);
      e.target.value = '';
    });

    root.querySelector('#fe-cancel').addEventListener('click', () => { cancelled = true; });
    root.querySelector('#fe-clear').addEventListener('click', () => {
      files = [];
      renderFiles();
      errEl.classList.add('sec-hidden');
      okEl.classList.add('sec-hidden');
      root.querySelector('#fe-pw').value = '';
      root.querySelector('#fe-pw2').value = '';
    });

    root.querySelector('#fe-encrypt').addEventListener('click', async () => {
      errEl.classList.add('sec-hidden');
      okEl.classList.add('sec-hidden');
      if (!files.length) {
        errEl.textContent = 'Please select at least one file to encrypt.';
        return errEl.classList.remove('sec-hidden');
      }
      const pw = root.querySelector('#fe-pw').value;
      const pw2 = root.querySelector('#fe-pw2').value;
      if (!pw) {
        errEl.textContent = 'Please enter an encryption password.';
        return errEl.classList.remove('sec-hidden');
      }
      if (pw !== pw2) {
        errEl.textContent = 'Passwords do not match.';
        return errEl.classList.remove('sec-hidden');
      }

      const iterations = Math.max(10000, Math.min(1000000, parseInt(root.querySelector('#fe-iter').value, 10) || 210000));
      const pWrap = root.querySelector('#fe-progress-wrap');
      const pLbl = root.querySelector('#fe-progress-lbl');
      const pBar = root.querySelector('#fe-progress-bar');
      pWrap.classList.remove('sec-hidden');
      cancelled = false;

      let doneCount = 0;
      for (let i = 0; i < files.length; i++) {
        if (cancelled) break;
        const f = files[i];
        pLbl.textContent = `Encrypting ${i + 1} of ${files.length}: ${f.name}`;
        pBar.style.width = `${Math.round((i / files.length) * 100)}%`;

        try {
          const rawBuf = await f.arrayBuffer();
          const salt = crypto.getRandomValues(new Uint8Array(16));
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const key = await deriveAesKey(pw, salt, iterations);

          const headerObj = {
            version: 1,
            algo: 'AES-256-GCM',
            kdf: 'PBKDF2-SHA256',
            iterations,
            salt: bytesToBase64Url(salt),
            iv: bytesToBase64Url(iv),
            name: f.name,
            mime: f.type || 'application/octet-stream',
            size: f.size
          };
          const headerBytes = new TextEncoder().encode(JSON.stringify(headerObj));
          const cipherBuf = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv, additionalData: headerBytes },
            key,
            rawBuf
          );
          const cipherBytes = new Uint8Array(cipherBuf);
          const lenBytes = new Uint8Array(4);
          new DataView(lenBytes.buffer).setUint32(0, headerBytes.length, false);

          const outBlob = new Blob([ENC_FILE_MAGIC, lenBytes, headerBytes, cipherBytes], {
            type: 'application/octet-stream'
          });
          downloadBlob(outBlob, `${f.name}.veltora`);
          doneCount++;
        } catch (_) {
          errEl.textContent = `Failed to encrypt "${f.name}".`;
          errEl.classList.remove('sec-hidden');
        }
      }

      pBar.style.width = '100%';
      pWrap.classList.add('sec-hidden');
      if (doneCount > 0) {
        okEl.textContent = cancelled
          ? `Cancelled after encrypting ${doneCount} file(s).`
          : `Encrypted and downloaded ${doneCount} .veltora file(s) locally.`;
        okEl.classList.remove('sec-hidden');
      }
    });

    return { handleFiles: addFiles };
  }

  function initAll() {
    initPasswordGenerator();
    initPasswordStrengthChecker();
    initPassphraseGenerator();
    initPinGenerator();
    initRandomTokenGenerator();
    initTextEncryptor();
    initTextDecryptor();
    const feApi = initFileEncryptor();
    window.SecurityTools = { handleFileEncryptorFiles: feApi ? feApi.handleFiles : null };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
