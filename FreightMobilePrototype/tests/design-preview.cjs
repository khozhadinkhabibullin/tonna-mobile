// Generate a local design review without building an APK.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
(async () => {
  const output = path.resolve(__dirname, '../../build/design-preview');
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    await page.locator('#loginCode').fill('246810');
    await page.locator('#loginForm button[type="submit"]').click();
    await page.locator('[data-nav="profile"]').click();
    await page.screenshot({ path: path.join(output, '01-profile.png') });
    await page.getByRole('button', { name: 'Госсервисы', exact: true }).click();
    await page.screenshot({ path: path.join(output, '02-connect.png') });
    await page.getByRole('button', { name: 'Согласен, продолжить', exact: true }).click();
    await page.screenshot({ path: path.join(output, '03-loading.png') });
    await page.locator('.egov-document-row').first().waitFor();
    await page.screenshot({ path: path.join(output, '04-documents.png') });
    await page.getByRole('button', { name: 'Удостоверение личности (УДВ) →', exact: true }).click();
    await page.screenshot({ path: path.join(output, '05-document.png') });
    const screens = [['01-profile', 'Профиль'], ['02-connect', 'Подключение'], ['03-loading', 'eGov + TONNA'], ['04-documents', 'Документы'], ['05-document', 'Просмотр УДВ']];
    fs.writeFileSync(path.join(output, 'index.html'), `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>TONNA — Госсервисы</title><style>body{margin:0;background:#17191b;color:#fffdf8;font-family:Arial;padding:32px}h1{margin:0 0 8px}p{color:#c4c6c7}main{display:flex;gap:24px;overflow:auto;padding:16px 0 30px}figure{margin:0;flex:0 0 312px}figcaption{padding:12px 0;color:#ff5c19;font-weight:bold}img{width:312px;display:block;border:1px solid #3b3e42}</style><h1>TONNA / Госсервисы</h1><p>Дизайн-превью · Локальное демо, без настоящей интеграции с eGov</p><main>${screens.map(([file, title]) => `<figure><figcaption>${title}</figcaption><img src="${file}.png" alt="${title}"></figure>`).join('')}</main></html>`);
    console.log(path.join(output, 'index.html'));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
