from pathlib import Path
import json
from collections import Counter

from scripts.merge_bank import analyze, EXPECTED
from scripts.expand_bank import BASE_SIZE, TOTAL_SIZE, EXPANDED, verify_approved_base, validate_expanded

questions = json.loads((Path(__file__).parent / 'docs/questions.json').read_text())
assert len(questions) in (BASE_SIZE,TOTAL_SIZE), f'Expected {BASE_SIZE} baseline or {TOTAL_SIZE} expanded questions, found {len(questions)}'
if len(questions)==BASE_SIZE:
    verify_approved_base(questions)
    expected=EXPECTED
else:
    validate_expanded(questions[:BASE_SIZE],questions[BASE_SIZE:])
    expected=EXPANDED
counts, near = analyze(questions)
assert counts == expected, (counts, expected)
print(f'{len(questions)} questions; unique IDs and stems, valid schema, exact course weights.')
print('Approved original 500 records unchanged and in original order.')
print('Theme totals:',Counter(q['theme'] for q in questions))
print('Difficulty:',Counter(q['difficulty'] for q in questions))
print('Answer positions:',Counter(q['correct'] for q in questions))
print('High-overlap stems for review:',near)
