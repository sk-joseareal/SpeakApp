const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../www/js/_r34lp0w3r_.js'), 'utf8');
const start = source.indexOf("    Push.addListener('pushNotificationActionPerformed',");
const end = source.indexOf('\n    });', start) + '\n    });'.length;
const listenerSource = source.slice(start, end);

function pushHarness(platform = 'ios', bridge = true) {
  let listener;
  const events = [];
  let navigated = false;
  let queued = false;
  const window = { Capacitor: { getPlatform: () => platform } };
  if (bridge) window.trackAnalyticsEvent = (name, params) => events.push({ name, params });
  vm.runInNewContext(listenerSource, {
    Push: { addListener(_name, callback) { listener = callback; } },
    window,
    logFullObject() {}, Rlog() {},
    dispatchPushNotificationDestination() { navigated = true; },
    queuePushInboxNotification() { queued = true; }
  });
  return { window, events, fire: action => listener(action), result: () => ({ recorded: events[0], navigated, queued }) };
}

function openPush(data, platform = 'ios') {
  const h = pushHarness(platform);
  h.fire({ notification: { id: 'notification-1', data }, actionId: 'tap' });
  return h.result();
}

for (const platform of ['ios', 'android']) {
  test(`${platform}: tapping a campaign push records its name and keeps navigation/inbox behavior`, () => {
    const { recorded, navigated, queued } = openPush({ campaign_name: '  Reactivación noviembre  ' }, platform);
    assert.equal(recorded.name, 'push_notification_open');
    assert.equal(recorded.params.campaign_name, 'Reactivación noviembre');
    assert.equal(recorded.params.platform, platform);
    assert.equal(recorded.params.action_id, 'tap');
    assert.equal(recorded.params.message_id, 'notification-1');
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

for (const platform of ['ios', 'android']) {
  test(`${platform}: dismissals, custom actions and malformed callbacks never count or navigate`, () => {
    const h = pushHarness(platform);
    for (const actionId of ['dismiss', 'reply', '', undefined]) {
      h.fire({ actionId, notification: { id: 'same-message', data: {} } });
    }
    h.fire(null);
    assert.equal(h.events.length, 0);
    assert.equal(h.result().navigated, false);
    assert.equal(h.result().queued, false);
    h.fire({ actionId: 'tap', notification: { id: 'same-message' } });
    assert.equal(h.events.length, 1);
  });

  test(`${platform}: duplicate transport IDs count once even with different native request IDs`, () => {
    const h = pushHarness(platform);
    for (const id of ['request-1', 'request-2']) {
      h.fire({ actionId: 'tap', notification: { id, data: { 'gcm.message_id': 'fcm-message' } } });
    }
    assert.equal(h.events.length, 1);
    assert.equal(h.events[0].params.message_id, 'fcm-message');
    h.fire({ actionId: 'tap', notification: { id: 'another-message', data: { campaign_name: 'same-campaign' } } });
    assert.equal(h.events.length, 2);
  });

  test(`${platform}: retained duplicate callbacks are queued once before Analytics loads`, () => {
    const h = pushHarness(platform, false);
    const action = { actionId: 'tap', notification: { id: 'request', data: { 'google.message_id': 'fcm-early' } } };
    h.fire(action); h.fire(action);
    assert.equal(h.window.__pendingPushAnalytics.length, 1);
    assert.equal(h.window.__pendingPushAnalytics[0].params.message_id, 'fcm-early');
  });
}

test('a legacy tap with no usable ID keeps navigation but is not recorded as an opening', () => {
  const h = pushHarness();
  h.fire({ actionId: 'tap', notification: { data: {} } });
  assert.equal(h.events.length, 0);
  assert.ok(h.result().navigated && h.result().queued);
});

test('campaign name is limited to 100 characters for Analytics', () => {
  assert.equal(openPush({ campaign_name: 'a'.repeat(120) }).recorded.params.campaign_name.length, 100);
});
