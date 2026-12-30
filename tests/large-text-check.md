# B4 large-text browser check

This is a manual browser regression because the offline Node VM does not compute
CSS layout. Verify the deployed build, not a cached previous service-worker version.

1. Use a 390 CSS-pixel-wide mobile view (approximately 375 content viewport with
   a vertical scrollbar). Also check a 320px wide view.
2. At default 16px root text, confirm header and hero layout remain natural and
   buttons remain usable. Check horizontal scrolling.
3. Set the root font size to 32px (200% text resize, not whole-page zoom). Check
   the homepage including the header, hero, stats, action cards and footer.
4. Choose a subject and a course. Check long course names and the Learn/Test
   mode cards. Start Learn, select an answer, and check the explanation including
   the correct/incorrect answer labels and sticky navigation. Start Test, use
   overview and flags, then submit and check result filters and correction nav.
5. On each view, compare documentElement.scrollWidth to its clientWidth;
   horizontal excess must be zero (allow a 1px rounding difference). Also
   visually inspect text inside clipped/overflow-hidden elements such as the hero:
   no characters should be cut off, and no controls should extend off-screen.
6. Return to 16px and repeat the main path; verify the same sessions and scores
   work. Reset the root font override.

Record browser/device, viewport width, actual root font size and any view with an
overflow or clipped control. The 13 study and 7 Telegram Node regression groups
remain separate checks; they do not prove layout correctness.

## 2026-12-30 retest result

Local Chromium preview, 320px and 390px iframe widths: content viewports 305px and
375px. At both 16px and 32px root text, document scrollWidth equaled clientWidth
on home and quiz. At 390px/32px, it also matched on subjects, course, mode picker,
Learn feedback, Test, overview, result list and skipped-answer correction. The
previous 427px width at 375px viewport was removed. The hero heading wrapped
inside its box, the header wrapped to two rows, and large-text Previous/Next
buttons stacked without fragmenting their words. At normal size those two buttons
remained adjacent. Desktop main width remained 760px. Keyboard Learn selection
and feedback worked, and a save/reload resumed the same question. Test mode
submitted one answer of 40 and retained 39 skipped, with a working filtered
correction. The 500-question bank remained unchanged. Five separate Skydive
checks (delayed/reduced-motion state, native dialog keyboard, delayed progress,
empty results, real failure recovery) were not reclassified by this targeted retest.
