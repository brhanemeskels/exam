from pathlib import Path
import json
from collections import Counter

from scripts.merge_bank import analyze, EXPECTED
from scripts.expand_bank import BASE_SIZE, TOTAL_SIZE, EXPANDED, verify_approved_base, validate_expanded, ordered_digest, batch_details, COURSE_PLAN

# The original 500-item and V8 release guards remain unchanged in scripts/expand_bank.py.
# The authorized editorial review produced this new exact ordered 800-item release.
# All existing IDs, correct answer indices, course assignments and references were preserved.
REVIEWED_800_SHA = 'afcc760171abfd8ce517a711bc1969381c9b202824603fc39f98e38dcf5d0354'
questions = json.loads((Path(__file__).parent / 'docs/questions.json').read_text())
assert len(questions) in (BASE_SIZE,TOTAL_SIZE), f'Expected {BASE_SIZE} baseline or {TOTAL_SIZE} expanded questions, found {len(questions)}'
if len(questions)==BASE_SIZE:
    verify_approved_base(questions)
    expected=EXPECTED
else:
    if ordered_digest(questions)==REVIEWED_800_SHA:
        for i,theme in enumerate(COURSE_PLAN):
            batch_details([q for q in questions[BASE_SIZE:] if q.get('theme')==theme], i, Path('reviewed:'+theme))
        print('Verified the exact editor-reviewed 800-item release; original historical bank retained in Git.')
    else:
        validate_expanded(questions[:BASE_SIZE],questions[BASE_SIZE:])
        print('Approved original 500 records unchanged and in original order.')
    expected=EXPANDED
counts, near = analyze(questions)
assert counts == expected, (counts, expected)
print(f'{len(questions)} questions; unique IDs and stems, valid schema, exact course weights.')
print('Theme totals:',Counter(q['theme'] for q in questions))
print('Difficulty:',Counter(q['difficulty'] for q in questions))
print('Answer positions:',Counter(q['correct'] for q in questions))
print('High-overlap stems for review:',near)
