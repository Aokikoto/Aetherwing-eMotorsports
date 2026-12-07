# Aetherwing Weekly production guide

The public archive is `/news/weekly/`. Each released edition has its own permanent route, such as `/news/weekly/2026-001/`. The homepage and Newsroom feature the latest released issue. The archive groups older issues into regular and special editions, including season previews and reviews.

## Prepare and review an issue

Regular editions are dated Monday in Eastern Time.

- Add a JSON file to `src/data/weekly/` using `2026-001.json` as a reference. Give the issue a unique slug, volume, issue number, proposed publication date, and a `draft` status. Use the section types needed for that issue.
- Use approved direct quotations and record the speaker’s name and affiliation. Report unapproved driver comments in indirect speech. Check race results, standings, sponsor names, and event details against the sources before changing the status.
- Keep photos and renders tied to their actual source. Caption archive imagery as archival. Use text sponsor recognition when suitable assets are unavailable.
- Review the draft at its edition path in Astro development mode. The print control uses the browser’s print dialog to print or save a numbered PDF.
- After management approval, set the edition status to `published` and rebuild on or after its publication date in Eastern Time. Verify the issue URL and archive and homepage links before distributing it. Keep earlier issue files and their assets so they remain readable at the same routes.

Issue 001 points readers to the maintained race calendar. The proposed North Country Classic and Monza Speed Festival 350 details conflicted with the site schedule and need league confirmation before inclusion.

## Driver and management submissions

Collect each driver’s starting and finishing positions, their assessment of the race, the biggest challenge, any notable incidents or achievements, what went well, what they would improve, their expectations for the next race, their sponsors, and anything else they want to share. Record the series, race, driver, and team with the submission. Ask the driver to approve any edits to wording used as a direct quotation.

Management and media can supply owner statements, team developments, driver announcements, championship updates, partnership developments, special paint schemes, upcoming events, and messages to supporters for the same edition.

## Discord handoff

Place the public announcement channel `#aetherwing-weekly` in the server’s news or media category. Allow members to view the channel, read history, and add reactions. Grant posting permission to authorized management and media staff. Enable discussion threads if the server wants them.

Suggested topic

> The official weekly publication of Aetherwing eMotorsports. Featuring race reports, driver interviews, championship updates, partnership news and exclusive team insights.

If the team wants private intake, create `#post-race-interviews` and restrict access to authorized drivers, partner-team drivers, management, and media.

### Issue 001 announcement draft

**AETHERWING WEEKLY**
**Volume 01 • Issue 001**
November 30, 2026

**Competitors, Not Spectators**

Introducing the official publication of Aetherwing eMotorsports.

In our inaugural edition, we look back at the Aetherwing Motorsports Group Classic and Season 6 All-Star Classic, hear from our drivers, review the championship standings, recognise our partnership with Dakota Sullivan Racing and look ahead to the next green flag.

This edition also features a statement from team owner Hailey Bell regarding competitive integrity, mutual respect and the organisation’s approach moving forward.

Read the full edition at https://aetherwing.net/news/weekly/2026-001/

We appreciate everyone’s support and we promise you all that the **REAL fun is about to begin.**

## Issue 002 review

Review the draft at `/news/weekly/2026-002/` in Astro development mode. The production build omits the draft and continues featuring Issue 001. The archive, homepage, and adjacent-edition links will update when the approved issue is published and the site is rebuilt.

- The December 13 events and venues are confirmed for this issue. The standing Sunday start times are 5:00 PM ET for Late Models and 7:00 PM ET for Cup.
- Supply the Monza screenshot or an accurate Intel Cup and GHOST Energy WARHEADS Dodge render for any photo placements. The draft uses a text cover.
- The draft includes the proposed owner statement for review. When its wording is approved, move it from `draftQuotes` to `quotes`. Keep the existing reported driver commentary until each driver approves any proposed direct quotation.
- Confirm Bell’s exact Monza stage-point total before adding it. Whittemore’s total is identified as driver-reported.

### Issue 002 announcement draft

Use after confirming that the published URL and its link preview work.

> @everyone
>
> **AETHERWING WEEKLY**
>
> **Volume 01 • Issue 002**
> December 7, 2026
>
> **AETHERWING TAKES FLIGHT**
>
> One week after declaring that we were here to be competitors, not spectators, Aetherwing took flight.
>
> This week’s edition covers Green Bay and Monza, including Hailey’s Dodge debut, Dale’s pole position, a podium finish at Monza, and the teamwork that helped bring everything together.
>
> Read the race reports, driver perspectives, progression graphics, owner’s editorial, paint schemes, and championship standings at https://aetherwing.net/news/weekly/2026-002/
>
> We appreciate you all for all of the support. I hope y’all are excited after this week, **the fun is just beginning.**
