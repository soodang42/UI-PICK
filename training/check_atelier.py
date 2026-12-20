"""Independent, aggregate-only audit of offline scene exercises.

python -B -m training.check_atelier .local/atelier/train-specs.jsonl
No model, generator, training sources, user responses or rendering required.
"""
import argparse
from collections import Counter, defaultdict
from contextlib import nullcontext
from hashlib import sha256
from itertools import combinations
import json
import math
from pathlib import Path
import re
from unicodedata import name,normalize

ROLES = {
    'task': 'capture explore monitor create organize connect',
    'medium': 'photo print craft 3d drawing data',
    'shot': 'macro overhead landscape portrait detail diagram',
    'light': 'day dusk night studio diffuse ink',
    'form': 'bleed inset split overlay medallion grid',
}
COMPONENTS = {
    'align': 'left center right', 'icon': 'leading trailing none',
    'bodyAlign': 'left center right', 'actionAlign': 'left center right wide',
    'button': 'solid outline tint ink', 'nav': 'top bottom',
    'bar': 'plain line island inverse', 'active': 'pill line block',
    'display': 'text icons both', 'medium': ROLES['medium'], 'tone': ROLES['light'],
}
HEX = re.compile(r'#[a-fA-F0-9]{6}')
RANGES = dict(heading=(24,64), body=(14,20), label=(14,20), weight=(300,950),
              height=(48,80), inset=(0,28), radius=(0,40), navHeight=(44,84),
              tabSize=(12,16), tabCount=(3,5), tabWidth=(44,120))


def require(ok,code):
    if not ok:
        raise ValueError(code)


def distinct(pairs):
    result=dict(pairs)
    require(len(result)==len(pairs),'duplicate JSON keys')
    return result


def width(text,size):
    # Integer hundredths of 1 em, rounded up. Does not measure a physical font.
    total=0
    for c in text:
        if c.isspace():
            total+=32
        elif c.isascii() or c.isnumeric() or 'LATIN' in name(c,''):
            total+=65
        else:
            total+=100
    return (total*size+99)//100


def bbox(b,parent=(0,0,360,540),margin=0):
    require(type(b) is list and len(b)==4 and all(type(n) is int for n in b),'rectangle type')
    x,y,w,h=b
    l,t,W,H=parent
    return min(w,h)>0 and x>=l+margin and y>=t+margin and x+w<=l+W-margin and y+h<=t+H-margin


def relation(a,b,gap=0):
    x,y,w,h=a
    l,t,W,H=b
    if y+h+gap<=t:
        return 'up'
    if t+H+gap<=y:
        return 'down'
    if x+w+gap<=l:
        return 'left'
    if l+W+gap<=x:
        return 'right'
    return 'over' if y*2+h<t*2+H else 'under'


def structure(boxes,form):
    t,m,a,s=[boxes[k] for k in 'TMAS']
    relations=tuple(relation(x,y) for x,y in ((t,m),(a,m),(s,m),(a,t),(s,t),(a,s)))
    x,_,w,_=a
    pos='wide' if w>=260 else 'left' if 2*x+w<290 else 'right' if 2*x+w>430 else 'center'
    return (form,*relations,pos)


def linear_rgb(code):
    require(isinstance(code,str) and HEX.fullmatch(code),'color syntax')
    rgb=[int(code[i:i+2],16)/255 for i in (1,3,5)]
    return [v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]


def lightness(code):
    # Oklab L metadata and contrast ratios are two different measurements.
    r,g,b=linear_rgb(code)
    l=(.4122214708*r+.5363325363*g+.0514459929*b)**(1/3)
    m=(.2119034982*r+.6806995451*g+.1073969566*b)**(1/3)
    s=(.0883024619*r+.2817188376*g+.6299787005*b)**(1/3)
    return round(100*(.2104542553*l+.793617785*m-.0040720468*s))


def luminance(code):
    r,g,b=linear_rgb(code)
    return .2126*r+.7152*g+.0722*b+.05


def color_contract(s):
    for key,base in (('L','bg'),('accentL','accent')):
        require(type(s[key]) is int and s[key]==lightness(s[base]),'lightness metadata')
    pairs=[('bg','ink'),('bg','secondaryInk'),('buttonFill','buttonInk'),
           ('navFill','navInk'),('activeFill','activeInk'),('overlayFill','overlayInk')]
    edges=[('bg','accent'),('bg','buttonEdge'),('navFill','activeEdge')]
    if s['button']=='outline':
        edges.append(('buttonFill','buttonEdge'))
    edges.append(('activeFill','activeEdge') if s['active']=='line' else ('navFill','activeFill'))
    levels={k:luminance(s[k]) for pair in pairs+edges for k in pair}
    def minimum(group):
        return min(max(levels[a],levels[b])/min(levels[a],levels[b]) for a,b in group)
    ink,edge=minimum(pairs),minimum(edges)
    require(ink>=4.5 and edge>=3.,'contrast')
    return ink,edge


def media(form,tiles,m,signature):
    require(isinstance(tiles,list) and len(tiles) in ((2,4,6) if form=='grid' else (1,)),'tile count')
    require(all(bbox(t,m) and min(t[2:])>=64 for t in tiles),'tile boundaries')
    require(all(relation(a,b,8) in ('left','right','up','down') for a,b in combinations(tiles,2)),
            'tile gap')
    if form=='grid':
        cols,rows={2:(2,1),4:(2,2),6:(3,2)}[len(tiles)]
        x,y,w,h=m
        W=(w-8*(cols-1))//cols
        H=(h-8*(rows-1))//rows
        require(tiles==[[x+i*(W+8),y+j*(H+8),W,H] for j in range(rows) for i in range(cols)],
                'grid coverage')
    else:
        require(tiles==[m],'hero coverage')
    if form=='medallion':
        require(m[2]==m[3] and 2*m[0]+m[2] in (359,360),'medallion')
    if form=='bleed':
        require(m[2]==360,'bleed')
    if form in ('inset','grid'):
        require(m[0]>0 and m[0]+m[2]<360,'inset')
    if form=='split':
        require(any(d in ('left','right') for d in signature[1:3]),'split')
    if form=='overlay':
        require(signature[1] in ('over','under'),'overlay missing title')


def navigation(s,tabs):
    n=s['tabCount']
    require(isinstance(tabs,list) and n==len(tabs) and
            all(isinstance(t,str) and t.strip()==t and 1<=len(t)<=5 for t in tabs)
            and len(set(tabs))==n,'destinations')
    h=s['navHeight']
    w=s['tabWidth']
    left=s['inset']
    slots=s['navSlots']
    require(isinstance(slots,list) and len(slots)==n and
            all(bbox(slot,(left,0,360-2*left,h)) for slot in slots),'navigation viewport')
    require(w==(360-2*left)//n and slots==[[left+i*w,0,w,h] for i in range(n)],'navigation slots')
    require(0<=360-left-sum(slots[-1][::2])<n,'navigation horizontal remainder')
    require(h==(s['tabSize']+46 if s['display']=='both' else 50),'navigation frame')
    require(h>=s['tabSize']+(46 if s['display']=='both' else 12),'navigation height')
    if s['display']!='icons':
        require(max(width(t,s['tabSize']) for t in tabs)+6<=w,'navigation labels')


def alignment(row,signature):
    s=row['style']
    m,t,z,a=[row['boxes'][k] for k in 'MTSA']
    # A long caption or a caption no longer sharing the heading's column
    # should have its own left reading edge.
    separate=abs(t[0]-z[0])>36 and abs(t[2]-z[2])>36
    long=width(row['status'],s['body'])*100>84*z[2]
    expected='left' if separate or long else s['align']
    require(s['bodyAlign']==expected,'body alignment')
    require(s['actionAlign']==signature[-1],'action alignment')
    # Check actual horizontal anchoring, not just the coarse action class.
    overlay=row['form']=='overlay'
    margin=t[0]-m[0] if overlay else z[0]
    require(18<=margin<=28 and 2*z[0]+z[2]==360,'body horizontal margin')
    x,_,w,_=a
    require(margin<=x and x+w<=360-margin,'action horizontal padding')
    if row['form']=='split' and signature[2]=='right':
        require(x-m[0]-m[2] in (12,16,20,24),'split action gutter')
    elif row['form']=='split' and signature[2]=='left':
        require(x==margin,'split action margin')
    else:
        require(x in (margin,360-margin-w,(360-w)//2),'action horizontal anchor')


def verify(record):
    require(type(record['pool']) is int and 0<=record['pool']<8,'invalid pool')
    s=record['style']
    for obj,fields in ((record,ROLES),(s,COMPONENTS)):
        for field,options in fields.items():
            require(obj[field] in options.split(),'unknown '+field)
    for field,(low,high) in RANGES.items():
        require(type(s[field]) is int and low<=s[field]<=high,'invalid '+field)
    for field,lo,hi in [('brief',1,math.inf),('subject',15,50),('title',1,8),('status',1,17),('action',1,8)]:
        v=record[field]
        require(type(v) is str and lo<=len(v)<=hi and v.strip()==v and v.isprintable(),'invalid '+field)
    require(type(record['selection']) in (int,float) and math.isfinite(record['selection']),'selection')
    require(s['radius']*2<=s['height'],'button radius')
    boxes=record['boxes']
    form=record['form']
    require(isinstance(boxes,dict) and set(boxes)==set('MTSA') and all(bbox(b) for b in boxes.values()),
            'content bounds')
    require(max(y+h for x,y,w,h in boxes.values())>=374,'content reach')
    sig=structure(boxes,form)
    require(list(sig)==record['signature'],'stale signature')
    m,t,z,a=[boxes[k] for k in 'MTSA']
    require(all(relation(x,y,6) in ('up','down','left','right') for x,y in combinations([t,z,a],2)),
            'colliding controls or text')
    require(t[2]>=width(record['title'],s['heading'])+3 and 100*t[3]>=128*s['heading'],'title fit')
    require(z[2]>=width(record['status'],s['body'])+2 and 100*z[3]>=145*s['body'],'status fit')
    icon=0 if s['icon']=='none' else s['label']+12
    require(a[2]>=width(record['action'],s['label'])+30+icon and a[3]==s['height'],'action fit')
    require(sig[2] not in ('over','under'),'action covers media')
    for label in (t,z):
        if relation(label,m) in ('over','under'):
            require(form=='overlay' and bbox(label,m,12) and label[0]>=m[0]+14
                    and sum(label[::2])<=m[0]+m[2]-14,'overlay bounds')
    media(form,s['tiles'],m,sig)
    navigation(s,record['tabs'])
    alignment(record,sig)
    return sig,color_contract(s)


def audit(path,per_brief=24):
    groups=defaultdict(list)
    coverage={key:Counter() for key in ROLES}
    coverage.update({'style.'+k:Counter() for k in COMPONENTS})
    issues=Counter()
    exact=Counter()
    signatures=Counter()
    subject_owner={}
    pool_rows=Counter()
    pool_briefs=defaultdict(set)
    pool_palettes=defaultdict(set)
    brief_pools=defaultdict(set)
    palette_pools=defaultdict(set)
    min_ink=min_edge=math.inf
    digest=sha256()
    count=0
    with (nullcontext(path) if hasattr(path, 'read') else Path(path).open('rb')) as source:
        for raw in source:
            digest.update(raw)
            count+=1
            try:
                r=json.loads(raw.decode('utf8'),object_pairs_hook=distinct)
                sig,(ink,edge)=verify(r)
                pool=r['pool']
                brief=normalize('NFC',' '.join(r['brief'].split()))
                palette=tuple(r['style'][k].upper() for k in ('bg','ink','accent'))
                brief_pools[brief].add(pool)
                palette_pools[palette].add(pool)
                pool_rows[pool]+=1
                pool_briefs[pool].add(brief)
                pool_palettes[pool].add(palette)
                ident=(r['task'],r['subject'],r['medium'],r['light'],r['shot'],
                       r['title'],r['status'],r['action'],tuple(r['tabs']))
                prior=groups[r['brief']]
                require(not prior or prior[0][0]==ident,'brief content inconsistent')
                require(subject_owner.setdefault(r['subject'],r['brief'])==r['brief'],'reused subject')
            except (KeyError,TypeError,IndexError,UnicodeError,json.JSONDecodeError,OverflowError,RecursionError):
                issues['format or missing field']+=1
                continue
            except ValueError as exc:
                # Report only fixed diagnostic codes, never row content.
                issues[str(exc) if exc.__traceback__.tb_next else 'parse error']+=1
                continue
            prior.append((ident,sig))
            signatures[sig]+=1
            exact[tuple(tuple(r['boxes'][k]) for k in 'MTSA')]+=1
            min_ink,min_edge=min(min_ink,ink),min(min_edge,edge)
            for key in ROLES:
                coverage[key][r[key]]+=1
            for key in COMPONENTS:
                coverage['style.'+key][r['style'][key]]+=1
    repeats=coarse_repeats=0
    for entries in groups.values():
        if len(entries)!=per_brief:
            issues['wrong count for brief']+=1
        repeats+=len(entries)-len({sig for _,sig in entries})
        coarse_repeats+=len(entries)-len({sig[1:] for _,sig in entries})
    if repeats:
        issues['reused structure within brief']=repeats
    if coarse_repeats:
        issues['reused arrangement without form within brief']=coarse_repeats
    repeated_boxes=sum(exact.values())-len(exact)
    if repeated_boxes:
        issues['duplicate geometry across corpus']=repeated_boxes
    if not count:
        issues['empty corpus']=1
    leaked_briefs=sum(len(v)>1 for v in brief_pools.values())
    leaked_palettes=sum(len(v)>1 for v in palette_pools.values())
    if leaked_briefs:
        issues['brief in multiple pools']=leaked_briefs
    if leaked_palettes:
        issues['palette in multiple pools']=leaked_palettes
    # A valid holdout subset need not include every category, but each
    # individual field is still checked against its allowed values.
    if len(pool_rows)==8:
        for field,options in ROLES.items():
            if set(coverage[field])!=set(options.split()):
                issues['incomplete '+field]+=1
        for field,options in COMPONENTS.items():
            if set(coverage['style.'+field])!=set(options.split()):
                issues['incomplete style.'+field]+=1
    valid=sum(signatures.values())
    return {'ok':not issues,'sha256':digest.hexdigest(),'lines':count,'valid_rows':valid,
            'briefs':len(groups),'per_brief':dict(Counter(map(len,groups.values()))),
            'pool_count':len(pool_rows),'pool_counts':dict(pool_rows),
            'pool_briefs':{k:len(v) for k,v in pool_briefs.items()},
            'pool_palettes':{k:len(v) for k,v in pool_palettes.items()},
            'palettes':len(palette_pools),'leaked_briefs':leaked_briefs,
            'leaked_palettes':leaked_palettes,
            'duplicates_in_brief':repeats,'duplicates_in_brief_without_form':coarse_repeats,
            'global_structures':len(signatures),'global_structure_repeat_rows':valid-len(signatures),
            'global_structures_without_form':len({sig[1:] for sig in signatures}),
            'global_exact_box_sets':len(exact),'global_exact_box_repeat_rows':valid-len(exact),
            'global_distinct_relative_orders':len({sig[1:-1] for sig in signatures}),
            'minimum_text_contrast':round(min_ink,5) if valid else None,
            'minimum_indicator_contrast':round(min_edge,5) if valid else None,
            'counts':coverage,'issues':issues}


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('path',type=Path)
    cli.add_argument('--per-brief',default=24,type=int)
    args=cli.parse_args()
    report=audit(args.path,args.per_brief)
    print(json.dumps(report,sort_keys=True,allow_nan=False))
    raise SystemExit(0 if report['ok'] else 1)
