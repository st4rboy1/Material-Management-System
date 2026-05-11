const prisma = require('../config/prisma');
const ExcelJS = require('exceljs');
const QRCode = require('qrcode');
const fs = require('fs');
const puppeteer = require('puppeteer');

const PDF_RENDER_TIMEOUT_MS = Number(process.env.PDF_RENDER_TIMEOUT_MS || 30000);
const PDF_BROWSER_LAUNCH_TIMEOUT_MS = Number(process.env.PDF_BROWSER_LAUNCH_TIMEOUT_MS || 60000);

const resolveChromiumExecutablePath = () => {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
  ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return undefined;
};

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(value));

const formatDate = (value) => {
  if (!value) return '—';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
};

const toText = (value, fallback = '—') => {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text.length > 0 ? text : fallback;
};

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const sanitizeFilenamePart = (value) =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'purchase-order';

const mapPurchaseOrderForExport = (po) => {
  const items = po.items.map((item) => ({
    id: item.id,
    material_name: item.material ? item.material.name : null,
    material_sku: item.material ? item.material.sku : null,
    material_unit: item.material ? item.material.unit : null,
    quantity: Number(item.quantity),
    received_quantity: Number(item.receivedQuantity || 0),
    unit_price: Number(item.unitPrice),
    total_price: Number(item.totalPrice),
  }));

  return {
    id: po.id,
    order_number: po.orderNumber,
    supplier_name: po.supplier ? po.supplier.name : null,
    warehouse_name: po.warehouse ? po.warehouse.name : null,
    status: po.status,
    total_amount: Number(po.totalAmount),
    expected_delivery: po.expectedDelivery,
    notes: po.notes,
    created_by_name: po.creator ? `${po.creator.firstName} ${po.creator.lastName}` : null,
    approved_by_name: po.approver ? `${po.approver.firstName} ${po.approver.lastName}` : null,
    approved_at: po.approvedAt,
    created_at: po.createdAt,
    item_count: items.length,
    items,
  };
};

const buildPurchaseOrderPreviewHtml = (order, token = '') => {
  const rows = order.items
    .map(
      (item, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>
            <div class="strong">${escapeHtml(toText(item.material_name))}</div>
            <div class="muted">${escapeHtml(toText(item.material_sku))}</div>
          </td>
          <td class="right">${escapeHtml(toText(item.material_unit))}</td>
          <td class="right">${item.quantity}</td>
          <td class="right">${item.received_quantity}</td>
          <td class="right">${formatCurrency(item.unit_price)}</td>
          <td class="right">${formatCurrency(item.total_price)}</td>
        </tr>
      `,
    )
    .join('');

  const generatedAt = formatDate(new Date());
  const orderId = order.id;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(order.order_number)} Preview</title>
    <style>
      @page {
        size: A4;
        margin: 12mm;
      }

      * {
        box-sizing: border-box;
      }

      html, body {
        margin: 0;
        padding: 0;
      }

      body {
        font-family: "Segoe UI", Arial, sans-serif;
        color: #0f172a;
        background: #f8fafc;
      }

      .toolbar {
        position: sticky;
        top: 0;
        background: #fff;
        border-bottom: 2px solid #0f172a;
        padding: 12px 16px;
        display: flex;
        gap: 8px;
        z-index: 100;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
      }

      .toolbar button,
      .toolbar a {
        padding: 8px 16px;
        border: 1px solid #0f172a;
        background: #0f172a;
        color: #fff;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
        font-weight: 600;
        transition: background 0.2s;
        text-decoration: none;
        display: inline-block;
      }

      .toolbar button:hover,
      .toolbar a:hover {
        background: #1e293b;
      }

      .pdf-form {
        display: inline;
        margin: 0;
      }

      .pdf-form button {
        margin: 0;
      }

      .container {
        max-width: 900px;
        margin: 20px auto;
        background: #fff;
        padding: 24px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      }

      .document {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        border-bottom: 2px solid #0f172a;
        padding-bottom: 10px;
      }

      .title {
        font-size: 24px;
        margin: 0;
      }

      .subtitle {
        margin: 4px 0 0;
        color: #475569;
        font-size: 12px;
      }

      .status {
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        padding: 6px 10px;
        border: 1px solid #0f172a;
        background: #0f172a;
        color: #fff;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }

      .card {
        border: 1px solid #0f172a;
        padding: 8px;
      }

      .label {
        margin: 0;
        color: #64748b;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }

      .value {
        margin: 6px 0 0;
        font-weight: 600;
        font-size: 13px;
      }

      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11px;
      }

      th,
      td {
        border: 1px solid #0f172a;
        padding: 6px;
        vertical-align: top;
      }

      th {
        background: #e2e8f0;
        text-align: left;
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }

      .strong {
        font-weight: 600;
      }

      .muted {
        color: #64748b;
        font-size: 10px;
      }

      .right {
        text-align: right;
      }

      .totals {
        display: flex;
        justify-content: flex-end;
      }

      .totals table {
        width: 44%;
      }

      .totals td {
        font-size: 12px;
      }

      .notes {
        border: 1px solid #0f172a;
        padding: 8px;
      }

      .footer {
        border-top: 1px solid #0f172a;
        padding-top: 8px;
        color: #64748b;
        font-size: 10px;
        display: flex;
        justify-content: space-between;
      }

      @media print {
        .toolbar {
          display: none;
        }
        .container {
          max-width: 100%;
          margin: 0;
          padding: 0;
          box-shadow: none;
        }
        body {
          background: #fff;
        }
      }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <button type="button" class="print-btn" title="Press Ctrl+P to print">🖨️ Print (Ctrl+P)</button>
      <form method="GET" action="/api/export/purchase-orders/${orderId}/pdf" class="pdf-form">
        <input type="hidden" name="token" value="${token}" />
        <button type="submit" class="download-btn">⬇️ Download PDF</button>
      </form>
    </div>
    <div class="container">
      <main class="document">
        <header class="header">
          <div>
            <h1 class="title">${escapeHtml(order.order_number)}</h1>
            <p class="subtitle">Purchase Order • Created ${formatDate(order.created_at)}</p>
          </div>
          <div class="status">${escapeHtml(toText(order.status).toUpperCase())}</div>
        </header>

        <section class="grid">
          <article class="card">
            <p class="label">Supplier</p>
            <p class="value">${escapeHtml(toText(order.supplier_name))}</p>
          </article>
          <article class="card">
            <p class="label">Destination Warehouse</p>
            <p class="value">${escapeHtml(toText(order.warehouse_name))}</p>
          </article>
          <article class="card">
            <p class="label">Created By</p>
            <p class="value">${escapeHtml(toText(order.created_by_name))}</p>
          </article>
          <article class="card">
            <p class="label">Expected Delivery</p>
            <p class="value">${escapeHtml(formatDate(order.expected_delivery))}</p>
          </article>
        </section>

        <section>
          <table>
            <thead>
              <tr>
                <th style="width: 36px">#</th>
                <th>Material</th>
                <th style="width: 72px" class="right">Unit</th>
                <th style="width: 72px" class="right">Qty</th>
                <th style="width: 92px" class="right">Received</th>
                <th style="width: 112px" class="right">Unit Price</th>
                <th style="width: 112px" class="right">Line Total</th>
              </tr>
            </thead>
            <tbody>
              ${rows || '<tr><td colspan="7" class="muted">No line items.</td></tr>'}
            </tbody>
          </table>
        </section>

        <section class="totals">
          <table>
            <tbody>
              <tr>
                <td class="strong">Total Items</td>
                <td class="right">${order.item_count}</td>
              </tr>
              <tr>
                <td class="strong">Total Amount</td>
                <td class="right strong">${formatCurrency(order.total_amount)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="notes">
          <p class="label">Notes</p>
          <p class="value">${escapeHtml(toText(order.notes))}</p>
        </section>

        <footer class="footer">
          <span>Generated ${generatedAt}</span>
          <span>Material Management System</span>
        </footer>
      </main>
    </div>
  </body>
</html>`;
};

const buildPurchaseOrderHtml = (order) => {
  const rows = order.items
    .map(
      (item, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>
            <div class="strong">${escapeHtml(toText(item.material_name))}</div>
            <div class="muted">${escapeHtml(toText(item.material_sku))}</div>
          </td>
          <td class="right">${escapeHtml(toText(item.material_unit))}</td>
          <td class="right">${item.quantity}</td>
          <td class="right">${item.received_quantity}</td>
          <td class="right">${formatCurrency(item.unit_price)}</td>
          <td class="right">${formatCurrency(item.total_price)}</td>
        </tr>
      `,
    )
    .join('');

  const generatedAt = formatDate(new Date());

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(order.order_number)} PDF</title>
    <style>
      @page {
        size: A4;
        margin: 12mm;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        font-family: "Segoe UI", Arial, sans-serif;
        color: #0f172a;
        background: #fff;
      }

      .document {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        border-bottom: 2px solid #0f172a;
        padding-bottom: 10px;
      }

      .title {
        font-size: 24px;
        margin: 0;
      }

      .subtitle {
        margin: 4px 0 0;
        color: #475569;
        font-size: 12px;
      }

      .status {
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        padding: 6px 10px;
        border: 1px solid #0f172a;
        background: #0f172a;
        color: #fff;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }

      .card {
        border: 1px solid #0f172a;
        padding: 8px;
      }

      .label {
        margin: 0;
        color: #64748b;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }

      .value {
        margin: 6px 0 0;
        font-weight: 600;
        font-size: 13px;
      }

      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 11px;
      }

      th,
      td {
        border: 1px solid #0f172a;
        padding: 6px;
        vertical-align: top;
      }

      th {
        background: #e2e8f0;
        text-align: left;
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }

      .strong {
        font-weight: 600;
      }

      .muted {
        color: #64748b;
        font-size: 10px;
      }

      .right {
        text-align: right;
      }

      .totals {
        display: flex;
        justify-content: flex-end;
      }

      .totals table {
        width: 44%;
      }

      .totals td {
        font-size: 12px;
      }

      .notes {
        border: 1px solid #0f172a;
        padding: 8px;
      }

      .footer {
        border-top: 1px solid #0f172a;
        padding-top: 8px;
        color: #64748b;
        font-size: 10px;
        display: flex;
        justify-content: space-between;
      }
    </style>
  </head>
  <body>
    <main class="document">
      <header class="header">
        <div>
          <h1 class="title">${escapeHtml(order.order_number)}</h1>
          <p class="subtitle">Purchase Order • Created ${formatDate(order.created_at)}</p>
        </div>
        <div class="status">${escapeHtml(toText(order.status).toUpperCase())}</div>
      </header>

      <section class="grid">
        <article class="card">
          <p class="label">Supplier</p>
          <p class="value">${escapeHtml(toText(order.supplier_name))}</p>
        </article>
        <article class="card">
          <p class="label">Destination Warehouse</p>
          <p class="value">${escapeHtml(toText(order.warehouse_name))}</p>
        </article>
        <article class="card">
          <p class="label">Created By</p>
          <p class="value">${escapeHtml(toText(order.created_by_name))}</p>
        </article>
        <article class="card">
          <p class="label">Expected Delivery</p>
          <p class="value">${escapeHtml(formatDate(order.expected_delivery))}</p>
        </article>
      </section>

      <section>
        <table>
          <thead>
            <tr>
              <th style="width: 36px">#</th>
              <th>Material</th>
              <th style="width: 72px" class="right">Unit</th>
              <th style="width: 72px" class="right">Qty</th>
              <th style="width: 92px" class="right">Received</th>
              <th style="width: 112px" class="right">Unit Price</th>
              <th style="width: 112px" class="right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="7" class="muted">No line items.</td></tr>'}
          </tbody>
        </table>
      </section>

      <section class="totals">
        <table>
          <tbody>
            <tr>
              <td class="strong">Total Items</td>
              <td class="right">${order.item_count}</td>
            </tr>
            <tr>
              <td class="strong">Total Amount</td>
              <td class="right strong">${formatCurrency(order.total_amount)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="notes">
        <p class="label">Notes</p>
        <p class="value">${escapeHtml(toText(order.notes))}</p>
      </section>

      <footer class="footer">
        <span>Generated ${generatedAt}</span>
        <span>Material Management System</span>
      </footer>
    </main>
  </body>
</html>`;
};

const createPdfBufferFromHtml = async (html) => {
  const executablePath = resolveChromiumExecutablePath();
  const launchOptions = {
    headless: true,
    timeout: PDF_BROWSER_LAUNCH_TIMEOUT_MS,
    pipe: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--no-zygote',
      '--single-process',
    ],
  };

  if (executablePath) {
    launchOptions.executablePath = executablePath;
  }

  const browser = await puppeteer.launch(launchOptions);

  try {
    const page = await browser.newPage();
    await page.setContent(html, {
      waitUntil: 'networkidle0',
      timeout: PDF_RENDER_TIMEOUT_MS,
    });
    await page.emulateMediaType('print');

    const pdfBytes = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '12mm',
        right: '12mm',
        bottom: '12mm',
        left: '12mm',
      },
    });

    return Buffer.isBuffer(pdfBytes) ? pdfBytes : Buffer.from(pdfBytes);
  } finally {
    await browser.close();
  }
};

// GET /api/export/materials/excel
exports.materialsExcel = async (req, res, next) => {
  try {
    const materials = await prisma.material.findMany({
      where: { isActive: true },
      include: {
        category: { select: { name: true } },
        supplier: { select: { name: true } },
        stock: {
          include: { warehouse: { select: { name: true } } },
        },
      },
      orderBy: { name: 'asc' },
    });

    const rows = materials.flatMap((m) =>
      m.stock.map((s) => ({
        Name: m.name,
        SKU: m.sku,
        Barcode: m.barcode,
        Category: m.category ? m.category.name : '',
        Supplier: m.supplier ? m.supplier.name : '',
        Warehouse: s.warehouse ? s.warehouse.name : '',
        Quantity: Number(s.quantity),
        Unit: m.unit,
        'Unit Price': Number(m.unitPrice),
        'Min Stock': Number(s.minimumStock),
        Location: s.warehouseLocation || '',
      })),
    );

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Materials');

    if (rows.length > 0) {
      worksheet.columns = Object.keys(rows[0]).map((key) => ({ header: key, key }));
      rows.forEach((row) => worksheet.addRow(row));
    }

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename=materials.xlsx');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

// GET /api/export/qrcode/:materialId
exports.generateQRCode = async (req, res, next) => {
  try {
    const material = await prisma.material.findUnique({
      where: { id: parseInt(req.params.materialId) },
      select: { id: true, name: true, sku: true, barcode: true },
    });
    if (!material) return res.status(404).json({ error: 'Material not found.' });

    const qrData = JSON.stringify(material);
    const qrImage = await QRCode.toDataURL(qrData, { width: 300, margin: 2 });
    res.json({ qr_code: qrImage, material });
  } catch (err) {
    next(err);
  }
};

// GET /api/export/purchase-orders/:id/pdf
exports.purchaseOrderPdf = async (req, res, next) => {
  try {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: req.params.id },
      include: {
        supplier: { select: { name: true } },
        warehouse: { select: { name: true } },
        creator: { select: { firstName: true, lastName: true } },
        approver: { select: { firstName: true, lastName: true } },
        items: {
          include: {
            material: { select: { name: true, sku: true, unit: true } },
          },
          orderBy: { id: 'asc' },
        },
      },
    });

    if (!po) {
      return res.status(404).json({ error: 'Purchase order not found.' });
    }

    const order = mapPurchaseOrderForExport(po);
    const html = buildPurchaseOrderHtml(order);
    const pdfBuffer = await createPdfBufferFromHtml(html);
    const filename = `${sanitizeFilenamePart(order.order_number)}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

// GET /api/export/purchase-orders/:id/preview
exports.purchaseOrderPreview = async (req, res, next) => {
  try {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: req.params.id },
      include: {
        supplier: { select: { name: true } },
        warehouse: { select: { name: true } },
        creator: { select: { firstName: true, lastName: true } },
        approver: { select: { firstName: true, lastName: true } },
        items: {
          include: {
            material: { select: { name: true, sku: true, unit: true } },
          },
          orderBy: { id: 'asc' },
        },
      },
    });

    if (!po) {
      return res.status(404).json({ error: 'Purchase order not found.' });
    }

    const order = mapPurchaseOrderForExport(po);
    const token = req.query.token || '';
    const html = buildPurchaseOrderPreviewHtml(order, token);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err) {
    next(err);
  }
};
