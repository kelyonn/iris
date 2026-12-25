/**
 * Made-up mail, written the way real senders write it. No real person, account
 * or order is in here. `at` is when it arrived, India time. `want` is what Iris
 * should read in it: null means it should be ignored.
 */
module.exports = [

  // ---- bills ----
  { at: '2026-12-20 09:10', from: 'Airtel <ebill@airtel.com>', subject: 'Your Airtel postpaid bill is ready', body: 'Dear Customer,\nYour bill for mobile number 98XXXXXX10 has been generated.\n\nBill date: 19-Dec-2026\nTotal amount due: Rs. 589.82\nDue date: 02-Jan-2027\n\nPay late and a late fee of Rs 100 applies. Set up AutoPay and save Rs 50.',
    want: { s: 'Bills', n: 'Airtel', a: '₹589.82', w: ['2027-01-02'] } },
  { at: '2026-12-16 03:22', from: 'HDFC Bank <Emailstatements.cc@hdfcbank.net>', subject: 'Your HDFC Bank Credit Card Statement ending 4821', body: 'Dear Cardholder, your credit card statement is attached.\n\nStatement Date   Payment Due Date   Total Dues   Minimum Amount Due\n16/12/2026   05/01/2027   12,345.00   620.00\n\nCredit limit Rs. 1,50,000. Payment received last month 8,200.00',
    want: { s: 'Bills', n: 'HDFC Bank', a: '₹12,345', w: ['2027-01-05'], id: '4821' } },
  { at: '2026-12-16 04:00', from: 'HDFC Bank <Emailstatements.cc@hdfcbank.net>', subject: 'Your HDFC Bank Credit Card Statement ending 9077', body: 'Your credit card statement is attached.\nPayment Due Date: 03 Jan 2027\nTotal Amount Due: ₹2,410.50\nMinimum Amount Due: ₹200.00',
    want: { s: 'Bills', n: 'HDFC Bank', a: '₹2,410.50', w: ['2027-01-03'], id: '9077' } },
  { at: '2026-12-22 11:00', from: '"BESCOM" <noreply@bescom.co.in>', subject: 'BESCOM Electricity Bill for Dec-2026', body: 'Consumer No: 5512098841. Your electricity bill for December 2026 is Rs.1,146/-. Last date to pay: 28.12.2026. Net payable Rs.1,146/-',
    want: { s: 'Bills', n: 'BESCOM', a: '₹1,146', w: ['2026-12-28'], id: '5512098841' } },
  { at: '2026-12-10 08:00', from: 'ACT Fibernet <billing@actcorp.in>', subject: 'Your ACT Fibernet broadband bill', body: 'Hi, your broadband bill of ₹1,061 is due on 24th December. Account ID: 104482919.',
    want: { s: 'Bills', n: 'ACT Fibernet', a: '₹1,061', w: ['2026-12-24'] } },
  { at: '2026-12-23 19:30', from: 'ACT Fibernet <billing@actcorp.in>', subject: 'Payment received', body: 'Thank you for your payment of ₹1,061 towards Account ID 104482919.',
    want: { s: 'Bills', n: 'ACT Fibernet', c: 'Paid' } },
  { at: '2026-12-26 07:00', from: 'Bajaj Finserv <noreply@bajajfinserv.in>', subject: 'EMI due reminder', body: 'EMI of Rs. 3,499 for loan account ending with 7765 will be auto-debited on 02/01/2027. Please keep enough balance.',
    want: { s: 'Bills', n: 'Bajaj Finserv', a: '₹3,499', w: ['2027-01-02'], p: 1 } },
  { at: '2026-12-21 09:00', from: 'Tata Power <ebill@tatapower.com>', subject: 'Your e-bill is ready', body: 'Your e-bill is attached as a password protected PDF. Open it with your consumer number.',
    want: { s: 'Bills', n: 'Tata Power', w: [] } },
  { at: '2026-12-27 21:14', from: 'Electricity Office <power.dept.notice@gmail.com>', subject: 'Electricity bill unpaid, power cut tonight', body: 'Dear consumer your electricity bill of Rs 2,180 is due today. Power will be disconnected at 9.30 PM tonight. Call officer now.',
    want: { s: 'Bills', a: '₹2,180', w: ['2026-12-27'], x: 1 } },
  { at: '2026-12-24 10:00', from: 'Jio <care@jio.com>', subject: 'JioFiber bill is generated', body: 'Bill amount: ₹0.00\nDue date: 05 Jan 2027',
    want: { s: 'Bills', n: 'Jio', c: 'Nothing to pay' } },
  // paid through another app, whose mail names the biller
  { at: '2026-12-25 12:00', from: 'CRED <protected@cred.club>', subject: 'Payment successful', body: 'Your credit card bill payment of ₹2,410.50 for HDFC Bank card was successful. It reaches the bank in a few hours.',
    want: { s: 'Bills', c: 'Paid', a: '₹2,410.50' } },

  // ---- subscriptions ----
  { at: '2026-12-27 06:00', from: 'Google Play <googleplay-noreply@google.com>', subject: 'Your trial for Google One will end on Dec 30, 2026', body: 'Hi,\nThis is a reminder that your trial for Google One (2 TB) on\nGoogle Play will end on Dec 30, 2026. You\'ll be automatically charged as\ndescribed below unless you cancel before then.\nSummary\nNext payment ₹650.00/month\nPayment date Dec 30, 2026',
    want: { s: 'Subscriptions', n: 'Google One', a: '₹650', w: ['2026-12-30'], p: 1 } },
  { at: '2026-12-27 10:00', from: 'HDFC Bank InstaAlerts <alerts@hdfcbank.net>', subject: 'Upcoming e-mandate debit', body: 'Dear Customer, INR 649.00 will be debited on 29/12/2026 from your card ending 4821 towards NETFLIX ENTERTAINMENT as per your e-mandate.',
    want: { s: 'Subscriptions', n: 'Netflix', a: '₹649', w: ['2026-12-29'], p: 1 } },
  { at: '2026-12-26 10:00', from: 'Spotify <no-reply@spotify.com>', subject: 'Your Premium plan renews soon', body: 'Your subscription renews on January 9, 2027 for ₹139.00. Total ₹139.00',
    want: { s: 'Subscriptions', n: 'Spotify', a: '₹139', w: ['2027-01-09'], p: 1 } },
  { at: '2026-12-24 08:00', from: 'Raindrop <hi@raindrop.example>', subject: 'Your trial ends tomorrow', body: 'Your Pro trial ends tomorrow. Add a card to keep it.',
    want: { s: 'Subscriptions', n: 'Raindrop', w: ['2026-12-25'] } },
  { at: '2026-12-19 08:00', from: 'Google Play <googleplay-noreply@google.com>', subject: 'Your YouTube Premium subscription will renew', body: 'Your YouTube Premium subscription will renew on Jan 3, 2027. You will be charged ₹149.00.',
    want: { s: 'Subscriptions', n: 'YouTube Premium', a: '₹149', w: ['2027-01-03'], p: 1 } },
  { at: '2026-12-22 08:00', from: 'Google Play <googleplay-noreply@google.com>', subject: 'Your YouTube Premium subscription will be canceled', body: 'Your YouTube Premium subscription on Google Play will be canceled on Jan 3, 2027.',
    want: { s: 'Subscriptions', n: 'YouTube Premium', c: 'Cancelled' } },

  { at: '2026-12-23 08:00', from: 'Screenly Team <team@screenly.example>', subject: 'Your Screenly Pro trial ends tomorrow', body: 'Continue with Pro to keep dictation, cloud sync and more.',
    want: { s: 'Subscriptions', n: 'Screenly Pro', w: ['2026-12-24'] } },
  { at: '2026-12-24 09:00', from: 'Screenly Team <team@screenly.example>', subject: 'Your Screenly Pro trial ended', body: 'Keep using free features, or upgrade to Pro.',
    want: { s: 'Subscriptions', n: 'Screenly Pro', c: 'Ended' } },
  { at: '2026-12-18 08:00', from: 'Clipcast <noreply@clipcast.example>', subject: 'Add payment details before Clipcast Business trial ends', body: 'Hi, we hope you\'re enjoying your Clipcast Business trial. Heads up, your trial ends on January 2, 2027. What do I need to do?',
    want: { s: 'Subscriptions', w: ['2027-01-02'] } },
  { at: '2026-12-02 05:30', from: 'ChatThing <noreply@chatthing.example>', subject: 'Your plan will not renew', body: 'Your plan will not renew and will be canceled, but is still available until the end of your billing period on January 5, 2027. You can renew your subscription.',
    want: { s: 'Subscriptions', c: 'Cancelled' } },

  // ---- renewals ----
  { at: '2026-12-15 08:00', from: 'Hostinger <billing@hostinger.example>', subject: 'Domain renewal reminder: mybrand.in', body: 'Your domain mybrand.in expires on 2027-01-06. Renewal price: ₹899.00. Renew it to keep your site.',
    want: { s: 'Renewals', n: 'Hostinger', a: '₹899', w: ['2027-01-06'], id: 'MYBRAND.IN' } },
  { at: '2026-12-27 08:00', from: 'Jio <care@jio.com>', subject: 'Your plan expires in 3 days', body: 'Your Jio prepaid plan expires in 3 days. Recharge with ₹349 to keep calls and data on.',
    want: { s: 'Renewals', n: 'Jio', a: '₹349', w: ['2026-12-30'] } },
  { at: '2026-12-12 08:00', from: 'Parivahan <noreply@parivahan.gov.in>', subject: 'PUC certificate about to expire', body: 'The pollution certificate for vehicle no KA03XX1234 is valid upto 14-01-2027. Please renew.',
    want: { s: 'Renewals', n: 'Parivahan', w: ['2027-01-14'], id: 'KA03XX1234' } },

  // ---- rent ----
  { at: '2026-12-28 08:30', from: 'Suresh Owner <suresh.flat204@gmail.com>', subject: 'Rent for January', body: 'Hi, please transfer the rent of Rs 18,000 by the 5th. Maintenance is extra this month. Thanks',
    want: { s: 'Rent', n: 'Suresh Owner', a: '₹18,000', w: ['2027-01-05'] } },
  { at: '2026-12-26 09:00', from: 'MyGate <noreply@mygate.com>', subject: 'Society maintenance due', body: 'Your maintenance charges for flat no B-204 are due on 31 Dec 2026. Amount payable: ₹3,250',
    want: { s: 'Rent', n: 'MyGate', a: '₹3,250', w: ['2026-12-31'] } },

  // ---- insurance ----
  { at: '2026-12-18 10:00', from: 'ACKO <hello@acko.com>', subject: 'Your bike insurance is expiring on 08 Jan 2027', body: 'Your policy number DBCR00412345678 expires on 08 Jan 2027. Renewal premium: ₹1,412 incl. GST.',
    want: { s: 'Insurance', n: 'ACKO', a: '₹1,412', w: ['2027-01-08'], id: 'DBCR00412345678' } },
  { at: '2026-12-20 10:00', from: 'LIC of India <noreply@licindia.in>', subject: 'Premium due intimation', body: 'Policy No. 884512077. Premium due of Rs.8,240.00 for your policy. Due Date: 28/01/2027. Grace period 30 days.',
    want: { s: 'Insurance', n: 'LIC of India', a: '₹8,240', w: ['2027-01-28'], id: '884512077' } },
  { at: '2026-12-01 10:00', from: 'Star Health <renewals@starhealth.in>', subject: 'Health insurance renewal reminder', body: 'Policy no P/141/2027/00321 renewal due date 20-12-2026. Total premium ₹9,876.',
    want: { s: 'Insurance', n: 'Star Health', a: '₹9,876', w: ['2026-12-20'] } },
  { at: '2026-12-19 10:00', from: 'Star Health <renewals@starhealth.in>', subject: 'Your policy has been renewed', body: 'We received your premium of ₹9,876. Policy no P/141/2027/00321 is active till 19-12-2027.',
    want: { s: 'Insurance', n: 'Star Health', c: 'Renewed' } },

  // ---- travel ----
  { at: '2026-12-05 21:00', from: 'IRCTC <ticketadmin@irctc.co.in>', subject: 'Booking Confirmation on IRCTC, Train: 12658', body: 'PNR No.: 4512345678. Train 12658. Date of Booking: 05-Dec-2026. Scheduled Departure: 28-Dec-2026 22:40 hrs from KSR BENGALURU. Date of Journey: 28-Dec-2026. Class 3A. Total fare Rs 1,245.00',
    want: { s: 'Travel', n: 'IRCTC', w: ['2026-12-28 22:40'], id: '4512345678' } },
  { at: '2026-11-10 13:00', from: 'IndiGo <reservations@customer.goindigo.in>', subject: 'Your IndiGo Itinerary - QXWZRT', body: 'PNR/Booking Reference: QXWZRT. Booking is confirmed. BLR to VTZ, 6E 512. Departure: Thu, 14 Jan 2027, 06:15 hrs. Return VTZ to BLR, 6E 513. Departure: Sun, 17 Jan 2027, 20:30 hrs.',
    want: { s: 'Travel', n: 'IndiGo', w: ['2027-01-14 06:15', '2027-01-17 20:30'], id: 'QXWZRT' } },
  { at: '2026-12-20 13:00', from: 'IndiGo <reservations@customer.goindigo.in>', subject: 'Change to your flight, PNR QXWZRT', body: 'The time of your flight has changed. PNR: QXWZRT. New departure: 14 Jan 2027, 07:05 hrs. Return departure: 17 Jan 2027, 20:30 hrs.',
    want: { s: 'Travel', n: 'IndiGo', w: ['2027-01-14 07:05', '2027-01-17 20:30'], id: 'QXWZRT' } },
  { at: '2026-12-12 13:00', from: 'Airbnb <automated@airbnb.com>', subject: 'Reservation confirmed for Goa', body: 'Your reservation is confirmed. Check-in Friday, January 29, 2027 2:00 PM. Checkout Sunday, January 31, 2027 11:00 AM. Confirmation code HMABC12345. Total ₹9,800',
    want: { s: 'Travel', n: 'Airbnb', w: ['2027-01-29 14:00'], id: 'HMABC12345' } },
  { at: '2026-12-14 13:00', from: 'redBus <noreply@redbus.in>', subject: 'Bus ticket: Bengaluru to Mysuru', body: 'Ticket no: TS8J33420091. Journey Date: 02/01/2027. Boarding time 11:30 PM.',
    want: { s: 'Travel', n: 'redBus', w: ['2027-01-02'], id: 'TS8J33420091' } },
  { at: '2026-12-22 13:00', from: 'redBus <noreply@redbus.in>', subject: 'Ticket cancelled', body: 'Your bus ticket TS8J33420091 is cancelled. Ticket no: TS8J33420091. Refund of ₹640 in 5 days.',
    want: { s: 'Travel', n: 'redBus', c: 'Cancelled', id: 'TS8J33420091' } },

  // ---- packages ----
  { at: '2026-12-26 14:00', from: '"Amazon.in" <shipment-tracking@amazon.in>', subject: 'Shipped: "USB-C Hub 7-in-1"', body: 'Your package has shipped. Arriving Monday. Order # 408-1112223-4445556. Track your package.',
    want: { s: 'Packages', n: 'Amazon', w: ['2026-12-28'], id: '40811122234445556' } },
  { at: '2026-12-25 14:00', from: 'Flipkart <noreply@nct.flipkart.com>', subject: 'Your order has been shipped', body: 'Order ID OD433221100998877. Delivery by Wed, 30 Dec. Pay on delivery ₹1,299',
    want: { s: 'Packages', n: 'Flipkart', a: '₹1,299', w: ['2026-12-30'], id: 'OD433221100998877' } },
  { at: '2026-12-23 14:00', from: 'Myntra <updates@myntra.com>', subject: 'Your order is on its way', body: 'Order No: 1180022334. Expected delivery 27 Dec - 29 Dec.',
    want: { s: 'Packages', n: 'Myntra', w: ['2026-12-27'], id: '1180022334' } },
  { at: '2026-12-27 18:00', from: 'Myntra <updates@myntra.com>', subject: 'Delivered: your Myntra order', body: 'Your order 1180022334 has been delivered.',
    want: { s: 'Packages', n: 'Myntra', c: 'Delivered' } },

  // ---- mail that must be ignored ----
  { at: '2026-12-26 10:00', from: 'LinkedIn <jobs-noreply@linkedin.com>', subject: 'Your job is expiring on Dec 29: Product Analyst', body: 'Apply to your saved jobs before they expire on Dec 29.', want: null },
  { at: '2026-12-26 10:00', from: 'Shoes <news@shoes.example>', subject: '15% off, before it expires', body: 'Your points expire on 31 Dec 2026. Shop now.', want: null },
  { at: '2026-12-26 10:00', from: 'Some App <hello@app.example>', subject: 'Do not miss out: start your free trial', body: 'Start your free trial today. Cancel any time before the trial ends.', want: null },
  { at: '2026-12-26 10:00', from: 'Hiring Team <support@tests.example>', subject: 'Your invite to the hiring test expires in 1 days', body: 'This is a reminder that you were invited to complete this assessment. The link will expire in 1 days.', want: null },
  { at: '2026-12-26 10:00', from: 'Google Play <googleplay-noreply@google.com>', subject: 'Updates to Google Play Terms of Service', body: 'On January 14, 2027, we are making some changes to our Terms and our privacy policy. Your subscription is not affected.', want: null },
  { at: '2026-12-26 10:00', from: 'Broker <no-reply@broker.example>', subject: 'Weekly account statement 2026-12-14 - 2026-12-19', body: 'The account statement for the period 2026-12-14 - 2026-12-19 is attached.', want: null },
  { at: '2026-12-26 10:00', from: 'Newsletter <hi@letter.example>', subject: 'Confirm your subscription to Design Weekly', body: 'Confirm your subscription. The link works until tomorrow.', want: null },
  { at: '2026-12-26 10:00', from: 'IndiGo <offers@goindigo.in>', subject: 'Fares starting ₹1,499', body: 'Book your flight by 31 Dec 2026 for a departure date between 15 Jan and 30 Mar.', want: null },
  { at: '2026-12-26 10:00', from: 'Rest Club <hello@restclub.example>', subject: 'Something arrived for you, open it', body: 'NOTICE. BILL DUE SUN 03.01.2027. Your annual energy bill is here. Amount payable: one good nap.', want: null },
  { at: '2026-12-26 10:00', from: 'Swiggy <noreply@swiggy.in>', subject: 'Your Swiggy order was delivered', body: 'Your order was delivered at 9:10 PM. Rate it.', want: null },
  { at: '2026-12-26 10:00', from: 'HDFC Bank InstaAlerts <alerts@hdfcbank.net>', subject: 'OTP for your transaction', body: '482913 is the OTP. Total amount due 1,200.00', want: null },
  { at: '2026-12-26 10:00', from: 'Placement Cell <placements@college.example>', subject: 'Campus drive registration', body: 'Register by 29 December 2026. Report to the seminar hall at 9:00 AM. Your resume is due on the portal.', want: null },
  { at: '2026-12-26 10:00', from: 'BWSSB <bills@bwssb.example>', subject: 'Water bill for December', body: 'Your water bill is attached. Amount payable: see the PDF. BILL DUE 04.01.2027.',
    want: { s: 'Bills', n: 'BWSSB', a: '', w: ['2027-01-04'] } },
  { at: '2026-12-26 10:00', from: 'Model Hub <website@hub.example>', subject: 'Password reset', body: 'We received a password reset request. This link will expire in 24 hours.', want: null },
  { at: '2026-12-26 10:00', from: 'Chat App <no-reply@chat.example>', subject: 'A friend shared a chat with you', body: 'You have been invited to a view only copy. This invite will expire after 30 days.', want: null },
  { at: '2026-12-26 10:00', from: 'Student Deals <hello@deals.example>', subject: 'Important: your account expires today', body: 'All you have to do is verify your student status. Your account expires today.', want: null },
  { at: '2026-12-26 10:00', from: 'Cloud Plus <plus@cloud.example>', subject: 'last chance: 12 months at no cost', body: 'your student offer expires dec 31', want: null },
  { at: '2026-12-26 10:00', from: 'Bank HR <hr@bank.example>', subject: 'Final step to complete your application', body: 'Use this code to confirm your identity: 112233. The verification code will expire in 10 minutes.', want: null },
  { at: '2026-12-26 10:00', from: 'Repo Host <noreply@repo.example>', subject: 'A friend invited you to their project', body: 'You can accept or decline this invitation. This invitation will expire in 7 days.', want: null },
  { at: '2026-12-26 10:00', from: 'Ravi <ravi@friends.example>', subject: 'Trip photos', body: 'The hotel was great. See you on 2 January, dinner is on me.', want: null }
];
