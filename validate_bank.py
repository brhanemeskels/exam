from pathlib import Path
import json
from collections import Counter
from scripts.merge_bank import analyze, EXPECTED
questions = json.loads((Path(__file__).parent / 'docs/questions.json').read_text())
counts, near = analyze(questions)
assert len(questions) == 500, f'Expected 500 questions, found {len(questions)}'
assert counts == EXPECTED, (counts,EXPECTED)
print(f'{len(questions)} questions; unique IDs and stems, valid schema, exact course weights.')
print('Theme totals:',Counter(q['theme'] for q in questions))
print('Difficulty:',Counter(q['difficulty'] for q in questions))
print('Answer positions:',Counter(q['correct'] for q in questions))
print('High-overlap stems for review:',near)
