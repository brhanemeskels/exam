"""Offline V8 append/validation checks; synthetic data is never a study bank."""
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from scripts.expand_bank import (
    ADDITIONS, BATCH_PREFIXES, BASE_RECORDS_SHA, BASE_SIZE, COURSE_PLAN, EXPANDED,
    ROOT, batch_details, compose_bank_bytes, normalized_option, ordered_digest,
    quality_leads, read_json_list, validate_expanded, verify_approved_base,
)

class ExpansionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw=(ROOT/'docs/questions.json').read_bytes()
        records=json.loads(cls.raw)
        cls.approved=records[:BASE_SIZE]
        # Editorial releases preserve the historic base in the auditable before/after log.
        # Reconstruct that test fixture only after confirming each revised field matches the log.
        # Never loosen the historical 500-record digest check itself.
        if ordered_digest(cls.approved)!=BASE_RECORDS_SHA:
            log=json.loads((ROOT/'research/kid-exam-style-changelog.json').read_text())
            by_id={q['id']:q for q in records}
            for change in log['changes']:
                q=by_id[change['id']]
                for field,values in change['fields'].items():
                    assert q[field]==values['after'], (q['id'],field,'editorial log mismatch')
                    q[field]=values['before']
            cls.approved=records[:BASE_SIZE]
        verify_approved_base(cls.approved)

    @staticmethod
    def synthetic_batches():
        # Deliberately synthetic input to exercise the schema; do not release it.
        batches=[]
        for prefix,(theme,courses) in zip(BATCH_PREFIXES,COURSE_PLAN.items()):
            batch=[];n=1
            for course in courses:
                for _ in range(ADDITIONS[course]):
                    qid=f'kid-{prefix}-{n:03d}'
                    batch.append({
                        'id':qid,'theme':theme,'course':course,'topic':'Fixture topic',
                        'question':f'Synthetic validation fixture {qid} only?',
                        'options':['Fixture one','Fixture two','Fixture three','Fixture four'],
                        'correct':(n-1)%4,
                        'explanation':'This is a synthetic validation fixture; not an educational item or a claim.',
                        'reasons':['Synthetic choice explanation for testing only.']*4,
                        'difficulty':['Easy','Medium','Hard'][(n-1)%3],
                        'source':'Original Kid practice question; not an official examination item.',
                        'reference':'https://openstax.org/books/principles-management/pages/preface',
                    })
                    n+=1
            batches.append(batch)
        return batches

    def test_approved_original_records_and_order(self):
        verify_approved_base(self.approved)
        self.assertEqual(ordered_digest(self.approved),BASE_RECORDS_SHA)
        reordered=self.approved[:]
        reordered[0],reordered[1]=reordered[1],reordered[0]
        with self.assertRaises(AssertionError):
            verify_approved_base(reordered)
        changed=json.loads(json.dumps(self.approved))
        changed[0]['options'].reverse()
        with self.assertRaises(AssertionError):
            verify_approved_base(changed)

    def test_expanded_quotas_and_ids(self):
        extra=[q for batch in self.synthetic_batches() for q in batch]
        validate_expanded(self.approved,extra)
        self.assertEqual(len(extra),300)
        self.assertEqual(sum(EXPANDED.values()),800)
        bad=self.synthetic_batches()[0]
        bad[0]['id']='kid-z-001'
        with self.assertRaises(AssertionError):
            batch_details(bad,0,Path('fixture.json'))

    def test_duplicate_stem_rejection_in_full_expansion(self):
        extra=[q for batch in self.synthetic_batches() for q in batch]
        extra[-1]['question']=self.approved[0]['question']
        with self.assertRaises(AssertionError):
            validate_expanded(self.approved,extra)

    def test_numeric_option_equivalence_keeps_meaning(self):
        self.assertEqual(normalized_option('1,000.00 birr'),normalized_option('1000 birr'))
        self.assertEqual(normalized_option('− 5'),normalized_option('- 5'))
        self.assertNotEqual(normalized_option('-5'),normalized_option('5'))
        self.assertNotEqual(normalized_option('5%'),normalized_option('5'))
        batch=self.synthetic_batches()[0]
        batch[0]['options']=['1,000.00 birr','1000 birr','-1000 birr','2000 birr']
        with self.assertRaises(AssertionError):
            batch_details(batch,0,Path('fixture.json'))

    def test_byte_preservation_without_write(self):
        old_bytes=json.dumps(self.approved,ensure_ascii=False,indent=2).encode()+b'\n'
        extra=self.synthetic_batches()[0][:2]
        result=compose_bank_bytes(old_bytes,extra)
        self.assertTrue(result.startswith(old_bytes.rstrip()[:-1].rstrip()+b',\n'))
        self.assertEqual(json.loads(result)[:BASE_SIZE],self.approved)
        self.assertEqual(json.loads(result)[BASE_SIZE:],extra)

    def test_quality_leads_are_review_candidates(self):
        sample=self.synthetic_batches()[0][:2]
        sample[0]['question']='Synthetic fixture sets a machine output of 3 units on each day.'
        sample[1]['question']='Synthetic fixture sets a machine output of 7 units on each day.'
        report=quality_leads([],sample)
        self.assertEqual(len(report['same_numeric_template']),1)
        self.assertTrue(report['near_stem_overlap'])
        self.assertTrue(report['same_option_set'])
        self.assertIn('triage only',report['method_limit'])

if __name__=='__main__':
    unittest.main()
