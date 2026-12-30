"""Merge the six locally reviewed original question batches, preserving existing IDs.
Run from repo with paths for six JSON files. Refuses to overwrite on any invalid item.
"""
import argparse
from pathlib import Path
import json, re, unicodedata
from collections import Counter
from urllib.parse import urlparse
COURSE_PLAN = {
    'Fundamentals & Marketing': {'Introduction to Management':40, 'Principles of Marketing':35, 'International Marketing':35},
    'HRM & Organizational Behavior': {'Human Resource Management':40,'Organizational Behavior':35,'Leadership and Change Management':30},
    'Innovation, Strategy & Projects': {'Entrepreneurship':30,'Management Information Systems':20,'Strategic Management':30,'Project Management':30},
    'Statistics & Research': {'Business Research Methods':35,'Statistics for Management I':20,'Statistics for Management II':20},
    'Operations & Finance': {'Operations Management':40,'Financial Management':25,'Operations Research':35}
}
LEGACY = {
 'Introduction to Management':['001','002'],'Principles of Marketing':['003','004','005'],'International Marketing':['more-01','more-02'],
 'Human Resource Management':['006','007','more-13','more-14'],'Organizational Behavior':['008','009'],'Leadership and Change Management':['010','more-03','more-04'],
 'Entrepreneurship':['011','more-05'],'Management Information Systems':['015','more-06'],'Strategic Management':['012','013','more-12','more-16'],'Project Management':['014','extra-06','more-07','more-15'],
 'Business Research Methods':['016','017','extra-09','more-10','more-11'],'Statistics for Management I':['018','019','extra-07','extra-08'],'Statistics for Management II':['020','extra-10'],
 'Operations Management':['021','extra-04','more-08','more-09'],'Financial Management':['022','023','024','extra-01','extra-02','extra-03'],'Operations Research':['extra-05']
}
LEGACY_IDS={'kid-'+i:c for c,items in LEGACY.items() for i in items}
COURSE_THEMES={c:t for t,cs in COURSE_PLAN.items() for c in cs}
EXPECTED={c:n for cs in COURSE_PLAN.values() for c,n in cs.items()}
def norm(s):
    return ' '.join(re.findall(r'\w+',unicodedata.normalize('NFKC',s).casefold()))
def validate(q):
    assert isinstance(q,dict),q
    for key in ('id','theme','topic','question','explanation','source','difficulty'):
        assert isinstance(q.get(key),str) and q[key].strip(),(q.get('id'),key)
    assert q['difficulty'] in ('Easy','Medium','Hard'),(q['id'],'difficulty')
    assert q['theme'] in COURSE_PLAN,(q['id'],'theme')
    for key in ('options','reasons'):
        assert isinstance(q.get(key),list) and len(q[key])==4 and all(isinstance(y,str) and y.strip() for y in q[key]),(q['id'],key)
    assert len(set(' '.join(unicodedata.normalize('NFKC',x).casefold().split()) for x in q['options']))==4,(q['id'],'duplicate options')
    assert type(q.get('correct')) is int and q['correct'] in range(4),(q['id'],'correct')
    course=q.get('course') or LEGACY_IDS.get(q['id'])
    assert COURSE_THEMES.get(course)==q['theme'],(q['id'],'course',course)
    if q['id'] not in LEGACY_IDS:
        url=urlparse(q.get('reference',''))
        assert url.scheme=='https' and url.netloc,(q['id'],'reference')
        assert q['source']=='Original Kid practice question; not an official examination item.',(q['id'],'source')
    return course
def analyze(items):
    seen=set(); stems={};counts=Counter(); near=[]
    for q in items:
        course=validate(q);k=norm(q['question'])
        assert q['id'] not in seen,(q['id'],'duplicate ID')
        assert k not in stems,(q['id'],'duplicate stem',stems.get(k))
        seen.add(q['id']);stems[k]=q['id'];counts[course]+=1
    # A high-overlap stem check is a review aid, not proof of duplicates.
    tokens=[(q['id'],set(norm(q['question']).split())) for q in items]
    for i,(aid,A) in enumerate(tokens):
        for bid,B in tokens[i+1:]:
            score=len(A&B)/max(1,len(A|B))
            if score>=0.78:near.append((round(score,2),aid,bid))
    return counts,sorted(near,reverse=True)
def main():
    p=argparse.ArgumentParser();p.add_argument('batches',nargs='+',type=Path);p.add_argument('--existing',type=Path,default=Path('docs/questions.json'));p.add_argument('--out',type=Path,default=Path('docs/questions.json')); p.add_argument('--dry-run',action='store_true');a=p.parse_args()
    base=json.loads(a.existing.read_text()); assert len(base)==50,'Use original 50 as base'
    questions=base.copy()
    for f in a.batches:
        batch=json.loads(f.read_text());assert isinstance(batch,list),f
        print(f.name,len(batch))
        questions+=batch
    counts,near=analyze(questions)
    print('TOTAL',len(questions),'courses',dict(counts))
    print('By theme',dict(Counter(q['theme'] for q in questions)))
    print('By difficulty',dict(Counter(q['difficulty'] for q in questions)))
    print('Correct positions',dict(Counter(q['correct'] for q in questions)))
    print('Potential near duplicates (Jaccard >= .78):',near)
    assert counts==EXPECTED,('course quotas differ',{c:(counts[c],n) for c,n in EXPECTED.items() if counts[c]!=n})
    assert len(questions)==500
    if not a.dry_run:
        a.out.write_text(json.dumps(questions,ensure_ascii=False,indent=2)+'\n')
        print('Merged',a.out)
if __name__=='__main__': main()
