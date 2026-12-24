/**
 * ============================================================================
 * IRIS, AFTER COLLEGE - the look
 * ============================================================================
 *
 * Only layout and color live here. The engine hands over finished words, so a
 * new design means replacing this file and nothing else. It needs three
 * functions:
 *
 *   lookPage_(v)             the page
 *   lookMessage_(title, sub) the page when there is nothing to show yet
 *   lookMail_(m)             every mail Iris sends you
 *
 * v holds: greeting, dow, date, updated, stale, headline, sub, total, quiet,
 *          notes[], watching[{ name, count }], account, read, and the lists
 *          needs, coming, auto, undated, later, closed.
 * m holds: kind (morning, clear, warn, last, hours, today, money, test),
 *          title, intro, items[], button { label, url }, mark.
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

function lookPage_(v) {
  var h = '<header><p class="top"><b>Iris</b><span>' + esc_(v.dow + ' ' + v.date) + (v.updated ? ', read at ' + esc_(v.updated) : '') + '</span></p>' +
    '<h1>' + esc_(v.headline) + '</h1>' + (v.sub ? '<p class="sub">' + esc_(v.sub) + '</p>' : '') + '</header>';
  if (v.stale) h += '<p class="note">This is older than 3 hours. Check that the hourly run is still on.</p>';
  h += v.notes.map(function (n) { return '<p class="note">' + esc_(n) + '</p>'; }).join('');

  h += list_('Needs you', v.needs, true);
  h += list_('Coming up', v.coming, true);
  h += list_('Pays itself', v.auto, false);
  h += list_('No date in the mail', v.undated, true);
  h += list_('Later', v.later, false);
  h += list_('Closed this week', v.closed, false);

  h += '<footer>Watching ' + esc_(v.watching.map(function (w) { return w.name.toLowerCase() + (w.count ? ' (' + w.count + ')' : ''); }).join(', ')) + '.</footer>';
  return shell_(h) + '<script>function done(b){b.disabled=true;var u=b.dataset.undo==="1";b.textContent="Saving";' +
    'google.script.run.withSuccessHandler(function(){b.closest("li").classList.add("gone");b.textContent=u?"Put back":"Done"})' +
    '.withFailureHandler(function(){b.disabled=false;b.textContent="Try again"}).markDone(b.dataset.id,u)}</script>';
}

function lookMessage_(title, sub) { return shell_('<header><p class="top"><b>Iris</b></p><h1>' + esc_(title) + '</h1><p class="sub">' + esc_(sub) + '</p></header>'); }

function list_(title, items, button) {
  if (!items.length) return '';
  return '<section><h2>' + esc_(title) + '</h2><ul>' + items.map(function (i) {
    var name = i.url ? '<a href="' + esc_(i.url) + '" target="_blank" rel="noopener">' + esc_(i.org) + '</a>' : '<b>' + esc_(i.org) + '</b>';
    return '<li class="' + (i.closed ? 'shut' : esc_(i.tone)) + '"><div class="when">' + (i.closed ? '<b>✓</b>' : i.d ? '<b>' + esc_(i.d) + '</b>' + esc_(i.mon) : '<b>?</b>') + '</div>' +
      '<div class="what"><small>' + esc_(i.tag) + '</small>' + name + '<p>' + esc_(i.line) + '</p>' +
      (i.warning ? '<p class="warn">' + esc_(i.warning) + '</p>' : '') + (i.subject ? '<p class="subj">' + esc_(i.subject) + '</p>' : '') + '</div>' +
      (button || i.undo ? '<button onclick="done(this)" data-id="' + esc_(i.id) + '" data-undo="' + (i.undo ? 1 : 0) + '">' + (i.undo ? 'Undo' : 'Done') + '</button>' : '') + '</li>';
  }).join('') + '</ul></section>';
}

function shell_(inner) {
  return '<style>' +
    ':root{color-scheme:light dark;--bg:#fff;--ink:#1b1b1f;--soft:#5d5f69;--line:#e3e3e8;--hot:#b3261e;--warm:#8a5a00}' +
    '@media(prefers-color-scheme:dark){:root{--bg:#141417;--ink:#ececf0;--soft:#a5a7b2;--line:#2d2d34;--hot:#ff9d94;--warm:#f2c46b}}' +
    '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    'main{max-width:680px;margin:0 auto;padding:24px 20px 56px}a{color:inherit}' +
    '.top{display:flex;justify-content:space-between;gap:12px;margin:0 0 36px;color:var(--soft);font-size:14px}.top b{color:var(--ink)}' +
    'h1{font-size:clamp(28px,6vw,38px);line-height:1.12;letter-spacing:-.02em;margin:0 0 10px;text-wrap:balance}.sub{margin:0;color:var(--soft);font-size:17px}' +
    'h2{font-size:15px;margin:40px 0 4px;color:var(--soft);font-weight:600}ul{list-style:none;margin:0;padding:0}' +
    'li{display:grid;grid-template-columns:46px minmax(0,1fr) auto;gap:14px;align-items:start;padding:16px 0;border-bottom:1px solid var(--line)}' +
    '.when{text-align:center;font-size:13px;color:var(--soft)}.when b{display:block;font-size:24px;line-height:1.1;color:var(--ink);font-variant-numeric:tabular-nums}' +
    '.hot .when b{color:var(--hot)}.warm .when b{color:var(--warm)}.what small{display:block;color:var(--soft);font-size:13px}' +
    '.what a,.what>b{font-weight:600;font-size:18px;text-decoration:none;overflow-wrap:anywhere}.what a:hover{text-decoration:underline}.what p{margin:2px 0 0}.what .subj{color:var(--soft);font-size:14px}.what .warn{color:var(--hot);font-size:14px}' +
    'button{font:inherit;font-size:14px;min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:8px;background:none;color:inherit;cursor:pointer}button:hover{border-color:var(--ink)}' +
    'button:focus-visible,a:focus-visible{outline:2px solid currentColor;outline-offset:2px}.gone .when,.gone .what{opacity:.4}' +
    '.note{border:1px solid var(--line);border-radius:8px;padding:10px 14px;margin:16px 0 0;font-size:15px}footer{margin-top:44px;color:var(--soft);font-size:14px}' +
    '</style><main>' + inner + '</main>';
}

/** Mail apps only trust tables and inline styles, so that's all this uses. */
function lookMail_(m) {
  var font = 'font-family:Roboto,Helvetica,Arial,sans-serif;';
  var rows = m.items.map(function (i) {
    return '<tr><td style="' + font + 'padding:12px 0;border-top:1px solid #dddddd;vertical-align:top;width:54px;font-size:13px;color:#5d5f69">' +
      (i.d ? '<span style="font-size:22px;line-height:24px;font-weight:700;color:' + (i.tone === 'hot' ? '#b3261e' : '#1b1b1f') + '">' + esc_(i.d) + '</span><br>' + esc_(i.mon) : '') + '</td>' +
      '<td style="' + font + 'padding:12px 0;border-top:1px solid #dddddd;vertical-align:top;font-size:15px;line-height:21px;color:#1b1b1f">' +
      (i.url ? '<a href="' + esc_(i.url) + '" style="font-size:17px;font-weight:700;color:#1b1b1f">' + esc_(i.org) + '</a>' : '<b style="font-size:17px">' + esc_(i.org) + '</b>') +
      '<br>' + esc_(i.line) + (i.warning ? '<br><span style="color:#b3261e">' + esc_(i.warning) + '</span>' : '') + '</td></tr>';
  }).join('');
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px"><tr><td colspan="2" style="' + font + 'font-size:24px;line-height:30px;font-weight:700;color:#1b1b1f;padding:0 0 6px">' + esc_(m.title) + '</td></tr>' +
    (m.intro ? '<tr><td colspan="2" style="' + font + 'font-size:16px;line-height:23px;color:#1b1b1f;padding:0 0 14px">' + esc_(m.intro) + '</td></tr>' : '') + rows +
    (m.button ? '<tr><td colspan="2" style="padding:18px 0 0"><a href="' + esc_(m.button.url) + '" style="' + font + 'display:inline-block;background-color:#1b1b1f;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:13px 22px;border-radius:8px">' + esc_(m.button.label) + '</a></td></tr>' : '') +
    '<tr><td colspan="2" style="' + font + 'font-size:12px;color:#6b6d76;padding:22px 0 0">' + esc_(m.mark) + '</td></tr></table>';
}
