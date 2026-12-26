"""East Bay fastback crossover. X forward, Z up. The level instances the wheels."""
from math import cos, sin, pi, exp


def mix(a, b, t):
    return a + (b-a)*t


def grid(n):
    return [i/n for i in range(n+1)]


def build(b):
    b.group('SM_FleetCross')
    silver = b.mat('CrossPearl', 0xCDD2D5, rough=.235, metal=.42)
    piano = b.mat('CrossObsidian', 0x111922, rough=.135, metal=.3)
    roof = b.mat('CrossPanorama', 0x243341, rough=.084, metal=.54)
    lens = b.mat('CrossLens', 0x334354, rough=.112, metal=.54)
    glass = b.mat('CrossGlass', 0x3C5569, rough=.069, metal=.17, glass=True)
    dark = b.mat('CrossCladding', 0x26292E, rough=.53, metal=.09)
    gaps = b.mat('CrossReveal', 0x0B0D10, rough=.74)
    metal = b.mat('CrossTitanium', 0xA6AFB7, rough=.26, metal=.79)
    upholstery = b.mat('CrossLeather', 0x292D34, rough=.69)
    led = b.mat('CrossLED', 0xE2F6FF, rough=.14, glow=1.65)
    red = b.mat('CrossTail', 0xF92027, rough=.16, glow=.92)
    ruby = b.mat('CrossRuby', 0x63051B, rough=.16)
    sides = (-1, 1)

    def surface(mat, us, vs, point, reverse=False):
        prev = None
        for v in vs:
            row = [point(u, v) for u in us]
            if prev:
                for k in range(1, len(row)):
                    pts = [prev[k-1], prev[k], row[k], row[k-1]]
                    m = mat((us[k-1]+us[k])*.5, (old+v)*.5) if callable(mat) else mat
                    b.face(m, pts[::-1] if reverse else pts, True)
            prev, old = row, v

    def bead(mat, path, r=.004):
        for p, q in zip(path, path[1:]):
            b.rod(mat, p, q, r, 6)

    # A narrow cowl and two pronounced fender crowns frame the waist.
    def width(x):
        return .939 + .044*exp(-((x+1.39)/.59)**2) + .036*exp(-((x-1.5)/.52)**2) - .054*(x/2.15)**10

    def belt(x):
        return 1.032 - .034*x - .103*(x/2.15)**6 + .022*exp(-((x+1.36)/.45)**2)

    def flank(x, z):
        h = z/belt(x)
        return (width(x) - .06*((h-.76)/.56)**2 - .061*h**16
                + .015*exp(-((h-.882)/.049)**2) - .018*exp(-((h-.49)/.128)**2))

    def shoulder(x):
        return flank(x, belt(x))

    ends = {-1: -2.15, 1: 2.15}
    foot = {-1: -1.94, 1: .914}
    brow = {-1: -1.39, 1: .102}

    def cabin_edge(d, t):
        return mix(foot[d], brow[d], t) + d*.043*sin(pi*t)

    def crown(x):
        return 1.574 - .054*((x+.52)/.96)**2

    def cabin(x, t):
        return (mix(shoulder(x), .706-.024*((x+.49)/.91)**2, t) + .047*sin(pi*t),
                mix(belt(x), crown(x), t))

    def cross_section(d, u, t):
        x = cabin_edge(d, t)
        w, z = cabin(x, t)
        return (x + d*(1-u*u)*(.185-.061*t+.032*sin(t*pi)), w*u,
                z + (1-u*u)*(.046+.02*t))

    def roof_point(u, t):
        x = mix(brow[-1], brow[1], t)
        w, z = cabin(x, 1)
        return (x + (2*t-1)*(1-u*u)*.124, w*u, z + (1-u*u)*.066)

    surface(lambda u,t: roof if abs(u)<.895 and .07<t<.92 else piano,
            [i/20 for i in range(-20,21)], grid(24), roof_point, True)

    def end_point(d, u, z, out=0):
        x = ends[d]
        h = z/belt(x)
        return (x+d*((1-u**4)*(.210-.086*(h-.58)**2+.014*sin(3*pi*h)**2)+out),
                u*flank(x,z), z+.046*(1-u*u)*h**14)

    def hood(d, u, t):
        a, w, z = cross_section(d,u,0)
        x, y, h = end_point(d,u,belt(ends[d]))
        v = mix(foot[d], ends[d], t)
        ridge = .022*exp(-((abs(u)-.72-.07*t)/.1)**2) if d>0 else .025
        return (mix(a,x,t), u*shoulder(v),
                belt(v)+(1-u*u)*(.046+.068*sin(t*pi)+ridge*sin(t*pi)))

    # Body stations along full-depth wheel openings. A returned lip meets
    # the liner inboard of the tire. The axle is 372 mm above pavement.
    axles = (-1.39, 1.5)
    stations = [(ends[-1], .205)]
    arches = []
    for axle in axles:
        arch = [(axle-.452, .205)] + [
            (axle-.445*cos(pi*t), .372+.445*sin(pi*t)) for t in grid(42)
        ] + [(axle+.452, .205)]
        arches.append(arch)
        start = stations[-1][0]
        stations.extend((mix(start, arch[0][0], t), .205) for t in grid(26)[1:-1])
        stations.extend(arch)
    start = stations[-1][0]
    stations.extend((mix(start, ends[1], t), .205) for t in grid(8)[1:])
    for s in sides:
        def side(x, z, out=0):
            return (x, s*(flank(x, z)+out), z)

        def skin(i, t):
            x, z = stations[i]
            return side(x, mix(z, belt(x), t))
        surface(silver, range(len(stations)), grid(25), skin, s>0)
        for axle, arch in zip(axles, arches):
            def lip(i, t):
                x, z = arch[i]
                k = 1-.043*t/.445
                return side(axle+(x-axle)*k, z if z<.372 else .372+(z-.372)*k,
                            .003+.012*sin(pi*t)+.009*t)
            surface(dark, range(len(arch)), [0,.18,.65,1], lip, s<0)
            def liner(i, t):
                x,y,z = lip(i,1)
                return x, mix(y, s*.64, t), z
            surface(gaps, range(len(arch)), [0,1], liner, s<0)
            for i in range(len(arch)-1):
                pts = [(axle,s*.64,.32),liner(i,1),liner(i+1,1)]
                b.face(gaps, pts if s>0 else pts[::-1])
        for x0, x1 in [(-2.15,-1.836),(-.94,1.05),(1.945,2.15)]:
            surface(dark, grid(24), [0,.26,.8,1],
                    lambda u,t: side(mix(x0,x1,u),.191+.102*t,.005+.024*sin(pi*t)), s>0)
        bead(metal,[side(mix(-.89,.99,t),.269+.039*(1-t)**5,.027) for t in grid(28)],.008)

        # The B-pillar stays almost upright. A blacked-out rear quarter
        # joins the side glass to the spoiler above the rising belt.
        def window(u,t):
            x = mix(cabin_edge(-1,t), cabin_edge(1,t),u)
            w,z = cabin(x,t)
            return x, s*w, z
        # Explicit station at either side of each pillar avoids staircase edges.
        def glazing(u,t):
            a, c = cabin_edge(-1,t), cabin_edge(1,t)
            pillar = -.213-.085*t
            q = [a, a+.145, pillar-.054, pillar+.054, c-.059, c]
            j = min(4, int(u))
            return window((mix(q[j],q[j+1],u-j)-a)/(c-a),t)
        def pane(u,t):
            if int(u) in (0,2,4) or t<.043 or t>.925:
                return piano
            return glass
        surface(pane,[i/12 for i in range(61)],[0,.043]+[.043+.882*t for t in grid(16)[1:]]+[1],
                glazing,s>0)
        bead(metal,[window(u,.008) for u in grid(52)],.009)
        for top, bottom, rise in [(.82,.9,.307),(-.213,-.16,.307),(-1.30,-.853,.31)]:
            path = []
            for t in grid(34):
                x = mix(bottom,top,t if top>-.8 else t**3)
                z = mix(rise,belt(x),t)
                path.append(side(x,z,.002))
            bead(gaps,path,.0037)
        for x in (.005,-1.017):
            z = belt(x)*.84
            bead(piano,[side(x+.145*t,z-.007*t,.004) for t in grid(8)],.016)
            bead(silver,[side(x+.01+.126*t,z-.007*t,.015) for t in grid(8)],.011)
        b.rod(piano,(.743,s*.824,1.018),(.632,s*1.016,1.097),.033,10,.022)
        b.ball(piano,(.634,s*1.022,1.124),(.087,.131,.064),20)
        b.ball(silver,(.635,s*1.022,1.148),(.08,.128,.05),20)
        b.ball(lens,(.577,s*1.022,1.123),(.029,.108,.045),16)

    for d in sides:
        us = [i/28 for i in range(-28,29)]
        surface(lambda u,t: piano if abs(u)>.958 or t<.061 or t>.943 else glass,
                us,grid(20),lambda u,t: cross_section(d,u,t),d<0)
        surface(silver,us,grid(20),lambda u,t: hood(d,u,t),d>0)
        surface(lambda u,t: dark if t<.13 else silver,us,grid(25),
                lambda u,t: end_point(d,u,mix(.205,belt(ends[d]),t)),d<0)
        # Project fascia inserts and hairline lighting directly on the nose.
        def strip(mat, a, c, low, high, lift=.007):
            def p(u,t):
                z = mix(low(u),high(u),t)
                return end_point(d,u,z,lift)
            surface(mat,[mix(a,c,t) for t in grid(max(3,int(abs(c-a)*32)))],[0,.5,1],p,d*(c-a)<0)
        if d>0:
            b.ball(piano,end_point(d,0,.674,.005),(.012,.087,.048),24)
            bead(metal,[end_point(d,.095*cos(2*pi*t),.674+.046*sin(2*pi*t),.014)
                        for t in grid(30)],.005)
            bead(metal,[end_point(d,y,.674+z,.018) for y,z in
                        [(-.061,0),(-.018,-.022),(.016,.022),(.061,0)]],.005)
            strip(piano,-.655,.655,lambda u:.295+.032*u*u,lambda u:.558-.50*u**4)
            for i in range(-13,14):
                u = i*.044
                strip(dark,u-.007,u+.007,lambda v:.31+.035*v*v,lambda v:.546-.50*v**4,.011)
            strip(metal,-.668,.668,lambda u:.265+.05*u*u,lambda u:.281+.05*u*u)
            for s in sides:
                strip(piano,s*.699,s*.91,lambda u:.318+.53*(abs(u)-.70),
                      lambda u:.402+1.34*(abs(u)-.70))
                strip(piano,s*.345,s*.992,lambda u:.633+.056*u*u,lambda u:.74+.056*u*u)
                strip(led,s*.349,s*.965,lambda u:.716+.056*u*u,lambda u:.736+.056*u*u,.012)
                strip(led,s*.866,s*.969,lambda u:.56+1.8*(abs(u)-.866),
                      lambda u:.606+1.8*(abs(u)-.866),.013)
                for j in range(3):
                    u=.48+j*.095
                    strip(lens,s*u,s*(u+.078),lambda v:.65+.056*v*v,lambda v:.695+.056*v*v,.011)
        else:
            strip(piano,-1,1,lambda u:.73+.012*u*u,lambda u:.815+.046*u*u)
            strip(red,-1,1,lambda u:.787+.046*u*u,lambda u:.805+.046*u*u,.011)
            strip(dark,-.885,.885,lambda u:.223,lambda u:.39+.059*u*u)
            for s in sides:
                strip(ruby,s*.53,s*.998,lambda u:.741+.012*u*u,lambda u:.78+.045*u*u,.011)
                strip(red,s*.70,s*.892,lambda u:.425+.043*u*u,lambda u:.453+.043*u*u,.012)
            b.box(piano,(-2.37,0,.574),(.021,.385,.202),.01)
            b.box(metal,(-2.381,0,.574),(.008,.32,.158),.003)
            b.registration(piano,-2.387,.574,'RVR  27')
            surface(piano,us,[0,.4,1],lambda u,t:(-1.51-.157*t+.13*u*u,
                    u*.713,1.594-.054*u*u+.01*sin(t*pi)),False)

    b.box(gaps,(0,0,.246),(4.38,1.27,.13),.045)
    b.box(upholstery,(.834,0,.859),(.37,1.59,.224),.075)
    b.box(piano,(.671,0,1.013),(.038,.405,.213),.013)
    b.box(dark,(.01,0,.567),(1.07,.223,.302),.054)
    for s in sides:
        for x in (-.06,-.97):
            y=s*.395
            b.box(upholstery,(x+.228,y,.551),(.516,.477,.16),.052)
            b.box(upholstery,(x+.043,y,.911),(.159,.441,.654),.052)
            for j in sides:
                b.ball(dark,(x+.092,y+j*.183,.923),(.102,.058,.306),12)
                b.rod(metal,(x,y+j*.073,1.164),(x,y+j*.073,1.32),.009,8)
            b.box(upholstery,(x,y,1.355),(.15,.273,.212),.048)
    hub = (.464,.395,1.)
    bead(upholstery,[(hub[0]-.029*sin(2*pi*t),hub[1]+.167*cos(2*pi*t),
                      hub[2]+.164*sin(2*pi*t)) for t in grid(32)],.017)
    b.rod(dark,hub,(.72,.395,.919),.048)
    b.box(piano,hub,(.083,.292,.085),.029)
