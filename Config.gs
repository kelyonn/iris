/**
 * ============================================================================
 * IRIS - your settings. This is the only file you need to edit.
 * ============================================================================
 *
 * It ships empty on purpose. Fill in ME, then add labels and jobs as you like.
 * Your copy will hold personal details, so don't push it to a public repo.
 */

/** Who you are. Used to greet you and to look for you on shortlists. */
var ME = {
  name: '',      // what the letters call you, e.g. 'Sam'. Empty is fine
  names: [],     // how lists may write your name, e.g. ['sam example', 'example, sam']
  ids: [],       // your roll or student number, e.g. ['ABC1XY23Z456']
  emails: []     // leave empty, Iris fills in the account it runs on
};

/** Your Gmail labels. Each hour, mail that matches a query gets its label.
 *  A query is what you'd type in Gmail's search box. Empty means no labelling. */
var CATEGORIES = [
  // { key: 'talks', label: 'My label', query: 'newer_than:2d -in:trash -"sent by iris" (webinar OR meetup)' },
];

/** The address of your web app, from Deploy > Manage deployments. The button in
 *  the morning mail opens it. */
var PAGE_URL = '';

/** When it writes, in the time zone set in appsscript.json. */
var MORNING_HOUR = 8;
var QUIET_FROM = 23, QUIET_TO = 7;

/** Company names Iris should recognise in a mail, longest first. Optional. */
var KNOWN_ORGS = [];

/* ---- Jobs. Leave JOB_TRACKS empty to switch the job finder off. ---------- */

/** The roles you want. A job needs JOB_MIN_SCORE points to show. */
var JOB_TRACKS = [
  // { re: /\b(data analyst|analytics)\b/i, pts: 6, why: 'Data' },
  // { re: /\b(designer|ux)\b/i,            pts: 5, why: 'Design' },
];
/** Extra points. "on" is where to look: 'role', 'loc' or 'all'. */
var JOB_BONUS = [
  // { re: /\bremote\b/i, on: 'all', pts: 2, why: 'Remote' },
];
var JOB_MIN_SCORE = 6;
var JOB_PING_SCORE = 8;       // from here on, a job gets its own mail

/** Titles to leave out, and the ones to keep even so. null means none. */
var JOB_SKIP = null;          // e.g. /\b(senior|lead|principal|director)\b/i
var JOB_KEEP = null;          // e.g. /\bteam lead trainee\b/i

var PAY_FLOOR_LPA = 0;        // lakhs a year. Jobs that list less are left out. 0 means no floor
var EXP_MAX_MIN_YEARS = 50;   // leave out jobs that ask for more years than this

/** Where you could work. null means anywhere. */
var HOME = null;              // always fine, e.g. /\bspringfield\b/i
var LOC_OK = null;            // also fine, e.g. /\bremote\b|anywhere/i
var LOC_FAR = null;           // never, e.g. /\b(us|europe) only\b/i

/** Career pages to read, as [name, system, board]. The board is the last part of
 *  the address, as in jobs.lever.co/<board>. Systems: greenhouse, lever, ashby,
 *  workable. */
var WATCHLIST = [
  // ['Example Co', 'greenhouse', 'exampleco'],
].map(function (w) { return { name: w[0], ats: w[1], board: w[2] }; });
