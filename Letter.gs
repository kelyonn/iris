/**
 * ============================================================================
 * LETTER - the look for Iris: a letter on a desk, and airmail in your inbox
 * ============================================================================
 *
 * Only looks live here. Nothing in this file reads mail, saves anything or
 * sends anything, so any version of Iris can use it: copy Letter.gs and
 * LetterArt.gs into the project and call the functions below.
 *
 *   letterPage_(v)  -> HTML for the web page
 *   letterFirst_()  -> HTML for the page before the first brief exists
 *   letterMail_(v)  -> { html, inlineImages } for GmailApp.sendEmail
 *
 * Words you pass in are escaped here, except the fields marked HTML. Build
 * those with ltEsc_, ltLink_, ltUnder_, ltCircle_ (page) and ltEsc_, ltMark_,
 * ltBold_ (mail).
 *
 * letterPage_ takes:
 *   { day, date, note, stampDate, title, sign,
 *     quiet: true shows the postcard; then say: [HTML, ...] is its text
 *     paras: [{ html: HTML, sub, pen }]        one paragraph and its red note
 *     week:  { title, days: [{ dow, d, items: [{ name, note, url }] }] }
 *     slip:  { title, note, rows: [{ name, mark, state: 'on'|'?'|'off', url }] }
 *     ads:   { title, note, items: [{ title, by, strong, rest, label, url }],
 *              moreTitle, more: [{ title, by, note, url }], foot }
 *     ps:    [HTML, ...]
 *     foot:  [text, text] }
 * Leave out a part and it isn't drawn.
 *
 * letterMail_ takes:
 *   { kind, preview, date, time, title, paras: [HTML, ...],
 *     rows: [{ when, hot, name, line, url }],
 *     enclosed: { label, name, line, url },
 *     button: { label, url }, sign, mark }
 *   kind picks the stamp: iris, list, d3, d24, job, offer, test, clear.
 *   sign picks the handwriting: go, well, quick, tonight, look, fingers, quiet, talk.
 *   mark is the last line, e.g. "Sent by Iris, your internship radar".
 * ============================================================================
 */

var LT_SIGNS = {
  "go": "Go get them. Iris",
  "well": "Well done. Iris",
  "quick": "Quickly now. Iris",
  "tonight": "Maybe tonight? Iris",
  "look": "Worth a look. Iris",
  "fingers": "Fingers crossed. Iris",
  "quiet": "Enjoy the quiet. Iris",
  "talk": "Talk soon. Iris"
};

/* ---------- small helpers ---------- */
function ltEsc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/(\d) (AM|PM)\b/g, '$1&nbsp;$2'); }
/** Only web addresses become links; anything else is dropped. */
function ltHref_(u) { return /^https?:\/\//i.test(String(u || '')) ? ltEsc_(u) : ''; }
function ltLink_(text, url) { var u = ltHref_(url); return u ? '<a href="' + u + '" target="_blank" rel="noopener">' + ltEsc_(text) + '</a>' : ltEsc_(text); }
/** Red pencil. end is the full stop or comma that has to stay beside it. */
function ltUnder_(text, end) { return '<span style="white-space:nowrap"><span class="mk"><b>' + ltEsc_(text) + '</b>' + LT_UNDER + '</span>' + ltEsc_(end) + '</span>'; }
function ltCircle_(text, end) { return '<span style="white-space:nowrap"><span class="mk" style="margin:0 12px"><b>' + ltEsc_(text) + '</b>' + LT_CIRCLE + '</span>' + ltEsc_(end) + '</span>'; }
function ltMark_(text) { return '<span style="font-weight:700;border-bottom:3px solid #b52c23">' + ltEsc_(text) + '</span>'; }
function ltBold_(text) { return '<b>' + ltEsc_(text) + '</b>'; }

/* ---------- the web page ---------- */
var LT_FONTS = "@import url('https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Homemade+Apple&family=Reenie+Beanie&display=swap');";
var LT_CSS = [
  ":root{--desk:#b9c8d6;--paper:#fbfcfd;--ink:#17243a;--mute:#52627a;--blue:#2c4f93;--red:#b52c23;--line:#c3cfdb;--slip:#eaf0f6;--slipl:#bccad8;--ad:#f4f1ea;--adl:#cfc8b8;--",
  "und:#9db0c6}@media(prefers-color-scheme:dark){:root{--desk:#0d141e;--paper:#18212e;--ink:#e8edf4;--mute:#a5b3c5;--blue:#94b1ee;--red:#ff8b7c;--line:#35445a;--slip:#202c3c",
  ";--slipl:#3b4b62;--ad:#262c36;--adl:#434b58;--und:#5d7494}}body{margin:0}*{box-sizing:border-box;min-width:0}a{color:inherit;text-decoration:underline;text-decoration-col",
  "or:var(--und);text-decoration-thickness:1.5px;text-underline-offset:5px}a:hover{text-decoration-color:var(--red)}.pg{min-height:100vh;background:var(--desk);color:var(--i",
  "nk);font-family:Newsreader,Georgia,serif;font-size:23px;line-height:1.55;padding:48px 24px 64px}.sh{position:relative;max-width:980px;margin:0 auto;background:var(--paper",
  ");box-shadow:0 1px 2px rgba(23,36,58,.2),0 30px 60px -18px rgba(23,36,58,.42);background-image:linear-gradient(180deg,rgba(60,84,112,0) 0,rgba(60,84,112,.07) 100%),linear",
  "-gradient(180deg,rgba(60,84,112,.09) 0,rgba(60,84,112,0) 100%);background-size:100% 90px,100% 60px;background-position:0 760px,0 850px;background-repeat:no-repeat}.air{he",
  "ight:12px;background:repeating-linear-gradient(-55deg,#b8342a 0 22px,var(--paper) 22px 38px,#2c4f93 38px 60px,var(--paper) 60px 76px)}.in{padding:40px 76px 56px}.top{disp",
  "lay:flex;justify-content:space-between;align-items:flex-start;gap:20px}.mast{font-family:\"Homemade Apple\",cursive;font-size:42px;line-height:1.35;color:var(--blue)}.top p",
  "{margin:6px 0 0;font-size:18px;line-height:1.45;color:var(--mute)}.stamp{width:240px;height:144px;flex:none}h1{font-size:54px;line-height:1.08;letter-spacing:-.022em;font",
  "-weight:400;margin:44px 0 30px;max-width:640px}.pr{display:grid;grid-template-columns:minmax(0,560px) minmax(0,1fr);column-gap:44px;row-gap:22px;align-items:start}.pr p{m",
  "argin:0}.pr .nt{align-self:start}.pen{font-family:\"Reenie Beanie\",cursive;color:var(--red);font-size:33px;line-height:.92;transform:rotate(-2.5deg);transform-origin:0 0;p",
  "adding-top:5px}.mk{position:relative;white-space:nowrap;display:inline-block}.mk svg{position:absolute;overflow:visible;pointer-events:none}.mk svg path{stroke-dasharray:",
  "600;animation:pen 1.1s .35s ease-out both}@keyframes pen{from{stroke-dashoffset:600}to{stroke-dashoffset:0}}b,strong{font-weight:600}h2{font-size:30px;line-height:1.15;fo",
  "nt-weight:500;letter-spacing:-.01em;margin:0}.en{margin-top:52px}.dy{display:grid;grid-template-columns:repeat(var(--n,7),minmax(0,1fr));border-top:1.5px solid var(--ink)",
  ";border-bottom:1px solid var(--line);margin-top:14px}.dy>div{border-left:1px solid var(--line);padding:8px 10px 12px;min-height:128px;font-size:16px;line-height:1.3;color",
  ":var(--mute)}.dy>div:first-child{border-left:0}.dy b{color:var(--ink);font-size:22px}.dy a{display:block;font-family:\"Reenie Beanie\",cursive;font-size:28px;line-height:.9",
  "2;color:var(--blue);text-decoration:none;margin-top:12px}.dy a small{display:block;font-size:23px;margin-top:4px}.slip{position:relative;background:var(--slip);padding:26",
  "px 30px 24px;box-shadow:0 1px 2px rgba(23,36,58,.22),0 10px 20px -8px rgba(23,36,58,.3);transform:rotate(-.7deg);max-width:640px;margin-left:-14px}.slip .clip{position:ab",
  "solute;top:-22px;right:44px;width:26px;height:66px}.slip p{margin:3px 0 12px;font-size:17px;color:var(--mute)}.li{display:flex;align-items:center;gap:14px;border-top:1px ",
  "solid var(--slipl);padding:9px 0;text-decoration:none;font-size:21px}.li svg{width:28px;height:24px;flex:none}.li span{margin-left:auto;font-size:17px;color:var(--mute)}.",
  "cl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:18px}.ad{background:var(--ad);padding:20px 22px 14px;box-shadow:0 1px 2px rgba(23,36,58,",
  ".25),0 8px 16px -8px rgba(23,36,58,.35);display:flex;flex-direction:column;font-size:18px;line-height:1.4}.ad:nth-child(1){grid-column:1/-1;padding:26px 30px 18px;transfo",
  "rm:rotate(.35deg)}.ad:nth-child(2){transform:rotate(-.8deg)}.ad:nth-child(3){transform:rotate(.7deg)}.ad:nth-child(4){transform:rotate(.6deg)}.ad:nth-child(5){transform:r",
  "otate(-.5deg)}.ad h3{font-size:27px;line-height:1.1;font-weight:600;letter-spacing:-.015em;margin:0 0 5px}.ad:nth-child(1) h3{font-size:42px}.ad .go{margin-top:auto;paddi",
  "ng:12px 0 10px;border-top:1px solid var(--adl);align-self:stretch;margin-top:12px}.sig{font-family:\"Homemade Apple\",cursive;font-size:46px;line-height:1.35;color:var(--bl",
  "ue);margin:44px 0 18px}.ps{font-size:19px;line-height:1.55;margin:0 0 14px;max-width:640px}.ft{font-size:15px;color:var(--mute);border-top:1px solid var(--line);padding-t",
  "op:14px;margin-top:26px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}.pc{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}.pc>svg{w",
  "idth:100%;height:100%;display:block;min-height:420px}.pc .tx{padding:34px 36px 30px}.pc h1{font-size:44px;margin:18px 0 14px}.pc p{margin:0 0 12px;font-size:21px}.pc .sig",
  "{font-size:36px;margin:14px 0 0}.pc .stamp{width:180px;height:108px}@media(max-width:820px){.pg{font-size:20px;line-height:1.52;padding:0 0 28px}.sh{box-shadow:0 10px 30p",
  "x -10px rgba(23,36,58,.4);background-position:0 640px,0 730px}.air{height:9px}.in{padding:22px 22px 32px}.mast{font-size:32px}.top p{font-size:16px;margin-top:2px}.stamp,",
  ".pc .stamp{width:144px;height:87px}h1{font-size:39px;margin:26px 0 20px}.pr{grid-template-columns:minmax(0,1fr);row-gap:0}.pr p{margin-bottom:6px}.pen{font-size:28px;marg",
  "in:-8px 0 14px;padding:0;text-align:right;transform:rotate(-1.5deg);transform-origin:100% 0}h2{font-size:28px}.en{margin-top:38px}.dy{grid-template-columns:minmax(0,1fr)}",
  ".dy>div{border-left:0;border-top:1px solid var(--line);min-height:0;display:flex;gap:16px;align-items:baseline;padding:7px 0}.dy>div:first-child{border-top:0}.dy>div.o{di",
  "splay:none}.dy .d{width:74px;flex:none;font-size:17px}.dy a{margin:0;font-size:27px;flex:1;display:flex;justify-content:space-between;gap:8px}.dy a small{margin:0;font-si",
  "ze:24px}.slip{margin:50px -8px 0;padding:22px 18px 16px}.slip .clip{right:26px}.li{font-size:19px;gap:10px}.li span{font-size:16px}.cl{grid-template-columns:minmax(0,1fr)",
  ";gap:14px;margin-left:-8px;margin-right:-8px}.ad,.ad:nth-child(1){padding:18px 18px 8px}.ad:nth-child(1) h3{font-size:33px}.ad h3{font-size:26px}.sig{font-size:36px;margi",
  "n:34px 0 14px}.ps{font-size:18px}.pc{grid-template-columns:minmax(0,1fr)}.pc>svg{min-height:0;height:250px}.pc .tx{padding:22px 22px 26px}.pc h1{font-size:36px}.pc p{font",
  "-size:19px}.pc .sig{font-size:27px;white-space:nowrap}}.sub{display:block;font-size:.8em;line-height:1.4;color:var(--mute);margin-top:7px}.pc .in2{padding:0}.more{margin-",
  "top:20px}.more a{display:flex;gap:14px;align-items:baseline;border-top:1px solid var(--line);padding:11px 0;text-decoration:none;font-size:20px;line-height:1.3}.more a:ho",
  "ver b{text-decoration:underline;text-underline-offset:4px}.more a>span:first-child{flex:1}.more small{display:block;font-size:17px;color:var(--mute)}.more i{font-style:no",
  "rmal;font-size:17px;color:var(--mute);text-align:right;max-width:40%}.fl{margin:16px 0 0;font-size:17px;line-height:1.5;color:var(--mute);max-width:640px}.sh,.ad,.slip{ov",
  "erflow-wrap:break-word}.dy a{overflow-wrap:anywhere}.env{max-width:560px;margin:0 auto;padding:0 20px}.env svg{width:100%;display:block;filter:drop-shadow(0 16px 22px rgb",
  "a(23,36,58,.35))}@media(prefers-reduced-motion:reduce){.mk svg path{animation:none}}"
].join('');
var LT_UNDER = "<svg style=\"left:-3px;bottom:-9px;width:calc(100% + 8px);height:13px\" viewBox=\"0 0 200 14\" preserveAspectRatio=\"none\" fill=\"none\" aria-hidden=\"true\"><path d=\"M2 8C40 2 90 3 196 5 150 6 90 8 40 13\" stroke=\"var(--red)\" stroke-width=\"2.6\" stroke-linecap=\"round\" vector-effect=\"non-scaling-stroke\"/></svg>";
var LT_CIRCLE = "<svg style=\"left:-14px;top:-5px;width:calc(100% + 28px);height:calc(100% + 10px)\" viewBox=\"0 0 200 60\" preserveAspectRatio=\"none\" fill=\"none\" aria-hidden=\"true\"><path d=\"M150 5C80-3 6 8 5 31S80 58 130 55 197 42 195 26 130 2 60 7\" stroke=\"var(--red)\" stroke-width=\"2.4\" stroke-linecap=\"round\" vector-effect=\"non-scaling-stroke\"/></svg>";
var LT_CLIP = "<svg class=\"clip\" viewBox=\"0 0 26 66\" fill=\"none\" stroke=\"#7d8fa3\" stroke-width=\"3\" stroke-linecap=\"round\" aria-hidden=\"true\"><path d=\"M19 20V50a7 7 0 0 1-14 0V13a8.500 8.500 0 0 1 17 0V54\"/></svg>";
var LT_TICKS = {
  "on": "<svg viewBox=\"0 0 28 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M3 13L10 20 26 2\" stroke=\"var(--red)\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
  "?": "<svg viewBox=\"0 0 28 24\" aria-hidden=\"true\"><text x=\"7\" y=\"22\" font-family=\"Reenie Beanie\" font-size=\"32\" fill=\"var(--blue)\">?</text></svg>",
  "off": "<svg viewBox=\"0 0 28 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M5 13C10 11 16 11 22 12\" stroke=\"#8a99ac\" stroke-width=\"2.6\" stroke-linecap=\"round\"/></svg>"
};
var LT_SEA = "<svg viewBox=\"0 0 480 430\" preserveAspectRatio=\"xMidYMid slice\" aria-hidden=\"true\"><rect width=\"480\" height=\"250\" fill=\"#d9e6ee\"/><rect y=\"120\" width=\"480\" height=\"70\" fill=\"#e9eef0\"/><circle cx=\"330\" cy=\"150\" r=\"34\" fill=\"#f2c14e\"/><rect y=\"215\" width=\"480\" height=\"215\" fill=\"#5f8bb3\"/><path d=\"M0 215C60 196 110 188 170 204S250 214 300 215Z\" fill=\"#8ea9bf\"/><path d=\"M296 232H366M306 246H356M300 262H372M314 280H350\" stroke=\"#f3dfa6\" stroke-width=\"5\" stroke-linecap=\"round\"/><g stroke=\"#86abcb\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M30 262H92M130 290H214M60 326H150M250 330H330M380 300H450M200 372H300M40 396H110M360 390H440\"/></g><path d=\"M150 268H232L216 292H168Z\" fill=\"#17243a\"/><path d=\"M188 262V176L236 256H188M182 262V196L152 256H182\" fill=\"#fdfdfb\"/></svg>";
var LT_ENVELOPE = "<svg viewBox=\"0 0 360 232\" aria-hidden=\"true\"><defs><pattern id=\"ab\" width=\"44\" height=\"12\" patternUnits=\"userSpaceOnUse\" patternTransform=\"skewX(-35)\"><rect width=\"13\" height=\"12\" fill=\"#b8342a\"/><rect x=\"22\" width=\"13\" height=\"12\" fill=\"#2c4f93\"/></pattern></defs><rect width=\"360\" height=\"232\" fill=\"#fbfcfd\"/><path d=\"M0 232L150 108H210L360 232Z\" fill=\"#eef3f7\"/><path d=\"M0 0H360L195 128Q180 138 165 128Z\" fill=\"#f4f7fa\" stroke=\"#c3cfdb\" stroke-width=\"1.5\"/><path d=\"M0 0H360V10H0ZM0 222H360V232H0Z\" fill=\"url(#ab)\"/><circle cx=\"180\" cy=\"126\" r=\"25\" fill=\"#b8342a\"/><circle cx=\"180\" cy=\"126\" r=\"19\" fill=\"none\" stroke=\"#8f221a\" stroke-width=\"2\"/><text x=\"181\" y=\"134\" text-anchor=\"middle\" font-family=\"Homemade Apple\" font-size=\"21\" fill=\"#fbe6e2\">I</text></svg>";
/** Stamp pictures: [paper color, drawing]. */
var LT_STAMPS = {
  "iris": ["#f4dba6", "<g transform=\"translate(40 52) scale(.40)\"><path d=\"M0 0C4 60-2 120 0 170\" stroke=\"#2f6f57\" stroke-width=\"9\" fill=\"none\"/><path d=\"M0 170C-30 130-36 80-52 40-30 70-8 110 0 170zM0 170C26 140 34 104 54 78 32 96 10 126 0 170z\" fill=\"#2f6f57\"/><path d=\"M0 0C-26-10-50-48-32-82-18-102 4-82 4-48zM0 0C26-10 50-48 32-82 18-102-4-82-4-48z\" fill=\"#5a78c9\"/><path d=\"M0 0C-20-28-20-72 0-96 20-72 20-28 0 0z\" fill=\"#86a0e3\"/><path d=\"M0 0C-20-12-68-8-78 26-84 56-60 74-44 62-24 48-12 24 0 0zM0 0C20-12 68-8 78 26 84 56 60 74 44 62 24 48 12 24 0 0z\" fill=\"#2a4d9b\"/><path d=\"M0 0C-22 14-28 48-13 70-6 80 6 80 13 70 28 48 22 14 0 0z\" fill=\"#3b60b4\"/><path d=\"M0 8C-5 22-5 34 0 44 5 34 5 22 0 8z\" fill=\"#f2b632\"/></g>"],
  "list": ["#d5e4dc", "<g transform=\"translate(40 62) rotate(38) translate(0 -29)\"><path d=\"M0 0C9 -3 13 -11 10 -18 2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><g transform=\"translate(40 62) rotate(66) translate(0 -29)\"><path d=\"M0 0C9 -3 13 -11 10 -18 2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><g transform=\"translate(40 62) rotate(94) translate(0 -29)\"><path d=\"M0 0C9 -3 13 -11 10 -18 2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><g transform=\"translate(40 62) rotate(122) translate(0 -29)\"><path d=\"M0 0C9 -3 13 -11 10 -18 2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><g transform=\"translate(40 62) rotate(150) translate(0 -29)\"><path d=\"M0 0C9 -3 13 -11 10 -18 2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><g transform=\"translate(40 62) rotate(-38) translate(0 -29)\"><path d=\"M0 0C-9 -3 -13 -11 -10 -18 -2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><g transform=\"translate(40 62) rotate(-66) translate(0 -29)\"><path d=\"M0 0C-9 -3 -13 -11 -10 -18 -2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><g transform=\"translate(40 62) rotate(-94) translate(0 -29)\"><path d=\"M0 0C-9 -3 -13 -11 -10 -18 -2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><g transform=\"translate(40 62) rotate(-122) translate(0 -29)\"><path d=\"M0 0C-9 -3 -13 -11 -10 -18 -2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><g transform=\"translate(40 62) rotate(-150) translate(0 -29)\"><path d=\"M0 0C-9 -3 -13 -11 -10 -18 -2 -15 -1 -8 0 0z\" fill=\"#2f6f57\"/></g><path d=\"M28 62L37 72 55 48\" fill=\"none\" stroke=\"#b8342a\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"],
  "d3": ["#f3cfc6", "<g stroke=\"#17243a\" stroke-width=\"3\" stroke-linejoin=\"round\"><path d=\"M20 24H60M20 100H60\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M24 26C24 46 37 52 37 62S24 78 24 98H56C56 78 43 72 43 62S56 46 56 26Z\" fill=\"#fdfdfb\"/></g><path d=\"M37.7 54.0H42.3L41.5 60H38.5Z\" fill=\"#b8342a\"/><path d=\"M28 96C28 79 36 73 40 71S52 79 52 96Z\" fill=\"#b8342a\"/><path d=\"M40 58V84\" stroke=\"#b8342a\" stroke-width=\"2\"/>"],
  "d24": ["#f4dba6", "<g stroke=\"#17243a\" stroke-width=\"3\" stroke-linejoin=\"round\"><path d=\"M20 24H60M20 100H60\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M24 26C24 46 37 52 37 62S24 78 24 98H56C56 78 43 72 43 62S56 46 56 26Z\" fill=\"#fdfdfb\"/></g><path d=\"M29.6 40.4H50.4L41.5 60H38.5Z\" fill=\"#b8342a\"/><path d=\"M28 96C28 87 36 83 40 81S52 87 52 96Z\" fill=\"#b8342a\"/><path d=\"M40 58V84\" stroke=\"#b8342a\" stroke-width=\"2\"/>"],
  "job": ["#d3dff0", "<g fill=\"none\" stroke=\"#2c4f93\" stroke-width=\"7\"><circle cx=\"40\" cy=\"40\" r=\"15\"/><path d=\"M40 55V100M40 84H54M40 97H51\" stroke-linecap=\"round\"/></g><circle cx=\"40\" cy=\"40\" r=\"4\" fill=\"#b8342a\"/>"],
  "offer": ["#1d3464", "<path d=\"M40 60L40 20\" stroke=\"#f2c14e\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-dasharray=\"20 5\"/><path d=\"M40 60L61 31\" stroke=\"#f7efe0\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-dasharray=\"16 6\"/><path d=\"M40 60L70 60\" stroke=\"#f2c14e\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-dasharray=\"14 5\"/><path d=\"M40 60L61 89\" stroke=\"#f7efe0\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-dasharray=\"16 6\"/><path d=\"M40 60L40 100\" stroke=\"#f2c14e\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-dasharray=\"20 5\"/><path d=\"M40 60L19 89\" stroke=\"#f7efe0\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-dasharray=\"16 6\"/><path d=\"M40 60L10 60\" stroke=\"#f2c14e\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-dasharray=\"14 5\"/><path d=\"M40 60L19 31\" stroke=\"#f7efe0\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-dasharray=\"16 6\"/><circle cx=\"40\" cy=\"60\" r=\"6\" fill=\"#f2c14e\"/>"],
  "test": ["#d3dff0", "<path d=\"M14 44H66V84H14Z\" fill=\"#fdfdfb\" stroke=\"#17243a\" stroke-width=\"3\" stroke-linejoin=\"round\"/><path d=\"M14 44L40 67 66 44\" fill=\"none\" stroke=\"#17243a\" stroke-width=\"3\" stroke-linejoin=\"round\"/><circle cx=\"40\" cy=\"68\" r=\"7\" fill=\"#b8342a\"/>"],
  "clear": ["#cfe0ea", "<circle cx=\"52\" cy=\"40\" r=\"9\" fill=\"#f2c14e\"/><path d=\"M0 70H80V124H0Z\" fill=\"#6f98bd\"/><path d=\"M26 78H56L50 88H32Z\" fill=\"#17243a\"/><path d=\"M40 76V46L56 72H40\" fill=\"#fdfdfb\"/>"]
};

function ltStamp_(kind, date) {
  var s = LT_STAMPS[kind] || LT_STAMPS.iris, holes = '', i;
  for (i = 0; i < 9; i++) holes += '<circle cx="' + (146 + i * 12.4).toFixed(1) + '" cy="4" r="4"/><circle cx="' + (146 + i * 12.4).toFixed(1) + '" cy="146" r="4"/>';
  for (i = 0; i < 13; i++) holes += '<circle cx="146" cy="' + (4 + i * 11.8).toFixed(1) + '" r="4"/><circle cx="245" cy="' + (4 + i * 11.8).toFixed(1) + '" r="4"/>';
  return '<svg class="stamp" viewBox="0 0 250 150" aria-hidden="true"><defs><mask id="ltperf" maskUnits="userSpaceOnUse" x="140" y="0" width="110" height="150"><rect x="146" y="4" width="99" height="142" fill="#fff"/><g fill="#000">' + holes + '</g></mask></defs>' +
    '<rect x="146" y="4" width="99" height="142" fill="#dfe7ef" mask="url(#ltperf)"/><rect x="156" y="14" width="79" height="122" fill="' + s[0] + '"/><g transform="translate(155.5 13)">' + s[1] + '</g>' +
    '<g fill="none" stroke="#6b7b92" stroke-width="2"><circle cx="112" cy="70" r="44"/><circle cx="112" cy="70" r="29"/><path d="M0 46c14-9 24 9 38 0s20-7 27-1M0 61c14-9 24 9 38 0s20-7 28-1M0 76c14-9 24 9 38 0s20-7 28-1M0 91c14-9 24 9 38 0s22-7 31-1"/></g>' +
    '<g fill="#6b7b92" font-family="Newsreader,Georgia,serif" font-weight="600" text-anchor="middle"><text x="112" y="76" font-size="17">' + ltEsc_(date) + '</text><text x="112.5" y="39" font-size="10" letter-spacing="1">IRIS</text><text x="112.5" y="108.500" font-size="10" letter-spacing="1">POST</text></g></svg>';
}

function ltShell_(inner) { return '<style>' + LT_FONTS + LT_CSS + '</style><div class="pg">' + inner + '</div>'; }

function letterPage_(v) {
  var hd = '<header class="top"><div><span class="mast">Iris</span><p>' + ltEsc_(v.day + ', ' + v.date) + (v.note ? '<br>' + ltEsc_(v.note) : '') + '</p></div>' + ltStamp_(v.quiet ? 'clear' : 'iris', v.stampDate) + '</header>';
  var rest = '';

  if (v.week && v.week.days.length) rest += '<section class="en"><h2>' + ltEsc_(v.week.title) + '</h2><div class="dy" style="--n:' + v.week.days.length + '">' +
    v.week.days.map(function (d) {
      return '<div class="' + (d.items.length ? '' : 'o') + '"><span class="d">' + ltEsc_(d.dow) + ' <b>' + ltEsc_(d.d) + '</b></span>' + d.items.map(function (x) {
        return '<a href="' + ltHref_(x.url) + '" target="_blank" rel="noopener">' + ltEsc_(x.name) + '<small>' + ltEsc_(x.note) + '</small></a>'; }).join('') + '</div>';
    }).join('') + '</div></section>';

  if (v.slip && v.slip.rows.length) rest += '<section class="en slip">' + LT_CLIP + '<h2>' + ltEsc_(v.slip.title) + '</h2>' + (v.slip.note ? '<p>' + ltEsc_(v.slip.note) + '</p>' : '') +
    v.slip.rows.map(function (l) {
      return '<a class="li" href="' + ltHref_(l.url) + '" target="_blank" rel="noopener">' + (LT_TICKS[l.state] || LT_TICKS.off) + '<span style="margin:0;font-size:inherit;color:inherit;font-weight:' + (l.state === 'on' ? 600 : 400) + '">' + ltEsc_(l.name) + '</span><span>' + ltEsc_(l.mark) + '</span></a>'; }).join('') + '</section>';

  if (v.ads) rest += '<section class="en"><h2>' + ltEsc_(v.ads.title) + '</h2>' + (v.ads.note ? '<p style="margin:6px 0 0;font-size:19px;line-height:1.5;color:var(--mute);max-width:680px">' + ltEsc_(v.ads.note) + '</p>' : '') +
    (v.ads.items.length ? '<div class="cl">' + v.ads.items.map(function (j) {
      return '<article class="ad"><h3>' + ltEsc_(j.title) + '</h3><span>' + ltEsc_(j.by) + '</span><span><b>' + ltEsc_(j.strong) + '</b>' + (j.rest ? '. ' + ltEsc_(j.rest) : '') + '</span>' +
        '<a class="go" href="' + ltHref_(j.url) + '" target="_blank" rel="noopener">' + ltEsc_(j.label) + '</a></article>'; }).join('') + '</div>' : '') +
    (v.ads.more && v.ads.more.length ? '<div class="more"><p style="margin:26px 0 10px"><b>' + ltEsc_(v.ads.moreTitle) + '</b></p>' + v.ads.more.map(function (j) {
      return '<a href="' + ltHref_(j.url) + '" target="_blank" rel="noopener"><span><b>' + ltEsc_(j.title) + '</b><small>' + ltEsc_(j.by) + '</small></span><i>' + ltEsc_(j.note) + '</i></a>'; }).join('') + '</div>' : '') +
    (v.ads.foot ? '<p class="fl">' + ltEsc_(v.ads.foot) + '</p>' : '') + '</section>';

  var ps = v.ps && v.ps.length ? '<p class="ps">P.S. ' + v.ps.join(' ') + '</p>' : '';
  var ft = '<div class="ft">' + (v.foot || []).map(function (t) { return '<span>' + ltEsc_(t) + '</span>'; }).join('') + '</div>';
  var sig = '<div class="sig">' + ltEsc_(LT_SIGNS[v.sign] || 'Iris') + '</div>';

  if (v.quiet) return ltShell_('<div class="sh"><div class="air"></div><div class="pc">' + LT_SEA + '<div class="tx">' + hd + '<h1>' + ltEsc_(v.title) + '</h1>' +
    (v.say || []).map(function (p) { return '<p>' + p + '</p>'; }).join('') + sig + '</div></div><div class="in" style="padding-top:0;padding-bottom:28px">' + rest + (ps ? '<div style="height:30px"></div>' + ps : '') + ft + '</div></div>');

  return ltShell_('<div class="sh"><div class="air"></div><div class="in">' + hd + '<h1>' + ltEsc_(v.title) + '</h1><div class="pr">' +
    (v.paras || []).map(function (p) { return '<p>' + p.html + (p.sub ? '<span class="sub">' + ltEsc_(p.sub) + '</span>' : '') + '</p><div class="pen">' + ltEsc_(p.pen || '').replace(/\n/g, '<br>') + '</div>'; }).join('') +
    '</div>' + rest + sig + ps + ft + '</div></div>');
}

function letterFirst_() {
  return ltShell_('<div class="env">' + LT_ENVELOPE + '<h1 style="margin-top:36px">Your first letter is on its way.</h1><p style="margin:0">No brief yet. Your first one lands within the hour.</p></div>');
}

/* ---------- the mails: tables and inline styles, so Gmail keeps them ---------- */
var LT_SERIF = "Georgia,'Noto Serif',serif";
function ltTable_(rows, style, w) { return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="' + (w || '100%') + '" style="border-collapse:separate;border-spacing:0;' + (style || '') + '"><tbody>' + rows + '</tbody></table>'; }
function ltCell_(inner, style, attrs) { return '<td' + (attrs || '') + ' style="padding:0;' + (style || '') + '">' + inner + '</td>'; }
function ltGap_(h) { return '<div style="height:' + h + 'px;line-height:' + h + 'px;font-size:1px">&nbsp;</div>'; }
function ltAir_() {
  var c = ['#b52c23', '#fbfcfd', '#2c4f93', '#fbfcfd'], h = '';
  for (var i = 0; i < 28; i++) h += ltCell_('&nbsp;', 'height:8px;line-height:8px;font-size:1px;background-color:' + c[i % 4]);
  return ltTable_('<tr>' + h + '</tr>');
}

function letterMail_(v) {
  var imgs = {}, F = 'font-family:' + LT_SERIF + ';', IN = '#17243a', MU = '#52627a';
  function pic(name, alt, style, w) {
    var a = LETTER_ART[name]; if (!a) return '';
    imgs[name] = Utilities.newBlob(Utilities.base64Decode(a.png), 'image/png', name + '.png');
    return '<img src="cid:' + name + '" alt="' + ltEsc_(alt) + '" width="' + (w || a.w) + '"' + (w ? '' : ' height="' + a.h + '"') + ' border="0" style="display:block;' + (style || '') + '">';
  }
  function link(text, url, style) { var u = ltHref_(url); return u ? '<a href="' + u + '" style="' + style + 'text-decoration:none">' + ltEsc_(text) + '</a>' : '<span style="' + style + '">' + ltEsc_(text) + '</span>'; }

  var stamp = pic('stamp_' + (LETTER_ART['stamp_' + v.kind] ? v.kind : 'iris'), '', 'margin-left:auto;');
  var head = ltTable_('<tr>' + ltCell_('<div style="' + F + 'font-size:15px;line-height:22px;color:' + MU + '">' + ltEsc_(v.date) + '<br>' + ltEsc_(v.time) + '</div>', 'vertical-align:top') + ltCell_(stamp, 'vertical-align:top;text-align:right;width:138px', ' width="138"') + '</tr>');
  var size = String(v.title).length > 22 ? 32 : 36;
  var body = head + '<div style="' + F + 'font-size:' + size + 'px;line-height:' + (size + 7) + 'px;letter-spacing:-.6px;color:' + IN + ';padding:14px 0">' + ltEsc_(v.title) + '</div>' +
    (v.paras || []).map(function (p) { return '<p style="margin:0 0 16px;' + F + 'font-size:18px;line-height:28px;color:' + IN + '">' + p + '</p>'; }).join('');

  if (v.rows && v.rows.length) body += ltTable_(v.rows.map(function (r) {
    return '<tr>' + ltCell_(ltEsc_(r.when), 'width:96px;padding:12px 10px 12px 0;border-top:1px solid #c3cfdb;vertical-align:top;' + F + 'font-style:italic;font-size:15px;line-height:22px;color:' + (r.hot ? '#b52c23' : MU), ' width="96"') +
      ltCell_(link(r.name, r.url, F + 'font-size:19px;line-height:24px;font-weight:700;color:' + IN + ';') + '<div style="' + F + 'font-size:15px;line-height:22px;color:' + MU + '">' + ltEsc_(r.line) + '</div>', 'padding:12px 0;border-top:1px solid #c3cfdb;vertical-align:top') + '</tr>'; }).join('')) + ltGap_(6);
  if (v.enclosed) body += ltTable_('<tr>' + ltCell_('<div style="' + F + 'font-style:italic;font-size:15px;line-height:21px;color:' + MU + '">' + ltEsc_(v.enclosed.label) + '</div>' +
      link(v.enclosed.name, v.enclosed.url, F + 'font-size:20px;line-height:26px;font-weight:700;color:' + IN + ';') +
      '<div style="' + F + 'font-size:15px;line-height:22px;color:' + MU + '">' + ltEsc_(v.enclosed.line) + '</div>', 'padding:14px 16px;background-color:#e4ebf2') + '</tr>') + ltGap_(18);
  if (v.button && ltHref_(v.button.url)) body += ltTable_('<tr>' + ltCell_('<a href="' + ltHref_(v.button.url) + '" style="display:block;padding:14px 18px;' + F + 'font-size:17px;line-height:22px;font-weight:700;color:#ffffff;text-decoration:none;text-align:center">' + ltEsc_(v.button.label) + '</a>', 'background-color:#2c4f93;border-radius:2px') + '</tr>');
  if (LT_SIGNS[v.sign]) body += '<div style="' + F + 'font-style:italic;font-size:20px;line-height:28px;color:#4169bd;padding-top:12px">' + pic('sign_' + v.sign, LT_SIGNS[v.sign]) + '</div>';

  var html = '<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:transparent">' + ltEsc_(v.preview) + new Array(60).join('&#847;&zwnj;&nbsp;') + '</div>' +
    '<div style="max-width:520px">' + ltAir_() + (v.kind === 'clear' ? pic('sea', '', 'width:100%;height:auto;', 520) : '') +
    ltTable_('<tr>' + ltCell_(body, 'padding:18px 20px') + '</tr>', 'background-color:#f3f6f9') + ltAir_() + ltGap_(14) +
    '<div style="' + F + 'font-size:12px;line-height:18px;color:#5f6b80">' + ltEsc_(v.mark) + '</div></div>';
  return { html: html, inlineImages: imgs };
}
