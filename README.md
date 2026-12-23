# Kids Learning Tracker

A free, open-source homeschool lesson tracker built around the public
[Abby's Home School](https://www.youtube.com/channel/UCf6cXodTIE8tRinXnPd7J6g)
YouTube lessons. It organizes **211 lessons and 73 chapter tests** into a guided
path — Grade → Subject → Chapter → Lesson — so kids always know what to learn
next, and parents can see real progress at a glance.

No accounts. No tracking. No build step. Your family's progress is saved only
in your own browser.

**Watch:** [How to Install the Kids Learning Tracker in Your Muse](https://youtu.be/lhgNSd_u9AE) (video guide) · [Live demo](https://muse.ai/s/kids-learning-tracker-demo-wxt6xhxmg8xjxi4q/tdG1dRVfRXKquHEtgki6hJFxxP-zeg4v9G_Py_0KIHQ) · [How the lesson videos are made](https://youtu.be/32nl1u0x67s)

## Features

- **Two learner profiles included** (Grade 2 and Grade 5) — rename them, or
  add more profiles for more kids. Each profile keeps its own progress.
- **Home dashboard** per learner: % complete, lessons done, chapter stars
  earned, an "Up next" lesson, and a "Practice again" list.
- **One lesson per page**: the YouTube video embedded right on the page, plus
  2 practice questions with tap-to-reveal answers.
- **Three-state marking** for every lesson: **Done**, **Practice again**, or
  **Tested out**.
- **Guided walk**: Previous / Next buttons move lesson → lesson → chapter
  test → next chapter, with a "Step X of Y" counter.
- **A 5-question test at the end of every chapter.** Self-check scoring —
  pass at 4 of 5 (80%) or better to earn a ★ star. A chapter is **Mastered**
  only when all its lessons are covered *and* its test is passed.
- **Add your own lessons** (title, YouTube URL, chapter, 2 questions) — stored
  locally, alongside the built-in catalog.
- **Print-friendly Report view** for portfolios and record-keeping.
- **Works on phone and desktop**, with zero dependencies — just three files
  (`index.html`, `styles.css`, `app.js`) and the `catalog.json` data file.

## Quick start

The app needs to be served over http(s) so the browser can load
`catalog.json` (opening `index.html` as a `file://` page will not work in
most browsers).

**Option 1 — run it locally:**

```bash
cd kids-learning-tracker
python3 -m http.server 8000
# then open http://localhost:8000 in your browser
```

**Option 2 — GitHub Pages:** push this folder to a GitHub repository, then in
the repo go to **Settings → Pages** and deploy from the main branch. GitHub
gives you a public URL anyone can open — each visitor's progress still stays
in their own browser.

**Option 3 — use it inside Muse:** see
[INSTALL-WITH-MUSE.md](INSTALL-WITH-MUSE.md) to have Muse build the
tracker as a personal app in your own Muse account, where your progress is
saved in your account and follows you across devices.

## How updates work

New lessons are published as a newer `catalog.json`. The app checks this
repo for a newer catalog each time it loads: if one is available, an
**⬆ Update available** banner appears with an **Update now** button — tap
it and the new lessons are added on the spot, no file handling needed.
(There's also a **Check for updates** button in the footer.)

To update manually instead:

1. Download the newer `catalog.json`.
2. Replace the `catalog.json` file in your copy of the app.
3. Reload the page.

That's it. Progress can never be wiped by an update, because progress is
stored in `localStorage` **keyed by lesson id and test key** — new lessons
simply appear as new, unfinished steps in the walk. (Catalog version in this
release: **1.2.107**, generated from the Abby's Home School channel catalog,
Dec 9, 2026.)

## Privacy

- No accounts, no sign-ups, no analytics, no cookies, no network calls except
  loading the catalog file and the YouTube videos you choose to play.
- All progress, custom lessons, and profile names live in your browser's
  `localStorage` on your device. Nothing is sent anywhere.
- Clearing your browser's site data will erase progress — use the Report
  view to keep printed records.

## License

MIT License — see [LICENSE](LICENSE). Free to use, copy, modify, and share.
The lesson videos themselves belong to their creators and are linked/embedded
from YouTube under YouTube's standard terms.
