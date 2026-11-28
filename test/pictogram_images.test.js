const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');

const app = path.join(__dirname, '..');
const moduleSource = fs.readFileSync(path.join(app, 'www/js/data/pictogram-images.js'), 'utf8');
const load = () => import('data:text/javascript;base64,' + Buffer.from(moduleSource).toString('base64'));
const home = fs.readFileSync(path.join(app, 'www/js/pages/home.js'), 'utf8');

test('every training word resolves to its generated image and content-specific cache version', async () => {
  const { getPictogramAsset, PICTOGRAM_IMAGE_VERSIONS } = await load();
  const training = JSON.parse(fs.readFileSync(path.join(app, 'www/js/data/training-data.json'), 'utf8'));
  const words = new Set(training.sessions.flatMap(s => s.speak.spelling.words.map(w => w.toLowerCase())));
  assert.deepEqual(Object.keys(PICTOGRAM_IMAGE_VERSIONS).sort(), [...words].sort());
  assert.equal(words.size, 159);
  for (const word of words) {
    const asset = getPictogramAsset(word);
    const url = new URL(asset.src, 'https://app.invalid/');
    const file = path.join(app, 'www', url.pathname);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 12);
    assert.equal(url.searchParams.get('v'), hash, word);
    if (asset.legacySrc) assert.ok(fs.existsSync(path.join(app, 'www', asset.legacySrc)), word);
  }
  assert.deepEqual(getPictogramAsset(' PÉNCIL '), getPictogramAsset('pencil'));
  assert.equal(getPictogramAsset('unknown word').src, 'assets/pictograms/unknown-word.svg');
  assert.equal(getPictogramAsset('CAN').meaning, 'poder');
  assert.equal(getPictogramAsset('EAT').meaning, 'comer');
});

test('quick-practice cards use WebP and reviewed accessible meanings without revealing the English answer', async () => {
  const { getPictogramAsset } = await load();
  const start = home.indexOf('    const wordsMarkup = englishWords.map');
  const code = home.slice(start, home.indexOf('    const modeLabel', start));
  const output = vm.runInNewContext(`(function(){${code};return wordsMarkup}).call({quickPracticeModuleMode:'play'})`, {
    getPictogramAsset, englishWords: ['CAN', 'EAT'], localizedWords: ['lata', 'comida'],
    isSpanish: true, game: { marks: [], phase: 'speaking', flash: -1 },
    escapeHtml: value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  });
  assert.match(output, /can\.webp\?v=/);
  assert.match(output, /eat\.webp\?v=/);
  assert.match(output, /alt="poder"/);
  assert.match(output, /alt="comer"/);
  assert.doesNotMatch(output, /alt="lata"|alt="comida"|quick-module-word-revealed/);
});

test('image failures try the old SVG once, then show text, including cached failures', () => {
  const start = home.indexOf('    const syncImageFallbacks = () =>');
  const code = home.slice(start, home.indexOf('    const existingScreen', start));
  function bind(legacySrc, complete = false) {
    const fallback = { hidden: true };
    let handler;
    const image = { dataset: { legacySrc }, hidden: false, complete, naturalWidth: 0,
      addEventListener(_name, callback) { handler = callback; },
      parentElement: { querySelector() { return fallback; } } };
    vm.runInNewContext(`(function(){${code};syncImageFallbacks()}).call(context)`, {
      context: { querySelectorAll: () => [image] }
    });
    return { image, fallback, error: () => handler() };
  }
  const old = bind('assets/pictograms/book.svg');
  old.error(); assert.equal(old.image.src, 'assets/pictograms/book.svg');
  assert.equal(old.fallback.hidden, true);
  old.error(); assert.equal(old.image.hidden, true); assert.equal(old.fallback.hidden, false);
  const missing = bind(''); missing.error(); assert.equal(missing.fallback.hidden, false);
  const cached = bind('', true); assert.equal(cached.fallback.hidden, false);
});
