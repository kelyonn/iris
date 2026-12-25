/**
 * ============================================================================
 * IRIS, AFTER COLLEGE - your settings
 * ============================================================================
 *
 * It ships empty on purpose. Everything works with this file as it is, so fill
 * in only what you want. Your copy will hold personal details, so don't push it
 * to a public repo. What Iris looks for in your mail is in Scopes.gs.
 */

/** What the letters call you, e.g. 'Sam'. Empty means no name. */
var YOUR_NAME = '';

/** Gmail labels to put on the mail Iris recognises: the kind, then your label.
 *  Leave a kind out and its mail gets no label. */
var LABELS = {
  // 'Bills': 'My bills',
  // 'Travel': 'My trips',
};

/**
 * Things that never send you a mail. Rent is the usual one. Remove the two
 * slashes and change the details. "day" repeats monthly; add "month" for once
 * a year. "scope" must be the name of a block in Scopes.gs.
 */
var REPEATS = [
  // { scope: 'Rent',      name: 'Rent',           amount: '₹10,000', day: 1 },
  // { scope: 'Insurance', name: 'Bike insurance', amount: '₹1,000',  day: 1, month: 6 },
];

/** When Iris may mail you. 24-hour clock, India time. */
var MORNING_HOUR = 8;               // the morning brief
var ALL_CLEAR_MAIL = false;         // true to get one on days with nothing due too
var LAST_CALL_HOUR = 18;            // one more reminder for anything due today and still open
var HOURS_BEFORE = 4;               // a trip with a time gets one more this many hours before
var QUIET_FROM = 23, QUIET_TO = 7;  // no alerts in between, except a trip about to start

/** Senders who write 01/05/2027 to mean 5 January. Everyone else is read as day first. */
var MONTH_FIRST = [];

/** Only your own Google account can see the page or press its buttons. */
var ONLY_ME = true;
