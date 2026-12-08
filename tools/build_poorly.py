#!/usr/bin/env python3
"""First-pass (literal) 'explained poorly' drafts -> content/drafts/poorly_literal.json.
The published set is written by tools/build_coverage.py, which abstracts these and keeps them as hints.
PICKS: (episode, index into that episode's drafted `poorly`, level 1-3, optional tightened text).
CUSTOM: lines written by hand (text, why, level).  Level: 1 famous scene from a strange angle,
2 solid plot point, 3 throwaway moment."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PICKS = [
 ("s01e01",2,3,"Man turning eighty is given a bread culture by his eldest son and admits he does not know what it is."),
 ("s01e01",1,3,None),
 ("s01e02",0,3,None), ("s01e02",1,2,None), ("s01e02",3,3,None),
 ("s01e03",0,2,None), ("s01e03",1,3,None),
 ("s01e04",0,2,None), ("s01e04",3,1,None), ("s01e04",1,3,None),
 ("s01e05",3,3,None), ("s01e05",0,2,None), ("s01e05",1,3,None),
 ("s01e06",1,2,None), ("s01e06",3,3,None), ("s01e06",0,2,None),
 ("s01e07",1,1,None), ("s01e07",0,3,None), ("s01e07",3,2,None),
 ("s01e08",1,2,None), ("s01e08",3,3,None), ("s01e08",0,2,None),
 ("s01e09",1,3,None), ("s01e09",0,3,None), ("s01e09",3,2,None),
 ("s01e10",3,1,None), ("s01e10",1,2,None), ("s01e10",2,2,None),
 ("s02e01",0,2,None), ("s02e01",2,3,None), ("s02e01",1,2,None),
 ("s02e02",0,3,None), ("s02e02",1,2,None), ("s02e02",3,1,None),
 ("s02e03",1,1,None), ("s02e03",2,3,None), ("s02e03",0,3,None),
 ("s02e04",0,2,None), ("s02e04",3,1,"After a gunshot at work, an executive shut in the second-best secure room throws bottled water at his assistant for requesting a transfer."), ("s02e04",1,3,None),
 ("s02e05",0,3,None), ("s02e05",1,2,None), ("s02e05",3,1,None),
 ("s02e06",0,2,None), ("s02e06",1,3,None), ("s02e06",2,3,None),
 ("s02e07",1,3,"Man who got a haircut so that someone would touch his head burns an envelope marked 'Receipts' with his boss, who slept over."),
 ("s02e07",0,2,"Divorcée serves her adult children a game bird with the shot still in it, then offers their father a choice between his summer house and their Christmases."),
 ("s02e07",3,1,"Two Americans call on a bereaved English couple; one has brought a photographer, the other accepts some water."),
 ("s02e08",1,1,"Two heirs buy a football club as an anniversary present for a man who, it turns out, supports its local rival."), ("s02e08",0,3,None), ("s02e08",3,2,None),
 ("s02e09",1,1,None), ("s02e09",0,2,None), ("s02e09",2,3,None),
 ("s02e10",0,2,None), ("s02e10",3,3,None), ("s02e10",2,2,None),
 ("s03e01",1,2,None), ("s03e01",2,2,None), ("s03e01",0,3,None),
 ("s03e02",0,2,None), ("s03e02",2,1,None), ("s03e02",3,3,None),
 ("s03e03",0,2,None), ("s03e03",3,3,None), ("s03e03",2,2,None),
 ("s03e04",0,1,None), ("s03e04",1,3,None), ("s03e04",2,3,None), ("s03e04",3,1,None),
 ("s03e05",0,2,None), ("s03e05",1,1,None), ("s03e05",2,2,None),
 ("s03e06",1,2,None), ("s03e06",2,3,None), ("s03e06",3,3,None),
 ("s03e07",0,3,None), ("s03e07",3,1,"Host cancels his own staged crucifixion and spends the rest of his party tracing a present wrapped in rabbit paper."), ("s03e07",2,3,None),
 ("s03e08",0,1,None), ("s03e08",1,3,"Nursing-home investor, formerly in smoked salmon, is to marry; the bride's son has had him investigated."), ("s03e08",2,3,None),
 ("s03e09",3,1,None), ("s03e09",2,2,None), ("s03e09",0,3,None),
 ("s04e01",0,2,None), ("s04e01",3,1,None), ("s04e01",2,3,None),
 ("s04e02",0,3,None), ("s04e02",2,1,None), ("s04e02",1,2,None),
 ("s04e03",0,3,None), ("s04e03",1,3,None), ("s04e03",2,3,None), ("s04e03",3,2,None),
 ("s04e04",0,2,None), ("s04e04",2,2,None), ("s04e04",1,3,None),
 ("s04e05",0,1,None), ("s04e05",2,2,None), ("s04e05",1,3,None), ("s04e05",3,2,None),
 ("s04e06",3,1,None), ("s04e06",2,2,None), ("s04e06",1,3,None),
 ("s04e07",1,2,None), ("s04e07",2,3,None), ("s04e07",3,1,None),
 ("s04e08",0,1,None), ("s04e08",1,3,"Two brothers with a country waiting on their decision revisit a childhood dispute over roast chicken and steak."), ("s04e08",2,2,None),
 ("s04e09",0,2,None), ("s04e09",1,2,None), ("s04e09",2,3,None),
 ("s04e10",1,2,None), ("s04e10",3,2,None), ("s04e10",0,3,None),
]
CUSTOM = [
 ("s01e01","Boy narrowly fails to hit a home run for a million dollars; he receives a torn quarter of the cheque, and his family a confidentiality agreement.",
  "Roman offers a staff member's son a million dollars for a home run at the family softball game. The boy is thrown out, Roman tears up the cheque and hands him a piece ('It's a quarter million. Enjoy.'), and Colin has the family sign a non-disclosure agreement.",1),
 ("s01e06","Company board takes attendance for the first time in its history, to buy time for a director who is running through traffic.",
  "With Kendall grounded by closed airspace and stuck on the road, the board stalls his vote of no confidence with a roll call. 'We've never done roll call.' 'We're doing it today.'",1),
]
out=[]; n={}
for ep,i,lvl,txt in PICKS:
    d=json.load(open(os.path.join(ROOT,"content","episodes",ep+".json")))
    p=d["poorly"][i]; n[ep]=n.get(ep,0)+1
    out.append({"k":"poorly","id":f"{ep}-x{n[ep]:02d}","ep":ep,"text":txt or p["text"],"why":p["why"],"level":lvl})
for ep,txt,why,lvl in CUSTOM:
    n[ep]=n.get(ep,0)+1
    out.append({"k":"poorly","id":f"{ep}-x{n[ep]:02d}","ep":ep,"text":txt,"why":why,"level":lvl})
out.sort(key=lambda r:r["id"])
json.dump(out,open(os.path.join(ROOT,"content","drafts","poorly_literal.json"),"w"),ensure_ascii=False,indent=1)
print(len(out),"descriptions;",len(n),"episodes; longest",max(len(r["text"].split()) for r in out),"words")
