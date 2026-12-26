"""Two original East Bay SUVs. Axles, wheel instances and drivers are external."""
from math import cos, sin, pi, exp, copysign


def mix(a, b, t):
    return a + (b-a)*t


def steps(n, a=0, c=1):
    return [mix(a,c,i/n) for i in range(n+1)]


def build(b):
    for name in ('Summit', 'Cove'):
        vehicle(b, name)


def vehicle(b, name):
    b.group('SM_Fleet'+name)
    long = name == 'Summit'
    paint = b.mat(name+'Paint', 0x213E44 if long else 0xB44527, rough=.228, metal=.39)
    glass = b.mat(name+'Glass', 0x435867, rough=.075, metal=.18, glass=True)
    black = b.mat('SUVGloss', 0x10151D, rough=.18, metal=.23)
    trim = b.mat('SUVCladding', 0x26292E, rough=.54)
    grille = b.mat('SUVGrille', 0x0B0C10, rough=.64)
    bright = b.mat('SUVBrushed', 0xCCD3DA, rough=.208, metal=.78)
    led = b.mat('SUVLampWhite', 0xE4F7FF, rough=.16, glow=1.45)
    red = b.mat('SUVLampRed', 0xF61620, rough=.17, glow=.91)
    lens = b.mat('SUVReflector', 0x455568, rough=.12, metal=.64)
    leather = b.mat('SUVLeather', 0x5C4135 if long else 0x2C323D, rough=.76)
    if long:
        half, end, radius, floor = 2.57, 2.384, .405, .224
        axles = (-1.485, 1.595)
        base, top = {-1:-2.235, 1:.985}, {-1:-1.941, 1:.287}
        back, wheel, left, hub = .014, .555, .403, 1.135
    else:
        half, end, radius, floor = 2.29, 2.065, .372, .202
        axles = (-1.315, 1.385)
        base, top = {-1:-1.943, 1:.887}, {-1:-1.51, 1:.159}
        back, wheel, left, hub = -.065, .465, .381, 1.031

    def sheet(mat, us, vs, fn, flip=False):
        prev = None
        for v in vs:
            row = [fn(u,v) for u in us]
            if prev:
                for j in range(1,len(us)):
                    pts = (prev[j-1],prev[j],row[j],row[j-1])
                    m = mat((us[j-1]+us[j])/2,(v+last)/2) if callable(mat) else mat
                    b.face(m, pts[::-1] if flip else pts, True)
            prev, last = row, v

    def seam(mat, pts, r=.004):
        for a,c in zip(pts,pts[1:]):
            b.rod(mat,a,c,r,6)

    def belt(x):
        u = x/end
        if long:
            return 1.158-.025*u-.067*u**8
        return 1.067-.066*u-.066*u**6+.051*exp(-((x+1.44)/.49)**2)

    def width(x,z):
        v = z/belt(x)
        flare = max(exp(-((x-a)/.62)**2) for a in axles)
        if long:
            w = .98+.026*flare-.037*(v-.72)**2-.013*exp(-((v-.49)/.19)**2)
            w += .017*exp(-((v-.923)/.046)**2)
        else:
            # Two oblique changes of section sweep up into the rear haunch.
            crease = .61-.11*x
            w = .915+.043*flare-.094*(v-.71)**2-.028*exp(-((v-crease)/.104)**2)
            w += .019*exp(-((v-.84-.047*x)/.049)**2)
        return w-.054*(x/end)**10-.061*v**18

    def side(x,z,out=0):
        return (x,s*(width(x,z)+out),z)

    # Quarter glass, B/C pillars and two different roof sweeps above a
    # common set of continuous windshield and door frame boundaries.
    def edge(d,t):
        return mix(base[d],top[d],t)+d*(.028 if long else .051)*sin(pi*t)

    def cabin(x,t):
        a = (x+.77)/1.22
        w = .822-.021*a*a if long else .724-.042*a*a
        h = 1.733-.024*a*a if long else 1.632-.078*a*a
        return mix(width(x,belt(x)),w,t)+.032*sin(pi*t), mix(belt(x),h,t)

    def screen(d,u,t):
        x = edge(d,t)
        y,z = cabin(x,t)
        return (x+d*(1-u*u)*(.093+.068*(1-t)+.025*sin(pi*t)),u*y,
                z+(1-u*u)*(.044+.018*t))

    def roof(u,t):
        x = mix(top[-1],top[1],t)
        y,z = cabin(x,1)
        return x+.093*(2*t-1)*(1-u*u), y*u, z+.062*(1-u*u)

    us = steps(48,-1,1)
    sheet(lambda u,t: black if not long or (abs(u)<.833 and .22<t<.93) else paint,
          us,steps(24),roof,True)
    # Superelliptic wheel arches carry a rolled painted lip on Summit
    # and a broader unpainted bevel on Cove.
    inner = radius + (.045 if long else .037)
    outer = inner + (.035 if long else .069)
    shape = .83 if long else .61
    stations = [(-end,floor)]
    arches = []
    for a in axles:
        arch = [(a-outer-.014,floor)]
        for t in steps(32,0,pi):
            c = cos(t)
            arch.append((a-outer*copysign(abs(c)**shape,c),radius+outer*sin(t)**shape))
        arch.append((a+outer+.014,floor))
        stations.extend((x,floor) for x in steps(22,stations[-1][0],arch[0][0])[1:-1])
        stations.extend(arch)
        arches.append(arch)
    stations.extend((x,floor) for x in steps(8,stations[-1][0],end)[1:])
    for s in (-1,1):
        def skin(i,t):
            x,z = stations[i]
            return side(x,mix(z,belt(x),t))
        sheet(paint,range(len(stations)),steps(24),skin,s>0)
        for axle, arch in zip(axles,arches):
            def lip(i,t):
                x,z = arch[i]
                k = mix(1,inner/outer,t)
                return side(axle+(x-axle)*k, z if z<radius else radius+(z-radius)*k,
                            .003+.021*sin(pi*t*.85))
            sheet(paint if long else trim,range(len(arch)),[0,.16,.72,1],lip,s<0)
            def well(i,t):
                x,y,z = lip(i,1)
                return x,mix(y,s*.629,t),z
            sheet(grille,range(len(arch)),[0,1],well,s<0)
            for i in range(len(arch)-1):
                p = [(axle,s*.629,.34),well(i,1),well(i+1,1)]
                b.face(grille,p if s>0 else p[::-1])
        for a,c in [(-end,axles[0]-outer),(axles[0]+outer,axles[1]-outer),(axles[1]+outer,end)]:
            sheet(trim,steps(18,a,c),[0,.3,.86,1],
                  lambda x,t:side(x,floor+.113*t,.005+.021*sin(pi*t)),s>0)
        seam(bright if long else lens,[side(x,floor+.104,.014) for x in
             steps(18,axles[0]+outer,axles[1]-outer)],.012)

        def frame(u,t):
            a,c = edge(-1,t), edge(1,t)
            rear = -1.192-.072*t if long else -1.096-.143*t
            front = -.147-.048*t
            q = [a, a+(.195 if long else .177), rear-.046, rear+.046,
                 front-.064, front+.064, c-.113, c]
            i = min(int(u),6)
            x = mix(q[i],q[i+1],u-i)
            y,z = cabin(x,t)
            return x, s*y, z

        def glazing(u,t):
            if t<.043 or t>.938:
                return black
            if int(u) in (0,6) and long:
                return paint
            return glass if int(u) in (1,3,5) else black
        sheet(glazing,steps(56,0,7),[0]+steps(14,.043,.938)+[1],frame,s>0)
        # Give each post an interior return. Viewed across the cabin, the
        # far A-pillar can otherwise disappear into the windshield edge.
        for d in (-1,1):
            def lining(u,t):
                a = frame(6 if d>0 else 1,t)
                c = screen(d,s*.875,t)
                x = a[0]-d*.025*sin(pi*u)
                y = c[1]-s*.025*sin(pi*u)
                if u<.5:
                    return x,mix(a[1],y,2*u),mix(a[2],c[2],u)
                return mix(x,c[0],2*u-1),y,mix(a[2],c[2],u)
            sheet(trim,steps(8),steps(18),lining,d*s<0)
        for a,c in [(2,3),(4,5)]:
            def inner_post(u,t):
                x,y,z = frame(mix(a,c,u),t)
                return x,y-s*.064*sin(pi*u),z
            sheet(trim,steps(6),steps(14),inner_post,s<0)
        seam(bright if long else black,[frame(u,.014) for u in steps(32,0,7)],.011)
        if long:
            seam(bright,[frame(u,.974) for u in steps(28,0,7)],.011)
            for x in (-1.805,-.8,.147):
                b.box(black,(x,s*.704,1.758),(.178,.07,.118),.02)
            b.box(bright,(-.833,s*.704,1.815),(2.109,.056,.046),.022)
        else:
            # Satin wedge kicks upward at the trailing edge of the quarter light.
            def accent(u,t):
                x,y,z = frame(.05+.89*u,.105+.68*(1-u)+t*(.154-.136*u))
                return x,y+s*.005,z
            sheet(bright,steps(14),[0,1],accent,s>0)
        for start,finish in [(base[1]-.11,base[1]-.046),(-.147,-.105),
                             (-1.196 if long else -1.09, axles[0]+outer+.044)]:
            pts = []
            for t in steps(22):
                x = mix(finish,start,t**3)
                z = mix(floor+.12,belt(x),t)
                pts.append(side(x,z,.003))
            seam(grille,pts)
        for x in (.022,-1.0):
            z = belt(x)-.135
            seam(black,[side(x+.156*t,z,.006) for t in steps(5)],.019)
            seam(bright if long else paint,[side(x+.008+.14*t,z+.003,.023) for t in steps(5)],.014)
        mx = base[1]-.162
        mz = belt(mx)+.091
        b.rod(black,(mx,s*.85,mz-.082),(mx-.053,s*.989,mz),.037,10,.026)
        b.ball(black,(mx-.041,s*1.008,mz+.013),(.092,.142,.078),16)
        b.ball(paint if long else black,(mx-.036,s*1.008,mz+.045),(.085,.14,.059),16)
        b.ball(lens,(mx-.099,s*1.008,mz+.013),(.043,.111,.056),14)
        seam(bright,[(mx-.038+.089*cos(t),s*(1.008+.142*sin(t)),mz+.023)
                     for t in steps(9,-.42,1.64)],.006)

    for d in (-1,1):
        height = belt(d*end)
        def face(u,z,out=0):
            h = z/height
            depth = half-end-.0214-.052*(h-.61)**2+.008*cos(h*4*pi)
            return (d*(end+depth*(1-u**6)+out),u*width(d*end,z),z+.044*(1-u*u)*h**13)

        def deck(u,t):
            a = screen(d,u,0)[0]
            c = face(u,height)[0]
            x = mix(base[d],d*end,t)
            rise = .031 if d<0 else .064+.032*exp(-((abs(u)-.69-.077*t)/.085)**2)
            return (mix(a,c,t),u*width(x,belt(x)),
                    belt(x)+(1-u*u)*(.044+rise*sin(pi*t)))

        def screen_finish(u,t):
            if abs(u)>.958 and long:
                return paint
            # Rounded dark ceramic border and camera pod above the mirror.
            cutoff = .878 - .06*abs(2*t-1)**12
            if abs(u)>cutoff or t<.08 or t>.91 or (d>0 and t>.817 and abs(u)<.105):
                return black
            return glass
        sheet(screen_finish,us,steps(18),lambda u,t:screen(d,u,t),d<0)
        if d>0:
            for s in (-1,1):
                blade = []
                for u in steps(14,-.392,.392):
                    x,y,z = screen(1,s*.414+u,.084+.045*u)
                    blade.append((x+.007,y,z+.003))
                seam(trim,blade,.009)
                b.rod(black,screen(1,s*.54,.042),blade[7],.008,8)
            x,y,z = screen(1,0,.847)
            b.rod(black,(x,0,z),(x-.158,0,z-.064),.022,10)
            b.box(black,(x-.161,0,z-.067),(.061,.263,.077),.022)
            b.box(lens,(x-.193,0,z-.067),(.006,.237,.053),.002)
        sheet(paint,us,steps(18 if d>0 else 6),deck,d>0)
        sheet(lambda u,z: trim if z<floor+.118 else paint,us,steps(26,floor,height),face,d<0)

        def band(mat,a,c,lo,hi,depth=.007):
            def point(u,t):
                v = abs(u)
                low = lo(v) if callable(lo) else lo
                high = hi(v) if callable(hi) else hi
                return face(u,mix(low,high,t),depth)
            sheet(mat,steps(max(3,int(abs(c-a)*32)),a,c),steps(5),point,d*(c-a)<0)

        if d>0 and long:
            band(bright,-.58,.58,.698,.964)
            band(black,-.565,.565,.712,.95,.011)
            for j in range(-3,4):
                a = j*.15
                band(bright,a-.065,a+.065,.724,.936,.014)
                band(grille,a-.054,a+.054,.739,.921,.018)
                for k in (-1,0,1):
                    band(trim,a+.028*k-.005,a+.028*k+.005,.744,.915,.022)
            band(black,-.63,.63,.365,.581)
            for i in range(4):
                band(trim,-.6,.6,.388+i*.048,.403+i*.048,.014)
            for s in (-1,1):
                band(black,s*.572,s*.99,.752,.963)
                band(led,s*.584,s*.982,.927,.948,.016)
                band(led,s*.588,s*.605,.805,.939,.017)
                for i in (.669,.798):
                    band(lens,s*i,s*(i+.102),.796,.899,.012)
                band(black,s*.704,s*.926,.378,.604)
                band(bright,s*.721,s*.902,.411,.432,.013)
        elif d>0:
            band(black,-.851,.851,lambda v:.396+.64*v**4,lambda v:.812+.062*v*v)
            for row in range(5):
                z = .454+.071*row
                for j in range(-4-row,5+row):
                    a = .086*j
                    band(lens,a-.035,a+.035,lambda v:z+.026*v,lambda v:z+.04+.026*v,.011)
            for s in (-1,1):
                for i in range(3):
                    a = .398+i*.17
                    band(led,s*a,s*(a+.147),lambda v:.819+.05*v*v-.012*i,
                         lambda v:.845+.05*v*v-.012*i,.016)
                band(black,s*.718,s*.935,lambda v:.329+.38*(v-.718),lambda v:.55+.719*(v-.718))
                band(led,s*.813,s*.854,.432,.595,.012)
        else:
            z = .928 if long else .892
            band(black,-1,1,z-.089,z+.059)
            if not long:
                band(red,-.984,.984,z+.01,z+.031,.012)
            for s in (-1,1):
                band(red,s*.465,s*.99,z+.012,z+.044,.014)
                if long:
                    band(red,s*.574,s*.945,z-.068,z-.044,.014)
                    band(red,s*.925,s*.948,z-.059,z+.03,.015)
                else:
                    for a in (.607,.789):
                        band(red,s*a,s*(a+.109),lambda v:z-.157+.92*(v-a),z+.018,.015)
                band(red,s*.697,s*.928,.381,.414)
            band(trim,-.406,.406,.467,.782)
            band(bright,-.182,.182,.549,.711,.014)
            sheet(black,us,[0,.28,1],lambda u,t:(roof(u,0)[0]-.148*t,
                  roof(u,0)[1],roof(u,0)[2]+.019*sin(t*pi)),False)
        band(bright,-.652,.652,lambda v:floor+.025+.066*v*v,lambda v:floor+.063+.066*v*v,.012)

        # Brushed peak motif for Summit, paired breaking waves for Cove.
        # Both stand proud of the paint, with the smaller repeat on the hatch.
        emblems = (
            [[(-.101,-.021),(-.039,.024),(.008,-.011)],
             [(-.019,-.016),(.038,.027),(.101,-.021)],
             [(-.075,-.029),(.075,-.029)]] if long else
            [[(u,.017*sin(32*u)+z) for u in steps(10,-.088,.088)] for z in (-.016,.016)]
        )
        level = (1.009 if long else .87) if d>0 else (.919 if long else .857)
        for line in emblems:
            seam(bright,[face(u,level+v,.011 if d>0 else .017) for u,v in line],.0095)

    b.box(grille,(0,0,floor+.066),(2*end,1.25,.127),.043)
    b.box(trim,(wheel+.351,0,hub-.126),(.37,1.48,.212),.066)
    b.box(black,(wheel+.175,0,hub+.023),(.05,.39,.211),.014)
    b.box(trim,(0,0,hub-.424),(1.18,.214,.30),.05)
    for s in (-1,1):
        for x in ([back,-.963,-1.807] if long else [back,-.992]):
            y = s*left
            b.box(leather,(x+.22,y,hub-.446),(.472,.47,.148),.055)
            b.box(leather,(x+.035,y,hub-.098),(.138,.451,.628),.054)
            b.box(leather,(x,y,hub+.327),(.157,.265,.22),.045)
    seam(trim,[(wheel-.029*sin(t),left+.168*cos(t),hub+.165*sin(t))
               for t in steps(28,0,2*pi)],.018)
    b.rod(trim,(wheel,left,hub),(wheel+.26,left,hub-.06),.05)
    b.box(black,(wheel,left,hub),(.091,.303,.082),.028)
