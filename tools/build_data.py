"""Build cards.json and spreads.json for the trainer from the readmyspread articles."""
import re,glob,json,html,sys
src,out=sys.argv[1:3]
R=['0','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI']
RANK=['Ace','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Page','Knight','Queen','King']
EL={'Wands':'fire','Cups':'water','Swords':'air','Pentacles':'earth'}
slug=lambda s:re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
txt=lambda s:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s))).replace(' .','.').replace(' ,',',').strip()
cards=[]
for f in sorted(glob.glob(src+'/*meanings.html')):
  for h,b in re.findall(r'<h2>([^<]*)</h2>\s*(.*?)(?=<h2>|\Z)',open(f).read(),re.S):
    h=html.unescape(h); maj=re.match(r'(.+) \(([0IVX]+)\)$',h); mi=re.match(r'(\w+) of (Cups|Wands|Swords|Pentacles)$',h)
    if not(maj or mi): continue
    kw=re.search(r'<strong>(.*?)</strong>',b,re.S)
    keys=[k.strip().lower() for k in re.sub(r'^\s*keywords:?\s*','',txt(kw.group(1)),flags=re.I).rstrip('.').split(',')]
    if re.match(r'\s*keywords:?\s*$',txt(kw.group(1)),re.I): raise SystemExit('split keywords '+h)
    body=txt(b.replace(kw.group(0),''))
    tip=re.search(r'\bIn a spread:\s*(.*)$',body)
    if tip: body=body[:tip.start()].strip()
    m=re.search(r'\bReversed\b[:,]?\s*',body)
    up,rev=(body[:m.start()].strip(),body[m.end():].strip()) if m else (body,'')
    rev=rev[:1].upper()+rev[1:]
    c=dict(id=slug(maj.group(1) if maj else h),name=maj.group(1) if maj else h,arcana='major' if maj else 'minor')
    if tip: c['inSpread']=tip.group(1)[:1].upper()+tip.group(1)[1:]
    if maj: c.update(number=R.index(maj.group(2)),numeral=maj.group(2))
    else: c.update(suit=mi.group(2).lower(),element=EL[mi.group(2)],number=RANK.index(mi.group(1))+1,rank=mi.group(1).lower())
    c.update(keywords=keys,upright=up,reversed=rev,source=f.split('/')[-1][:-5]); cards.append(c)
order=['wands','cups','swords','pentacles']
cards.sort(key=lambda c:(c['arcana']!='major',order.index(c['suit']) if 'suit' in c else 0,c['number']))
# x,y in card widths from the layout centre (y up); rot in degrees. Order = deal order.
import math
def ring(n,start,step,r=3): return [(round(r*math.cos(math.radians(start+i*step)),2),round(r*math.sin(math.radians(start+i*step)),2)) for i in range(n)]
def S(id,name,level,src,pos,labels): 
  assert len(pos)==len(labels),name
  return dict(id=id,name=name,level=level,source=src,positions=[dict(order=i+1,label=l[0],asks=l[1],x=p[0],y=p[1],rot=p[2] if len(p)>2 else 0) for i,(p,l) in enumerate(zip(pos,labels))])
def L(s): return [tuple(x.split('|')) for x in s.strip().split('\n')]
row=[(-1.4,0),(0,0),(1.4,0)]
sp=[
S('one-card','One card',1,'the-one-card-tarot-spread',[(0,0)],L("The question|What should I keep in mind?")),
S('three-card','Past, present, next',1,'the-three-card-tarot-spread',row,L("Past|Background and influences that shaped the situation\nPresent|Where things stand now, and what is most active\nNext|A direction to consider if things carry on as they are")),
S('situation-action-outcome','Situation, action, outcome',1,'the-three-card-tarot-spread',row,L("Situation|What is going on\nAction|What you might do\nOutcome|What could follow")),
S('yes-or-no','Yes or no',2,'the-yes-or-no-tarot-spread',row,L("The case for yes|What speaks in favour of going ahead?\nThe case against|What gives you pause?\nWhat tips the balance|What might decide it for you?")),
S('mind-body-spirit','Mind, body and spirit',2,'the-mind-body-and-spirit-tarot-spread',[(-.9,-.95),(.9,-.95),(0,.95)],L("Mind|What is taking up headspace\nBody|Energy, routines and the practical side of daily life\nSpirit|Values, hopes and sense of direction")),
S('two-path','Two-path decision',3,'the-two-path-decision-tarot-spread',[(0,1.9),(-1.6,.95),(-1.6,-.95),(1.6,.95),(1.6,-.95),(0,-1.9)],L("The situation|Where you stand now\nWhat path A offers|Possible benefits of the first option\nWhat path A asks|The effort, cost or change it involves\nWhat path B offers|Possible benefits of the second option\nWhat path B asks|The effort, cost or change it involves\nAdvice|A perspective to take into your decision")),
S('pyramid','Pyramid',3,'the-pyramid-tarot-spread',[(-1.4,-1.8),(0,-1.8),(1.4,-1.8),(-.7,0),(.7,0),(0,1.8)],L("What is happening|The honest picture of the situation\nWhat is in the way|The obstacle, habit or worry\nWhat helps|A strength, resource or support you have\nWhat you can do|A practical step within your control\nWhat to let go|A pattern that may no longer serve you\nLikely direction|Where things may head as they are")),
S('horseshoe','Horseshoe',3,'the-horseshoe-tarot-spread',[(-3.6,-1.9),(-2.8,0),(-1.5,1.5),(0,2),(1.5,1.5),(2.8,0),(3.6,-1.9)],L("Past|What led up to the situation\nPresent|Where things stand now\nHidden influences|What is working beneath the surface\nYou and obstacles|Your stance, and what is in your way\nOthers and surroundings|People and circumstances around you\nAdvice|An approach to consider\nLikely outcome|Where it may head if things continue")),
S('relationship','Relationship',3,'the-relationship-tarot-spread',[(-1.6,0),(1.6,0),(0,0),(0,1.85),(0,-1.85),(-.8,-3.7),(.8,-3.7)],L("You|How you are showing up\nThe other person|How they may be showing up, as you see it\nThe connection|The quality of the bond itself\nWhat brings you together|Shared values, interests or needs\nWhat is challenging|Friction, misunderstanding or difference\nWhat could help|Something that might ease things\nWhere it may head|A direction to consider, not a verdict")),
S('moon-phase','Moon phase',4,'the-moon-phase-tarot-spread',ring(8,90,-45),L("New moon|What are you beginning?\nWaxing crescent|What is the earliest action you could take?\nFirst quarter|What needs a choice?\nWaxing gibbous|What could be adjusted?\nFull moon|What has come into the light?\nWaning gibbous|What could you pass on?\nLast quarter|What is ready to be set down?\nWaning crescent|What needs quiet before a new cycle?")),
S('celtic-cross','Celtic Cross',5,'the-celtic-cross-tarot-spread-explained',[(0,0),(0,0,90),(0,-1.9),(-1.9,0),(0,1.9),(1.9,0),(3.8,-2.7),(3.8,-.9),(3.8,.9),(3.8,2.7)],L("Heart of the matter|What the situation is really about\nCrossing|What complicates or opposes it\nFoundation|The ground the situation grew from\nRecent past|What has just passed\nCrown|What you are reaching for\nNear future|What is coming into view\nYou|How you are meeting the situation\nSurroundings|People, circumstances or expectations around you\nHopes and fears|What you wish for and are wary of\nOutcome|Where things may lead if the pattern continues")),
S('tree-of-life','Tree of Life',5,'the-tree-of-life-tarot-spread',[(0,4.5),(1.6,3.4),(-1.6,3.4),(1.6,1.2),(-1.6,1.2),(0,0),(1.6,-1.2),(-1.6,-1.2),(0,-2.4),(0,-4.3)],L("Crown|What is the highest aim here?\nWisdom|What is the drive behind it?\nUnderstanding|What structure does it need?\nMercy|Where is there room to grow?\nSeverity|What limits or discipline apply?\nBeauty|What brings balance?\nVictory|What persistence and desire are at work?\nGlory|How are thought and communication involved?\nFoundation|What habits sit underneath?\nKingdom|What does the practical present look like?")),
S('twelve-house','Astrological twelve houses',5,'the-astrological-twelve-house-tarot-spread',ring(12,180,30,4.4),L("Self|How you see yourself\nMoney and values|What you earn, own and care about\nCommunication|Everyday conversation, writing and learning\nHome and roots|Family, place and where you feel grounded\nCreativity and play|Hobbies, joy and self-expression\nDaily routines|Habits, tasks and ordinary days\nPartnerships|Close one-to-one relationships\nShared resources and change|What is held jointly, and deeper transitions\nLearning and travel|Study, beliefs and widening your view\nWork and public life|Career, reputation and long-term aims\nFriends and community|Groups, networks and shared hopes\nRest and the unseen|Solitude, recovery and what sits below")),
S('year-ahead','Year ahead',5,'the-year-ahead-tarot-spread',[(0,2.6)]+[(-3+1.2*i,.6) for i in range(6)]+[(-3+1.2*i,-1.3) for i in range(6)],[('Theme','A lens for the whole year')]+[(m,'What to focus on this month') for m in 'January February March April May June July August September October November December'.split()]),
]
for s in sp:
  for p in s['positions']: p['x']=round(p['x'],2); p['y']=round(p['y'],2)
# checks
assert len(cards)==78 and len({c['id'] for c in cards})==78
for c in cards: assert c['keywords'] and len(c['upright'])>40 and len(c['reversed'])>15,c
W,H=1,1.72
for s in sp:
  scale=1
  P=s['positions']
  hits=[]
  for i in range(len(P)):
    for j in range(i):
      a,b=P[i],P[j]
      if a['rot'] or b['rot']: continue
      if abs(a['x']-b['x'])<W and abs(a['y']-b['y'])<H: hits.append((j+1,i+1))
  print(s['id'],len(P),'overlaps',hits)
json.dump(cards,open(out+'/cards.json','w'),indent=1,ensure_ascii=False); json.dump(sp,open(out+'/spreads.json','w'),indent=1,ensure_ascii=False)
