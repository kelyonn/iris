/**
 * ============================================================================
 * IRIS - a morning letter from a noisy placement inbox
 * ============================================================================
 *
 *   Config.gs     yours: who you are, your labels, the jobs you want
 *   Code.gs       this file. Reads the mail and decides what matters
 *   Letter.gs     draws the page and the mails
 *   LetterArt.gs  the stamps and sign-offs the mails carry
 *
 * What it does with your mail
 * ---------------------------
 *   Shortlists  Every list is checked for your name, email and student number,
 *               in the mail and in attached .xlsx, .csv and .txt files.
 *   Dates       Deadlines and drive times are pulled out of the text.
 *   Ranking     On a list > deadline soon > someone waiting on you > a drive
 *               coming up. The page opens with what needs you.
 *   Jobs        Job alert mail and the career pages you list are scored against
 *               the roles in Config.gs.
 *   Letters     One mail to yourself in the morning, and a short one when a
 *               list, a deadline or a very good job can't wait.
 *
 * The one rule: buildBrief() does all the Gmail work on a schedule and saves a
 * snapshot. doGet() only reads the snapshot. No GmailApp call may ever run
 * inside doGet(), or the page stops opening at once.
 * ============================================================================
 */

var PAY_HINT = /₹|\$|\blpa\b|lakh|stipend|salary|ctc|package|compensation|per annum|\/\s*(yr|year|month|mo)\b|employer est/i;

/** Pay mentioned in a campus drive or registration mail, read only from the
 *  sentences that talk about pay, so a fee or a prize isn't taken for it. */
function mailPay_(raw) {
  var parts = (clean_(raw.subject) + '. ' + clean_(String(raw.body || '').slice(0, 4000))).split(/(?<=[.!?\n])\s+|\(|\)/);
  for (var i = 0; i < parts.length; i++) {
    if (!/\b(ctc|lpa|lakhs?|stipend|salary|package|compensation|per annum)\b/i.test(parts[i])) continue;
    var p = payOf_(parts[i]);
    if (p) return p;
  }
  return null;
}
var JOB_SHOW = 15;

/** Job alert mail, read on top of the main search. Iris never signs in to a job site or scrapes one. */
var JOB_QUERY = 'newer_than:7d -in:trash from:(jobalerts-noreply@linkedin.com OR jobs-listings@linkedin.com OR ' +
  'jobs-noreply@linkedin.com OR glassdoor.com OR naukri.com OR indeed.com OR jobleads.com OR wellfound.com OR ' +
  'angel.co OR instahyre.com OR internshala.com OR cutshort.io)';
var JOB_MAX = 40;

var WATCH_EVERY_HOURS = 6;

/** Job-alert senders. Their mail is collapsed into one "Openings" block. */
var ALERT_SENDERS = /(linkedin\.com|glassdoor\.com|naukri\.com|indeed\.com|jobleads\.com|instahyre|wellfound|angel\.co|internshala|unstop\.com|cutshort)/i;

/** The brief reads this much mail, so deadlines from a
 *  few days ago are still tracked until they pass. */
var READ_QUERY = 'newer_than:10d -in:chat -in:trash -in:sent -category:promotions -"sent by iris" (' +
  'placement OR placements OR internship OR intern OR shortlist OR shortlisted OR ' +
  'interview OR assessment OR "hiring" OR recruitment OR offer OR "application" OR ' +
  'register OR registration OR deadline OR "last date" OR hackathon OR "pull request")';
/** Documents sent to you for signing. Read further back, so one you haven't signed stays on the list. */
var SIGN_QUERY = 'newer_than:30d -in:trash -in:sent -"sent by iris" from:(pandadoc OR docusign OR hellosign OR dropboxsign OR adobesign OR echosign OR zohosign OR signnow OR leegality OR digio OR signeasy)';
var READ_MAX = 120;

function pageUrl_() { return PAGE_URL || ScriptApp.getService().getUrl() || ''; }

var STALE_AFTER_HOURS = 3;
var TZ_FALLBACK = 'Etc/UTC';

var P = {
  snap: 'iris2.snap.',       // + part name
  meta: 'iris2.meta',
  lists: 'iris2.listcache',  // messageId -> 'on' | 'off' | '?'
  pinged: 'iris2.pinged',    // ping key -> epoch ms
  career: 'iris2.career'     // last career-page jobs, refreshed every few hours
};


/* ==========================================================================
 * PART 1 - buildBrief(): scheduled. Reads Gmail, saves a snapshot, pings.
 * ========================================================================== */

function buildBrief() {
  if (!ME.names.length && !ME.ids.length) throw new Error('Iris: fill in ME in Config.gs first, or it can\'t check shortlists for you.');
  var now = Date.now();
  ME.emails = [getAccountEmail_().toLowerCase()];

  labelCategories_();

  var props = PropertiesService.getUserProperties();
  var listCache = readJson_(props, P.lists, {});
  var threads = GmailApp.search(READ_QUERY, 0, READ_MAX);
  // Job alerts get their own search so they never crowd out placement mail.
  var seenIds = {};
  threads.forEach(function (t) { seenIds[t.getId()] = 1; });
  GmailApp.search(JOB_QUERY, 0, JOB_MAX).forEach(function (t) { if (!seenIds[t.getId()]) threads.push(t); });
  GmailApp.search(SIGN_QUERY, 0, 25).forEach(function (t) { if (!threads.some(function (o) { return o.getId() === t.getId(); })) threads.push(t); });
  var msgsByThread = GmailApp.getMessagesForThreads(threads);

  var raws = [];
  for (var t = 0; t < threads.length; t++) {
    try {
      raws.push(threadToRaw_(threads[t], msgsByThread[t], listCache));
    } catch (e) {
      console.error('Iris: could not read a thread: ' + e);
    }
  }
  props.setProperty(P.lists, JSON.stringify(pruneMap_(listCache, 150)));

  var brief = composeBrief_(raws, now, careerJobs_(props, now));
  saveSnapshot_(props, brief, now);
  sendPingsFor_(brief, now);
  tidyPings_();
  console.log('Iris: ' + (brief.jobs ? brief.jobs.length : 0) + ' jobs fit you');
  console.log('Iris: ' + brief.stats.read + ' read, ' + brief.needs.length + ' need you, ' +
              brief.lists.length + ' lists checked');
}

/** Gmail -> the plain object every other function works on. */
function threadToRaw_(thread, msgs, listCache) {
  var last = msgs[msgs.length - 1];
  var me = ME.emails[0];
  var lastFromMe = (last.getFrom() || '').toLowerCase().indexOf(me) >= 0;
  var body = safeBody_(last);
  // Most shortlist mail puts the decision in a sheet. Read those too.
  var atts = [];
  var cacheKey = last.getId();
  var needsListCheck = /shortlist|selected candidates|list of (the )?candidates|shortlisted/i.test(last.getSubject() + ' ' + body);
  if (needsListCheck && !listCache[cacheKey]) {
    var texts = attachmentTexts_(last);
    listCache[cacheKey] = youOnList_(body + ' ' + texts.text, texts.unreadable, true);
  }
  return {
    id: thread.getId(),
    subject: last.getSubject() || '(no subject)',
    from: last.getFrom() || '',
    to: (last.getTo() || '') + ',' + (last.getCc() || ''),
    ts: last.getDate().getTime(),
    body: body,
    unread: thread.isUnread(),
    url: thread.getPermalink(),
    count: msgs.length,
    lastFromMe: lastFromMe,
    bulk: (last.getTo() || '').toLowerCase().indexOf(me) >= 0 && isBulk_(last),   // only asked where it can matter, to keep runs short
    onList: listCache[cacheKey] || null
  };
}

/** Sent to a mailing list or with a list's unsubscribe link: a newsletter, not a person. */
function isBulk_(msg) {
  try { return !!(msg.getHeader('List-Unsubscribe') || msg.getHeader('List-Id')); } catch (e) { return false; }
}

/** Mail a company's system sends by itself: receipts, sign-in links, account notices, reminders. */
var SERVICE_BOX = /^(no-?reply.*|do-?not-?reply.*|hello|hi|hey|team|info|support|help|care|contact|mail|news|updates?|notifications?|notify|alerts?|docs|billing|invoice.*|receipts?|payments?|orders?|accounts?|login|signin|security|verify|welcome|reviews?|community|crew|post|discover|service|statements?|feedback|marketing|offers?|admin)$/;
var SERVICE_SUBJECT = /\b(receipt|invoice|payment (received|successful|confirmation)|order (confirmed|confirmation)|(login|sign-?in|verification|one-time) (code|link)|complete your sign-?in|verify your|security alert|password|statement|terms of service|privacy policy|appointment|storage allowance|thanks for filling)\b/i;
var ASKS_YOU = /\b(schedule|complete|start|take|book|confirm|attend)\b.{0,50}\b(interview|assessment|online test|coding test|challenge)\b|\b(interview|assessment|online test|coding test)\b.{0,50}\b(invit\w*|details|link|schedul\w*|reminder)\b|\binvit\w*\b.{0,50}\b(interview|assessment|online test|coding test)\b/i;
// Documents to sign, by the subjects PandaDoc, DocuSign, Dropbox Sign, Adobe and Zoho use. They stay until the "completed" mail comes.
var SIGN_SENDERS = /pandadoc|docusign|hellosign|dropboxsign|adobesign|echosign|zohosign|sign\.zoho|signnow|digio|leegality|signeasy/i;
var DOC_TO_SIGN = /\bsent you\b.+\bvia (pandadoc|docusign|dropbox sign|zoho sign|adobe)|signature requested|request(ed|s|ing) (your signature|you to sign)|\bplease (docu)?sign\b|complete with docusign|(waiting|ready) for (you to sign|your signature)/i;
var DOC_DONE = /\b(has been|is|was) (completed|signed|voided|declined|cancell?ed)|^(completed|voided|declined):|signed and filed|you (just |have |'ve )?signed\b/i;
function docToSign_(raw) { return DOC_TO_SIGN.test(raw.subject) && !DOC_DONE.test(raw.subject); }
/** The document's own name in a "completed" subject, or ''. */
function docDone_(raw) {
  if (!DOC_DONE.test(raw.subject) || !SIGN_SENDERS.test(raw.from)) return '';
  var q = /["\u201c](.{3,}?)["\u201d]/.exec(raw.subject);
  return docKey_(q ? q[1] : raw.subject.replace(/^(completed|voided|declined|complete with docusign|please docusign|you (just |have |'ve )?signed)\W+/i, '').replace(/^(complete with docusign|please docusign)\W+/i, '')
    .replace(/\s*(document )?\b(has been|is|was) (completed|signed|voided|declined|cancell?ed)\b.*$/i, ''));
}
function docKey_(s) { return clean_(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function isService_(raw) {
  var from = String(raw.from || '').toLowerCase(), addr = (/<([^>]+)>/.exec(from) || [0, from])[1].trim();
  var box = addr.split('@')[0].split('+')[0], host = (addr.split('@')[1] || '').replace(/[^a-z0-9.]/g, '');
  if (SERVICE_BOX.test(box) || SERVICE_SUBJECT.test(raw.subject)) return true;
  // "Ollama" writing from ollama.com is the company, not a person there.
  var name = (/^\s*"?([^"<]*)/.exec(from) || [0, ''])[1].replace(/,?\s*\b(pbc|inc|ltd|llc|pvt|limited)\b\.?/g, '').replace(/[^a-z0-9]/g, '');
  return addr !== from.trim() && name.length > 2 && host.split('.').slice(0, -1).indexOf(name) >= 0;
}

function safeBody_(msg) {
  try { return (msg.getPlainBody() || '').slice(0, 60000); } catch (e) { return ''; }
}

/** Text out of .xlsx / .csv / .txt attachments. PDFs are reported as unreadable
 *  so the brief says "couldn't check" instead of guessing. */
function attachmentTexts_(msg) {
  var out = '', unreadable = 0;
  var atts = msg.getAttachments({ includeInlineImages: false });
  for (var i = 0; i < atts.length; i++) {
    var a = atts[i], name = (a.getName() || '').toLowerCase();
    try {
      if (/\.xlsx$/.test(name)) {
        var parts = Utilities.unzip(a.copyBlob().setContentType('application/zip'));
        for (var j = 0; j < parts.length; j++) {
          var pn = parts[j].getName();
          if (/sharedStrings\.xml$|sheet\d+\.xml$/.test(pn)) {
            out += ' ' + parts[j].getDataAsString().replace(/<[^>]+>/g, ' ');
          }
        }
      } else if (/\.(csv|txt)$/.test(name)) {
        out += ' ' + a.getDataAsString();
      } else if (/\.(pdf|xls|docx?)$/.test(name) && /shortlist|select|candidate|list/.test(name)) {
        unreadable++;
      }
    } catch (e) {
      unreadable++;
    }
  }
  return { text: out, unreadable: unreadable };
}


/* ==========================================================================
 * PART 2 - the brain. Pure functions: no Gmail, no Properties. That's what
 * lets the same code run against test mail outside Apps Script.
 * ========================================================================== */

/** 'on' | 'off' | '?' */
function youOnList_(text, unreadable, hasList) {
  var t = String(text || '').toLowerCase();
  for (var j = 0; j < ME.ids.length; j++) if (ME.ids[j] && t.indexOf(ME.ids[j].toLowerCase()) >= 0) return 'on';
  for (var i = 0; i < ME.emails.length; i++) if (ME.emails[i] && t.indexOf(ME.emails[i]) >= 0) return 'on';
  for (var k = 0; k < ME.names.length; k++) if (ME.names[k] && t.indexOf(ME.names[k].toLowerCase()) >= 0) return 'on';
  if (unreadable > 0) return '?';
  return hasList ? 'off' : null;
}

var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
var MON_RE = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';

/**
 * Every date in a mail, with a time if one sits next to it, and whether the
 * words before it make it a deadline. Dates are built in the script's time zone.
 */
function findDates_(text, refTs) {
  var found = [];
  var ref = new Date(refTs + tzMs_(refTs));          // shift so getUTC* reads local time
  var refY = ref.getUTCFullYear();
  var pats = [
    { re: new RegExp('(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-]*' + MON_RE + '[\\s,\\-\']*(\\d{4}|\\d{2})?', 'gi'), d: 1, m: 2, y: 3 },
    { re: new RegExp(MON_RE + '\\s+(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?', 'gi'), d: 2, m: 1, y: 3 },
    { re: /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/g, d: 1, m: 2, y: 3, numeric: true }
  ];
  for (var p = 0; p < pats.length; p++) {
    var m, re = pats[p].re;
    while ((m = re.exec(text)) !== null) {
      var day = +m[pats[p].d];
      var mon = pats[p].numeric ? (+m[pats[p].m] - 1) : MONTHS[m[pats[p].m].slice(0, 3).toLowerCase()];
      var yr = m[pats[p].y] ? +m[pats[p].y] : refY;
      if (yr < 100) yr += 2000;
      if (!(day >= 1 && day <= 31) || mon == null || mon < 0 || mon > 11) continue;
      found.push(dateHit_(text, m.index, m[0].length, yr, mon, day, !m[pats[p].y]));
    }
  }
  var rel = /\b(today|tomorrow|tonight)\b/gi, r;
  while ((r = rel.exec(text)) !== null) {
    var add = /tomorrow/i.test(r[1]) ? 1 : 0;
    var d0 = new Date(Date.UTC(refY, ref.getUTCMonth(), ref.getUTCDate() + add));
    found.push(dateHit_(text, r.index, r[0].length, d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate(), false, /tonight/i.test(r[1])));
  }
  return found;
}

function dateHit_(text, idx, len, yr, mon, day, yearGuessed, tonight) {
  var around = text.slice(Math.max(0, idx - 70), Math.min(text.length, idx + len + 45));
  var before = text.slice(Math.max(0, idx - 70), idx);
  var tm = /(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m|p\.?m)\b/i.exec(around);
  var hh = 9, mm = 0, hasTime = false;
  if (tm) {
    hh = +tm[1] % 12 + (/p/i.test(tm[3]) ? 12 : 0); mm = tm[2] ? +tm[2] : 0; hasTime = true;
  } else if (tonight) { hh = 20; }
  var ts = Date.UTC(yr, mon, day, hh, mm); ts -= tzMs_(ts);
  return {
    ts: ts,
    hasTime: hasTime,
    yearGuessed: yearGuessed,
    deadline: /(not later than|no later than|latest by|before|deadline|last date|register(ed)? by|apply by|on or before|closes?|by\s*$)/i.test(before)
  };
}

/** Reads one thread and decides what it is and how much it matters. */
function analyze_(raw, now) {
  var text = raw.subject + '\n' + raw.body;
  var from = raw.from.toLowerCase();
  var item = {
    id: raw.id, url: raw.url, unread: raw.unread, ts: raw.ts,
    subject: clean_(raw.subject), org: clean_(orgOf_(raw)), sender: senderName_(raw.from), from: raw.from,
    kind: 'update', score: 0, when: null, whenKind: null, onList: raw.onList, line: ''
  };

  var isAlert = ALERT_SENDERS.test(from);
  var isPlacementCell = /placement|training|tpo|career/i.test(from);
  var direct = raw.to.toLowerCase().indexOf(ME.emails[0] || '@@') >= 0 && !isAlert && !/noreply|no-reply|donotreply/.test(from);

  if (/regret|unfortunately|not been (shortlisted|selected)|thank you for taking the time to consider|not moving forward|other candidates|position has been filled/i.test(text)) {
    item.kind = 'closed'; item.line = 'Not moving ahead this time.';
  } else if (/(pleased|happy|delighted|excited) to (extend an |make you an )?offer you|your offer letter|offer letter (is |has been )?(attached|enclosed|released)|congratulations[^.!]{0,50}\byou (have been|are|were) (selected|hired)/i.test(text) &&
             !/shortlist/i.test(text) && !isAlert && !raw.lastFromMe && !/promotion|newsletter|marketing|noreply|no-reply/i.test(from)) {
    item.kind = 'offer';
  } else if (/changes requested|requested changes|review requested|left a comment|mentioned you/i.test(text)) {
    item.kind = 'waiting';
  } else if (/shortlist|shortlisted|selected candidates|list of (the )?candidates/i.test(text) && !isAlert) {
    item.kind = 'list';
  } else if (/register|registration link|forms\.gle|docs\.google\.com\/forms|apply (by|before|now)/i.test(text) && !isAlert && !/github\.com/.test(from)) {
    item.kind = 'register';
  } else if (isAlert) {
    item.kind = 'alert';
  } else if (/interview|assessment|drive|test|hiring/i.test(text)) {
    item.kind = 'drive';
  }
  // A newsletter is sent to your address too, but nobody is waiting on a reply.
  var bulk = /\bunsubscribe\b|view (this (email|post) )?in (your )?browser|manage (your )?(subscription|preferences)/i.test(raw.body) || /newsletter|substack\.com|beehiiv/i.test(from) || !!raw.bulk;
  var service = isService_(raw), asksYou = ASKS_YOU.test(raw.subject);
  var toSign = docToSign_(raw) && SIGN_SENDERS.test(from) && !raw.lastFromMe;
  if (toSign) { if (item.kind !== 'offer') item.kind = 'waiting'; item.org = clean_(senderName_(raw.from).replace(/\s+via\s.*$/i, '')); }
  else if (docDone_(raw)) { item.kind = 'update'; item.auto = true; }
  else if (item.kind === 'update' || item.kind === 'drive') {
    if (direct && !raw.lastFromMe && !bulk && (!service || asksYou)) item.kind = 'waiting';
    // Sent to you alone by a system, with nothing asked: not a drive, and nothing for your week.
    else if (raw.to.toLowerCase().indexOf(ME.emails[0] || '@@') >= 0 && !isPlacementCell && !asksYou && (bulk || service)) { item.kind = 'update'; item.auto = true; }
  }

  // A newsletter that only mentions signing up for something isn't a registration, unless its subject says so.
  if (item.kind === 'register' && (bulk || service) && !isPlacementCell && raw.to.toLowerCase().indexOf(ME.emails[0] || '@@') >= 0 &&
      !/\b(regist\w*|apply|applications?|last date|deadline|closes|closing|hackathon|hack|intern\w*|hiring|challenge|contest|competition)\b/i.test(raw.subject)) { item.kind = 'update'; item.auto = true; }

  // Dates: nearest future one wins; a deadline beats an event on the same day.
  var dates = findDates_(text, raw.ts);
  // For a registration mail, the deadline is the date that matters, not the start date.
  if (item.kind === 'register' && dates.some(function (d) { return d.deadline; })) {
    dates = dates.filter(function (d) { return d.deadline; });
  }
  var best = null;
  for (var i = 0; i < dates.length; i++) {
    var d = dates[i];
    if (d.ts < now - 12 * 3600e3) continue;
    if (d.ts > now + 45 * 86400e3) continue;
    if (!best || d.ts < best.ts || (d.deadline && !best.deadline && Math.abs(d.ts - best.ts) < 86400e3)) best = d;
  }
  // A passed registration deadline is the most useful fact about a past mail.
  if (!best && item.kind === 'register') {
    for (var j = 0; j < dates.length; j++) if (dates[j].deadline && dates[j].ts < now) best = dates[j];
  }
  if (best) { item.when = best.ts; item.whenKind = best.deadline ? 'deadline' : 'event'; item.hasTime = best.hasTime; }

  // Score.
  var hrs = item.when ? (item.when - now) / 3600e3 : null;
  if (item.kind === 'offer') item.score += 120;
  if (item.kind === 'list' && item.onList === 'on') item.score += 110;
  if (item.kind === 'list' && item.onList === '?') item.score += 35;
  if (item.kind === 'list' && item.onList === 'off') item.score -= 80;
  if (item.kind === 'waiting') item.score += toSign ? 85 : 70;
  if (item.kind === 'register') item.score += 30;
  if (item.kind === 'closed') item.score -= 60;
  if (item.kind === 'alert') item.score -= 40;
  if (hrs !== null) {
    if (hrs < 0) item.score -= 50;
    else if (hrs < 6) item.score += 70;
    else if (hrs < 24) item.score += 50;
    else if (hrs < 72) item.score += 25;
  }
  if (raw.unread) item.score += 5;
  if (isPlacementCell) item.score += 5;

  item.jobs = item.kind === 'alert' ? jobsFromAlert_(raw) : [];
  item.pay = (item.kind === 'register' || item.kind === 'drive') ? mailPay_(raw) : null;
  item.line = item.line || lineFor_(item, raw, now);
  return item;
}

/** One plain sentence per card, the way a person would say it. */
function lineFor_(item, raw, now) {
  var when = item.when ? whenText_(item.when, now, item.hasTime) : '';
  var t = (raw.subject + ' ' + raw.body);
  switch (item.kind) {
    case 'offer': return 'Looks like an offer. Open it.';
    case 'waiting': return /changes requested|requested changes/i.test(t) ? 'Review asks for changes before merge.' : docToSign_(raw) ? 'A document is waiting for your signature.' : 'Someone wrote to you directly.';
    case 'list':
      if (item.onList === 'on') return 'You\'re on this list' + (when ? '. Report ' + when + '.' : '.');
      if (item.onList === '?') return 'List is in a PDF I can\'t read. Check it yourself.';
      return 'You\'re not on this list.';
    case 'register':
      if (item.when && item.when < now) return 'Registration closed ' + when + '.';
      if (!when) return 'Registration is open.';
      return /^in /.test(when) ? 'Registration closes ' + when + '.' : 'Register by ' + when + '.';
    case 'drive': return when ? capital_(when) + '.' : '';
    default: return '';
  }
}

/* ==========================================================================
 * JOB FINDER
 * ========================================================================== */

/** Which site an alert came from, in the name you'd say out loud. */
function jobSource_(from) {
  var m = /(linkedin|glassdoor|naukri|indeed|jobleads|wellfound|angel|instahyre|internshala|unstop|cutshort)/i.exec(from || '');
  if (!m) return 'Job alert';
  var k = m[1].toLowerCase();
  return { linkedin: 'LinkedIn', glassdoor: 'Glassdoor', naukri: 'Naukri', indeed: 'Indeed', jobleads: 'JobLeads', wellfound: 'Wellfound',
           angel: 'Wellfound', instahyre: 'Instahyre', internshala: 'Internshala', unstop: 'Unstop', cutshort: 'Cutshort' }[k];
}

var TITLE_WORDS = /\b(engineer(ing)?|developer|analyst|consultant|associate|intern(ship)?|manager|specialist|scientist|office|strategy|product|trainee|executive|designer|architect|builder|officer|chief of staff|operations|programmer|sde|apprentice|professional|advisor|researcher|lead)\b/i;
var NOT_TITLE = /^(hi |hello|dear )|is hiring|hiring for|based on your|job alert|your job listings|see (all|more) jobs|similar jobs|create job alerts|want more|looking for something|you can edit|manage (your )?(job )?alerts|unsubscribe|this (e-?mail|message)|privacy|help:|learn (why|more)|easy apply|actively hiring|connections?$|apply with|view job|sent daily|^\d/i;
var PLACE = /^(remote|hybrid|on-?site|india|bengaluru|bangalore|mumbai|navi mumbai|pune|hyderabad|chennai|delhi|new delhi|gurgaon|gurugram|noida|kolkata|ahmedabad|kochi|coimbatore|mysore|mysuru|jaipur|chandigarh|indore|thiruvananthapuram|trivandrum|vizag|visakhapatnam|bhubaneswar|nagpur|greater [a-z]+|[a-z .]+, (karnataka|maharashtra|telangana|tamil nadu|india|haryana|uttar pradesh|kerala|west bengal|gujarat))\b/i;

/** One alert mail -> the jobs in it: [{role, org, loc, url, source}].
 *  Reads the two layouts alert mail uses: title / company / place
 *  (LinkedIn, Indeed) and company / title / place (Glassdoor, Naukri). */
function jobsFromAlert_(raw) {
  var source = jobSource_(raw.from);
  var rawLines = String(raw.body || '').split(/\r?\n/);
  var L = [];
  for (var i = 0; i < rawLines.length; i++) {
    var link = /(https?:\/\/[^\s)|>\]]+)/.exec(rawLines[i]);
    var t = jobLine_(rawLines[i]);
    if (t) L.push({ t: t, link: null });
    if (link && L.length) {
      var last = L[L.length - 1];
      if (!last.link && !/see (all|more)|unsubscribe|privacy|manage|settings|help|learn|create|edit/i.test(rawLines[i]) &&
          /view job|jobs\/view|job-listing|partner\/jobListing|\/viewjob|\/jobs\/\d/i.test(rawLines[i] + link[1])) last.link = link[1];
    }
  }
  var out = [], seen = {};
  function add(role, org, loc, url, pay) {
    var r = roleTidy_(role); role = r.role; if (!loc && r.loc) loc = r.loc;
    org = jobTidy_(org).replace(/\s+(private|pvt\.?)\s+lim(ited)?\.?$|\s+(ltd|llp|inc)\.?$/i, '');
    if (!role || !org || role.length > 90 || org.length > 60) return;
    var key = (role + '|' + org).toLowerCase();
    if (seen[key]) return;
    seen[key] = 1;
    out.push({ role: role, org: org, loc: loc ? locTidy_(loc) : '', url: url ? canonicalJobUrl_(url) : raw.url, direct: !!url, source: source, ts: raw.ts, pay: pay || '' });
  }
  for (var j = 0; j < L.length; j++) {
    var t0 = L[j].t;
    if (!TITLE_WORDS.test(t0) || NOT_TITLE.test(t0) || PLACE.test(t0) || t0.length > 90) continue;
    var n1 = L[j + 1] && L[j + 1].t, n2 = L[j + 2] && L[j + 2].t, p1 = L[j - 1] && L[j - 1].t;
    var url = null;
    for (var k = j; k < Math.min(L.length, j + 6); k++) {
      if (k > j + 1 && TITLE_WORDS.test(L[k].t) && !NOT_TITLE.test(L[k].t)) break;   // next job starts
      if (L[k].link) { url = L[k].link; break; }
    }
    var pay = '';
    for (var q = j + 1; q < Math.min(L.length, j + 6); q++) {
      if (TITLE_WORDS.test(L[q].t) && !NOT_TITLE.test(L[q].t)) break;
      if (PAY_HINT.test(L[q].t) && payOf_(L[q].t)) { pay = L[q].t; break; }
    }
    if (n1 && n2 && PLACE.test(n2) && !PLACE.test(n1) && !NOT_TITLE.test(n1) && !TITLE_WORDS.test(n1)) {
      add(t0, n1, n2.replace(/\s+(\d+[hd]|just posted|\d+ days? ago)$/i, ''), url, pay); j += 2;
    } else if (n1 && PLACE.test(n1) && p1 && !PLACE.test(p1) && !NOT_TITLE.test(p1) && !TITLE_WORDS.test(p1)) {
      add(t0, p1, n1.replace(/\s+(\d+[hd]|just posted|\d+ days? ago)$/i, ''), url, pay); j += 1;
    }
  }
  // The subject line names the top job even when the body is a picture.
  var subj = clean_(raw.subject), m;
  if ((m = /^you may be a fit for (.+?)[\u2019']s (.+?) role$/i.exec(subj))) add(m[2], m[1], '', null);
  else if ((m = /^(.+?) is hiring(?: for)?(?: an?)?:?\s+(.+?)(?: role)?$/i.exec(subj)) && TITLE_WORDS.test(m[2])) add(m[2], m[1], '', null);
  else if ((m = /^(.{3,80}?) (?:job )?at (.{2,60}?)(?: - \d+ company alumni)?(?: and \d+ more jobs?.*)?$/i.exec(subj))) {
    var city = /\bin ([A-Z][a-z]+) for you/.exec(subj);
    add(m[1], m[2], city ? city[1] : '', null);
  }
  return out;
}

/** A body line made readable: no links, no table bars, no ratings, no stray spaces. */
function jobLine_(s) {
  return clean_(String(s || '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(view job|see all jobs on linkedin|apply now)\s*:?\s*https?:\/\/\S+/ig, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\|/g, ' ')
    .replace(/\b\d(\.\d)?\s*★/g, '')
    .replace(/[★☆]/g, ''));
}
/** "Consultant - Tech Consulting - National - CNS - TC - Microsoft - Bangalore"
 *  -> role "Consultant – Tech Consulting – National", loc "Bengaluru". */
function roleTidy_(s) {
  var parts = jobTidy_(s).split(/\s+[-–|]\s+/), keep = [], loc = '';
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i].trim();
    if (!p) continue;
    if (i > 0 && PLACE.test(p) && p.length < 30) { loc = loc || p; continue; }
    if (i > 0 && /^[A-Z0-9&]{1,4}$/.test(p)) continue;        // internal codes like CNS, TC
    keep.push(p);
  }
  return { role: keep.slice(0, 3).join(' – '), loc: loc ? locTidy_(loc) : '' };
}
function locTidy_(s) {
  s = jobTidy_(s);
  if (/\bremote\b/i.test(s)) return 'Remote';
  s = s.split(',')[0].replace(/\s+(metropolitan region|area|urban)$/i, '').replace(/^bangalore$/i, 'Bengaluru').trim();
  return s;
}
function jobTidy_(s) { return clean_(s).replace(/\s*[-–_]\s*(mum|blr|hyd|pune|del)\s*$/i, '').replace(/\s+/g, ' ').trim(); }

/** Strips tracking from a job link so the button opens the plain posting. */
function canonicalJobUrl_(u) {
  var li = /linkedin\.com\/(?:comm\/)?jobs\/view\/(\d+)/i.exec(u);
  if (li) return 'https://www.linkedin.com/jobs/view/' + li[1] + '/';
  if (/glassdoor\./i.test(u)) return u.replace(/[?&](utm_[^=&]+|JAK|key|uvk|userValidationKey)=[^&]*/g, '').replace(/[?&]$/, '');
  return u.split('#')[0];
}

/** How well one job suits you: { score, why: ['Data', 'Remote', ...] }. */
function fitJob_(job) {
  var role = job.role, all = role + ' ' + job.org + ' ' + (job.loc || '');
  var keep = JOB_KEEP && JOB_KEEP.test(role);
  if (JOB_SKIP && JOB_SKIP.test(role) && !keep) return { score: 0, why: [] };
  var pay = payOf_(job.pay || '');
  if (pay && PAY_FLOOR_LPA && pay.lpa < PAY_FLOOR_LPA) return { score: 0, why: [], pay: pay, belowFloor: true };
  var best = null;
  for (var i = 0; i < JOB_TRACKS.length; i++) if (JOB_TRACKS[i].re.test(role) && (!best || JOB_TRACKS[i].pts > best.pts)) best = JOB_TRACKS[i];
  if (!best) return { score: 0, why: [] };
  var score = best.pts, why = [best.why];
  for (var b = 0; b < JOB_BONUS.length; b++) {
    var x = JOB_BONUS[b], hay = x.on === 'loc' ? (job.loc || '') : x.on === 'role' ? role : all;
    if (x.re.test(hay)) { score += x.pts; why.push(x.why); }
  }
  if (/\bintern(ship)?\b/i.test(role)) { score -= 1; why.push('Internship'); }
  if (job.source === 'Careers page') { score += 1; }
  if (pay) score += 1;
  if (job.exp && /fresher|0–/i.test(job.exp)) { score += 1; if (why.indexOf('Entry level') < 0) why.push('Entry level'); }
  return { score: score, pts: best.pts, why: why.slice(0, 3), pay: pay };
}

/** Reads pay out of text like "₹18-24 LPA", "₹10L/yr - ₹15L/yr", "12 lakhs per
 *  annum", "INR 15,00,000", "stipend ₹40,000/month" or "$90K/yr". Returns the
 *  top of the range in lakhs a year, and a short label, or null if none. */
function payOf_(text) {
  var t = clean_(String(text || '')).replace(/\u20b9/g, '₹');
  if (!t) return null;
  var USD_INR = 85, m, lo, hi, per;
  // Lakhs: "18-24 LPA", "₹10L - ₹15L", "12 lakhs per annum"
  if ((m = /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:l|lpa|lakhs?)?\s*(?:\/\s*yr)?\s*(?:-|–|to)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(lpa|l\b|lakhs?)/i.exec(t)) ||
      (m = /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(lpa|lakhs?\s*(?:per annum|p\.?\s*a\.?|a year|\/\s*(?:yr|year|annum)))/i.exec(t)) ||
      (m = /₹\s*(\d+(?:\.\d+)?)\s*(l)\b/i.exec(t))) {
    lo = parseFloat(m[1]); hi = m[3] ? parseFloat(m[2]) : (/^\d/.test(m[2] || '') ? parseFloat(m[2]) : lo);
    if (!(hi >= lo)) hi = lo;
    return { lpa: hi, label: '₹' + fmtL_(lo) + (hi > lo ? '–' + fmtL_(hi) : '') + ' LPA' };
  }
  // Rupees: "₹15,00,000", "INR 1200000 - 1800000 /year", "₹40,000/month", "stipend 45k"
  if ((m = /(?:₹|rs\.?|inr|stipend:?)\s*([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:(?:-|–|to)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?)?\s*(?:\/|per|a)?\s*(month|mo|year|yr|annum)?/i.exec(t))) {
    lo = parseFloat(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1);
    hi = m[3] ? parseFloat(m[3].replace(/,/g, '')) * (m[4] || m[2] ? 1000 : 1) : lo;
    if (!lo || (!m[5] && hi < 5000)) return null;
    per = m[5] ? (/^mo/i.test(m[5]) ? 'month' : 'year') : (hi < 200000 ? 'month' : 'year');
    var yearHi = per === 'month' ? hi * 12 : hi;
    var label = per === 'month' ? '₹' + fmtK_(lo) + (hi > lo ? '–' + fmtK_(hi) : '') + ' a month' : '₹' + fmtL_(lo / 1e5) + (hi > lo ? '–' + fmtL_(hi / 1e5) : '') + ' LPA';
    return { lpa: yearHi / 1e5, label: label };
  }
  // Dollars: "$90K/yr", "$60,000 - $80,000"
  if ((m = /\$\s*([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:(?:-|–|to)\s*\$?\s*([\d,]+(?:\.\d+)?)\s*(k)?)?\s*(?:\/|per|a)?\s*(hour|hr|month|mo|year|yr)?/i.exec(t))) {
    lo = parseFloat(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1);
    hi = m[3] ? parseFloat(m[3].replace(/,/g, '')) * (m[4] || m[2] ? 1000 : 1) : lo;
    var mult = /^h/i.test(m[5] || '') ? 2000 : /^mo/i.test(m[5] || '') ? 12 : 1;
    if (!lo) return null;
    return { lpa: hi * mult * USD_INR / 1e5, label: '$' + fmtK_(lo) + (hi > lo ? '–' + fmtK_(hi) : '') + (mult === 2000 ? ' an hour' : mult === 12 ? ' a month' : ' a year') };
  }
  return null;
}
function fmtL_(n) { return String(Math.round(n * 10) / 10); }
function fmtK_(n) { return n >= 1000 ? (Math.round(n / 100) / 10) + 'K' : String(n); }

/** Jobs from your watchlist's own career pages. Cached for a few hours. */
function careerJobs_(props, now) {
  if (!WATCHLIST.length) return [];
  var cached = readJson_(props, P.career, null);
  if (cached && now - cached.at < WATCH_EVERY_HOURS * 3600e3) { return careerOut_(cached.jobs, cached); }
  var reqs = WATCHLIST.map(function (w) {
    var b = encodeURIComponent(w.board);
    var url = w.ats === 'greenhouse' ? 'https://boards-api.greenhouse.io/v1/boards/' + b + '/jobs?content=true'
            : w.ats === 'lever' ? 'https://api.lever.co/v0/postings/' + b + '?mode=json'
            : w.ats === 'workable' ? 'https://apply.workable.com/api/v1/widget/accounts/' + b + '?details=true'
            : 'https://api.ashbyhq.com/posting-api/job-board/' + b + '?includeCompensation=true';
    return { url: url, muteHttpExceptions: true };
  });
  var res = [];
  for (var k = 0; k < reqs.length; k += 20) {   // a few boards at a time keeps each run well inside Google's limits
    var part = reqs.slice(k, k + 20);
    try { res = res.concat(UrlFetchApp.fetchAll(part)); }
    catch (e) {   // one address that can't be reached fails the whole group, so ask each one alone
      console.warn('Iris: asking ' + part.length + ' career pages one by one: ' + e);
      res = res.concat(part.map(function (r) { try { return UrlFetchApp.fetch(r.url, { muteHttpExceptions: true }); } catch (e2) { return null; } }));
    }
  }
  var jobs = [], st = { total: 0, far: 0, exp: 0, boards: 0 };
  for (var i = 0; i < res.length; i++) {
    if (!res[i] || res[i].getResponseCode() !== 200) { console.warn('Iris: no job board for ' + WATCHLIST[i].name); continue; }
    var data; try { data = JSON.parse(res[i].getContentText()); } catch (e) { continue; }
    var w = WATCHLIST[i], list = w.ats === 'lever' ? data : (data.jobs || []);
    if (!list.length) continue;
    st.boards++;
    list.forEach(function (p) {
      var role = clean_(p.title || p.text || '');
      var locRaw = (p.location && (p.location.name || p.location)) || (p.categories && p.categories.location) ||
                   [p.city, p.state, p.country].filter(Boolean).join(', ') || (p.telecommuting || p.isRemote ? 'Remote' : '');
      var loc = locTidy_(clean_(String(locRaw)));
      var url = p.absolute_url || p.hostedUrl || p.jobUrl || p.url || p.shortlink || '';
      var ts = Date.parse(p.updated_at || p.publishedAt || p.published_on || '') || p.createdAt || now;
      var sr = p.salaryRange, pay = '';
      if (sr && sr.max) pay = (sr.currency === 'USD' ? '$' : '₹') + sr.min + ' - ' + sr.max + (/month/i.test(sr.interval || '') ? ' a month' : ' a year');
      else if (p.compensation && p.compensation.compensationTierSummary) pay = p.compensation.compensationTierSummary;
      var desc = p.descriptionPlain || p.description || p.content || '';
      if (p.lists) desc += ' ' + p.lists.map(function (l) { return (l.text || '') + ' ' + (l.content || ''); }).join(' ');
      desc = plainText_(desc);
      if (!pay) { var m = mailPay_({ subject: '', body: desc }); if (m) pay = m.label; }
      if (!role || !/^https:\/\//.test(url)) return;
      st.total++;
      if (!placeOk_(String(locRaw))) { st.far++; return; }
      var exp = expOf_(desc);
      if (exp && exp.min > EXP_MAX_MIN_YEARS) { st.exp++; return; }
      jobs.push({ role: role, org: w.name, loc: loc, url: url, direct: true, source: 'Careers page', ts: ts, pay: clean_(pay), exp: exp ? exp.label : '' });
    });
  }
  jobs = jobs.map(function (j) { return { j: j, f: fitJob_(j) }; })
    .filter(function (x) { return x.f.score >= JOB_MIN_SCORE; })
    .sort(function (a, b) { return b.f.score - a.f.score || b.j.ts - a.j.ts; })
    .slice(0, 25).map(function (x) { return x.j; });
  if (!st.boards && cached) { console.error('Iris: no career page answered, keeping the last list'); return careerOut_(cached.jobs, cached); }
  while (jobs.length && JSON.stringify(jobs).length > 8500) jobs.pop();   // Google stores at most 9 KB here
  console.log('Iris: career pages refreshed, ' + st.boards + ' of ' + WATCHLIST.length + ' answered, ' + st.total + ' jobs listed');
  var keep = { at: now, jobs: jobs, total: st.total, far: st.far, exp: st.exp, boards: st.boards };
  props.setProperty(P.career, JSON.stringify(keep));
  return careerOut_(jobs, keep);
}
function careerOut_(jobs, meta) {
  jobs.total = meta.total || jobs.length; jobs.far = meta.far || 0; jobs.expDropped = meta.exp || 0;
  jobs.boards = meta.boards || 0; jobs.watched = WATCHLIST.length;
  return jobs;
}
// Is this somewhere you could work? HOME always is, LOC_FAR never is.
function placeOk_(loc) {
  loc = String(loc || '');
  if (!loc.trim() || (HOME && HOME.test(loc))) return true;
  if (LOC_FAR && LOC_FAR.test(loc)) return false;
  return !LOC_OK || LOC_OK.test(loc);
}
// Reads how much experience a job asks for. "Fresher", "0-2 years", "1+ years", "3 to 5 yrs".
function expOf_(t) {
  t = String(t || '');
  if (/\b(freshers?|new grads?|recent graduates?|no (prior )?experience (is )?required|0\s*(-|–|to)\s*[12]\s*(yrs?|years?)|202[67] (batch|graduates?|pass[- ]?outs?))\b/i.test(t)) return { min: 0, label: 'Fresher OK' };
  var best = null, re = /(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*(\d{1,2})\s*)?\+?\s*(?:yrs?|years?)(?:'|’)?\s*(?:of\s+)?(?:[a-z/&,\- ]{0,40}?)?\b(experience|exp\b|work)/gi, m;
  while ((m = re.exec(t))) {
    var lo = +m[1], hi = m[2] ? +m[2] : null;
    if (lo > 20) continue;
    if (!best || lo < best.min) best = { min: lo, max: hi };
  }
  var m2 = /experience\s*(?:required)?\s*[:\-–]\s*(\d{1,2})\s*\+?\s*(?:yrs?|years?)/i.exec(t);
  if (m2 && (!best || +m2[1] < best.min)) best = { min: +m2[1], max: null };
  if (!best) return null;
  return { min: best.min, label: best.min === 0 ? (best.max ? '0–' + best.max + ' yrs' : 'Fresher OK') : best.min + (best.max ? '–' + best.max : '+') + ' yrs' };
}
function plainText_(h) {
  return String(h || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Everything -> the snapshot the page and the pings read. */
function composeBrief_(raws, now, careerJobs) {
  var items = [];
  for (var i = 0; i < raws.length; i++) items.push(analyze_(raws[i], now));
  items.sort(function (a, b) { return b.score - a.score || b.ts - a.ts; });

  // A document you've signed no longer needs you. Only a "completed" mail for that same document, sent after the request, clears it.
  var done = raws.map(function (r) { return { key: docDone_(r), ts: r.ts }; }).filter(function (d) { return d.key; });
  items = items.filter(function (x) { return !(docToSign_(x) && done.some(function (d) { return d.ts >= x.ts && (' ' + docKey_(x.subject) + ' ').indexOf(' ' + d.key + ' ') >= 0; })); });

  var needs = [], upcoming = [], lists = [], found = (careerJobs || []).slice(), closed = [], lowPay = [], alertsRead = 0, alertSenders = {};
  for (var k = 0; k < items.length; k++) {
    var it = items[k];
    var soon = it.when && it.when > now && it.when < now + 7 * 86400e3;
    if (it.kind === 'alert') {
      alertsRead++; alertSenders[jobSource_(it.from)] = 1;
      found = found.concat(it.jobs);
      continue;
    }
    if (it.pay && it.pay.lpa < PAY_FLOOR_LPA && !(it.when && it.when < now)) { lowPay.push({ org: trunc_(it.org, 40), pay: it.pay.label, url: it.url }); continue; }
    if (it.kind === 'list') lists.push(slim_(it));
    if (it.kind === 'closed' || (it.kind === 'register' && it.when && it.when < now)) { closed.push(slim_(it)); continue; }
    if (it.score >= 60 && needs.length < 5) needs.push(slim_(it));
    else if (soon && !it.auto && !(it.kind === 'list' && it.onList === 'off')) upcoming.push(slim_(it));
  }
  upcoming.sort(function (a, b) { return a.when - b.when; });

  // Every job scored against what suits you; the same job from two sites counts once.
  // Career pages hand over only the jobs that fit, so count the rest they listed too.
  var seen = {}, jobs = [], under = 0, scanned = careerJobs && careerJobs.total ? careerJobs.total - careerJobs.length : 0;
  found.forEach(function (j) {
    var key = (j.role + '|' + String(j.org).replace(/\(.*?\)/g, '')).toLowerCase().replace(/[^a-z0-9|]/g, '');
    if (seen[key]) { if (j.direct && !seen[key].direct) { seen[key].url = j.url; seen[key].direct = true; seen[key].source = j.source; } return; }
    scanned++;
    var f = fitJob_(j);
    if (f.belowFloor) under++;
    var rec = { role: trunc_(j.role, 70), org: trunc_(j.org, 40), loc: trunc_(j.loc || '', 30), url: j.url, direct: !!j.direct, source: j.source, ts: j.ts, score: f.score, pts: f.pts, why: f.why, pay: f.pay ? f.pay.label : '', exp: j.exp || '' };
    seen[key] = rec;
    if (f.score >= JOB_MIN_SCORE) jobs.push(rec);
  });
  jobs.sort(function (a, b) { return b.score - a.score || b.pts - a.pts || b.ts - a.ts; });

  var brief = {
    needs: needs,
    upcoming: upcoming.slice(0, 6),
    lists: lists.slice(0, 8),
    jobs: jobs.slice(0, JOB_SHOW),
    closed: closed.slice(0, 4),
    lowPay: lowPay.slice(0, 6),
    stats: {
      read: raws.length,
      alerts: alertsRead,
      alertSources: Object.keys(alertSenders).length,
      sources: Object.keys(alertSenders).concat(careerJobs && careerJobs.length ? ['company career pages'] : []),
      jobsScanned: scanned,
      jobsFit: jobs.length,
      jobsUnderFloor: under,
      jobsTooSenior: careerJobs && careerJobs.expDropped || 0,
      jobsFar: careerJobs && careerJobs.far || 0,
      companies: careerJobs && careerJobs.watched || 0,
      listsOn: lists.filter(function (l) { return l.onList === 'on'; }).length,
      listsOff: lists.filter(function (l) { return l.onList === 'off'; }).length
    }
  };
  brief.headline = headline_(brief, now);
  return brief;
}

function slim_(it) {
  return { id: it.id, url: it.url, org: it.org, subject: trunc_(it.subject, 110), kind: it.kind,
           line: it.line, when: it.when, whenKind: it.whenKind, hasTime: it.hasTime,
           onList: it.onList, unread: it.unread, ts: it.ts, score: it.score };
}

/** The sentence at the top. Says what matters, then what it skipped. */
function headline_(b, now) {
  var parts = [];
  var urgent = b.needs.filter(function (n) { return n.when && n.when > now && n.when - now < 24 * 3600e3; });
  if (b.needs.length === 0) parts.push('Nothing needs you this morning.');
  else if (b.needs.length === 1) parts.push('One thing needs you today.');
  else parts.push(b.needs.length + ' things need you today' + (urgent.length ? ', ' + urgent.length + ' before tomorrow.' : '.'));
  if (b.lists.length) {
    parts.push(b.stats.listsOn
      ? 'You made ' + b.stats.listsOn + ' of ' + b.lists.length + ' shortlists.'
      : b.lists.length + ' shortlist' + (b.lists.length > 1 ? 's' : '') + ' came in and you\'re not on ' + (b.lists.length > 1 ? 'them' : 'it') + ', so I folded them away.');
  }
  if (b.jobs.length) parts.push(b.stats.jobsFit + ' of the ' + b.stats.jobsScanned + ' jobs I checked suit you. Best fit: ' + b.jobs[0].role + ' at ' + b.jobs[0].org + '.');
  else if (b.stats.jobsScanned) parts.push('None of the ' + b.stats.jobsScanned + ' jobs I checked suit you today.');
  return parts.join(' ');
}


/* ==========================================================================
 * PART 3 - letters to yourself (a short Gmail to your own address)
 * ========================================================================== */

var PING_MAX_PER_RUN = 3;          // never more than 3 pings an hour
var PING_TIME_BUDGET_MS = 270000;  // stop pinging 4.5 min into a run (Google stops scripts at 6)

function sendPingsFor_(brief, now) {
  var props = PropertiesService.getUserProperties();
  var sent = readJson_(props, P.pinged, {});
  var all = brief.needs.concat(brief.upcoming, brief.lists);
  var plans = all.map(function (it) { return pingPlan_(it, now); }).concat(jobPings_(brief.jobs));
  var count = 0;
  for (var i = 0; i < plans.length; i++) {
    var plan = plans[i];
    if (!plan || sent[plan.key]) continue;
    if (inQuietHours_(now) && plan.priority < 5) continue;
    if (count >= PING_MAX_PER_RUN || Date.now() - now > PING_TIME_BUDGET_MS) break;
    var r = pingMail_(plan);
    if (r === 'ok') { sent[plan.key] = now; count++; }
    else break;   // try the rest next hour
  }
  props.setProperty(P.pinged, JSON.stringify(pruneMap_(sent, 200)));
}

/** Which ping, if any, an item deserves right now. Keys make each ping fire once. */
function pingPlan_(it, now) {
  var hrs = it.when ? (it.when - now) / 3600e3 : null;
  if (it.kind === 'offer') return { key: 'offer:' + it.id, priority: 5, title: 'Offer from ' + it.org, message: it.subject, click: it.url,
    letter: { kind: 'offer', title: ME.name ? ME.name + ', this looks like an offer.' : 'This looks like an offer.', sign: 'fingers', button: 'Read the offer',
      paras: [ltBold_(it.org) + ' sent you something that reads like an offer.', quoted_(subj_(it)), 'Open it before anything else in your inbox.'] } };
  if (it.kind === 'list' && it.onList === 'on') {
    var ahead = it.when && it.when > now;
    return { key: 'on:' + it.id, priority: 5, title: 'You\'re on the ' + it.org + ' shortlist',
      message: ahead ? (it.whenKind === 'deadline' ? 'The deadline in it is ' : 'Report ') + absWhen_(it.when, now, it.hasTime) + '.' : 'Your details are on their list.', click: it.url,
      letter: { kind: 'list', title: 'You\'re on the list.', sign: 'well', button: 'Open the mail',
        paras: [ltBold_(it.org) + ' put you on their shortlist' + hey_() + '.' + (ahead ? (it.whenKind === 'deadline' ? ' The deadline in it is ' : ' Report ') + ltMark_(absWhen_(it.when, now, it.hasTime)) + '.' : ''), quoted_(subj_(it)), 'I found your details on the list they sent.'] } };
  }
  if (it.whenKind === 'deadline' && hrs !== null && hrs > 0 && hrs <= 24) {
    var at = absWhen_(it.when, now, it.hasTime), today = startOfDay_(it.when) === startOfDay_(now), n = Math.max(1, Math.round(hrs));
    var says = it.kind === 'register' ? ltBold_(it.org) + ' stops taking registrations ' + ltMark_(at) + '.' : 'The deadline from ' + ltBold_(it.org) + ' is ' + ltMark_(at) + '.';
    if (hrs <= 3) return { key: 'd3:' + it.id, priority: 5, title: it.org + ' closes ' + (it.hasTime ? 'in ' + n + 'h' : 'today'), message: it.subject, click: it.url,
      letter: { kind: 'd3', title: !it.hasTime ? 'This one closes today.' : hrs < 1 ? 'Less than an hour left.' : capital_(numWord_(n)) + (n === 1 ? ' hour left.' : ' hours left.'), sign: 'quick', button: 'Open the mail',
        paras: [says, quoted_(subj_(it)), 'I would do this one before anything else.'] } };
    return { key: 'd24:' + it.id, priority: 4, title: it.org + ' closes ' + at, message: it.subject, click: it.url,
      letter: { kind: 'd24', title: 'This one closes ' + (today ? 'today.' : 'tomorrow.'), sign: today ? 'quick' : 'tonight', button: 'Open the mail', paras: [says, quoted_(subj_(it))] } };
  }
  return null;
}
function quoted_(subject) { return '<span style="color:#52627a;font-style:italic">\u201c' + ltEsc_(subject) + '\u201d</span>'; }

/** Morning. One ping that tells you whether to open the brief at all. */
function morningPing() {
  var b = loadSnapshot_();
  if (!b) return;
  pingMail_(morningPlan_(b, pageUrl_()));
}

/** The morning ping's words. Pure, so it can be previewed. */
/** A heads-up for a job that suits you very well, at most two a run. */
function jobPings_(jobs) {
  return (jobs || []).filter(function (j) { return j.score >= JOB_PING_SCORE; }).slice(0, 2).map(function (j) {
    var by = j.org + (j.loc ? ', ' + j.loc : '');
    return { key: 'job:' + (j.role + '|' + j.org).toLowerCase(), priority: 3,
             title: 'Job that fits: ' + j.role, message: by + '. ' + (j.pay || 'Pay not listed') + (j.exp ? ', ' + j.exp : '') + '.', click: j.url,
             letter: { kind: 'job', title: 'I found one you should see.', sign: 'look', button: j.direct ? 'See the job' : 'Open the mail',
               paras: [ltBold_(j.role) + ' at ' + ltEsc_(by) + '.',
                 (j.pay ? 'It pays ' + ltMark_(j.pay) : 'They don\'t list the pay') + (j.exp ? (/fresher/i.test(j.exp) ? ' and they take freshers.' : ' and they ask for ' + ltEsc_(j.exp) + '.') : '.'),
                 j.why && j.why.length ? 'Why it fits: ' + ltEsc_(j.why.join(', ')) + '.' : ''].filter(String) } };
  });
}

function morningPlan_(b, url, now) {
  now = now || Date.now();
  var n = b.needs.length, best = b.jobs && b.jobs[0];
  var enclosed = best ? { label: 'Enclosed, one job', name: best.role, url: best.url, line: best.org + (best.loc ? ', ' + best.loc : '') + '. ' + (best.pay || 'Pay not listed') } : null;
  if (!n) {
    var next = nextUp_(b, now);
    return { title: 'All clear today', message: 'Nothing needs you.' + (next ? ' Next up is ' + next.org + ', ' + absWhen_(next.when, now, next.hasTime) + '.' : ' Enjoy the quiet.'), priority: 2, click: url,
      letter: { kind: 'clear', title: 'Nothing needs you today.', sign: 'quiet', button: 'Read the whole letter', enclosed: enclosed,
        paras: [next ? 'The next date is ' + ltBold_(next.org) + ', ' + ltMark_(absWhen_(next.when, now, next.hasTime)) + '.' : 'Nothing is due this week either.'] } };
  }
  var first = firstUp_(b, now), rest = restInOrder_(b, first, now);
  var hurry = first.whenKind === 'deadline' && first.when > now && first.when - now < 24 * 3600e3;
  return {
    title: n + (n === 1 ? ' thing needs you today' : ' things need you today'),
    message: [first].concat(rest).map(function (x) { return x.org + ': ' + x.line; }).join('\n') + (best ? '\nBest job: ' + best.role + ' at ' + best.org : ''),
    preview: first.org + (hurry ? ' closes ' + absWhen_(first.when, now, first.hasTime) : '') + (rest.length ? ', then ' + listJoin_(rest.map(function (x) { return x.org; }).filter(function (o, k, a) { return o !== first.org && a.indexOf(o) === k; })) : '') + '.',
    priority: 3, click: url,
    letter: { kind: 'iris', title: capital_(numWord_(n)) + (n === 1 ? ' thing needs you today.' : ' things need you today.'), sign: 'go', button: 'Read the whole letter', enclosed: enclosed,
      paras: [n === 1 ? 'It\'s ' + ltMark_(first.org) + hey_() + '.' : 'Do ' + ltMark_(first.org) + ' first' + hey_() + '.' + (hurry ? ' It closes ' + ltEsc_(absWhen_(first.when, now, first.hasTime)) + '.' : '')],
      rows: [first].concat(rest).map(function (x) {
        var left = x.when && x.when > now ? x.when - now : null;
        return { when: left === null ? { offer: 'Offer', list: 'Shortlist', waiting: 'Reply', register: 'Open now' }[x.kind] || 'New' : left < 6 * 3600e3 && x.hasTime ? leftText_(left) + ' left' : capital_(absWhen_(x.when, now, x.hasTime, true)),
                 hot: left !== null && left < 6 * 3600e3, name: x.org, url: x.url, line: rowLine_(x, now) };
      }) }
  };
}
/** The one to do first: the nearest date inside a day, else the top of the list. */
function firstUp_(b, now) {
  var soon = b.needs.filter(function (x) { return x.whenKind === 'deadline' && x.when > now && x.when - now < 24 * 3600e3; }).sort(function (a, c) { return a.when - c.when; });
  return soon[0] || b.needs[0];
}
/** The others: offers, then by date, then the ones with no date. */
function restInOrder_(b, first, now) {
  function rank(x) { return x.kind === 'offer' ? 0 : x.when && x.when > now ? x.when : Infinity; }
  return b.needs.filter(function (x) { return x !== first; }).sort(function (a, c) { var p = rank(a), q = rank(c); return p === q ? c.score - a.score : p - q; });
}
/** A subject without the company name repeated in front. */
function subj_(x) {
  var s = String(x.subject || ''), o = String(x.org || '');
  if (o && s.toLowerCase().indexOf(o.toLowerCase()) === 0) { var rest = s.slice(o.length).match(/^\s*[|:\u2013-]\s*(.{4,})$/); if (rest) return capital_(rest[1]); }
  return s;
}
function nextUp_(b, now) { return (b.upcoming || []).filter(function (u) { return u.when > now; })[0] || null; }
/** The line under a name in the morning letter. */
function rowLine_(x, now) {
  if (x.kind === 'offer') return 'This looks like an offer';
  if (x.kind === 'list') return x.onList === 'on' ? 'You\'re on their shortlist' : 'Their list is a PDF I can\'t read';
  if (x.kind === 'register') return x.when && x.when > now ? 'Registration closes ' + absWhen_(x.when, now, x.hasTime) : 'Registration is open';
  if (x.kind === 'waiting') return /asks for changes/.test(x.line) ? 'A review asks for changes' : /signature/.test(x.line) ? 'A document is waiting for your signature' : 'They wrote to you directly';
  return subj_(x);
}

var PING_MARK = 'Sent by Iris, your internship radar';

/** A ping is a short letter to yourself. Gmail on your phone notifies for it.
 *  If the letter can't be drawn, the plain words still go. Returns 'ok' or 'fail'. */
function pingMail_(plan) {
  try {
    var now = new Date(), text = (plan.message || '') + (plan.click ? '\n\nOpen: ' + plan.click : '') + '\n\n' + PING_MARK, opts = { name: 'Iris' };
    try {
      var l = plan.letter;
      var m = letterMail_({ kind: l.kind, title: l.title, paras: l.paras, rows: l.rows, enclosed: l.enclosed, sign: l.sign,
        button: { label: l.button, url: plan.click }, preview: plan.preview || plan.message, date: fmt_(now, 'EEEE d MMMM'), time: fmt_(now, 'h:mm a'), mark: PING_MARK });
      opts.htmlBody = m.html; opts.inlineImages = m.inlineImages;
    } catch (e) { console.error('Iris: letter not drawn, sending plain words: ' + e); }
    GmailApp.sendEmail(getAccountEmail_(), plan.title, text, opts);
    return 'ok';
  } catch (e) {
    console.error('Iris: ping failed: ' + e);
    return 'fail';
  }
}

/** Old pings leave your inbox after a day, so they don't pile up. */
function tidyPings_() {
  try {
    GmailApp.search('"sent by iris" in:inbox older_than:1d', 0, 50).forEach(function (t) { t.moveToArchive(); });
  } catch (e) { console.error('Iris: tidy failed: ' + e); }
}

/** Run once to check pings work. Sends one test letter to you. */
function setupPings() {
  var r = pingMail_({ title: 'Iris is connected', message: 'Letters from your internship radar will land here.', click: pageUrl_(),
    letter: { kind: 'test', title: 'Your letters will arrive here.', sign: 'talk', button: 'Open Iris',
      paras: ['One every morning at ' + clock_(MORNING_HOUR) + ', and a short note in between when something can\'t wait.', 'I keep quiet between ' + clock_(QUIET_FROM) + ' and ' + clock_(QUIET_TO) + ', unless it\'s urgent.'] } });
  console.log('Iris: test ping ' + (r === 'ok' ? 'sent' : 'did not go through'));
}

/** Sends you this morning's letter again, marked as a test. Changes nothing else. */
function sendTestLetter() {
  var b = loadSnapshot_();
  if (!b) { console.log('Iris: no brief saved yet. Run buildBrief first.'); return; }
  var plan = morningPlan_(b, pageUrl_());
  plan.title = 'Test: ' + plan.title;
  console.log('Iris: test letter ' + (pingMail_(plan) === 'ok' ? 'sent' : 'did not go through'));
}

function inQuietHours_(now) {
  var h = new Date(now + tzMs_(now)).getUTCHours();
  return h >= QUIET_FROM || h < QUIET_TO;
}


/* ==========================================================================
 * PART 4 - doGet(): the page. Reads the snapshot only.
 * ========================================================================== */

function doGet() {
  var b = loadSnapshot_();
  var meta = readJson_(PropertiesService.getUserProperties(), P.meta, null);
  var html = (b && meta) ? letterPage_(pageView_(b, meta, Date.now())) : letterFirst_();
  return HtmlService.createHtmlOutput(html)
    .setTitle('Iris')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

/** ", Name" when Config.gs has one. */
function hey_() { return ME.name ? ', ' + ltEsc_(ME.name) : ''; }

/** The snapshot, put into the words of a letter. Letter.gs draws it. */
function pageView_(b, meta, now) {
  var built = new Date(meta.builtAt), n = b.needs.length, quiet = !n;
  var stale = now - meta.builtAt > STALE_AFTER_HOURS * 3600e3;
  var v = {
    day: fmt_(built, 'EEEE'), date: fmt_(built, 'd MMMM'), stampDate: fmt_(built, 'd MMM').toUpperCase(),
    note: stale ? 'Last written ' + relTime_(meta.builtAt, now) : 'Written at ' + fmt_(built, 'h:mm a'),
    quiet: quiet, sign: quiet ? 'quiet' : 'go',
    title: quiet ? 'Nothing needs you today' + hey_() + '.' : 'Good ' + partOfDay_(now) + hey_() + '. ' + capital_(numWord_(n)) + (n === 1 ? ' thing needs you today.' : ' things need you today.')
  };

  if (quiet) {
    var next = nextUp_(b, now);
    v.say = ['Nothing in your inbox is waiting on you.', next ? 'The next date is ' + ltLink_(next.org, next.url) + ', ' + ltEsc_(absWhen_(next.when, now, next.hasTime)) + '.' : 'Nothing is due this week either.'];
  } else {
    var first = firstUp_(b, now);
    v.paras = [first].concat(restInOrder_(b, first, now)).map(function (x, i) { return needPara_(x, i, now); });
  }

  var ahead = b.upcoming.filter(function (u) { return startOfDay_(u.when) >= startOfDay_(now); });
  if (ahead.length) {
    var day0 = startOfDay_(now), days = [], span = 7;
    ahead.forEach(function (u) { span = Math.max(span, Math.round((startOfDay_(u.when) - day0) / 86400e3) + 1); });
    for (var i = 0; i < Math.min(span, 8); i++) {
      var noon = new Date(now + i * 86400e3);
      days.push({ dow: fmt_(noon, 'EEE'), d: fmt_(noon, 'd'), items: ahead.filter(function (u) { return Math.round((startOfDay_(u.when) - day0) / 86400e3) === i; }).map(function (u) {
        return { name: u.org, url: u.url, note: (u.whenKind === 'deadline' ? 'deadline' : 'drive') + (u.hasTime ? ', ' + fmt_(new Date(u.when), 'h:mm a') : '') }; }) });
    }
    v.week = { title: 'Coming up', days: days };
  }

  if (b.lists.length) v.slip = { title: 'Shortlists I checked', note: 'I read each list, attachments included, for your name and number.',
    rows: b.lists.map(function (l) { return { name: l.org, url: l.url, state: l.onList || 'off', mark: l.onList === 'on' ? 'You\'re on it' : l.onList === '?' ? 'Check the PDF' : 'Not on it' }; }) };

  var low = (b.lowPay || []).map(function (x) { return x.org + ' (' + x.pay + ')'; });
  if (b.jobs.length || low.length) {
    var top = b.jobs.slice(0, 5), more = b.jobs.slice(5);
    v.ads = {
      title: !top.length ? 'No jobs worth cutting out today' : top.length === 1 ? 'One job I cut out for you' : capital_(numWord_(top.length)) + ' jobs I cut out for you',
      note: 'I went through ' + b.stats.jobsScanned + ' from ' + listJoin_(b.stats.sources) + (b.stats.companies ? ' (' + b.stats.companies + ' companies watched)' : '') + ', and ' + b.stats.jobsFit + (b.stats.jobsFit === 1 ? ' fits' : ' fit') + ' the roles you want.' + (top.length > 1 ? ' The first is the one I\'d open.' : ''),
      items: top.map(function (j) { return { title: j.role, by: j.org + (j.loc ? ', ' + j.loc : ''), strong: j.pay || 'Pay not listed', rest: [j.exp].concat(j.why).filter(function (x, k, a) { return x && x !== j.loc && a.indexOf(x) === k; }).join(', '), label: jobLabel_(j), url: j.url }; }),
      moreTitle: 'Also worth a look',
      more: more.map(function (j) { return { title: j.role, by: j.org + (j.loc ? ', ' + j.loc : ''), note: j.pay || 'Pay not listed', url: j.url }; }),
      foot: (PAY_FLOOR_LPA ? 'Pay floor \u20b9' + PAY_FLOOR_LPA + ' LPA.' : '') +
        (b.stats.jobsUnderFloor ? ' ' + b.stats.jobsUnderFloor + ' paid less and were left out.' : '') +
        (b.stats.jobsTooSenior ? ' ' + b.stats.jobsTooSenior + ' asked for more than ' + EXP_MAX_MIN_YEARS + ' years, left out.' : '') +
        (b.stats.jobsFar ? ' ' + b.stats.jobsFar + ' were too far away, left out.' : '') +
        (low.length ? ' Campus drives under it, left out: ' + listJoin_(low) + '.' : '')
    };
  }

  if (b.closed.length) v.ps = [b.closed.length === 1 ? 'One has closed.' : capital_(numWord_(b.closed.length)) + ' have closed.'].concat(b.closed.map(function (c) { return ltLink_(c.org, c.url) + ': ' + ltEsc_(c.line.charAt(0).toLowerCase() + c.line.slice(1)); }));
  v.foot = ['Iris read ' + b.stats.read + ' threads.'];
  return v;
}

/** One thing that needs you, as a sentence and a note in red pencil. */
function needPara_(x, i, now) {
  var org = ltLink_(x.org, x.url), ahead = x.when && x.when > now, at = ahead ? absWhen_(x.when, now, x.hasTime) : '', hrs = ahead ? (x.when - now) / 3600e3 : null;
  var hot = hrs !== null && hrs < 24 && x.whenKind === 'deadline', html, pen;
  if (x.kind === 'offer') { html = org + ' sent something that ' + ltCircle_('looks like an offer', '.') + ' Open it before anything else.'; pen = 'open this first!'; }
  else if (x.kind === 'list' && x.onList === 'on') { html = 'Good news from ' + org + ': ' + ltCircle_('you\'re on their shortlist', '.') + (ahead ? (x.whenKind === 'deadline' ? ' The deadline in it is ' : ' Report ') + ltEsc_(at) + '.' : ''); pen = 'well done :)'; }
  else if (x.kind === 'list') { html = org + ' sent a shortlist as a PDF, and I can\'t read those. Check it for your name.'; pen = 'check the PDF'; }
  else if (x.kind === 'waiting') { html = /asks for changes/.test(x.line) ? 'A review on ' + org + ' asks for changes before it can be merged.' : /signature/.test(x.line) ? org + ' sent you a document to sign.' : org + ' wrote to you directly.'; if (ahead) html += ' It mentions ' + ltEsc_(at.replace(/^on /, '')) + '.'; pen = /signature/.test(x.line) ? 'needs your signature' : 'needs a reply'; }
  else if (x.kind === 'register') {
    html = hot ? 'Registration for ' + org + ' ' + ltUnder_('closes ' + at, '.') : ahead ? (x.whenKind === 'deadline' ? 'You have until ' + ltEsc_(at.replace(/^(on|at) /, '')) + ' to register with ' + org + '.' : 'Registration with ' + org + ' is open. The date in it is ' + ltEsc_(at.replace(/^on /, '')) + '.') : 'Registration with ' + org + ' is open.';
    pen = ahead && startOfDay_(x.when) - startOfDay_(now) === 86400e3 ? 'tonight?' : 'have a look';
  } else { html = ahead ? org + (x.whenKind === 'deadline' ? ' has a deadline ' : ' has a date for you ') + (hot ? ltUnder_(at, '.') : ltEsc_(at) + '.') : org + ' has news for you.'; pen = ahead ? 'in the diary' : 'have a look'; }
  if (hrs !== null && hrs < 6 && x.hasTime) pen = leftText_(x.when - now) + ' left.' + (i === 0 ? '\ndo this first!' : '');
  else if (hot && i === 0) pen = 'do this first!';
  return { html: html, sub: subj_(x), pen: pen };
}

function jobLabel_(j) { return j.direct ? 'Open on ' + (j.source === 'Careers page' ? j.org + '\'s site' : j.source) : 'Open the mail'; }
function listJoin_(a) { a = a || []; return a.length <= 1 ? (a[0] || 'your alerts') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }


/* ==========================================================================
 * PART 5 - helpers
 * ========================================================================== */

function saveSnapshot_(props, b, now) {
  // PropertiesService caps each value at 9KB, so each part gets its own key.
  ['needs', 'upcoming', 'lists', 'jobs', 'closed', 'lowPay'].forEach(function (k) {
    props.setProperty(P.snap + k, JSON.stringify(b[k] || []));
  });
  props.setProperty(P.snap + 'head', JSON.stringify({ headline: b.headline, stats: b.stats }));
  props.setProperty(P.meta, JSON.stringify({ builtAt: now, account: getAccountEmail_() }));
}

function loadSnapshot_() {
  var props = PropertiesService.getUserProperties();
  var head = readJson_(props, P.snap + 'head', null);
  if (!head) return null;
  var b = { headline: head.headline, stats: head.stats };
  ['needs', 'upcoming', 'lists', 'jobs', 'closed', 'lowPay'].forEach(function (k) { b[k] = readJson_(props, P.snap + k, []); });
  return b;
}

function labelCategories_() {
  for (var i = 0; i < CATEGORIES.length; i++) {
    try {
      var threads = GmailApp.search(CATEGORIES[i].query, 0, 100);
      if (!threads.length) continue;
      var label = GmailApp.getUserLabelByName(CATEGORIES[i].label) || GmailApp.createLabel(CATEGORIES[i].label);
      label.addToThreads(threads);
    } catch (e) { console.error('Iris: labeling ' + CATEGORIES[i].key + ' failed: ' + e); }
  }
}

function orgOf_(raw) {
  var s = raw.subject.replace(/^(re|fwd?|fw):\s*/gi, '').replace(/^\[[^\]]+\]\s*/, '');
  var hay = raw.subject + ' ' + raw.body.slice(0, 400);
  for (var i = 0; i < KNOWN_ORGS.length; i++) if (new RegExp('\\b' + KNOWN_ORGS[i].replace(/[^\w ]/g, '\\$&') + '\\b', 'i').test(hay)) return KNOWN_ORGS[i];
  var repo = /\[([\w.-]+\/[\w.-]+)\]/.exec(raw.subject);
  if (repo) return repo[1];
  var lead = /^([A-Z][\w&.\- ]{1,30}?)(?:\s*[|:]|\s+[\-–]\s|(?:\s+(?:is|are))?\s+(campus|internship|recruitment|hiring|visiting))/.exec(s);
  return lead ? lead[1].trim() : senderName_(raw.from);
}

function senderName_(from) {
  var m = /^\s*"?([^"<]*?)"?\s*<.+>\s*$/.exec(from || '');
  return trunc_((m && m[1] ? m[1] : (from || '')).replace(/[<>]/g, '').trim() || 'Unknown', 50);
}

function whenText_(ts, now, hasTime) {
  var d = new Date(ts), n = new Date(now);
  var dayDiff = Math.round((startOfDay_(ts) - startOfDay_(now)) / 86400e3);
  var time = hasTime ? ' at ' + fmt_(d, 'h:mm a') : '';
  if (ts > now && ts - now < 6 * 3600e3 && hasTime) {
    var h = Math.floor((ts - now) / 3600e3), m = Math.round((ts - now - h * 3600e3) / 60e3);
    return 'in ' + (h ? h + 'h' : '') + (m ? (h ? ' ' : '') + m + 'm' : '');
  }
  if (dayDiff === 0) return 'today' + time;
  if (dayDiff === 1) return 'tomorrow' + time;
  if (dayDiff === -1) return 'yesterday' + time;
  if (dayDiff > 1 && dayDiff < 7) return fmt_(d, 'EEEE') + time;
  return fmt_(d, 'd MMM') + time;
}

/** The day and the clock time, never "in 2h": "at 11:00 AM today", "tomorrow at 5:00 PM", "on Saturday". */
function absWhen_(ts, now, hasTime, short) {
  var d = new Date(ts), diff = Math.round((startOfDay_(ts) - startOfDay_(now)) / 86400e3), t = hasTime ? fmt_(d, 'h:mm a') : '';
  if (short) t = t.replace(':00', '');
  var day = diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : diff === -1 ? 'yesterday' : diff > 1 && diff < 7 ? fmt_(d, short ? 'EEE' : 'EEEE') : fmt_(d, 'd MMM');
  if (short) return day + (t ? ', ' + t : '');
  if (diff === 0 && t) return 'at ' + t + ' today';
  return (Math.abs(diff) > 1 ? 'on ' : '') + day + (t ? ' at ' + t : '');
}
function leftText_(ms) { var m = Math.max(1, Math.round(ms / 60e3)), h = Math.floor(m / 60); m -= h * 60; return (h ? h + 'h' : '') + (m ? (h ? ' ' : '') + m + 'm' : ''); }
function numWord_(n) { return ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n); }

function startOfDay_(ts) { var x = ts + tzMs_(ts); return x - (x % 86400e3); }
function partOfDay_(now) { var h = new Date(now + tzMs_(now)).getUTCHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; }
function relTime_(ts, now) { var m = Math.floor((now - ts) / 60e3); return m < 60 ? m + 'm ago' : Math.floor(m / 60) + 'h ago'; }
function fmt_(d, p) { return Utilities.formatDate(d, tz_(), p); }
/** How far local time is from UTC at that moment, in ms. Kept per 6 hours, so it's asked for rarely. */
var TZ_MS = {};
function tzMs_(ts) {
  var k = Math.floor(ts / 21600e3);
  if (TZ_MS[k] === undefined) { var m = /([+-])(\d\d):?(\d\d)/.exec(fmt_(new Date(ts), 'Z')) || [0, '+', 0, 0]; TZ_MS[k] = (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) * 60e3; }
  return TZ_MS[k];
}
function clock_(h) { return (h % 12 || 12) + (h < 12 ? ' AM' : ' PM'); }
function tz_() { try { return Session.getScriptTimeZone() || TZ_FALLBACK; } catch (e) { return TZ_FALLBACK; } }
/** Any text from mail made fit to show: entities decoded, links and tags
 *  removed, invisible padding characters gone, spacing tidy. */
function clean_(s) {
  return decodeEntities_(String(s == null ? '' : s))
    .replace(/\[([^\]]*)\]\((?:https?:|mailto:)[^)]*\)/gi, '$1')
    .replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi, '')
    .replace(/[\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u3164\ufeff\uffa0\u00ad]/g, '')
    .replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s·:;,|–—-]+|[\s·:;,|–—-]+$/g, '')
    .trim();
}
function decodeEntities_(s) {
  var named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '\u2019', lsquo: '\u2018', ldquo: '\u201c', rdquo: '\u201d',
                ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', middot: '\u00b7', bull: '\u2022', copy: '\u00a9', reg: '\u00ae', trade: '\u2122', rupee: '\u20b9' };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, function (m, e) {
    if (e[0] === '#') { var n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
    return Object.prototype.hasOwnProperty.call(named, e.toLowerCase()) ? named[e.toLowerCase()] : m;
  });
}
function capital_(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function trunc_(s, n) {
  s = clean_(s);
  if (s.length <= n) return s;
  var cut = s.slice(0, n - 1), sp = cut.lastIndexOf(' ');
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:·–—-]+$/, '') + '…';
}
function readJson_(props, k, dflt) { try { var v = props.getProperty(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }
function pruneMap_(m, keep) { var ks = Object.keys(m); if (ks.length <= keep) return m; var o = {}; ks.slice(-keep).forEach(function (k) { o[k] = m[k]; }); return o; }
function getAccountEmail_() { try { return Session.getEffectiveUser().getEmail() || 'this account'; } catch (e) { return 'this account'; } }


/* ==========================================================================
 * PART 6 - setup
 * ========================================================================== */

function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['buildBrief', 'morningPing'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('buildBrief').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('morningPing').timeBased().atHour(MORNING_HOUR).nearMinute(5).everyDays(1).inTimezone(tz_()).create();
  console.log('Iris: hourly build + ' + clock_(MORNING_HOUR) + ' letter installed.');
}

function resetBrief() {
  var props = PropertiesService.getUserProperties();
  Object.keys(props.getProperties()).forEach(function (k) { if (k.indexOf('iris2.') === 0) props.deleteProperty(k); });
  console.log('Iris: snapshot, list checks and ping history cleared.');
}
