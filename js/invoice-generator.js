const InvoiceGenerator = (() => {
  'use strict';

  const DRAFT_KEY = 'veltora_invoice_draft_v1';
  const CURRENCIES = {
    INR: { symbol: '₹', locale: 'en-IN', code: 'INR', word: 'Rupees' },
    USD: { symbol: '$', locale: 'en-US', code: 'USD', word: 'Dollars' },
    EUR: { symbol: '€', locale: 'de-DE', code: 'EUR', word: 'Euros' },
    GBP: { symbol: '£', locale: 'en-GB', code: 'GBP', word: 'Pounds' }
  };

  let dom = {};
  let logoDataUrl = '';
  let sigDataUrl = '';
  let sigRawUploadUrl = '';
  let accentColor = '#A6331B';
  let items = [];
  let sigStrokes = [];
  let sigActiveStroke = null;
  let sigInk = '#111827';
  let sigMode = 'draw';

  function init() {
    dom = {
      container: document.getElementById('tool-invoice-generator'),
      bizName: document.getElementById('inv-biz-name'),
      bizAddr: document.getElementById('inv-biz-addr'),
      bizEmail: document.getElementById('inv-biz-email'),
      bizPhone: document.getElementById('inv-biz-phone'),
      bizGstin: document.getElementById('inv-biz-gstin'),
      logoInput: document.getElementById('inv-logo-input'),
      logoBtn: document.getElementById('inv-logo-btn'),
      logoClearBtn: document.getElementById('inv-logo-clear'),

      custName: document.getElementById('inv-cust-name'),
      custAddr: document.getElementById('inv-cust-addr'),
      custEmail: document.getElementById('inv-cust-email'),
      custPhone: document.getElementById('inv-cust-phone'),
      custGstin: document.getElementById('inv-cust-gstin'),

      invNumber: document.getElementById('inv-number'),
      invDate: document.getElementById('inv-date'),
      dueDate: document.getElementById('inv-due-date'),
      docType: document.getElementById('inv-doc-type'),
      poNumber: document.getElementById('inv-po-number'),
      currency: document.getElementById('inv-currency'),
      gstMode: document.getElementById('inv-gst-mode'),
      overallDiscount: document.getElementById('inv-overall-discount'),

      payStatus: document.getElementById('inv-pay-status'),
      payMode: document.getElementById('inv-pay-mode'),
      amountPaid: document.getElementById('inv-amount-paid'),
      upiId: document.getElementById('inv-upi-id'),
      bankName: document.getElementById('inv-bank-name'),
      accHolder: document.getElementById('inv-acc-holder'),
      accNumber: document.getElementById('inv-acc-number'),
      ifsc: document.getElementById('inv-ifsc'),
      branch: document.getElementById('inv-branch'),
      signatory: document.getElementById('inv-signatory'),

      terms: document.getElementById('inv-terms'),
      notes: document.getElementById('inv-notes'),

      sigDrawBtn: document.getElementById('inv-sig-mode-draw'),
      sigUploadTabBtn: document.getElementById('inv-sig-mode-upload'),
      sigDrawBox: document.getElementById('inv-sig-draw-box'),
      sigUploadBox: document.getElementById('inv-sig-upload-box'),
      sigColors: document.getElementById('inv-sig-colors'),
      sigCanvas: document.getElementById('inv-sig-canvas'),
      sigUndoBtn: document.getElementById('inv-sig-undo-btn'),
      sigClearBtn: document.getElementById('inv-sig-clear-btn'),
      sigUploadBtn: document.getElementById('inv-sig-upload-btn'),
      sigFileInput: document.getElementById('inv-sig-file-input'),
      sigUploadName: document.getElementById('inv-sig-upload-name'),
      sigRmBg: document.getElementById('inv-sig-rm-bg'),
      sigRemoveBtn: document.getElementById('inv-sig-remove-btn'),

      itemsBody: document.getElementById('inv-items-body'),
      addItemBtn: document.getElementById('inv-add-item-btn'),
      livePaper: document.getElementById('inv-live-paper'),

      pdfBtn: document.getElementById('inv-pdf-btn'),
      printBtn: document.getElementById('inv-print-btn'),
      jsonBtn: document.getElementById('inv-json-btn'),
      saveDraftBtn: document.getElementById('inv-save-draft-btn'),
      clearDraftBtn: document.getElementById('inv-clear-draft-btn'),
      resetBtn: document.getElementById('inv-reset-btn')
    };
    if (!dom.container) return;
    loadInitialData();
    bindEvents();
    renderItemsEditor();
    renderPreview();
  }

  function todayStr() { return new Date().toISOString().slice(0, 10); }

  function defaultItems() {
    return [{ name: 'Design & Development Service', desc: 'Website setup', qty: '1', price: '5000', discount: '0', tax: '18' }];
  }

  function hexToRgb(hex) {
    const m = String(hex || '').replace('#', '').match(/^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [166, 51, 27];
  }

  function numberToWords(num) {
    num = Math.floor(Math.max(0, num));
    if (num === 0) return 'Zero';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const sub = (n) => {
      if (n < 20) return ones[n];
      if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
      return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + sub(n % 100) : '');
    };
    let out = '';
    const cr = Math.floor(num / 10000000); num %= 10000000;
    const lk = Math.floor(num / 100000); num %= 100000;
    const th = Math.floor(num / 1000); num %= 1000;
    if (cr) out += sub(cr) + ' Crore ';
    if (lk) out += sub(lk) + ' Lakh ';
    if (th) out += sub(th) + ' Thousand ';
    if (num) out += sub(num);
    return out.trim();
  }

  function removeWhiteBgAdaptive(dataUrl, sensitivity = 55) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const cx = c.getContext('2d');
        cx.drawImage(img, 0, 0);
        try {
          const id = cx.getImageData(0, 0, w, h);
          const d = id.data;
          const step = Math.max(1, Math.floor((w * h) / 25000));
          const samples = [];
          for (let i = 0; i < d.length; i += 4 * step) {
            if (d[i + 3] < 40) continue;
            samples.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
          }
          let cutoff = 210, feather = 38;
          if (samples.length >= 20) {
            samples.sort((a, b) => a - b);
            const paperLum = Math.max(120, Math.min(255, samples[Math.floor(samples.length * 0.80)] || 245));
            const sens = Math.min(95, Math.max(10, Number(sensitivity) || 55)) / 100;
            cutoff = paperLum * (0.98 - sens * 0.42);
            feather = Math.max(16, cutoff * 0.22);
          }
          let minX = w, minY = h, maxX = 0, maxY = 0, hasInk = false;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const i = (y * w + x) * 4;
              if (!d[i + 3]) continue;
              const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
              if (lum >= cutoff) d[i + 3] = 0;
              else if (lum >= cutoff - feather) {
                const r = (cutoff - lum) / feather;
                d[i + 3] = Math.round(r * r * d[i + 3]);
              }
              if (d[i + 3] > 20) {
                hasInk = true;
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          cx.putImageData(id, 0, 0);
          if (hasInk && maxX > minX && maxY > minY) {
            const pad = 6;
            const sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad);
            const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
            const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);
            const out = document.createElement('canvas');
            out.width = sw; out.height = sh;
            out.getContext('2d').drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
            return resolve(out.toDataURL('image/png'));
          }
        } catch (_) {}
        resolve(c.toDataURL('image/png'));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function loadInitialData() {
    if (dom.invDate && !dom.invDate.value) dom.invDate.value = todayStr();
    if (dom.dueDate && !dom.dueDate.value) dom.dueDate.value = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const d = JSON.parse(saved);
        const map = {
          bizName: dom.bizName, bizAddr: dom.bizAddr, bizEmail: dom.bizEmail, bizPhone: dom.bizPhone, bizGstin: dom.bizGstin,
          custName: dom.custName, custAddr: dom.custAddr, custEmail: dom.custEmail, custPhone: dom.custPhone, custGstin: dom.custGstin,
          invNumber: dom.invNumber, invDate: dom.invDate, dueDate: dom.dueDate, docType: dom.docType, poNumber: dom.poNumber,
          currency: dom.currency, gstMode: dom.gstMode, overallDiscount: dom.overallDiscount,
          payStatus: dom.payStatus, payMode: dom.payMode, amountPaid: dom.amountPaid, upiId: dom.upiId,
          bankName: dom.bankName, accHolder: dom.accHolder, accNumber: dom.accNumber, ifsc: dom.ifsc, branch: dom.branch,
          signatory: dom.signatory, terms: dom.terms, notes: dom.notes
        };
        Object.entries(map).forEach(([k, el]) => {
          if (el && d[k] !== undefined && d[k] !== null && d[k] !== '') el.value = d[k];
        });
        if (Array.isArray(d.items) && d.items.length) items = d.items;
        if (d.logoDataUrl) logoDataUrl = d.logoDataUrl;
        if (d.sigDataUrl) sigDataUrl = d.sigDataUrl;
        if (d.accentColor) accentColor = d.accentColor;
      }
    } catch (_) {}
    if (!items.length) items = defaultItems();
  }

  function redrawSigPad() {
    if (!dom.sigCanvas) return;
    const ctx = dom.sigCanvas.getContext('2d');
    ctx.clearRect(0, 0, dom.sigCanvas.width, dom.sigCanvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of sigStrokes) {
      if (!s.pts.length) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(s.pts[0].x, s.pts[0].y);
      for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i].x, s.pts[i].y);
      ctx.stroke();
    }
    sigDataUrl = sigStrokes.length ? dom.sigCanvas.toDataURL('image/png') : '';
    syncSigRemoveBtn();
    renderPreview();
  }

  function syncSigRemoveBtn() {
    dom.sigRemoveBtn?.classList.toggle('hidden', !sigDataUrl);
  }

  function setActiveTab(tabId) {
    dom.container.querySelectorAll('[data-inv-tab]').forEach((b) => {
      const on = b.dataset.invTab === tabId;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['parties', 'details', 'items', 'payment', 'signature'].forEach((id) => {
      const pane = document.getElementById(`inv-pane-${id}`);
      if (pane) pane.classList.toggle('hidden', id !== tabId);
    });
  }

  function setSigSubMode(mode) {
    sigMode = mode;
    const isDraw = mode === 'draw';
    dom.sigDrawBtn?.classList.toggle('active', isDraw);
    dom.sigUploadTabBtn?.classList.toggle('active', !isDraw);
    dom.sigDrawBox?.classList.toggle('hidden', !isDraw);
    dom.sigUploadBox?.classList.toggle('hidden', isDraw);
    dom.sigColors?.classList.toggle('hidden', !isDraw);
  }

  async function processUploadedSig() {
    if (!sigRawUploadUrl) return;
    sigDataUrl = (dom.sigRmBg && dom.sigRmBg.checked)
      ? await removeWhiteBgAdaptive(sigRawUploadUrl, 55)
      : sigRawUploadUrl;
    syncSigRemoveBtn();
    renderPreview();
  }

  function bindEvents() {
    dom.container.querySelectorAll('[data-inv-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setActiveTab(btn.dataset.invTab));
    });

    dom.container.querySelectorAll('[data-inv-accent]').forEach((dot) => {
      dot.addEventListener('click', () => {
        accentColor = dot.dataset.invAccent || '#A6331B';
        dom.container.querySelectorAll('[data-inv-accent]').forEach((d) => d.classList.toggle('active', d === dot));
        renderPreview();
      });
    });

    const inputs = [
      dom.bizName, dom.bizAddr, dom.bizEmail, dom.bizPhone, dom.bizGstin,
      dom.custName, dom.custAddr, dom.custEmail, dom.custPhone, dom.custGstin,
      dom.invNumber, dom.invDate, dom.dueDate, dom.docType, dom.poNumber,
      dom.currency, dom.gstMode, dom.overallDiscount,
      dom.payStatus, dom.payMode, dom.amountPaid, dom.upiId,
      dom.bankName, dom.accHolder, dom.accNumber, dom.ifsc, dom.branch, dom.signatory,
      dom.terms, dom.notes
    ];
    inputs.forEach((el) => {
      if (!el) return;
      el.addEventListener('input', renderPreview);
      el.addEventListener('change', renderPreview);
    });

    dom.sigDrawBtn?.addEventListener('click', () => setSigSubMode('draw'));
    dom.sigUploadTabBtn?.addEventListener('click', () => setSigSubMode('upload'));

    dom.container.querySelectorAll('[data-inv-ink]').forEach((dot) => {
      dot.addEventListener('click', () => {
        sigInk = dot.dataset.invInk || '#111827';
        dom.container.querySelectorAll('[data-inv-ink]').forEach((d) => d.classList.toggle('active', d === dot));
      });
    });

    if (dom.sigCanvas) {
      const getPt = (e) => {
        const r = dom.sigCanvas.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / (r.width || 1)) * dom.sigCanvas.width, y: ((e.clientY - r.top) / (r.height || 1)) * dom.sigCanvas.height };
      };
      dom.sigCanvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { dom.sigCanvas.setPointerCapture(e.pointerId); } catch (_) {}
        sigActiveStroke = { color: sigInk, pts: [getPt(e)] };
        sigStrokes.push(sigActiveStroke);
        redrawSigPad();
      });
      dom.sigCanvas.addEventListener('pointermove', (e) => {
        if (!sigActiveStroke) return;
        e.preventDefault();
        sigActiveStroke.pts.push(getPt(e));
        redrawSigPad();
      });
      const end = () => { sigActiveStroke = null; };
      dom.sigCanvas.addEventListener('pointerup', end);
      dom.sigCanvas.addEventListener('pointercancel', end);
    }

    dom.sigUndoBtn?.addEventListener('click', () => { sigStrokes.pop(); redrawSigPad(); });
    dom.sigClearBtn?.addEventListener('click', () => { sigStrokes = []; redrawSigPad(); });
    dom.sigUploadBtn?.addEventListener('click', () => dom.sigFileInput?.click());
    dom.sigFileInput?.addEventListener('change', () => {
      const f = dom.sigFileInput.files && dom.sigFileInput.files[0];
      dom.sigFileInput.value = '';
      if (!f || !f.type.startsWith('image/')) return;
      if (dom.sigUploadName) dom.sigUploadName.textContent = f.name;
      const r = new FileReader();
      r.onload = () => { sigRawUploadUrl = String(r.result || ''); processUploadedSig(); };
      r.readAsDataURL(f);
    });
    dom.sigRmBg?.addEventListener('change', () => processUploadedSig());
    dom.sigRemoveBtn?.addEventListener('click', () => {
      sigDataUrl = ''; sigRawUploadUrl = ''; sigStrokes = [];
      if (dom.sigCanvas) dom.sigCanvas.getContext('2d').clearRect(0, 0, dom.sigCanvas.width, dom.sigCanvas.height);
      syncSigRemoveBtn();
      renderPreview();
    });

    if (dom.addItemBtn) {
      dom.addItemBtn.addEventListener('click', () => {
        const gm = dom.gstMode ? dom.gstMode.value : 'cgst_sgst';
        items.push({ name: '', desc: '', qty: '1', price: '0', discount: '0', tax: (gm === 'none' || gm === 'zero_rated') ? '0' : '18' });
        renderItemsEditor();
        renderPreview();
      });
    }
    if (dom.logoBtn && dom.logoInput) {
      dom.logoBtn.addEventListener('click', () => dom.logoInput.click());
      dom.logoInput.addEventListener('change', () => {
        const f = dom.logoInput.files && dom.logoInput.files[0];
        if (!f || !f.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = () => { logoDataUrl = String(reader.result || ''); renderPreview(); };
        reader.readAsDataURL(f);
        dom.logoInput.value = '';
      });
    }
    dom.logoClearBtn?.addEventListener('click', () => { logoDataUrl = ''; renderPreview(); });
    dom.printBtn?.addEventListener('click', printInvoice);
    dom.pdfBtn?.addEventListener('click', downloadPdf);
    dom.jsonBtn?.addEventListener('click', downloadJson);
    dom.saveDraftBtn?.addEventListener('click', saveDraft);
    dom.clearDraftBtn?.addEventListener('click', clearDraft);
    dom.resetBtn?.addEventListener('click', reset);
    syncSigRemoveBtn();
  }

  function toMinor(val) {
    const n = parseFloat(val);
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  }

  function fmtMoney(minor, currKey) {
    const c = CURRENCIES[currKey] || CURRENCIES.INR;
    const major = (minor / 100).toLocaleString(c.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${c.symbol}${major}`;
  }

  function computeTotals() {
    const gstMode = dom.gstMode ? dom.gstMode.value : 'cgst_sgst';
    const isInclusive = gstMode === 'inclusive_cgst_sgst' || gstMode === 'inclusive_igst';
    const noTax = gstMode === 'none' || gstMode === 'zero_rated';
    const isSplit = gstMode === 'cgst_sgst' || gstMode === 'cgst_ugst' || gstMode === 'inclusive_cgst_sgst';

    let subMinor = 0, itemDiscMinor = 0, taxMinorTotal = 0;
    const computedItems = items.map((it) => {
      const qty = Math.max(0, parseFloat(it.qty) || 0);
      const priceMinor = Math.max(0, toMinor(it.price));
      const gross = Math.round(qty * priceMinor);
      const discPct = Math.max(0, Math.min(100, parseFloat(it.discount) || 0));
      const disc = Math.round((gross * discPct) / 100);
      const afterDisc = gross - disc;
      const taxPct = noTax ? 0 : Math.max(0, Math.min(100, parseFloat(it.tax) || 0));

      let taxable = afterDisc, tax = 0, amount = afterDisc;
      if (isInclusive && taxPct > 0) {
        taxable = Math.round((afterDisc * 100) / (100 + taxPct));
        tax = afterDisc - taxable;
        amount = afterDisc;
      } else {
        tax = Math.round((afterDisc * taxPct) / 100);
        amount = afterDisc + tax;
      }
      subMinor += gross; itemDiscMinor += disc; taxMinorTotal += tax;
      return { ...it, gross, disc, taxable, taxPct, tax, amount };
    });

    const overallDiscMinor = Math.min(subMinor - itemDiscMinor, Math.max(0, toMinor(dom.overallDiscount ? dom.overallDiscount.value : 0)));
    const grossAfterDisc = Math.max(0, subMinor - itemDiscMinor - overallDiscMinor);
    const taxableAfterAll = isInclusive ? Math.max(0, grossAfterDisc - taxMinorTotal) : grossAfterDisc;
    const halfTax = isSplit ? Math.round(taxMinorTotal / 2) : 0;
    const cgst = isSplit ? halfTax : 0;
    const sgst = (gstMode === 'cgst_sgst' || gstMode === 'inclusive_cgst_sgst') ? (taxMinorTotal - halfTax) : 0;
    const utgst = gstMode === 'cgst_ugst' ? (taxMinorTotal - halfTax) : 0;
    const igst = (gstMode === 'igst' || gstMode === 'inclusive_igst') ? taxMinorTotal : 0;
    const grandTotal = isInclusive ? grossAfterDisc : (taxableAfterAll + taxMinorTotal);
    const paidMinor = Math.max(0, toMinor(dom.amountPaid ? dom.amountPaid.value : 0));
    const balanceDue = Math.max(0, grandTotal - paidMinor);

    return {
      computedItems, subMinor, itemDiscMinor, overallDiscMinor,
      taxableAfterAll, taxMinorTotal, cgst, sgst, utgst, igst,
      grandTotal, paidMinor, balanceDue, gstMode, isInclusive, noTax
    };
  }

  function renderItemsEditor() {
    if (!dom.itemsBody) return;
    dom.itemsBody.innerHTML = '';
    items.forEach((it, idx) => {
      const tr = document.createElement('tr');
      const fields = [['name', 'Item name', 'text', '135px'], ['qty', 'Qty', 'number', '56px'], ['price', 'Price', 'number', '82px'], ['discount', 'Disc %', 'number', '58px'], ['tax', 'Tax %', 'number', '58px']];
      fields.forEach(([key, ph, type, minW]) => {
        const td = document.createElement('td');
        const inp = document.createElement('input');
        inp.type = type; inp.className = 'form-control';
        inp.style.minWidth = minW; inp.style.padding = '5px 7px'; inp.style.fontSize = '0.8rem';
        inp.placeholder = ph; inp.value = it[key] ?? '';
        inp.addEventListener('input', () => { items[idx][key] = inp.value; renderPreview(); });
        td.appendChild(inp); tr.appendChild(td);
      });
      const tdRm = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn btn-ghost btn-sm'; btn.textContent = '×';
      btn.addEventListener('click', () => {
        if (items.length <= 1) { Utils.showToast('Keep at least 1 line item.', 'warning'); return; }
        items.splice(idx, 1); renderItemsEditor(); renderPreview();
      });
      tdRm.appendChild(btn); tr.appendChild(tdRm);
      dom.itemsBody.appendChild(tr);
    });
  }

  function el(tag, attrs, text) {
    const node = document.createElement(tag);
    if (attrs) Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderPreview() {
    if (!dom.livePaper) return;
    const curr = dom.currency ? dom.currency.value : 'INR';
    const currObj = CURRENCIES[curr] || CURRENCIES.INR;
    const totals = computeTotals();
    const docTitle = (dom.docType && dom.docType.value) || 'TAX INVOICE';
    const payStatus = (dom.payStatus && dom.payStatus.value) || 'Unpaid';
    const paper = dom.livePaper;
    paper.innerHTML = '';

    const head = el('div', { class: 'inv-paper-head', style: `border-bottom-color:${accentColor};` });
    const left = el('div');
    if (logoDataUrl) left.appendChild(el('img', { class: 'inv-paper-logo', src: logoDataUrl, alt: 'Business logo' }));
    left.appendChild(el('div', { style: 'font-size:1.15rem;font-weight:700;color:#1C1C17;' }, (dom.bizName && dom.bizName.value) || 'Your Business Name'));
    if (dom.bizAddr && dom.bizAddr.value) left.appendChild(el('div', { style: 'font-size:0.76rem;color:#58413C;white-space:pre-line;' }, dom.bizAddr.value));
    const bizLine = [dom.bizEmail?.value, dom.bizPhone?.value].filter(Boolean).join(' • ');
    if (bizLine) left.appendChild(el('div', { style: 'font-size:0.75rem;color:#58413C;' }, bizLine));
    if (dom.bizGstin && dom.bizGstin.value) left.appendChild(el('div', { style: 'font-size:0.75rem;font-weight:600;color:#1C1C17;' }, `GSTIN: ${dom.bizGstin.value}`));

    const right = el('div', { style: 'text-align:right;' });
    right.appendChild(el('div', { style: `font-size:1.22rem;font-weight:800;color:${accentColor};letter-spacing:0.04em;` }, docTitle));
    right.appendChild(el('div', { style: 'font-size:0.8rem;font-weight:600;' }, `#${(dom.invNumber && dom.invNumber.value) || 'INV-001'}`));
    right.appendChild(el('div', { style: 'font-size:0.75rem;color:#58413C;' }, `Date: ${(dom.invDate && dom.invDate.value) || todayStr()}`));
    if (dom.dueDate && dom.dueDate.value) right.appendChild(el('div', { style: 'font-size:0.75rem;color:#58413C;' }, `Due: ${dom.dueDate.value}`));
    if (dom.poNumber && dom.poNumber.value.trim()) right.appendChild(el('div', { style: 'font-size:0.74rem;color:#58413C;' }, `PO #: ${dom.poNumber.value.trim()}`));
    const statusBg = payStatus === 'Paid' ? '#DCFCE7' : payStatus === 'Partially Paid' ? '#FEF3C7' : '#FEE2E2';
    const statusFg = payStatus === 'Paid' ? '#166534' : payStatus === 'Partially Paid' ? '#92400E' : '#991B1B';
    right.appendChild(el('span', { style: `display:inline-block;margin-top:4px;padding:2px 8px;border-radius:999px;font-size:0.66rem;font-weight:700;background:${statusBg};color:${statusFg};` }, payStatus.toUpperCase()));
    head.appendChild(left); head.appendChild(right); paper.appendChild(head);

    const meta = el('div', { class: 'inv-paper-meta-grid' });
    const billTo = el('div');
    billTo.appendChild(el('div', { style: 'font-size:0.7rem;text-transform:uppercase;color:#6E5650;font-weight:700;' }, 'Bill To'));
    billTo.appendChild(el('div', { style: 'font-weight:700;color:#1C1C17;' }, (dom.custName && dom.custName.value) || 'Customer Name'));
    if (dom.custAddr && dom.custAddr.value) billTo.appendChild(el('div', { style: 'white-space:pre-line;color:#58413C;' }, dom.custAddr.value));
    const cLine = [dom.custEmail?.value, dom.custPhone?.value].filter(Boolean).join(' • ');
    if (cLine) billTo.appendChild(el('div', { style: 'color:#58413C;' }, cLine));
    if (dom.custGstin && dom.custGstin.value) billTo.appendChild(el('div', { style: 'font-weight:600;' }, `GSTIN: ${dom.custGstin.value}`));
    meta.appendChild(billTo);

    const termsBox = el('div', { style: 'text-align:right;' });
    termsBox.appendChild(el('div', { style: 'font-size:0.7rem;text-transform:uppercase;color:#6E5650;font-weight:700;' }, 'Payment Info'));
    termsBox.appendChild(el('div', { style: 'color:#1C1C17;font-weight:600;' }, (dom.payMode && dom.payMode.value) || 'Bank Transfer'));
    termsBox.appendChild(el('div', { style: 'color:#58413C;font-size:0.74rem;' }, (dom.terms && dom.terms.value) || 'Due within 14 days'));
    meta.appendChild(termsBox); paper.appendChild(meta);

    const tbl = el('table', { class: 'inv-paper-table' });
    const thead = el('thead');
    const htr = el('tr');
    ['Item', 'Qty', 'Price', 'Disc', totals.isInclusive ? 'GST (Incl.)' : 'Tax', 'Amount'].forEach((h, i) => {
      htr.appendChild(el('th', i >= 1 ? { class: 'num' } : {}, h));
    });
    thead.appendChild(htr); tbl.appendChild(thead);

    const tbody = el('tbody');
    totals.computedItems.forEach((it) => {
      const tr = el('tr');
      tr.appendChild(el('td', {}, it.name || 'Item'));
      tr.appendChild(el('td', { class: 'num' }, String(it.qty || 0)));
      tr.appendChild(el('td', { class: 'num' }, fmtMoney(toMinor(it.price), curr)));
      tr.appendChild(el('td', { class: 'num' }, `${it.discount || 0}%`));
      tr.appendChild(el('td', { class: 'num' }, totals.noTax ? (totals.gstMode === 'zero_rated' ? '0%' : '-') : `${it.taxPct}%`));
      tr.appendChild(el('td', { class: 'num' }, fmtMoney(it.amount, curr)));
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody); paper.appendChild(tbl);

    const tbox = el('div', { class: 'inv-totals-box' });
    const addTot = (label, val, grand) => {
      const r = el('div', { class: grand ? 'inv-total-row grand' : 'inv-total-row', style: grand ? `color:${accentColor};` : '' });
      r.appendChild(el('span', {}, label));
      r.appendChild(el('span', { style: 'font-family:monospace;' }, val));
      tbox.appendChild(r);
    };
    addTot('Subtotal', fmtMoney(totals.subMinor, curr));
    if (totals.itemDiscMinor > 0) addTot('Item Discounts', `-${fmtMoney(totals.itemDiscMinor, curr)}`);
    if (totals.overallDiscMinor > 0) addTot('Overall Discount', `-${fmtMoney(totals.overallDiscMinor, curr)}`);
    addTot(totals.isInclusive ? 'Taxable Value (Excl. GST)' : 'Taxable Amount', fmtMoney(totals.taxableAfterAll, curr));
    if (totals.gstMode === 'cgst_sgst' || totals.gstMode === 'inclusive_cgst_sgst') {
      addTot('CGST', fmtMoney(totals.cgst, curr)); addTot('SGST', fmtMoney(totals.sgst, curr));
    } else if (totals.gstMode === 'cgst_ugst') {
      addTot('CGST', fmtMoney(totals.cgst, curr)); addTot('UTGST', fmtMoney(totals.utgst, curr));
    } else if (totals.gstMode === 'igst' || totals.gstMode === 'inclusive_igst') {
      addTot('IGST', fmtMoney(totals.igst, curr));
    } else if (totals.gstMode === 'zero_rated') {
      addTot('GST (Zero-Rated / Export)', fmtMoney(0, curr));
    }
    addTot('Grand Total', fmtMoney(totals.grandTotal, curr), true);
    if (totals.paidMinor > 0) {
      addTot('Amount Paid', `-${fmtMoney(totals.paidMinor, curr)}`);
      addTot('Balance Due', fmtMoney(totals.balanceDue, curr));
    }
    paper.appendChild(tbox);

    const words = `${currObj.word} ${numberToWords(Math.round(totals.grandTotal / 100))} Only`;
    paper.appendChild(el('div', { style: 'margin-top:8px;font-size:0.72rem;color:#6E5650;text-align:right;font-style:italic;' }, `Amount in words: ${words}`));

    const bankLines = [
      dom.bankName?.value?.trim() ? `Bank: ${dom.bankName.value.trim()}` : '',
      dom.accHolder?.value?.trim() ? `Account Name: ${dom.accHolder.value.trim()}` : '',
      dom.accNumber?.value?.trim() ? `Account No.: ${dom.accNumber.value.trim()}` : '',
      dom.ifsc?.value?.trim() ? `IFSC: ${dom.ifsc.value.trim()}` : '',
      dom.branch?.value?.trim() ? `Branch: ${dom.branch.value.trim()}` : '',
      dom.upiId?.value?.trim() ? `UPI ID: ${dom.upiId.value.trim()}` : ''
    ].filter(Boolean);

    if (bankLines.length || sigDataUrl || dom.signatory?.value?.trim()) {
      const foot = el('div', { style: 'margin-top:14px;padding-top:10px;border-top:1px solid #DDD8CE;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;font-size:0.74rem;color:#58413C;' });
      const bDiv = el('div');
      if (bankLines.length) {
        bDiv.appendChild(el('div', { style: 'font-size:0.68rem;text-transform:uppercase;color:#6E5650;font-weight:700;margin-bottom:3px;' }, 'Bank & Payment Details'));
        bankLines.forEach((line) => bDiv.appendChild(el('div', {}, line)));
      }
      foot.appendChild(bDiv);
      if (sigDataUrl || dom.signatory?.value?.trim()) {
        const sDiv = el('div', { style: 'text-align:right;align-self:flex-end;min-width:140px;' });
        if (sigDataUrl) sDiv.appendChild(el('img', { class: 'inv-paper-sig-img', src: sigDataUrl, alt: 'Authorized signature' }));
        sDiv.appendChild(el('div', { style: 'border-top:1px solid #8A8175;padding-top:4px;font-weight:700;color:#1C1C17;' }, dom.signatory?.value?.trim() || 'Authorized Signatory'));
        if (dom.signatory?.value?.trim()) sDiv.appendChild(el('div', { style: 'font-size:0.68rem;color:#6E5650;' }, 'Authorized Signatory'));
        foot.appendChild(sDiv);
      }
      paper.appendChild(foot);
    }

    if (dom.notes && dom.notes.value.trim()) {
      const nbox = el('div', { style: 'margin-top:10px;padding-top:8px;border-top:1px dashed #C9C6BF;font-size:0.75rem;color:#58413C;white-space:pre-line;' });
      nbox.appendChild(el('strong', {}, 'Notes: '));
      nbox.appendChild(document.createTextNode(dom.notes.value.trim()));
      paper.appendChild(nbox);
    }
  }

  function printInvoice() {
    renderPreview();
    let printRoot = document.getElementById('inv-print-root');
    if (!printRoot) { printRoot = document.createElement('div'); printRoot.id = 'inv-print-root'; }
    if (printRoot.parentElement !== document.body) document.body.appendChild(printRoot);
    printRoot.innerHTML = '';
    if (dom.livePaper) printRoot.appendChild(dom.livePaper.cloneNode(true));
    document.body.classList.add('veltora-printing-invoice');
    const cleanup = () => {
      document.body.classList.remove('veltora-printing-invoice');
      printRoot.innerHTML = '';
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => { window.print(); }, 60);
  }

  function downloadPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      Utils.showToast('PDF engine unavailable. Use Print -> Save as PDF.', 'warning');
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const curr = dom.currency ? dom.currency.value : 'INR';
    const currObj = CURRENCIES[curr] || CURRENCIES.INR;
    const fmtPdf = (minor) => currObj.code + ' ' + (minor / 100).toFixed(2);
    const totals = computeTotals();
    const [ar, ag, ab] = hexToRgb(accentColor);
    const docTitle = (dom.docType && dom.docType.value) || 'TAX INVOICE';

    doc.setFontSize(17); doc.setTextColor(ar, ag, ab);
    doc.text(docTitle, 195, 20, { align: 'right' });

    doc.setTextColor(28, 28, 23); doc.setFontSize(14);
    doc.text((dom.bizName && dom.bizName.value) || 'Your Business Name', 15, 20);
    doc.setFontSize(9);
    doc.text(`#${(dom.invNumber && dom.invNumber.value) || 'INV-001'}  |  Date: ${(dom.invDate && dom.invDate.value) || todayStr()}`, 195, 27, { align: 'right' });
    if (dom.poNumber?.value?.trim()) doc.text(`PO #: ${dom.poNumber.value.trim()}`, 195, 32, { align: 'right' });
    if (dom.bizGstin && dom.bizGstin.value) doc.text(`GSTIN: ${dom.bizGstin.value}`, 15, 27);
    if (dom.bizAddr && dom.bizAddr.value) doc.text(dom.bizAddr.value.replace(/\n/g, ', '), 15, 32);

    doc.setDrawColor(ar, ag, ab); doc.line(15, 38, 195, 38); doc.setDrawColor(180);
    doc.setFontSize(9);
    doc.text(`Status: ${dom.payStatus?.value || 'Unpaid'}  |  Mode: ${dom.payMode?.value || 'Bank Transfer'}`, 195, 46, { align: 'right' });
    doc.setFontSize(10); doc.text('Bill To:', 15, 46);
    doc.setFontSize(11); doc.text((dom.custName && dom.custName.value) || 'Customer Name', 15, 52);
    doc.setFontSize(9);
    if (dom.custAddr && dom.custAddr.value) doc.text(dom.custAddr.value.replace(/\n/g, ', '), 15, 57);
    if (dom.custGstin && dom.custGstin.value) doc.text(`GSTIN: ${dom.custGstin.value}`, 15, 62);

    let y = 74;
    doc.setFillColor(247, 243, 235); doc.rect(15, y - 5, 180, 8, 'F');
    doc.setFontSize(9);
    doc.text('Item', 17, y); doc.text('Qty', 110, y, { align: 'right' }); doc.text('Price', 135, y, { align: 'right' });
    doc.text(totals.isInclusive ? 'GST(I)' : 'Tax', 158, y, { align: 'right' }); doc.text('Amount', 193, y, { align: 'right' });
    y += 8;

    totals.computedItems.forEach((it) => {
      doc.text(String(it.name || 'Item').slice(0, 44), 17, y);
      doc.text(String(it.qty || 0), 110, y, { align: 'right' });
      doc.text((toMinor(it.price) / 100).toFixed(2), 135, y, { align: 'right' });
      doc.text(totals.noTax ? (totals.gstMode === 'zero_rated' ? '0%' : '-') : `${it.taxPct}%`, 158, y, { align: 'right' });
      doc.text((it.amount / 100).toFixed(2), 193, y, { align: 'right' });
      y += 7;
    });

    y += 6; doc.line(115, y, 195, y); y += 7;
    doc.text(`Subtotal: ${fmtPdf(totals.subMinor)}`, 193, y, { align: 'right' }); y += 6;
    if (totals.itemDiscMinor > 0) { doc.text(`Item Discounts: -${fmtPdf(totals.itemDiscMinor)}`, 193, y, { align: 'right' }); y += 6; }
    if (totals.overallDiscMinor > 0) { doc.text(`Overall Discount: -${fmtPdf(totals.overallDiscMinor)}`, 193, y, { align: 'right' }); y += 6; }
    doc.text(`${totals.isInclusive ? 'Taxable Value' : 'Taxable Amount'}: ${fmtPdf(totals.taxableAfterAll)}`, 193, y, { align: 'right' }); y += 6;
    if (totals.gstMode === 'cgst_sgst' || totals.gstMode === 'inclusive_cgst_sgst') {
      doc.text(`CGST: ${fmtPdf(totals.cgst)}`, 193, y, { align: 'right' }); y += 6;
      doc.text(`SGST: ${fmtPdf(totals.sgst)}`, 193, y, { align: 'right' }); y += 6;
    } else if (totals.gstMode === 'cgst_ugst') {
      doc.text(`CGST: ${fmtPdf(totals.cgst)}`, 193, y, { align: 'right' }); y += 6;
      doc.text(`UTGST: ${fmtPdf(totals.utgst)}`, 193, y, { align: 'right' }); y += 6;
    } else if (totals.gstMode === 'igst' || totals.gstMode === 'inclusive_igst') {
      doc.text(`IGST: ${fmtPdf(totals.igst)}`, 193, y, { align: 'right' }); y += 6;
    }
    doc.setFontSize(12); doc.setTextColor(ar, ag, ab);
    doc.text(`Grand Total: ${fmtPdf(totals.grandTotal)}`, 193, y + 2, { align: 'right' });
    y += 8; doc.setFontSize(8); doc.setTextColor(100);
    doc.text(`Amount in words: ${currObj.word} ${numberToWords(Math.round(totals.grandTotal / 100))} Only`, 193, y, { align: 'right' });
    y += 7; doc.setFontSize(9); doc.setTextColor(28, 28, 23);
    if (totals.paidMinor > 0) {
      doc.text(`Amount Paid: -${fmtPdf(totals.paidMinor)}`, 193, y, { align: 'right' }); y += 5;
      doc.text(`Balance Due: ${fmtPdf(totals.balanceDue)}`, 193, y, { align: 'right' }); y += 7;
    }

    const bankLines = [
      dom.bankName?.value?.trim() ? `Bank: ${dom.bankName.value.trim()}` : '',
      dom.accHolder?.value?.trim() ? `A/C Name: ${dom.accHolder.value.trim()}` : '',
      dom.accNumber?.value?.trim() ? `A/C No.: ${dom.accNumber.value.trim()}` : '',
      dom.ifsc?.value?.trim() ? `IFSC: ${dom.ifsc.value.trim()}` : '',
      dom.branch?.value?.trim() ? `Branch: ${dom.branch.value.trim()}` : '',
      dom.upiId?.value?.trim() ? `UPI ID: ${dom.upiId.value.trim()}` : ''
    ].filter(Boolean);
    if (bankLines.length) {
      y += 6; doc.line(15, y, 195, y); y += 6;
      doc.setFontSize(9); doc.text('Bank & Payment Details:', 15, y); y += 5;
      doc.setFontSize(8.5);
      bankLines.forEach((line) => { doc.text(line, 15, y); y += 5; });
    }
    const sigY = Math.max(y + 10, 248);
    if (sigDataUrl) {
      try { doc.addImage(sigDataUrl, 'PNG', 150, sigY - 16, 42, 14); } catch (_) {}
    }
    if (sigDataUrl || dom.signatory?.value?.trim()) {
      doc.line(148, sigY, 195, sigY);
      doc.setFontSize(9);
      doc.text(dom.signatory?.value?.trim() || 'Authorized Signatory', 193, sigY + 5, { align: 'right' });
      if (dom.signatory?.value?.trim()) {
        doc.setFontSize(7.5);
        doc.text('Authorized Signatory', 193, sigY + 9, { align: 'right' });
      }
    }
    doc.save(`${(dom.invNumber && dom.invNumber.value) || 'invoice'}.pdf`);
    Utils.showToast('Invoice PDF downloaded!', 'success');
  }

  function collectData() {
    return {
      bizName: dom.bizName?.value || '', bizAddr: dom.bizAddr?.value || '', bizEmail: dom.bizEmail?.value || '',
      bizPhone: dom.bizPhone?.value || '', bizGstin: dom.bizGstin?.value || '',
      custName: dom.custName?.value || '', custAddr: dom.custAddr?.value || '', custEmail: dom.custEmail?.value || '',
      custPhone: dom.custPhone?.value || '', custGstin: dom.custGstin?.value || '',
      invNumber: dom.invNumber?.value || 'INV-001', invDate: dom.invDate?.value || todayStr(), dueDate: dom.dueDate?.value || '',
      docType: dom.docType?.value || 'TAX INVOICE', poNumber: dom.poNumber?.value || '',
      currency: dom.currency?.value || 'INR', gstMode: dom.gstMode?.value || 'cgst_sgst',
      overallDiscount: dom.overallDiscount?.value || '0',
      payStatus: dom.payStatus?.value || 'Unpaid', payMode: dom.payMode?.value || 'Bank Transfer',
      amountPaid: dom.amountPaid?.value || '0', upiId: dom.upiId?.value || '',
      bankName: dom.bankName?.value || '', accHolder: dom.accHolder?.value || '', accNumber: dom.accNumber?.value || '',
      ifsc: dom.ifsc?.value || '', branch: dom.branch?.value || '', signatory: dom.signatory?.value || '',
      terms: dom.terms?.value || '', notes: dom.notes?.value || '',
      logoDataUrl, sigDataUrl, accentColor, items, totals: computeTotals()
    };
  }

  function downloadJson() {
    Utils.downloadBlob(new Blob([JSON.stringify(collectData(), null, 2)], { type: 'application/json;charset=utf-8' }), `${(dom.invNumber && dom.invNumber.value) || 'invoice'}.json`);
  }

  function saveDraft() {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(collectData())); Utils.showToast('Draft saved locally in this browser.', 'success'); }
    catch (_) { Utils.showToast('Could not save draft (storage limit reached).', 'warning'); }
  }

  function clearDraft() { localStorage.removeItem(DRAFT_KEY); Utils.showToast('Saved local draft cleared.', 'info'); }

  function reset() {
    localStorage.removeItem(DRAFT_KEY);
    logoDataUrl = ''; sigDataUrl = ''; sigRawUploadUrl = ''; sigStrokes = [];
    if (dom.sigCanvas) dom.sigCanvas.getContext('2d').clearRect(0, 0, dom.sigCanvas.width, dom.sigCanvas.height);
    items = defaultItems();
    [
      dom.bizName, dom.bizAddr, dom.bizEmail, dom.bizPhone, dom.bizGstin,
      dom.custName, dom.custAddr, dom.custEmail, dom.custPhone, dom.custGstin,
      dom.poNumber, dom.upiId, dom.bankName, dom.accHolder, dom.accNumber, dom.ifsc, dom.branch, dom.signatory, dom.notes
    ].forEach((el) => { if (el) el.value = ''; });
    if (dom.invNumber) dom.invNumber.value = 'INV-001';
    if (dom.invDate) dom.invDate.value = todayStr();
    if (dom.overallDiscount) dom.overallDiscount.value = '0';
    if (dom.amountPaid) dom.amountPaid.value = '0';
    if (dom.currency) dom.currency.value = 'INR';
    if (dom.gstMode) dom.gstMode.value = 'cgst_sgst';
    if (dom.docType) dom.docType.value = 'TAX INVOICE';
    if (dom.payStatus) dom.payStatus.value = 'Unpaid';
    if (dom.payMode) dom.payMode.value = 'Bank Transfer';
    syncSigRemoveBtn();
    renderItemsEditor();
    renderPreview();
  }

  return { init, reset };
})();

window.InvoiceGenerator = InvoiceGenerator;
