/**
 * ============================================================================
 * IRIS, AFTER COLLEGE - what it watches
 * ============================================================================
 *
 * This is the only file you edit. Each kind of thing Iris watches is one block
 * in SCOPES below. Code.gs reads the blocks, Look.gs draws the result.
 *
 * ADD A NEW ONE
 *   1. Copy the block called "COPY ME" at the end of SCOPES.
 *   2. Change its name and words to match a real mail you got.
 *   3. Put its name in TRY below, then Run tryScope. The log shows what it
 *      would catch. Nothing is saved, labelled or sent.
 *   4. Happy? Set on: true. The next hourly run picks it up by itself.
 *
 * SWITCH ONE OFF: set on: false.
 *
 * WHAT EACH LINE IN A BLOCK MEANS
 *   name       heading on the page, and the Gmail label (Auto/<name>)
 *   on         true or false
 *   words      a mail is about this if it says any of these
 *   from       bits of sender names or addresses that make it more certain
 *   never      skip a mail that says any of these
 *   dateAfter  the date that matters comes right after one of these. Best first
 *   moneyAfter the amount that matters is next to one of these. Best first
 *   idAfter    a number that tells two of them apart (card, policy, PNR, order)
 *   nameFrom   where the name is, if the sender isn't it. * marks the name
 *   finished   mail that closes it, grouped by what the page should say
 *   paysItself mail that says the money goes out on its own
 *   says       the verb before the date:     "Due tomorrow"
 *   said       the same once it has passed:  "Was due yesterday"
 *   warn       days before the date that it starts to need you
 *   keep       days to keep reminding you after the date, if it isn't closed
 *   lookBack   days of old mail to read the first time
 *   act        false if there is nothing to do, only something to know
 *   many       true if one mail can hold several dates (a return flight)
 *   undated    true to still show it when the mail has no date in it
 *   strict     true to skip a mail with no amount in it, unless its subject
 *              says one of the words. Keeps out newsletters that joke about bills
 *
 * Capital letters, extra spaces and hyphens don't matter in any list.
 * ============================================================================
 */

/** The scope tryScope() tries out. */
var TRY = 'Bills';

/**
 * Things that never send you a mail. Rent is the usual one. Remove the two
 * slashes and change the details. "day" repeats monthly; add "month" for once
 * a year. "scope" must be one of the names below.
 */
var REPEATS = [
  // { scope: 'Rent',      name: 'Rent',           amount: '₹18,000', day: 5 },
  // { scope: 'Insurance', name: 'Bike insurance', amount: '₹1,400',  day: 12, month: 3 },
];

var SCOPES = [

  {
    name: 'Bills', on: true,
    words: ['bill is generated', 'bill has been generated', 'bill is ready', 'your bill', 'bill payment', 'e-bill', 'ebill',
            'electricity bill', 'postpaid bill', 'broadband bill', 'gas bill', 'water bill', 'credit card statement',
            'payment due date', 'total amount due', 'amount payable', 'bill due', 'emi due', 'emi of', 'loan emi'],
    from: ['airtel', 'jio', 'bescom', 'tata power', 'act fibernet', 'actcorp', 'hdfc', 'icici', 'axis', 'sbi', 'kotak', 'cred', 'bwssb', 'indane'],
    never: ['bill of lading', 'account statement for the period', 'contract note'],
    dateAfter: ['payment due date', 'due date', 'last date to pay', 'due on', 'due by', 'pay by', 'pay before', 'payable by', 'is due', 'will be debited on', 'auto-debited on', 'due'],
    moneyAfter: ['total amount due', 'total dues', 'total due', 'amount payable', 'amount due', 'bill amount', 'net payable', 'emi of', 'emi amount', 'bill of', 'will be debited', 'payment of'],
    idAfter: ['card ending', 'ending with', 'ending in', 'card number', 'consumer number', 'consumer no', 'account id', 'account number', 'loan account', 'ending'],
    finished: {
      'Paid': ['payment received', 'received your payment', 'received a payment', 'payment successful', 'payment was successful', 'paid successfully', 'successfully paid', 'thank you for your payment', 'bill paid']
    },
    paysItself: ['will be auto-debited', 'will be debited', 'autopay is active', 'will be automatically paid', 'autopay is set'],
    says: 'Due', said: 'Was due', warn: 4, keep: 10, lookBack: 45, undated: true, strict: true
  },

  {
    name: 'Subscriptions', on: true,
    words: ['your subscription', 'subscription will renew', 'subscription renews', 'your membership', 'your trial', 'free trial ends', 'trial ends',
            'trial will end', 'next billing date', 'next payment', 'automatically charged', 'auto-renew', 'e-mandate', 'recurring payment', 'standing instruction', 'upcoming payment'],
    from: ['netflix', 'spotify', 'google play', 'apple', 'youtube', 'hotstar', 'prime', 'openai', 'notion', 'cult'],
    never: ['confirm your subscription', 'newsletter', 'start your free trial', 'invitation credits'],
    dateAfter: ['will renew on', 'renews on', 'will be charged on', 'will be debited on', 'next billing date', 'next payment date', 'payment date', 'will end on', 'ends on',
                'trial ends', 'trial will end', 'renewal date', 'debit date', 'due on', 'on or after', 'renews', 'expires on'],
    moneyAfter: ['next payment', 'will be charged', 'will be debited', 'renewal price', 'plan price', 'amount', 'total', 'renews at'],
    idAfter: [],
    nameFrom: ['trial for *', 'subscription to *', 'subscription for *', 'merchant name *', 'merchant *', 'towards *', 'your * subscription', 'your * trial', 'your * membership'],
    finished: {
      'Cancelled': ['subscription has been cancelled', 'subscription has been canceled', 'subscription will be cancelled', 'subscription will be canceled', 'plan will not renew', 'subscription is cancelled', 'subscription was canceled', 'membership has been cancelled'],
      'Ended': ['trial ended', 'trial has ended', 'subscription has ended'],
      'Paid': ['payment receipt', 'receipt for your payment', 'your receipt from', 'subscription has been renewed', 'payment was successful']
    },
    paysItself: ['will renew', 'renews', 'automatically charged', 'will be charged', 'will be debited', 'auto-renew'],
    says: 'Renews', said: 'Was set for', warn: 3, keep: 0, lookBack: 35
  },

  {
    name: 'Renewals', on: true,
    words: ['domain expires', 'domain will expire', 'domain name renewal', 'domain renewal', 'renewal notice', 'renewal reminder', 'due for renewal', 'plan expires',
            'plan will expire', 'pack expires', 'validity expires', 'recharge now', 'licence expires', 'license expires', 'licence expiry', 'puc certificate', 'pollution certificate',
            'registration expires', 'certificate expires', 'pass expires', 'about to expire', 'will expire on', 'expires on', 'expiring on'],
    from: ['godaddy', 'namecheap', 'hostinger', 'bigrock', 'cloudflare', 'parivahan', 'fastag', 'digilocker'],
    never: ['job', 'invite', 'assessment', 'reward points', 'coupon', 'voucher', 'otp', 'password', 'link will expire', 'offer expires', 'bonus'],
    dateAfter: ['expiry date', 'expiration date', 'will expire on', 'expires on', 'expiring on', 'valid till', 'valid until', 'valid upto', 'renew by', 'renew before', 'renewal date', 'renewal due date', 'expires in', 'will expire in', 'expire in', 'expires', 'expire'],
    moneyAfter: ['renewal price', 'renewal amount', 'renew for', 'renewal fee', 'recharge with', 'recharge of', 'total'],
    idAfter: ['vehicle number', 'vehicle no', 'registration number', 'mobile number', 'domain name', 'domain'],
    finished: {
      'Renewed': ['renewed successfully', 'successfully renewed', 'has been renewed', 'recharge successful', 'renewal confirmation', 'renewal is complete']
    },
    paysItself: ['will auto-renew', 'renew automatically', 'automatically renew'],
    says: 'Expires', said: 'Expired', warn: 10, keep: 15, lookBack: 60
  },

  {
    name: 'Rent', on: true,
    words: ['rent is due', 'rent due', 'house rent', 'rent for', 'monthly rent', 'rent reminder', 'rent payment', 'rental agreement', 'lease agreement', 'rent agreement', 'maintenance charges', 'maintenance bill', 'society maintenance'],
    from: ['nobroker', 'mygate', 'nestaway', 'zolo', 'stanza', 'adda'],
    never: ['flats for rent', 'house for rent', 'homes for rent', 'available for rent', 'property alert', 'rent a car'],
    dateAfter: ['due date', 'due on', 'due by', 'pay by', 'pay before', 'before', 'on or before', 'latest by', 'transfer by', 'agreement expires on', 'expires on', 'valid till', 'ends on', 'is due', 'by'],
    moneyAfter: ['rent of', 'rent amount', 'total amount', 'amount due', 'amount payable', 'maintenance of', 'rent is', 'rent'],
    idAfter: ['flat no', 'flat number', 'unit no'],
    finished: {
      'Paid': ['rent received', 'received the rent', 'received your rent', 'rent receipt', 'rent paid', 'rent payment successful', 'payment received', 'received your payment']
    },
    paysItself: ['will be auto-debited', 'will be debited'],
    says: 'Due', said: 'Was due', warn: 4, keep: 7, lookBack: 40
  },

  {
    name: 'Insurance', on: true,
    words: ['insurance policy', 'your policy', 'policy number', 'policy no', 'premium due', 'renewal premium', 'policy renewal', 'policy expires', 'policy is expiring', 'policy will expire',
            'health insurance', 'motor insurance', 'car insurance', 'bike insurance', 'two-wheeler insurance', 'term insurance', 'life insurance'],
    from: ['acko', 'digit', 'policybazaar', 'licindia', 'lic of india', 'hdfc ergo', 'hdfcergo', 'icici lombard', 'star health', 'niva bupa', 'tata aig', 'bajaj'],
    never: ['get a quote', 'buy now and save', 'compare plans'],
    dateAfter: ['premium due date', 'renewal due date', 'due date', 'policy expiry date', 'expiry date', 'expires on', 'will expire on', 'expiring on', 'valid till', 'valid upto', 'valid until', 'renew before', 'renew by', 'due on', 'end date', 'expires in', 'expiring in', 'expire in', 'expires', 'to midnight of'],
    moneyAfter: ['total premium', 'renewal premium', 'premium amount', 'premium payable', 'premium due', 'premium of', 'premium'],
    idAfter: ['policy number', 'policy no'],
    finished: {
      'Renewed': ['policy has been renewed', 'policy is renewed', 'successfully renewed', 'renewed successfully', 'premium received', 'received your premium', 'premium payment successful', 'premium receipt']
    },
    paysItself: ['will be auto-debited', 'will be debited'],
    says: 'Runs out', said: 'Ran out', warn: 14, keep: 15, lookBack: 60, undated: true
  },

  {
    name: 'Travel', on: true,
    words: ['pnr', 'e-ticket', 'eticket', 'boarding pass', 'your flight', 'flight booking', 'your itinerary', 'date of journey', 'journey date', 'bus ticket', 'train ticket',
            'hotel booking', 'your stay', 'reservation confirmed', 'reservation is confirmed', 'booking confirmed', 'booking is confirmed', 'booking confirmation', 'web check-in'],
    from: ['irctc', 'goindigo', 'indigo', 'air india', 'airindia', 'akasa', 'makemytrip', 'cleartrip', 'ixigo', 'redbus', 'airbnb', 'booking.com', 'oyo', 'agoda', 'goibibo'],
    never: ['fare sale', 'fares starting', 'flat off', 'interview', 'appointment'],
    dateAfter: ['scheduled departure', 'departure date', 'departure time', 'departure', 'departs', 'departing', 'date of journey', 'journey date', 'travel date', 'boarding time', 'check-in date', 'check-in', 'check in', 'pick-up'],
    moneyAfter: [],
    idAfter: ['pnr', 'booking id', 'booking reference', 'confirmation code', 'confirmation number', 'reservation code', 'ticket no'],
    finished: {
      'Cancelled': ['booking has been cancelled', 'booking is cancelled', 'booking cancelled', 'reservation cancelled', 'reservation has been cancelled', 'reservation canceled', 'ticket has been cancelled', 'ticket cancelled', 'ticket cancellation', 'cancellation confirmed', 'flight has been cancelled', 'flight is cancelled']
    },
    paysItself: [],
    says: 'Starts', said: 'Started', warn: 2, keep: 0, lookBack: 180, many: true, undated: true
  },

  {
    name: 'Packages', on: true, act: false,
    words: ['has shipped', 'has been shipped', 'shipped:', 'dispatched', 'out for delivery', 'arriving', 'on its way', 'expected delivery', 'estimated delivery', 'delivery by', 'tracking id', 'tracking number', 'shipment', 'your order', 'your package'],
    from: ['amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'delhivery', 'bluedart', 'dtdc', 'ekart', 'shopify', 'croma'],
    never: ['swiggy', 'zomato', 'blinkit', 'zepto', 'arriving soon in stores', 'pre-order'],
    dateAfter: ['arriving by', 'arriving on', 'arriving', 'expected delivery date', 'expected delivery', 'estimated delivery date', 'estimated delivery', 'delivery expected by', 'delivery by', 'delivered by', 'out for delivery', 'will arrive', 'arrives'],
    moneyAfter: ['pay on delivery', 'cash on delivery', 'cod amount'],
    idAfter: ['order id', 'order number', 'order no', 'order #', 'awb', 'tracking id', 'tracking number', 'order'],
    finished: {
      'Delivered': ['has been delivered', 'was delivered', 'delivered:', 'delivered successfully', 'successfully delivered', 'order delivered', 'package delivered'],
      'Cancelled': ['order has been cancelled', 'order cancelled', 'order was cancelled'],
      'Returned': ['refund initiated', 'refund has been processed', 'return picked up']
    },
    paysItself: [],
    says: 'Arrives', said: 'Was due', warn: 0, keep: 4, lookBack: 20
  },

  /* ---- COPY ME: a small, complete example. Library books. ---- */
  {
    name: 'Library', on: false,
    words: ['books on loan', 'library loan', 'overdue book'],
    dateAfter: ['return by', 'due date'],
    finished: { 'Returned': ['book returned', 'thank you for returning'] },
    says: 'Return', said: 'Was due back', warn: 2, keep: 14
  }

];

/** Skipped everywhere, when the subject line says any of these. */
var NEVER = ['% off', 'sale ends', 'sale is', 'limited time', 'last chance to save', 'promo code', 'coupon', 'free bonus', 'job alert', 'is hiring', 'your job', 'otp', 'one-time password', 'verification code', 'webinar'];

/** What Iris calls you. Leave it as '' for none. */
var YOUR_NAME = 'Kalyan';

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
