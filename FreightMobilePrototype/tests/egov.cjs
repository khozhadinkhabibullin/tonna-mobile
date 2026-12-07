const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
    page.setDefaultTimeout(8000);
    const errors = [], requests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
    const click = name => page.getByRole('button', { name, exact: true }).click();
    const open = async () => {
      await page.locator('[data-nav="profile"]').click();
      await click('Госсервисы');
    };
    const load = async (fail = false) => {
      if (fail) {
        await page.locator('.gov-demo-tools summary').click();
        await page.locator('#egovSimulateError').check();
      }
      await click('Согласен, продолжить');
    };
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    await page.locator('#loginCode').fill('246810');
    await page.locator('#loginForm button[type="submit"]').click();
    await page.locator('[data-nav="profile"]').click();
    assert.equal(await page.getByRole('button', { name: 'Госсервисы', exact: true }).count(), 1);
    assert.equal(await page.locator('.egov-profile-document').count(), 0);
    await click('Госсервисы');
    assert(await page.getByRole('button', { name: 'Согласен, продолжить', exact: true }).isVisible());
    await load(true);
    assert.equal(await page.locator('.gov-brand-lockup img[alt="eGov"]').count(), 1);
    assert.equal(await page.locator('.gov-brand-lockup img[alt="TONNA"]').count(), 1);
    await page.getByRole('alert').waitFor();
    await click('ПОВТОРИТЬ →');
    await click('Удостоверение личности (УДВ) →');
    assert.equal(await page.locator('.gov-image-preview img').getAttribute('src'), 'assets/document-identity.svg');
    await page.locator('.gov-image-preview').click();
    await page.locator('#photoViewer').waitFor({ state: 'visible' });
    await page.locator('#closeViewer').click();
    await page.locator('#photoViewer').waitFor({ state: 'hidden' });
    await page.goBack();
    assert.equal(await page.locator('.egov-document-row').count(), 3);
    assert.deepEqual(await page.locator('.egov-document-row').evaluateAll(rows => rows.map(row => row.getAttribute('aria-label'))), ['Удостоверение личности (УДВ) →', 'Техпаспорт →', 'Водительские права →']);
    await click('Отключить');
    await click('УДАЛИТЬ И ОТКЛЮЧИТЬ');
    await open();
    await load();
    await click('Отменить');
    await page.waitForTimeout(2400);
    assert.equal(await page.locator('.egov-document-row').count(), 0);
    await page.locator('[data-nav="profile"]').click();
    await click('Выйти');
    await page.locator('#registerTab').click();
    await page.locator('#registerName').fill('Demo Carrier');
    await page.locator('#registerPhone').fill('+7 700 000 11 22');
    await page.locator('#registerEmail').fill('demo@example.test');
    await page.locator('[data-register-role="carrier"]').click();
    await page.locator('#registerForm button[type="submit"]').click();
    await open();
    await load();
    await page.locator('.egov-document-row').first().waitFor();
    assert.equal(await page.locator('.egov-document-row').count(), 3);
    assert.equal(await page.locator('[data-nav="profile"]').getAttribute('aria-current'), 'page');
    await click('Техпаспорт →');
    assert.equal(await page.locator('.gov-image-preview img').getAttribute('src'), 'assets/document-vehicle.svg');
    await page.locator('[data-nav="profile"]').click();
    await click('Выйти');
    await page.locator('#loginPhone').fill('+7 700 000 11 22');
    await page.locator('#loginCode').fill('246810');
    await page.locator('#loginForm button[type="submit"]').click();
    await open();
    assert(await page.getByRole('button', { name: 'Согласен, продолжить', exact: true }).isVisible());
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('eGov mock: consent, error/retry, documents, back, disconnect, cancellation, roles, logout isolation and no network PASS');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
