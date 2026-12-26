"""Volt electric crew cab. Origin at road level, +X forward, wheel meshes separate."""

from math import pi, sin, cos, exp, sqrt


def build(b):
    b.group('SM_FleetVolt')
    paint = b.mat('Volt_Lagoon', 0x0868BC, .213, .64)
    dark = b.mat('Volt_ShutLine', 0x080C12, .51)
    trim = b.mat('Volt_Graphite', 0x232A33, .415, .19)
    black = b.mat('Volt_Obsidian', 0x0D151F, .147, .48)
    alloy = b.mat('Volt_Satin', 0x798792, .32, .72)
    roof = b.mat('Volt_Solar', 0x172832, .084, .48)
    pane = b.mat('Volt_CabinGlass', 0x456071, .066, .21, glass=True)
    seats = b.mat('Volt_Hide', 0x242832, .57)
    day = b.mat('Volt_Position', 0xE1F9FF, .134, glow=2.6)
    beam = b.mat('Volt_Matrix', 0xF5FEFF, .113, glow=4.1)
    red = b.mat('Volt_LightBar', 0xFA1524, .17, glow=1.37)
    ruby = b.mat('Volt_Lens', 0x831823, .149, .26)
    amber = b.mat('Volt_Amber', 0xFF8718, .19, glow=.87)
    box, rod, ball = b.box, b.rod, b.ball

    def quad(mat, p, reverse=False, smooth=True):
        if len({tuple(round(k,6) for k in v) for v in p}) < 3:
            return
        b.face(mat, p[::-1] if reverse else p, smooth)

    def mesh(mat, fn, us, vs, reverse=False, smooth=True):
        # Unit-parametric patch with shared seams for clean vertex normals.
        last = None
        for v in vs:
            row = [fn(u,v) for u in us]
            if last:
                for i in range(1,len(row)):
                    quad(mat,[last[i-1],last[i],row[i],row[i-1]],reverse,smooth)
            last = row

    def path(mat, points, r, sides=6):
        for p,q in zip(points,points[1:]):
            rod(mat,p,q,r,sides)

    def seq(a,c,n):
        return [a+(c-a)*i/n for i in range(n+1)]

    def lerp(a,c,t):
        return a+(c-a)*t

    def profile(stations,t):
        for (a,p),(c,q) in zip(stations,stations[1:]):
            if t <= c:
                return lerp(p,q,max(0,(t-a)/(c-a)))
        return stations[-1][1]

    front, back = 2.605,-2.65
    axles = (-1.69,1.77)
    def belt(x):
        return 1.216-.022*x-.048*max(0,x-1.56)**2
    def width(x,z):
        flare = sum(exp(-((x-a)/.63)**2) for a in axles)
        slab = profile([(.275,.904),(.322,.964),(.414,.982),(.48,.979),
                        (.527,.960),(.70,.982),(.98,1.002),(1.08,1.005),
                        (1.116,1.001),(1.21,.935)],z*1.21/belt(x))
        return slab+.067*flare*exp(-((z-.86)/.46)**2)-.078*max(0,(abs(x)-2.26)/.39)**2

    def end_x(x,z,t):
        # Longer hood radius than the tailgate. The skirt tucks up under
        # the bumper, while the headlamps roll around into the fenders.
        f = max(0,(x-2.31)/(front-2.31))
        r = max(0,(-x-2.23)/(-back-2.23))
        v = profile([(.275,-.117),(.36,-.051),(.493,0),(.62,-.015),
                     (.712,-.039),(.98,-.02),(1.042,-.028),(1.12,-.061)],z)
        return x+f*(v+.2033*(1-t**4))-r*(v*.52+.1536*(1-t**5))
    def side(x,z,s,d=0):
        return end_x(x,z,1),s*(width(x,z)+d),z

    # Use an explicit boundary loop around the entire tyre envelope. Five
    # concentric contours form the wheel tub, outer flare and painted lip.
    def arch(a,r):
        return [(a-r,.275)] + [(a-r*cos(t),.405+r*sin(t)) for t in seq(0,pi,28)] + [(a+r,.275)]
    def contour(a,r,d,s):
        return [side(x,z,s,d) if d is not None else (x,s*.621,z) for x,z in arch(a,r)]

    spans = [(back,-2.23,8),(-1.15,1.23,32),(2.31,front,8)]
    xs = sorted(set(round(x,8) for j,k,n in spans for x in seq(j,k,n)) |
                {round(x,8) for a in axles for x,z in arch(a,.54)})
    for s in (-1,1):
        for a in axles:
            last = contour(a,.46,None,s)
            for r,d,mat in [(.46,.017,dark),(.47,.034,trim),(.516,.034,trim),
                            (.524,.027,trim),(.529,.011,dark),(.54,0,paint)]:
                row = contour(a,r,d,s)
                for i in range(1,len(row)):
                    quad(mat,[last[i-1],last[i],row[i],row[i-1]],s>0)
                last=row
            tub = contour(a,.46,None,s)
            for p,q in zip(tub,tub[1:]):
                quad(dark,[(a,s*.621,.321),p,q],s<0,False)

        # Sculpted doors rise from the rocker. Wheel cutouts terminate at the
        # normal uninterrupted shoulder line, rather than hiding a solid hull.
        for left,right,n in spans:
            mesh(trim,lambda x,z:side(x,z,s),seq(left,right,n),[.275,.322,.38,.405],s>0)
        for x,u in zip(xs,xs[1:]):
            a = min(axles,key=lambda k:abs((x+u)*.5-k))
            cut = abs((x+u)*.5-a)<.54
            def panel(t):
                lo = .405+sqrt(max(0,.54**2-(t-a)**2)) if cut else .405
                hi = belt(t)
                zz = [lo] + [max(lo,z) for z in (.48,.527,.70,.84,.95)] + [
                    hi*.843,hi*.891,hi*.922,hi*.946,hi*.976,hi]
                return [side(t,z,s) for z in zz]
            p,q = panel(x),panel(u)
            for i in range(1,len(p)):
                quad(paint,[p[i-1],q[i-1],q[i],p[i]],s>0)

        for j,x in enumerate((-1.094,-.982,.036,1.137)):
            pts=[]
            for z in seq(.406,belt(x),24):
                t = x+(.026*sin(4*z) if j!=1 else .089*((z-1.21)/.82)**2)
                pts.append(side(t,z,s,.003))
            path(dark,pts,.005)
        path(black,[side(x,.447,s,.006) for x in seq(-1.145,1.223,22)],.008)
        path(alloy,[side(x,.367,s,.018) for x in seq(-1.13,1.21,20)],.011)
        path(dark,[side(x,belt(x)-.023,s,.005) for x in seq(-1.10,1.26,25)],.009)
        for x in (-.79,.249):
            d=width(x,1.038)
            ball(dark,(x,s*(d+.003),1.038),(.117,.018,.026),16)
            box(alloy,(x,s*(d+.021),1.04),(.188,.014,.024),.006)
        path(amber,[side(x,.818,s,.004) for x in seq(2.246,2.393,6)],.012)
        path(red,[side(x,1.058,s,.005) for x in seq(-2.65,-2.421,8)],.015)

    box(dark,(0,0,.468),(5.23,1.25,.371),.057)
    for left,right,n in spans:
        box(trim,((left+right)*.5,0,.305),(right-left,1.806,.059),.021)

    # Curved end panels. All lamps and inlets are surface patches following
    # the same section as the body, so their ends wrap into the corner radii.
    for s,x in [(1,front),(-1,back)]:
        def fascia(t,z,offset=0):
            return end_x(x,z,abs(t))+s*offset,t*width(x,z),z
        def band(mat,lo,hi,w,d,left=-1,right=1,taper=0):
            mesh(mat,lambda t,v:fascia(t*(w+v*taper),lerp(lo,hi,v),d),
                 seq(min(left,right),max(left,right),max(4,round(18*abs(right-left)))),
                 seq(0,1,5),s<0)
        cuts=[.275,.322,.36,.414,.48,.493,.527,.62,.7,.712,.84,.95,.98,1.042,1.08,1.116,belt(x)]
        cuts=sorted(set(min(z,belt(x)) for z in cuts))
        for lo,hi in zip(cuts,cuts[1:]):
            mesh(trim if hi<=.414 else paint,fascia,seq(-1,1,36),[lo,hi],s<0)
        band(black,.437,.598,.778,.009,taper=-.108)
        band(alloy,.351,.391,.51,.007,taper=.039)
        if s>0:
            band(black,.921,1.049,1,.009)
            band(day,.980,1.012,1,.017)
            for k in (-1,1):
                # Deep lens recess and continuous illuminated blade. The
                # outer and inner radii share the straight side tangents.
                def blade(r,a,offset):
                    v = .876+(.126 if a<pi else -.126)+r*sin(a)
                    return fascia(k*(.773+r*cos(a)),v,offset)
                for start,stop in [(0,pi),(pi,2*pi)]:
                    for r0,r1,col,d in [(.001,.084,black,.022),(.038,.066,day,.031)]:
                        mesh(col,lambda r,a:blade(r,a if start else min(a,pi-1e-7),d),
                             [r0,r1],seq(start,stop,14),k<0)
                band(black,.75,1.002,1,.022,k*.689,k*.857)
                for offset in (-.052,.052):
                    band(day,.749,1.003,1,.031,k*(.759+offset),k*(.787+offset))
                for j in range(3):
                    z=.763+j*.096
                    band(beam,z,z+.026,1,.035,k*.747,k*.799)
                for i in range(3):
                    band(trim,.458+i*.042,.474+i*.042,1,.018,k*.064,k*.605)
                band(black,.531,.81,1,.014,k*.909,k*.96,-.062)
            # Compact inset badge, front sensor and brushed recovery hooks.
            box(black,(2.779,0,.712),(.018,.181,.087),.008)
            ball(roof,(2.79,0,.716),(.012,.023,.023))
            for side in (-1,1):
                path(alloy,[fascia(t*side,z,.016) for t,z in
                            [(0,.914),(.078,.87),(0,.82),(.031,.87),(0,.914)]],.006)
            for k in (-1,1):
                box(alloy,(2.777,k*.431,.39),(.071,.111,.044),.017)
        else:
            band(black,1.008,1.125,1,.009)
            band(ruby,1.03,1.111,1,.016)
            band(red,1.059,1.089,1,.023)
            band(black,.457,.688,.288,.016)
            band(alloy,.49,.646,.187,.022)
            b.registration(black,-2.827,.568,'EV  102')
            band(black,1.149,1.184,.131,.008)
            for k in (-1,1):
                path(dark,[fascia(k*.746,z,.004) for z in seq(.641,1.246,14)],.006)

    # Hood and tonneau meet the curved cowl. The outer sections turn into
    # the belt moulding while the centre catches a broad sweep of skylight.
    cab_a,cab_b=-1.074,1.152
    def deck(x,t):
        z=belt(x)
        k=max(0,min(1,(x-1.10)/.67))
        crown = (.034+.026*k)*(1-t*t)
        if x<cab_a:
            crown *= max(0,1+(x-cab_a)*12)
        crown += k*.027*exp(-((abs(t)-.743)/.103)**2)
        crown *= min(1,(front-x)*5,(x-back)*6)
        return end_x(x,z,abs(t)),width(x,z)*t,z+crown
    for lo,hi,n in [(back,cab_a,26),(cab_b,front,32)]:
        xx=sorted(set([x for x in xs if lo<x<hi]+seq(lo,hi,n)))
        mesh(paint,deck,xx,seq(-1,1,36))
    for s in (-1,1):
        path(dark,[deck(x,.837*s) for x in seq(cab_b,front,29)],.004)
        path(black,[deck(x,.865*s) for x in seq(back+.05,cab_a,18)],.019)
    def cover(x,t):
        return x,.795*t,1.289+.006*(1-t*t)+.007*(-x-1.1)
    mesh(trim,cover,seq(-2.617,-1.104,4),seq(-1,1,16))
    for x in seq(-2.608,-1.115,18):
        path(black,[cover(x,t) for t in seq(-1,1,8)],.005)
    for s in (-1,1):
        mesh(black,lambda x,d:(x,s*.795,cover(x,s)[2]-d),seq(-2.617,-1.104,4),[0,.06],s<0)

    def flank(u,v,s):
        x=lerp(cab_a,cab_b,u)
        a=lerp(-.951,.527,u)
        h=1.802-.032*(2*u-1)**4
        return (lerp(x,a,v)+.016*sin(pi*v),s*(lerp(width(x,belt(x)),.792,v)+.032*sin(v*pi)),
                lerp(belt(x),h,v))
    for s in (-1,1):
        for u,w,material in [(0,.071,paint),(.071,.094,black),(.094,.453,pane),
                             (.453,.529,black),(.529,.933,pane),(.933,.958,black),(.958,1,paint)]:
            for lo,hi,mat in [(0,.043,black),(.043,.884,material),(.884,.921,black),(.921,1,paint)]:
                mesh(mat,lambda t,v:flank(t,v,s),seq(u,w,max(2,round((w-u)*32))),
                     seq(lo,hi,10 if hi-lo>.24 else 1),s>0)
        path(alloy,[flank(u,.026,s) for u in seq(.09,.95,22)],.008)
        rod(black,(.848,s*.904,1.253),(.853,s*1.115,1.32),.046,10,.032)
        ball(black,(.841,s*1.136,1.349),(.10,.143,.073),16)
        ball(paint,(.853,s*1.136,1.369),(.101,.145,.059),16)
        ball(alloy,(.777,s*1.14,1.349),(.036,.122,.054),14)
        rod(day,(.924,s*1.2,1.35),(.937,s*1.076,1.35),.007,6)
    def lid(u,t):
        x,w,h=flank(u,1,1)
        return (x+lerp(-.035,.091,u)*(1-t*t),t*w,h+.062*(1-t*t))
    for a,c in [(0,.097),(.097,.884),(.884,1)]:
        for l,r in [(-1,-.897),(-.897,.897),(.897,1)]:
            mesh(roof if a==.097 and l==-.897 else paint,lid,seq(a,c,14),seq(l,r,20))
    for s in (-1,1):
        path(black,[lid(u,s*.885) for u in seq(0,1,24)],.013)
        u=(s+1)/2
        def screen(t,v):
            x,w,h=flank(u,v,1)
            bow=lerp(0,.091 if s>0 else .035,v)+.041*sin(pi*v)
            return (x+s*bow*(1-t*t),w*t,h+lerp(.034,.062,v)*(1-t*t))
        for a,c in [(-1,-.939),(-.939,.939),(.939,1)]:
            for lo,hi in [(0,.068),(.068,.911),(.911,1)]:
                mesh(pane if a==-.939 and lo==.068 else black,screen,
                     seq(a,c,24 if c-a>.1 else 2),seq(lo,hi,12),s<0)
        if s>0:
            for k in (-1,1):
                path(black,[screen(t,.076+.021*k*t) for t in seq(k*.038,k*.836,11)],.011)
        else:
            path(red,[screen(t,.943) for t in seq(-.304,.304,10)],.018)
    # Set the front head restraint and hand wheel for the pickup driver.
    box(seats,(0,0,.827),(2.17,1.85,.546),.086)
    box(trim,(.922,0,1.164),(.373,1.741,.146),.051)
    box(black,(.731,0,1.239),(.044,.413,.287),.016)
    for s in (-1,1):
        for x in (.13,-.835):
            ball(seats,(x,s*.43,1.137),(.143,.319,.387),14)
            for d in (-.082,.082):
                rod(alloy,(x,s*.43+d,1.458),(x,s*.43+d,1.604),.011)
            ball(seats,(x-.015,s*.43,1.565),(.093,.156,.133),16)
    rod(black,(.884,.43,1.094),(.675,.43,1.205),.058,12)
    path(black,[(.675-.051*sin(t),.43+.178*cos(t),1.205+.169*sin(t))
                for t in seq(0,2*pi,24)],.018,8)
    box(trim,(.675,.43,1.19),(.067,.312,.065),.023)
