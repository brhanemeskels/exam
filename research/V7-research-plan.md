# Kid V7 — Research and implementation plan

**Status:** Proposed improvements, not implementation or test results. Reviewed 30 December 2026. Kid remains a free, mobile-first Management practice app. V7 aims to make the next useful practice session easy to choose and to improve retention-oriented review without complicating the answer experience.

## 1. Current app and gaps

The inspected V6 source (`docs/app.js`, `docs/sw.js`, `docs/questions.json`, `README.md` and regression harness) supports 500 original MCQs across five themes and 16 courses. It provides mobile/browser practice, optional Telegram webview launch, Learn mode with immediate explanations and distractor rationales, untimed Test mode with deferred answers, 20- and 100-question timed mocks, review of wrong/saved questions, resume, local bookmarks, first-attempt accuracy and subject coverage. The 100-question mock follows the historical 2015 E.C. reference course allocation; its 150-minute timer is a practice setting. The current official blueprint and exam duration are not independently verified.

Observed implementation gaps:

- Mixed practice is fixed at 20; individual theme/course practice uses every available item. A learner cannot combine selected courses, choose a small session, or filter by difficulty or attempt status.
- Mistakes are selected by latest incorrect answer; one correct retry removes the item from that queue. There is no due-date schedule, low-confidence flag or dedicated daily review.
- Existing attempt records contain counts, first and latest correctness, and latest selected option, not a historical attempt timeline or confidence. Only the last session result is retained. Subject coverage is visible, but course-level first/latest accuracy and result breakdown are not yet presented.
- Progress is held locally under `kid-study-v1`. There is no explicit export/import backup. Browser storage failure is disclosed, but migration, malformed data, write failures and restoration deserve regression checks. A service worker caches assets and the question file; source inspection is not proof that offline mode or real Telegram clients work reliably after an update.
- The item references support further reading; original content has internal checks, not independent teacher validation. The app must not call these official released questions.

## 2. Evidence and benchmark findings

### Learning research

| Evidence | Implication for Kid | Qualification |
| --- | --- | --- |
| [Roediger & Karpicke (2006), test-enhanced learning](https://pubmed.ncbi.nlm.nih.gov/16507066/) and [Karpicke & Roediger (2008), repeated retrieval](https://pubmed.ncbi.nlm.nih.gov/18276894/) found retrieval practice can improve delayed retention compared with repeated study alone. | Preserve a genuine answer attempt before exposing explanation; revisit previously correct questions as well as mistakes. | The studies do not establish a particular effect size or improved exam performance for Kid. |
| [Cepeda et al. (2006), distributed-practice meta-analysis](https://pubmed.ncbi.nlm.nih.gov/16719566/) found that useful spacing depends on the intended retention interval. | Revisit items over days rather than remove them permanently after one correct response. | A fixed schedule is a transparent implementation heuristic, not an experimentally optimized interval for these users. |
| [Butler & Roediger (2008), MCQ feedback](https://pubmed.ncbi.nlm.nih.gov/18491500/) examined feedback's ability to reduce incorrect-lure learning; [Butler, Karpicke & Roediger (2008), low-confidence correct answers](https://pubmed.ncbi.nlm.nih.gov/18605878/) found feedback also helped students retain initially correct, low-confidence responses. | Keep correct/incorrect reasoning, add a voluntary uncertainty signal and prioritize unsure items for review. | Self-reported uncertainty is imperfect; it must never affect grading. |
| [Butler et al. (2007), feedback type and timing](https://pubmed.ncbi.nlm.nih.gov/18194050/) found an advantage for delayed feedback in their experiments. | Keep Learn mode's immediate correction and Test mode's delayed reveal as meaningful alternatives. | One study is not grounds to declare either feedback timing universally superior. |
| [Rohrer & Taylor (2007), mathematics interleaving](https://digitalcommons.usf.edu/psy_facpub/1767/) and [Dunlosky et al. (2013), learning-technique review](https://pubmed.ncbi.nlm.nih.gov/26173288/) support mixed practice in appropriate contexts; the latter rates practice testing and distributed practice particularly highly. | Make mixed, cross-course sessions possible now; consider deliberate mixed problem-type sequencing after due review is stable. | Evidence for interleaving is strongest in settings requiring discrimination among problem types; generic random mixing is not proof of an optimal interleaving design. |

Complementary implementation guidance: [What Works Clearinghouse, Organizing Instruction and Study to Improve Student Learning](https://ies.ed.gov/ncee/wwc/PracticeGuide/1) recommends distributed learning, quizzes and helping learners identify material needing further study. It is broader guidance, not a trial of this app.

### Product benchmarks (official feature descriptions)

| Platform | Verified feature | Transfer to Kid |
| --- | --- | --- |
| [UWorld](https://medical.uworld.com/usmle/features/) | Configurable subject/system quizzes, tutor/timed modes, rationale for alternatives, granular reporting, spaced flashcards and previous sessions. | Retain explanations; add session builder and useful course/result summaries. Do not copy medical questions, paid subscription features, score estimates or comparison ranks. |
| [AMBOSS Qbank](https://support.amboss.com/hc/en-us/articles/360032477132-Creating-a-Qbank-session) | Custom sessions with subject, difficulty and marked/saved-question filters and study/exam modes. | Select topics and attempt statuses, choose length and mode, display available pool count. Use deterministic rules, not its adaptive system. |
| [Khan Academy](https://support.khanacademy.org/hc/en-us/articles/115002552631-What-are-Course-and-Unit-Mastery) | Course/unit skill progress and changing skill levels based on practice. | Show coverage and accuracy by course, with a visible next review action. Do not invent validated mastery levels for a question bank. |
| [College Board Bluebook](https://satsuite.collegeboard.org/practice/bluebook) | Realistic practice controls, flagging questions, post-test answer review and subsequent practice recommendations. | Preserve existing mock navigation and flagging; derive targeted practice from actual missed questions and transparent course data. SAT adaptive scoring is not applicable to Kid. |

Feature descriptions demonstrate familiar interaction models, not evidence that cloning them will improve learning. No third-party questions, branding assets or proprietary designs will be copied.

## 3. V7 scope and priorities

### Stage 1 — Custom sessions (high practical value; low–medium effort)

Provide a single mobile-friendly **Build a session** entry. Preserve one-tap mixed, subject, course and mock routes.

- Choose one or multiple themes/courses (union without duplication); optionally filter by existing difficulty and attempt status (all, untried, latest incorrect, saved). Filters intersect; show the eligible question count immediately.
- Select session length (for example 5, 10, 20, 50, all available) and Learn or Test. Keep custom sessions untimed for V7; fixed timed mocks remain separate and unchanged.
- Randomly choose unique IDs from the eligible pool, store their order in the session and resume it unchanged. Never silently substitute unrelated items or enlarge a requested short session.
- Explain empty pools and shortfalls, offer a clear reset/adjust-filters action, and confirm replacing any unfinished session.
- **Acceptance:** seeded fixture verifies union/intersection semantics, zero-pool behavior, bounded length, unique IDs, correct count, reload and cancellation. No answer/explanation leaks before Learn checking or Test final submission. Existing course/themed sessions and 20/100 mocks have the same membership rules and scoring logic.

### Stage 2 — Daily spaced review and optional confidence (largest research-supported learning improvement; medium effort)

Select from valid item IDs so review is possible entirely offline. **Daily review** shows the due count and starts a short Learn session of up to 10–20 oldest due items; ties resolve consistently or use a saved session order. No due items means a useful empty state, not a fake overdue queue.

Proposed heuristic (explicitly not optimized by a machine-learning model or validated in this app):

- On a first committed attempt, schedule the item for tomorrow. A wrong or explicitly unsure response resets the review stage and schedules tomorrow.
- A correct, not-unsure response on or after its due date advances the interval to 3, 7 and 14 days; once the last interval is reached, retain it or document a later capped interval. A correct early retry does not advance the spaced stage. An incorrect early retry may reset it.
- Compute dates with a clearly specified local-day convention so counts change at local midnight, including when offline. Legacy records with no dates must not be given fabricated historical timestamps; choose a transparent migration rule (such as making previously attempted items eligible for review now).
- Offer a small optional **Not sure** toggle before submission after selecting an answer. Default/no choice means confidence not recorded, not 'sure'. Its state persists, remains separate from correctness and does not change score. In Test mode, it can be changed before final submission and is never a signal about correct answers; cleared answers clear associated uncertainty.
- Schedule and record exactly once at Learn Check or final deferred Test/mock submission. Skips and unsubmitted/cleared choices do not create graded attempts. Keep explanations hidden until the correct reveal event.
- Keep the existing mistakes and saved views available. Daily review should include correct items when due and not merely repeat today's incorrect questions. Do not mark a learner or course 'mastered' after a correct retry.
- **Acceptance:** clock fixtures show first wrong on D+0 due D+1; correct on D+1 due D+4; correct on D+4 due D+11; a later error resets to next day; early correct leaves existing due stage unchanged. Low-confidence correct counts as correct while due for early rechecking, persistence survives reload, old data migrates without loss, future dates remain hidden from today's queue, and repeated buttons or reload cannot double-count attempts.

### Stage 3 — Course progress and result breakdown (high clarity; low–medium effort)

Make progress actionable without pretending that a score predicts exam performance.

- **Coverage** = unique attempted valid items / bank items in a course.
- **First-attempt accuracy** = items whose first committed answer was correct / attempted unique items. A later answer does not change first-attempt correctness.
- **Latest accuracy** = items whose most recent committed answer is correct / attempted unique items. Label this clearly; it can improve through familiarity with the same items.
- Show count/denominator and a no-data state rather than '0% accuracy' with no attempts. Track all 16 courses and theme totals; keep session scores separate from cumulative statistics.
- Completed session breakdown by relevant course/theme: selected count, answered, correct, incorrect and skipped; maintain score denominator as all questions in the completed session, including skipped. Include simple actions such as review mistakes or start a selected course. No percentile, exam readiness score or pass prediction.
- **Acceptance:** fixture with correct/incorrect/retried/skipped items verifies coverage and both accuracy metrics independently, aggregation across courses, session breakdown summing to total questions, clear no-data display, and returning to relevant practice. Review navigation and filters continue to work. Explain observed progress without promising mastery.

### Stage 4 — Reliability, offline and backup (high trust; medium effort)

- Extend existing storage rather than replace it: version/schema migration preserving bookmarks, current session, last result, first/latest correctness and counts. Reject invalid option indices, unknown question references, oversized/malformed data and inconsistent shapes safely. Handle failed writes without falsely claiming that progress is saved.
- Offer **Export progress** as a user-downloaded JSON file and **Import progress** from such a file. Include schema version and bank identifier; preview the number of valid saved/attempted entries and whether an active session is present before explicit replacement approval. Validate first, then replace atomically; a failed or cancelled import leaves existing state unchanged. Warn that export includes study records and is not synced or encrypted by Kid.
- Version the service-worker cache and verify the application assets and question bank are cached together. Pages, Learn/Test and scheduled review should work after a successful online visit and complete cache installation. Offline references and the initial Telegram launch may still require a connection. Do not label offline ready on an unsupported browser or before corresponding assets are cached; use honest error states.
- **Acceptance:** export/import round-trip reproduces legitimate progress; malformed JSON, unsupported schema and unknown/invalid values are safely rejected or explicitly reported under a documented migration rule; cancelled import preserves state; storage-disabled mode shows persistent warning. Browser test with network disabled after precache checks reopening and answering, storing progress locally, resuming Learn/Test and returning online; fresh offline before caching reports the limitation rather than a false claim. Recheck PWA/Telegram Back, cache update, touch, large text and small screen layouts. Test real Telegram separately; a shim only proves integration behavior in simulation.

## 4. Verification and release gates (planned, not completed)

1. Confirm `questions.json` unchanged (500 unique original items, stable IDs, same 16-course reference distribution); no content rewrite in V7.
2. Extend/run `python validate_bank.py`, `node tests/regression.cjs`, `node tests/telegram.cjs` and new isolated scheduling/filter/backup fixtures. Preserve old-format fixture behavior. Record commands, environment and actual outcomes after execution; no passed claim before running.
3. Use real-browser phone-sized tests for Learn, deferred Test, custom builder, review due, results, history/migration if changed, import/export, offline cache and accessibility/keyboard/touch. Confirm the 100-item timed mock is still exactly reference-weighted. Test snapshots at narrow/mobile and large-text settings and verify no horizontal scroll or clipped controls.
4. Keep release notes honest about which browser/device and scenarios were actually tested; distinguish real browser, simulations, and unverified physical Android/iOS and Telegram behavior. Deploy only when the scope is authorized and checks meet the release bar.

## 5. Boundaries and proposed later work

No ML/AI adaptation, account/login, paid backend, Telegram authentication/profile access, payment, cloud sync, pass prediction, user tracking or analytics transmission, changes to exam content, or assertion of official current exam alignment. Keep the app static, free and local-first; device/browser/WebView storage may remain separate. Keep the 2015 E.C. reference blueprint disclaimer, original question labels and teacher-review caveat.

Later, subject to review:

- Independent Management teacher review of all 500 questions, answer rationales, difficulty and curriculum alignment; version source metadata at chapter/section level, preserve provenance, and obtain the latest official institution/MoE blueprint.
- More deliberate interleaving of confusable concepts/problem types (not simply randomization) and student feedback on which review lengths work well; distinguish design experiments from measured learning effects.
- Bounded local completed-session history if not included in V7, optional note-based mistake analysis, learner-friendly source links, and retention-aware scheduling trials only with appropriate consent.
- Further real-device Android/iOS, live Telegram Mini App launch/cache/local storage interoperability, install and offline validation under intermittent connectivity. No claim of verified cross-device sync or guaranteed offline Telegram opening.

**Hypothesis to evaluate:** clearer session choice, transparent scheduled review and actionable feedback may help students practice regularly and revisit errors more efficiently. V7 acceptance checks establish functional correctness and usability only. Learning improvement, retention and exam outcomes require separate empirical evaluation.
