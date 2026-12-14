import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

process.env.ASTRO_TELEMETRY_DISABLED = '1';
const modules = process.env.ADMIN_BROWSER_TEST_MODULES || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules';
const { chromium } = await import(pathToFileURL(path.join(modules, 'playwright-core/index.mjs')));
const { dev } = await import('astro');
const root = new URL('../', import.meta.url);
const editionsDirectory = new URL('src/data/weekly/', root);
const issueJson = await readFile(new URL('2026-003.json', editionsDirectory), 'utf8');
const issue = JSON.parse(issueJson);
const archivePath = '/news/weekly/';
const issuePath = `${archivePath}2026-003/`;
const previousPath = `${archivePath}2026-002/`;
const easternDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());
const isPublic = issue.status === 'published' && issue.date <= easternDate;

assert.equal(issue.slug, '2026-003');
assert.equal(issue.volume, '01');
assert.equal(issue.issue, '003');
assert.equal(issue.date, '2026-12-14');
assert.deepEqual(issue.coverage, { start: '2026-12-07', end: '2026-12-13' });
assert.doesNotMatch(issueJson, /whittemore/i, 'Issue 003 uses Will without a surname');

const eldoraResults = [
  ['Hailey', 'AEM', '5', '5', '5', '0'],
  ['Dale', 'DSR', '4', '4', '3', '+1']
];
const greeceResults = [
  ['Hailey', 'AEM', '5', '6', '6', '5', '38'],
  ['Will', 'AEM', '7', '5', '5', '3', '44'],
  ['Firework', 'AEM', '6', '7', 'DNF 9', 'DNF 9', '30'],
  ['Dale', 'DSR', '4', '9', '7', '8', '32']
];
const cupStandings = [
  ['lancejuly28', '546', 'Locked In'], ['JJElliott2004', '440', 'Locked In'],
  ['pa05', '356', 'Locked In'], ['UN88475544', '345', 'Locked In'], ['IIKyle5Larson', '313', 'Locked In'],
  ['58bbwapache', '263', 'Above Cutoff'], ['GuillermoChase', '262', 'Above Cutoff'],
  ['Aokikoto', '249', 'Above Cutoff'], ['John_Hunter38', '210', 'Above Cutoff'],
  ['frogboy4783', '207', 'Above Cutoff'], ['Raceartstudios', '128', 'Below Cutoff'],
  ['DJ_Mons3rTrucks', '122', 'Below Cutoff'], ['kingofgamez_YT', '90', 'Eliminated'],
  ['FueledByMayonnaise', '83', 'Eliminated'], ['NoodlesLuv2011', '74', 'Eliminated'],
  ['TBDAN1E', '60', 'Eliminated'], ['Muffin', '43', 'Eliminated'], ['ComoDW', '42', 'Eliminated'],
  ['Planefan638', '28', 'Eliminated'], ['codydgoforth', '2', 'Eliminated']
];
const openStandings = [
  ['pa05 (Payson)', '536', 'Contender'], ['JJElliott2004 (JJ)', '500', 'Contender'],
  ['daleapache88 (Dale)', '353', 'Eliminated'], ['Aokikoto (Hailey)', '246', 'Eliminated'],
  ['UN88475544', '190', 'Eliminated'], ['DJMons3rTrucks', '174', 'Eliminated'],
  ['Dune *', '154', 'Eliminated'], ['IIKyle5Larson (Rocky)', '130', 'Suspended'],
  ['bowlingsham1 (WowShamWow44)', '54', 'Eliminated'], ['Kanevme (Jayden)', '42', 'Eliminated'],
  ['GuillermoChase', '40', 'Eliminated'], ['TaylorKenseth17 (Taylor)', '0', 'Eliminated'],
  ['Pxssls', '0', 'Eliminated'], ['codydgoforth', '0', 'Eliminated'], ['FueledByMayonnaise (Fat)', '0', 'Eliminated']
];

// Pass a production output directory to check the built archive and landing pages.
if (process.argv[2]) {
  const dist = path.resolve(process.argv[2]);
  for (const slug of ['2026-001', '2026-002']) {
    await access(path.join(dist, archivePath, slug, 'index.html'));
  }
  const issueFile = path.join(dist, issuePath, 'index.html');
  if (isPublic) {
    const html = await readFile(issueFile, 'utf8');
    assert.match(html, /<title>The Road Ahead \| Aetherwing Weekly Issue 003<\/title>/i);
    assert.ok(html.includes('https://aetherwing.net' + issuePath), 'Release includes its canonical URL');
    assert.match(html, /property="og:image" content="https:\/\/aetherwing\.net\//, 'Release has first-party Open Graph art');
    assert.ok(html.includes(previousPath), 'Issue 003 links to its predecessor');
    const previousHtml = await readFile(path.join(dist, previousPath, 'index.html'), 'utf8');
    assert.ok(previousHtml.includes(issuePath), 'Issue 002 links forward after release');
  } else {
    await assert.rejects(access(issueFile), { code: 'ENOENT' }, 'Unapproved draft has no production route');
  }
  const editions = await Promise.all((await readdir(editionsDirectory)).filter(name => name.endsWith('.json')).map(async name =>
    JSON.parse(await readFile(new URL(name, editionsDirectory), 'utf8'))
  ));
  const latest = editions.filter(edition => edition.status === 'published' && edition.date <= easternDate)
    .sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug))[0];
  for (const entry of ['index.html', 'news/index.html', 'news/weekly/index.html']) {
    const html = await readFile(path.join(dist, entry), 'utf8');
    assert.ok(html.includes(`${archivePath}${latest.slug}/`), `${entry} features the latest released edition`);
    if (!isPublic) {
      assert.ok(!html.includes(issuePath), `${entry} hides the unapproved issue`);
      assert.ok(!html.toLowerCase().includes(issue.headline.toLowerCase()), `${entry} hides the unapproved headline`);
    }
  }
}

const clean = text => text.trim().replace(/\s+/g, ' ');
const position = text => text.replace(/^P(?=\d)/i, '');
const classification = text => /^DNF/i.test(text)
  ? `DNF ${text.match(/\d+/)?.[0] ?? ''}`.trim()
  : position(text);
const standingsRows = (rows, expected) => rows.find(table => table.length === expected.length && table[0].includes(expected[0][0]));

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
  assert.equal(response?.status(), 200, 'Issue 003 is accessible for local review');
  const paper = page.locator('[data-weekly-issue] #weekly-paper');
  await paper.getByRole('heading', { level: 1, name: /the road ahead/i }).waitFor();
  assert.match(await paper.locator('.weekly-masthead__folio').innerText(), /December 14, 2026/i);
  assert.match(await paper.locator('.weekly-masthead__coverage').innerText(), /December 7\s*[–-]\s*13, 2026/i);
  for (const [selector, alt] of [
    ['.weekly-photo--cover img', /No\. 33.*HEATWAVE Visual Christmas Special/],
    ['#firework .weekly-photo img', /No\. 43 Dollar Tree and Ziploc/],
    ['#paint-booth .weekly-photo img', /No\. 33.*HEATWAVE/]
  ]) {
    const render = paper.locator(selector);
    await render.scrollIntoViewIfNeeded();
    assert.match(await render.getAttribute('alt'), alt);
    await render.evaluate(image => image.decode());
  }
  assert.equal(await paper.getByRole('navigation', { name: 'Other editions' }).locator(`a[href="${previousPath}"]`).count(), 1);
  if (!isPublic) {
    assert.match(await page.locator('meta[name="robots"]').getAttribute('content'), /noindex/);
    assert.equal(await paper.getByRole('button', { name: 'Share issue' }).count(), 0);
  }

  const body = await paper.innerText();
  assert.doesNotMatch(body, /whittemore/i);
  const fireworkSpotlight = await paper.locator('#firework').innerText();
  assert.match(fireworkSpotlight, /\bREALFRWK\b/);
  assert.match(fireworkSpotlight, /No\. 43/i);
  assert.match(fireworkSpotlight, /championship position (?:remains |is )?unconfirmed/i);
  assert.match(body, /voluntarily retired/i);
  assert.match(body, /independent (?:partner |team|organization)/i);
  assert.match(body, /\bGMeA\b/);

  const interviews = [
    ['eldora-cockpit', [
      ['Hailey', ['incompetence with every driver except one', 'takes ME out'], [
        'I want to run my own races and finish good under my own circumstances'
      ]],
      ['Dale', ['having fun that race.', '8/10'], [
        'I decided that I was gonna turn into a skater boy and flipped a few times.'
      ]]
    ]],
    ['greece-cockpit', [
      ['Hailey', ['I’m glad that Payson got the win', 'the same exact people figure out every week'], [
        'I feel as though I am definitely NOT competitive or ever in anything when I’m at a non-drafting track and that frustrates me bigly'
      ]],
      ['Will', ['finished P3 at the end', 'Stage points were achieved today, but barely.', 'The 33 team overall had a good day today.']],
      ['Dale', ['OHHHHH BOY.', 'SOMEHOW AGAIN', 'I accidentally fucked Payson over in the last laps and felt very bad.'], [
        'But then I started fading. And fading. And fading.'
      ]]
    ]],
    ['road-ahead', [
      ['Hailey', ['I’m not 100% sure where I will go', 'I DEFINITELY do not see me winning a championship anytime soon.'], [
        'I want to see an improvement and a reason to keep going'
      ]],
      ['Will', ['79 points away from the Chase with 3 races left', "And I'm absolutely thinking about returning next season."], [
        'consistency is key',
        "I'm looking forward to keep that train moving and hopefully eventually grabbing that first W"
      ]],
      ['Dale', ['returning under the GMeA banner and will be running the No. 20 car.'], [
        'I’m trying to rack up as many non-last place finishes as humanly possible but it’s not gonna be easy.'
      ]]
    ]],
    ['firework', [['Hailey Bell', ['He joined the league and wanted a ride.', 'Expectations are to just have fun and run good.']]]],
    ['owners-desk', [['Hailey Bell', ['give ourselves the best shot for a championship', 'He is now one spot below the cutoff.'], [
      'Can’t wait to see what me and him can do together in the Chase'
    ]]]]
  ];
  for (const [id, responses] of interviews) {
    const quotes = paper.locator(`#${id} .weekly-quote`);
    assert.deepEqual(await quotes.locator('figcaption strong').allTextContents(), responses.map(([speaker]) => speaker), `${id} interview speakers and order`);
    for (const [index, [speaker, phrases, pulls = []]] of responses.entries()) {
      const quote = quotes.nth(index);
      const statement = clean(await quote.locator('blockquote').innerText());
      for (const phrase of phrases) assert.ok(statement.includes(phrase), `${id} ${speaker} retains “${phrase}”`);
      for (const pull of pulls) assert.ok(statement.toLowerCase().includes(pull.toLowerCase()), `${id} pulls directly from ${speaker}’s interview`);
      assert.deepEqual(await quote.locator('.weekly-quote__pulls p').allTextContents(), pulls.map(pull => `“${pull}”`), `${id} ${speaker} displays every requested excerpt`);
    }
  }
  assert.match(await paper.locator('#eldora-cockpit').innerText(), /Hailey later clarified the contact with Dale.*He didn’t compromise my race/s);
  for (const id of ['greece', 'greece-cockpit']) {
    assert.doesNotMatch(await paper.locator(`#${id}`).innerText(), /\b(?:spin(?:ning|s)?|spun)\b/i, 'Will’s Greece spin correction stays in effect');
  }
  const closing = paper.locator('#supporters');
  assert.equal(await closing.locator('blockquote').count(), 0, 'The signed closing is editorial prose');
  assert.match(await closing.locator('.weekly-prose').innerText(), /We’ll see you at the racetrack!/);
  assert.equal(await closing.locator('.weekly-section__attribution strong').innerText(), 'Hailey Bell');
  assert.equal(await closing.locator('.weekly-section__attribution span').innerText(), 'Owner, Aetherwing eMotorsports');

  const rows = await paper.locator('table').evaluateAll(tables => tables.map(table =>
    Array.from(table.tBodies[0].rows, row => Array.from(row.cells, cell => cell.textContent.trim()))
  ));
  const eldora = rows.find(table => table.length === 2 && table[0].length === 6 && table.some(row => row.includes('AEM') && row.includes('0')));
  assert.deepEqual(eldora?.map(row => row.map(position)), eldoraResults, 'Eldora classification matches the brief');
  const greece = rows.find(table => table.length === 4 && table[0].length === 7 && table.some(row => row.includes('Firework')));
  assert.deepEqual(greece?.map(row => row.map(classification)), greeceResults, 'Greece classification and retirement match the brief');
  for (const [label, standings] of [['Cup', cupStandings], ['Late Models', openStandings]]) {
    const table = standingsRows(rows, standings);
    assert.deepEqual(table?.map(([rank, ...cells]) => [position(rank), ...cells]), standings.map((row, index) => [String(index + 1), ...row]), `${label} standings preserve the exact supplied order and status`);
  }
  const cupTable = paper.locator('#cup-championship').getByRole('table', { name: /official.*cup series standings/i });
  assert.equal(await cupTable.locator('td.weekly-standing-locked').count(), 5, 'Only officially locked drivers use the locked style');
  assert.equal(await cupTable.locator('td.weekly-standing-out').count(), 8, 'Eliminated Cup entries use the correct status color');
  assert.equal(position(await cupTable.locator('tr.weekly-table__cutoff th').innerText()), '10');
  const openTable = paper.locator('#late-models-championship').getByRole('table', { name: /official.*late models standings/i });
  assert.equal(await openTable.locator('td.weekly-standing-eliminated').count(), 12);
  assert.equal(await openTable.locator('td.weekly-standing-suspended').innerText(), 'Suspended');
  const margins = clean(await paper.locator('[data-weekly-cutoff]').innerText());
  assert.match(margins, /207 points.*Dale.*\+56 above cutoff.*Hailey.*\+42 above cutoff.*Will.*[−-]79 below cutoff/);
  const points = rows.find(table => table.some(row => row.includes('Firework') && row.includes('30')) && table.some(row => row.includes('227')));
  assert.deepEqual(points?.map(row => row.at(-1)?.replace(/^\+/, '')), ['78', '75', '44', '30', '227'], 'Weekend points totals reconcile');
  const teams = rows.find(table => table.some(row => row.includes('152')) && table.some(row => row.includes('75')));
  assert.deepEqual(teams?.map(row => row.at(-1)?.replace(/^\+/, '')), ['152', '75', '227'], 'Team totals stay separate');
  const breakdowns = paper.locator('#weekend-performance [data-weekly-breakdown]');
  assert.equal(await breakdowns.count(), 2, 'There are separate driver and team point breakdowns');
  assert.match(clean(await breakdowns.first().innerText()), /Hailey 78 points.*Dale 75 points.*Will 44 points.*Firework 30 points/);
  assert.match(clean(await breakdowns.last().innerText()), /Aetherwing.*152 points.*Dakota Sullivan Racing.*75 points/);
  assert.match(body, /Madhouse Championship Finale/);
  assert.match(body, /Mountain Peak 400/);
  assert.match(body, /December 20, 2026.*5:00 PM ET/);
  assert.match(body, /December 20, 2026.*7:00 PM ET/);

  const charts = paper.locator('[data-weekly-chart]');
  assert.equal(await charts.count(), 3, 'Eldora, Greece, and the three-week tracker have progression charts');
  for (const [section, expected] of [
    ['eldora', [['Hailey', 5, 5, 5], ['Dale', 4, 4, 3]]],
    ['late-models-trend', [['Hailey', 4, 4, 5], ['Dale', 5, 5, 3]]],
  ]) {
    const chart = paper.locator(`#${section} [data-weekly-chart]`);
    const legend = await chart.locator('.weekly-progress__legend li').evaluateAll(items => items.map(item =>
      [item.querySelector('strong').textContent.trim(), ...[...item.querySelector('span').textContent.matchAll(/P(\d+)/g)].map(match => Number(match[1]))]
    ));
    assert.deepEqual(legend, expected, `${section} chart uses the supplied positions`);
    const firstY = Number(await chart.locator('text').filter({ hasText: /^P1$/ }).getAttribute('y'));
    const lastY = Number(await chart.locator('text').filter({ hasText: /^P5$/ }).getAttribute('y'));
    assert.ok(firstY < lastY, `P1 is at the top of the ${section} chart`);
  }
  const greeceChart = charts.filter({ has: page.locator('[data-chart-series="firework"]') });
  assert.equal(await greeceChart.count(), 1);
  const firework = greeceChart.locator('[data-chart-series="firework"]');
  const activeLine = firework.locator('[data-chart-line]');
  assert.equal(await activeLine.count(), 1, 'Firework’s only active line links qualifying to Stage 1');
  for (const [axis, from, to] of [['x', 'qualifying', 'stage-1'], ['y', 'qualifying', 'stage-1']]) {
    const coord = checkpoint => firework.locator(`circle[data-checkpoint="${checkpoint}"]`).getAttribute(`c${axis}`);
    assert.equal(await activeLine.getAttribute(`${axis}1`), await coord(from));
    assert.equal(await activeLine.getAttribute(`${axis}2`), await coord(to));
  }
  assert.equal(await firework.locator('[data-chart-marker][data-checkpoint="final"][data-classified="true"]').count(), 1, 'Ninth place is an isolated final classification');
  const y1 = Number(await greeceChart.locator('text').filter({ hasText: /^P1$/ }).getAttribute('y'));
  const y9 = Number(await greeceChart.locator('text').filter({ hasText: /^P9$/ }).getAttribute('y'));
  assert.ok(y1 < y9, 'P1 is at the top of the progression chart');
  const chartView = greeceChart.getByRole('combobox', { name: 'Chart view' });
  const visibleSeries = () => greeceChart.locator('[data-chart-series]:visible').count();
  await chartView.selectOption('all');
  assert.equal(await visibleSeries(), 4, 'Greece displays exactly the four supplied drivers');
  await chartView.selectOption('driver:firework');
  assert.equal(await visibleSeries(), 1);
  assert.ok(await firework.isVisible());
  assert.match(clean(await greeceChart.locator('[data-chart-key="firework"]').innerText()), /retir/i);

  for (const width of [1360, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Issue fits at ${width}px`);
    assert.ok(await chartView.isVisible(), `Chart stays interactive at ${width}px`);
    assert.equal(await paper.locator('.weekly-quote blockquote:visible').count(), 10, `All interviews stay visible at ${width}px`);
    assert.equal(await paper.locator('.weekly-quote__pulls p:visible').count(), 9, `All pull quotes stay visible at ${width}px`);
  }

  await page.emulateMedia({ media: 'print' });
  assert.ok(!await chartView.isVisible(), 'The chart control is hidden in print');
  assert.equal(await visibleSeries(), 4, 'Print shows every supplied driver regardless of the selected filter');
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  assert.ok((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length > 1);
  const extraction = spawnSync('pdftotext', ['-layout', '-', '-'], { input: pdf, encoding: 'utf8' });
  if (extraction.error?.code !== 'ENOENT') {
    assert.equal(extraction.status, 0, extraction.stderr);
    assert.match(extraction.stdout, /page\s+1\s+of\s+\d+/i);
    assert.match(extraction.stdout, /The Road Ahead/i);
    assert.match(extraction.stdout, /Firework/);
    const printed = clean(extraction.stdout);
    for (const phrase of [
      'gonna turn into a skater boy', 'OHHHHH BOY.', 'that frustrates me bigly', 'Stage points were achieved today, but barely.',
      'hopefully eventually grabbing that first W', 'Expectations are to just have fun and run good.',
      'Can’t wait to see what me and him can do together in the Chase', 'We’ll see you at the racetrack! Hailey Bell Owner, Aetherwing eMotorsports'
    ]) {
      assert.ok(printed.includes(phrase), `The PDF retains “${phrase}”`);
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS: Issue 003 release gating, exact racing data, original interviews, retirement chart, responsive reader, and print.');
} finally {
  await browser?.close();
  await server?.stop();
}
