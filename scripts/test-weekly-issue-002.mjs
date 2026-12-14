import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

process.env.ASTRO_TELEMETRY_DISABLED = '1';
const modules = process.env.ADMIN_BROWSER_TEST_MODULES || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules';
const { chromium } = await import(pathToFileURL(path.join(modules, 'playwright-core/index.mjs')));
const { dev } = await import('astro');
const root = new URL('../', import.meta.url);
const issue = JSON.parse(await readFile(new URL('src/data/weekly/2026-002.json', root), 'utf8'));
const archivePath = '/news/weekly/';
const issuePath = `${archivePath}2026-002/`;
const previousPath = `${archivePath}2026-001/`;
const easternDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());
const isPublic = issue.status === 'published' && issue.date <= easternDate;

assert.equal(issue.slug, '2026-002');
assert.equal(issue.volume, '01');
assert.equal(issue.issue, '002');
assert.equal(issue.date, '2026-12-07');

const monzaClassification = [
  ['1', 'Haydon', '2', '2', '8', '1'], ['2', 'Lance', '1', '1', '1', '2'],
  ['3', 'Hailey', '7', '4', '6', '3'], ['4', 'Payson', '8', '7', '5', '4'],
  ['5', 'Dale', '4', '8', '7', '5'], ['6', 'Will', '5', '5', '4', '6'],
  ['7', 'Rocky', '6', '6', '2', '7'], ['8', 'Frog', '—', '9', 'DNF', '8'],
  ['9', 'JJ', '3', '3', '3', '9']
];
const cupStandings = [
  ['lancejuly28', '491'], ['JJElliott2004', '254'], ['UN88475544', '345'], ['IIKyle5Larson', '313'],
  ['GuillermoChase', '262'], ['pa05', '293'], ['John_Hunter38', '210'], ['58bbwapache', '231'],
  ['Aokikoto', '211'], ['frogboy4783', '173'], ['kingofgamez_YT', '90'], ['FueledByMayonnaise', '83'],
  ['DJ_Mons3rTrucks', '82'], ['NoodlesLuv2011', '74'], ['TBDAN1E', '60'], ['Raceartstudios', '84'],
  ['Muffin', '43'], ['ComoDW', '42'], ['Planefan638', '28'], ['codydgoforth', '2']
];
const openStandings = [
  ['pa05 (Payson)', '488', 'In contention'], ['JJElliott2004 (JJ)', '454', 'In contention'],
  ['daleapache88 (Dale)', '310', 'Eliminated'], ['Aokikoto (Hailey)', '206', 'Eliminated'],
  ['UN88475544', '190', 'Eliminated'], ['Dune *', '154', 'Eliminated'],
  ['IIKyle5Larson (Rocky)', '130', 'Suspended'], ['DJMonst3rTrucks', '111', 'Eliminated'],
  ['bowlingsham1 (WowShamWow44)', '54', 'Eliminated'], ['Kanevme (Jayden)', '42', 'Eliminated'],
  ['GuillermoChase', '40', 'Eliminated'], ['TaylorKeseth17 (Taylor)', '0', 'Eliminated'],
  ['Pxssls', '0', 'Eliminated'], ['codydgoforth', '0', 'Eliminated'], ['FueledByMayonnaise (Fat)', '0', 'Eliminated']
];

// Pass the output directory of a production build to verify what actually ships.
if (process.argv[2]) {
  const dist = path.resolve(process.argv[2]);
  await access(path.join(dist, previousPath, 'index.html'));
  const issueFile = path.join(dist, issuePath, 'index.html');
  if (isPublic) {
    await access(issueFile);
    const archive = await readFile(path.join(dist, archivePath, 'index.html'), 'utf8');
    assert.ok(archive.includes(issuePath), 'The archive includes the published issue');
  } else {
    await assert.rejects(access(issueFile), { code: 'ENOENT' }, 'Draft has no production route');
    for (const entry of ['index.html', 'news/index.html', 'news/weekly/index.html']) {
      const html = await readFile(path.join(dist, entry), 'utf8');
      assert.ok(!html.includes(issuePath), `${entry} excludes the unpublished route`);
      assert.ok(!html.toLowerCase().includes(issue.headline.toLowerCase()), `${entry} excludes the unpublished headline`);
    }
  }
}

let server;
let browser;
try {
  server = await dev({ root, server: { host: '127.0.0.1', port: 0 }, devToolbar: { enabled: false }, logLevel: 'error' });
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox']
  });
  const origin = `http://127.0.0.1:${server.address.port}`;
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, reducedMotion: 'reduce' });
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  const response = await page.goto(origin + issuePath, { waitUntil: 'domcontentloaded' });
  assert.equal(response?.status(), 200, 'The issue is reachable for local review');
  const paper = page.locator('[data-weekly-issue] #weekly-paper');
  await paper.getByRole('heading', { level: 1, name: /aetherwing takes flight/i }).waitFor();
  if (!isPublic) {
    assert.match(await page.locator('meta[name="robots"]').getAttribute('content'), /noindex/);
    assert.equal(await page.getByRole('button', { name: 'Share issue' }).count(), 0);
  }
  await paper.locator(`a[href="${previousPath}"]`).first().waitFor();

  const rows = await paper.locator('table').evaluateAll(tables => tables.map(table =>
    Array.from(table.tBodies[0].rows, row => Array.from(row.cells, cell => cell.textContent.trim()))
  ));
  const positional = value => value.replace(/^P(?=\d)/i, '');
  const fullMonza = rows.find(table => table.length === 9 && table.some(row => row.includes('Frog')));
  assert.deepEqual(fullMonza?.map(row => row.map((value, index) => index === 1 ? value : positional(value))), monzaClassification);
  const greenBay = rows.find(table => table.length === 5 && table.some(row => row.includes('Dodge')));
  assert.deepEqual(greenBay?.map(row => row.map(positional)), [
    ['JJ', '—', '—', '3', '1', '1'],
    ['Dune', '—', '—', '2', '4', '2'],
    ['Payson', '—', '—', '4', '5', '3'],
    ['Hailey', 'AEM', 'Dodge', '5', '2', '4'],
    ['Dale', 'DSR', 'Chevrolet', '1', '3', '5'],
  ]);
  assert.doesNotMatch(await paper.innerText(), /JamesRacer22/i, 'Race reporting uses JJ’s requested display name');
  const withPositions = table => table.map((row, index) => [String(index + 1), ...row]);
  for (const [label, standings] of [['Cup', cupStandings], ['Open', openStandings]]) {
    const table = rows.find(entries => entries.length === standings.length && entries[0].includes(standings[0][0]));
    assert.deepEqual(table?.map(([position, ...cells]) => [positional(position), ...cells]), withPositions(standings), `${label} standings keep the supplied order`);
  }
  const standings = paper.locator('#championship-watch');
  const highlighted = await standings.locator('tr.weekly-table__source-highlight th').allTextContents();
  assert.deepEqual(highlighted.map(positional), ['12', '14', '15', '19', '20'], 'Cup marks are retained in source order');
  assert.equal(await standings.locator('td.weekly-standing-suspended').textContent(), 'Suspended');
  assert.equal(await standings.locator('meter[aria-label="Will previous points"]').getAttribute('value'), '45');
  assert.equal(await standings.locator('meter[aria-label="Will current points"]').getAttribute('value'), '84');
  const weekend = await paper.locator('#weekend').innerText();
  const issueText = await paper.innerText();
  for (const fullName of ['Hailey Bell', 'William Whittemore']) {
    assert.ok(weekend.includes(fullName), `${fullName} is introduced in the opening story`);
    assert.equal(issueText.split(fullName).length - 1, 1, `${fullName} appears once in the edition`);
  }
  assert.match(weekend, /Average finish\s*4\.6/i);
  assert.match(weekend, /Championship points gained\s*\+211/i);
  assert.match(await paper.locator('#supporters blockquote').innerText(), /We appreciate you all for all of the support\.\s*I hope y’all are excited after this week,\s*the fun is just beginning\./);
  if (!isPublic) {
    const owner = paper.locator('#owners-desk');
    assert.match(await owner.innerText(), /Proposed owner statement for approval/i);
    assert.match(await owner.locator('blockquote').innerText(), /proud of Will,/);
  }
  const schedule = await paper.locator('#next-on-track').innerText();
  assert.match(schedule, /Heartland Dirt Crown/);
  assert.match(schedule, /Olympian 300/);
  assert.match(schedule, /Eldora Speedway/);
  assert.match(schedule, /Greece Speedway/);
  assert.match(schedule, /December 13, 2026/);
  assert.match(schedule, /Heartland Dirt Crown\s+Eldora Speedway\s+December 13, 2026 · 5:00 PM ET/);
  assert.match(schedule, /Olympian 300\s+Greece Speedway\s+December 13, 2026 · 7:00 PM ET/);
  assert.doesNotMatch(schedule, /Tentative|Expected start/i);

  const charts = paper.locator('[data-weekly-chart]');
  const greenBayChart = paper.locator('#green-bay [data-weekly-chart]');
  assert.equal(await greenBayChart.locator('[data-chart-series]').count(), 5);
  assert.equal(await greenBayChart.locator('[data-chart-marker]').count(), 15);
  assert.equal(await greenBayChart.locator('[data-chart-line]').count(), 10);
  const greenBayLegend = await greenBayChart.locator('.weekly-progress__legend li').evaluateAll(items =>
    items.map(item => Array.from(item.children, child => child.textContent.trim()))
  );
  assert.deepEqual(greenBayLegend, greenBay.map(([name, , , qualifying, halfway, finish]) =>
    [name, `${qualifying} → ${halfway} → ${finish}`]
  ), 'Green Bay chart matches every driver’s three positions');
  const greenBayView = greenBayChart.getByLabel('Chart view', { exact: true });
  await greenBayView.selectOption('featured');
  assert.equal(await greenBayChart.locator('[data-chart-series]:visible').count(), 2, 'Green Bay featured view shows Hailey and Dale');
  const pole = Number(await greenBayChart.locator('text').filter({ hasText: /^P1$/ }).getAttribute('y'));
  const fifth = Number(await greenBayChart.locator('text').filter({ hasText: /^P5$/ }).getAttribute('y'));
  assert.ok(pole < fifth, 'P1 appears above P5');
  const monza = charts.filter({ has: page.locator('[data-chart-series="frog"]') });
  assert.equal(await monza.count(), 1, 'Monza has one progression chart');
  assert.equal(await monza.locator('[data-chart-key="hailey-bell"] strong').textContent(), 'Hailey');
  assert.equal(await monza.locator('[data-chart-key="william-whittemore"] strong').textContent(), 'Will');
  const frog = monza.locator('[data-chart-series="frog"]');
  assert.equal(await frog.locator('[data-chart-line]').count(), 0, 'Frog’s missing checkpoints never create a line');
  assert.equal(await frog.locator('[data-chart-marker]').count(), 2, 'Frog has a Stage 1 result and a separate final classification');
  assert.equal(await frog.locator('[data-chart-marker][data-checkpoint="stage-1"]').count(), 1);
  assert.equal(await frog.locator('[data-chart-marker][data-checkpoint="final"][data-classified="true"]').count(), 1);
  const view = monza.getByLabel('Chart view', { exact: true });
  const visibleSeries = () => monza.locator('[data-chart-series]:visible').count();
  await view.selectOption('all');
  assert.equal(await visibleSeries(), 9, 'Full field contains all revised entries');
  await view.selectOption('featured');
  assert.equal(await visibleSeries(), 3, 'Featured view shows the three partner drivers');
  await view.selectOption('driver:frog');
  assert.equal(await visibleSeries(), 1, 'Individual view isolates the selected driver');
  assert.match(await monza.innerText(), /DNF/i);

  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Issue fits at ${width}px`);
  }

  await page.setViewportSize({ width: 1360, height: 900 });
  await page.emulateMedia({ media: 'print' });
  assert.ok(!await view.isVisible(), 'Print hides interactive chart controls');
  assert.equal(await visibleSeries(), 9, 'Print includes the full progression even after filtering');
  assert.equal(await greenBayChart.locator('[data-chart-series]:visible').count(), 5, 'Print includes the full Green Bay field');
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  assert.ok((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length > 1, 'Issue prints as multiple pages');
  const extraction = spawnSync('pdftotext', ['-layout', '-', '-'], { input: pdf, encoding: 'utf8' });
  if (extraction.error?.code !== 'ENOENT') {
    assert.equal(extraction.status, 0, extraction.stderr);
    assert.match(extraction.stdout, /page\s+1\s+of\s+\d+/i);
    assert.match(extraction.stdout, /Aetherwing Takes Flight/i);
    assert.match(extraction.stdout, /Frog/);
  }
  assert.deepEqual(errors, []);
  console.log('PASS: Issue 002 route and release visibility, supplied standings and classification, progression filters, mobile widths, and print.');
} finally {
  await browser?.close();
  await server?.stop();
}
