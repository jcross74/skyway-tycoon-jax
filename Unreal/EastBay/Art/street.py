"""Bay Street bound to the game's 65 m storefront survey, metres. Pavement top +0.15 m."""
from math import pi, cos, sin
from random import Random

def build(b):
    rng=Random(81)
    m=b.mat
    box,rod,ball=b.box,b.rod,b.ball
    tar=m('Asphalt',0xC6C4C1,.78,texture='T_Asphalt.jpg')
    curb=m('Curb',0xfff9f4,.75,texture='T_Cast.png')
    slabs=[m('Slab%d'%i,c,.76,texture='T_Pavement.png') for i,c in enumerate((0xfefdfa,0xf4efea,0xfaf6eb,0xececea))]
    joint=m('Expansion',0x756f62,.82)
    yellow=m('Yellow',0xf0af37,.56)
    white=m('RoadPaint',0xebe6d8,.68)
    gray=m('CastIron',0x474747,.56,.44)
    black=m('IronTrim',0x263234,.42,.6)
    zinc=m('Galvanized',0x8D989D,.36,.68)
    scarlet=m('Red',0xb4301b,.28,.24)
    led=m('Lens',0xebe4ce,.21,.25)
    wood=m('Ipe',0x996038,.52)
    green=m('Verge',0x526433,.91)
    box(green,(32,5,-.82),(2600,1800,1))
    box(green,(32,-78,-.12),(540,105.4,.48))
    box(tar,(32,-12.7,-.155),(500,16.07,.31))
    for y in (-12.8,-12.6):
        box(yellow,(32,y,.004),(488,.097,.008))
    for y in (-9.3,-16.1):
        for x in range(-202,257,10):
            box(white,(x,y,.004),(3,.114,.008))
    for y in (-6.04,-19.36):
        box(white,(32,y,.004),(490,.113,.008))
    for i in range(-85,130):
        x=i*2
        for sign,y in [(1,-4.7),(-1,-20.7)]:
            box(curb,(x,y-sign*.206,-.031),(1.988,.413,.068),.006)
            box(curb,(x,y+sign*.103,.037),(1.988,.206,.225),.021)
    for sign,y in [(1,-4.7),(-1,-20.7)]:
        box(joint,(33,y+sign*2.32,-.04),(488,4.69,.337))
        for j in range(3):
            for x in range(-144,215,2):
                box(rng.choice(slabs),(x,y+sign*(.21+.75+1.5*j),.106),(1.991,1.49,.088),.005)
    b.group('SM_StreetDetails')
    for x in range(-50,134,23):
        for y in [-5.07,-20.33]:
            box(gray,(x,y,.009),(.94,.61,.018),.004)
            for n in range(17):box(black,(x-.41+.051*n,y,.019),(.028,.53,.009))
    for x in [2.9,31.5,56.1,84.2]:
        y=-10.82
        for r,z,mat in [(.386,.007,black),(.354,.011,gray),(.296,.015,black),(.276,.018,gray)]:
            rod(mat,(x,y,z-.004),(x,y,z),r,48)
        for i in range(-4,5):
            for j in range(-4,5):
                if i*i+j*j<21:box(black,(x+.056*i,y+.056*j,.019),(.031,.028,.004),yaw=.52)
    for x in [11.4,34.8,62.1]:
        y=-3.88
        for z1,z2,r,mat in [(.15,.24,.204,gray),(.24,.8,.136,scarlet),(.4,.438,.157,scarlet),(.82,.856,.176,scarlet),(.94,1.02,.042,zinc)]:
            rod(mat,(x,y,z1),(x,y,z2),r,20)
        ball(scarlet,(x,y,.815),(.159,.159,.155),20)
        for side in (-1,1):
            rod(scarlet,(x,y,.64),(x+side*.20,y,.64),.082,18)
            rod(zinc,(x+side*.18,y,.64),(x+side*.215,y,.64),.091,13)
            rod(gray,(x+side*.21,y,.64),(x+side*.24,y,.64),.037,6)
        rod(scarlet,(x,y,.62),(x,y-.205,.62),.101,18)
        rod(zinc,(x,y-.18,.62),(x,y-.232,.62),.108,18)
    def pole(x,y,d,reach=1.98):
        rod(curb,(x,y,.15),(x,y,.37),.245,12)
        rod(black,(x,y,.36),(x,y,1.3),.187,16,.115)
        rod(black,(x,y,1.3),(x,y,7.85),.104,16,.063)
        for z,r in [(.4,.215),(.51,.18),(1.28,.14),(1.36,.125),(7.48,.085)]:
            rod(black,(x,y,z),(x,y,z+.064),r,16)
        p=(x,y,7.85)
        for i in range(1,12):
            t=i*pi/22
            q=(x,y+d*(1-cos(t))*reach,7.85+1.28*sin(t))
            rod(black,p,q,.059,12)
            p=q
        rod(black,(x,y,7.17),(x,y+.687*reach*d,9.062),.031,8)
        ball(black,(x,y+d*(reach+.28),9.1),(.239,.541,.127),16)
        ball(led,(x,y+d*(reach+.32),9.048),(.22,.447,.104),16)
    for x in range(-81,167,44):
        pole(x+.3,-3.89,-1)
        # South lamps light the curb and stay outside the moving train.
        pole(x+22.5,-22.13,1,1.05)
    for x,y in [(36,-23.6),(63,-23.6),(-8,-23.6)]:
        for j in range(6):
            box(wood,(x,y+j*.08,.62),(1.86,.069,.047),.013)
            box(wood,(x,y-.06-j*.012,.682+j*.079),(1.86,.041,.067),.009)
        for d in [-.774,.774]:
            box(black,(x+d,y+.18,.55),(.058,.615,.072),.007)
            rod(black,(x+d,y+.23,.15),(x+d,y+.23,.56),.041)
            rod(black,(x+d,y-.144,1.119),(x+d,y-.04,.52),.035)
            rod(black,(x+d,y+.34,.57),(x+d,y+.34,.84),.023)
            rod(black,(x+d,y+.34,.84),(x+d,y-.1,.84),.023)
    for x in (-10,88):
        for j in range(17):box(white,(x,-5.6-j*.88,.013),(3.3,.37,.009))
        for d in (-1,1):
            y=-12.7+d*9.05
            rod(black,(x+2*d,y,.15),(x+2*d,y,5.65),.08,16)
            rod(black,(x+2*d,y,5.49),(x+2*d,y-9*d,5.49),.06)
            for j in (3,6):
                q=y-d*j
                box(black,(x+2*d,q,4.917),(.26,.43,1.19),.035)
                for h,color in enumerate((scarlet,yellow,m("Signal",0x31ff83,glow=4))):
                    a=x+2*d
                    rod(color,(a-.15*d,q,5.27-h*.35),(a-.136*d,q,5.27-h*.35),.142,16)


    # 112 E Bay, city-managed monthly parking. The south walk stays at
    # street level while the parking stalls sit behind the planted verge.
    box(tar,(34,-42.84,.047),(69.6,20.32,.186))
    for row,side in [(-36.51,1),(-49.03,-1)]:
        for i in range(21):
            x=1.2+3.2*i
            box(white,(x,row,.145),(.092,6.354,.008))
            if i==20:break
            box(curb,(x+1.6,row+2.37*side,.215),(2.09,.21,.15),.045)
    # Lot curb with an open drive aisle on the Ocean Street side.
    for y in (-32.77,-52.88):
        box(curb,(34,y,.231),(69.68,.195,.177),.016)
    for x in (1.18,65.25):
        for y in (-36.04,-49.74):
            box(curb,(x,y,.241),(.215,6.18,.202),.02)
    for x in (8,29,51,63):
        for y in (-32.88,-52.92):
            rod(curb,(x,y,.141),(x,y,.927),.187,11)
            rod(black,(x,y,.887),(x,y,5.933),.073,12)
            for side in (-1,1):
                box(gray,(x+side*.38,y,5.866),(.83,.493,.148),.049)
                box(led,(x+side*.46,y,5.781),(.538,.374,.026))
    # Small sign faces the road. Model the mounting straps and two posts.
    b.mat('LotGlass',0x233B49,.102,.46)
    sign=m('ParkingNavy',0x193749,.39,.24)
    for side in (-1,1):
        rod(black,(31+side*1.09,-31.93,.119),(31+side*1.09,-31.93,2.738),.044,9)
    box(white,(31,-31.92,2.269),(2.985,.172,1.04),.026)
    box(sign,(31,-31.826,2.269),(2.922,.057,.977),.013)
    b.text(white,'BAY & OCEAN LOT',(31,-31.781,2.457),2.48,.215,depth=.011,north=True)
    b.text(white,'112 E BAY ST',(31,-31.781,2.066),1.57,.17,depth=.011,north=True)
