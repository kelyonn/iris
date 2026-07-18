/**
 * ============================================================================
 * IRIS - a private daily brief for a noisy Gmail account
 * ============================================================================
 *
 * WHAT THIS IS
 * ------------
 * Two things, in one file:
 *
 *   1. An auto-sorter. On a schedule, Iris searches Gmail for hackathon /
 *      event / placement mail and applies nested labels (Auto/Hackathons, ...)
 *      so the mailbox itself stays organized.
 *
 *   2. A private web page. A calm, card-based "daily brief" - modeled on the
 *      Dia browser's Morning Brief - that you pull up on your phone or laptop
 *      and glance at. Not an email. Not a notification. Just a URL.
 *
 * ARCHITECTURE (this is the important part)
 * -----------------------------------------
 *   buildBrief()  - runs on a schedule. Does ALL the slow work: searches Gmail,
 *                   applies labels, figures out what's new, and SAVES a
 *                   rendered snapshot (JSON) into PropertiesService.
 *
 *   doGet()       - the web-app endpoint. Reads the SNAPSHOT and renders HTML.
 *                   It NEVER touches Gmail. That's why the page loads instantly.
 *
 * If you only remember one rule while editing this file: no GmailApp call may
 * ever appear inside doGet() or anything it calls. The moment it does, the page
 * goes from ~instant to several seconds, and the whole design falls over.
 *
 * PRIVACY / ACCESS MODEL
 * ----------------------
 * Deployed as "Execute as: me" + "Who has access: Only myself", the web app URL
 * is useless to anyone else - Google checks the signed-in account before the
 * script ever runs. You access your brief simply by being signed into this
 * Google account in the browser you open the URL in. If you open the URL while
 * signed into a different account (or in a logged-out incognito window), Google
 * shows a sign-in / permission-denied page, not your mail. The URL is not a
 * secret you need to protect - the account is.
 *
 * DEPLOY STEPS (exact)
 * --------------------
 *   1. Go to https://script.google.com -> New project. Name it "Iris".
 *   2. Delete the stub Code.gs contents, paste this entire file in, hit Save.
 *   3. Pick `setupTriggers` from the function dropdown -> Run.
 *      Google will ask you to approve permissions. You'll see an "unverified
 *      app" warning - that's expected for your own private script. Click
 *      Advanced -> "Go to Iris (unsafe)" -> Allow. (It's your script, reading
 *      your own mail, and it can't send anything.)
 *   4. Pick `buildBrief` -> Run. This populates the first snapshot so the page
 *      isn't empty. Check the execution log - it prints per-category counts.
 *   5. Deploy -> New deployment -> gear icon -> Web app.
 *        Description:     Iris
 *        Execute as:      Me (your@gmail.com)
 *        Who has access:  Only myself          <-- do not skip this
 *      -> Deploy -> copy the Web app URL.
 *   6. Bookmark that URL on your laptop. On your phone, open it in Safari/Chrome
 *      -> Share -> "Add to Home Screen". It gets a proper title and a mobile
 *      layout, so it behaves like a little app.
 *
 *   Re-deploying after you edit this file: Deploy -> Manage deployments -> pencil
 *   icon -> Version: New version -> Deploy. The URL stays the same.
 *
 * TUNING
 * ------
 * The CATEGORIES array below is the whole configuration surface. The default
 * queries are deliberately broad, which means your first brief WILL over-match
 * (some newsletter that merely says "internship" will land in Placements). Look
 * at the first real brief, then tighten the queries. That's the intended flow.
 *
 * MULTI-ACCOUNT
 * -------------
 * Nothing here is hardcoded to one address - Iris stamps whichever account it
 * runs as into the snapshot and shows it in the page header. To cover a second
 * Gmail account, pick one:
 *
 *   (a) TWO DASHBOARDS. Paste this same file into a second Apps Script project
 *       under the second account and deploy it the same way. You get a second
 *       web app URL; keep one bookmark each. Each brief is fully independent
 *       and stamped with its own account name in the header. Simplest, and
 *       nothing leaves either account.
 *
 *   (b) ONE DASHBOARD. In the second account: Settings -> Forwarding -> add this
 *       account as a forwarding address (confirm it), then Settings -> Filters ->
 *       create filters matching the same keywords and check "Forward it to".
 *       Now the relevant mail from account #2 lands in account #1 and a single
 *       Iris deployment covers both. Downside: forwarded mail shows the
 *       original sender in the body but can render oddly in the sender field,
 *       and you're duplicating mail between accounts.
 *
 * Requires the V8 runtime (the default for any project created since 2020).
 * ============================================================================
 */


/* ==========================================================================
 * CONFIG - everything you'd want to change lives in this block.
 * ========================================================================== */

/**
 * Your categories. Add a fourth by appending one object - buildBrief() and
 * doGet() both just loop over this array, so nothing else needs to change.
 *
 *   key    - internal id. Used as the storage key. Keep it short, no spaces.
 *   title  - the heading shown on the page.
 *   label  - the Gmail label to apply. A slash makes it nested (a folder).
 *            Created automatically on first run if it doesn't exist.
 *   accent - the color for this section's item count. Mid-tone colors work
 *            best; they need to stay legible as plain text on both the light
 *            and dark themes.
 *   query  - a Gmail search query, exactly as you'd type into the Gmail search
 *            box. Notes on syntax:
 *              OR must be UPPERCASE. Lowercase "or" is treated as a keyword.
 *              "quoted phrases" match the whole phrase.
 *              -in:chat excludes Google Chat; -in:trash excludes deleted mail.
 *              from:(a OR b) matches sender address or display name.
 *              category:promotions / -category:promotions can help a lot if
 *                Gmail is already tabbing this mail sensibly for you.
 *
 * IMPORTANT - leave `newer_than:2d` on every query. It is not the time window;
 * it's a deliberate over-fetch. Gmail search can't filter by hour, so Iris
 * pulls 2 days of candidates and does the real windowing in code against
 * message timestamps. Removing it makes every build scan your whole mailbox.
 */
var CATEGORIES = [
  {
    key: 'hackathons',
    title: 'Hackathons',
    label: 'Auto/Hackathons',
    accent: '#7c6cf0',
    query: 'newer_than:2d -in:chat -in:trash (' +
           'hackathon OR hackathons OR devfolio OR unstop OR devpost OR ' +
           'hackerearth OR "dare2compete" OR "hack the" OR ideathon OR ' +
           'codefest OR "coding challenge"' +
           ')'
  },
  {
    key: 'events',
    title: 'Events',
    label: 'Auto/Events',
    accent: '#3fa796',
    query: 'newer_than:2d -in:chat -in:trash (' +
           'webinar OR meetup OR conference OR workshop OR "tech talk" OR ' +
           'summit OR symposium OR "guest lecture" OR bootcamp OR ' +
           '"register now" OR rsvp' +
           ')'
  },
  {
    key: 'placements',
    title: 'Placements',
    label: 'Auto/Placements',
    accent: '#e08a4c',
    query: 'newer_than:2d -in:chat -in:trash (' +
           'placement OR placements OR recruitment OR recruiter OR ' +
           'internship OR shortlist OR shortlisted OR "off campus" OR ' +
           '"on campus" OR "job opening" OR "we are hiring" OR ' +
           '"interview invitation" OR "application status" OR ctc' +
           ')'
  }
];

/** Hours (local, 24h clock) to run buildBrief. Google fires time-based
 *  triggers within roughly a one-hour window of the hour you name - a 10am
 *  trigger might actually run at 10:47. That's approximate by design and the
 *  rolling window handles it fine; the page always stamps the real build time
 *  so you can see exactly how fresh the brief is. */
var TRIGGER_HOURS = [10, 14, 18, 22];

/** The brief covers a rolling window this many hours wide. Anything older than
 *  this drops off entirely. 24 means the 10am brief still shows you last
 *  night's mail - nothing silently vanishes across the overnight gap. */
var WINDOW_HOURS = 24;

/** Max cards per category. This is a real constraint, not a style choice:
 *  PropertiesService caps each stored value at 9KB. At ~400 bytes per item,
 *  12 items lands around 5KB - comfortably under. Raising this much past ~20
 *  risks a write failure on a busy day. It's also just a nicer brief. */
var MAX_ITEMS_PER_CATEGORY = 12;

/** Snippet length, in characters. */
var SNIPPET_LEN = 140;

/** Threads examined per category per build. Gmail's search cap and the
 *  labeling batch size are both 100, so this keeps things to one clean pass. */
var MAX_THREADS_PER_CATEGORY = 100;

/** Snapshots older than this many hours get a muted "stale" mark in the header,
 *  so a silently-broken trigger is visible instead of confusing. */
var STALE_AFTER_HOURS = 7;


/* ==========================================================================
 * STORAGE KEYS
 *
 * Why one property per category instead of a single blob: PropertiesService
 * limits each VALUE to 9KB. Three categories x 12 items in one JSON object
 * runs ~12KB and throws on write. Splitting per category keeps each value
 * around 5KB, with no chunking machinery to maintain.
 * ========================================================================== */

var PROP_META      = 'iris.meta';        // { builtAt, account, counts }
var PROP_CAT_PREFIX = 'iris.cat.';       // + category key -> array of items
var PROP_LAST_BUILD = 'iris.lastBuild';  // epoch ms of last successful build


