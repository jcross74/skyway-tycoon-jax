"""Fastback EV. Metres in the local frame of the vehicle, nose east."""
from math import sin,cos,pi,sqrt,exp

def curve(xs,x):
    for i,(b,bz) in enumerate(xs[1:]):
        if x>b:continue
        a,az=xs[i]
        u,uz=xs[max(0,i-1)]
        v,vz=xs[min(len(xs)-1,i+2)]
        t=(x-a)/(b-a)
        return az+(bz-az)*t*t*(3-2*t)+(b-a)*t*(1-t)*((1-t)*(bz-uz)/(b-u)-t*(vz-az)/(v-a))
    return xs[-1][1]

def build(b):
    b.group('SM_FleetGT')
    paint=b.mat('Garnet',0xD51B25,.205,.46)
    black=b.mat('GTGloss',0x13191E,.185,.41)
    carbon=b.mat('GTCarbon',0x222428,.39,.31)
    seam=b.mat('GTSeal',0x090B11,.55)
    alloy=b.mat('GTAlloy',0xAAAEB3,.22,.82)
    lamp=b.mat('GT_DRL',0xdff6ff,.13,.09,2.9)
    tail=b.mat('GT_Tail',0xff1724,.16,.1,1.85)
    glass=b.mat('GTGlass',0x132737,.062,.18,glass=True)
    seat=b.mat('GTLeather',0x362528,.55)
    box,ball=b.box,b.ball
    def line(m,pts,r=.005):
        for a,c in zip(pts,pts[1:]):b.rod(m,a,c,r,7)
    def patch(m,f,n=14,k=5):
        last=None
        for i in range(n+1):
            row=[f(i/n,j/k) for j in range(k+1)]
            if last:
                for j in range(k):b.face(m,[last[j],row[j],row[j+1],last[j+1]],True)
            last=row
    profile=[(-2.41,.859),(-2.25,.898),(-1.55,.936),(-.68,.895),(.1,.861),(.92,.815),(1.50,.756),(1.96,.68),(2.20,.613),(2.42,.533)]
    width=[(-2.41,.782),(-2.28,.913),(-1.9,.987),(-1.47,.991),(-.69,.955),(.47,.947),(1.42,.984),(1.89,.958),(2.18,.911),(2.42,.72)]
    def w(x):return curve(width,x)
    def deck(x):return curve(profile,x)
    def flare(x):return .062*exp(-((x+1.42)/.56)**2)+.153*exp(-((x-1.58)/.57)**2)
    def edge(x):return deck(x)+flare(x)-.034
    def arch(x):
        dx=min(abs(x-1.486),abs(x+1.39))
        return .353+sqrt(max(0,.393**2-dx**2)) if dx<.393 else .156
    def body(x,t):
        f=abs(t)
        z=deck(x)+flare(x)*exp(-((f-.867)/.255)**2)-.027*f*f
        z-=.014*exp(-((f-.65)/.048)**2)*min(1,max(0,x-.37))
        return (x,w(x)*t*.961,z)
    def height(x):return body(x,1)[2]
    patch(paint,lambda i,j:body(-2.41+4.83*i,2*j-1),112,42)
    box(seam,(0,0,.16),(1.94,1.73,.08),.025)
    box(black,(0,0,.326),(4.54,1.404,.29),.089)
    for s in (-1,1):
        def side(x,z):
            u=max(0,min(1,(height(x)-z)/(height(x)-.156)))
            inset=.037*(1-u)**8+.052*(u**5)+.037*exp(-((u-.57)/.21)**2)*exp(-(x/1.3)**4)
            return x,s*(w(x)-inset),z
        def sweep(x):
            h=height(x)
            return [side(x,arch(x)+(h-arch(x))*i/15) for i in range(16)]
        prev=None
        for j in range(245):
            x=-2.41+4.83*j/244
            row=sweep(x)
            if prev:
                for k in range(15):b.face(paint,[prev[k],row[k],row[k+1],prev[k+1]][::-s],True)
            prev=row
        for ax in (-1.39,1.486):
            def lip(t,u):
                a=-.43+(pi+.86)*t
                r=.388+u*.018
                x=ax+cos(a)*r
                return x,s*(w(x)+.003),.353+sin(a)*r
            patch(paint,lip,62,2)
            patch(carbon,lambda t,u:(lip(t,0)[0],s*(w(lip(t,0)[0])-.23*u),lip(t,0)[2]),62,4)
        box(carbon,(.046,s*.92,.146),(2.065,.11,.07),.02)
        line(paint,[(x,s*(w(x)-.023),.225+.053*(x/1.06)**4) for x in [-.99,-.84,-.63,0,.63,.86,1.07]],.027)
        for a,d in [(.967,.853),(-.145,-.09),(-1.026,-.89)]:
            line(seam,[side(a+(d-a)*t/15, height(a)-.014-(height(a)-.23)*t/15) for t in range(16)],.0042)
        for x in [-.78,.014]:
            box(black,(x,s*(w(x)-.004),height(x)-.128),(.186,.013,.023),.006)
        line(seam,[body(.848+(2.27-.848)*i/29,s*(.68-.195*i/29)) for i in range(30)],.004)
        line(carbon,[(.74,s*.856,.938),(.699,s*1.049,1.002)],.027)
        ball(black,(.677,s*1.054,1.02),(.112,.127,.054),20)
        ball(paint,(.705,s*1.061,1.046),(.084,.118,.038),20)
        ball(alloy,(.609,s*1.064,1.022),(.025,.091,.038),16)
    roof=[(-2.12,.902),(-1.835,1.017),(-1.33,1.233),(-.89,1.385),(-.372,1.449),(.025,1.422),(.335,1.319),(.86,.977),(1.11,.787)]
    def canopy(x,t):
        h=curve(roof,x)
        extent=max(.07,h-deck(x))
        v=abs(t)
        return (x,t*(.852-.26*extent),h-.066*v*v*min(1,extent*5))
    patch(black,lambda i,j:canopy(-1.035+1.232*i,2*j-1),36,24)
    for side_sign in (-1,1):
        patch(black,lambda i,j:canopy(-2.065+3.146*i,side_sign*(.94+.06*j)),64,3)
    patch(black,lambda i,j:canopy(1.011+.073*i,2*j-1),4,24)
    patch(black,lambda i,j:canopy(-2.065+.131*i,2*j-1),4,24)
    # Panoramic windscreen and roof, with curved side rails.
    def wind(x,t):
        a,c,z=canopy(x,t)
        return (a,c,z+.0035)
    for a,c in [(.195,1.015),(-1.942,-1.027)]:
        patch(glass,lambda i,j:wind(a+(c-a)*i,1.884*j-.942),36,22)
    for s in (-1,1):
        def window(x,u):
            _,y,z=canopy(x,s)
            f=(.882*w(x)-abs(y))*(1-u)
            return (x,s*(abs(y)+f+.027*sin(pi*u)),body(x,.88)[2]*(1-u)+u*z)
        patch(glass,lambda i,j:window(-1.897+2.877*i,j),66,13)
        for t,r,m in [(1,.032,paint),(0,.018,black)]:
            line(m,[window(-1.936+2.964*i/50,t) for i in range(51)],r)
        for a,c,d,m in [(-1.998,-1.45,.286,paint),(-.276,-.116,.076,black),(.994,.233,.062,paint)]:
            patch(m,lambda i,j:window(min(1.08,a+(c-a)*j+i*d),j),8,20)
        for x in [-.75,.11]:
            box(seat,(x,s*.397,.788),(.175,.481,.563),.056)
            box(carbon,(x-.022,s*.397,1.108),(.143,.245,.205),.045)
    box(black,(.715,0,.846),(.41,1.53,.105),.033)
    line(carbon,[(.508,.39+.172*cos(i*pi/15),.882+.155*sin(i*pi/15)) for i in range(31)],.018)
    # Front bumper with a blade dipping toward each fender.
    def bumper(y,z):
        return (2.421-.037*(1-(z-.39)**2/.08)**2-.255*(abs(y)/.93)**5,y,z)
    patch(paint,lambda i,j:bumper((i-.5)*1.754,.138+j*(.387+.095*abs(i*2-1)**3)),65,14)
    def fascia(y,z,depth=0.):
        return (2.438-.025*(abs(y)/.82)**3-.174*(max(0,abs(y)-.694)/.23)**1.7+depth,y,z)
    patch(paint,lambda i,j:fascia(.923*(2*i-1),.14+j*(.393+.071*abs(2*i-1)**7)),90,12)
    patch(black,lambda i,j:fascia((2*i-1)*(.726-.136*j),.153+.165*j,.007),40,5)
    for j in range(4):
        z=.163+.043*j
        line(carbon,[fascia(.61*k/18,z,.014) for k in range(-18,19)],.009)
    for k in range(-7,8):
        line(carbon,[fascia(.082*k,z,.012) for z in (.16,.309)],.006)
    line(carbon,[fascia(.896*k/25,.138,.017) for k in range(-25,26)],.029)
    line(lamp,[fascia(.526*i/28,.494+.006*(i/28)**2,.006) for i in range(-28,29)],.006)
    for s in (-1,1):
        line(alloy,[fascia(s*y,z,.008) for y,z in ((.012,.38),(.109,.44),(.022,.424))],.007)
    for s in (-1,1):
        def head(t,u):
            return fascia(s*(.493+.423*t),.417+.069*t*t+.097*u,.015)
        patch(black,head,32,5)
        for offset in [.11,.82]:
            line(lamp,[head(.018+.958*n/26,offset) for n in range(27)],.008)
        for k in range(5):
            x,y,z=head(.17+.135*k,.465)
            ball(lamp,(x+.008,y,z),(.011,.019,.013),12)
        patch(carbon,lambda i,j:fascia(s*(.701+.158*i+.05*j),.219+.161*j+.016*i,.015),17,6)
        line(lamp,[fascia(s*(.816+.055*j/15),.45-.207*j/15,.027) for j in range(16)],.009)
        line(black,[fascia(s*(.773+.07*j/15),.40-.15*j/15,.021) for j in range(16)],.016)
    box(paint,(-2.291,0,.545),(.27,1.67,.617),.089)
    box(black,(-2.29,0,.231),(.245,1.73,.151),.049)
    box(black,(-2.421,0,.742),(.037,1.604,.081),.016)
    line(tail,[(-2.45,.787*k/36,.743+.031*(k/36)**4) for k in range(-36,37)],.016)
    box(carbon,(-2.453,0,.51),(.015,.367,.178),.005)
    box(alloy,(-2.464,0,.51),(.011,.322,.153),.005)
    b.registration(black,-2.471,.51,'GT  904')
