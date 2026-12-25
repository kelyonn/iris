<p align="center">
  <img src="docs/readme/banner-after-college.svg" width="100%" alt="Iris, After college: three calm cards, bills, travel and packages, each listing what is due.">
</p>

<p align="center">
  <b>A letter every morning: what's due, what's booked, what's arriving.</b><br>
  <sub>The After college version of Iris. It goes through your Gmail for bills, renewals, trips and packages, and writes to you before they're due. Google Apps Script. No server, no cost.</sub>
</p>

<p align="center">
  <sub>
    <a href="#what-it-watches">WHAT IT WATCHES</a> &nbsp;·&nbsp;
    <a href="#switch-it-on">SWITCH IT ON</a> &nbsp;·&nbsp;
    <a href="#make-it-yours">MAKE IT YOURS</a> &nbsp;·&nbsp;
    <a href="#add-something-new">ADD SOMETHING NEW</a> &nbsp;·&nbsp;
    <a href="#how-it-works">HOW IT WORKS</a> &nbsp;·&nbsp;
    <a href="#privacy">PRIVACY</a>
  </sub>
</p>

<br>

The college version lives on [`main`](https://github.com/kelyonn/iris/tree/main). The two run side by side as separate scripts.

## What it watches

| | Catches | Closes itself when |
|---|---|---|
| **Bills** | power, phone, broadband, credit cards, EMIs | a "payment received" mail comes, from the biller or your payment app |
| **Subscriptions** | renewals, trials about to charge you, bank e-mandate notices | it's cancelled, ended or paid |
| **Renewals** | domains, recharges, licences, pollution certificates | it's renewed |
| **Rent** | rent, society maintenance, agreements running out | it's paid |
| **Insurance** | health, bike, car and life premiums and expiry | it's renewed |
| **Travel** | flights, trains, buses, stays, changed times, return legs | it's cancelled or it has started |
| **Packages** | arrival dates, cash on delivery amounts | it's delivered, cancelled or returned |

Anything can also be closed with **Done** on the page. Mail it recognises can get a Gmail label of your own.

**When it writes to you:** a brief at 8 AM on days when something is due, one alert when something new turns urgent, one last call at 6 PM for anything still open that day, and one four hours before a trip. Nothing between 11 PM and 7 AM, except a trip about to start.

## Switch it on

1. At [script.google.com](https://script.google.com), make a new project called **Iris After college**.
2. Add five script files named `Config`, `Scopes`, `Code`, `Look` and `Stamps`, and paste in the files of the same name. In Project Settings, show the manifest and paste in `appsscript.json`.
3. Run `setup` once and approve Google's access screen. It turns the timers on, reads your mail once and sends you a test letter full of made-up things. Run `testMail` any time to see another.
4. **Deploy → New deployment → Web app.** Execute as **Me**, access **Only myself**. Bookmark the link.

## Make it yours

[`Config.gs`](Config.gs) ships empty. Use the code and the design as you like, and bring your own details: your name, your Gmail labels, things like rent that never send a mail, and when it may write. Nothing in it is required.

## Add something new

Everything Iris watches is one block in [`Scopes.gs`](Scopes.gs). To add one:

1. Copy the block marked `COPY ME` and change the words to match a real mail you got.
2. Put its name in `TRY` and run `tryScope`. The log lists what it would catch. Nothing is saved or sent.
3. Set `on: true`. The next hourly run reads your older mail for it too.

```js
{
  name: 'Library', on: true,
  words: ['books on loan', 'library loan'],       // the mail says one of these
  dateAfter: ['return by', 'due date'],           // the date comes right after
  finished: { 'Returned': ['book returned'] },    // this mail closes it
  says: 'Return', said: 'Was due back', warn: 2, keep: 14
}
```

For something that never sends a mail, like rent to a landlord, add a line to `REPEATS` in `Config.gs`. If Iris picks up the wrong mail, add a phrase from it to that block's `never`.

## How it works

`buildBrief()` runs hourly. It reads only new mail, turns each one into a name, a date and an amount, and lets a newer mail about the same thing replace the older one. The page only reads what was saved, so it opens at once.

| File | What it's for |
|---|---|
| `Config.gs` | your details. Ships empty |
| `Scopes.gs` | what to watch, one block for each kind |
| `Code.gs` | the engine |
| `Look.gs` | the page and the mails, written as a letter. Swap it to change the design |
| `Stamps.gs` | the small pictures in the mails, made by `tools/make-stamps.mjs` |
| `test/` | made-up mail and checks. Run `node test/run.js` |

It goes by plain rules, so it can miss a mail that words things its own way. A bill whose date is only inside a PDF is listed under **No date in the mail**.

## Privacy

It runs in your own Google account and calls no other service. The page opens for you alone. Iris never shows a payment link, only the mail itself, and it warns you when a bill comes from a personal address. Your copy of `Config.gs` holds personal details, so keep it out of public repos.
