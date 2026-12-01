const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('coach emitter sends the existing user session to its own channel', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../www/js/pages/chat.js'), 'utf8');
  const start = source.indexOf('const emitRealtimeMessage = async');
  const end = source.indexOf('const openLoginModal = async', start);
  assert.ok(start >= 0 && end > start);
  let request;
  const context = vm.createContext({ window: { user: { token: 'fixture-session' } },
    lastUserId: 123, pusherChannelName: 'private-coach1-123',
    getRealtimeConfig: () => ({ emitEndpoint: 'https://fixture.invalid/realtime/emit' }),
    getUserDisplayName: () => 'Fixture', REALTIME_EMIT_TIMEOUT_MS: 1000,
    console, setTimeout, clearTimeout, AbortController,
    fetch: async (url, options) => { request = { url, options }; return { ok: true, status: 200 }; }
  });
  vm.runInContext(source.slice(start, end) + '\nglobalThis.emit = emitRealtimeMessage;', context);
  assert.equal(await context.emit({ text: 'fixture message' }), true);
  const body = JSON.parse(request.options.body);
  assert.equal(body.token, 'fixture-session');
  assert.equal(body.user_id, '123');
  assert.equal(body.channel, 'private-coach1-123');
  assert.equal(body.event, 'user_message');
  assert.equal(body.data.user_id, 123);
});
