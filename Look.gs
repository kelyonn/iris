/**
 * ============================================================================
 * IRIS, AFTER COLLEGE - the look
 * ============================================================================
 *
 * The Letter: a page and mails that read like airmail from someone who has gone
 * through your inbox. Only the look lives here. The engine hands over what is
 * due and when, so a new design means replacing this file and nothing else.
 * Stamps.gs holds the pictures the mails use. A look needs four functions:
 *
 *   lookPage_(v)             the page
 *   lookMessage_(title, sub) the page when there is nothing to show yet
 *   lookMail_(m)             every mail Iris sends you
 *   lookPictures_(m)         the pictures in that mail, as { name: file }
 *
 * v holds: greeting, dow, date, updated, stale, headline, sub, total, quiet,
 *          notes[], watching[{ name, count }], account, read, and the lists
 *          needs, coming, auto, undated, later, closed. week[] is the next 7 days.
 * m holds: kind (morning, clear, warn, last, hours, today, money, test),
 *          title, intro, items[], button { label, url }, dateLine, timeLine, mark.
 *          m.mark must stay in the mail. Iris finds its own mail by it.
 *
 * Every item in a list holds:
 *   org, tag, line, subject, amount, url, warning
 *   day "tomorrow", time "10:40 PM", left "2 days", d "28", mon "Dec", dow "Mon"
 *   tone hot, warm or calm
 *   closed "Paid", on finished things only
 *   id and undo, for the button: onclick="done(this)" data-id="..."
 *
 * Wrap every value in esc_(). Subjects and names come from strangers.
 * ============================================================================
 */

var INK = '#17243a', RED = '#b52c23', BLUE = '#2c4f93', SOFT = '#52627a';
var FONTS = 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Homemade+Apple&family=Reenie+Beanie&display=swap';
var LETTER_MAX = 4;     // things written out in full. The rest go on a slip


/* ==========================================================================
 * THE WORDS
 * ========================================================================== */

/** One thing that needs you, as a sentence. A kind of thing you add yourself
 *  gets the last line, which works for anything. */
function sentence_(i) {
  var who = mailLink_(i, name_(i)), money = i.amount ? '<b>' + esc_(i.amount) + '</b>' : '', late = i.days < 0, day = '<b>' + esc_(i.day) + '</b>';
  if (i.warning) return 'I\'m not sure ' + who + ' is real. It asks for ' + (money || 'money') + ', but it came from a personal address. Check before you pay.';
  if (i.tag === 'Bill') return late ? who + (money ? ' was due ' + money + ' ' : ' was due ') + esc_(i.day) + '. I haven\'t seen a receipt.' : who + ' is waiting for ' + (money || 'its payment') + ', due ' + mark_(day, i) + '.';
  if (i.tag === 'Rent') return late ? who + (money ? ', ' + money : '') + ', was due ' + esc_(i.day) + '. I haven\'t seen a receipt.' : 'Home: ' + who + ' is due ' + mark_(day, i) + (money ? '. That\'s ' + money : '') + '.';
  if (i.tag === 'Subscription') return who + ' renews ' + mark_(day, i) + (money ? ' for ' + money : '') + '. If you don\'t want it, cancel before then.';
  if (i.tag === 'Renewal') return who + (late ? ' expired ' + esc_(i.day) : ' expires ' + mark_(day, i)) + '.' + (money ? ' Renewing it costs ' + money + '.' : '');
  if (i.tag === 'Insurance') return 'Your ' + who + ' cover ' + (late ? 'ran out ' + esc_(i.day) : 'runs out ' + mark_(day, i)) + '.' + (money ? ' The renewal is ' + money + '.' : '');
  if (i.tag === 'Travel') return 'You have a trip with ' + who + ' ' + mark_('<b>' + esc_(i.day + (i.time ? ' at ' + i.time : '')) + '</b>', i) + '.';
  return who + ': ' + esc_(i.line);
}
/** The red pencil note beside it. */
function pencil_(i, first) {
  if (i.warning) return 'real?';
  if (i.days < 0) return i.left + '!';
  if (i.days === 0) return i.hasTime && /h|m/.test(i.left) ? i.left + ' left' : first ? 'do this first!' : 'today!';
  return i.days === 1 ? 'tonight?' : i.left + ' left';
}
/** Two cards from one bank need telling apart. */
function name_(i) { return i.org + (/^\d{3,6}$/.test(i.number || '') ? ' ' + i.number : ''); }
function count_words_(n) { return ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] || String(n); }
function hello_(v) { return v.greeting + (YOUR_NAME ? ', ' + YOUR_NAME : '') + '.'; }
function short_(i) { return (i.auto ? '' : i.scope === 'Packages' ? 'arrives' : i.tag === 'Travel' ? '' : i.scope === 'Renewals' || i.scope === 'Insurance' ? 'expires' : i.tag === 'Subscription' ? 'renews' : 'due') + (i.time ? ' ' + i.time : ''); }


/* ==========================================================================
 * THE PAGE
 * ========================================================================== */

function lookPage_(v) {
  var week = v.coming.filter(function (i) { return i.days <= 6; }), after = v.coming.filter(function (i) { return i.days > 6; }).concat(v.later);
  var h = v.quiet ? quiet_(v) : letter_(v), rest = '';

  if (week.length) rest += '<section class="en"><h2>' + (v.quiet ? 'This week' : 'Also this week') + '</h2><div class="dy">' + v.week.map(function (d) {
    var on = week.filter(function (i) { return i.dow === d.dow && i.d === d.d; });
    return '<div class="' + (on.length ? '' : 'o') + '"><span class="d">' + esc_(d.dow) + ' <b>' + esc_(d.d) + '</b></span>' + on.map(function (i) {
      return '<div class="ev" data-item>' + mailLink_(i, name_(i)) + '<small>' + esc_([short_(i).trim(), i.amount].filter(Boolean).join(', ')) + '</small>' + done_(i) + '</div>';
    }).join('') + '</div>';
  }).join('') + '</div></section>';

  if (v.auto.length) rest += '<section class="en"><h2>These pay themselves</h2><p class="ld">Nothing to do, unless you want to cancel one.</p><div class="cl' + (v.auto.length % 2 ? ' odd' : '') + '">' + v.auto.map(function (i) {
    return '<article class="ad"><h3>' + esc_(name_(i)) + '</h3><span><b>' + esc_(i.amount || 'Amount not in the mail') + '</b>, ' + esc_(i.day) + '</span>' + (i.url ? '<a class="go" href="' + esc_(i.url) + '" target="_blank" rel="noopener">Open the mail</a>' : '') + '</article>';
  }).join('') + '</div></section>';

  if (after.length) rest += '<section class="en"><h2>Further out</h2><div class="rows">' + after.map(function (i) { return row_(i, i.d + ' ' + i.mon, i.amount || i.tag, done_(i)); }).join('') + '</div></section>';

  if (v.closed.length) rest += '<section class="en slip">' + CLIP + '<h2>Settled this week</h2>' + v.closed.map(function (i) {
    return '<div class="li" data-item>' + TICK + mailLink_(i, name_(i)) + '<span>' + esc_(i.closed + (/for$/.test(i.closed) ? ' ' + i.d + ' ' + i.mon : '')) + '</span>' + (i.undo ? done_(i) : '') + '</div>'; }).join('') + '</section>';

  var ps = v.undated.map(function (i) { return '<p class="ps" data-item>P.S. ' + mailLink_(i, name_(i)) + ' wrote about ' + esc_(/^[aeiou]/i.test(i.tag) ? 'an ' : 'a ') + esc_(i.tag.toLowerCase()) + ', but the date isn\'t in the mail. Have a look. ' + done_(i) + '</p>'; }).join('');
  var end = (v.quiet ? '' : '<div class="sig">Go get them. Iris</div>') + ps + '<div class="ft"><span>Iris keeps an eye on ' + esc_(join_(v.watching.map(function (w) { return w.name.toLowerCase(); }))) + '. It read ' + v.read + ' mails this hour.</span><span>' + esc_(v.account) + '</span></div>';
  return shell_(h + '<div class="in' + (v.quiet ? ' qt' : ' mo') + '">' + rest + end + '</div>') + SCRIPT;
}

function letter_(v) {
  var top = v.needs.slice(0, LETTER_MAX), more = v.needs.slice(LETTER_MAX), firstReal = v.needs.filter(function (i) { return !i.warning; })[0];
  // What you can trust goes first. A mail that may be fake waits at the end.
  top = top.filter(function (i) { return !i.warning; }).concat(top.filter(function (i) { return i.warning; }));
  return '<div class="in">' + head_(v, 'iris', 'Written at ' + esc_(v.updated)) + '<h1>' + esc_(hello_(v) + ' ' + (v.needs.length === 1 ? 'One thing needs you.' : count_words_(v.needs.length) + ' things need you.')) + '</h1>' + notes_(v) +
    '<div class="pr">' + top.map(function (i) {
      return '<p data-item>' + sentence_(i) + ' ' + done_(i) + '</p><div class="pen">' + esc_(pencil_(i, i === firstReal)) + '</div>';
    }).join('') + '</div>' +
    (more.length ? '<div class="rows mr">' + more.map(function (i) { return row_(i, i.d + ' ' + i.mon, i.warning ? 'Check it\'s real' : i.amount || i.tag, done_(i)); }).join('') + '</div>' : '') +
    (v.total ? '<p class="tot">In all, ' + esc_(v.total) + ' to pay in the next 7 days.</p>' : '') + '</div>';
}

function quiet_(v) {
  var n = v.coming.concat(v.auto).sort(function (a, b) { return a.when - b.when; })[0];
  return '<div class="pc">' + SEA + '<div class="tx">' + head_(v, 'clear', '') + '<h1>Nothing needs you today' + (YOUR_NAME ? ', ' + esc_(YOUR_NAME) : '') + '.</h1>' + notes_(v) +
    '<p>' + (n ? 'The next thing is ' + mailLink_(n, name_(n)) + ', ' + esc_(n.day) + (n.auto ? ', and it pays itself' : '') + '.' : 'Nothing is due, booked or on its way.') + (v.total ? ' ' + esc_(v.total) + ' leaves in the next 7 days.' : '') + '</p><div class="sig">Enjoy the quiet. Iris</div></div></div>';
}

function lookMessage_(title, sub) {
  return shell_('<div class="in">' + head_({ dow: '', date: '' }, 'test', '') + '<h1>' + esc_(title) + '</h1><p>' + esc_(sub) + '</p></div>');
}

function head_(v, stamp, line) {
  return '<header class="top"><div><span class="mast">Iris</span><p>' + (v.dow ? esc_(v.dow + ', ' + v.date) : '') + (line ? '<br>' + line : '') + '</p></div>' + stamp_(stamp, v.date ? v.date.replace(/^(\d+) (\w{3}).*/, '$1 $2').toUpperCase() : '') + '</header>';
}
function notes_(v) {
  var n = v.notes.slice(); if (v.stale) n.unshift('This letter is more than 3 hours old. Check that the hourly run is still on.');
  return n.map(function (t) { return '<p class="nb">' + esc_(t) + '</p>'; }).join('');
}
function row_(i, date, side, button) { var tag = side === i.tag || i.warning ? '' : '<i class="tg">' + esc_(i.tag) + ', </i>';
  return '<div class="rw" data-item><span class="dt">' + esc_(date) + '</span>' + mailLink_(i, name_(i)) + '<span class="am">' + tag + esc_(side) + '</span>' + button + '</div>';
}
function mailLink_(i, text) { return i.url ? '<a class="to" href="' + esc_(i.url) + '" target="_blank" rel="noopener">' + esc_(text) + '</a>' : '<b class="to">' + esc_(text) + '</b>'; }
function done_(i) { return '<button onclick="done(this)" data-id="' + esc_(i.id) + '" data-undo="' + (i.undo ? 1 : 0) + '" aria-label="' + (i.undo ? 'Undo ' : 'Done with ') + esc_(name_(i)) + '">' + (i.undo ? 'Undo' : 'Done') + '</button>'; }
function join_(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
/** Red pencil under the day, when it's close. */
function mark_(html, i) { return i.days <= 1 ? '<span class="mk">' + html + UNDER + '</span>' : html; }

var SCRIPT = '<script>function done(b){var u=b.dataset.undo==="1",t=b.textContent;b.disabled=true;b.textContent="Saving";' +
  'google.script.run.withSuccessHandler(function(){var x=b.closest("[data-item]");x.classList.toggle("gone",!u);b.dataset.undo=u?"0":"1";b.textContent=u?"Done":"Undo";b.disabled=false})' +
  '.withFailureHandler(function(){b.disabled=false;b.textContent=t+", try again"}).markDone(b.dataset.id,u)}</script>';

function shell_(inner) {
  return '<link rel="stylesheet" href="' + esc_(FONTS) + '"><style>' + CSS + '</style><div class="pg"><main class="sh"><div class="air"></div>' + inner + '</main></div>';
}

var UNDER = '<svg viewBox="0 0 200 14" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M2 8C40 2 90 3 196 5 150 6 90 8 40 13" stroke="#b52c23" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
var CLIP = '<svg class="clip" viewBox="0 0 26 66" fill="none" stroke="#7d8fa3" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M19 20V50a7 7 0 0 1-14 0V13a8.500 8.500 0 0 1 17 0V54"/></svg>';
var TICK = '<svg class="tk" viewBox="0 0 28 24" fill="none" aria-hidden="true"><path d="M3 13L10 20 26 2" stroke="#b52c23" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var SEA = '<svg viewBox="0 0 480 430" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="480" height="250" fill="#d9e6ee"/><rect y="120" width="480" height="70" fill="#e9eef0"/><circle cx="330" cy="150" r="34" fill="#f2c14e"/><rect y="215" width="480" height="215" fill="#5f8bb3"/><path d="M0 215C60 196 110 188 170 204S250 214 300 215Z" fill="#8ea9bf"/><path d="M296 232H366M306 246H356M300 262H372M314 280H350" stroke="#f3dfa6" stroke-width="5" stroke-linecap="round"/><g stroke="#86abcb" stroke-width="3" stroke-linecap="round"><path d="M30 262H92M130 290H214M60 326H150M250 330H330M380 300H450M200 372H300M40 396H110M360 390H440"/></g><path d="M150 268H232L216 292H168Z" fill="#17243a"/><path d="M188 262V176L236 256H188M182 262V196L152 256H182" fill="#fdfdfb"/></svg>';

/** The stamps, one for each kind of news. A kind you add yourself gets the iris. */
var ART = {
  iris: ['#f4dba6', '<g transform="translate(40 52) scale(.40)"><path d="M0 0C4 60-2 120 0 170" stroke="#2f6f57" stroke-width="9" fill="none"/><path d="M0 170C-30 130-36 80-52 40-30 70-8 110 0 170zM0 170C26 140 34 104 54 78 32 96 10 126 0 170z" fill="#2f6f57"/><path d="M0 0C-26-10-50-48-32-82-18-102 4-82 4-48zM0 0C26-10 50-48 32-82 18-102-4-82-4-48z" fill="#5a78c9"/><path d="M0 0C-20-28-20-72 0-96 20-72 20-28 0 0z" fill="#86a0e3"/><path d="M0 0C-20-12-68-8-78 26-84 56-60 74-44 62-24 48-12 24 0 0zM0 0C20-12 68-8 78 26 84 56 60 74 44 62 24 48 12 24 0 0z" fill="#2a4d9b"/><path d="M0 0C-22 14-28 48-13 70-6 80 6 80 13 70 28 48 22 14 0 0z" fill="#3b60b4"/><path d="M0 8C-5 22-5 34 0 44 5 34 5 22 0 8z" fill="#f2b632"/></g>'],
  clear: ['#cfe0ea', '<circle cx="52" cy="40" r="9" fill="#f2c14e"/><path d="M0 70H80V124H0Z" fill="#6f98bd"/><path d="M26 78H56L50 88H32Z" fill="#17243a"/><path d="M40 76V46L56 72H40" fill="#fdfdfb"/>'],
  test: ['#d3dff0', '<path d="M14 44H66V84H14Z" fill="#fdfdfb" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><path d="M14 44L40 67 66 44" fill="none" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><circle cx="40" cy="68" r="7" fill="#b8342a"/>'],
  Bills: ['#f4dba6', '<path d="M40 26a24 24 0 0 0-14 43.500c4 3 5 6 5 10h18c0-4 1-7 5-10A24 24 0 0 0 40 26z" fill="#fdfdfb" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><path d="M33 87H47M35 95H45" stroke="#17243a" stroke-width="5" stroke-linecap="round"/><path d="M36 78V60L30 52 40 57 50 52 44 60V78" fill="none" stroke="#b8342a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'],
  Subscriptions: ['#d3dff0', '<g fill="none" stroke="#2c4f93" stroke-width="7" stroke-linecap="round"><path d="M17 58A24 24 0 0 1 58 45"/><path d="M63 66A24 24 0 0 1 22 79"/></g><path d="M66 34V54L48 48ZM14 90V70L32 76Z" fill="#2c4f93"/><circle cx="40" cy="62" r="8" fill="#b8342a"/>'],
  Renewals: ['#d5e4dc', '<path d="M14 38H66V90H14Z" fill="#fdfdfb" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><path d="M14 38H66V52H14Z" fill="#b8342a" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><path d="M27 31V43M53 31V43" stroke="#17243a" stroke-width="5" stroke-linecap="round"/><path d="M27 71L37 81 55 61" fill="none" stroke="#2f6f57" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'],
  Rent: ['#f3cfc6', '<path d="M20 60V94H60V60" fill="#fdfdfb" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><path d="M11 63L40 36 69 63Z" fill="#b8342a" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><path d="M34 94V74H46V94" fill="#2c4f93" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/>'],
  Insurance: ['#cfe0ea', '<path d="M40 60V90a7 7 0 0 0 14 0" fill="none" stroke="#17243a" stroke-width="4" stroke-linecap="round"/><path d="M10 62A30 30 0 0 1 70 62Z" fill="#b8342a"/><path d="M28 62C28 48 33 37 40 32 47 37 52 48 52 62Z" fill="#fdfdfb"/><path d="M10 62A30 30 0 0 1 70 62Z" fill="none" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><path d="M40 32V26" stroke="#17243a" stroke-width="4" stroke-linecap="round"/>'],
  Travel: ['#1d3464', '<circle cx="60" cy="24" r="7" fill="#f2c14e"/><path d="M29 90L16 116M51 90L64 116M24 100H56M19 110H61" stroke="#8fa6d3" stroke-width="3.500" stroke-linecap="round"/><path d="M20 48Q20 36 32 36H48Q60 36 60 48V80Q60 90 50 90H30Q20 90 20 80Z" fill="#fdfdfb"/><path d="M26 48H54V64H26Z" fill="#f2c14e"/><path d="M40 48V64" stroke="#fdfdfb" stroke-width="3"/><circle cx="29" cy="77" r="4" fill="#b8342a"/><circle cx="51" cy="77" r="4" fill="#b8342a"/>'],
  Packages: ['#d3dff0', '<path d="M12 48L40 34 68 48V80L40 95 12 80Z" fill="#c99a5e" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><path d="M12 48L40 62 68 48 40 34Z" fill="#e3be8b" stroke="#17243a" stroke-width="3" stroke-linejoin="round"/><path d="M40 62V95" stroke="#17243a" stroke-width="3"/><path d="M26 41L54 55V67" fill="none" stroke="#b8342a" stroke-width="5" stroke-linejoin="round"/>']
};
function stamp_(kind, date) {
  var a = ART[kind] || ART.iris, holes = '', i;
  for (i = 0; i < 9; i++) holes += '<circle cx="' + (146 + i * 12.4).toFixed(1) + '" cy="4" r="4"/><circle cx="' + (146 + i * 12.4).toFixed(1) + '" cy="146" r="4"/>';
  for (i = 0; i < 13; i++) holes += '<circle cx="146" cy="' + (4 + i * 11.8).toFixed(1) + '" r="4"/><circle cx="245" cy="' + (4 + i * 11.8).toFixed(1) + '" r="4"/>';
  return '<svg class="stamp" viewBox="0 0 250 150" aria-hidden="true"><defs><mask id="pf" maskUnits="userSpaceOnUse" x="140" y="0" width="110" height="150"><rect x="146" y="4" width="99" height="142" fill="#fff"/>' + holes + '</mask></defs>' +
    '<rect x="146" y="4" width="99" height="142" fill="#dfe7ef" mask="url(#pf)"/><rect x="156" y="14" width="79" height="122" fill="' + a[0] + '"/><g transform="translate(155.5 13)">' + a[1] + '</g>' +
    '<g fill="none" stroke="#6b7b92" stroke-width="2"><circle cx="112" cy="70" r="44"/><circle cx="112" cy="70" r="29"/><path d="M0 46c14-9 24 9 38 0s20-7 27-1M0 61c14-9 24 9 38 0s20-7 28-1M0 76c14-9 24 9 38 0s20-7 28-1M0 91c14-9 24 9 38 0s22-7 31-1"/></g>' +
    '<g fill="#6b7b92" font-family="Newsreader,Georgia,serif" font-weight="600" text-anchor="middle">' + (date ? '<text x="112" y="75" font-size="' + (date.length > 5 ? 14 : 17) + '">' + esc_(date) + '</text>' : '') + '<text x="112.5" y="39" font-size="10" letter-spacing="1">IRIS</text><text x="112.5" y="108.500" font-size="10" letter-spacing="1">POST</text></g></svg>';
}

var CSS = [
  ':root{color-scheme:light}*{box-sizing:border-box;min-width:0}body{margin:0;background:#b9c8d6}',
  'a{color:inherit;text-decoration:underline;text-decoration-color:#9db0c6;text-decoration-thickness:1.5px;text-underline-offset:5px}a:hover{text-decoration-color:#b52c23}',
  '.pg{background:#b9c8d6;color:#17243a;font-family:Newsreader,Georgia,serif;font-size:23px;line-height:1.55;padding:48px 24px 64px}',
  '.sh{position:relative;max-width:980px;margin:0 auto;background:#fbfcfd;box-shadow:0 1px 2px rgba(23,36,58,.2),0 30px 60px -18px rgba(23,36,58,.42);background-image:linear-gradient(180deg,rgba(60,84,112,0) 0,rgba(60,84,112,.07) 100%),linear-gradient(180deg,rgba(60,84,112,.09) 0,rgba(60,84,112,0) 100%);background-size:100% 90px,100% 60px;background-position:0 760px,0 850px;background-repeat:no-repeat}',
  '.air{height:12px;background:repeating-linear-gradient(-55deg,#b8342a 0 22px,#fbfcfd 22px 38px,#2c4f93 38px 60px,#fbfcfd 60px 76px)}',
  '.in{padding:40px 76px 56px}.in.mo{padding-top:0;margin-top:-56px}.in.qt{padding-top:10px}',
  '.top{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}.mast{font-family:"Homemade Apple",cursive;font-size:42px;line-height:1.35;color:#2c4f93}.top p{margin:6px 0 0;font-size:18px;line-height:1.45;color:#52627a}.stamp{width:240px;height:144px;flex:none}',
  'h1{font-size:54px;line-height:1.08;letter-spacing:-.022em;font-weight:400;margin:44px 0 30px;max-width:640px;text-wrap:balance}',
  '.pr{display:grid;grid-template-columns:minmax(0,560px) minmax(0,1fr);column-gap:44px;row-gap:18px;align-items:start}.pr p{margin:0}',
  '.pen{font-family:"Reenie Beanie",cursive;color:#b52c23;font-size:35px;line-height:.92;transform:rotate(-2.5deg);transform-origin:0 0;padding-top:5px}',
  '.mk{position:relative;white-space:nowrap;display:inline-block}.mk svg{position:absolute;left:-3px;bottom:-9px;width:calc(100% + 8px);height:13px;overflow:visible;pointer-events:none}.mk svg path{stroke-dasharray:600;animation:pen 1.1s .35s ease-out both}@keyframes pen{from{stroke-dashoffset:600}to{stroke-dashoffset:0}}',
  'b{font-weight:600}h2{font-size:30px;line-height:1.15;font-weight:500;letter-spacing:-.01em;margin:0}.en{margin-top:52px}.ld{margin:6px 0 0;font-size:19px;color:#52627a}.tot{margin:26px 0 0}',
  '.nb{font-size:18px;line-height:1.45;border-left:0;background:#eaf0f6;padding:12px 16px;margin:0 0 20px}',
  'button{font:italic 17px/1.2 Newsreader,Georgia,serif;color:#2c4f93;background:none;border:1px solid #9db0c6;border-radius:20px;padding:4px 14px 5px;margin-left:4px;cursor:pointer;white-space:nowrap;position:relative}button::after{content:"";position:absolute;inset:-8px -4px}button:hover{background:#2c4f93;border-color:#2c4f93;color:#fff}button:focus-visible,a:focus-visible{outline:2px solid #b52c23;outline-offset:3px}',
  '.gone{color:#6d7a8d;text-decoration:line-through;text-decoration-color:#b52c23;text-decoration-thickness:2px}.gone button{text-decoration:none;display:inline-block}.gone .mk svg{display:none}',
  '.rows{margin-top:14px;border-top:1.5px solid #17243a}.rows.mr{margin-top:30px}.rw{display:grid;grid-template-columns:84px minmax(0,1fr) auto auto;gap:14px;align-items:center;border-bottom:1px solid #c3cfdb;padding:11px 0;font-size:21px;line-height:1.3}.dt{font-style:italic;font-size:18px;color:#52627a}.am{font-size:18px;color:#52627a;text-align:right}.rw .to,.li .to{text-decoration:none;font-weight:500}.rw a.to:hover,.li a.to:hover{text-decoration:underline;text-decoration-color:#b52c23}',
  '.dy{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-top:1.5px solid #17243a;border-bottom:1px solid #c3cfdb;margin-top:14px}.dy>div{border-left:1px solid #c3cfdb;padding:8px 8px 14px;min-height:128px;font-size:16px;line-height:1.3;color:#52627a}.dy>div:first-child{border-left:0}.dy b{color:#17243a;font-size:22px}',
  '.ev{margin-top:12px}.ev .to{display:block;font:400 28px/.92 "Reenie Beanie",cursive;color:#2c4f93;text-decoration:none;overflow-wrap:anywhere}.ev small{display:block;font-size:15px;line-height:1.25;margin:5px 0 7px}.ev button{margin:0;font-size:15px;padding:2px 11px 3px}',
  '.slip{position:relative;background:#eaf0f6;padding:26px 30px 24px;box-shadow:0 1px 2px rgba(23,36,58,.22),0 10px 20px -8px rgba(23,36,58,.3);transform:rotate(-.7deg);max-width:640px;margin-left:-14px}.slip .clip{position:absolute;top:-22px;right:44px;width:26px;height:66px}.slip h2{margin-bottom:12px}',
  '.li{display:flex;align-items:center;gap:14px;border-top:1px solid #bccad8;padding:9px 0;font-size:21px}.tk{width:28px;height:24px;flex:none}.li span{margin-left:auto;font-size:17px;color:#52627a;white-space:nowrap}',
  '.cl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:18px}.ad{background:#f4f1ea;padding:20px 22px 8px;box-shadow:0 1px 2px rgba(23,36,58,.25),0 8px 16px -8px rgba(23,36,58,.35);display:flex;flex-direction:column;font-size:19px;line-height:1.4}.ad:nth-child(3n+1){transform:rotate(.35deg)}.ad:nth-child(3n+2){transform:rotate(-.8deg)}.ad:nth-child(3n){transform:rotate(.7deg)}.cl.odd .ad:first-child{grid-column:1/-1}.ad h3{font-size:27px;line-height:1.1;font-weight:600;letter-spacing:-.015em;margin:0 0 5px}.cl.odd .ad:first-child h3{font-size:38px}.ad .go{padding:12px 0 10px;border-top:1px solid #cfc8b8;margin-top:12px}',
  '.sig{font-family:"Homemade Apple",cursive;font-size:46px;line-height:1.35;color:#2c4f93;margin:44px 0 18px}.ps{font-size:19px;line-height:1.55;margin:0 0 14px;max-width:640px}.slip+.ps{margin-top:44px}.tg{font-style:normal}.ft{font-size:15px;color:#52627a;border-top:1px solid #c3cfdb;padding-top:14px;margin-top:26px;display:flex;justify-content:space-between;gap:10px 24px;flex-wrap:wrap}.ft span:first-child{max-width:600px}',
  '.pc{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}.pc>svg{width:100%;height:100%;display:block;min-height:420px}.pc .tx{padding:34px 36px 30px}.pc .stamp{width:190px;height:114px}.pc h1{font-size:44px;margin:18px 0 14px}.pc p{margin:0 0 12px;font-size:21px}.pc .top p{font-size:17px}.pc .sig{font-size:36px;margin:14px 0 0}',
  '@media(max-width:820px){.pg{font-size:20px;line-height:1.52;padding:0 0 28px}.sh{box-shadow:0 10px 30px -10px rgba(23,36,58,.4);background-position:0 640px,0 730px}.air{height:9px}.in{padding:22px 22px 32px}.in.mo{margin-top:-32px}.mast{font-size:32px}.top p,.pc .top p{font-size:16px;margin-top:2px}.stamp,.pc .stamp{width:144px;height:87px}h1{font-size:39px;margin:26px 0 20px}.pr{grid-template-columns:minmax(0,1fr);row-gap:0}.pr p{margin-bottom:6px}.pen{font-size:30px;margin:-4px 0 14px;padding:0;text-align:right;transform:rotate(-1.5deg);transform-origin:100% 0}h2{font-size:28px}.en{margin-top:38px}',
  '.dy{grid-template-columns:minmax(0,1fr)}.dy>div{border-left:0;border-top:1px solid #c3cfdb;min-height:0;padding:9px 0}.dy>div:first-child{border-top:0}.dy>div.o{display:none}.dy .d{display:block;font-size:17px}.ev{margin:4px 0 0;display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:12px;align-items:center;min-height:44px}.ev .to{font-size:30px}.ev small{margin:0;font-size:17px}.ev button{font-size:17px;padding:4px 14px 5px}',
  '.tg{display:none}.rw{grid-template-columns:58px minmax(0,1fr) auto auto;gap:10px;font-size:19px;min-height:52px}.dt,.am{font-size:16px}.slip{margin:50px -8px 0;padding:22px 18px 16px}.slip .clip{right:26px}.li{font-size:19px;gap:10px}.li span{font-size:16px}.cl{grid-template-columns:minmax(0,1fr);gap:14px;margin-left:-8px;margin-right:-8px}.ad{padding:18px 18px 6px}.cl.odd .ad:first-child h3{font-size:30px}.sig{font-size:34px;margin:34px 0 14px}.ps{font-size:18px}.pc{grid-template-columns:minmax(0,1fr)}.pc>svg{min-height:0;height:230px}.pc .tx{padding:22px 22px 10px}.pc h1{font-size:36px}.pc p{font-size:19px}.pc .sig{font-size:27px;white-space:nowrap}}',
  '@media(prefers-reduced-motion:reduce){*{animation:none!important}}'
].join('');


/* ==========================================================================
 * THE MAILS. Mail apps drop web fonts and drawings, so this is plain tables,
 * and the stamp and signature are small pictures sent with the mail.
 * ========================================================================== */

function stampFor_(m) {
  if (m.kind === 'clear' || m.kind === 'test') return m.kind;
  return m.kind !== 'morning' && m.items.length === 1 && STAMPS[m.items[0].scope] ? m.items[0].scope : 'iris';
}
function lookPictures_(m) { return { stamp: STAMPS[stampFor_(m)], signature: STAMPS.signature }; }

function lookMail_(m) {
  var SERIF = 'font-family:Georgia,\'Noto Serif\',serif;', one = m.items.length === 1 && m.kind !== 'morning' && m.kind !== 'clear' ? m.items[0] : null, a = one || {};
  var under = function (t) { return '<span style="font-weight:700;border-bottom:3px solid ' + RED + '">' + esc_(t) + '</span>'; };
  var P = function (t) { return '<p style="margin:0 0 16px;' + SERIF + 'font-size:18px;line-height:28px;color:' + INK + '">' + t + '</p>'; };
  var big = m.title, paras = m.intro ? [esc_(m.intro)] : [], sign = 'Talk soon.', rows = one ? [] : m.items;

  if (m.kind === 'morning') sign = 'Go get them.';
  if (m.kind === 'clear') { big = 'Nothing needs you today.'; sign = 'Enjoy the quiet.'; }
  if (one) {
    var who = '<b>' + esc_(name_(a)) + '</b>', when = a.day + (a.time ? ' at ' + a.time : '');
    if (a.warning) { big = 'Is this one real?'; paras = [who + ' asks for ' + (a.amount ? under(a.amount) : 'money') + '. ' + esc_(a.warning)]; sign = 'Careful with this.'; }
    else if (m.kind === 'hours') { big = a.left + ' to go.'; paras = [who + ' starts ' + under(when) + '.', 'Tickets, ID, charger.']; sign = 'Safe travels.'; }
    else if (m.kind === 'last') { big = 'Still open tonight.'; paras = [who + ' is due ' + under('today') + (a.amount ? '. That\'s ' + esc_(a.amount) : '') + '.', 'Already sorted? Open Iris and press Done.']; sign = 'Two minutes, then it\'s gone.'; }
    else if (m.kind === 'today') { big = 'It should arrive today.'; paras = ['Your package from ' + who + ' is due ' + under('today') + '.'].concat(a.amount ? ['Keep ' + esc_(a.amount) + ' ready for the delivery.'] : []); sign = 'Listen for the bell.'; }
    else if (m.kind === 'money') { big = (a.amount || 'A payment') + ' goes out ' + a.day + '.'; paras = [who + ' takes it on its own. Nothing to do, unless you want to cancel.']; sign = 'Just so you know.'; }
    else { big = 'One to sort soon.'; paras = [who + '. ' + esc_(a.line)]; }
  }
  var list = rows.length ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px">' + rows.map(function (i) {
    var hot = i.days != null && i.days <= 0;
    return '<tr><td style="width:84px;padding:12px 10px 12px 0;border-top:1px solid #c3cfdb;vertical-align:top;' + SERIF + 'font-style:italic;font-size:15px;line-height:22px;color:' + (hot ? RED : SOFT) + '">' + esc_(i.days === 0 ? 'Today' : i.d + ' ' + i.mon) + '</td>' +
      '<td style="padding:12px 0;border-top:1px solid #c3cfdb;vertical-align:top">' + (i.url ? '<a href="' + esc_(i.url) + '" style="' : '<span style="') + SERIF + 'font-size:19px;line-height:24px;font-weight:700;color:' + INK + ';text-decoration:none">' + esc_(name_(i)) + (i.url ? '</a>' : '</span>') +
      '<div style="' + SERIF + 'font-size:15px;line-height:22px;color:' + (i.warning ? RED : SOFT) + '">' + esc_(i.warning || i.line) + '</div></td></tr>';
  }).join('') + '</table>' : '';
  var stripe = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' + [1, 2, 3, 4, 5, 6, 7].map(function () { return [RED, '#fbfcfd', BLUE, '#fbfcfd'].map(function (c) { return '<td style="height:8px;line-height:8px;font-size:1px;background-color:' + c + '">&nbsp;</td>'; }).join(''); }).join('') + '</tr></table>';
  var preview = one ? a.line : m.items.length ? name_(m.items[0]) + '. ' + m.items[0].line : m.intro;

  return '<div style="display:none;max-height:0;overflow:hidden">' + esc_(preview) + '</div><div style="max-width:560px">' + stripe +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f6f9"><tr><td style="padding:18px 20px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:top;' + SERIF + 'font-size:15px;line-height:22px;color:' + SOFT + '">' + esc_(m.dateLine) + '<br>' + esc_(m.timeLine) + '</td><td style="width:138px;vertical-align:top;text-align:right"><img src="cid:stamp" width="138" height="83" alt="" style="display:block;margin-left:auto;border:0"></td></tr></table>' +
    '<div style="' + SERIF + 'font-size:32px;line-height:39px;letter-spacing:-.6px;color:' + INK + ';padding:14px 0">' + esc_(big) + '</div>' + paras.map(P).join('') + list +
    (m.button ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background-color:' + BLUE + ';border-radius:2px"><a href="' + esc_(m.button.url) + '" style="display:block;padding:14px 18px;' + SERIF + 'font-size:17px;line-height:22px;font-weight:700;color:#ffffff;text-decoration:none;text-align:center">' + esc_(m.button.label) + '</a></td></tr></table>' : '') +
    '<div style="' + SERIF + 'font-style:italic;font-size:18px;line-height:26px;color:' + BLUE + ';padding-top:18px">' + esc_(sign) + '</div><img src="cid:signature" width="84" height="46" alt="Iris" style="display:block;border:0;' + SERIF + 'font-size:22px;color:' + BLUE + '">' +
    '</td></tr></table>' + stripe + '<div style="' + SERIF + 'font-size:12px;line-height:18px;color:#5f6b80;padding-top:14px">' + esc_(m.mark) + '</div></div>';
}
