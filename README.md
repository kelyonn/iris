<p align="center">
  <img src="docs/readme/banner.svg" width="100%" alt="Iris: three calm cards, hackathons, events and placements, each listing what is new.">
</p>

<p align="center">
  <b>Not an email. Not a notification. A page you open, glance at, and close.</b><br>
  <sub>Iris sorts a Gmail inbox buried in hackathon, event and placement mail, and serves a private daily brief of what actually changed. One Apps Script file. No server.</sub>
</p>

<p align="center">
  <sub>
    <a href="#overview">OVERVIEW</a> &nbsp;·&nbsp;
    <a href="#quick-start">QUICK START</a> &nbsp;·&nbsp;
    <a href="#how-it-works">HOW IT WORKS</a> &nbsp;·&nbsp;
    <a href="#the-one-rule">THE ONE RULE</a> &nbsp;·&nbsp;
    <a href="#deploy-it">DEPLOY IT</a> &nbsp;·&nbsp;
    <a href="#tuning">TUNING</a> &nbsp;·&nbsp;
    <a href="#privacy">PRIVACY</a>
  </sub>
</p>

<br>

<table>
  <tr>
    <td><sub>RUNS ON</sub><br><b>Google Apps Script</b></td>
    <td><sub>FILES</sub><br><b>1, about 930 lines</b></td>
    <td><sub>SCHEDULE</sub><br><b>Hourly</b></td>
    <td><sub>PAGE LOAD</sub><br><b>Instant, never touches Gmail</b></td>
    <td><sub>WHO CAN OPEN IT</sub><br><b>Only you</b></td>
  </tr>
</table>

<p align="center">
  <img src="docs/readme/demo.gif" width="100%" alt="Iris sorting a seeded test mailbox into hackathon, event and placement cards.">
</p>

## Overview

Iris is for a Gmail account that gets more hackathon, event and placement mail than anyone can read. It quietly sorts that mail every hour and keeps a private web page you can glance at to see what is actually new.

> [!IMPORTANT]
> The one rule: no Gmail call may ever happen inside `doGet()`. That is the whole reason the page opens instantly.

## Quick start

```bash
# script.google.com → New project → paste Code.gs
# Run setupTriggers once, then buildBrief once
# Deploy → Web app → Execute as: Me · Access: Only myself
```

## Architecture

```mermaid
flowchart LR
    clock(["every hour"]) --> build["buildBrief()"]
    build --> gmail[("Gmail search")]
    build --> labels["nested labels<br/>Auto/Hackathons …"]
    build --> snap[("snapshot<br/>PropertiesService")]
    you(["you open the URL"]) --> get["doGet()"]
    get --> snap
    get -. "never" .-x gmail
```


## How it works

Iris does two jobs from one file.

**It sorts.** Every hour it searches Gmail for each category and applies nested labels, `Auto/Hackathons`, `Auto/Events` and `Auto/Placements`, so the mailbox itself stays organised even if you never open the brief. A message that matches two categories lands in the first one only.

**It briefs.** A private web page, calm and card-based, grouped by category and split into *New since last brief* and *Earlier*. Bookmark it on your laptop; add it to your phone's home screen and it behaves like a small app.

```
  every hour                                   whenever you open it
  ──────────                                   ────────────────────
  buildBrief()                                 doGet()
    search Gmail per category                    read the snapshot
    apply nested labels                          render the cards
    work out what is new                         ── never calls Gmail ──
    save a rendered snapshot  ───────────────►
       (PropertiesService)
```

## The one rule

**No Gmail call may ever happen inside `doGet()`, or inside anything it calls.**

All the slow work (searching, labelling, diffing) happens ahead of time in the scheduled job, which saves a ready-to-render snapshot. The page only reads that snapshot, which is why it opens instantly. The moment a Gmail call creeps into the request path, the page goes from instant to several seconds and the design falls over.

## Deploy it

1. At [script.google.com](https://script.google.com), create a project named **Iris**.
2. Paste in [`Code.gs`](Code.gs) and save.
3. Run `setupTriggers` once and approve the permissions. Google shows an "unverified app" warning for your own private script; choose Advanced and continue.
4. Run `buildBrief` once so the first snapshot exists. The log prints a count per category.
5. **Deploy → New deployment → Web app.** Set *Execute as* to **Me** and *Who has access* to **Only myself**. Copy the URL.
6. Bookmark it. On your phone: Share → Add to Home Screen.

After editing, redeploy with **Manage deployments → New version**. The URL stays the same.

<details>
<summary><b>Two Gmail accounts</b></summary>
<br>

Nothing is tied to one address; Iris stamps whichever account it runs as into the snapshot and shows it in the header. For a second account, paste the same file into a second Apps Script project under that account and deploy it the same way. You get two independent briefs, one bookmark each. The header comment in `Code.gs` covers the alternatives.

</details>

## Tuning

`CATEGORIES` at the top of `Code.gs` is the entire configuration: a label and a Gmail search query per category, written exactly as you would type it into Gmail's search box.

The defaults are deliberately broad, so your first brief **will** over-match: a newsletter that merely mentions "internship" will turn up under Placements. Read the first real brief, then tighten the queries. That is the intended workflow, not a bug.

Leave `newer_than:2d` on every query. It isn't the brief's time window; it keeps each hourly search cheap.

## Privacy

The deployment is locked to your account (*execute as me*, *only myself*). Google checks who is signed in before the script ever runs, so opening the URL from any other account, or signed out, shows a permission page, not your mail. The URL is not the secret; the account is.

Iris reads and labels your own mail. It cannot send anything.
