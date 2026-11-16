const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../www/js/_r34lp0w3r_.js'), 'utf8');
const validator = source.slice(source.indexOf('IAPPurchaseVerify = async function'), source.indexOf('IAPPurchaseVerified = async function'));

function setup({ restore = false, captureOnly = false } = {}) {
  let payload, grants = 0;
  const window = { __iosIapExpectedProductByTransactionId: new Map(), __iosIapVerifySourceByKey: new Map(),
    __iosIapVerifyInFlightAt: new Map(), env: 'PRO', apiPRO: 'https://example.invalid',
    _trigger_gotPremium: () => { grants++; } };
  const context = vm.createContext({ window, console: { log() {}, warn() {} },
    IOS_IAP_PRODUCT_IDS: new Set(['annual','lifetime']),
    normalizeIosIapTransactionId: id => !id || id === 'appstore.application' ? '' : id,
    getIosIapTransactionKey: () => 'key', isRestoreWindowOpen: () => restore,
    getCurrentIapUserId: () => '100008', notifyIapLoginRequired() {},
    fetch: async (_url, options) => { payload = JSON.parse(options.body); return {
      json: async () => ({ ok: false, ignored: true, mode: 'status', receiptVerified: true }) }; }
  });
  vm.runInContext(captureOnly ? validator.replace('const response = await res.json();', 'return payload;') : validator, context);
  return { run: (body, callback = () => {}) => context.IAPPurchaseVerify(body, callback), get payload() { return payload; }, get grants() { return grants; }, window };
}

test('general application receipt sends status mode without an arbitrary catalogue product or premium grant', async () => {
  const h = setup(); let response;
  await h.run({ transaction: { id: 'appstore.application', appStoreReceipt: 'private' }, products: [{ id: 'lifetime' }, { id: 'annual' }] }, value => { response = value; });
  assert.equal(h.payload.verificationMode, 'status');
  assert.deepEqual(h.payload.products, []);
  assert.deepEqual(h.payload.transaction.products, []);
  assert.equal(h.grants, 0);
  assert.equal(response.receiptVerified, true);
});

test('concrete purchase uses its transaction product rather than the first catalogue item', async () => {
  const h = setup({ captureOnly: true });
  await h.run({ transaction: { id: 'tx', products: [{ id: 'annual' }], appStoreReceipt: 'private' }, products: [{ id: 'lifetime' }] });
  assert.equal(h.payload.verificationMode, 'purchase');
  assert.equal(h.payload.transaction.productId, 'annual');
  assert.equal(h.payload.transaction.products[0].id, 'annual');
});

test('explicit general restore has its own mode and does not request lifetime by default', async () => {
  const h = setup({ restore: true, captureOnly: true });
  await h.run({ transaction: { id: 'appstore.application', appStoreReceipt: 'private' }, products: [{ id: 'lifetime' }] });
  assert.equal(h.payload.verificationMode, 'restore');
  assert.deepEqual(h.payload.products, []);
});
