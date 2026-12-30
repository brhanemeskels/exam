# Kid — Management Exit Exam

Free mobile-first Management exit exam practice app. Original authored sample questions, not official past exam papers or a guarantee of current Ministry alignment. No account, payment, or live examination service. Device-local progress only.

## Reference coverage
2015 E.C. BA Management reference blueprint (public reproductions; confirm latest with institution):

| Theme | Weight |
|---|---:|
| Fundamentals of Management & Marketing | 22% |
| HR & Organizational Behaviour | 21% |
| Innovation, Strategy & Project Management | 22% |
| Managerial Statistics & Business Research | 15% |
| Management Science & Finance | 20% |

Blueprint reference: https://www.studocu.com/row/document/addis-ababa-university/business-administration/ministry-of-education-test-blueprint-for-ba-in-management-2015-ec/154283791

Learning references for source checking: https://openstax.org/new-subjects/business-books ; https://ocw.mit.edu/courses/15-760a-operations-management-spring-2002/ ; https://ocw.mit.edu/courses/15-053-optimization-methods-in-management-science-spring-2013/ .

## Expansion
Store provenance, license/permission, topic, stable question and option IDs, verified answer, rationale for each option, difficulty, and review state. Keep unauthorized third-party papers as source links, do not republish their text. Normalize exact duplicates, flag near-duplicates for review, independently solve calculations, verify against trusted source chapters, and publish only reviewed items. The 800-item bank retains the original pilot and adds new practice material; a full weighted practice mock requires 100 reviewed questions.

## Hosting

The public static app is in `docs/`. Cloudflare Workers Static Assets (Free) is connected to the GitHub `main` branch and deploys the directory using `npx wrangler deploy --assets=./docs --name=kid-exam --compatibility-date=2026-12-30`. There is no separate build command, backend, database, or Telegram bot token. GitHub Pages is an optional alternative. To preview locally, run `python -m http.server 8000 --directory docs`.

## Local verification
Run `node tests/regression.cjs` (no dependencies or network needed). This harness checks quiz state, mode selection, deferred scoring, question filters and navigation, bookmark/progress persistence, and compatibility with the original saved session format. It uses a minimal DOM shim; separately verify layout, accessibility, touch, service worker and browser behavior in a real browser.

## Expanded bank and full mock

Kid's 800-question practice bank uses the 2015 E.C. reference weights (8× each course's 100-question allocation). The full practice mock randomly draws 100 questions, with exactly the reference course allocation, and allows 150 minutes (90 seconds per question, a practice setting rather than a claim about the current exam duration). The 20-question short mock remains available. The materials are newly authored, with educational references and internal answer/structure checks; not official exam items or a substitute for review by an instructor.

Run `python -B validate_bank.py` and `node tests/regression.cjs` to verify the bank and app behavior. The historical baseline builder `scripts/merge_bank.py` creates the original 500-question bank. `scripts/expand_bank.py` validates five new batches and appends only after explicit `--write`; it checks the unchanged ordered 500-record digest before expansion. See [V8 expansion report](research/V8-bank-expansion.md) for review evidence and limitations.

## Optional Telegram Mini App launch

Kid also supports Telegram's Mini App webview without accounts, bot chat commands or a backend. The browser/PWA version stays the same. Kid loads Telegram's official JavaScript SDK only when Telegram launch hints or a webview bridge are present. It does not read or send Telegram profile or launch authentication data; the integration is for the UI and native Back button only. Progress and bookmarks remain local to the device/webview and may be separate from a regular browser. Offline study still depends on the device having previously cached Kid's own files; Telegram itself may need a connection to open the Mini App.

Owner setup (after authorizing a student-accessible HTTPS deployment):
1. Open the official [@BotFather](https://t.me/BotFather) from the owner's Telegram account. Create or select the chosen Kid bot. Keep the bot token private; the static study app does not need it.
2. Configure **Bot Settings > Menu Button** (or use `/setmenubutton`) and enter a label such as **Study with Kid** and the authorized HTTPS Kid deployment URL.
3. For a prominent Launch app button and shareable direct link, configure the bot's **Main Mini App** in Bot Settings / Configure Mini App and supply that same HTTPS URL. A configured Main Mini App can be opened as `https://t.me/<botusername>?startapp`; replace the placeholder with the actual bot username. BotFather menu wording may vary with Telegram client updates.
4. Open the bot from another authorized Telegram account on mobile and check that Kid opens, the in-page and native Back controls work, answers stay hidden in Test mode, and progress resumes locally after closing and reopening.

No BotFather configuration, bot registration, public sharing or deployed access change is performed by this code. The selected static host provides the public HTTPS student-accessible URL. Core learning works without Bot API calls, a bot token, or a server-side authentication service. A public bot chat that sends custom replies to commands would require additional bot hosting, which this integration does not implement.

Reference: [Telegram Mini Apps official documentation](https://core.telegram.org/bots/webapps#launching-mini-apps-from-the-menu-button). Test locally with `node tests/telegram.cjs`; the simulation checks the SDK load gate, browser fallback, native Back, privacy and progress. Actual Telegram clients and BotFather launch still require live end-to-end testing.

## V7 study improvements

See [research and implementation plan](research/V7-research-plan.md) and
[content quality and blueprint review](research/CONTENT-QUALITY.md).

- Custom practice filters by theme, course, editorial difficulty, and question status, then supports an exact capped count and Learn or Test mode. A small matching pool never silently includes unrelated questions.
- Daily due review uses a transparent 1/3/7/14-day schedule, not an adaptive model. Wrong or voluntarily marked "Not sure" answers return the next day; confidence does not affect scoring. Older attempted questions are initially eligible for review.
- Course progress reports unique coverage, first- and latest-attempt accuracy, unseen/mistake/due counts, and targeted study actions. The last completed session shows course-level results including skips. These are past-study measures, not exam-readiness predictions.
- A local JSON backup can be exported from My progress and restored on a device only after validation and explicit confirmation. No account or cloud sync is required. A storage-path migration preserves valid older data; invalid stored fields are salvaged where safe. Concurrent tabs can prevent a stale save; no claim of atomic multi-tab synchronization.
- The scoped service worker caches only known app assets, strips URL query strings from cache keys, and falls back to cached assets on network failure or server errors. First successful online load is needed; browser data clearance and actual Telegram webview storage/offline behavior remain environment-dependent.

### V7 automated regression checks

From the repository root:

```sh
node tests/regression.cjs
node tests/telegram.cjs
node tests/progress-v7.cjs
node tests/storage.cjs
node tests/sw.cjs
python -B validate_bank.py
```

The original 500 records remained unchanged in the V7 release. Browser smoke testing exercised custom short-pool and
empty-state behavior, a one-question deferred Test with a confidence flag, reload/resume, a
due review, per-course results and progress, local backup download and canceled import,
and normal 320px plus 390px/200% text layout. These tests are not a complete accessibility
audit or validation of official exam alignment. Test the real hosted site and Telegram launch,
actual offline behavior and a confirmed restore on a disposable device before a wider rollout.

## V8 question-bank expansion

300 new original questions across the same 16 courses are appended without changing any previous item ID, wording, answer order or study-progress record. All 800 questions use the same weighted mock structure and existing filters. Historical blueprint weights are not confirmation of the current official exam. Difficulty labels are editorial judgments, not empirically calibrated measurements. The new items are internally reviewed, not independently validated by subject-matter instructors.

Run the V7 regression commands above plus `python -B tests/expand-bank.py`. The V8 cache version serves the expanded bank and existing app assets together.

## V9 in-app confirmations

Kid replaces the browser’s five native confirmation popups with accessible branded dialogs for starting a new session, moving past an unchecked answer, submitting a test or mock exam, and restoring a backup. Cancel is focused by default; Escape and Telegram Back cancel without replacing work. Timed mock expiration safely resolves an open confirmation and finishes once. The 800-question bank is unchanged. The six added automated regression groups pass (66 total including the bank expansion checks); browser preview checks verified the appearance, safe cancellation and explicit acceptance. Actual Telegram-client behavior remains to be verified.
