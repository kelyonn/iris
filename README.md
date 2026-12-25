<p align="center">
  <img src="docs/readme/banner.svg" width="100%" alt="Iris: a morning letter saying which two things need you today, marked up in red pencil.">
</p>

<p align="center">
  <b>One letter a day: which list you're on, what closes when, which jobs fit.</b><br>
  <sub>Iris reads a Gmail inbox buried in placement mail and writes to you about the few things that matter. Google Apps Script. No server, no cost.</sub>
</p>

<p align="center">
  <sub>
    <a href="#what-it-does">WHAT IT DOES</a> &nbsp;·&nbsp;
    <a href="#switch-it-on">SWITCH IT ON</a> &nbsp;·&nbsp;
    <a href="#make-it-yours">MAKE IT YOURS</a> &nbsp;·&nbsp;
    <a href="#how-it-works">HOW IT WORKS</a> &nbsp;·&nbsp;
    <a href="#privacy">PRIVACY</a>
  </sub>
</p>

<br>

<p align="center">
  <img src="docs/readme/page.png" width="49%" align="top" alt="The Iris page: a letter listing five things that need you, a week ahead and the shortlists it checked.">
  <img src="docs/readme/mails.png" width="49%" align="top" alt="Three Iris mails: the morning letter, a shortlist and a job that fits.">
</p>
<p align="center"><sub>Every name in these pictures is made up.</sub></p>

## What it does

| | |
|---|---|
| **Shortlists** | looks for your name, email and student number in every list, attached .xlsx, .csv and .txt files included |
| **Deadlines** | pulls dates and times out of the mail and warns you before they pass |
| **Documents** | keeps an unsigned one on your list until its "completed" mail comes |
| **Jobs** | scores job alerts and company career pages against the roles you want |
| **Letters** | one mail each morning, and a short one when something can't wait |

There's a second version for bills, renewals, trips and packages on [`after-college`](https://github.com/kelyonn/iris/tree/after-college).

## Switch it on

1. At [script.google.com](https://script.google.com), make a project called **Iris**.
2. Add script files named `Config`, `Code`, `Letter` and `LetterArt`, and paste in the files of the same name. In Project Settings, show the manifest and paste in `appsscript.json`, with your own time zone.
3. Fill in `ME` in `Config`. Iris won't run until it knows whose name to look for.
4. Run `buildBrief` and approve Google's access screen, then run `setupTriggers`. Run `sendTestLetter` to see a mail.
5. **Deploy → New deployment → Web app.** Execute as **Me**, access **Only myself**. Put the link in `PAGE_URL`, and bookmark it.

## Make it yours

[`Config.gs`](Config.gs) ships empty. Use the code and the design as you like, and bring your own details:

- **You:** your name, student number and what the letters call you.
- **Labels:** any Gmail label with the search that fills it.
- **Jobs:** the roles, places and pay you want, and the career pages to read.

The whole look is in [`Letter.gs`](Letter.gs), which only draws, so it works for other scripts too.

## How it works

```mermaid
flowchart LR
    clock(["every hour"]) --> build["buildBrief()"]
    build --> gmail[("Gmail")]
    build --> snap[("snapshot")]
    build --> mail["a letter to yourself"]
    you(["you open the page"]) --> get["doGet()"]
    get --> snap
    get -. "never" .-x gmail
```

The slow work happens on a timer. The page only reads the saved snapshot, so it opens at once.

`node test/run.js` runs the whole thing on made-up mail, with no Google account.

## Privacy

Iris runs in your own Google account and writes only to you. With access set to **Only myself**, nobody else can open the page. Your copy of `Config.gs` holds personal details, so keep it out of public repos.
