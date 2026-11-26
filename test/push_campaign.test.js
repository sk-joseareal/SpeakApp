const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../www/js/_r34lp0w3r_.js'), 'utf8');
const start = source.indexOf("    Push.addListener('pushNotificationActionPerformed',");
const end = source.indexOf('\n    });', start) + '\n    });'.length;
const listenerSource = source.slice(start, end);

function openPush(data, platform = 'ios') {
  let listener;
  let recorded;
  let navigated = false;
  let queued = false;
  vm.runInNewContext(listenerSource, {
    Push: { addListener(_name, callback) { listener = callback; } },
    window: { Capacitor: { getPlatform: () => platform }, trackAnalyticsEvent(name, params) { recorded = { name, params }; } },
    logFullObject() {}, Rlog() {},
    dispatchPushNotificationDestination() { navigated = true; },
    queuePushInboxNotification() { queued = true; }
  });
  listener({ notification: { data }, actionId: 'tap' });
  return { recorded, navigated, queued };
}

for (const platform of ['ios', 'android']) {
  test(`${platform}: tapping a campaign push records its name and keeps navigation/inbox behavior`, () => {
    const { recorded, navigated, queued } = openPush({ campaign_name: '  Reactivación noviembre  ' }, platform);
    assert.equal(recorded.name, 'push_notification_open');
    assert.equal(recorded.params.campaign_name, 'Reactivación noviembre');
    assert.equal(recorded.params.platform, platform);
    assert.equal(recorded.params.action_id, 'tap');
    assert.ok(navigated && queued);
  });
}

test('pushes without a valid campaign keep the existing event without an empty parameter', () => {
  for (const data of [undefined, {}, { campaign_name: '' }, { campaign_name: '  ' }, { campaign_name: 123 }]) {
    const { recorded } = openPush(data);
    assert.equal(recorded.name, 'push_notification_open');
    assert.ok(!Object.hasOwn(recorded.params, 'campaign_name'));
  }
});

test('campaign name is limited to 100 characters for Analytics', () => {
  assert.equal(openPush({ campaign_name: 'a'.repeat(120) }).recorded.params.campaign_name.length, 100);
});
