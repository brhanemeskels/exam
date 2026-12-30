# Kid: curriculum alignment, content quality and learning experience research

Review date: 30 December 2026. Scope: BA Management exit-exam practice in Ethiopia. This report evaluates the 500-item Kid bank and its existing app implementation; it does not change any question, answer, explanation or application file. No protected examination questions were collected or reconstructed.

## 1. Evidence and authority

| Evidence | What was verified | Limitation |
|---|---|---|
| [Wachemo University: Exit Exam Core Competency Guideline for Bachelor Degree](https://www.wcu.edu.et/ExitExamCoreCompetancy.aspx) | Official university index explicitly lists item 29, Identified Competencies, BA in Management. | The linked [DOCX](https://www.wcu.edu.et/ExitExamCoreCompetancy/Identified%20Competencies%2C%20BA%20in%20Management.docx) was not readable through the available research tool; the index verifies existence, not its contents or current applicability. The separate cooperative-business-management guideline is not the target program. |
| [2015 E.C. BA Management blueprint reproduction](https://www.studocu.com/row/document/addis-ababa-university/business-administration/ministry-of-education-test-blueprint-for-ba-in-management-2015-ec/154283791) | Public reproduction identifies Ministry of Education authorship and describes course-level assessment weights. | User-uploaded document, not an official Ministry publication endpoint or a verified latest blueprint. |
| [2016 E.C. harmonized Management blueprint reproduction](https://www.scribd.com/document/694714761/Final-Test-Blue-Print-Management) | Its course table and competency share table give five themes and sixteen courses, with 100 total items distributed as shown below. | Historical user-uploaded reproduction; it corroborates the older distribution but does not establish the current 2019 E.C. exam specification. This is a syllabus document, not a past-exam bank. |
| [Queens' College BA Management curriculum, course list p. 19](https://queenscollege.edu.et/wp-content/uploads/2025/03/Management-Queens_Curriculum_for_BA_degree_in__Nov_2023_1.pdf#page=19) | Institution-published curriculum lists the sixteen relevant subjects (some with slightly different names, e.g. Project Analysis and Management and Entrepreneurship & Enterprise Development). | This is a degree curriculum, not an exit-exam item allocation. Other degree courses exist and should not automatically be represented as exit-exam subjects. |
| [Debre Berhan University Management program](https://www.dbu.edu.et/colleges/cobe/cobe_department_programs?deptid=32) | Describes a nationally harmonized BA Management curriculum revised in October 2023. | Does not specify national exam item counts, timing or the latest blueprint. |
| [Ministry of Education ESAA 2023/24, 2016 E.C.](https://moe.gov.et/resources/files/293/download#page=142) | The official statistical abstract reports a national pass mark of 50% and above for that examination cycle. | Historical threshold, not independent evidence for the current examination cycle or a promise of qualification. |
| [Ministry registration](https://exam.ethernet.edu.et/register), [identity verification](https://verify.ethernet.edu.et/), [result portal](https://result.ethernet.edu.et/) | Official service endpoints exist; the registration portal distinguishes first-time and re-sit candidates. | Use these for actual administration and consult current university/Ministry instructions. Kid must not imply it is the registration or testing authority. |

**Conclusion:** The 2015/2016 E.C. reference distribution is a defensible historical basis for practice. It is not independently verified as the current official blueprint. Neither a 150-minute Management exam duration nor the current Management pass threshold was established from a current authority during this review. Label the full mock as a **100-question, 150-minute Kid practice setting based on a historical reference blueprint**, not a replica of a current official examination. Do not use a practice score as a guarantee of success.

## 2. Exact coverage of the current bank

These figures were read directly from `docs/questions.json` and `docs/app.js` (same bank and pre-V7 app data inspected) on 30 December 2026. For 50 legacy questions without a native `course` field, the application maps their IDs using `COURSE_GROUPS`. All 500 questions map to one of the sixteen courses. The current course counts are exactly five times the historical 100-item quotas, with zero shortfall.

| Theme | Historical 100-item share | Kid question count |
|---|---:|---:|
| Fundamentals & Marketing | 22 | 110 |
| HRM & Organizational Behavior | 21 | 105 |
| Innovation, Strategy & Projects | 22 | 110 |
| Statistics & Research | 15 | 75 |
| Operations & Finance | 20 | 100 |
| **Total** | **100** | **500** |

| Course | Historical quota | Kid count | Easy | Medium | Hard |
|---|---:|---:|---:|---:|---:|
| Introduction to Management | 8 | 40 | 15 | 17 | 8 |
| Principles of Marketing | 7 | 35 | 9 | 16 | 10 |
| International Marketing | 7 | 35 | 11 | 20 | 4 |
| Human Resource Management | 8 | 40 | 15 | 21 | 4 |
| Organizational Behavior | 7 | 35 | 14 | 17 | 4 |
| Leadership and Change Management | 6 | 30 | 10 | 19 | 1 |
| Entrepreneurship | 6 | 30 | 11 | 15 | 4 |
| Management Information Systems | 4 | 20 | 8 | 12 | 0 |
| Strategic Management | 6 | 30 | 6 | 20 | 4 |
| Project Management | 6 | 30 | 8 | 13 | 9 |
| Business Research Methods | 7 | 35 | 9 | 22 | 4 |
| Statistics for Management I | 4 | 20 | 9 | 5 | 6 |
| Statistics for Management II | 4 | 20 | 0 | 12 | 8 |
| Operations Management | 8 | 40 | 17 | 18 | 5 |
| Financial Management | 5 | 25 | 8 | 11 | 6 |
| Operations Research | 7 | 35 | 9 | 18 | 8 |
| **Total** | **100** | **500** | **159** | **256** | **85** |

Difficulty distribution: 31.8% Easy, 51.2% Medium, 17.0% Hard. Correct positions: A 125, B 128, C 124, D 123. All 500 source strings explicitly identify the items as original Kid practice, not official examination questions. The application samples the full mock by the sixteen course quotas. It samples a 20-item short mixed mock by a separate 4/4/4/3/5 theme allocation; that mode is not an exact scaled version of the historical distribution.

### Limits of this coverage measure

- Course counts confirm allocation only. They do not establish complete chapter- or competency-level coverage. Map distinct learning objectives within each course before claiming the bank addresses the whole syllabus.
- Difficulty labels are editorial judgments, not empirically calibrated item difficulty. MIS currently has no Hard questions, Leadership and Change Management only one, and Statistics II no Easy questions. Add varied difficulty and application questions in a later expansion rather than relabeling items to satisfy an arbitrary target.
- Some items are deliberate variants of the same concept. They can support practice, but a count of items is not a count of distinct competencies.
- Correct-answer positions are reasonably balanced. This does not independently validate question wording, answer accuracy, distractor quality or educational effectiveness.
- The bank was authored and reviewed during development. A qualified independent Management educator has not yet verified all items. Do not display a claim of full expert validation.

## 3. Explanation and reference quality

Measured over the 500 explanations: 7–64 words, mean 26.1 words, 40 explanations under 15 words. A short explanation can be correct but may not provide sufficient conceptual support for a learner unfamiliar with the terminology. Maintain the existing question text and explanation as approved; add optional concept notes or worked examples, clearly separate from the original explanation, after answer reveal. Quantitative questions should explain the formula, substitution, intermediate calculation, result and interpretation. For conceptual questions, explain the decisive fact and why the competing choices do not match it. Avoid merely repeating a correct answer as its rationale or using obviously absurd alternatives.

Reference metadata: 450 items have a `reference` value, 50 legacy items do not. Of the 500 items, 237 point to general textbook prefaces or introductory sections (91 Management prefaces, 33 Organizational Behavior, 32 Principles of Marketing, 28 Entrepreneurship, 19 Finance, 34 general statistics introduction). A reference link describes relevant background material, not necessarily the direct source of the exact question or independently verified answer.

Recommended interface:

- Retain the explicit original-item label, and show a separate named **Related reading** link after answer reveal. Older historical reference blueprint links belong in a syllabus/about section.
- For each question, attach a verified textbook-title/chapter reference; when only a general book resource is confirmed, label it as general related reading. Do not present a preface as direct support for a specific answer.
- Add study references for the 50 legacy questions as metadata, without changing their content. Use clear source names, not the same anonymous “Study resource” label for all links. Example: [OpenStax Principles of Management, administrative and bureaucratic management](https://openstax.org/books/principles-management/pages/3-5-administrative-and-bureaucratic-management), [OpenStax Principles of Marketing, marketing mix](https://openstax.org/books/principles-marketing/pages/1-2-the-marketing-mix-and-the-4ps-of-marketing), [OpenStax Principles of Marketing, market segmentation](https://openstax.org/books/principles-marketing/pages/5-1-market-segmentation-and-consumer-markets).
- Test the reference URLs; retain only directly verified links. Link to educational sources rather than copying chapters, commercial question banks or third-party answer explanations. General textbook licensing terms vary; check the actual edition before any content reuse. The Kid bank is original writing, not a collection of republished source questions.
- Add a question-level reporting mechanism for potentially incorrect, unclear or poorly explained questions with an item ID and version. A reported issue should enter a review queue, not automatically change an answer or scoring key.

## 4. Learning design and navigation recommendations

The [What Works Clearinghouse practice guide, Organizing Instruction and Study to Improve Student Learning](https://ies.ed.gov/ncee/wwc/PracticeGuide/1), recommends delayed review and active retrieval to improve retention; its [recommendation on closed-book quizzes and corrective feedback](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/20072004.pdf#page=32) identifies strong evidence for those practices, including studies with college students. This supports the structure of Kid's existing Learn, Test and Mock modes, but is not a validation of this particular app.

1. Keep Learn mode (answer first, immediate corrective explanation), untimed Test mode (feedback after submission), and timed Mock mode. In Learn mode offer quick sets of 10/20 questions as well as a whole course, and allow filtering by untried, saved, incorrect and difficulty. A new practice session should clearly state its scope and preserve prior progress.
2. Provide a course and chapter navigation hierarchy beneath the five themes; avoid a long unstructured list of hundreds of one-item topic labels. Map current topic labels to syllabus chapters and list counts. Include lightweight search by course, concept or topic, without exposing answer text before the learner attempts the question.
3. Display course-level attempted, first-attempt accuracy and current-correct counts; clearly distinguish these metrics. After submitting a test, show score and breakdown by theme/course, with review links for missed and skipped questions. Do not mistake progress through a session for content mastery.
4. Offer optional delayed review of missed concepts (for example, a Kid-designed 1/3/7-day practice schedule, adjustable locally). Do not claim that exact timing is prescribed by the IES guide. Mix previously missed and untried questions; retain an option to review saved items. Progress is local to device/browser, and Telegram webview may be separate.
5. Add an optional conceptual explanation or worked example for difficult topics without exposing it before checking or submitting an answer. Maintain clear choice-by-choice reasons and place related reading after feedback.
6. Change wording such as “Each attempt samples a fresh set” to “Questions are randomly sampled; some may repeat” unless the implementation guarantees no repetition between sessions. Distinguish short mixed mock from strict historical full mock.

## 5. Independent content review plan before quality claims

- Record the question bank version and stable question IDs. Independently map each item to its historical course and the directly verified syllabus chapter/learning objective when available. Note any uncovered chapter and any deliberate cross-course or question variant overlap. Confirm the current blueprint with a university exam coordinator or Ministry publication when accessible.
- Have a qualified Management educator review **all 500 items**, with additional independent checking by a second person for flagged/high-risk items and all quantitative solutions. A future sample review is useful as an initial step but cannot support a claim that every item has been reviewed. Reviewers should solve each item before seeing its key or explanation.
- For each item, log correct option, explanation accuracy, clarity, whether exactly one option is defensible, sufficiency of facts, quality of distractors, relevance to the course and related-reading verification. Recalculate every numerical item from exactly its printed values. Record the reason and evidence for any proposed change. Review differences between a practitioner's and an academic's interpretation of applied cases.
- Preserve approved wording unless a proposed correction is approved. Keep a change log (item ID, previous and revised content, rationale, reviewer and version). If a question or key is changed, preserve historical scoring interpretation or clearly document how attempts migrate. Avoid silently invalidating a user's existing progress.
- Pilot only the practice application with consenting students, not an actual national examination. Collect anonymous optional feedback on question clarity, rationale usefulness, pacing, and usability; protect personal information. If item-level statistics are later used, report sample size and uncertainty; evaluate distractor response patterns and observed difficulty before revising editorial labels. Do not use pilot scores as evidence of real-exam prediction without a suitable separate validation study.
- Clearly communicate: original questions, historical blueprint, no official affiliation, no expert certification until completed, no success guarantee, and a path to flag errors.

## 6. Code and QA acceptance criteria (proposed, not claimed completed in this research)

### Dataset and quiz behavior

- Validate 500 unique stable IDs, exact five-theme totals, each of sixteen course counts, four unique choices per item, correct index 0–3, four aligned choice reasons, difficulty label and nonempty explanation; every item resolves to exactly one course. New references must be checked independently and stored separately from original question text. A whole-bank filter must not silently discard invalid items.
- Generate 100 unique question IDs per full mock with course quotas from the historical table; sample repeatedly to check each quota. Test 20-item short mock explicitly against its own advertised scope and quota. If the bank grows, the two sampling methods must retain the correct counts. Verify random sampling without replacement within a session, not an unsupported claim about repetitions across sessions.
- Verify answers and explanations are not revealed through the visible Learn interface until explicit Check answer; before submission the Test/Mock interface never discloses feedback. Since answers are distributed in a client-side question file, this is a practice simulator, not secure/high-stakes exam software.
- Verify selection, changing answers before submission, skip, backward navigation, flag/unflag, clear-answer, unanswered counts, submitting a partially answered exam, skipped versus wrong result views and correct/incorrect score calculations. Ensure submitting twice does not record twice and already checked Learn answers remain stable. Review can launch fresh practice without showing the past answer before the learner attempts it.
- Verify timed mock deadline across refresh, hidden/background tab and resumed session; confirm automatic submission when time expires and no scoring after the deadline. Offer untimed alternatives and optional practice-time accommodation rather than portraying the practice timer as an official rule.
- Verify state survives refresh, closure and reopening; confirm saving a question and replacing a session do not discard prior attempts. If storage is blocked, show a meaningful warning. Confirm data remains local and users can knowingly clear/reset it; explain separate-device/browser/Telegram storage limitations.

### Accessibility and mobile usability

Apply the [W3C Accessible Forms grouping guidance](https://www.w3.org/WAI/tutorials/forms/grouping/), [WCAG 2.2 target size (minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum), [normal text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum), and the [WCAG quick reference](https://www.w3.org/WAI/WCAG22/quickref/). The existing quiz uses a fieldset and `aria-labelledby`; keep the question and options semantically grouped, preferably with a native legend or equivalent tested labeling.

- Test at 320 CSS px width, representative Android phone sizes, tablet and desktop, and at 200% zoom. No essential controls or text should overflow horizontally, become unreachable under a fixed bar, or overlap when a question or explanation is long.
- Ensure normal body text contrast is at least 4.5:1, large text at least 3:1 where WCAG permits; do not rely on red/green color alone for answer status. Control hit targets must meet WCAG minimum target-size requirements; aim for 44 CSS px touch targets where practical.
- Verify keyboard navigation (Tab, arrows, Space and Enter), visible focus, screen-reader radio labels/grouping and result feedback announcement, predictable focus after Check answer, Back and Next. Do not unexpectedly scroll or trap focus. Check accessible names for flagged/saved/submit states and allow the browser's text sizing.
- Validate first online launch and subsequent offline launch when service-worker caching is supported, including correct question bank version and a meaningful offline error when missing required cached content. Test ordinary browser and Telegram webview navigation separately; do not claim Telegram integration works until tested through its real environment.
- Measure task completion with a few representative learners: find a course, attempt a question, inspect explanations and related reading, resume study, take a mock, find missed questions. Record observations, fix issues, and retest before a public release claim.

This report distinguishes verified metadata and historical educational evidence from proposed improvements, future independent content validation and functional acceptance tests. No official current exam access, protected-question extraction, or complete independent expert assessment was performed.
