const InvoiceGenerator = (() => {
  'use strict';

  const DRAFT_KEY = 'veltora_invoice_draft_v1';
  const CURRENCIES = {
    INR: { symbol: '₹', locale: 'en-IN', code: 'INR' },
    USD: { symbol: '$', locale: 'en-US', code: 'USD' },
    EUR: { symbol: '€', locale: 'de-DE', code: 'EUR' },
    GBP: { symbol: '£', locale: 'en-GB', code: 'GBP' }
  };

  let dom = {};
  let logoDataUrl = '';
  let items = [];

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
      currency: document.getElementById('inv-currency'),
      gstMode: document.getElementById('inv-gst-mode'),
      overallDiscount: document.getElementById('inv-overall-discount'),
      terms: document.getElementById('inv-terms'),
      notes: document.getElementById('inv-notes'),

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

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function defaultItems() {
    return [{ name: 'Design & Development Service', desc: 'Website setup', qty: '1', price: '5000', discount: '0', tax: '18' }];
  }

  function loadInitialData() {
    if (dom.invDate && !dom.invDate.value) dom.invDate.value = todayStr();
    if (dom.dueDate && !dom.dueDate.value) {
      const d = new Date(Date.now() + 14 * 86400000);
      dom.dueDate.value = d.toISOString().slice(0, 10);
    }
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const d = JSON.parse(saved);
        if (d.bizName) dom.bizName.value = d.bizName;
        if (d.bizAddr) dom.bizAddr.value = d.bizAddr;
        if (d.bizEmail) dom.bizEmail.value = d.bizEmail;
        if (d.bizPhone) dom.bizPhone.value = d.bizPhone;
        if (d.bizGstin) dom.bizGstin.value = d.bizGstin;
        if (d.custName) dom.custName.value = d.custName;
        if (d.custAddr) dom.custAddr.value = d.custAddr;
        if (d.custEmail) dom.custEmail.value = d.custEmail;
        if (d.custPhone) dom.custPhone.value = d.custPhone;
        if (d.custGstin) dom.custGstin.value = d.custGstin;
        if (d.invNumber) dom.invNumber.value = d.invNumber;
        if (d.currency) dom.currency.value = d.currency;
        if (d.gstMode) dom.gstMode.value = d.gstMode;
        if (d.overallDiscount) dom.overallDiscount.value = d.overallDiscount;
        if (d.terms) dom.terms.value = d.terms;
        if (d.notes) dom.notes.value = d.notes;
        if (Array.isArray(d.items) && d.items.length) items = d.items;
        if (d.logoDataUrl) logoDataUrl = d.logoDataUrl;
      }
    } catch (_) {}
    if (!items.length) items = defaultItems();
  }

  function bindEvents() {
    const inputs = [
      dom.bizName, dom.bizAddr, dom.bizEmail, dom.bizPhone, dom.bizGstin,
      dom.custName, dom.custAddr, dom.custEmail, dom.custPhone, dom.custGstin,
      dom.invNumber, dom.invDate, dom.dueDate, dom.currency, dom.gstMode,
      dom.overallDiscount, dom.terms, dom.notes
    ];
    inputs.forEach((el) => {
      if (!el) return;
      el.addEventListener('input', renderPreview);
      el.addEventListener('change', renderPreview);
    });

    if (dom.addItemBtn) {
      dom.addItemBtn.addEventListener('click', () => {
        items.push({ name: '', desc: '', qty: '1', price: '0', discount: '0', tax: dom.gstMode && dom.gstMode.value === 'none' ? '0' : '18' });
        renderItemsEditor();
        renderPreview();
      });
    }
    if (dom.logoBtn && dom.logoInput) {
      dom.logoBtn.addEventListener('click', () => dom.logoInput.click());
      dom.logoInput.addEventListener('change', async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f || !f.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = () => { logoDataUrl = String(reader.result || ''); renderPreview(); };
        reader.readAsDataURL(f);
        dom.logoInput.value = '';
      });
    }
    if (dom.logoClearBtn) dom.logoClearBtn.addEventListener('click', () => { logoDataUrl = ''; renderPreview(); });
    if (dom.printBtn) dom.printBtn.addEventListener('click', printInvoice);
    if (dom.pdfBtn) dom.pdfBtn.addEventListener('click', downloadPdf);
    if (dom.jsonBtn) dom.jsonBtn.addEventListener('click', downloadJson);
    if (dom.saveDraftBtn) dom.saveDraftBtn.addEventListener('click', saveDraft);
    if (dom.clearDraftBtn) dom.clearDraftBtn.addEventListener('click', clearDraft);
    if (dom.resetBtn) dom.resetBtn.addEventListener('click', reset);
  }

  // Integer minor-unit (paise/cents) math to prevent floating-point rounding drift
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
    const gstMode = dom.gstMode ? dom.gstMode.value : 'none';
    let subMinor = 0;
    let itemDiscMinor = 0;
    let taxMinorTotal = 0;

    const computedItems = items.map((it) => {
      const qty = Math.max(0, parseFloat(it.qty) || 0);
      const priceMinor = Math.max(0, toMinor(it.price));
      const gross = Math.round(qty * priceMinor);
      const discPct = Math.max(0, Math.min(100, parseFloat(it.discount) || 0));
      const disc = Math.round((gross * discPct) / 100);
      const taxable = gross - disc;
      const taxPct = gstMode === 'none' ? 0 : Math.max(0, Math.min(100, parseFloat(it.tax) || 0));
      const tax = Math.round((taxable * taxPct) / 100);

      subMinor += gross;
      itemDiscMinor += disc;
      taxMinorTotal += tax;
      return { ...it, gross, disc, taxable, taxPct, tax, amount: taxable + tax };
    });

    const overallDiscMinor = Math.min(subMinor - itemDiscMinor, Math.max(0, toMinor(dom.overallDiscount ? dom.overallDiscount.value : 0)));
    const taxableAfterAll = Math.max(0, subMinor - itemDiscMinor - overallDiscMinor);
    const cgst = gstMode === 'cgst_sgst' ? Math.round(taxMinorTotal / 2) : 0;
    const sgst = gstMode === 'cgst_sgst' ? (taxMinorTotal - cgst) : 0;
    const igst = gstMode === 'igst' ? taxMinorTotal : 0;
    const grandTotal = taxableAfterAll + taxMinorTotal;

    return { computedItems, subMinor, itemDiscMinor, overallDiscMinor, taxableAfterAll, taxMinorTotal, cgst, sgst, igst, grandTotal, gstMode };
  }

  function renderItemsEditor() {
    if (!dom.itemsBody) return;
    dom.itemsBody.innerHTML = '';
    items.forEach((it, idx) => {
      const tr = document.createElement('tr');
      const fields = [
        ['name', 'Item name', 'text', '150px'],
        ['qty', 'Qty', 'number', '62px'],
        ['price', 'Price', 'number', '88px'],
        ['discount', 'Disc %', 'number', '64px'],
        ['tax', 'Tax %', 'number', '64px']
      ];
      fields.forEach(([key, ph, type, minW]) => {
        const td = document.createElement('td');
        const inp = document.createElement('input');
        inp.type = type;
        inp.className = 'form-control';
        inp.style.minWidth = minW;
        inp.style.padding = '5px 7px';
        inp.style.fontSize = '0.8rem';
        inp.placeholder = ph;
        inp.value = it[key] ?? '';
        inp.addEventListener('input', () => {
          items[idx][key] = inp.value;
          renderPreview();
        });
        td.appendChild(inp);
        tr.appendChild(td);
      });
      const tdRm = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-ghost btn-sm';
      btn.textContent = '×';
      btn.addEventListener('click', () => {
        if (items.length <= 1) { Utils.showToast('Keep at least 1 line item.', 'warning'); return; }
        items.splice(idx, 1);
        renderItemsEditor();
        renderPreview();
      });
      tdRm.appendChild(btn);
      tr.appendChild(tdRm);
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
    const totals = computeTotals();
    const paper = dom.livePaper;
    paper.innerHTML = '';

    // Header
    const head = el('div', { class: 'inv-paper-head' });
    const left = el('div');
    if (logoDataUrl) {
      const img = el('img', { class: 'inv-paper-logo', src: logoDataUrl, alt: 'Business logo' });
      left.appendChild(img);
    }
    left.appendChild(el('div', { style: 'font-size:1.18rem;font-weight:700;color:#1C1C17;' }, (dom.bizName && dom.bizName.value) || 'Your Business Name'));
    if (dom.bizAddr && dom.bizAddr.value) left.appendChild(el('div', { style: 'font-size:0.78rem;color:#58413C;white-space:pre-line;' }, dom.bizAddr.value));
    const bizLine = [dom.bizEmail?.value, dom.bizPhone?.value].filter(Boolean).join(' • ');
    if (bizLine) left.appendChild(el('div', { style: 'font-size:0.76rem;color:#58413C;' }, bizLine));
    if (dom.bizGstin && dom.bizGstin.value) left.appendChild(el('div', { style: 'font-size:0.76rem;font-weight:600;color:#1C1C17;' }, `GSTIN: ${dom.bizGstin.value}`));

    const right = el('div', { style: 'text-align:right;' });
    right.appendChild(el('div', { style: 'font-size:1.35rem;font-weight:800;color:#A6331B;letter-spacing:0.04em;' }, 'INVOICE'));
    right.appendChild(el('div', { style: 'font-size:0.8rem;font-weight:600;' }, `#${(dom.invNumber && dom.invNumber.value) || 'INV-001'}`));
    right.appendChild(el('div', { style: 'font-size:0.76rem;color:#58413C;' }, `Date: ${(dom.invDate && dom.invDate.value) || todayStr()}`));
    if (dom.dueDate && dom.dueDate.value) right.appendChild(el('div', { style: 'font-size:0.76rem;color:#58413C;' }, `Due: ${dom.dueDate.value}`));

    head.appendChild(left);
    head.appendChild(right);
    paper.appendChild(head);

    // Bill To
    const meta = el('div', { class: 'inv-paper-meta-grid' });
    const billTo = el('div');
    billTo.appendChild(el('div', { style: 'font-size:0.72rem;text-transform:uppercase;color:#6E5650;font-weight:700;' }, 'Bill To'));
    billTo.appendChild(el('div', { style: 'font-weight:700;color:#1C1C17;' }, (dom.custName && dom.custName.value) || 'Customer Name'));
    if (dom.custAddr && dom.custAddr.value) billTo.appendChild(el('div', { style: 'white-space:pre-line;color:#58413C;' }, dom.custAddr.value));
    const cLine = [dom.custEmail?.value, dom.custPhone?.value].filter(Boolean).join(' • ');
    if (cLine) billTo.appendChild(el('div', { style: 'color:#58413C;' }, cLine));
    if (dom.custGstin && dom.custGstin.value) billTo.appendChild(el('div', { style: 'font-weight:600;' }, `GSTIN: ${dom.custGstin.value}`));
    meta.appendChild(billTo);

    const termsBox = el('div', { style: 'text-align:right;' });
    termsBox.appendChild(el('div', { style: 'font-size:0.72rem;text-transform:uppercase;color:#6E5650;font-weight:700;' }, 'Payment Terms'));
    termsBox.appendChild(el('div', { style: 'color:#1C1C17;' }, (dom.terms && dom.terms.value) || 'Due within 14 days'));
    meta.appendChild(termsBox);
    paper.appendChild(meta);

    // Table
    const tbl = el('table', { class: 'inv-paper-table' });
    const thead = el('thead');
    const htr = el('tr');
    ['Item', 'Qty', 'Price', 'Disc', 'Tax', 'Amount'].forEach((h, i) => {
      htr.appendChild(el('th', i >= 1 ? { class: 'num' } : {}, h));
    });
    thead.appendChild(htr);
    tbl.appendChild(thead);

    const tbody = el('tbody');
    totals.computedItems.forEach((it) => {
      const tr = el('tr');
      tr.appendChild(el('td', {}, it.name || 'Item'));
      tr.appendChild(el('td', { class: 'num' }, String(it.qty || 0)));
      tr.appendChild(el('td', { class: 'num' }, fmtMoney(toMinor(it.price), curr)));
      tr.appendChild(el('td', { class: 'num' }, `${it.discount || 0}%`));
      tr.appendChild(el('td', { class: 'num' }, totals.gstMode === 'none' ? '-' : `${it.taxPct}%`));
      tr.appendChild(el('td', { class: 'num' }, fmtMoney(it.amount, curr)));
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    paper.appendChild(tbl);

    // Totals
    const tbox = el('div', { class: 'inv-totals-box' });
    const addTot = (label, val, grand) => {
      const r = el('div', { class: grand ? 'inv-total-row grand' : 'inv-total-row' });
      r.appendChild(el('span', {}, label));
      r.appendChild(el('span', { style: 'font-family:monospace;' }, val));
      tbox.appendChild(r);
    };
    addTot('Subtotal', fmtMoney(totals.subMinor, curr));
    if (totals.itemDiscMinor > 0) addTot('Item Discounts', `-${fmtMoney(totals.itemDiscMinor, curr)}`);
    if (totals.overallDiscMinor > 0) addTot('Overall Discount', `-${fmtMoney(totals.overallDiscMinor, curr)}`);
    addTot('Taxable Amount', fmtMoney(totals.taxableAfterAll, curr));
    if (totals.gstMode === 'cgst_sgst') {
      addTot('CGST', fmtMoney(totals.cgst, curr));
      addTot('SGST', fmtMoney(totals.sgst, curr));
    } else if (totals.gstMode === 'igst') {
      addTot('IGST', fmtMoney(totals.igst, curr));
    }
    addTot('Grand Total', fmtMoney(totals.grandTotal, curr), true);
    paper.appendChild(tbox);

    if (dom.notes && dom.notes.value.trim()) {
      const nbox = el('div', { style: 'margin-top:16px;padding-top:10px;border-top:1px dashed #C9C6BF;font-size:0.78rem;color:#58413C;white-space:pre-line;' });
      nbox.appendChild(el('strong', {}, 'Notes: '));
      nbox.appendChild(document.createTextNode(dom.notes.value.trim()));
      paper.appendChild(nbox);
    }
  }

  function printInvoice() {
    document.body.classList.add('veltora-printing-invoice');
    window.addEventListener('afterprint', () => document.body.classList.remove('veltora-printing-invoice'), { once: true });
    window.print();
  }

  function downloadPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      Utils.showToast('PDF engine unavailable. Use Print -> Save as PDF.', 'warning');
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const curr = dom.currency ? dom.currency.value : 'INR';
    const currCode = (CURRENCIES[curr] || CURRENCIES.INR).code + ' ';
    const fmtPdf = (minor) => currCode + (minor / 100).toFixed(2);
    const totals = computeTotals();

    doc.setFontSize(18);
    doc.setTextColor(166, 51, 27);
    doc.text('INVOICE', 195, 20, { align: 'right' });

    doc.setTextColor(28, 28, 23);
    doc.setFontSize(14);
    doc.text((dom.bizName && dom.bizName.value) || 'Your Business Name', 15, 20);
    doc.setFontSize(9);
    doc.text(`#${(dom.invNumber && dom.invNumber.value) || 'INV-001'}  |  Date: ${(dom.invDate && dom.invDate.value) || todayStr()}`, 195, 27, { align: 'right' });
    if (dom.bizGstin && dom.bizGstin.value) doc.text(`GSTIN: ${dom.bizGstin.value}`, 15, 27);
    if (dom.bizAddr && dom.bizAddr.value) doc.text(dom.bizAddr.value.replace(/\n/g, ', '), 15, 32);

    doc.line(15, 38, 195, 38);
    doc.setFontSize(10);
    doc.text('Bill To:', 15, 46);
    doc.setFontSize(11);
    doc.text((dom.custName && dom.custName.value) || 'Customer Name', 15, 52);
    doc.setFontSize(9);
    if (dom.custAddr && dom.custAddr.value) doc.text(dom.custAddr.value.replace(/\n/g, ', '), 15, 57);
    if (dom.custGstin && dom.custGstin.value) doc.text(`GSTIN: ${dom.custGstin.value}`, 15, 62);

    let y = 74;
    doc.setFillColor(247, 243, 235);
    doc.rect(15, y - 5, 180, 8, 'F');
    doc.setFontSize(9);
    doc.text('Item', 17, y);
    doc.text('Qty', 110, y, { align: 'right' });
    doc.text('Price', 135, y, { align: 'right' });
    doc.text('Tax', 158, y, { align: 'right' });
    doc.text('Amount', 193, y, { align: 'right' });
    y += 8;

    totals.computedItems.forEach((it) => {
      doc.text(String(it.name || 'Item').slice(0, 44), 17, y);
      doc.text(String(it.qty || 0), 110, y, { align: 'right' });
      doc.text((toMinor(it.price) / 100).toFixed(2), 135, y, { align: 'right' });
      doc.text(totals.gstMode === 'none' ? '-' : `${it.taxPct}%`, 158, y, { align: 'right' });
      doc.text((it.amount / 100).toFixed(2), 193, y, { align: 'right' });
      y += 7;
    });

    y += 6;
    doc.line(120, y, 195, y);
    y += 7;
    doc.text(`Subtotal: ${fmtPdf(totals.subMinor)}`, 193, y, { align: 'right' }); y += 6;
    if (totals.itemDiscMinor > 0) { doc.text(`Item Discounts: -${fmtPdf(totals.itemDiscMinor)}`, 193, y, { align: 'right' }); y += 6; }
    if (totals.overallDiscMinor > 0) { doc.text(`Overall Discount: -${fmtPdf(totals.overallDiscMinor)}`, 193, y, { align: 'right' }); y += 6; }
    if (totals.gstMode === 'cgst_sgst') {
      doc.text(`CGST: ${fmtPdf(totals.cgst)}`, 193, y, { align: 'right' }); y += 6;
      doc.text(`SGST: ${fmtPdf(totals.sgst)}`, 193, y, { align: 'right' }); y += 6;
    } else if (totals.gstMode === 'igst') {
      doc.text(`IGST: ${fmtPdf(totals.igst)}`, 193, y, { align: 'right' }); y += 6;
    }
    doc.setFontSize(12);
    doc.setTextColor(166, 51, 27);
    doc.text(`Grand Total: ${fmtPdf(totals.grandTotal)}`, 193, y + 2, { align: 'right' });

    doc.save(`${(dom.invNumber && dom.invNumber.value) || 'invoice'}.pdf`);
    Utils.showToast('Invoice PDF downloaded!', 'success');
  }

  function collectData() {
    return {
      bizName: dom.bizName?.value || '',
      bizAddr: dom.bizAddr?.value || '',
      bizEmail: dom.bizEmail?.value || '',
      bizPhone: dom.bizPhone?.value || '',
      bizGstin: dom.bizGstin?.value || '',
      custName: dom.custName?.value || '',
      custAddr: dom.custAddr?.value || '',
      custEmail: dom.custEmail?.value || '',
      custPhone: dom.custPhone?.value || '',
      custGstin: dom.custGstin?.value || '',
      invNumber: dom.invNumber?.value || 'INV-001',
      invDate: dom.invDate?.value || todayStr(),
      dueDate: dom.dueDate?.value || '',
      currency: dom.currency?.value || 'INR',
      gstMode: dom.gstMode?.value || 'cgst_sgst',
      overallDiscount: dom.overallDiscount?.value || '0',
      terms: dom.terms?.value || '',
      notes: dom.notes?.value || '',
      logoDataUrl,
      items,
      totals: computeTotals()
    };
  }

  function downloadJson() {
    Utils.downloadBlob(new Blob([JSON.stringify(collectData(), null, 2)], { type: 'application/json;charset=utf-8' }), `${(dom.invNumber && dom.invNumber.value) || 'invoice'}.json`);
  }

  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(collectData()));
      Utils.showToast('Draft saved locally in this browser.', 'success');
    } catch (_) {
      Utils.showToast('Could not save draft (storage limit reached).', 'warning');
    }
  }

  function clearDraft() {
    localStorage.removeItem(DRAFT_KEY);
    Utils.showToast('Saved local draft cleared.', 'info');
  }

  function reset() {
    localStorage.removeItem(DRAFT_KEY);
    logoDataUrl = '';
    items = defaultItems();
    [dom.bizName, dom.bizAddr, dom.bizEmail, dom.bizPhone, dom.bizGstin, dom.custName, dom.custAddr, dom.custEmail, dom.custPhone, dom.custGstin, dom.notes].forEach((el) => { if (el) el.value = ''; });
    if (dom.invNumber) dom.invNumber.value = 'INV-001';
    if (dom.invDate) dom.invDate.value = todayStr();
    if (dom.overallDiscount) dom.overallDiscount.value = '0';
    if (dom.currency) dom.currency.value = 'INR';
    if (dom.gstMode) dom.gstMode.value = 'cgst_sgst';
    renderItemsEditor();
    renderPreview();
  }

  return { init, reset };
})();

window.InvoiceGenerator = InvoiceGenerator;
