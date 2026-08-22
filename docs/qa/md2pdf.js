const fs = require('fs');
const path = require('path');
const { marked } = require('marked');
const puppeteer = require('/home/starboy/Material-Management-System/node_modules/puppeteer');

marked.setOptions({ gfm: true, breaks: false });

const CSS = `
  * { box-sizing: border-box; }
  body {
    font-family: "Segoe UI", Helvetica, Arial, sans-serif;
    font-size: 9.4pt;
    line-height: 1.45;
    color: #1a1f26;
    margin: 0;
  }

  /* ---- Headings ---- */
  h1 {
    font-size: 19pt;
    color: #1f3352;
    margin: 0 0 4px;
    padding-bottom: 7px;
    border-bottom: 2.5px solid #1f3352;
    letter-spacing: -0.3px;
  }
  h2 {
    font-size: 12.5pt;
    color: #1f3352;
    margin: 20px 0 7px;
    padding-bottom: 3px;
    border-bottom: 1px solid #c2ccdb;
    page-break-after: avoid;
  }
  h3 {
    font-size: 10.6pt;
    color: #2b4468;
    margin: 13px 0 4px;
    page-break-after: avoid;
  }
  h4 { font-size: 9.8pt; margin: 10px 0 3px; color: #2b4468; }

  p { margin: 0 0 7px; }

  /* ---- Tables ---- */
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 12px;
    font-size: 8.4pt;
    page-break-inside: avoid;
  }
  th {
    background: #1f3352;
    color: #fff;
    text-align: left;
    padding: 5px 7px;
    font-weight: 600;
    font-size: 8.2pt;
    border: 1px solid #1f3352;
  }
  td {
    padding: 4.5px 7px;
    border: 1px solid #d3dae5;
    vertical-align: top;
  }
  tbody tr:nth-child(even) td { background: #f5f7fa; }

  /* ---- Code ---- */
  code {
    font-family: "Cascadia Mono", Consolas, "Courier New", monospace;
    font-size: 8.1pt;
    background: #eef1f6;
    padding: 1px 4px;
    border-radius: 2px;
    color: #1f3352;
  }
  pre {
    background: #f5f7fa;
    border: 1px solid #d3dae5;
    border-left: 3px solid #1f3352;
    padding: 8px 10px;
    border-radius: 2px;
    overflow-x: auto;
    page-break-inside: avoid;
    margin: 7px 0 11px;
  }
  pre code {
    background: none;
    padding: 0;
    font-size: 7.9pt;
    line-height: 1.42;
    color: #1a1f26;
  }

  /* ---- Lists ---- */
  ul, ol { margin: 5px 0 9px; padding-left: 20px; }
  li { margin-bottom: 3px; }

  /* ---- Blockquote (QA notes) ---- */
  blockquote {
    margin: 9px 0;
    padding: 7px 12px;
    background: #f2f6fc;
    border-left: 3px solid #4a6da8;
    color: #24303f;
    page-break-inside: avoid;
  }
  blockquote p { margin: 0 0 4px; }
  blockquote p:last-child { margin-bottom: 0; }

  /* ---- Rules ---- */
  hr {
    border: none;
    border-top: 1px solid #c2ccdb;
    margin: 16px 0;
  }

  strong { color: #12203a; }
  a { color: #1f3352; text-decoration: none; }

  /* Keep a heading with the block that follows it */
  h2 + table, h2 + p, h3 + table, h3 + p { page-break-before: avoid; }

  /* Status markers — emoji have no glyph in headless Chrome and print as
     tofu boxes, so they are substituted for styled dots before rendering. */
  .st { font-weight: 700; letter-spacing: 0.2px; }
  .st::before { content: "●"; margin-right: 4px; font-size: 10pt; line-height: 0; }
  .st-ok   { color: #1c7c4a; }
  .st-open { color: #b3261e; }
  .st-warn { color: #a16207; }

  /* Task-list checkboxes */
  input[type="checkbox"] { margin-right: 5px; transform: translateY(1px); }
  li:has(input[type="checkbox"]) { list-style: none; margin-left: -14px; }
`;

// Emoji -> styled dot. Keeps the Markdown source readable on GitHub while
// producing a document that prints correctly.
const STATUS_MAP = [
  [/✅/g, '<span class="st st-ok"></span>'],
  [/❌/g, '<span class="st st-open"></span>'],
  [/🔴/g, '<span class="st st-open"></span>'],
  [/⏸️?/g, '<span class="st st-warn"></span>'],
  [/⚠️?/g, '<span class="st st-warn"></span>'],
];

function substituteStatusMarkers(src) {
  return STATUS_MAP.reduce((acc, [re, rep]) => acc.replace(re, rep), src);
}

async function render(mdPath, outPath, docTitle) {
  const md = fs.readFileSync(mdPath, 'utf8');
  const bodyHtml = substituteStatusMarkers(marked.parse(md));

  const html = `<!doctype html><html><head><meta charset="utf-8">
    <title>${docTitle}</title><style>${CSS}</style></head>
    <body>${bodyHtml}</body></html>`;

  const tmp = path.join(path.dirname(outPath), '.tmp-' + path.basename(outPath) + '.html');
  fs.writeFileSync(tmp, html);

  const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto('file://' + tmp, { waitUntil: 'networkidle0' });

  await page.pdf({
    path: outPath,
    format: 'Letter',
    printBackground: true,
    margin: { top: '0.7in', bottom: '0.65in', left: '0.6in', right: '0.6in' },
    displayHeaderFooter: true,
    headerTemplate: `<div style="font-size:7pt;color:#7a869c;width:100%;padding:0 0.6in;
        font-family:'Segoe UI',Arial,sans-serif;display:flex;justify-content:space-between;">
        <span>Material Management System — QA</span><span>${docTitle}</span></div>`,
    footerTemplate: `<div style="font-size:7pt;color:#7a869c;width:100%;padding:0 0.6in;
        font-family:'Segoe UI',Arial,sans-serif;display:flex;justify-content:space-between;">
        <span>Confidential — Internal QA Document</span>
        <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
  });

  await browser.close();
  fs.unlinkSync(tmp);

  const pages = (fs.readFileSync(outPath).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  console.log(`${path.basename(outPath).padEnd(42)} ${pages} pages`);
}

(async () => {
  const docs = [
    ['TEST-PLAN.md', 'MMS-QA-TEST-PLAN.pdf', 'Test Plan (MMS-QA-TP-001)'],
    ['DEFECT-LOG.md', 'MMS-QA-DEFECT-LOG.pdf', 'Defect Log'],
    ['TEST-SUMMARY-REPORT.md', 'MMS-QA-TEST-SUMMARY-REPORT.pdf', 'Test Summary Report (MMS-QA-TSR-001)'],
  ];
  const dir = '/home/starboy/Material-Management-System/docs/qa';
  for (const [src, out, title] of docs) {
    await render(path.join(dir, src), path.join(dir, out), title);
  }
})();
