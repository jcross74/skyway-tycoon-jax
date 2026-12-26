"""The 100 block of East Bay, north side. +X east, +Y toward Forsyth, +Z up.
The three frontage widths match src/bay-sites.js and src/bay-elbow.js.
"""
from math import cos, sin, pi
from random import Random


def build(b):
    rng = Random(904)
    box, rod, face = b.box, b.rod, b.face
    stone = b.mat('Bay_Limestone', 0xDBBB91, .77)
    pale = b.mat('Bay_Keystone', 0xE9D9BE, .71)
    buff = b.mat('Bay_Travertine', 0xB89B74, .69)
    base = b.mat('Bay_Granite', 0x786F65, .41)
    zinc = b.mat('Bay_Zinc', 0x8A9795, .47, .55)
    iron = b.mat('Bay_BlackenedSteel', 0x202427, .32, .57)
    bronze = b.mat('Bay_AntiqueBronze', 0x79543A, .37, .56)
    brass = b.mat('Bay_BrushedBrass', 0xD4A65C, .28, .79)
    teak = b.mat('Bay_Teak', 0x8B502D, .47, 0, .07)
    oak = b.mat('Bay_Oak', 0xC69055, .49, 0, .09)
    dark = b.mat('Bay_Shadow', 0x251D1A, .72)
    glass = b.mat('Bay_DisplayGlass', 0xC7E4E8, .075, 0, 0, True)
    office = b.mat('Bay_WindowGlass', 0x96B8C7, .11, 0, 0, True)
    slate = b.mat('Bay_Spandrel', 0x2E4651, .20, .37)
    frost = b.mat('Bay_Shade', 0x938A77, .85)
    letters = b.mat('Bay_SignLetters', 0xFFEBBF, .32, .19, .34)
    light = b.mat('Bay_MilkGlass', 0xFFD59B, .33, 0, 4.5)
    strip = b.mat('Bay_AccentLight', 0xFFCC85, .42, 0, 1.68)
    mortar = b.mat('Bay_Repointing',0xB48562,.85)
    brick = [b.mat('Bay_Fired%d'%i, tint, .83) for i,tint in
             enumerate([0xA64B2D, 0xAD5532, 0xB9653A, 0xA55134, 0xBD6D43])]
    shade = b.mat('Bay_HolmesCanvas',0x4B322A,.83)
    green = b.mat('Bay_GrillTrim',0x184337,.58)
    stucco = b.mat('Bay_Salmon',0xC78359,.82)
    rust = b.mat('Bay_GrillRed',0xB63722,.68)

    def trim(x,z,w,d,h,mat,depth=0):
        box(mat,(x,depth,z),(w,d,h),.009)

    def brickwork(left,right,low,high):
        # Individually placed exterior courses, omitted behind window openings.
        n=max(1,round((high-low)/.091))
        pitch=(high-low)/n
        for row in range(n):
            z=low+row*pitch
            u=left if row%2 else left-.119
            while u<right:
                l,r=max(left,u)+.005,min(right,u+.238)-.005
                if r>l:
                    face(rng.choice(brick),[(l,-.008,z+.005),(r,-.008,z+.005),
                                           (r,-.008,z+pitch-.005),(l,-.008,z+pitch-.005)])
                u+=.238

    def sash(x,sill,height,w,reveal,frame,arch_key=False):
        # Sash, lintel, blind and opaque backing nested inside the reveal.
        top=sill+height
        z=(sill+top)/2
        trim(x,z,w+.24,.22,height+.25,frame,-.088)
        trim(x,z,w+.06,.096,height+.055,slate,-.199)
        drop=rng.uniform(.13,height*.61)
        trim(x,top-drop/2,w,.027,drop,frost,-.26)
        face(office,[(x-w/2,-.28,sill),(x+w/2,-.28,sill),(x+w/2,-.28,top),(x-w/2,-.28,top)])
        for dx in (-w/2,0,w/2):
            trim(x+dx,z,.05,.105,height,iron,-.32)
        for h in (sill,z+.19,top):
            trim(x,h,w+.07,.122,.067,iron,-.323)
        for h in (sill-.105,top+.104):
            trim(x,h,w+.47,.475,.165,reveal,-.152)
        if arch_key:
            trim(x,top+.145,.299,.424,.391,pale,-.22)

    def room(x,width,lit=True):
        # Darkened bays have blinds and no suggested interior use or signage.
        box(base,(x,3.1,.113),(width-.012,6.202,.075))
        box(dark,(x,6.1,2.171),(width,.32,4.245))
        for s in (-1,1):
            box(bronze,(x+s*(width/2-.08),3.27,2.17),(.135,6.1,4.22))
        if not lit:
            for j in range(30):
                box(iron if j%2 else slate,(x,.76,1.17+j*.10),(width-.32,.047,.096))
            return
        box(teak,(x,3.78,.68),(width*.77,1.,1.06))
        box(oak,(x,3.78,1.204),(width*.79,1.083,.099),.02)
        box(strip,(x,3.27,1.117),(width*.76,.031,.022))
        for k in range(3):
            z=1.5+k*.54
            box(bronze,(x,5.7,z),(width-.5,.51,.106))
            box(strip,(x,5.45,z-.045),(width-.71,.031,.024))
            for j in range(round((width-1)/.23)):
                u=x-width*.5+.55+j*.23
                tint=rng.choice([teak,oak,green,brass,dark])
                h=rng.uniform(.19,.34)
                rod(tint,(u,5.7,z+.052),(u,5.7,z+h),.074,6)
                rod(tint,(u,5.7,z+h),(u,5.7,z+h+.09),.028,6)
        n=round(width/1.76)
        for j in range(n):
            u=x+(j+.5-n*.5)*width/n
            rod(iron,(u,1.93,2.612),(u,1.93,4.271),.014,7)
            rod(brass,(u,1.93,2.59),(u,1.93,2.796),.209,16,.077)
            b.ball(light,(u,1.93,2.568),(.115,.115,.124),12)

    def window(x,w,frame,door=False):
        low=.207 if door else .68
        y=.24 if door else .057
        for sign in (-1,1):
            box(frame,(x+sign*w/2,.086,2.16),(.109,.51,4.04))
        face(glass,[(x-w/2,y,low),(x+w/2,y,low),(x+w/2,y,4.158),(x-w/2,y,4.158)])
        for z in (low,2.76,3.92):
            box(iron,(x,y-.04,z),(w,.123,.097))
        box(iron,(x,y-.049,2.12),(.071,.117,3.89))
        if door:
            for s in (-1,1):
                u=x+.106*s
                rod(brass,(u,y-.179,.99),(u,y-.179,1.75),.019,9)
                for z in (1.06,1.68):
                    rod(brass,(u,y-.18,z),(u,y,z),.017,7)
            box(brass,(x,.04,.18),(w,.487,.039))
            box(frame,(x,y-.047,.407),(w,.116,.372))
        else:
            box(frame,(x,0,.403),(w,.28,.507))
            box(bronze,(x,-.01,.672),(w+.03,.342,.091))
            box(brass,(x,-.15,.518),(w-.17,.035,.024))

    def awning(x,w,tint,title,length):
        # Sloped canvas with an overhanging metal lip rather than shop-to-shop stripes.
        left,right=x-w*.5,x+w*.5
        face(tint,[(left,-1.73,3.448),(right,-1.73,3.448),
                   (right,-.112,4.216),(left,-.112,4.216)])
        for edge in (left+.012,right-.012):
            rod(iron,(edge,-.122,4.2),(edge,-1.72,3.445),.029,8)
            rod(iron,(edge,-1.723,3.22),(edge,-.11,2.89),.022,7)
            face(tint,[(edge,-.116,4.21),(edge,-.116,3.4),(edge,-1.73,3.44)])
        trim(x,3.238,w,.121,.432,tint,-1.735)
        trim(x,3.025,w,.129,.033,bronze,-1.735)
        if title:
            b.text(letters,title,(x,-1.821,3.233),length,.285,depth=.028)

    def cowford():
        # Former bank. Moulded arches and round attic windows return onto Ocean.
        w,d=17.64,20.42
        x=w/2
        box(stone,(x,d/2,8.425),(w,d,8.45))
        box(base,(x,12.95,2.17),(w-.52,14.9,4.24))
        room(x,w)
        for h,reach,depth,tint in [(5.31,.165,.14,pale),(8.605,.278,.189,pale),
                (8.813,.424,.124,bronze),(9.217,.624,.24,pale),(9.405,.705,.077,brass),
                (12.233,.341,.208,pale),(12.536,.385,.175,bronze)]:
            box(tint,(x,d/2,h),(w+2*reach,d+2*reach,depth),.015)
        def bank_side(width,n,side):
            def at(u,v,z):
                return (v,d-u,z) if side else (u,v,z)
            def block(m,u,v,z,du,dv,h):
                box(m,at(u,v,z),(dv,du,h) if side else (du,dv,h),.007)
            def curve(u,r,j,v):
                a=pi*j/20
                return at(u+r*cos(a),v,3.17+r*sin(a))
            pitch=(width-2.35)/n
            for j in range(n):
                u=1.175+(j+.5)*pitch
                door=j==n//2
                # Squared lower masonry stops at the fanlight spring line.
                block(stone,u,-.01,3.92,pitch,.236,1.52)
                for k in range(20):
                    face(slate,[at(u,-.142,3.17),curve(u,1.02,k,-.142),curve(u,1.02,k+1,-.142)])
                    face(pale,[curve(u,1.02,k,-.291),curve(u,1.265,k,-.291),
                               curve(u,1.265,k+1,-.291),curve(u,1.02,k+1,-.291)])
                    for r in (1.02,1.265):
                        face(buff,[curve(u,r,k,-.291),curve(u,r,k,-.088),
                                   curve(u,r,k+1,-.088),curve(u,r,k+1,-.291)])
                    if k%4==2:
                        rod(bronze,at(u,-.174,3.17),curve(u,1.024,k,-.174),.025,7)
                block(pale,u,-.235,4.297,.348,.285,.532)
                block(iron,u,-.124,3.126,2.064,.147,.106)
                block(iron,u,-.133,1.66,.068,.116,2.97)
                block(teak if door else base,u,-.057,.396,2.1,.386,.493)
                face(glass,[at(u-1.016,-.063,.614),at(u+1.016,-.063,.614),
                            at(u+1.016,-.063,3.128),at(u-1.016,-.063,3.128)])
                for s in (-1,1):
                    block(stone,u+s*(pitch+2.04)/4,.137,1.667,(pitch-2.04)/2,.43,3.004)
                    block(pale,u+s*1.145,-.106,1.67,.25,.384,3.04)
                    block(pale,u+s*1.145,-.107,3.101,.368,.519,.183)
                    if door:
                        rod(brass,at(u+s*.104,-.207,1.068),at(u+s*.104,-.207,1.793),.022,8)
                if side:
                    block(iron,u,-.091,7.096,1.933,.201,2.741)
                    block(slate,u,-.205,7.095,1.777,.079,2.565)
                    block(iron,u,-.248,7.1,1.808,.083,.074)
                    for z in (5.667,8.482):
                        block(pale,u,-.176,z,2.146,.455,.155)
                else:
                    sash(u,5.798,2.567,1.78,pale,iron)
                rod(pale,at(u,-.065,10.83),at(u,-.211,10.83),.445,32)
                rod(slate,at(u,-.217,10.83),at(u,-.226,10.83),.327,32)
                block(bronze,u,-.243,10.83,.626,.045,.04)
                block(bronze,u,-.243,10.83,.04,.045,.626)
            for u in (.594,width-.594):
                block(stone,u,.074,2.24,1.189,.506,4.217)
            for j in range(n+1):
                u=1.175+j*pitch
                block(pale,u,-.118,10.858,.206,.284,2.831)
                block(stone,u,-.074,6.301,.433,.297,4.713)
            for i in range(round(width/.52)):
                block(pale,.26+i*.52,-.268,8.982,.268,.549,.316)
            block(iron,width/2,-.238,4.874,10.167,.322,.847)
            for z in (4.493,5.261):
                block(brass,width/2,-.407,z,10.13,.038,.032)
        bank_side(w,5,False)
        bank_side(d,6,True)
        b.text(letters,'COWFORD CHOPHOUSE',(x,-.426,4.874),9.35,.566,font='serif',depth=.032)
        # Rooftop bar, shelter, railing and a row of high-top tables.
        box(iron,(x,d/2,12.635),(w-.1,d-.1,.074))
        box(teak,(10.81,14.22,14.415),(10.89,6.21,3.53))
        box(iron,(9.92,13.33,16.34),(14.07,10.11,.25))
        for u in (3.04,16.79):
            for v in (8.43,18.25):
                box(iron,(u,v,14.542),(.174,.174,3.753))
        for u in (3.33,6.23,9.13,12.03,14.93):
            rod(bronze,(u,6.524,12.603),(u,6.524,13.574),.083,9)
            box(oak,(u,6.524,13.62),(1.52,.687,.099),.019)
        for u in (.334,w-.334):
            box(glass,(u,d/2,13.064),(.042,d-.67,.86))
            box(iron,(u,d/2,13.515),(.077,d-.655,.063))
        for v in (.334,d-.334):
            box(glass,(x,v,13.064),(w-.67,.042,.86))
            box(iron,(x,v,13.515),(w-.655,.077,.063))
            for i in range(11):
                box(iron,(.34+i*1.696,v,13.064),(.045,.055,.873))

    def holmes():
        left,pitch=17.64,6.57
        width=5*pitch
        x=left+width/2
        box(mortar,(x,13.5,7.836),(width,27,7.274))
        box(brick[0],(x,16.62,2.14),(width,20.79,4.28))
        for j in range(5):
            mid=left+(j+.5)*pitch
            room(mid,pitch,j==4)
            for k in (-1,0,1):
                u=mid+k*1.88
                window(u,1.789,green,k==0)
                sash(u,5.635,2.696,1.113,pale,buff,True)
                trim(u,10.08,.64,.18,.215,bronze,-.098)
            a,c=mid-pitch/2,mid+pitch/2
            for z0,z1 in [(4.726,5.503),(8.427,10.801),(11.074,11.522)]:
                brickwork(a,c,z0,z1)
            for u,v in ((a,mid-2.553),(mid-1.206,mid-.664),
                        (mid+.664,mid+1.206),(mid+2.553,c)):
                brickwork(u,v,5.503,8.427)
            trim(mid,11.553,pitch-.41,.813,.505,brick[j],.14)
            trim(mid,11.796,pitch-.28,.921,.18,pale,.14)
            trim(mid,12.02,pitch*.557,.848,.53,brick[j],.14)
            trim(mid,12.37,pitch*.59,1.026,.174,pale,.14)
            # Keep unsourced leases unbranded, including the former taproom.
            awning(mid,pitch-.032,shade,'THE ALBATROSS' if j==4 else str(105+j*2),3.87 if j==4 else .714)
            trim(mid,2.931,1.692,.149,.352,iron,.059)
            b.text(letters,str(105+2*j),(mid,-.047,2.93),.412,.193,font='serif',depth=.012)
        for j in range(6):
            u=left+j*pitch
            trim(u,5.973,.488,.62,11.79,buff,.086)
            trim(u,2.215,.664,.798,4.171,brick[3],.077)
            trim(u,.407,.779,.867,.512,base,.061)
            trim(u,4.119,.821,.889,.176,pale,.068)
            trim(u,11.341,.673,.803,.527,brick[2],.115)
            if j in (1,3,5):
                trim(u,2.206,.227,.321,.616,iron,-.385)
                rod(light,(u,-.592,1.971),(u,-.592,2.43),.087,11)
        for z in (4.575,10.921):
            trim(x,z,width+.158,.477,.241,pale,-.046)
        trim(x,11.473,width-.36,25.73,.13,slate,13.476)
        for u in (24,34,44):
            box(zinc,(u,17.33,12.28),(3.76,2.29,1.59))
            for i in range(7):
                trim(u,11.66+i*.185,3.48,.102,.079,iron,16.168)

    def grill():
        x=57.74
        room(x,14.2)
        box(stucco,(x,12,6.345),(14.2,24,4.66))
        box(base,(x,15.2,2.19),(14.2,17.6,4.24))
        for j in range(6):
            sash(x+(j-2.5)*2.22,5.384,2.173,1.36,pale,pale)
        for j in range(-3,4):
            window(x+j*1.87,1.8,green,j==0)
        for s in (-1,1):
            trim(x+s*6.823,2.075,.636,.547,4.097,stucco)
        awning(x,13.61,green,None,None)
        trim(x,4.638,9.19,.47,1.186,green,-.312)
        trim(x,4.251,8.782,.177,.365,bronze,-.554)
        b.text(letters,'BAY STREET',(x,-.574,4.809),7.78,.608,depth=.035)
        b.text(letters,'S P O R T S   G R I L L',(x,-.664,4.251),6.51,.232,depth=.03)
        trim(x,8.805,14.432,24.441,.289,pale,12)
        box(base,(x,12,9.001),(13.51,23.59,.117))

    cowford()
    holmes()
    grill()
    # Neutral, set-back walls at the edge of this study. Ocean Street at the west end.
    box('M_Asphalt',(-10,23,.021),(19.7,55.8,.201))
    box('M_Slab1',(32.44,31.45,.077),(65.16,29.89,.125))
    for x,w,d,y,h in [(-37,32,22,8,21),(78.14,26.1,19.1,3.29,9.32),
                       (103,19,26,8.3,12.79),(31,77,15,37,13.6)]:
        box(stone,(x,y+d/2,h/2),(w,d,h))
        for i in range(int(w/3.1)):
            for j in range(int(h/4.18)):
                u=x-w/2+1.94+i*3.069
                trim(u,2.25+4.1*j,1.98,.159,2.68,slate,y-.093)
                trim(u,2.25+4.1*j,.085,.241,2.68,iron,y-.153)
                trim(u,.94+4.1*j,2.18,.37,.124,pale,y-.184)
        trim(x,h,w+.56,d+.67,.38,pale,y+d/2)
    box('M_Slab1',(86,4.62,.018),(42,9.29,.254))
