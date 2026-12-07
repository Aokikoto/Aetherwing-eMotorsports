import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Pass a production output directory to also check the static publication gate.
process.env.ASTRO_TELEMETRY_DISABLED = '1';
const modules = process.env.ADMIN_BROWSER_TEST_MODULES || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules';
const { chromium } = await import(pathToFileURL(path.join(modules, 'playwright-core/index.mjs')));
const { dev } = await import('astro');
const root = new URL('../', import.meta.url);
const editionsDirectory = new URL('src/data/weekly/', root);
const issue = JSON.parse(await readFile(new URL('2026-001.json', editionsDirectory), 'utf8'));
const archivePath = '/news/weekly/';
const logoPath = '/images/weekly/aetherwing-weekly-logo.png';
const hasLogo = await access(new URL(`public${logoPath}`, root)).then(() => true, () => false);
const issuePath = `${archivePath}${issue.slug}/`;
const easternDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const isPublic = issue.status === 'published' && issue.date <= easternDate;
const editionFiles = (await readdir(editionsDirectory)).filter(name => name.endsWith('.json'));
const editions = await Promise.all(editionFiles.map(async name => JSON.parse(await readFile(new URL(name, editionsDirectory), 'utf8'))));
const latest = editions.filter(edition => edition.status === 'published' && edition.date <= easternDate)
  .sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug))[0];
const featuredPath = latest ? `${archivePath}${latest.slug}/` : archivePath;

async function checkProduction(dist) {
  const issueOutput = path.join(dist, issuePath, 'index.html');
  const archive = await readFile(path.join(dist, archivePath, 'index.html'), 'utf8');
  assert.match(archive, /Aetherwing Weekly/i);
  for (const page of ['index.html', 'news/index.html']) {
    const html = await readFile(path.join(dist, page), 'utf8');
    assert.ok(html.includes(`href="${featuredPath}"`), `${page} links to the newest edition or unpublished archive`);
    if (!isPublic) assert.ok(!html.includes(issue.headline), `${page} does not reveal the unpublished headline`);
  }

  if (!isPublic) {
    await assert.rejects(access(issueOutput), { code: 'ENOENT' }, 'The production build does not emit the draft issue');
    assert.ok(!archive.includes(issuePath), 'The public archive does not link the draft');
    assert.ok(!archive.includes(issue.headline), 'The public archive does not reveal the unpublished headline');
  } else {
    const html = await readFile(issueOutput, 'utf8');
    assert.ok(html.includes(issue.headline), 'The production build includes the released issue');
    assert.ok(archive.includes(issuePath), 'The approved issue is reachable from the archive');
    if (hasLogo) {
      await access(path.join(dist, logoPath));
      assert.ok(html.includes(`property="og:image" content="https://aetherwing.net${logoPath}"`), 'The release links to its first-party social image');
      assert.ok(archive.includes(`property="og:image" content="https://aetherwing.net${logoPath}"`), 'The archive shares the publication logo');
    }
  }
}

async function checkPdf(page, output) {
  await page.emulateMedia({ media: 'print' });
  const printed = await page.pdf({ path: output, preferCSSPageSize: true, printBackground: true });
  const pages = printed.toString('latin1').match(/\/Type\s*\/Page\b/g) || [];
  assert.ok(pages.length > 1, 'Print emits a multipage PDF');

  const extraction = spawnSync('pdftotext', ['-layout', output, '-'], { encoding: 'utf8' });
  if (extraction.error?.code === 'ENOENT') {
    console.log('Install pdftotext to verify printed folios.');
    return;
  }
  assert.equal(extraction.status, 0, extraction.stderr);
  const content = extraction.stdout.trim().split('\f').filter(sheet => sheet.trim());
  assert.equal(content.length, pages.length, 'Every printed page contains readable issue text');
  for (const [index, sheet] of content.entries()) {
    const footer = sheet.trim().split('\n').at(-1).trim();
    assert.match(footer, new RegExp(`\\bpage\\s+${index + 1}\\s+of\\s+${pages.length}$`, 'i'), `Printed page ${index + 1} has a numbered folio`);
  }
  assert.match(extraction.stdout.replace(/\s+/g, ' '), /Competitors, Not Spectators/i);
  assert.doesNotMatch(extraction.stdout, /Print \/ Save PDF|Full screen/i);
}

if (process.argv[2]) await checkProduction(path.resolve(process.argv[2]));

let server;
let browser;
let temporary;
try {
  server = await dev({
    root,
    server: { host: '127.0.0.1', port: 0 },
    devToolbar: { enabled: false },
    logLevel: 'error'
  });
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true,
    args: ['--no-sandbox']
  });
  const origin = `http://127.0.0.1:${server.address.port}`;
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, reducedMotion: 'reduce' });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin === origin ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  for (const pathname of ['/', '/news/', archivePath]) {
    const response = await page.goto(origin + pathname, { waitUntil: 'domcontentloaded' });
    assert.equal(response?.status(), 200, pathname);
    if (pathname !== archivePath) {
      await page.locator(`main a[href="${featuredPath}"]`).first().waitFor();
    }
    if (!isPublic) {
      assert.equal(await page.locator(`a[href="${issuePath}"]`).count(), 0, `${pathname} keeps the draft out of listings`);
    } else if (pathname === archivePath) {
      await page.locator(`main a[href="${issuePath}"]`).first().waitFor();
    }
  }

  const response = await page.goto(origin + issuePath, { waitUntil: 'domcontentloaded' });
  assert.equal(response?.status(), 200, 'The issue has a dedicated route');
  const publication = page.locator('[data-weekly-issue]');
  const paper = publication.locator('#weekly-paper');
  await paper.getByRole('heading', { level: 1, name: /Competitors, not spectators/i }).waitFor();
  if (issue.cover) {
    const cover = paper.locator('.weekly-photo--cover img');
    await cover.waitFor();
    assert.equal(await cover.getAttribute('src'), issue.cover.src);
    if (new URL(issue.cover.src, origin).origin === origin) await cover.evaluate(image => image.decode());
  }
  for (const section of issue.sections.filter(section => section.logo)) {
    const logo = paper.locator(`#${section.id} .weekly-section__logo`);
    assert.equal(await logo.getAttribute('src'), section.logo.src);
    assert.equal(await logo.getAttribute('alt'), section.logo.alt);
    if (new URL(section.logo.src, origin).origin === origin) await logo.evaluate(image => image.decode());
  }
  assert.ok(await page.evaluate(async () => {
    const fonts = await document.fonts.load('900 32px "Saira Condensed"');
    return fonts.some(font => font.status === 'loaded');
  }), 'The site’s display font loads in the standalone reader');
  assert.match(await paper.innerText(), /AETHERWING WEEKLY/i);
  assert.ok(await paper.locator('table').count() >= 4, 'Results and standings render as editorial tables');
  assert.ok(await paper.locator('#championship-watch meter').count() >= 2, 'Championship points comparisons render from the standings');
  assert.match(await paper.innerText(), /Dakota Sullivan Racing/);
  const editorial = await paper.locator('.weekly-quote--editorial').evaluate(figure => {
    const bounds = figure.getBoundingClientRect();
    const section = figure.closest('section').getBoundingClientRect();
    return {
      columnCount: getComputedStyle(figure.querySelector('blockquote')).columnCount,
      left: bounds.left - section.left,
      right: section.right - bounds.right,
    };
  });
  assert.ok(['auto', '1'].includes(editorial.columnCount), 'The owner’s statement reads in a single column');
  assert.ok(editorial.left > 0 && Math.abs(editorial.left - editorial.right) < 2, 'The owner’s statement is centered on desktop');
  const schedule = paper.locator('#next-on-track');
  assert.equal(await schedule.getByRole('link', { name: /race calendar/i }).getAttribute('href'), '/schedule/');
  if (issue.sections.some(section => section.events?.some(event => event.tentative))) {
    assert.match(await schedule.innerText(), /Tentative/);
  }

  if (!isPublic) {
    assert.match(await page.locator('meta[name="robots"]').getAttribute('content'), /\bnoindex\b/);
    await publication.getByText(/draft for review/i).waitFor();
    assert.equal(await publication.getByRole('button', { name: 'Share issue' }).count(), 0);
  } else {
    await publication.getByRole('button', { name: 'Share issue' }).waitFor();
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), `https://aetherwing.net${issuePath}`);
    if (hasLogo) {
      const logo = paper.locator(`img[src="${logoPath}"]`);
      await logo.evaluate(image => image.decode());
      assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'), `https://aetherwing.net${logoPath}`);
      assert.equal(await page.locator('meta[name="twitter:image"]').getAttribute('content'), `https://aetherwing.net${logoPath}`);
    }
  }

  const contents = publication.locator('#weekly-cover').getByRole('navigation', { name: 'In this edition' });
  const race = paper.locator('.weekly-section__body--results').first();
  const raceDisplay = () => race.evaluate(element => getComputedStyle(element).display);
  assert.equal(await raceDisplay(), 'grid', 'Desktop groups race reporting beside results');
  if (issue.cover) {
    assert.ok(await contents.evaluate(index => {
      const cover = index.parentElement.querySelector('.weekly-photo--cover');
      return index.getBoundingClientRect().left > cover.getBoundingClientRect().right;
    }), 'The desktop front page puts the edition index beside the photo');
  }
  const links = contents.locator('a[href^="#"]');
  assert.ok(await links.count() >= 5, 'Sections are discoverable in the edition navigation');
  for (const link of await links.all()) {
    const target = (await link.getAttribute('href')).slice(1);
    assert.equal(await page.evaluate(id => Boolean(document.getElementById(id)), target), true, `TOC section ${target} exists`);
  }
  const destination = await links.last().getAttribute('href');
  await links.last().click();
  assert.equal(new URL(page.url()).hash, destination);

  const artifacts = process.env.WEEKLY_TEST_ARTIFACTS;
  if (artifacts) await mkdir(artifacts, { recursive: true });
  for (const width of [1360, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `No horizontal overflow at ${width}px`);
    if (width < 680) assert.equal(await raceDisplay(), 'block', 'Mobile stacks race reporting and results');
    if (artifacts && width !== 320) {
      await page.screenshot({ path: path.join(artifacts, `weekly-${width}.png`), fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1360, height: 900 });
  const fullscreen = publication.getByRole('button', { name: 'Full screen' });
  if (await fullscreen.isVisible()) {
    await fullscreen.click();
    await page.waitForFunction(() => document.fullscreenElement?.id === 'weekly-paper');
    await page.evaluate(() => document.exitFullscreen());
  }

  await page.evaluate(() => { window.print = () => { document.body.dataset.weeklyPrinted = 'true'; }; });
  await publication.getByRole('button', { name: 'Print / Save PDF' }).click();
  assert.equal(await page.locator('body').getAttribute('data-weekly-printed'), 'true');
  temporary = await mkdtemp(path.join(tmpdir(), 'aetherwing-weekly-'));
  await checkPdf(page, path.join(artifacts || temporary, 'weekly-issue.pdf'));
  assert.deepEqual(errors, []);
  console.log('PASS: Weekly entry points, issue layout, section navigation, responsive widths, full-screen, and paginated PDF.');
} finally {
  await browser?.close();
  await server?.stop();
  if (temporary) await rm(temporary, { recursive: true, force: true });
}
