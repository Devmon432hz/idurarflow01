'use strict';
/**
 * Kaya Marbles Invoice PDF Generator
 * GET /api/invoices/:id/pdf  → returns PDF buffer
 *
 * Uses pure HTML → string to generate a print-ready invoice
 * that matches the Kaya Marble invoice layout exactly.
 *
 * Note: We use html-pdf-node if available, otherwise return HTML for browser print.
 */

const router = require('express').Router();
const { getDb } = require('../database/db');

function tryParseJson(str, fallback = []) {
  try { return JSON.parse(str || '[]'); } catch { return fallback; }
}

function numberToWords(num) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convert(n) {
    if (n === 0) return '';
    if (n < 20) return ones[n] + ' ';
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '') + ' ';
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred ' + convert(n % 100);
    if (n < 100000) return convert(Math.floor(n / 1000)) + 'Thousand ' + convert(n % 1000);
    if (n < 10000000) return convert(Math.floor(n / 100000)) + 'Lakh ' + convert(n % 100000);
    return convert(Math.floor(n / 10000000)) + 'Crore ' + convert(n % 10000000);
  }

  const rupees = Math.floor(num);
  const paise  = Math.round((num - rupees) * 100);
  let result = convert(rupees).trim();
  if (paise > 0) result += ` and ${convert(paise).trim()} Paise`;
  return result ? result + ' Rupees Only' : 'Zero Rupees Only';
}

function buildInvoiceHTML(invoice, settings) {
  const items    = tryParseJson(invoice.items_json, []);
  const maxRows  = Math.max(10, items.length + 2);
  const amtWords = numberToWords(invoice.grand_total_inr || 0);
  const fmt      = (n) => Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Fill up to 10 empty rows
  const displayItems = [...items];
  while (displayItems.length < 10) displayItems.push(null);

  const rows = displayItems.map((item, i) => {
    if (!item) {
      return `<tr>
        <td>${i + 1}</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td>
      </tr>`;
    }
    const sqft = item.sqft !== undefined
      ? Number(item.sqft).toFixed(2)
      : ((parseFloat(item.length) || 0) * (parseFloat(item.width) || 0) / 929.03).toFixed(2);
    return `<tr>
      <td>${i + 1}</td>
      <td style="text-align:left;padding-left:4px"><b>${item.particular || item.product_name || ''}</b></td>
      <td>${item.length || ''}</td>
      <td>${item.width || ''}</td>
      <td>${sqft}</td>
      <td>${item.quantity || ''}</td>
      <td>${item.rate || item.unit_price || ''}</td>
      <td style="text-align:right">${fmt(item.amount || 0)}</td>
    </tr>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Tax Invoice - ${invoice.invoice_number}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: Arial, sans-serif; font-size: 11px; color: #000; background: #fff; }
  .page { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 10mm; }
  h1 { font-size: 16px; text-align: center; margin-bottom: 6px; font-weight: bold; }
  .header-box { border: 1px solid #000; }
  .company-info { display: flex; gap: 0; }
  .company-left { flex: 1; padding: 6px; border-right: 1px solid #000; }
  .company-right { width: 200px; padding: 6px; }
  .company-name { font-size: 16px; font-weight: bold; letter-spacing: 1px; }
  .kaya { color: #c00; font-size: 13px; font-weight: bold; }
  .info-row { display: flex; justify-content: space-between; border-bottom: 1px solid #000; }
  .info-row > div { padding: 4px 6px; flex: 1; border-right: 1px solid #000; }
  .info-row > div:last-child { border-right: none; }
  .buyer-section { padding: 5px 6px; border-bottom: 1px solid #000; }
  .buyer-label { font-weight: bold; font-size: 11px; }
  table.items { width: 100%; border-collapse: collapse; margin-top: 0; }
  table.items th, table.items td { border: 1px solid #000; text-align: center; padding: 3px 4px; font-size: 10px; }
  table.items th { background: #f5f5f5; font-weight: bold; font-size: 10px; }
  table.items tr { height: 20px; }
  .totals { width: 100%; }
  .totals td { border: 1px solid #000; padding: 3px 6px; font-size: 10px; }
  .totals .label { font-weight: bold; }
  .totals .amount { text-align: right; width: 100px; }
  .footer-section { border: 1px solid #000; border-top: none; }
  .amount-words { padding: 5px 6px; border-bottom: 1px solid #000; font-size: 10px; }
  .bank-sign { display: flex; }
  .bank-details { flex: 1; padding: 5px 6px; font-size: 10px; border-right: 1px solid #000; }
  .signatory { width: 200px; padding: 5px 6px; font-size: 10px; text-align: center; }
  .terms { padding: 5px 6px; font-size: 9px; border-top: 1px solid #000; }
  @media print { body { -webkit-print-color-adjust: exact; } }
</style>
</head>
<body>
<div class="page">
  <h1>Tax Invoice</h1>
  <div class="header-box">
    <div class="company-info">
      <div class="company-left">
        <div class="company-name"><span class="kaya">KAYA</span> &nbsp;MARBLE &amp; DESIGNER</div>
        <div>${settings.company_address || '5, Ganesh Estate, Kalvanagar, Nr. Adani CNG Pump, Memco, Naroda, Ahmedabad 382345'}</div>
        <div>GST No: ${settings.company_tax_id || '24AFMPV3652G1Z6'}</div>
        <div>Email : ${settings.company_email || 'kayamarbles@2020gmail.com'}</div>
        <div>Contact No : ${settings.company_phone || '9898559824'}</div>
      </div>
      <div class="company-right">
        <div><b>Invoice No : ${invoice.invoice_number}</b></div>
        <div>Dated: ${invoice.date ? new Date(invoice.date).toLocaleDateString('en-IN') : ''}</div>
        <div style="margin-top:6px"><b>Order No.</b> &nbsp;&nbsp;&nbsp; <b>L.R. NO.</b></div>
        <div>${invoice.order_number || ''} &nbsp;&nbsp;&nbsp; ${invoice.lr_number || ''}</div>
        <div style="margin-top:6px"><b>Transporter :</b> ${invoice.transporter || ''}</div>
      </div>
    </div>
    <div style="border-top:1px solid #000; display:flex">
      <div style="flex:1; padding:5px 6px; border-right:1px solid #000">
        <div class="buyer-label">BUYER</div>
        <div><b>${invoice.customer_name || ''}</b></div>
        <div>${invoice.buyer_address || ''}</div>
        <div>${invoice.buyer_city || ''}</div>
        <div>STATE NAME : ${invoice.buyer_state || ''}</div>
        <div>GST No: ${invoice.buyer_gst || ''}</div>
      </div>
      <div style="width:200px; padding:5px 6px; font-size:10px">
        <div><b>Terms of Delivery</b></div>
      </div>
    </div>
    <table class="items">
      <thead>
        <tr>
          <th style="width:30px">Sl. No</th>
          <th style="text-align:left;padding-left:4px">Particular</th>
          <th style="width:50px">LENGTH</th>
          <th style="width:50px">WIDTH</th>
          <th style="width:50px">SQ.FT</th>
          <th style="width:55px">QUANTITY</th>
          <th style="width:50px">RATE</th>
          <th style="width:80px">AMOUNT</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
        <tr>
          <td colspan="7" style="text-align:right;font-weight:bold">TOTAL</td>
          <td style="text-align:right;font-weight:bold">${fmt(invoice.subtotal_inr)}</td>
        </tr>
        <tr>
          <td colspan="7" style="text-align:right">SGST @ ${invoice.sgst_rate || 9}%</td>
          <td style="text-align:right">${fmt(invoice.sgst_inr)}</td>
        </tr>
        <tr>
          <td colspan="7" style="text-align:right">CGST @ ${invoice.cgst_rate || 9}%</td>
          <td style="text-align:right">${fmt(invoice.cgst_inr)}</td>
        </tr>
        <tr>
          <td colspan="7" style="text-align:right">ROUND OFF</td>
          <td style="text-align:right">${fmt(invoice.round_off_inr)}</td>
        </tr>
        <tr>
          <td colspan="7" style="text-align:right;font-weight:bold">GRAND TOTAL</td>
          <td style="text-align:right;font-weight:bold">${fmt(invoice.grand_total_inr)}</td>
        </tr>
      </tbody>
    </table>
    <div class="amount-words">
      <b>Amount in Words : ${amtWords.toUpperCase()}</b>
    </div>
    <div class="bank-sign">
      <div class="bank-details">
        <div><b>BANKING DETAILS</b></div>
        <div>BANK NAME : ${settings.company_bank_name || 'AXIS BANK LTD.'}</div>
        <div>ACCOUNT NO : ${settings.company_bank_account || ''}</div>
        <div>IFSC CODE : ${settings.company_bank_ifsc || ''}</div>
        <div>BRANCH ADD : ${settings.company_bank_branch || ''}</div>
      </div>
      <div class="signatory">
        <div><b>FOR, KAYA MARBLES &amp; DESIGNER</b></div>
        <div style="margin-top:40px">Authorised Signatory</div>
      </div>
    </div>
    <div class="terms">
      <b>TERMS &amp; CONDITION</b><br/>
      1. Above Price is excluding transportation.<br/>
      2. Once goods loaded from factory, we are not responsible for any kind of breakage and losses during the transit.<br/>
      3. We reserve the right to demand for payment of this bill at any time.<br/>
      4. Out transaction &amp; bill are Subject to Ahmedabad Jurisdiction.<br/>
      5. Goods once sold will not be taken back any circumstances.
    </div>
  </div>
</div>
</body>
</html>`;
}

// GET /api/invoices/:id/pdf
router.get('/:id/pdf', (req, res, next) => {
  try {
    const db = getDb();
    const invoice = db.prepare(`SELECT * FROM invoices WHERE id = ?`).get(req.params.id);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    const settings = db.prepare(`SELECT * FROM settings WHERE id = 'global'`).get() || {};
    const html = buildInvoiceHTML(invoice, settings);

    // Try to use html-pdf-node for actual PDF; if not installed, stream HTML for browser print
    let htmlPdf;
    try { htmlPdf = require('html-pdf-node'); } catch (_) { htmlPdf = null; }

    if (htmlPdf) {
      const options = { format: 'A4', printBackground: true, margin: { top: '5mm', bottom: '5mm', left: '5mm', right: '5mm' } };
      htmlPdf.generatePdf({ content: html }, options)
        .then(pdfBuffer => {
          res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="invoice-${invoice.invoice_number}.pdf"`,
          });
          res.send(pdfBuffer);
        })
        .catch(next);
    } else {
      // Fallback: return HTML (browser will print it)
      res.set({
        'Content-Type': 'text/html',
        'Content-Disposition': `inline; filename="invoice-${invoice.invoice_number}.html"`,
      });
      res.send(html);
    }
  } catch (err) { next(err); }
});

module.exports = router;
