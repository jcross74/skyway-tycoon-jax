"""Two original East Bay passenger cars. Metres, +X forward, +Z up."""
from math import exp, pi, sin, cos

from gt import curve


def build(b):
    black = b.mat('CityPiano', 0x10151A, .174, .44)
    rubber = b.mat('CityGasket', 0x080A0D, .61)
    graphite = b.mat('CityGraphite', 0x35383B, .35, .46)
    chrome = b.mat('CityBrightwork', 0xDFE2E3, .185, .8)
    steel = b.mat('CityGunmetal', 0x68727A, .27, .65)
    ink = b.mat('CityPlateInk', 0x0D4D3D, .45)
    smoke = b.mat('CityLightBezel', 0x25313A, .13, .46)
    led = b.mat('CityDaylights', 0xD4F3FF, .13, .1, 2.15)
    amber = b.mat('CityMarker', 0xFF972D, .2, .1, .65)
    ruby = b.mat('CityRedLens', 0x710B17, .14, .21)
    tail = b.mat('CityBrakeLight', 0xFF142B, .13, .1, 1.58)
    glass = b.mat('CityCabinGlass', 0x2D4451, .061, .17, glass=True)
    leather = b.mat('CitySeat', 0x413935, .76)
    tag = b.mat('CityPlate', 0xDDDCD5, .48)

    def surface(m, fn, n, k, flip=False, smooth=True):
        prev = None
        for i in range(n+1):
            row = [fn(i/n, j/k) for j in range(k+1)]
            if prev:
                for j in range(k):
                    pts = (prev[j], row[j], row[j+1], prev[j+1])
                    b.face(m, pts[::-1] if flip else pts, smooth=smooth)
            prev = row

    def line(m, points, r=.004):
        for u, v in zip(points, points[1:]):
            b.rod(m, u, v, r, 6)

    def trace(m, fn, r=.004, n=16):
        line(m, [fn(i/n) for i in range(n+1)], r)

    for coupe in (True, False):
        if coupe:
            name, tint = 'Apex', 0x116CAD
            L, W, front, rear = 2.405, .965, 1.455, -1.275
            back, hood, c, a = -1.825, .832, -.91, -.027
            head, hub, left, steer = -.205, .305, .395, .866
            heights = [(-L,.896),(-2.25,.946),(-1.45,.962),(-.42,.927),
                       (.7,.874),(1.44,.842),(2.14,.792),(L,.739)]
            roof = [(back,.948),(-1.425,1.102),(c,1.315),(-.54,1.372),
                    (-.29,1.368),(a,1.307),(.41,1.097),(hood,.864)]
        else:
            name, tint = 'Metro', 0x9DAEBA
            L, W, front, rear = 2.47, .935, 1.463, -1.367
            back, hood, c, a = -1.90, 1.051, -1.016, .235
            head, hub, left, steer = -.095, .430, .383, .900
            heights = [(-L,.879),(-2.25,.928),(-1.6,.929),(-.53,.895),
                       (.84,.849),(1.57,.798),(2.18,.746),(L,.683)]
            roof = [(back,.926),(-1.45,1.148),(c,1.373),(-.66,1.442),
                    (-.25,1.462),(.055,1.443),(a,1.389),(.641,1.139),(hood,.835)]
        b.group('SM_Fleet' + name)
        paint = b.mat(name+'Paint', tint, .21, .42)
        sill = .147 if coupe else .163

        # The ends share a single transverse curve with lamps and fascias.
        def corner(x):
            return max(0,(abs(x)-L+.543)/.543)
        def width(x):
            return W - (.038 if coupe else .026)*exp(-((x-.07)/.93)**4) - .084*corner(x)**2
        def wrap(x, f, z):
            t = corner(x)
            chin = .092*max(0,(.42-z)/.28)**1.6
            upper = (.046*max(0,(z-.572)/.17)**1.8 if x>0 else
                     .146*max(0,(z-.533)/.39)**1.45)
            shoulder = (.283 if x>0 else .251)*abs(f)**4
            return x-(1 if x>0 else -1)*(shoulder*t**1.68+(chin+upper)*t)
        def top(x,t):
            f = abs(t)
            flare = (.087 if coupe else .055)*exp(-((x-rear)/.52)**2)
            flare += (.078 if coupe else .065)*exp(-((x-front)/.59)**2)
            z = curve(heights,x) + flare*exp(-((f-.846)/.17)**2) - .039*f*f
            if x > hood:
                z += (.042 if coupe else .015)*exp(-(f/.435)**6)*sin(pi*(x-hood)/(L-hood))
                z -= .011*exp(-((f-.569)/.039)**2)*sin(pi*(x-hood)/(L-hood))
            return wrap(x,t,z), width(x)*t*.978, z
        def side(x,z,s,add=0):
            u = max(0,min(1,(top(x,1)[2]-z)/(top(x,1)[2]-sill)))
            haunch = exp(-((x-front)/.58)**4)+exp(-((x-rear)/.58)**4)
            scoop = .034*exp(-((u-.66)/.19)**2)*exp(-(x/.82)**6)
            lip = .009*exp(-((u-.225)/.038)**2)
            y = width(x)*(1-.022*(1-u)**11)-.036*u**6-scoop-lip+.004*haunch
            y -= corner(x)*(.035*u**3+.015*exp(-((z-.4)/.054)**2))
            return wrap(x,1,z),s*(y+add),z
        # The floor closes the lower body. Keep the canopy open underneath.
        b.box(rubber,(0,0,.290),(4.32,1.279,.237),.053)
        for lo,hi in [(-L,back),(hood,L)]:
            surface(paint, lambda i,j:top(lo+(hi-lo)*i,2*j-1),32,36)
        for s in (-1,1):
            surface(paint,lambda i,j:top(back+(hood-back)*i, s*(.895+.105*j)),49,6,s<0)
            # Explicit semicircle stations keep both mouths of each arch crisp.
            sections = []
            last = -L
            for axle in (rear,front):
                for j in range(25):
                    x = last + (axle-.383-last)*j/25
                    sections.append((x,sill))
                for j in range(35):
                    t = pi*j/34
                    sections.append((axle-.383*cos(t),.353+.383*sin(t)))
                last = axle+.391
            sections.extend((last+(L-last)*j/25,sill) for j in range(26))
            prev = None
            for x,base in sections:
                top_z = top(x,1)[2]
                row = [side(x,base+(top_z-base)*j/12,s) for j in range(13)]
                row[-1] = top(x,s)
                if prev:
                    for j in range(12):
                        b.face(paint,(prev[j],row[j],row[j+1],prev[j+1])[::-s],True)
                prev = row
            for axle in (rear,front):
                def mouth(i,j):
                    angle = i*pi
                    x = axle-.383*cos(angle)
                    return side(x,.353+.383*sin(angle),s,.003-j*.284)
                surface(rubber,mouth,34,3,s>0)
                trace(paint,lambda i:mouth(i,0),.008,34)
                for q in [-1,1]:
                    x = axle+.383*q
                    line(paint,[side(x,z,s,.002) for z in (sill,.353)],.007)
            # Carry the bumper lips and marker lamps back to the arches.
            for end_x, wheel_x in [(L,front+.393),(-L,rear-.393)]:
                def wing(t,h,d=.005):
                    return side(end_x+(wheel_x-end_x)*t,h,s,d)
                trace(black,lambda i:wing(i,sill+.006),.021,15)
                trace(paint,lambda i:wing(i,sill+.071+.032*i),.012,15)
                trace(rubber,lambda i:wing(.057+.843*i,.529+.036*i if end_x>0 else .611+.044*i),.0035,15)
                trace(amber if end_x>0 else ruby,
                      lambda i:wing(.14+.307*i,(.576 if end_x>0 else .704)+.028*i,.009),.009,8)
            x0,x1 = rear+.387,front-.387
            b.box(black,((x0+x1)/2,s*(W-.06),sill),(x1-x0,.092,.061),.019)
            trace(paint if coupe else chrome,lambda u:side(x0+(x1-x0)*u,
                  sill+.046+.051*(1-u)**4,s,.009),.014 if coupe else .008)
            trace(rubber,lambda u:top(hood+(L-hood)*u,s*(.667-.123*u)),.0035,21)

        # Windshield, arched steel roof and rear glass meet on curved headers.
        def canopy(x,t):
            blend = min(1,max(0,(x-back)*3.3),max(0,(hood-x)*3.3))
            rise = curve(roof,x)-curve(heights,x)
            h = top(x,t*.895)[2]+rise + (1-blend)*((curve(heights,x)-curve(roof,x))*.96)
            z = h*(1-blend) + (curve(roof,x)-.060*t*t)*blend
            return x,t*(.895*.978*width(x)-.26*max(0,rise)),z
        for x0,x1,finish in [(back,c,glass),(c,a,paint),(a,hood,glass)]:
            surface(finish,lambda i,j:canopy(x0+(x1-x0)*i,1.86*j-.93),22,19)
        for x in (a,c):
            trace(black,lambda i:canopy(x,2*i-1),.013,20)
        for s in (-1,1):
            surface(paint,lambda i,j:canopy(back+(hood-back)*i,s*(.93+.07*j)),61,3,s<0)
            def window(x,t,d=0):
                _,y,z = canopy(x,s)
                _,yb,zb = top(x,.895*s)
                return x,yb+(y-yb)*t+s*(.015*sin(t*pi)+d),zb+(z-zb)*t
            trace(paint,lambda i:canopy(back+(hood-back)*i,s),.019,48)
            # Paint the C pillar and both A pillars. Cut the door glass out
            # between them so there is no tinted overlay on the pillars.
            def pillar_left(t):return (-1.253 if coupe else -1.53)+(.57 if coupe else .585)*t
            def pillar_right(t):return hood-.124-(hood-a-.068)*t
            for mat,start,end in [(paint,lambda t:back,pillar_left),
                                  (glass,pillar_left,pillar_right),
                                  (paint,pillar_right,lambda t:hood)]:
                surface(mat,lambda i,j:window(start(j)+(end(j)-start(j))*i,j),36 if mat==glass else 16,9,s>0)
            split = -.505 if coupe else -.256
            surface(black,lambda i,j:window(split-.059*j+.089*i,j,.006),3,11,s>0)
            for u in (0,1):
                trace(black if coupe else chrome,lambda i:window(pillar_left(u)+
                      (pillar_right(u)-pillar_left(u))*i,u,.006),.010,32)
            for pillar in (pillar_left,pillar_right):
                trace(black if coupe else chrome,lambda i:window(pillar(i),i,.005),.009)
            # Shut lines, flush pulls, mirror pods with a turn repeater.
            for origin,foot in [(hood-.14,hood-.234),(split,split-.057)] + ([] if coupe else [(-1.164,-.887)]):
                def seam(u):
                    x = origin+(foot-origin)*u**2
                    return side(x,(top(x,1)[2]-.008)*(1-u)+(sill+.063)*u,s,.002)
                trace(rubber,seam,.0038,13)
            for x in ([split+.154] if coupe else [split+.158,-.937]):
                z = top(x,1)[2]-.113
                trace(black,lambda u:side(x+.165*u,z+.013*u,s,.004),.017,5)
                trace(paint if coupe else chrome,lambda u:side(x+.151*u,z+.013*u,s,.016),.009,5)
            mx = hood-.287
            line(black,[(mx,s*.82,.875),(mx-.08,s*.991,.996)],.028)
            b.ball(black,(mx-.101,s*1.013,.998),(.107,.119,.053),16)
            b.ball(paint,(mx-.098,s*1.013,1.016),(.098,.113,.041),16)
            b.ball(chrome,(mx-.187,s*1.013,1.004),(.020,.09,.037),12)
            line(led,[(mx-.051,s*1.115,.999),(mx-.005,s*1.06,1.001)],.004)

            for x in (head,head-.757):
                b.box(leather,(x,s*left,.757),(.16,.469,.562),.067)
                b.box(graphite,(x,s*left,1.095),(.126,.247,.199),.048)
                b.box(leather,(x+.185,s*left,.495),(.474,.47,.132),.047)
        b.box(black,(hub+.264,0,.778),(.312,1.55,.184),.045)
        b.box(black,(hub+.078,0,.896),(.035,.34,.158),.012)
        b.box(smoke,(hub+.055,0,.896),(.015,.316,.134),.007)
        def wheel(i):
            return hub+.06*sin(i*2*pi),left+.177*cos(i*2*pi),steer+.157*sin(i*2*pi)
        trace(black,wheel,.018,26)
        b.ball(graphite,(hub,left,steer),(.045,.068,.049),10)
        for i in (0,.5,.75):
            line(black,[(hub,left,steer),wheel(i)],.017)
        # Curved bumpers, projecting the grille and light guides onto the
        # same surface as the hood and trunk shut lines.
        for direction in (1,-1):
            end = L*direction
            def face(y,z,d=.01):
                t = y/(W-.031)
                return wrap(end,t,z)+d*direction,t*side(end,z,1)[1],z
            def bumper(i,j):
                t = i*2-1
                v,y,h = top(end,t)
                z = sill+(h-sill)*j
                return wrap(end,t,z),t*side(end,z,1)[1]*(1-j**18)+y*j**18,z
            surface(paint,bumper,54,13,direction<0)
            trace(black,lambda i:face((2*i-1)*(W-.044),sill,.002),.025,34)
            if direction == 1:
                # Coupe high hex grille, sedan low sweeping brightwork.
                def grill(i,j,d=.016):
                    half = (.483+.082*sin(pi*j)-.041*(1-j) if coupe
                            else .798-.245*j+.032*sin(2*pi*j))
                    return face((2*i-1)*half,(.349+.330*j if coupe else .193+.344*j),d)
                surface(rubber,grill,33,10)
                for u in (0,1):
                    trace(steel if coupe else chrome,lambda i:grill(i,u,.023),.010,22)
                    trace(steel if coupe else black,lambda i:grill(u,i,.022),.010,12)
                if coupe:
                    # Chamfered staggered hex cells sitting over a recessed grille.
                    for row in range(6):
                        z = .382+.052*row
                        for col in range(-8,9):
                            y = (col+.5*(row%2))*.060
                            if abs(y)>.419+.096*sin(pi*(row+.5)/6):continue
                            def cell(k,r,d):
                                angle = pi*(k+.5)/3
                                return face(y+r*cos(angle),z+r*sin(angle),d)
                            for k in range(6):
                                b.face(steel if k==4 else graphite,
                                       (cell(k,.034,.025),cell(k+1,.034,.025),
                                        cell(k+1,.029,.021),cell(k,.029,.021)))
                    # An inset twin-chevron crest with brushed wings.
                    b.ball(black,(L+.034,0,.519),(.023,.109,.054),14)
                    for s in [-1,1]:
                        line(chrome,[(L+.059,s*.044,.486),(L+.06,0,.553)],.007)
                        line(chrome,[(L+.057,s*.022,.513),(L+.049,s*.128,.543)],.006)
                        line(steel,[(L+.057,s*.036,.497),(L+.051,s*.094,.518)],.004)
                    surface(black,lambda i,j:face((i*2-1)*(.641-.06*j),.173+.113*j),19,2)
                    for j in (0,1):
                        trace(graphite,lambda i:face(1.158*i-.579,.203+.043*j,.019),.007,14)
                    def scoop(i,j):
                        x,y,z = top(1.44+.311*i,(2*j-1)*(.31-.045*i))
                        return x,y,z+.003
                    surface(black,scoop,8,9)
                    for i in range(5):
                        trace(graphite,lambda j:top(1.45+.065*i,.52*j-.26),.009,8)
                else:
                    for j in range(1,8):
                        trace(steel if j==6 else graphite,lambda i:grill(i,j/8,.022),.007,17)
                    trace(black,lambda i:face((2*i-1)*.603,.593,.014),.029,26)
                    trace(chrome,lambda i:face((2*i-1)*.63,.623,.019),.006,26)
                    b.ball(black,(L+.039,0,.583),(.025,.078,.057),16)
                    trace(chrome,lambda i:(L+.064,.066*cos(i*pi*2),.583+.045*sin(i*pi*2)),.0055,24)
                    line(chrome,[(L+.065,y,z) for y,z in [(-.055,.568),(-.027,.601),
                                  (0,.578),(.027,.601),(.055,.568)]],.006)
                for s in (-1,1):
                    def optic(i,j,d=.024):
                        return face(s*(.528+.368*i),(.543 if coupe else .525)+.054*i+
                                    (.125-.038*i if coupe else .096-.05*i)*j,d)
                    surface(smoke,optic,17,5,s<0)
                    if coupe:
                        for n in range(3):
                            trace(led,lambda i:optic(.13+n*.162+.047*i,.17+.69*i,.033),.014,4)
                    else:
                        trace(led,lambda i:optic(.03+.943*i,.858,.036),.009,14)
                        trace(led,lambda i:optic(.03+.232*i,.858-.733*i,.036),.008,5)
                    for q in (.642,.791):
                        b.ball(led,optic(q,.438,.036),(.016,.021,.015),10)
                    trace(amber,lambda i:optic(.938,.12+.67*i,.039),.007,4)
                    def vent(i,j,d=.018):
                        return face(s*(.633+.187*i+.066*j+.036*i*j),.225+.208*j-.034*i+.041*i*j,d)
                    surface(black,vent,10,4,s<0)
                    trace(graphite if coupe else chrome,lambda i:vent(.973,i,.026),.009,9)
                    for j in range(3):
                        trace(steel if coupe else chrome,lambda i:vent(.15+.713*i,.226+.25*j,.033),.007,6)
            else:
                trace(black,lambda i:face(.846*(2*i-1),.728,.017),.053 if coupe else .016,30)
                if coupe:
                    trace(black,lambda i:top(-L+.026,(i*2-1)*.926),.026,32)
                else:
                    trace(tail,lambda i:face(.654*(2*i-1),.729,.034),.007,22)
                for s in (-1,1):
                    def rear_lamp(i,j,d=.029):
                        return face(s*(.454+.437*i),.644+.046*i+(.176-.034*i)*j,d)
                    surface(ruby,rear_lamp,16,6,s>0)
                    if coupe:
                        for n in range(3):
                            trace(tail,lambda i:rear_lamp(.116+.293*n+.092*i,.07+.859*i,.053),.023,4)
                    else:
                        trace(tail,lambda i:rear_lamp(.039+.911*i,.878,.051),.012,15)
                        trace(tail,lambda i:rear_lamp(.663+.287*i,.161+.717*i,.05),.011,7)
                    trace(ruby,lambda i:face(s*(.643+.199*i),.369+.039*i,.019),.013,9)
                surface(black,lambda i,j:face((i*2-1)*(.874-.077*j),sill+.134*j,.014),31,5,True)
                if coupe:
                    for y in (-.727,-.611,.611,.727):
                        x,y,z = face(y,.219,.074)
                        b.rod(chrome,(x+.135,y,z),(x,y,z),.052,20)
                        b.rod(rubber,(x+.009,y,z),(x-.002,y,z),.045,20)
                b.box(black,(-L-.015,0,.501),(.031,.353,.187),.013)
                b.box(tag,(-L-.034,0,.501),(.009,.306,.152),.004)
                # Fictional stamped tag, Florida orange and registration sticker.
                b.box(ink,(-L-.041,0,.561),(.003,.142,.009),.001)
                b.box(amber,(-L-.041,-.128,.556),(.003,.029,.015),.001)
                b.ball(amber,(-L-.041,0,.495),(.005,.018,.018),10)
                line(ink,[(-L-.045,0,.513),(-L-.045,-.012,.524)],.004)
                segments = [((0,2),(1,2)),((1,2),(1,1)),((1,1),(1,0)),((1,0),(0,0)),
                            ((0,0),(0,1)),((0,1),(0,2)),((0,1),(1,1))]
                for y,code in zip((.14,.099,.058,-.027,-.068,-.109),
                                  ('abcefg','abfgde','abc','acdfg','abcdfg','bc') if coupe else
                                  ('adef','abcdfg','abedg','acfbg','def','abedg')):
                    for letter in code:
                        line(ink,[(-L-.042,y-.026*u,.461+.035*v)
                                  for u,v in segments[ord(letter)-97]],.004)
