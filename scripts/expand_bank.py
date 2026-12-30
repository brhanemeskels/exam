"""Validate and append Kid's V8 expansion, preserving the approved 500 records.

Default is a read-only review. Supply --report to save a JSON review report;
only --write writes a bank, after the owner/root approves all five batches.
A similarity or quality lead is a human-review candidate, not proof of an
incorrect question. The script never edits option order, keys or question text.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation
from difflib import SequenceMatcher
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import unicodedata
from urllib.parse import urlparse

try:
    from .merge_bank import COURSE_PLAN, EXPECTED, analyze, norm, validate
except ImportError:
    from merge_bank import COURSE_PLAN, EXPECTED, analyze, norm, validate

ROOT = Path(__file__).resolve().parents[1]
BASE_SIZE = 500
ADD_SIZE = 300
TOTAL_SIZE = BASE_SIZE + ADD_SIZE
BASE_RECORDS_SHA = "69bc4693581e3849f8842ae2181fc1b485b1d23590e9e2771aba35df4fb262f7"
BASE_FILE_SHA = "cef536eb4a2cae10affb79cce72b088a2cf09e742ad770b89a213d5da55e6353"
BATCH_PREFIXES = ("g", "h", "i", "j", "k")
BATCH_COUNTS = (66, 63, 66, 45, 60)
HARD_TARGET = (35, 35, 35, 30, 35)
ADDITIONS = {course: count * 3 // 5 for course, count in EXPECTED.items()}
EXPANDED = {course: count + ADDITIONS[course] for course, count in EXPECTED.items()}
THEME_ADDITIONS = {
    theme: {course: ADDITIONS[course] for course in courses}
    for theme, courses in COURSE_PLAN.items()
}
REFERENCE_HOSTS = {
    'openstax.org','ocw.mit.edu','open.umn.edu','staging.open.umn.edu',
    'www.open.edu','open.oregonstate.education','opentextbc.ca','www.gutenberg.org',
    'www.saylor.org','learn.saylor.org','courses.lumenlearning.com',
    'pressbooks.bccampus.ca','ecampusontario.pressbooks.pub','open.lib.umn.edu',
    'opentextbook.site','usq.pressbooks.pub','www.wto.org','www.trade.gov','www.ocw.mit.edu','pressbooks.senecapolytechnic.ca',
}
assert sum(ADDITIONS.values()) == ADD_SIZE
assert tuple(sum(courses.values()) for courses in THEME_ADDITIONS.values()) == BATCH_COUNTS


def ordered_digest(records: list[dict]) -> str:
    """Key ordering is immaterial; record ordering and every option are not."""
    canonical = json.dumps(records, ensure_ascii=False, sort_keys=True,
                           separators=(',', ':')).encode('utf-8')
    return hashlib.sha256(canonical).hexdigest()


def verify_approved_base(records: list[dict]) -> None:
    assert len(records) == BASE_SIZE, f"Expected {BASE_SIZE} approved records"
    assert ordered_digest(records) == BASE_RECORDS_SHA, (
        'Approved 500 records changed or were reordered; stop and reconcile.'
    )
    counts, _ = analyze(records)
    assert counts == EXPECTED, ('approved course quota mismatch', counts)


def read_json_list(path: Path) -> list[dict]:
    data = json.loads(path.read_text(encoding='utf-8'))
    assert isinstance(data, list), (str(path), 'expected a JSON array')
    return data


def normalized_option(text: str) -> str:
    """Normalize orthography, not meaningful +/- or decimal distinctions."""
    value = unicodedata.normalize('NFKC', text).casefold()
    value = value.replace('\u2212', '-').replace('\u2013', '-').replace('\u2014', '-')
    value = ' '.join(value.split()).strip('?!;')
    if value.endswith('.') and len(value) > 1 and value[-2].isalpha():
        value = value[:-1]
    value = re.sub(r'^[abcd][.)]\s+', '', value)
    # 2.0, 2.00, comma thousands and similar standalone numerical variants
    # are equivalent only when their units also agree.
    match = re.fullmatch(r'([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*([%a-z]+(?:\s+[a-z]+)*)?', value)
    if match:
        try:
            number = Decimal(match.group(1).replace(',', ''))
            return f'number:{number.normalize()}:{match.group(2) or ""}'
        except InvalidOperation:
            pass
    return value


def batch_details(batch: list[dict], index: int, path: Path) -> dict:
    theme = tuple(COURSE_PLAN)[index]
    prefix = BATCH_PREFIXES[index]
    amount = BATCH_COUNTS[index]
    assert len(batch) == amount, (path.name, 'size', len(batch), amount)
    expected_ids = {f'kid-{prefix}-{n:03d}' for n in range(1, amount + 1)}
    actual = [q.get('id') if isinstance(q, dict) else None for q in batch]
    assert len(set(actual)) == len(actual) and set(actual) == expected_ids, (
        path.name, 'namespace/ID sequence', sorted(expected_ids - set(actual)),
        sorted(str(x) for x in set(actual) - expected_ids),
    )
    counts = Counter()
    difficulty = Counter()
    positions = Counter()
    by_course = defaultdict(lambda: {'difficulty': Counter(), 'correct_positions': Counter()})
    for q in batch:
        course = validate(q)
        assert q.get('course') == course, (q['id'], 'explicit course required')
        assert q['theme'] == theme, (q['id'], 'wrong batch theme')
        choices = [normalized_option(x) for x in q['options']]
        assert len(set(choices)) == 4, (q['id'], 'equivalent normalized options inside item')
        counts[course] += 1
        difficulty[q['difficulty']] += 1
        positions['ABCD'[q['correct']]] += 1
        by_course[course]['difficulty'][q['difficulty']] += 1
        by_course[course]['correct_positions']['ABCD'[q['correct']]] += 1
    assert counts == THEME_ADDITIONS[theme], (path.name, 'course quota', dict(counts), THEME_ADDITIONS[theme])
    return {
        'file': str(path), 'theme': theme, 'id_namespace': prefix, 'size': amount,
        'courses': dict(counts), 'difficulty': dict(difficulty),
        'hard_percent': round(100 * difficulty['Hard'] / amount, 1),
        'hard_target_percent_editorial': HARD_TARGET[index],
        'correct_positions': {c: positions[c] for c in 'ABCD'},
        'correct_position_spread': max(positions[c] for c in 'ABCD') - min(positions[c] for c in 'ABCD'),
        'by_course': {c: {k: dict(v) for k, v in d.items()} for c, d in by_course.items()},
    }


def mask_numbers(text: str) -> str:
    return re.sub(r'\d+(?:[,.]\d+)*', ' NUM ', text)


def quality_leads(base: list[dict], extra: list[dict]) -> dict:
    """Review leads only. Never claims semantic or answer-key validation."""
    all_items = base + extra
    new_ids = {q['id'] for q in extra}
    entries = []
    for q in all_items:
        stem = norm(q['question'])
        entries.append((
            q['id'], stem, set(stem.split()), norm(mask_numbers(q['question'])),
            norm(q['topic']), normalized_option(q['options'][q['correct']]),
            tuple(sorted(normalized_option(x) for x in q['options'])),
        ))
    near = []
    numeric_templates = []
    concept_candidates = []
    option_sets = []
    for i, a in enumerate(entries):
        aid, stem_a, tokens_a, mask_a, topic_a, answer_a, options_a = a
        for b in entries[i+1:]:
            bid, stem_b, tokens_b, mask_b, topic_b, answer_b, options_b = b
            if aid not in new_ids and bid not in new_ids:
                continue
            jaccard = len(tokens_a & tokens_b) / max(1, len(tokens_a | tokens_b))
            if mask_a == mask_b and stem_a != stem_b and len(tokens_a) >= 8:
                numeric_templates.append({'ids': [aid,bid], 'similarity': round(jaccard,3)})
            ratio = 0.0
            if jaccard >= 0.50:
                ratio = SequenceMatcher(None, stem_a, stem_b, autojunk=False).ratio()
            if jaccard >= 0.70 or (jaccard >= 0.50 and ratio >= 0.82):
                near.append({'ids':[aid,bid], 'token_jaccard':round(jaccard,3), 'sequence_ratio': round(ratio,3)})
            if topic_a == topic_b and answer_a == answer_b and jaccard >= 0.24:
                concept_candidates.append({'ids':[aid,bid], 'topic':topic_a, 'answer':answer_a,'token_jaccard':round(jaccard,3)})
            if options_a == options_b:
                option_sets.append({'ids':[aid,bid], 'token_jaccard':round(jaccard,3)})
    individual = []
    for q in extra:
        notes = []
        if len(norm(q['explanation']).split()) < 15:
            notes.append('short explanation (<15 words)')
        short = [i for i, reason in enumerate(q['reasons']) if len(norm(reason).split()) < 5]
        if short:
            notes.append('short choice rationale(s): ' + ', '.join('ABCD'[i] for i in short))
        if re.match(r'^\s*incorrect\b', q['reasons'][q['correct']], re.I):
            notes.append('correct-choice rationale begins Incorrect')
        odd = [i for i, reason in enumerate(q['reasons']) if i != q['correct'] and re.match(r'^\s*correct\s*:',reason,re.I)]
        if odd:
            notes.append('distractor rationale begins Correct: ' + ', '.join('ABCD'[i] for i in odd))
        if any(re.match(r'^\s*(all|none)\s+of\s+the\s+above\b', x, re.I) for x in q['options']):
            notes.append('all/none-of-the-above option: review single-best-answer quality')
        if any(re.match(r'^\s*[ABCD][.)]\s+', x) for x in q['options']):
            notes.append('option contains a hard-coded letter label')
        if len(q['question']) > 550:
            notes.append('long question (>550 characters): check mobile readability')
        ref = urlparse(q['reference'])
        if ref.hostname not in REFERENCE_HOSTS:
            notes.append('reference host not currently displayed by Kid: '+str(ref.hostname))
        if notes:
            individual.append({'id':q['id'], 'notes':notes})
    return {
        'near_stem_overlap': sorted(near,key=lambda x:(x['token_jaccard'],x['sequence_ratio']),reverse=True),
        'same_numeric_template': numeric_templates,
        'same_topic_and_answer': sorted(concept_candidates,key=lambda x:x['token_jaccard'],reverse=True),
        'same_option_set': option_sets,
        'individual_review_leads': individual,
        'reference_hosts': dict(Counter(urlparse(q['reference']).hostname for q in extra)),
        'method_limit': 'Lexical similarities, topic/answer matches and metadata are triage only. Educators must independently solve items and review conceptual diversity, distractors and sources.',
    }


def validate_expanded(base: list[dict], extra: list[dict]) -> None:
    verify_approved_base(base)
    assert len(extra) == ADD_SIZE, ('expected added count', len(extra))
    # Re-check every new theme and namespace from the assembled bank.
    for i, theme in enumerate(COURSE_PLAN):
        batch = [q for q in extra if q.get('theme') == theme]
        batch_details(batch,i,Path('assembled:'+theme))
    counts,_ = analyze(base + extra)
    assert counts == EXPANDED, ('expanded course quotas', dict(counts), EXPANDED)
    assert len(base+extra) == TOTAL_SIZE


def compose_bank_bytes(original: bytes, additions: list[dict]) -> bytes:
    """Append JSON records while retaining the original records' literal bytes."""
    stripped = original.rstrip()
    assert stripped.endswith(b']'), 'Expected a JSON array'
    tail = json.dumps(additions,ensure_ascii=False,indent=2).encode('utf-8')
    assert tail.startswith(b'[\n') and tail.endswith(b'\n]')
    return stripped[:-1].rstrip() + b',\n' + tail[2:-2] + b'\n]\n'


def atomic_write(path: Path, content: bytes) -> None:
    path.parent.mkdir(parents=True,exist_ok=True)
    fd,temp = tempfile.mkstemp(dir=path.parent,prefix='.'+path.name+'.',suffix='.tmp')
    try:
        with os.fdopen(fd,'wb') as file:
            file.write(content)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temp,path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('batches',nargs='*',type=Path,help='Five reviewed batch JSON files in theme order')
    p.add_argument('--existing',type=Path,default=ROOT/'docs/questions.json')
    p.add_argument('--out',type=Path,default=ROOT/'docs/questions.json')
    p.add_argument('--report',type=Path,help='Optional detailed JSON QA lead report')
    p.add_argument('--write',action='store_true',help='Append only after explicit approval of all five reviewed batches')
    args = p.parse_args()
    paths = args.batches or [Path(f'/workspace/shared/kid-v8-theme{i}.json') for i in range(1,6)]
    assert len(paths)==5, 'Provide all five theme batches, in theme order'
    original = args.existing.read_bytes()
    base = json.loads(original)
    verify_approved_base(base)
    extra=[]
    batches=[]
    for i,path in enumerate(paths):
        batch=read_json_list(path)
        batches.append(batch_details(batch,i,path))
        extra.extend(batch)
    validate_expanded(base,extra)
    leads=quality_leads(base,extra)
    report={
        'base_records_sha256':ordered_digest(base),
        'base_file_sha256':hashlib.sha256(original).hexdigest(),
        'added_questions':len(extra),'total_questions':len(base)+len(extra),
        'added_course_quotas':dict(Counter(q['course'] for q in extra)),
        'added_difficulty':dict(Counter(q['difficulty'] for q in extra)),
        'added_correct_positions':dict(Counter('ABCD'[q['correct']] for q in extra)),
        'batches':batches,'review_leads':leads,
    }
    print('Approved first 500 unchanged:',report['base_records_sha256'])
    print('New questions:',len(extra),'Total:',len(base)+len(extra))
    for b in batches:
        print(f"{b['theme']}: {b['size']} | difficulty {b['difficulty']} | Hard {b['hard_percent']}% (editorial target ≈{b['hard_target_percent_editorial']}%) | positions {b['correct_positions']}")
    print('Added overall difficulty:',report['added_difficulty'])
    print('Added overall answer positions:',report['added_correct_positions'])
    print('Expanded course quotas:',EXPANDED)
    print('Reference hosts:',leads['reference_hosts'])
    for key,value in leads.items():
        if isinstance(value,list):
            print(f'{key}: {len(value)}')
            for item in value[:8]:
                print(' ',item)
    print(leads['method_limit'])
    if args.report:
        assert args.report.resolve() not in {args.existing.resolve(),args.out.resolve(),*(path.resolve() for path in paths)}, 'QA report cannot overwrite a bank or source batch'
        atomic_write(args.report,(json.dumps(report,ensure_ascii=False,indent=2)+'\n').encode('utf-8'))
        print('QA report:',args.report)
    if args.write:
        if args.out.exists() and args.out.resolve()!=args.existing.resolve():
            raise AssertionError('Refusing to overwrite an existing different output file')
        content=compose_bank_bytes(original,extra)
        check=json.loads(content)
        assert check[:BASE_SIZE]==base and check[BASE_SIZE:]==extra
        assert ordered_digest(check[:BASE_SIZE])==BASE_RECORDS_SHA
        assert content.startswith(original.rstrip()[:-1].rstrip()+b',\n')
        atomic_write(args.out,content)
        print('Wrote validated 800-question bank:',args.out)
    else:
        print('Read-only review complete; the question bank was not changed.')


if __name__=='__main__':
    main()
