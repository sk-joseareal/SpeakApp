const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

test('Android consumes a push Intent once across Activity recreation, while accepting new messages', () => {
  const source = fs.readFileSync(path.join(__dirname,
    '../android/app/src/main/java/com/sokinternet/cursoingles/MainActivity.java'), 'utf8');
  const start = source.indexOf('    @Override\n    protected void onNewIntent(Intent intent)');
  const end = source.indexOf('\n    private void reapplyStoredChrome', start);
  assert.ok(start >= 0 && end > start);
  const constant = source.match(/private static final String PUSH_OPEN_CONSUMED = [^;]+;/)[0];
  // Compile the actual override against a minimal Intent/Bridge adapter. This
  // exercises lifecycle replay without requiring a running Android emulator.
  const java = `
import java.util.HashMap;
class Intent {
  HashMap<String,Object> extras = new HashMap<>();
  boolean hasExtra(String k) { return extras.containsKey(k); }
  boolean getBooleanExtra(String k, boolean fallback) { return extras.get(k) instanceof Boolean ? (Boolean)extras.get(k) : fallback; }
  Intent putExtra(String k, Object v) { extras.put(k,v); return this; }
}
class Bridge {
  int pushCallbacks = 0, urlCallbacks = 0;
  Intent stored;
  protected void onNewIntent(Intent i) { if(i != null && i.hasExtra("google.message_id")) pushCallbacks++; }
  void setIntent(Intent i) { stored = i; }
  void dispatchOpenUrlToWebView(Intent i, String reason) { urlCallbacks++; }
}
class Activity extends Bridge {
  ${constant}
  ${source.slice(start, end)}
}
public class PushIntentCheck {
  static void check(boolean ok) { if(!ok) throw new AssertionError(); }
  public static void main(String[] args) {
    Intent push = new Intent().putExtra("google.message_id", "first");
    Activity original = new Activity(); original.onNewIntent(push);
    check(original.pushCallbacks == 1);
    original.onNewIntent(push); check(original.pushCallbacks == 1);
    Activity recreated = new Activity(); recreated.onNewIntent(original.stored);
    check(recreated.pushCallbacks == 0);
    recreated.onNewIntent(new Intent().putExtra("google.message_id", "second"));
    check(recreated.pushCallbacks == 1);
    recreated.onNewIntent(new Intent()); check(recreated.pushCallbacks == 1);
    check(recreated.urlCallbacks == 2);
    recreated.onNewIntent(null); check(recreated.pushCallbacks == 1);
  }
}`;
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'push-intent-test-'));
  try {
    const file = path.join(directory, 'PushIntentCheck.java');
    fs.writeFileSync(file, java);
    execFileSync('javac', ['-d', directory, file], { stdio: 'pipe' });
    execFileSync('java', ['-cp', directory, 'PushIntentCheck'], { stdio: 'pipe' });
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
