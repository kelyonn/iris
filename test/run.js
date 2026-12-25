/**
 * Runs Iris on the made-up mail in samples.js, outside Google.
 *   node test/run.js            checks everything
 *   node test/run.js page.html  also saves the page and mails it would show
 */
var fs = require('fs'), path = require('path'), vm = require('vm');
var root = path.join(__dirname, '..'), samples = require('./samples.js');
var IST = 5.5 * 3600e3, failed = 0, passed = 0;
function ist(s) { var p = s.split(/[- :]/).map(Number); return Date.UTC(p[0], p[1] - 1, p[2], p[3] || 0, p[4] || 0) - IST; }
function check(name, got, want) {
  if (JSON.stringify(got) === JSON.stringify(want)) { passed++; return; }
  failed++; console.log('FAILED ' + name + '\n   got  ' + JSON.stringify(got) + '\n   want ' + JSON.stringify(want));
}

/** A pretend Google: Gmail, saved properties and a clock that can be moved. */
function google(mails, startAt) {
  var store = {}, sent = [], labels = {}, clock = { now: startAt }, gmailCalls = 0, triggers = [], logs = [];
  var RealDate = Date;
  function FakeDate(a, b, c, d, e, f) { return arguments.length ? new (Function.prototype.bind.apply(RealDate, [null].concat([].slice.call(arguments))))() : new RealDate(clock.now); }
  FakeDate.now = function () { return clock.now; }; FakeDate.UTC = RealDate.UTC; FakeDate.prototype = RealDate.prototype;
  var threads = mails.map(function (m, i) {
    return { getPermalink: function () { return 'https://mail.google.com/mail/#all/' + i; }, moveToArchive: function () {}, mail: m,
      msgs: [{ getId: function () { return 'm' + i; }, getDate: function () { return new RealDate(ist(m.at)); }, getFrom: function () { return m.from; }, getSubject: function () { return m.subject; }, getPlainBody: function () { return m.body; } }] };
  });
  var props = { getProperty: function (k) { return k in store ? store[k] : null; }, getProperties: function () { return store; }, deleteProperty: function (k) { delete store[k]; },
    setProperty: function (k, v) { if (Buffer.byteLength(String(v)) > 9 * 1024) throw new Error('Value too big: ' + k); store[k] = String(v); },
    setProperties: function (o) { for (var k in o) props.setProperty(k, o[k]); } };
  var box = {
    console: { log: function (s) { logs.push(String(s)); }, warn: function () {}, error: function (e) { failed++; console.log('ERROR ' + e); } }, Date: FakeDate, Math: Math, JSON: JSON, String: String, RegExp: RegExp, Array: Array, Object: Object,
    PropertiesService: { getUserProperties: function () { return props; } },
    LockService: { getScriptLock: function () { return { tryLock: function () { return true; }, waitLock: function () {}, releaseLock: function () {} }; } },
    Session: { getEffectiveUser: function () { return { getEmail: function () { return 'me@example.com'; } }; }, getActiveUser: function () { return { getEmail: function () { return box.visitor; } }; } },
    ScriptApp: { getProjectTriggers: function () { return triggers.slice(); }, deleteTrigger: function (t) { triggers.splice(triggers.indexOf(t), 1); },
      newTrigger: function (n) { var t = { getHandlerFunction: function () { return n; }, create: function () { triggers.push(t); return t; } }; ['timeBased', 'everyHours', 'atHour', 'nearMinute', 'everyDays', 'inTimezone'].forEach(function (k) { t[k] = function () { return t; }; }); return t; },
      getService: function () { return { getUrl: function () { return 'https://script.google.com/iris'; } }; } },
    HtmlService: { createHtmlOutput: function (h) { var o = { html: h, setTitle: function () { return o; }, addMetaTag: function () { return o; } }; return o; } },
    Utilities: { base64Decode: function (s) { return Buffer.from(s, 'base64'); }, newBlob: function (b, type, name) { return { bytes: b, name: name }; }, formatDate: function (d, tz, p) {
      var x = new RealDate(d.getTime() + IST), D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      var h = x.getUTCHours(), v = { EEEE: D[x.getUTCDay()], EEE: D[x.getUTCDay()].slice(0, 3), MMMM: M[x.getUTCMonth()], MMM: M[x.getUTCMonth()].slice(0, 3), yyyy: x.getUTCFullYear(), d: x.getUTCDate(), h: h % 12 || 12, mm: ('0' + x.getUTCMinutes()).slice(-2), a: h < 12 ? 'AM' : 'PM' };
      return p.replace(/EEEE|EEE|MMMM|MMM|yyyy|mm|d|h|a/g, function (k) { return v[k]; });
    } },
    GmailApp: {
      search: function (q) {   // understands the searches Iris builds: newer_than, and any of the quoted words
        gmailCalls++;
        var days = /newer_than:(\d+)d/.exec(q), group = /\((".*")\)$/.exec(q);
        if (!days || !group) return [];
        var words = group[1].split(' OR ').map(function (w) { return w.slice(1, -1).toLowerCase(); });
        return threads.filter(function (t) {
          var ts = ist(t.mail.at), text = ' ' + (t.mail.subject + ' ' + t.mail.body).toLowerCase().replace(/[^a-z0-9%₹]+/g, ' ') + ' ';
          return ts <= clock.now && clock.now - ts < days[1] * 86400e3 && words.some(function (w) { return text.indexOf(' ' + w.replace(/[^a-z0-9%₹]+/g, ' ').trim() + ' ') >= 0; });
        });
      },
      getMessagesForThreads: function (ts) { return ts.map(function (t) { return t.msgs; }); },
      getUserLabelByName: function (n) { return labels[n] || null; },
      createLabel: function (n) { return labels[n] = { list: [], addToThreads: function (ts) { this.list = this.list.concat(ts.map(function (t) { return t.mail.subject; })); } }; },
      sendEmail: function (to, subject, text, o) { sent.push({ to: to, subject: subject, text: text, html: o.htmlBody, pics: o.inlineImages, at: clock.now }); }
    },
    visitor: 'me@example.com'
  };
  vm.createContext(box);
  ['Config.gs', 'Scopes.gs', 'Code.gs', 'Look.gs', 'Stamps.gs'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), box, { filename: f }); });
  return { box: box, store: store, triggers: triggers, logs: logs, sent: sent, labels: labels, clock: clock, calls: function () { return gmailCalls; }, view: function () { return box.view_(props, clock.now); } };
}
function names(l) { return l.map(function (i) { return i.org + (i.number && i.org === 'HDFC Bank' ? ' ' + i.number : ''); }); }

// 1. Each mail on its own.
var g = google([], ist('2026-12-28 10:00'));
check('Scopes.gs has no mistakes', g.box.checkScopes_(), []);
check('Config.gs ships empty', [g.box.YOUR_NAME, Object.keys(g.box.LABELS), g.box.REPEATS.length, g.box.MONTH_FIRST.length], ['', [], 0, 0]);
samples.forEach(function (m) {
  var f = g.box.readMail_({ subject: m.subject, from: m.from, body: m.body, ts: ist(m.at), url: 'x' }), name = '"' + m.subject + '" from ' + m.from;
  if (!m.want || !f) { check(name, f, m.want); return; }
  var got = {}; Object.keys(m.want).forEach(function (k) {
    got[k] = k === 'w' ? f.w.map(function (w, i) { var d = new Date(w.w + IST).toISOString(); return d.slice(0, 10) + (w.t && /:/.test(m.want.w[i] || '') ? ' ' + d.slice(11, 16) : ''); }) : f[k];
  });
  check(name, got, m.want);
});

// 2. A few days of the whole thing: hourly runs, briefs, alerts, the page.
g = google(samples, ist('2026-12-27 07:00'));
['Bills', 'Travel'].forEach(function (n) { g.box.LABELS[n] = 'My ' + n.toLowerCase(); });
function run(from, to) {
  for (var t = ist(from); t <= ist(to); t += 3600e3) {
    g.clock.now = t; g.box.buildBrief();
    if (new Date(t + IST).getUTCHours() === 8) { g.clock.now = t + 300e3; g.box.morningBrief(); }
  }
}
run('2026-12-27 07:00', '2026-12-28 10:00');
var v = g.view();
check('needs you, soonest first', names(v.needs), ['Electricity Office', 'BSES', 'IRCTC', 'Jio', 'MyGate', 'Hostinger', 'ACKO']);
check('coming up', names(v.coming), ['Amazon', 'Flipkart', 'Airtel', 'Clipcast Business', 'Jal Board', 'HDFC Bank 4821', 'Suresh Owner', 'IndiGo', 'Parivahan', 'IndiGo', 'LIC of India']);
check('pays itself', names(v.auto), ['Netflix', 'Google One', 'Bajaj Finserv', 'Spotify']);
check('no date in the mail', names(v.undated), ['Tata Power']);
check('closed', names(v.closed).sort(), ['ACT Fibernet', 'HDFC Bank 9077', 'Myntra', 'YouTube Premium', 'Jio', 'redBus', 'Raindrop', 'Screenly Pro'].sort());

check('further away than a month', names(v.later), ['Airbnb']);
check('a moved flight shows its new time only', v.coming.concat(v.later).filter(function (i) { return i.org === 'IndiGo'; }).map(function (i) { return i.d + ' ' + i.time; }), ['14 7:05 AM', '17 8:30 PM']);
check('lines read like a person', [v.needs[1].line, v.needs[2].line, v.auto[0].line, v.needs[0].warning !== ''], ['₹1,146. Due today.', 'Starts today at 10:40 PM.', '₹649 goes out on its own tomorrow.', true]);
check('only the kinds you gave a label get one', Object.keys(g.labels).sort(), ['My bills', 'My travel']);

// The page never touches Gmail, and nobody else can open it.
var before = g.calls(), page = g.box.doGet().html;
check('the page makes no Gmail call', g.calls(), before);
check('the page shows the items', ['BSES', 'IRCTC', 'Netflix'].every(function (n) { return page.indexOf(n) > 0; }), true);
g.box.visitor = '';
check('a stranger sees nothing', /BSES|IRCTC/.test(g.box.doGet().html), false);
var refused = false; try { g.box.markDone(v.needs[1].id); } catch (e) { refused = true; }
check('a stranger can\'t press Done', refused, true);
g.box.visitor = 'me@example.com';

// Done, and undo.
var pageBefore = page;
g.box.markDone(v.needs[1].id);
check('Done takes it off the list', names(g.view().needs).indexOf('BSES'), -1);
g.box.markDone(v.needs[1].id, true);
check('Undo puts it back', names(g.view().needs).indexOf('BSES'), 1);

// Alerts through the day: one last call at 6 PM, the train four hours before, nothing twice.
var mark = g.sent.length;
run('2026-12-28 11:00', '2026-12-29 07:00');
var bses = g.sent.slice(mark).filter(function (m) { return /BSES/.test(m.text); });
check('the alerts don\'t repeat the brief', g.sent.filter(function (m) { return new Date(m.at + IST).getUTCHours() === 9; }).length, 0);
check('a bill from a personal address comes with a warning', g.sent.some(function (m) { return m.subject === 'Electricity Office: check it\'s real before you pay'; }), true);
check('one last call for the bill due today', bses.length, 1);
check('one alert before the train', g.sent.slice(mark).filter(function (m) { return /IRCTC/.test(m.text); }).map(function (m) { return new Date(m.at + IST).getUTCHours(); }), [19]);
if (process.argv[3]) console.log(g.sent.map(function (m) { return new Date(m.at + IST).toISOString().slice(5, 16) + '  ' + m.subject + '\n' + m.text; }).join('\n----\n'));
check('every picture in a mail is sent with it', g.sent.every(function (m) { return (m.html.match(/cid:(\w+)/g) || []).length === 2 && m.pics.stamp.bytes.length > 500 && m.pics.signature.bytes.length > 500; }), true);
check('no alert at night', g.sent.filter(function (m) { var h = new Date(m.at + IST).getUTCHours(); return h >= 23 || h < 7; }).length, 0);
check('every mail goes to you and carries the mark', g.sent.every(function (m) { return m.to === 'me@example.com' && m.html.indexOf(g.box.MARK) > 0; }), true);
check('the bill stays, now late', g.view().needs.filter(function (i) { return i.org === 'BSES'; }).map(function (i) { return i.line + ' ' + i.left; }), ['₹1,146. Was due yesterday. 1 day late']);

// 3. Adding a new kind of thing: switch on the example block.
g = google([{ at: '2026-12-26 10:00', from: 'City Library <desk@library.example>', subject: 'Your library loan', body: 'You have 2 books on loan. Return by 30 December 2026.' }], ist('2026-12-28 10:00'));
g.box.buildBrief();
check('off: not watched', g.view().needs.length, 0);
g.box.SCOPES.filter(function (s) { return s.name === 'Library'; })[0].on = true;
g.box.buildBrief();
check('on: found in older mail by itself', g.view().needs.map(function (i) { return i.org + ': ' + i.line; }), ['City Library: Return on Wednesday.']);
var old = google([], ist('2026-12-28 10:00')); Object.keys(g.store).forEach(function (k) { old.store[k] = g.store[k]; });
check('the page shows it with no new deployment', /City Library/.test(old.box.doGet().html), true);
g.box.SCOPES.filter(function (s) { return s.name === 'Library'; })[0].never = ['library loan'];
g.box.buildBrief();
check('a new "never" takes it away again', g.view().needs.length, 0);

// 3b. The morning mail comes only when something is due.
g = google([], ist('2026-12-28 07:30')); g.box.buildBrief(); g.box.morningBrief();
check('nothing due: no morning mail', g.sent.length, 0);
g.box.ALL_CLEAR_MAIL = true; g.box.morningBrief();
check('unless you ask for one', g.sent.map(function (m) { return m.subject; }), ['All clear today']);
g = google([{ at: '2026-12-26 10:00', from: 'Airbnb <automated@airbnb.com>', subject: 'Reservation confirmed for Goa', body: 'Your reservation is confirmed. Check-in Friday, January 29, 2027 2:00 PM.' }], ist('2026-12-28 07:30')); g.box.buildBrief(); g.box.morningBrief();
check('something a month away: still no mail', g.sent.length, 0);
g = google([{ at: '2026-12-26 10:00', from: 'BSES <noreply@bsesdelhi.com>', subject: 'BSES Electricity Bill', body: 'Last date to pay: 30.12.2026. Net payable Rs.1,146/-' }], ist('2026-12-28 07:30')); g.box.buildBrief(); g.box.morningBrief();
check('a bill due in 2 days: one mail', g.sent.map(function (m) { return m.subject; }), ['One thing needs you, first is BSES']);
g = google([{ at: '2026-12-26 14:00', from: 'Amazon <a@amazon.in>', subject: 'Your order has shipped', body: 'Your package has shipped. Arriving 28 Dec 2026.' }], ist('2026-12-28 07:30')); g.box.buildBrief(); g.box.morningBrief();
check('a package today: one mail that says so', g.sent.map(function (m) { return m.subject; }), ['Amazon: Arrives today']);

// 4. Things that never send a mail.
g = google([], ist('2027-01-31 10:00'));
g.box.REPEATS.push({ scope: 'Rent', name: 'Rent', amount: '₹18,000', day: 5 }, { scope: 'Rent', name: 'Maid', day: 31 }, { scope: 'Insurance', name: 'Bike insurance', day: 12, month: 2 });
g.box.buildBrief(); v = g.view();
check('repeats', v.needs.concat(v.coming).map(function (i) { return i.org + ': ' + i.line; }), ['Maid: Due today.', 'Bike insurance: Runs out on 12 Feb.', 'Rent: ₹18,000. Due on Friday.']);
g.box.markDone(v.needs[0].id); g.clock.now = ist('2027-02-01 10:00');
check('a repeat that is done moves to next month', g.view().coming.filter(function (i) { return i.org === 'Maid'; }).map(function (i) { return i.d + ' ' + i.mon; }), ['28 Feb']);

// 5. Mistakes in Scopes.gs are named, and don't stop the rest.
g = google(samples, ist('2026-12-28 10:00'));
g.box.SCOPES.push({ name: 'Gym', on: true, words: 'gym' }, { name: 'Empty', on: true });
g.box.buildBrief(); v = g.view();
check('mistakes are explained on the page', v.notes.length >= 2 && v.needs.length > 3, true);

// 6. The three things you run by hand.
g = google(samples, ist('2026-12-28 10:00'));
g.box.TRY = 'bills'; g.box.tryScope();
check('tryScope names what it caught', g.logs.some(function (l) { return /^CAUGHT: Airtel, ₹589.82, 2 Jan 2027/.test(l); }), true);
check('tryScope saves, labels and sends nothing', [Object.keys(g.store).length, Object.keys(g.labels).length, g.sent.length], [0, 0, 0]);
g.box.setup(); g.box.setup();
check('setup twice still leaves two timers', g.triggers.map(function (t) { return t.getHandlerFunction(); }), ['buildBrief', 'morningBrief']);
check('setup sends one mail, marked as a test', g.sent.map(function (m) { return /^Test: /.test(m.subject); }).slice(0, 1), [true]);
check('the test mail says it is made up', /Everything below is made up/.test(g.sent[0].html), true);
check('the test mail shows every kind', ['BSES', 'Jio', 'MyGate', 'ACKO', 'IRCTC', 'Amazon', 'Netflix', 'Electricity Office'].filter(function (n) { return g.sent[0].html.indexOf(n) < 0; }), []);
var none = google([], ist('2026-12-28 10:00')); none.box.setup();
check('nothing made up is saved', [/BSES|IRCTC|sample/.test(JSON.stringify(none.store)), none.sent.length, none.view().quiet], [false, 1, true]);
var first = google(samples, ist('2026-12-28 10:00')); first.box.setup();
check('the first run labels no mail', first.labels, {});
check('the first run still saves what it found', first.view().needs.length > 3, true);
g.box.startOver(); check('startOver clears it', Object.keys(g.store).length, 0);

// 7. A very full mailbox still fits in what Google lets a script save.
var many = []; for (var i = 0; i < 400; i++) many.push({ at: '2026-12-26 10:00', from: 'Shop ' + i + ' <a@shop' + i + '.example>', subject: 'Your order has been shipped ₹' + i, body: 'Order ID AB' + (10000 + i) + '. Arriving on 30 Dec 2026.' });
g = google(many, ist('2026-12-28 10:00')); g.box.buildBrief();
check('400 packages saved and read back', g.view().coming.length, 400);

console.log(passed + ' passed, ' + failed + ' failed');
if (process.argv[2]) fs.writeFileSync(process.argv[2], pageBefore);
process.exit(failed ? 1 : 0);
