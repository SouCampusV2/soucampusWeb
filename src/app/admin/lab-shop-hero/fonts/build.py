# Собирает SouPixel.woff2 из пиксельных сеток Monocraft (OFL-1.1):
# те же буквы, но у каждой своя ширина, как в игре.
import json,sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
src={c['codepoint']:c for c in json.load(open(sys.argv[1],encoding='utf8'))}
P=128
own={'i':(['#','.','#','#','#','#','#'],0),'l':(['#.','#.','#.','#.','#.','#.','.#'],0),
 't':(['.#.','.#.','###','.#.','.#.','.#.','..#'],0),'f':(['..##','.#..','####','.#..','.#..','.#..','.#..'],0)}
order=['.notdef','space'];cmap={32:'space'};glyphs={};adv={}
def draw(rows,desc):
    pen=TTGlyphPen(None);h=len(rows)
    for y,r in enumerate(rows):
        x=0
        while x<len(r):
            if r[x]=='#':
                e=x
                while e<len(r) and r[e]=='#':e+=1
                b=(h-1-y-desc)*P;t=b+P
                pen.moveTo((x*P,b));pen.lineTo((x*P,t));pen.lineTo((e*P,t));pen.lineTo((e*P,b));pen.closePath();x=e
            else:x+=1
    return pen.glyph()
glyphs['.notdef']=draw(['#####']*7,0);adv['.notdef']=6*P
glyphs['space']=TTGlyphPen(None).glyph();adv['space']=4*P
for cp in list(range(33,127))+[0x20ac,0x2019,0x2026,0xd7,0x2014,0x2013,0xe9]:
    c=src.get(cp)
    if chr(cp) in own: rows,d=own[chr(cp)]
    elif c:
        g=c['pixels'];d=c.get('descent',0)
        lo=min(r.index(1) for r in g if any(r));hi=max(len(r)-1-r[::-1].index(1) for r in g if any(r))
        rows=[''.join('#' if v else '.' for v in (r+[0]*9)[lo:hi+1]) for r in g]
    else:continue
    n='u%04X'%cp;order.append(n);cmap[cp]=n;glyphs[n]=draw(rows,d);adv[n]=(len(rows[0])+1)*P
fb=FontBuilder(1024,isTTF=True);fb.setupGlyphOrder(order);fb.setupCharacterMap(cmap);fb.setupGlyf(glyphs)
gl=fb.font['glyf'];fb.setupHorizontalMetrics({n:(adv[n],getattr(gl[n],'xMin',0)) for n in order})
fb.setupHorizontalHeader(ascent=8*P,descent=-2*P)
fb.setupNameTable({'familyName':'SouPixel','styleName':'Regular','fullName':'SouPixel','psName':'SouPixel-Regular','version':'Version 1.0',
 'copyright':'Based on Monocraft, Copyright (c) 2022, Idrees Hassan. Modified by SouCampus.','licenseDescription':'SIL Open Font License 1.1','licenseInfoURL':'https://openfontlicense.org'})
fb.setupOS2(sTypoAscender=8*P,sTypoDescender=-2*P,usWinAscent=8*P,usWinDescent=2*P,sxHeight=5*P,sCapHeight=7*P);fb.setupPost()
fb.font.flavor='woff2';fb.save(sys.argv[2]);print(len(order))
