/**
 * ============================================================================
 * IRIS, AFTER COLLEGE - the engine
 * ============================================================================
 *
 * Reads Gmail every hour for the things listed in Scopes.gs, works out what is
 * due and when, and keeps a private page, a morning brief and a few alerts.
 * You shouldn't need to edit this file. What to watch lives in Scopes.gs, how
 * it looks lives in Look.gs.
 *
 *   buildBrief()    hourly. Reads new mail, labels it, saves what it found,
 *                   sends an alert if something just became urgent.
 *   morningBrief()  8 AM. One mail to yourself with the day in it. Sends
 *                   nothing when nothing is due.
 *   doGet()         the page. Reads what was saved, never Gmail, so it opens
 *                   at once. No GmailApp call may ever run inside doGet().
 *
 * How one mail becomes one line on the page:
 *   scopeOf_()  which kind of thing is it, if any
 *   readMail_() the name, date, amount and number in it: a "fact"
 *   settle_()   all facts about the same thing, oldest first. A newer mail
 *               replaces an older one, a "payment received" closes it.
 *
 * It runs inside your own Google account for free. It calls no outside
 * service, and it never shows a payment link: every button opens the mail.
 *
 * Setup, once
 *   1. Run setup and approve Google's access screen.
 *   2. Deploy > New deployment > Web app. Execute as: Me.
 *      Who has access: Only myself.
 * ============================================================================
 */

var DAY = 86400e3, HOUR = 3600e3;
var IST = 5.5 * HOUR;                     // India has no daylight saving
var MARK = 'Sent by Iris, your life admin radar';   // Iris finds and tidies its own mail by this line
var MAX_THREADS = 100;                    // per scope, per run
var TIME_BUDGET = 4.5 * 60e3;             // Google stops a script at 6 minutes
var K = { facts: 'after.facts.', meta: 'after.meta', done: 'after.done', sent: 'after.sent', todo: 'after.todo', rules: 'after.rules', scopes: 'after.scopes.' };


/* ==========================================================================
 * PART 1 - the scheduled jobs. The only place Gmail is touched.
 * ========================================================================== */

function buildBrief() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20e3)) return;
  try { build_(Date.now()); } finally { lock.releaseLock(); }
}

/** `quietly` is the first run: it reads and saves, but labels and tidies nothing in Gmail. */
function build_(now, quietly) {
  var props = PropertiesService.getUserProperties(), started = Date.now();
  var problems = checkScopes_();
  problems.forEach(function (p) { console.warn('Iris: ' + p); });

  var meta = readJson_(props, K.meta, {});
  var facts = getBig_(props, K.facts, {});
  var on = scopesOn_();

  // Edited Scopes.gs? Read the older mail again with the new settings.
  var rules = rulesStamp_(), todo = readJson_(props, K.todo, []);
  if (props.getProperty(K.rules) !== rules) {
    todo = on.map(function (s) { return s.name; });
    props.setProperty(K.rules, rules);
  }
  putBig_(props, K.scopes, { scopes: SCOPES, repeats: REPEATS });   // for the page, see doGet()
  var names = on.map(function (s) { return s.name; });
  todo = todo.filter(function (n) { return names.indexOf(n) >= 0; });
  Object.keys(facts).forEach(function (id) { if (names.indexOf(facts[id].s) < 0) delete facts[id]; });

  // Hourly runs only read the last days. After a gap they reach back further.
  var gap = meta.builtAt ? Math.ceil((now - meta.builtAt) / DAY) + 1 : 2;
  var read = {}, failed = [];
  for (var i = 0; i < on.length; i++) {
    var s = on[i], full = todo.indexOf(s.name) >= 0;
    if (Date.now() - started > TIME_BUDGET) { console.log('Iris: out of time, the rest is read next hour.'); break; }
    try {
      scanScope_(s, full ? (s.lookBack || 45) : Math.max(2, gap), facts, read, now, quietly);
      if (full) todo.splice(todo.indexOf(s.name), 1);
    } catch (e) { failed.push(s.name); console.error('Iris: could not read ' + s.name + ': ' + e); }
  }

  facts = pruneFacts_(facts, now);
  putBig_(props, K.facts, facts);
  props.setProperty(K.todo, JSON.stringify(todo));
  meta = { builtAt: now, account: getAccountEmail_(), read: Object.keys(read).length, failed: failed, problems: problems.slice(0, 5), more: todo.length };
  props.setProperty(K.meta, JSON.stringify(meta));

  var items = itemsNow_(props, facts, now);
  sendAlerts_(props, items, now);
  if (!quietly) tidyOwnMail_();
  console.log('Iris: read ' + meta.read + ' mails. ' + items.filter(function (i) { return i.group === 'needs'; }).length + ' need you, ' +
              items.filter(function (i) { return i.group === 'coming'; }).length + ' coming up.');
  items.forEach(function (i) { console.log('   ' + i.scope + ': ' + i.name + ', ' + (i.closed || forLook_(i, now).line)); });
}

/** One Gmail search for one scope. Every mail in a thread counts, because a
 *  bill and its "payment received" often share one. */
function scanScope_(s, days, facts, read, now, quietly) {
  var threads = GmailApp.search(queryFor_(s, days), 0, MAX_THREADS);
  if (!threads.length) return;
  var byThread = GmailApp.getMessagesForThreads(threads), me = getAccountEmail_().toLowerCase(), hits = [];
  for (var t = 0; t < threads.length; t++) {
    var hit = false;
    for (var m = 0; m < byThread[t].length; m++) {
      var msg = byThread[t][m];
      try {
        var id = msg.getId(), ts = msg.getDate().getTime();
        if (now - ts > (days + 1) * DAY) continue;
        if ((msg.getFrom() || '').toLowerCase().indexOf(me) >= 0) continue;
        if (!read[id]) {
          read[id] = 1;
          var f = readMail_({ subject: msg.getSubject() || '', from: msg.getFrom() || '', body: bodyOf_(msg), ts: ts, url: threads[t].getPermalink() });
          if (f) facts[id] = f; else delete facts[id];
        }
        if (facts[id] && facts[id].s === s.name) hit = true;
      } catch (e) { console.error('Iris: could not read one mail: ' + e); }
    }
    if (hit) hits.push(threads[t]);
  }
  var name = LABELS[s.name];                                                 // your own label, from Config.gs
  if (name && hits.length && !quietly) {
    var label = GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
    label.addToThreads(hits);
  }
}

function bodyOf_(msg) { return (msg.getPlainBody() || '').slice(0, 30000); }

/** The Gmail search for a scope, built from its words so you never write one. */
function queryFor_(s, days) {
  var words = (s.words || []).concat(finishedWords_(s)).map(function (w) { return '"' + w.replace(/["*#:]/g, ' ').replace(/\s+/g, ' ').trim() + '"'; });
  return 'newer_than:' + days + 'd -in:chat -in:trash -in:sent -"sent by iris" (' + words.join(' OR ') + ')';
}

/** 8 AM. One mail with the day in it, only if there is something to say. */
function morningBrief() {
  var lock = LockService.getScriptLock();
  lock.tryLock(300e3);                    // an hourly run may still be busy. Send the brief either way.
  try { brief_(Date.now()); } finally { lock.releaseLock(); }
}

function brief_(now) {
  var props = PropertiesService.getUserProperties();
  if (!props.getProperty(K.meta)) return;
  var v = view_(props, now);
  var m = briefMail_(v, pageUrl_());
  if (!m.items.length && !ALL_CLEAR_MAIL) { console.log('Iris: nothing is due, so no morning mail today.'); return; }
  if (!mailMe_(m)) return;
  // What the brief just told you doesn't need an alert of its own.
  var sent = readJson_(props, K.sent, {});
  m.items.forEach(function (n) { ['warn', 'today', 'money'].forEach(function (k) { sent[n.id + '|' + k] = now; }); });
  props.setProperty(K.sent, JSON.stringify(newest_(sent, 150)));
}

/** At most one alert mail a run, however many things turned urgent. */
function sendAlerts_(props, items, now) {
  var sent = readJson_(props, K.sent, {});
  var due = alertsDue_(items, sent, now);
  if (!due.length) return;
  if (mailMe_(alertMail_(due, now))) {
    due.forEach(function (d) { sent[d.key] = now; });
    props.setProperty(K.sent, JSON.stringify(newest_(sent, 150)));
  }
}

function mailMe_(m) {
  try {
    m.dateLine = fmt_(Date.now(), 'EEEE d MMMM'); m.timeLine = fmt_(Date.now(), 'h:mm a');
    var files = lookPictures_(m), pics = {};
    Object.keys(files).forEach(function (k) { pics[k] = Utilities.newBlob(Utilities.base64Decode(files[k]), 'image/png', k + '.png'); });
    GmailApp.sendEmail(getAccountEmail_(), m.subject, m.text + '\n\n' + MARK, { htmlBody: lookMail_(m), inlineImages: pics, name: 'Iris' });
    return true;
  } catch (e) { console.error('Iris: mail not sent: ' + e); return false; }
}

/** Iris's own mails leave the inbox after a day. */
function tidyOwnMail_() {
  try {
    GmailApp.search('"' + MARK + '" from:me in:inbox older_than:1d', 0, 50).forEach(function (t) { t.moveToArchive(); });
  } catch (e) { console.error('Iris: tidy failed: ' + e); }
}


/* ==========================================================================
 * PART 2 - reading one mail. Plain functions, no Gmail, so they can be tested
 * outside Google with: node test/run.js
 * ========================================================================== */

/** One mail -> { s scope, n name, id, w [{w when, t has a time}], a amount,
 *  c closed as, p pays itself, ts, u link, j subject } or null. */
function readMail_(raw) {
  var subject = clean_(raw.subject), body = clean_(raw.body), text = subject + ' . ' + body;
  if (has_(NEVER, subject)) return null;
  var pick = scopeOf_(subject, body, raw.from);
  if (!pick) return null;
  var s = pick.scope, dates = datesFor_(s, subject, body, raw);
  var closed = closedAs_(s, subject, body, dates.length > 0);
  if (!pick.words && !closed) return null;                                   // only looked like a receipt
  if (!dates.length && !closed && !(s.undated && pick.inSubject)) return null; // nothing to tell you
  var f = { s: s.name, n: nameOf_(s, subject, body, raw.from), id: idOf_(s, subject, body), w: closed ? [] : dates, a: amountFor_(s, text), ts: raw.ts, u: raw.url, j: trunc_(subject, 90) };
  if (s.strict && !closed && !f.a && !pick.inSubject) return null;            // a newsletter having fun with the word "bill"
  if (closed) { f.c = closed; f.h = squash_(subject + body.slice(0, 260)).slice(0, 220); if (!pick.words) f.q = 1; }
  else {
    if (f.a && !/[1-9]/.test(f.a)) { f.c = 'Nothing to pay'; f.w = []; }
    if (has_(s.paysItself, text)) f.p = 1;
    if ((s.moneyAfter || []).length && s.name !== 'Rent' && /@(gmail|yahoo|outlook|hotmail|proton|protonmail|icloud|rediffmail)\./i.test(raw.from)) f.x = 1;
  }
  return f;
}

/** The scope that fits best. The subject counts most, then a known sender. */
function scopeOf_(subject, body, from) {
  var best = null, all = scopesOn_();
  for (var i = 0; i < all.length; i++) {
    var s = all[i];
    if (has_(s.never, subject + ' ' + body.slice(0, 1500))) continue;
    var inS = count_(s.words, subject), inB = count_(s.words, body), fin = has_(finishedWords_(s), subject + ' ' + body.slice(0, 600));
    if (!inS && !inB && !fin) continue;
    var score = Math.min(inS, 2) * 4 + Math.min(inB, 3) * 1.5 + (hasPart_(s.from, from) ? 3 : 0) + (fin ? 1 : 0);
    if (!best || score > best.score) best = { scope: s, score: score, words: inS + inB > 0, inSubject: inS > 0 };
  }
  return best;
}

/** "Paid", "Delivered", "Cancelled"... or ''. A bill can mention last month's
 *  payment, so in the body it only counts near the top and with no date to come. */
function closedAs_(s, subject, body, hasDate) {
  var f = s.finished || {};
  for (var k in f) if (has_(f[k], subject)) return k;
  if (!hasDate) for (var j in f) if (has_(f[j], body.slice(0, 600))) return j;
  return '';
}

/** The date or dates that matter, in the order dateAfter lists its phrases. */
function datesFor_(s, subject, body, raw) {
  var monthFirst = hasPart_(MONTH_FIRST, raw.from), parts = [body, subject], phrases = s.dateAfter || [];
  for (var i = 0; i < phrases.length; i++) {
    var out = [], re = phraseRe_(phrases[i], 'gi');
    for (var p = 0; p < parts.length; p++) {
      var m; re.lastIndex = 0;
      while ((m = re.exec(parts[p])) !== null) {
        var d = dateAfter_(parts[p], m.index + m[0].length, raw.ts, monthFirst);
        if (d && d.w > raw.ts - 45 * DAY && d.w < raw.ts + 400 * DAY && !out.some(function (o) { return dayNo_(o.w) === dayNo_(d.w); })) {
          out.push(d);
          if (!s.many) return out;
        }
      }
    }
    if (out.length) return out.sort(function (a, b) { return a.w - b.w; }).slice(0, 6);
  }
  // Last resort: a full date in the subject line itself.
  var inSubject = findDates_(subject, raw.ts, monthFirst).filter(function (d) { return !d.loose && d.w > raw.ts - DAY; });
  return inSubject.length ? [{ w: inSubject[0].w, t: inSubject[0].t }] : [];
}

/** The first date in the words right after a phrase. Statements often print a
 *  row of headings and then a row of values, so "Statement date  Due date"
 *  followed by two dates means the second one. */
function dateAfter_(text, from, ts, monthFirst) {
  var c = findDates_(text.slice(from, from + 110), ts, monthFirst);
  if (!c.length || c[0].i > 75) return null;
  var a = c[0], b = c[1];
  if (b && dayNo_(a.w) <= dayNo_(ts) && b.i - a.end < 6 && b.w > a.w) a = b;
  return { w: a.w, t: a.t };
}

var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
var MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b\\.?';
var WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** Every date in a text, in order: { w when, t has a time, i, end, loose }.
 *  Words like "tomorrow" count from the day the mail came. */
function findDates_(text, ts, monthFirst) {
  var out = [], ref = new Date(ts + IST), Y = ref.getUTCFullYear(), M = ref.getUTCMonth(), D = ref.getUTCDate();
  function each(re, fn) { var m; while ((m = re.exec(text)) !== null) { var d = fn(m); if (d) out.push({ i: m.index, end: m.index + m[0].length, y: d[0], m: d[1], d: d[2], hh: d[3], loose: d[4] }); } }
  function year(y, m, d) {
    if (y) { y = +y; return y < 100 ? 2000 + y : y; }
    var a = Date.UTC(Y, m, d) - IST;                      // no year: the one that isn't long gone
    return a < ts - 60 * DAY ? Y + 1 : a > ts + 310 * DAY ? Y - 1 : Y;
  }
  function ok(y, m, d) { return d >= 1 && d <= new Date(Date.UTC(y, m + 1, 0)).getUTCDate() && m >= 0 && m <= 11 ? [y, m, d] : null; }

  // 28 Dec 2026, 28-Dec-26, 28th December, Dec'26. "28 Dec 10:30 PM" has no year in it.
  each(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?[\\s\\-\\/.,]*' + MON + '(?:[\\s,\\-\\/]*[\'\u2019]?(\\d{4}|\\d{2}(?=\\D|$))(?!\\d|:|\\.\\d|\\s*(?:hrs|am|pm|a\\.m|p\\.m)))?', 'gi'), function (m) {
    var mo = MONTHS[m[2].slice(0, 3).toLowerCase()], y = m[3];
    if (y && y.length === 2 && Math.abs(2000 + +y - Y) > 2) y = null;
    return ok(year(y, mo, +m[1]), mo, +m[1]);
  });
  // December 28, 2026 and Dec 28
  each(new RegExp('\\b' + MON + '\\s*(\\d{1,2})(?!\\d|:)(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?', 'gi'), function (m) {
    var mo = MONTHS[m[1].slice(0, 3).toLowerCase()];
    return ok(year(m[3], mo, +m[2]), mo, +m[2]);
  });
  each(/\b(20\d{2})-(\d{2})-(\d{2})/g, function (m) { return ok(+m[1], +m[2] - 1, +m[3]); });
  // 28/12/2026, 28-12-26, 28.12.2026
  each(/\b(\d{1,2})([\/\-.])(\d{1,2})\2(20\d{2}|\d{2})\b(?![\/\-.]\d)/g, function (m) {
    var d = +m[1], mo = +m[3];
    if ((monthFirst && d <= 12) || (mo > 12 && d <= 12)) { var x = d; d = mo; mo = x; }
    return ok(year(m[4]), mo - 1, d);
  });
  function plus(n, hh) { var x = new Date(Date.UTC(Y, M, D + n)); return [x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate(), hh, true]; }
  each(/\bday after tomorrow\b/gi, function () { return plus(2); });
  each(/\b(today|tonight|tomorrow)\b/gi, function (m) { var w = m[1].toLowerCase(); return plus(w === 'tomorrow' ? 1 : 0, w === 'tonight' ? 20 : null); });
  each(/\b(?:in|within)\s+(?:the next\s+)?(\d{1,2})\s+days?\b|\b(\d{1,2})\s+days?\s+(?:left|to go)\b/gi, function (m) { return plus(+(m[1] || m[2])); });
  each(/\b(?:in|within)\s+(?:the next\s+)?(24|48)\s*(?:hours|hrs)\b/gi, function (m) { return plus(+m[1] / 24); });
  each(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/gi, function (m) {
    var n = (WEEKDAYS.indexOf(m[1].toLowerCase()) - ref.getUTCDay() + 7) % 7; return plus(n || 7);
  });
  // "by the 5th", "5th of every month"
  each(/\b(\d{1,2})(?:st|nd|rd|th)\b(?!\s*(?:floor|cross|main|block|standard|sem))/gi, function (m) {
    var d = +m[1], x = ok(Y, M, d); if (!x) return null;
    if (d < D) { var nx = new Date(Date.UTC(Y, M + 1, 1)); x = ok(nx.getUTCFullYear(), nx.getUTCMonth(), d); }
    return x && [x[0], x[1], x[2], null, true];
  });

  out.sort(function (a, b) { return a.i - b.i || b.end - a.end; });
  var kept = [];
  for (var i = 0; i < out.length; i++) {
    var o = out[i], last = kept[kept.length - 1];
    if (last && o.i < last.end) continue;                                         // part of a date already taken
    if (last && last.loose && /^[,\s(\-]*$/.test(text.slice(last.end, o.i)) && !o.loose) kept.pop();   // "Friday, 8 January"
    kept.push(o);
  }
  return kept.map(function (o, k) {
    var end = kept[k + 1] ? Math.min(kept[k + 1].i, o.end + 26) : o.end + 26, start = k ? kept[k - 1].end : 0;
    var t = timeIn_(text.slice(o.end, end)) || timeIn_(text.slice(Math.max(start, o.i - 14), o.i));
    var hh = t ? t[0] : o.hh != null ? o.hh : 9, mm = t ? t[1] : 0;
    return { w: Date.UTC(o.y, o.m, o.d, hh, mm) - IST, t: t ? 1 : 0, i: o.i, end: o.end, loose: o.loose };
  });
}

function timeIn_(s) {
  var m = /(?:^|\D)(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m|p\.?m)\b/i.exec(s);
  if (m && +m[1] >= 1 && +m[1] <= 12) return [+m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0), +(m[2] || 0)];
  m = /(?:^|[^\d.:])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/.exec(s);
  return m ? [+m[1], +m[2]] : null;
}

/** The amount next to one of the scope's moneyAfter phrases, as "₹1,299". */
var CUR = '(₹|rs\\.?|inr|us\\$|\\$|usd|€|eur|£|gbp)';
function amountFor_(s, text) {
  var phrases = s.moneyAfter || [];
  for (var i = 0; i < phrases.length; i++) {
    var re = phraseRe_(phrases[i], 'gi'), m;
    while ((m = re.exec(text)) !== null) {
      var end = m.index + m[0].length;
      var a = moneyIn_(text.slice(end, end + 70), false) || moneyIn_(text.slice(Math.max(0, m.index - 30), m.index), true);
      if (a) return a;
    }
  }
  return '';
}
function moneyIn_(s, last) {
  var re = new RegExp(CUR + '\\s*([\\d,]*\\d(?:\\.\\d{1,2})?)|([\\d,]*\\d(?:\\.\\d{1,2})?)\\s*(?:\\/-|rupees|inr\\b)|\\b(\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d{2})?|\\d+\\.\\d{2})(?!\\.?\\d|[%\\/])', 'gi'), m, got = null;
  while ((m = re.exec(s)) !== null) {
    if (/\b(save|cashback|up ?to|off|discount|late (?:fee|payment)|limit|minimum)\b[^.]{0,14}$/i.test(s.slice(0, m.index))) { if (!last) continue; }
    got = m; if (!last) break;
  }
  if (!got) return '';
  if (last && !got[1]) return '';                       // before the phrase, only trust a currency sign
  var c = (got[1] || '₹').toLowerCase(), n = parseFloat((got[2] || got[3] || got[4]).replace(/,/g, ''));
  var sign = /\$|usd/.test(c) ? '$' : /€|eur/.test(c) ? '€' : /£|gbp/.test(c) ? '£' : '₹';
  return sign + group_(n, sign === '₹');
}
function group_(n, indian) {
  var p = (Math.round(n * 100) / 100).toFixed(2).split('.'), w = p[0];
  w = indian ? w.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,') : w.replace(/\B(?=(\d{3})+$)/g, ',');
  return w + (p[1] === '00' ? '' : '.' + p[1]);
}
function rupees_(a) { return /^₹/.test(a || '') ? parseFloat(a.slice(1).replace(/,/g, '')) : 0; }

/** The number that tells two bills, bookings or orders apart. */
function idOf_(s, subject, body) {
  var ids = s.idAfter || [], text = subject + ' . ' + body;
  for (var i = 0; i < ids.length; i++) {
    var re = phraseRe_(ids[i], 'gi'), m;
    while ((m = re.exec(text)) !== null) {
      var t = /^\s*(?:\(?(?:no|number|id|is|with|in)\b\.?\)?\s*)*[\s:#.\-]*([A-Za-z0-9][A-Za-z0-9*\-\/.]{2,39})/i.exec(text.slice(m.index + m[0].length, m.index + m[0].length + 60));
      if (!t) continue;
      var v = t[1].replace(/[.\-\/]+$/, '');
      if (/^\d{1,2}[\-\/.]\d{1,2}([\-\/.]\d+)?$/.test(v)) continue;                             // a date
      if (!/\d/.test(v) && !/^[A-Z]{6}$/.test(v) && !/^[\w\-]+(\.[a-z]{2,})+$/.test(v)) continue;   // a PNR or a domain needs no digit
      return v.replace(/[^A-Za-z0-9.]/g, '').replace(/^[xX]+(?=\d)/, '').toUpperCase().slice(-24);
    }
  }
  return '';
}

/** Who or what it is about, in the name you'd say out loud. */
function nameOf_(s, subject, body, from) {
  var pats = s.nameFrom || [];
  var stop = '(?=\\s+(?:on|for|will|has|is|was|from|at|of|using|dated|via|with|and|ends|renews|amount|rs|inr|as|is|per|before|unless|to)\\b|\\s*[.,;:()<|₹$\\[]|\\s+-\\s|$)';
  for (var i = 0; i < pats.length; i++) {
    // The words around the name match in any case. The name itself starts with a capital or a digit.
    var p = pats[i].split('*'), before = p[0].trim(), after = (p[1] || '').trim();
    var re = new RegExp('(?:^|\\W)' + (before ? anyCase_(words_(before)) + '\\s*:?\\s*' : '') + '([A-Z0-9][\\w+&\'.!-]*(?:\\s+[\\w+&\'!-]+){0,3}?)' + (after ? '\\s+' + anyCase_(words_(after)) + '\\b' : stop));
    var m = re.exec(subject) || re.exec(body.slice(0, 3000));
    if (m && !/^(your|the|this|free|premium|next|upcoming|new|id|no|pro|plus|basic|standard|business|team|annual|monthly|yearly)$/i.test(m[1])) return nice_(calm_(m[1]));
  }
  return senderName_(from);
}
function anyCase_(src) { return src.replace(/\\?[a-z]/gi, function (c) { return c.length > 1 ? c : '[' + c.toLowerCase() + c.toUpperCase() + ']'; }); }
function nice_(n) {
  n = n.replace(/\s+(entertainment|services|private|pvt|ltd|limited|llp|inc)\b.*$/i, '').replace(/([^f])\s+india$/i, '$1').replace(/\.(com|in|co)$/i, '');
  return trunc_(n, 40);
}
/** Banks write NETFLIX. A biller's own name, like BSES, is left alone. */
function calm_(n) { return n.length > 4 && n === n.toUpperCase() ? n.toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }) : n; }
function senderName_(from) {
  var m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(from || ''), name = m ? m[1] : '', mail = m ? m[2] : (from || '');
  name = name.replace(/\b(no-?reply|do-?not-?reply|notifications?|insta ?alerts?|alerts?|billing|bills?|customer (care|service|support)|support|team|e-?bill|updates?|bookings?|reservations?|orders?|shipping|info)\b/gi, ' ').replace(/^[\s\-|,.@]+|[\s\-|,.@]+$/g, '').replace(/\s+/g, ' ');
  if (!name || /@/.test(name)) {
    var parts = (mail.split('@')[1] || mail).split('.').filter(function (p) { return !/^(com|in|co|net|org|io|mail|email|e|info|alerts?|notify|updates?|care|news|bank)$/i.test(p); });
    name = parts.length ? capital_(parts[parts.length - 1]) : 'Unknown sender';
  }
  return nice_(name);
}


/* ==========================================================================
 * PART 3 - from facts to what you see
 * ========================================================================== */

/** All facts about the same thing become one item, the newest mail winning. */
function settle_(facts, now) {
  var list = Object.keys(facts).map(function (id) { var f = facts[id]; f.m = id; return f; }).sort(function (a, b) { return a.ts - b.ts; });
  var things = [];
  list.forEach(function (f) {
    var t = findThing_(things, f);
    if (!t) {
      if (f.q || (f.c && !f.w.length && f.c === 'Paid')) return;               // a receipt for something never seen
      t = { s: f.s, n: f.n, id: f.id }; things.push(t);
    }
    if (f.id && !t.id) t.id = f.id;
    t.seen = f.ts;
    if (f.c) { t.c = f.c; t.cts = f.ts; t.u = t.u || f.u; t.j = t.j || f.j; return; }
    var fresh = t.c && f.w.length ? true : !t.c;
    if (!fresh) return;                                                         // an undated follow-up doesn't reopen it
    if (t.c) { t.c = ''; t.w = []; t.a = ''; t.p = 0; }
    if (f.w.length) { if (t.w && t.w.length && !sameDays_(t.w, f.w)) { t.a = f.a || ''; t.p = 0; } t.w = f.w; }
    t.a = f.a || t.a || ''; t.p = f.p || t.p || 0; t.x = f.x || 0; t.u = f.u; t.j = f.j; t.w = t.w || [];
  });
  return things;
}
function sameDays_(a, b) { return a.length === b.length && a.every(function (x, i) { return dayNo_(x.w) === dayNo_(b[i].w); }); }

/** Same scope, and the same number, or the same name when a number is missing. */
function findThing_(things, f) {
  var same = things.filter(function (t) { return t.s === f.s; }), name = squash_(f.n), i;
  if (f.id) for (i = same.length - 1; i >= 0; i--) if (same[i].id && (same[i].id === f.id || (same[i].id.length >= 4 && f.id.length >= 4 && (same[i].id.slice(-4) === f.id.slice(-4)) && squash_(same[i].n) === name))) return same[i];
  var byName = same.filter(function (t) { return squash_(t.n) === name && !(t.id && f.id); });
  if (byName.length) {
    var open = byName.filter(function (t) { return !t.c; });
    if (open.length === 1) return open[0];
    if (open.length > 1) return f.c && f.a ? open.filter(function (t) { return t.a === f.a; })[0] || null : open[open.length - 1];
    return byName[byName.length - 1];
  }
  // Paid through another app: same amount, and that app's mail names the biller.
  if (f.c && f.a && f.h) for (i = 0; i < same.length; i++) {
    var first = squash_(String(same[i].n).split(' ')[0]);
    if (!same[i].c && same[i].a === f.a && first.length > 2 && f.h.indexOf(first) >= 0) return same[i];
  }
  return null;
}

/** Facts + your REPEATS + the Done button -> the items, each in one group:
 *  needs, coming, auto, undated, closed or later. */
function itemsNow_(props, facts, now) {
  var done = readJson_(props, K.done, {}), items = [];
  settle_(facts, now).forEach(function (t) {
    var s = scopeNamed_(t.s); if (!s) return;
    if (t.c) { if (now - t.cts < 7 * DAY) items.push(item_(s, t, null, now, t.c)); return; }
    if (!t.w.length) { items.push(item_(s, t, null, now, '')); return; }
    t.w.forEach(function (w) { items.push(item_(s, t, w, now, '')); });
  });
  repeats_(now).forEach(function (r) {
    var s = scopeNamed_(r.s);
    if (s && !items.some(function (i) { return i.scope === r.s && i.when && Math.abs(i.when - r.w[0].w) < 4 * DAY && (squash_(i.name) === squash_(r.n) || (i.amount && i.amount === r.a)); }))
      items.push(item_(s, r, r.w[0], now, ''));
  });
  return items.map(function (i) {
    if (done[i.id]) { i.group = 'closed'; i.closed = 'Done'; i.undo = true; if (now - done[i.id] > 7 * DAY) i.group = ''; }
    return i;
  }).filter(function (i) { return i.group; }).sort(function (a, b) { return (a.when || 9e15) - (b.when || 9e15) || (a.name < b.name ? -1 : 1); });
}

function item_(s, t, w, now, closed) {
  var when = w ? w.w : null, days = when ? dayNo_(when) - dayNo_(now) : null, past = when && (w.t && s.act !== false ? when < now : days < 0);
  var i = { id: [s.name, squash_(t.n), t.id || '', when ? dayNo_(when) : 'x' + dayNo_(t.seen || now)].join('|'), scope: s.name, name: t.n, amount: t.a || '', when: when, hasTime: !!(w && w.t), days: days,
            url: t.u || '', subject: t.j || '', auto: !!t.p, check: !!t.x, closed: closed, act: s.act !== false, number: t.id || '' };
  var keep = s.keep || 0, warn = s.warn == null ? 3 : s.warn;
  if (closed) i.group = 'closed';
  else if (!when) i.group = s.undated && now - t.seen < 21 * DAY ? 'undated' : '';
  else if (past) {
    if (i.auto || !keep) { i.group = days >= -3 ? 'closed' : ''; i.closed = s.said || 'Was due'; }
    else i.group = -days <= keep ? (i.act ? 'needs' : 'coming') : '';
  }
  else if (i.auto) i.group = days <= 31 ? 'auto' : 'later';
  else if (i.act && days <= warn) i.group = 'needs';
  else i.group = days <= 31 ? 'coming' : 'later';
  i.line = line_(s, i, now);
  return i;
}

/** "₹1,299. Due tomorrow." */
function line_(s, i, now) {
  if (i.closed) return i.closed + (i.when ? ' ' + when_(i.when, now, false) : '') + '.';
  if (!i.when) return (i.amount ? i.amount + '. ' : '') + 'No date in the mail. Open it to check.';
  var past = i.days < 0 || (i.hasTime && i.act && i.when < now), verb = past ? (s.said || 'Was due') : (s.says || 'Due');
  if (i.auto) return (i.amount || 'The money') + (past ? ' went out ' : ' goes out on its own ') + when_(i.when, now, false) + '.';
  return (i.amount ? i.amount + '. ' : '') + verb + ' ' + when_(i.when, now, i.hasTime) + '.';
}

/** REPEATS: the one that is near now, last or next. */
function repeats_(now) {
  return (REPEATS || []).map(function (r) {
    var s = scopeNamed_(r.scope), d = new Date(now + IST), y = d.getUTCFullYear(), m = d.getUTCMonth(), step = r.month ? 12 : 1;
    if (!s || !r.day) return null;
    function at(k) {
      var mm = r.month ? r.month - 1 : m + k, yy = r.month ? y + k : y, len = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
      return Date.UTC(yy, mm, Math.min(r.day, len), 9) - IST;
    }
    var done = readJson_(PropertiesService.getUserProperties(), K.done, {}), pick = null;
    for (var k = -1; k <= 1 && !pick; k++) {
      var w = at(k), late = dayNo_(now) - dayNo_(w), id = [s.name, squash_(r.name), '', dayNo_(w)].join('|');
      if (late <= (s.keep || 0) && !(done[id] && late > 0)) pick = w;
    }
    return pick && { s: s.name, n: r.name, id: '', a: r.amount || '', w: [{ w: pick, t: 0 }], j: step === 12 ? 'You set this to repeat every year' : 'You set this to repeat every month', u: '' };
  }).filter(Boolean);
}

/** What deserves a buzz right now. Each key fires once. */
function alertsDue_(items, sent, now) {
  var h = new Date(now + IST).getUTCHours(), quiet = h >= QUIET_FROM || h < QUIET_TO, out = [];
  items.forEach(function (i) {
    if (i.group !== 'needs' && !(i.group === 'coming' && !i.act) && i.group !== 'auto') return;
    var add = function (kind) { if (!sent[i.id + '|' + kind]) out.push({ key: i.id + '|' + kind, kind: kind, item: i }); };
    var hrs = i.when ? (i.when - now) / HOUR : null;
    if (i.hasTime && i.act && hrs > 0 && hrs <= HOURS_BEFORE) return add('hours');   // even at night: this is a train at 5 AM
    if (quiet) return;
    if (i.group === 'needs' && i.days === 0 && !i.hasTime && h >= LAST_CALL_HOUR) return add('last');
    if (h <= MORNING_HOUR) return;                                                   // the morning brief covers it
    if (i.group === 'needs' && !sent[i.id + '|last']) add('warn');
    if (i.group === 'coming' && i.days === 0) add('today');
    if (i.group === 'auto' && i.days <= 1) add('money');
  });
  return out;
}

/** Everything the page and the morning mail show, as plain words. Look.gs only
 *  lays this out, so a new look never touches the engine. */
function view_(props, now) {
  var meta = readJson_(props, K.meta, {}), items = itemsNow_(props, getBig_(props, K.facts, {}), now).map(function (i) { return forLook_(i, now); });
  function g(name) { return items.filter(function (i) { return i.group === name; }); }
  var v = {
    needs: g('needs'), coming: g('coming'), auto: g('auto'), undated: g('undated'), later: g('later'), closed: g('closed').reverse().slice(0, 8),
    dow: fmt_(now, 'EEEE'), date: fmt_(now, 'd MMMM'), greeting: greeting_(now), account: meta.account || '',
    updated: meta.builtAt ? fmt_(meta.builtAt, 'h:mm a') : '', stale: !!meta.builtAt && now - meta.builtAt > 3 * HOUR,
    read: meta.read || 0, more: meta.more || 0, notes: [], quiet: false
  };
  (meta.failed || []).forEach(function (n) { v.notes.push('Gmail didn\'t answer for ' + n + ' this hour. Iris tries again next hour.'); });
  (meta.problems || []).forEach(function (p) { v.notes.push(p); });
  if (v.more) v.notes.push('Still reading your older mail. The rest comes in the next hour.');
  v.week = [0, 1, 2, 3, 4, 5, 6].map(function (n) { return { dow: fmt_(now + n * DAY, 'EEE'), d: fmt_(now + n * DAY, 'd') }; });
  v.watching = scopesOn_().map(function (s) { return { name: s.name, count: items.filter(function (i) { return i.scope === s.name && i.group !== 'closed'; }).length }; });
  var week = items.filter(function (i) { return !i.warning && (i.group === 'needs' || i.group === 'coming' || i.group === 'auto') && i.days <= 7; });
  var sum = week.reduce(function (a, i) { return a + rupees_(i.amount); }, 0);
  v.total = sum ? '₹' + group_(sum, true) : '';
  v.quiet = !v.needs.length;
  v.headline = v.quiet ? 'Nothing needs you today.' : v.needs.length === 1 ? 'One thing needs you.' : v.needs.length + ' things need you.';
  v.sub = [v.needs[0] ? 'First: ' + first_(v).name + '. ' + first_(v).line : v.coming[0] ? 'Next: ' + v.coming[0].name + '. ' + v.coming[0].line : '',
           v.total ? v.total + ' to pay in the next 7 days.' : ''].filter(Boolean).join(' ');
  return v;
}

/** One item in the words a look needs. Same field names as the mockups. */
function forLook_(i, now) {
  var hrs = i.when ? (i.when - now) / HOUR : null;
  i.org = i.name; i.tag = one_(i.scope);
  i.day = i.when ? dayWord_(i.when, now) : ''; i.time = i.hasTime ? fmt_(i.when, 'h:mm a') : '';
  i.d = i.when ? fmt_(i.when, 'd') : ''; i.mon = i.when ? fmt_(i.when, 'MMM') : ''; i.dow = i.when ? fmt_(i.when, 'EEE') : '';
  i.left = i.days == null ? '' : i.hasTime && hrs > 0 && hrs < 24 ? span_(hrs) : i.days < 0 ? (-i.days) + (i.days === -1 ? ' day late' : ' days late') : i.days === 0 ? 'Today' : i.days === 1 ? '1 day' : i.days + ' days';
  i.tone = i.days == null ? 'calm' : i.days <= 0 ? 'hot' : i.days <= 2 ? 'warm' : 'calm';
  i.warning = i.check ? 'Sent from a personal address. Make sure it\'s real before you pay.' : '';
  return i;
}
function one_(name) { return ({ Bills: 'Bill', Subscriptions: 'Subscription', Renewals: 'Renewal', Packages: 'Package' })[name] || name; }
function greeting_(now) { var h = new Date(now + IST).getUTCHours(); return 'Good ' + (h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'); }
function span_(h) { var a = Math.floor(h), m = Math.round((h - a) * 60); if (m === 60) { a++; m = 0; } return (a ? a + 'h' : '') + (m ? (a ? ' ' : '') + m + 'm' : '') || 'now'; }

/** The words of the 8 AM mail. */
function briefMail_(v, url) {
  var auto = v.auto.filter(function (i) { return i.days <= 1; }), today = v.coming.filter(function (i) { return i.days <= 0; });
  var odd = v.needs.filter(function (i) { return i.warning; }), rows = v.needs.filter(function (i) { return !i.warning; }).concat(today, auto, odd), first = first_(v);
  return { kind: v.quiet ? 'clear' : 'morning', title: v.headline, subject: v.quiet ? (rows[0] ? rows[0].name + ': ' + rows[0].line.replace(/\.$/, '') : 'All clear today') : v.headline.replace(/\.$/, '') + ', first is ' + first.name,
           intro: v.quiet && !rows.length ? (v.coming[0] ? 'Next up is ' + v.coming[0].name + '. ' + v.coming[0].line : 'Nothing is due. Enjoy the quiet.') : v.total ? v.total + ' to pay in the next 7 days.' : '',
           items: rows, button: url ? { label: 'Open Iris', url: url } : null, mark: MARK,
           text: rows.map(plainRow_).join('\n') || 'Nothing is due.' };
}
/** The first real thing. A mail that may be fake doesn't get the top line. */
function first_(v) { return v.needs.filter(function (i) { return !i.warning; })[0] || v.needs[0]; }
function plainRow_(i) { return '- ' + i.name + ': ' + i.line + (i.warning ? ' ' + i.warning : ''); }

/** The words of an alert. Several at once share one mail. */
function alertMail_(due, now) {
  var items = due.map(function (d) { return forLook_(d.item, now); }), a = items[0], k = due[0].kind;
  var title = items.length > 1 ? items.length + ' things to know about' : a.warning ? 'Is this one real?' : a.name + (k === 'hours' ? ' in ' + a.left : k === 'last' ? ' is still open' : '');
  var subject = items.length > 1 ? items.length + ' things: ' + items.slice(0, 3).map(function (i) { return i.name; }).join(', ') : a.name + ': ' + (a.warning ? 'check it\'s real before you pay' : k === 'hours' ? 'in ' + a.left : a.line.replace(/\.$/, ''));
  return { kind: k, title: title, subject: subject, intro: k === 'last' && items.length === 1 && !a.warning ? 'Already sorted? Open Iris and press Done.' : '', items: items,
           button: items.length === 1 && a.url ? { label: 'Open the mail', url: a.url } : pageUrl_() ? { label: 'Open Iris', url: pageUrl_() } : null, mark: MARK,
           text: items.map(plainRow_).join('\n') };
}


/* ==========================================================================
 * PART 4 - the page. Reads what was saved, never Gmail.
 * ========================================================================== */

function doGet() {
  var props = PropertiesService.getUserProperties(), html;
  if (!isOwner_()) html = lookMessage_('This page is private', 'Sign in with the Google account that runs Iris. If this is your own account, set ONLY_ME to false in Config.gs and make sure the web app is set to Only myself.');
  else if (!props.getProperty(K.meta)) html = lookMessage_('No brief yet', 'Your first one lands within the hour.');
  else {
    // The page runs the version you last deployed, so it takes the settings the
    // hourly run saved. That way a kind you add shows up with no new deployment.
    var saved = getBig_(props, K.scopes, null);
    if (saved) { SCOPES = saved.scopes; REPEATS = saved.repeats; }
    html = lookPage_(view_(props, Date.now()));
  }
  return HtmlService.createHtmlOutput(html).setTitle('Iris').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** The Done and Undo buttons on the page. */
function markDone(id, undo) {
  if (!isOwner_()) throw new Error('This page is private.');
  var lock = LockService.getScriptLock(); lock.waitLock(20e3);
  try {
    var props = PropertiesService.getUserProperties(), done = readJson_(props, K.done, {});
    id = String(id).slice(0, 200);
    if (undo) delete done[id]; else done[id] = Date.now();
    props.setProperty(K.done, JSON.stringify(newest_(done, 100)));
    return true;
  } finally { lock.releaseLock(); }
}

function isOwner_() {
  if (!ONLY_ME) return true;
  try { return Session.getActiveUser().getEmail() === Session.getEffectiveUser().getEmail(); } catch (e) { return false; }
}


/* ==========================================================================
 * PART 5 - setup and trying things out
 * ========================================================================== */

/** Run this once. */
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (['buildBrief', 'morningBrief'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('buildBrief').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('morningBrief').timeBased().atHour(MORNING_HOUR).nearMinute(5).everyDays(1).inTimezone('Asia/Kolkata').create();
  testMail();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(60e3)) return;                       // an hourly run beat it to it
  try { build_(Date.now(), true); } finally { lock.releaseLock(); }
}

/** Mails you a morning brief full of made-up things, so you can see one. The
 *  sample mail is read by the real engine but kept in memory: nothing is saved. */
function testMail() {
  var now = Date.now(), facts = {}, kept = {};
  sampleMail_(now).forEach(function (m, n) { var f = readMail_({ from: m[0], subject: m[1], body: m[2], ts: now - HOUR, url: '' }); if (f) facts['sample' + n] = f; });
  var memory = { getProperty: function (k) { return k in kept ? kept[k] : null; }, setProperty: function (k, v) { kept[k] = String(v); },
                 setProperties: function (o) { for (var k in o) kept[k] = String(o[k]); }, deleteProperty: function (k) { delete kept[k]; } };
  putBig_(memory, K.facts, facts);
  var m = briefMail_(view_(memory, now), pageUrl_());
  m.subject = 'Test: ' + m.subject;
  m.intro = 'This is a test. Everything below is made up, so there is nothing to pay or do.';
  m.text = m.intro + '\n\n' + m.text;
  console.log(mailMe_(m) ? 'Iris: test mail sent, with ' + m.items.length + ' made-up things.' : 'Iris: the test mail could not be sent.');
}

function sampleMail_(now) {
  function on(days) { return fmt_(now + days * DAY, 'd MMM yyyy'); }
  return [
    ['BSES <noreply@bses.example>', 'BSES Electricity Bill', 'Your electricity bill is Rs.1,146/-. Last date to pay: ' + on(0) + '. Net payable Rs.1,146/-'],
    ['Jio <care@jio.example>', 'Your plan expires in 2 days', 'Your Jio prepaid plan expires on ' + on(2) + '. Recharge with \u20b9349 to keep calls and data on.'],
    ['MyGate <noreply@mygate.example>', 'Society maintenance due', 'Your maintenance charges are due on ' + on(3) + '. Amount payable: \u20b93,250'],
    ['ACKO <hello@acko.example>', 'Your bike insurance is expiring on ' + on(5), 'Your policy expires on ' + on(5) + '. Renewal premium: \u20b91,412 incl. GST.'],
    ['IRCTC <ticketadmin@irctc.example>', 'Booking Confirmation on IRCTC, Train: 12302', 'Train 12302. Scheduled Departure: ' + on(1) + ' 22:40 hrs from NEW DELHI. Date of Journey: ' + on(1) + '.'],
    ['Amazon <shipment-tracking@amazon.example>', 'Shipped: "USB-C Hub"', 'Your package has shipped. Arriving ' + on(0) + '. Track your package.'],
    ['Bank Alerts <alerts@bank.example>', 'Upcoming e-mandate debit', 'INR 649.00 will be debited on ' + on(1) + ' from your card towards NETFLIX ENTERTAINMENT as per your e-mandate.'],
    ['Electricity Office <power.notice@gmail.com>', 'Electricity bill unpaid, power cut tonight', 'Dear consumer your electricity bill of Rs 2,180 is due ' + on(0) + '. Power will be disconnected tonight.']
  ];
}

/** Shows what the scope named in TRY would catch. Saves and sends nothing. */
function tryScope() {
  checkScopes_().forEach(function (p) { console.log('Check this: ' + p); });
  var s = SCOPES.filter(function (x) { return x.name.toLowerCase() === String(TRY).toLowerCase(); })[0];
  if (!s) { console.log('No scope is called "' + TRY + '". Set TRY to one of: ' + SCOPES.map(function (x) { return x.name; }).join(', ')); return; }
  var was = s.on, caught = 0, looked = 0; s.on = true;
  try {
    var threads = GmailApp.search(queryFor_(s, s.lookBack || 45), 0, 50), all = GmailApp.getMessagesForThreads(threads);
    all.forEach(function (msgs, t) {
      msgs.forEach(function (msg) {
        looked++;
        var f = readMail_({ subject: msg.getSubject() || '', from: msg.getFrom() || '', body: bodyOf_(msg), ts: msg.getDate().getTime(), url: '' });
        if (!f || f.s !== s.name) { console.log('   skipped' + (f ? ' (goes to ' + f.s + ')' : '') + ': ' + trunc_(msg.getSubject(), 70)); return; }
        caught++;
        console.log('CAUGHT: ' + f.n + (f.a ? ', ' + f.a : '') + (f.w.length ? ', ' + f.w.map(function (w) { return fmt_(w.w, w.t ? 'd MMM yyyy h:mm a' : 'd MMM yyyy'); }).join(' and ') : '') + (f.c ? ', closes it: ' + f.c : '') + '  <- ' + f.j);
      });
    });
    console.log(s.name + ': caught ' + caught + ' of the ' + looked + ' mails that mention it.');
  } finally { s.on = was; }
}

/** Forgets everything Iris saved. Your mail and labels stay. */
function startOver() {
  var props = PropertiesService.getUserProperties();
  Object.keys(props.getProperties()).forEach(function (k) { if (k.indexOf('after.') === 0) props.deleteProperty(k); });
  console.log('Iris: cleared. Run buildBrief to read your mail again.');
}

/** Mistakes in Scopes.gs, said plainly. */
function checkScopes_() {
  var out = [], seen = {}, lists = ['words', 'from', 'never', 'dateAfter', 'moneyAfter', 'idAfter', 'nameFrom', 'paysItself'];
  SCOPES.forEach(function (s, i) {
    var n = s && s.name;
    if (!n) { out.push('Block ' + (i + 1) + ' in Scopes.gs has no name.'); return; }
    if (seen[n]) out.push('Two blocks in Scopes.gs are called ' + n + '. Rename one.');
    seen[n] = 1;
    if (!s.words || !s.words.length) out.push(n + ' has no words, so it can\'t find any mail.');
    lists.forEach(function (l) {
      if (s[l] && !Array.isArray(s[l])) out.push(n + ': ' + l + ' needs square brackets, like [\'one\', \'two\'].');
      else if (s[l] && s[l].some(function (w) { return typeof w !== 'string' || !w.trim(); })) out.push(n + ': ' + l + ' has an empty entry.');
    });
    if (s.on && !(s.dateAfter || []).length && !s.undated) out.push(n + ' has no dateAfter, so it can\'t tell when things are due.');
  });
  (REPEATS || []).forEach(function (r) {
    if (!scopeNamed_(r.scope)) out.push('The repeat "' + r.name + '" points to ' + r.scope + ', which isn\'t switched on.');
    else if (!(r.day >= 1 && r.day <= 31)) out.push('The repeat "' + r.name + '" needs a day from 1 to 31.');
  });
  return out;
}


/* ==========================================================================
 * PART 6 - small helpers
 * ========================================================================== */

function scopesOn_() { return SCOPES.filter(function (s) { return s && s.name && s.on && Array.isArray(s.words) && s.words.length; }); }
function scopeNamed_(n) { return scopesOn_().filter(function (s) { return s.name === n; })[0] || null; }
function finishedWords_(s) { var out = [], f = s.finished || {}; for (var k in f) out = out.concat(f[k]); return out; }
function rulesStamp_() {
  var s = JSON.stringify([SCOPES, NEVER, MONTH_FIRST]), h = 0;
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return s.length + '.' + h;
}

/** "auto debit" also matches "auto-debit" and "auto  debit", as whole words. */
function words_(p) { return p.trim().split(/[\s\-]+/).map(function (w) { return w.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }).join('[\\s\\-]*'); }
var RE_CACHE = {};
function phraseRe_(p, flags) {
  var k = flags + p;
  if (!RE_CACHE[k]) RE_CACHE[k] = new RegExp((/^\w/.test(p) ? '\\b' : '') + words_(p) + (/\w$/.test(p) ? '\\b' : ''), flags);
  RE_CACHE[k].lastIndex = 0;
  return RE_CACHE[k];
}
function has_(list, text) { return (list || []).some(function (p) { return phraseRe_(p, 'i').test(text); }); }
function count_(list, text) { return (list || []).filter(function (p) { return phraseRe_(p, 'i').test(text); }).length; }
function hasPart_(list, from) { from = String(from || '').toLowerCase(); return (list || []).some(function (p) { return from.indexOf(p.toLowerCase()) >= 0; }); }

function dayNo_(ts) { return Math.floor((ts + IST) / DAY); }
function dayWord_(ts, now) {
  var d = dayNo_(ts) - dayNo_(now);
  return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d === -1 ? 'yesterday' : d > 1 && d < 7 ? 'on ' + fmt_(ts, 'EEEE') : 'on ' + fmt_(ts, 'd MMM');
}
function when_(ts, now, hasTime) { return dayWord_(ts, now) + (hasTime ? ' at ' + fmt_(ts, 'h:mm a') : ''); }
function fmt_(ts, p) { return Utilities.formatDate(new Date(ts), 'Asia/Kolkata', p); }

/** Text from a mail made fit to show and to search: no links, tags, codes or invisible padding. */
function clean_(s) {
  var named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ', rsquo: '\u2019', lsquo: '\u2018', ndash: '-', mdash: '-', hellip: '...', rupee: '₹', inr: '₹' };
  return String(s == null ? '' : s)
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) {
      if (e[0] === '#') { var n = /x/i.test(e[1]) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
      return Object.prototype.hasOwnProperty.call(named, e.toLowerCase()) ? named[e.toLowerCase()] : m;
    })
    .replace(/<?(?:https?:\/\/|www\.)[^\s<>"')\]]+>?/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/[\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2800\u3164\ufeff\uffa0\u00ad]/g, '')
    .replace(/[*_|]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function squash_(s) { return String(s || '').toLowerCase().replace(/\b(india|ltd|limited|pvt|private|bank|credit cards?|cards?|premium)\b/g, '').replace(/[^a-z0-9]/g, ''); }
function trunc_(s, n) { s = clean_(s); if (s.length <= n) return s; var c = s.slice(0, n - 1), sp = c.lastIndexOf(' '); return (sp > n * 0.6 ? c.slice(0, sp) : c) + '…'; }
function capital_(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function esc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

/** Keep a fact until its last date is a month gone, or two months if it has none. */
function pruneFacts_(facts, now) {
  var out = {}, ids = Object.keys(facts).filter(function (id) {
    var f = facts[id], last = f.w.length ? f.w[f.w.length - 1].w : 0;
    return last ? now - last < 30 * DAY : now - f.ts < 60 * DAY;
  }).sort(function (a, b) { return facts[b].ts - facts[a].ts; }).slice(0, 600);
  ids.forEach(function (id) { out[id] = facts[id]; delete out[id].m; });
  return out;
}
function newest_(m, keep) { var o = {}; Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, keep).forEach(function (k) { o[k] = m[k]; }); return o; }
function readJson_(props, k, dflt) { try { var v = props.getProperty(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }

/** Google allows 9 KB per saved value, so bigger things are saved in pieces. */
function putBig_(props, k, obj) {
  var s = JSON.stringify(obj).replace(/[\u0080-\uffff]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); });
  var n = Math.ceil(s.length / 8000), old = +(props.getProperty(k + 'n') || 0), set = {};
  for (var i = 0; i < n; i++) set[k + i] = s.slice(i * 8000, (i + 1) * 8000);
  set[k + 'n'] = String(n);
  props.setProperties(set);
  for (var j = n; j < old; j++) props.deleteProperty(k + j);
}
function getBig_(props, k, dflt) {
  var n = +(props.getProperty(k + 'n') || 0), s = '';
  for (var i = 0; i < n; i++) s += props.getProperty(k + i) || '';
  try { return s ? JSON.parse(s) : dflt; } catch (e) { return dflt; }
}
function getAccountEmail_() { return Session.getEffectiveUser().getEmail(); }
function pageUrl_() { try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; } }
