# Install the Kids Learning Tracker in Muse

Prefer to keep your family's progress saved in your own account, synced
across your phone and laptop, instead of in one browser? Build the tracker
as a personal app (a "Space") inside [Muse](https://muse.ai) — Muse's AI
assistant builds it for you from this repository's catalog, and your
children's progress is saved in **your** Muse account, visible only to you.

**Prefer video?** Watch the walkthrough:
[How to Install the Kids Learning Tracker in Your Muse — Free & Open Source](https://youtu.be/lhgNSd_u9AE)

## Step 1 — Join Muse and open a chat

Sign up at [muse.ai](https://muse.ai) (or open the Muse app) and start a
new chat.

## Step 2 — Give Muse the repo and paste this prompt

Copy the prompt below into the chat. If you forked or re-hosted this
repository, replace the link with your own repo link first.

```text
Build me a personal "Kids Learning Tracker" app (a Space) in my Muse account, using the lesson catalog from this open-source repository:
https://github.com/abilasha11/kids-learning-tracker

Use the repo's catalog.json as the seed data (202 lessons, 73 chapter tests, two learner profiles: Grade 2 and Grade 5 — lessons with profileKey "shared" belong to both profiles). Build it with:

- Separate saved progress per child profile.
- Lessons organized Grade → Subject → Chapter → Lesson.
- A home page per child: % complete, lessons done, stars earned, "Up next", and a "Practice again" list.
- One lesson per page: the YouTube video (from the lesson's videoUrl), its 2 practice questions with tap-to-reveal answers, and three-state marking: Done / Practice again / Tested out.
- Previous/Next buttons that walk lesson to lesson, into the chapter test, then into the next chapter, with a "Step X of Y" counter.
- A 5-question test at the end of every chapter (from the catalog's tests); a test is passed at 4 of 5 or better and earns a star; a chapter is "Mastered" only when its lessons are covered AND its test is passed.
- An Add tab for adding new lessons/chapters and extra learning entries (books, activities, field trips).
- A print-friendly Report tab.

Save all progress in my account so it syncs across my devices. Do not add any other family's data — start from the catalog only.
```

Muse will build the app and walk you through anything it needs. Your kids'
progress lives in your account only — the repository and this prompt contain
no family's private data.

## Step 3 — Get updates later

When new lessons come out, a newer `catalog.json` is published in this
repository. To update your Muse copy **without losing any saved
progress**, paste this into the same chat (or a new one) with the new
catalog file attached or linked:

```text
Here is a newer catalog.json for my Kids Learning Tracker. Add only the new lessons and chapter tests that are not already in the app (match by lesson id and testKey). Do not change, delete, or reset any existing lessons, and do not touch any saved progress or test results.
```

Because lessons and tests carry stable ids, updates are purely additive —
new lessons appear as new steps, and everything your kids have already done
stays exactly as it was.
