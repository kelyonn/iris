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

/**
 * The hero image behind the headline. buildBrief() picks one at random on
 * every build and caches it into your Drive (see resolveHeroForBuild_) -
 * NOT hotlinked from Wikimedia directly. That's a deliberate fix, not a
 * style choice: doGet() rendering an <img src="wikimedia URL..."> would
 * mean every visitor's own network has to reach Wikimedia, and plenty of
 * networks (school, corporate, some countries) block it outright. Fetching
 * once here on Google's own servers and re-serving from Drive means the
 * hero loads regardless of the viewer's network - and doGet() still never
 * makes a network call of its own, so the "loads instantly" invariant holds.
 *
 * Every entry is a real, verified public-domain painting, identified by its
 * Wikimedia Commons file name (the exact name Special:FilePath resolves -
 * check commons.wikimedia.org/wiki/Special:FilePath/<file> before adding a
 * new one). Add a fourth (or fortieth) by appending one object.
 */
var HERO_PAINTINGS = [
  { file: 'Frederic_Edwin_Church_-_Twilight_in_the_Wilderness.jpg', title: 'Twilight in the Wilderness', artist: 'Frederic Edwin Church', year: '1860' },
  { file: 'The_Icebergs_(Frederic_Edwin_Church),_1861_(color).jpg', title: 'The Icebergs', artist: 'Frederic Edwin Church', year: '1861' },
  { file: 'Caspar_David_Friedrich_-_Wanderer_above_the_Sea_of_Fog.jpeg', title: 'Wanderer above the Sea of Fog', artist: 'Caspar David Friedrich', year: '1818' },
  { file: 'The_Fighting_Temeraire,_JMW_Turner,_National_Gallery.jpg', title: 'The Fighting Temeraire', artist: 'J. M. W. Turner', year: '1839' },
  { file: 'Cole_Thomas_The_Oxbow_(The_Connecticut_River_near_Northampton_1836).jpg', title: 'The Oxbow', artist: 'Thomas Cole', year: '1836' },
  { file: 'Albert_Bierstadt_-_Among_the_Sierra_Nevada,_California_-_Google_Art_Project.jpg', title: 'Among the Sierra Nevada, California', artist: 'Albert Bierstadt', year: '1868' },
  { file: 'Thomas_Moran_-_Grand_Canyon_of_the_Yellowstone_-_Smithsonian.jpg', title: 'Grand Canyon of the Yellowstone', artist: 'Thomas Moran', year: '1872' }
];


/* ==========================================================================
 * STORAGE KEYS
 *
 * Why one property per category instead of a single blob: PropertiesService
 * limits each VALUE to 9KB. Three categories x 12 items in one JSON object
 * runs ~12KB and throws on write. Splitting per category keeps each value
 * around 5KB, with no chunking machinery to maintain.
 * ========================================================================== */

var PROP_META      = 'iris.meta';        // { builtAt, account, counts, hero }
var PROP_CAT_PREFIX = 'iris.cat.';       // + category key -> array of items
var PROP_LAST_BUILD = 'iris.lastBuild';  // epoch ms of last successful build
var PROP_HERO_CACHE = 'iris.heroCache';  // { folderId, files: { <painting file>: driveFileId } }


/* ==========================================================================
 * PART 1 - buildBrief(): the scheduled builder.
 * Searches Gmail, applies labels, windows the results, saves the snapshot.
 * ========================================================================== */

/**
 * Runs on a trigger (and you can run it by hand any time). Everything slow
 * happens here so that doGet() has nothing to do but read and render.
 */
function buildBrief() {
  var props = PropertiesService.getUserProperties();
  var now = Date.now();

  // The rolling window floor. Nothing older than this appears in the brief.
  var windowStart = now - WINDOW_HOURS * 60 * 60 * 1000;

  // When was the last brief? On the very first run there's no value, so we
  // pretend the last build was exactly one window ago - that way your first
  // brief arrives populated with the last 24h rather than eerily empty.
  var stored = props.getProperty(PROP_LAST_BUILD);
  var lastBuild = stored ? Number(stored) : windowStart;

  // Clamp the "new" boundary to the window floor. This matters when the script
  // has been paused (or you were on vacation and triggers quietly failed):
  // without the clamp, lastBuild could be 5 days back and "New since last
  // brief" would dump 5 days of mail on you. With it, the window stays a true
  // rolling 24h no matter how long the gap was.
  var newSince = Math.max(lastBuild, windowStart);

  var seenThreadIds = {};  // thread id -> true. Drives cross-category dedup.
  var snapshotCats = {};
  var counts = {};

  for (var i = 0; i < CATEGORIES.length; i++) {
    var cat = CATEGORIES[i];
    var result = { newItems: [], earlierItems: [] };

    try {
      result = collectCategory_(cat, newSince, windowStart, seenThreadIds);
    } catch (err) {
      // One malformed query (or a label permission hiccup) shouldn't take the
      // whole brief down. Log it, render that category empty, carry on.
      console.error('Iris: category "' + cat.key + '" failed: ' + err);
    }

    snapshotCats[cat.key] = {
      newItems: result.newItems,
      earlierItems: result.earlierItems
    };
    counts[cat.key] = result.newItems.length + result.earlierItems.length;

    console.log('Iris: ' + cat.title + ' - ' + result.newItems.length +
                ' new, ' + result.earlierItems.length + ' earlier');
  }

  // --- Write the snapshot -------------------------------------------------
  // Categories first, meta last. Meta is what doGet() checks to decide whether
  // a brief exists at all, so writing it last means a partial failure renders
  // as "no brief yet" rather than as a half-populated, misleading page.
  for (var j = 0; j < CATEGORIES.length; j++) {
    var k = CATEGORIES[j].key;
    props.setProperty(PROP_CAT_PREFIX + k, JSON.stringify(snapshotCats[k]));
  }

  // Hero image: pick a painting and make sure a Drive-cached copy exists.
  // Deliberately after the categories (so one slow/failed image fetch can
  // never take the actual mail data down with it) and still inside
  // buildBrief() - never doGet() - so the page itself stays instant.
  var hero = resolveHeroForBuild_();

  props.setProperty(PROP_META, JSON.stringify({
    builtAt: now,
    account: getAccountEmail_(),
    counts: counts,
    hero: hero
  }));

  // Only now - after everything is safely written - do we advance the window.
  // If any of the above threw, lastBuild stays put and the next run re-covers
  // the same span. A failed build must never silently burn a window of mail.
  props.setProperty(PROP_LAST_BUILD, String(now));

  console.log('Iris: brief built at ' + new Date(now));
}


/**
 * Searches one category, labels every match, and buckets the in-window threads
 * into new / earlier.
 *
 * @param {Object} cat            a CATEGORIES entry
 * @param {number} newSince       epoch ms; newer than this = "new"
 * @param {number} windowStart    epoch ms; older than this = dropped
 * @param {Object} seenThreadIds  mutated. Thread ids already claimed by an
 *                                earlier category.
 * @return {{newItems: Array, earlierItems: Array}}
 */
function collectCategory_(cat, newSince, windowStart, seenThreadIds) {
  var threads = GmailApp.search(cat.query, 0, MAX_THREADS_PER_CATEGORY);

  // --- Label everything that matched -------------------------------------
  // Note this happens BEFORE any windowing, and independently of it. Labeling
  // is about keeping the mailbox tidy; the brief is about what's recent. A
  // thread from three days ago still deserves its label even though it will
  // never appear on the page.
  if (threads.length > 0) {
    try {
      var label = getOrCreateLabel_(cat.label);
      // addToThreads is batched - one API call per 100 threads, versus one per
      // thread with thread.addLabel(). On a busy category that's the difference
      // between a fast build and a slow one.
      for (var s = 0; s < threads.length; s += 100) {
        label.addToThreads(threads.slice(s, s + 100));
      }
    } catch (labelErr) {
      // Failing to label is annoying but survivable - still build the brief.
      console.error('Iris: labeling "' + cat.label + '" failed: ' + labelErr);
    }
  }

  // --- Window and bucket --------------------------------------------------
  // getMessagesForThreads is the batched read: one call for all threads,
  // instead of a round trip per thread.getMessages().
  var messagesByThread = GmailApp.getMessagesForThreads(threads);

  var newItems = [];
  var earlierItems = [];

  for (var t = 0; t < threads.length; t++) {
    var thread = threads[t];
    var id = thread.getId();

    // Cross-category dedup, first-category-wins in CATEGORIES order. A mail
    // that says both "hackathon" and "internship" gets BOTH Gmail labels (that
    // already happened above) but appears as exactly one card, in whichever
    // category is listed first. Without this you'd read the same item twice
    // and the counts would lie.
    if (seenThreadIds[id]) continue;

    var msgs = messagesByThread[t];
    if (!msgs || msgs.length === 0) continue;

    // Judge the thread by its newest message. A long recruiter thread that got
    // a reply an hour ago is fresh news, even if it started last week.
    var msg = msgs[msgs.length - 1];
    var ts = msg.getDate().getTime();

    if (ts <= windowStart) continue;  // older than the rolling window: drop

    seenThreadIds[id] = true;

    var item = {
      subject: truncate_(msg.getSubject() || '(no subject)', 120),
      sender: parseSender_(msg.getFrom()),
      ts: ts,                       // epoch ms - see doGet on why not a string
      snippet: makeSnippet_(msg),
      unread: msg.isUnread(),
      url: thread.getPermalink()    // deep link straight to the thread in Gmail
    };

    if (ts > newSince) {
      newItems.push(item);
    } else {
      earlierItems.push(item);
    }
  }

  // Newest first, then cap. Sorting before capping matters - otherwise the cap
  // would keep whatever order Gmail happened to return.
  newItems.sort(byTsDesc_);
  earlierItems.sort(byTsDesc_);

  return {
    newItems: newItems.slice(0, MAX_ITEMS_PER_CATEGORY),
    earlierItems: earlierItems.slice(0, MAX_ITEMS_PER_CATEGORY)
  };
}


function byTsDesc_(a, b) {
  return b.ts - a.ts;
}


/** Gets a label, creating it (and any parent) if needed. "Auto/Hackathons"
 *  creates a nested label under an "Auto" folder. */
function getOrCreateLabel_(name) {
  var label = GmailApp.getUserLabelByName(name);
  return label ? label : GmailApp.createLabel(name);
}


/** "Devfolio <hi@devfolio.co>" -> "Devfolio". Bare addresses pass through. */
function parseSender_(from) {
  if (!from) return 'Unknown sender';
  var match = from.match(/^\s*"?([^"<]*?)"?\s*<.+>\s*$/);
  var name = match && match[1] ? match[1].trim() : '';
  return truncate_(name || from.replace(/[<>]/g, '').trim(), 60);
}


/** A short, single-line preview of the message body. */
function makeSnippet_(msg) {
  var body = '';
  try {
    body = msg.getPlainBody() || '';
  } catch (e) {
    // Some messages (odd encodings, HTML-only with broken parts) throw here.
    // A missing snippet is a fine outcome; a failed build is not.
    return '';
  }
  // Collapse all whitespace runs - plain bodies are full of hard newlines and
  // padding that would otherwise render as a ragged mess inside the card.
  var flat = body.replace(/\s+/g, ' ').trim();
  return truncate_(flat, SNIPPET_LEN);
}


function truncate_(str, max) {
  if (!str) return '';
  return str.length <= max ? str : str.slice(0, max - 1).trim() + '...';
}


function getAccountEmail_() {
  try {
    return Session.getEffectiveUser().getEmail() || 'this account';
  } catch (e) {
    return 'this account';
  }
}


/* ==========================================================================
 * PART 2 - doGet(): the web app.
 *
 * Reads the snapshot. Renders HTML. Touches Gmail exactly zero times - that's
 * what makes the page load instantly instead of taking several seconds while
 * Gmail is searched live.
 * ========================================================================== */

function doGet() {
  var props = PropertiesService.getUserProperties();
  var metaRaw = props.getProperty(PROP_META);

  var html;
  if (!metaRaw) {
    html = renderEmptyShell_();
  } else {
    var meta = JSON.parse(metaRaw);
    var sections = [];
    for (var i = 0; i < CATEGORIES.length; i++) {
      var cat = CATEGORIES[i];
      var raw = props.getProperty(PROP_CAT_PREFIX + cat.key);
      var data = raw ? JSON.parse(raw) : { newItems: [], earlierItems: [] };
      sections.push({ cat: cat, data: data });
    }
    html = renderPage_(meta, sections);
  }

  // Apps Script serves web apps inside an iframe, and <meta> tags written into
  // the HTML string are stripped - they will NOT work. The viewport tag has to
  // go through this API or the phone layout silently breaks and you get a
  // zoomed-out desktop page on a 6" screen. Note: 'viewport' is the only meta
  // tag name addMetaTag() actually accepts - anything else throws at runtime.
  return HtmlService.createHtmlOutput(html)
    .setTitle('Iris - Daily Brief')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}


/**
 * Picks a painting (in random order) and returns a hero object ready to
 * store in the snapshot - { url, title, artist, year } - or null if every
 * single attempt failed. A missing hero never fails the build; it just
 * means a plainer header until the next one.
 */
function resolveHeroForBuild_() {
  var order = HERO_PAINTINGS.slice();
  // Fisher-Yates: try paintings in random order rather than always falling
  // back to the same second choice when the first pick's fetch fails.
  for (var i = order.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
  }

  for (var k = 0; k < order.length; k++) {
    try {
      return {
        url: getHeroDriveUrl_(order[k]),
        title: order[k].title,
        artist: order[k].artist,
        year: order[k].year
      };
    } catch (err) {
      console.error('Iris: hero fetch failed for "' + order[k].title + '": ' + err);
    }
  }

  console.error('Iris: every hero painting failed to fetch/cache this build.');
  return null;
}


/**
 * Returns a Drive-hosted, link-viewable URL for this painting, fetching and
 * caching it on first use. PropertiesService only ever stores the (tiny)
 * Drive file IDs here - never the image bytes themselves.
 */
function getHeroDriveUrl_(painting) {
  var props = PropertiesService.getUserProperties();
  var raw = props.getProperty(PROP_HERO_CACHE);
  var cache = raw ? JSON.parse(raw) : { folderId: null, files: {} };

  var cachedId = cache.files[painting.file];
  if (cachedId) {
    try {
      if (!DriveApp.getFileById(cachedId).isTrashed()) {
        return heroDriveViewUrl_(cachedId);
      }
    } catch (e) {
      // Deleted or otherwise inaccessible - fall through and re-fetch.
    }
  }

  var folder = getHeroFolder_(cache);
  // Persist the folder id right away, even if the fetch below fails, so a
  // repeated failure doesn't leave behind a new empty folder every build.
  props.setProperty(PROP_HERO_CACHE, JSON.stringify(cache));

  var response = UrlFetchApp.fetch(heroSourceUrl_(painting.file), { muteHttpExceptions: true });
  if (response.getResponseCode() !== 200) {
    throw new Error('HTTP ' + response.getResponseCode() + ' fetching ' + painting.file);
  }

  var file = folder.createFile(response.getBlob().setName(painting.file));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  cache.files[painting.file] = file.getId();
  props.setProperty(PROP_HERO_CACHE, JSON.stringify(cache));

  return heroDriveViewUrl_(file.getId());
}


/** Finds (or creates, once per account) the Drive folder Iris caches hero
 *  images into. */
function getHeroFolder_(cache) {
  if (cache.folderId) {
    try {
      return DriveApp.getFolderById(cache.folderId);
    } catch (e) {
      // Folder gone (e.g. manually deleted) - recreate below.
    }
  }
  var folder = DriveApp.createFolder('Iris Hero Images');
  cache.folderId = folder.getId();
  return folder;
}


/** Direct-viewable URL for a Drive file once it's shared "anyone with the
 *  link" - what the page's <img> tag actually points at. */
function heroDriveViewUrl_(fileId) {
  return 'https://lh3.googleusercontent.com/d/' + fileId;
}


/** Wikimedia Commons' direct-image-link endpoint - the ORIGINAL source
 *  getHeroDriveUrl_() fetches from once, server-side, to populate the Drive
 *  cache above. Never referenced directly by doGet() or the rendered page. */
function heroSourceUrl_(file) {
  return 'https://commons.wikimedia.org/wiki/Special:FilePath/' + file;
}


/** "Hackathons, Events & Placements" - a natural-language join of the
 *  category titles for the hero headline. Always all of them, regardless of
 *  which currently have items; this is what Iris covers, not a summary of
 *  today's mail. */
function joinTitles_(cats) {
  var titles = [];
  for (var i = 0; i < cats.length; i++) titles.push(cats[i].title);
  if (titles.length === 0) return '';
  if (titles.length === 1) return titles[0];
  if (titles.length === 2) return titles[0] + ' &amp; ' + titles[1];
  return titles.slice(0, -1).join(', ') + ' &amp; ' + titles[titles.length - 1];
}


function renderPage_(meta, sections) {
  var now = Date.now();
  var tz = Session.getScriptTimeZone();
  var builtAt = new Date(meta.builtAt);
  var stamp = Utilities.formatDate(builtAt, tz, 'h:mm a');
  var dateLabel = Utilities.formatDate(builtAt, tz, 'd MMM yyyy').toUpperCase();
  var isStale = (now - meta.builtAt) > STALE_AFTER_HOURS * 60 * 60 * 1000;
  var hero = meta.hero || null;
  var credit = hero ? (hero.title + ', ' + hero.artist + ', ' + hero.year + ' - public domain') : '';

  var body = '';
  for (var i = 0; i < sections.length; i++) {
    body += renderSection_(sections[i].cat, sections[i].data, now);
  }

  return '<style>' + css_() + '</style>' +
    '<div class="wrap">' +
      '<div class="hero-row">' +
        '<span class="side-label">' + escapeHtml_(stamp) + '</span>' +
        '<div class="hero">' +
          (hero ? '<img class="hero-img" src="' + escapeHtml_(hero.url) + '" alt="' + escapeHtml_(credit) + '">' : '') +
          (hero ? '<span class="hero-credit">' + escapeHtml_(credit) + '</span>' : '') +
          '<div class="hero-overlay">' +
            '<h1>Your Daily Brief</h1>' +
          '</div>' +
        '</div>' +
        '<span class="side-label">' + escapeHtml_(dateLabel) + '</span>' +
      '</div>' +
      (isStale ? '<p class="stale-note">Stale - has not rebuilt in over ' + STALE_AFTER_HOURS + 'h</p>' : '') +
      '<div class="content-row">' +
        '<span class="side-spacer"></span>' +
        '<div class="content-main">' +
          body +
          '<p class="ft">Iris &middot; ' + escapeHtml_(meta.account) + '</p>' +
        '</div>' +
        '<span class="side-spacer"></span>' +
      '</div>' +
    '</div>';
}


function renderSection_(cat, data, now) {
  var newItems = data.newItems || [];
  var earlierItems = data.earlierItems || [];
  var total = newItems.length + earlierItems.length;

  var inner;
  if (total === 0) {
    inner = '<div class="clear"><p>All clear</p></div>';
  } else {
    var counter = { n: 0 };
    inner = '';
    if (newItems.length > 0) {
      inner += renderItems_(newItems, now, counter);
    }
    if (earlierItems.length > 0) {
      inner += '<div class="divider">Earlier</div>';
      inner += renderItems_(earlierItems, now, counter);
    }
  }

  return '<section class="sec">' +
    '<div class="sec-hd">' +
      '<h2>' + escapeHtml_(cat.title) + '</h2>' +
      '<span class="rule"></span>' +
      '<span class="count" style="' + badgeStyle_(cat.accent) + '">' + total + '</span>' +
    '</div>' +
    inner +
  '</section>';
}


function renderItems_(items, now, counter) {
  var out = '';
  for (var i = 0; i < items.length; i++) {
    counter.n++;
    var it = items[i];
    var num = (counter.n < 10 ? '0' : '') + counter.n;
    var cls = 'card' + (it.unread ? '' : ' card-read');

    out += '<article class="' + cls + '">' +
      '<span class="num">' + num + '</span>' +
      '<div class="card-body">' +
        '<a class="subj" href="' + escapeHtml_(it.url) + '" target="_blank" rel="noopener">' +
          escapeHtml_(it.subject) +
        '</a>' +
        '<div class="meta">' +
          escapeHtml_(it.sender) +
          '<span class="sep"></span>' +
          escapeHtml_(relativeTime_(it.ts, now)) +
        '</div>' +
        (it.snippet ? '<p class="snip">' + escapeHtml_(it.snippet) + '</p>' : '') +
      '</div>' +
    '</article>';
  }
  return out;
}


/** Shown before the very first buildBrief() has run. */
function renderEmptyShell_() {
  return '<style>' + css_() + '</style>' +
    '<div class="wrap">' +
      '<p class="eyebrow">Your Daily Brief</p>' +
      '<h1 class="empty-h1">Daily Brief</h1>' +
      '<div class="clear">' +
        '<p>No brief yet</p>' +
        '<p class="clear-hint">Run buildBrief() once in the Apps Script editor to populate this page.</p>' +
      '</div>' +
      '<p class="ft">Iris &middot; ' + escapeHtml_(getAccountEmail_()) + '</p>' +
    '</div>';
}


/**
 * "2h ago". Computed HERE, at render time - deliberately not stored in the
 * snapshot. If the builder baked in "2h ago", a page opened three hours after
 * the build would still claim "2h ago" and quietly lie about how fresh the
 * mail is. Storing epoch ms and deriving on render costs nothing and stays
 * honest no matter when you open the page.
 */
function relativeTime_(ts, now) {
  var secs = Math.max(0, Math.floor((now - ts) / 1000));
  if (secs < 60) return 'just now';
  var mins = Math.floor(secs / 60);
  if (mins < 60) return mins + 'm ago';
  var hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  return Math.floor(hrs / 24) + 'd ago';
}


/**
 * Subjects and sender names arrive from strangers running mass mailers. They
 * are untrusted text and go straight into HTML, so every single interpolated
 * value gets escaped. Not optional.
 */
function escapeHtml_(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


/** Tints the item count with the category accent, as plain text - no pill,
 *  no background fill. */
function badgeStyle_(accent) {
  var hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : '#888888';
  return 'color:' + hex;
}


/**
 * All styling, inline. No CDN dependency for layout or icons, no client JS -
 * the page still renders from the snapshot alone. Two deliberate exceptions:
 * the hero painting (a real Wikimedia image fetch) and this @import for the
 * two display faces (Archivo / Instrument Serif) the editorial look needs -
 * system fonts can't reproduce the italic-serif-as-accent-type treatment.
 * Both fail gracefully: a slow font or image load never blocks the text
 * underneath from being legible immediately.
 */
function css_() {
  return [
    '@import url(\'https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,500;0,600;0,700;0,800;1,600&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,600;1,700&display=swap\');',

    ':root{',
      '--bg:#e8e6e1;--card:#f7f4ee;--ink:#131211;--ink-2:#57534a;--ink-3:#a39683;',
      '--line:rgba(19,18,17,0.12);--shadow:0 20px 50px rgba(20,18,14,0.15);',
    '}',
    '@media (prefers-color-scheme:dark){:root{',
      '--bg:#15130f;--card:#211d17;--ink:#f3ede0;--ink-2:#c9bda3;--ink-3:#8f8570;',
      '--line:rgba(255,255,255,0.1);--shadow:0 20px 50px rgba(0,0,0,0.4);',
    '}}',

    '*{box-sizing:border-box;margin:0;padding:0;min-width:0}',
    'html{overflow-x:hidden}',
    'body{',
      'min-height:100vh;background:var(--bg);color:var(--ink);overflow-wrap:anywhere;',
      'font-family:\'Archivo\',-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
      '-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;',
      'font-feature-settings:"tnum" 1;line-height:1.5;',
    '}',

    /* min-width:0 overrides the flex/grid default of min-width:auto, which is
     * what lets a long sender name, subject, or snippet wrap instead of
     * forcing the page wider than the viewport; overflow-wrap:anywhere then
     * wraps mid-word if one single unbroken token is still too wide. */

    '.wrap{width:min(1600px,calc(100vw - 24px));margin:0 auto;padding:22px 12px 56px;overflow-x:hidden}',
    '@media (min-width:740px){.wrap{',
      'margin:0 auto;padding:32px 28px 60px;',
    '}}',

    '.eyebrow{',
      'text-align:center;font-size:11px;font-weight:700;letter-spacing:0.12em;',
      'text-transform:uppercase;color:var(--ink-3);margin-bottom:20px;',
    '}',

    /* Hero */
    '.hero-row{display:grid;grid-template-columns:24px 1fr 24px;align-items:center;gap:10px}',
    '@media (min-width:520px){.hero-row{grid-template-columns:40px 1fr 40px;gap:16px}}',
    '.side-label{',
      'writing-mode:vertical-rl;font-family:\'Archivo\',sans-serif;font-weight:800;',
      'font-size:16px;letter-spacing:0.03em;color:var(--ink);justify-self:center;',
      'white-space:nowrap;transform:rotate(180deg);transform-origin:center;',
    '}',
    '@media (min-width:520px){.side-label{font-size:20px}}',
    '@media (min-width:1100px){.side-label{font-size:22px;letter-spacing:0.04em}}',
    '.hero{position:relative;border-radius:4px;overflow:hidden;width:100%;height:clamp(280px,36vw,500px);background:var(--line)}',
    '.hero-img{width:100%;height:100%;object-fit:cover;display:block}',
    '.hero-credit{',
      'position:absolute;left:10px;bottom:8px;font-size:10px;color:rgba(255,255,255,0.75);',
      'text-shadow:0 1px 3px rgba(0,0,0,0.6);',
    '}',
    '.hero-overlay{',
      'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;',
      'pointer-events:none;padding:0 16px;',
    '}',
    '.hero-overlay h1{',
      'font-family:\'Cormorant Garamond\',Georgia,serif;font-style:italic;font-weight:700;',
      'font-size:46px;color:#d9aa2f;text-shadow:0 2px 7px rgba(0,0,0,0.6);',
      'text-align:center;line-height:0.98;letter-spacing:0.01em;',
    '}',
    '@media (min-width:520px){.hero-overlay h1{font-size:62px}}',
    '@media (min-width:740px){.hero-overlay h1{font-size:82px;text-shadow:0 3px 10px rgba(0,0,0,0.62)}}',

    '.stale-note{',
      'text-align:center;font-size:11.5px;color:var(--ink-3);margin-top:12px;',
    '}',

    '.sep{',
      'display:inline-block;width:3px;height:3px;border-radius:50%;',
      'background:var(--ink-3);margin:0 8px;vertical-align:middle;opacity:0.8;',
    '}',

    /* Section */
    '.content-row{display:grid;grid-template-columns:24px minmax(0,1fr) 24px;align-items:start;gap:10px;margin-top:26px}',
    '@media (min-width:520px){.content-row{grid-template-columns:40px minmax(0,1fr) 40px;gap:16px}}',
    '.side-spacer{display:block}',
    '.content-main{min-width:0;width:100%}',
    '.sec{margin-top:44px;width:100%;max-width:none}',
    '.sec-hd{display:flex;align-items:baseline;gap:12px;margin-bottom:18px;width:100%}',
    '.sec h2{',
      'font-family:\'Instrument Serif\',Georgia,serif;font-style:italic;font-weight:400;',
      'font-size:22px;color:var(--ink);white-space:nowrap;',
    '}',
    '@media (min-width:520px){.sec h2{font-size:26px}}',
    '.rule{height:1px;flex:1;background:var(--line)}',
    '.count{font-size:13px;font-weight:800;font-family:\'Archivo\',sans-serif;font-variant-numeric:tabular-nums}',
    '.divider{',
      'font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;',
      'color:var(--ink-3);margin:22px 0 12px;',
    '}',

    /* Item */
    '.card{display:grid;grid-template-columns:24px 1fr;gap:12px;padding:16px 0;border-top:1px solid var(--line)}',
    '@media (min-width:520px){.card{grid-template-columns:28px 1fr;gap:14px}}',
    '@media (min-width:1100px){.card{grid-template-columns:32px minmax(0,1fr);gap:18px;padding:18px 0}}',
    '.card:first-of-type{border-top:2px solid var(--ink)}',
    '.card-read{opacity:0.6}',
    '.card-body{width:100%;max-width:none}',
    '.num{',
      'font-family:\'Archivo\',sans-serif;font-weight:700;font-size:12px;',
      'color:var(--ink-3);padding-top:2px;',
    '}',
    '.subj{',
      'display:block;font-family:\'Archivo\',sans-serif;font-weight:700;font-size:16px;',
      'letter-spacing:-0.008em;line-height:1.35;color:var(--ink);text-decoration:none;',
    '}',
    '@media (min-width:1100px){.subj{font-size:18px;line-height:1.45}}',
    '@media (hover:hover){.subj:hover{text-decoration:underline;text-underline-offset:3px}}',
    '.meta{margin-top:7px;font-size:12px;color:var(--ink-3);font-weight:600;width:100%;max-width:none}',
    '.snip{margin-top:8px;font-size:13.5px;color:var(--ink-2);line-height:1.6;width:100%;max-width:none}',

    /* Empty state */
    '.clear{padding:20px 0 4px}',
    '.clear p{font-size:13.5px;color:var(--ink-3)}',
    '.clear-hint{margin-top:6px;font-size:12.5px;opacity:0.85}',
    '.empty-h1{',
      'font-family:\'Archivo\',sans-serif;font-weight:800;font-size:32px;',
      'letter-spacing:-0.02em;color:var(--ink);margin-bottom:24px;',
    '}',

    '.ft{',
      'text-align:center;margin-top:48px;font-family:\'Instrument Serif\',Georgia,serif;',
      'font-style:italic;font-size:14px;color:var(--ink-3);',
    '}'
  ].join('');
}


/* ==========================================================================
 * PART 3 - setup & maintenance
 * ========================================================================== */

/**
 * Run this ONCE, by hand, after pasting the file in. Safe to re-run any time -
 * for instance after changing the schedule strategy.
 */
function setupTriggers() {
  // Only remove Iris's own triggers. If this project ever gains another
  // scheduled function, blindly deleting every trigger would silently kill it.
  var existing = ScriptApp.getProjectTriggers();
  var removed = 0;
  for (var i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === 'buildBrief') {
      ScriptApp.deleteTrigger(existing[i]);
      removed++;
    }
  }

  var tz = Session.getScriptTimeZone();
  ScriptApp.newTrigger('buildBrief')
    .timeBased()
    .everyHours(1)
    .inTimezone(tz)
    .create();

  console.log('Iris: removed ' + removed + ' old trigger(s), installed ' +
              '1 hourly trigger in ' + tz + '. The page header always shows the ' +
              'real build time.');
}


/**
 * Debug helper. Wipes the snapshot and the window pointer, so the next
 * buildBrief() behaves exactly like a first run (everything in the last
 * WINDOW_HOURS shows up as "new"). Does not touch your mail or labels.
 */
function resetBrief() {
  var props = PropertiesService.getUserProperties();
  props.deleteProperty(PROP_META);
  props.deleteProperty(PROP_LAST_BUILD);
  for (var i = 0; i < CATEGORIES.length; i++) {
    props.deleteProperty(PROP_CAT_PREFIX + CATEGORIES[i].key);
  }
  console.log('Iris: snapshot cleared. Run buildBrief() to rebuild.');
}
