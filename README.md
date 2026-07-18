# Iris

A private "daily brief" for a Gmail account that's flooded with hackathon, event, and
placement/recruitment mail.

Iris does two things, both from one Google Apps Script file:

1. **Auto-sorts** — labels matching mail into nested Gmail labels (`Auto/Hackathons`,
   `Auto/Events`, `Auto/Placements`) on a schedule.
2. **Serves a brief** — a private web page, styled like the Dia browser's Morning Brief: calm,
   card-based, grouped by category, split into "New since last brief" and "Earlier". Not an
   email. Not a push notification. A URL you open and glance at.

The page always loads instantly because it never talks to Gmail live — a scheduled job does the
slow work ahead of time and saves a snapshot; the page just renders that snapshot.

## Files

| File | Purpose |
|---|---|
| [`Code.gs`](Code.gs) | Everything — config, the scheduled builder, the web page, setup. Read the header comment block for the full picture and exact deploy steps. |
| `appsscript.json` | The Apps Script manifest: V8 runtime, timezone, and the private web-app access settings (`execute as me`, `only myself`). |
| [`CLAUDE.md`](CLAUDE.md) | Notes for working on this project with Claude Code — the one architectural invariant, how to verify changes without a local Apps Script runtime. |

## Quick start

1. Go to [script.google.com](https://script.google.com) → New project → name it "Iris".
2. Paste the contents of `Code.gs` in, replacing the stub, and save.
3. Run `setupTriggers` once from the function dropdown. Approve the permission prompt (you'll
   see an "unverified app" warning — expected for your own private script; Advanced → proceed).
4. Run `buildBrief` once to populate the first snapshot.
5. Deploy → New deployment → Web app → **Execute as: Me**, **Who has access: Only myself** →
   Deploy → copy the URL.
6. Bookmark the URL on your laptop; on your phone, add it to your home screen.

Full detail — including how to point a second Gmail account at the same or a separate brief — is
in the comment block at the top of `Code.gs`.

## Tuning

The default category queries in `Code.gs` (`CATEGORIES`) are intentionally broad and will
over-match at first. Look at your first real brief, then tighten the queries — that's the
expected workflow, not a bug.

## Privacy

Nobody else can load your brief. The deployment is locked to your account (`execute as me`,
`access: only myself`), so opening the URL while signed into any other Google account — or
signed out — shows a permission-denied page, not your mail.
