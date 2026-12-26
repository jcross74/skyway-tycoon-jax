"""East Bay crew cabs. Wheel centres, restraint and steering measurements in metres."""
from math import exp, sin, cos, pi, tau


def build(b):
    body(b, 'Ridge', 2.95, (-1.82,1.89), 1.037, (.18,.715,.445,1.237))
    body(b, 'Trail', 2.715, (-1.585,1.662), .955, (.119,.658,.415,1.197))


def body(b, name, half, axles, waist, driver):
    offroad = name=='Trail'
    b.group('SM_Fleet'+name)
    box, rod, ball = b.box, b.rod, b.ball
    paint = b.mat(name+'Paint',0xC15025 if offroad else 0x4C657B,.227,.50)
    glass = b.mat(name+'Glass',0x415761,.062,.16,glass=True)
    shadow = b.mat('TruckJoint',0x090D12,.58)
    plastic = b.mat('TruckArmor',0x252D37,.465,.16)
    gloss = b.mat('TruckFrit',0x11171D,.156,.46)
    leather = b.mat('TruckLeather',0x272B31,.62)
    bright = b.mat('TruckNickel',0xADB5B9,.283,.74)
    steel = b.mat('TruckGunmetal',0x4D5961,.35,.66)
    ruby = b.mat('TruckLens',0x861929,.174,.28)
    red = b.mat('TruckBrake',0xFF1226,.27,glow=1.48)
    white = b.mat('TruckDRL',0xDDF6FF,.212,glow=2.10)
    amber = b.mat('TruckMarker',0xFF8A19,.262,glow=1.05)
    polished = b.mat('TruckBadge',0xF3EFE5,.218,.52)
    tag = b.mat('TruckPlate',0xF8F5E9,.471)
    ink = b.mat('TruckInk',0x15564A,.417)
    enamel = b.mat('TruckEnamel',0xC35D27 if offroad else 0x156496,.277,.403)
    edge = half-.19
    sides = (-1,1)
    back,front = axles
    cab,hood,crest,peak,roof_w = (-1.012,1.068,.40,1.789,.771) if offroad else (-1.207,1.284,.708,1.886,.865)
    height = 1.204 if offroad else 1.284
    bottom = .317 if offroad else .283

    def steps(a,c,n):
        return [a+(c-a)*i/n for i in range(n+1)]
    def mix(a,c,t):
        return a+(c-a)*t
    def patch(m,fn,us,vs,rev=False):
        old = None
        for v in vs:
            row = [fn(u,v) for u in us]
            if old:
                for j in range(1,len(row)):
                    p = [old[j-1],old[j],row[j],row[j-1]]
                    b.face(m,p[::-1] if rev else p,True)
            old = row
    def line(mat,pts,r=.005,n=6):
        for a,c in zip(pts,pts[1:]):
            rod(mat,a,c,r,n)

    def crest_badge(s):
        # Trail carries two offset summits in a chamfered shield. Ridge
        # wears split polished fins over an enamel crossbar.
        x = s*(half-(.007 if s>0 else .036))
        z = (.837 if offroad else .927) if s>0 else .932
        scale = 1 if s>0 else .74
        def point(u,v,relief):
            return x+s*relief,s*u*scale,z+v*scale
        def badge(m,shape,depth):
            b.face(m,[point(u,v,depth) for u,v in shape],False)
        if offroad:
            outline = [(-.114,-.033),(0,-.099),(.114,-.033),(.114,.048),
                       (.082,.086),(-.082,.086),(-.114,.048)]
            badge(gloss,outline,0)
            for i,p in enumerate(outline):
                a,c = outline[i-1]
                u,v = p
                b.face(steel,[point(a,c,-.026),point(u,v,-.026),point(u,v,0),point(a,c,0)])
            line(bright,[point(u,v,0) for u,v in outline+[outline[0]]],.006)
            badge(polished,[(-.094,-.021),(-.062,-.021),(-.018,.024),(.057,-.042),
                            (.082,-.029),(-.018,.059)],.003)
            badge(enamel,[(.019,.029),(.041,.008),(.092,-.006),(.048,.052)],.004)
        else:
            box(gloss,point(0,0,-.013),(.026,.328*scale,.12*scale),.012)
            box(enamel,point(0,0,.001),(.003,.301*scale,.101*scale))
            for k in sides:
                pts=[(.008,.013),(.129,.013),(.166,.051),(.046,.051)]
                badge(polished,[(k*u,v) for u,v in pts[::k]],.004)
                pts=[(.008,-.049),(.072,-.049),(.116,-.012),(.008,-.012)]
                badge(bright,[(k*u,v) for u,v in pts[::k]],.005)

    def registration(s):
        # Florida-inspired miniature. Stamp the numbers on each side of a
        # citrus medallion so the tag still reads at a distance.
        z = .485 if s>0 else .507
        def p(u,v,d):
            return s*(half-d),u*s,z+v
        box(shadow,p(0,0,.03),(.047,.353,.176),.018)
        box(tag,p(0,0,.008),(.01,.322,.148),.004)
        marks = ('abdeg','bcfg','abcdfg','bc','abcdef','abdeg') if offroad else (
                 'abcdfg','abcdef','bc','bcfg','abc','abcdeg')
        # Seven straight strokes plus the raised registration bolts.
        for u,mark in zip((-.126,-.089,-.052,.052,.089,.126),marks):
            for key,du,dv,w,h in [('a',0,.032,.028,.007),('b',.012,.016,.007,.032),
                                  ('c',.012,-.016,.007,.032),('d',0,-.032,.028,.007),
                                  ('e',-.012,-.016,.007,.032),('f',-.012,.016,.007,.032),
                                  ('g',0,0,.028,.007)]:
                if key in mark:
                    box(ink,p(u+du,dv,.002),(.002,w,h))
        ball(amber,p(0,-.007,.002),(.002,.025,.025),12)
        ball(ink,p(.011,.021,.002),(.002,.015,.007),8)
        box(ink,p(0,.049,.002),(.002,.091,.009))
        for k in sides:
            ball(steel,p(.109*k,.058,.002),(.002,.005,.005),8)

    def belt(x):
        return height-(.028 if offroad else .009)*x-.045*max(0,x-front)**2
    def width(x,z):
        u = z/belt(x)
        shoulders = exp(-((u-.89)/.097)**2)
        arch = sum(exp(-((x-a)/(.628 if offroad else .576))**2) for a in axles)
        waistline = (.022 if offroad else .011)*exp(-((u-.50)/.14)**2)
        return (waist+.025*shoulders-waistline-.083*max(0,(u-.921)/.079)**1.6
                - .066*max(0,(.39-u)/.17)**2-.071*max(0,(abs(x)-edge+.32)/.32)**2
                + arch*(.081 if offroad else .039)*exp(-((u-.67)/.229)**2))
    def longitudinal(x,z,t):
        # Swept front corner, shorter radius at the squared tail.
        factor = max(0,(abs(x)-edge+.25)/.25)
        roll = (.15 if x>0 else .116)*(1-abs(t)**(3.6 if offroad else 5))
        dip = .083*max(0,(.474-z)/.18)**2 + .031*max(0,(z-1.035)/.213)
        return x+(1 if x>0 else -1)*factor*(roll-dip)
    def flank(x,z,s,d=0):
        return longitudinal(x,z,1),s*(width(x,z)+d),z

    # A rounded-square arch on the work truck and deeper, angular armour
    # on the trail truck. Quad strips follow the lip continuously into the sill.
    def loop(a,r):
        p = .735 if offroad else .886
        result=[(a-r,bottom)]
        for t in steps(0,pi,24):
            result.append((a-r*abs(cos(t))**p*(1 if cos(t)>0 else -1), .405+r*sin(t)**p))
        return result+[(a+r,bottom)]
    radius = .556 if offroad else .525
    spans = [(-edge,back-radius,8),(back+radius,front-radius,32),(front+radius,edge,8)]
    for s in sides:
        def skin(path):
            old=None
            for t in [0,.078,.211,.366,.562,.698,.794,.874,.928,.978,1]:
                row=[flank(x,mix(z,belt(x),t),s) for x,z in path]
                if old:
                    for i in range(1,len(row)):
                        q=[old[i-1],old[i],row[i],row[i-1]]
                        b.face(plastic if t<.1 and path[0][1]==bottom else paint,q[::-1] if s>0 else q,True)
                old=row
        for lo,hi,n in spans:
            skin([(x,bottom) for x in steps(lo,hi,n)])
        for a in axles:
            tub = [(x,s*.636,z) for x,z in loop(a,.46)]
            for l,r in zip(tub,tub[1:]):
                tri=[(a,s*.636,.353),l,r]
                b.face(shadow,tri[::-1] if s<0 else tri)
            old=tub
            for radius_i,d,m in [(.46,.021,shadow),(.471,.047,plastic),
                                 (radius-.018,.042,plastic if offroad else paint),
                                 (radius-.009,.022,plastic if offroad else paint),(radius,0,paint)]:
                row=[flank(x,z,s,d) for x,z in loop(a,radius_i)]
                for j in range(1,len(row)):
                    q=[old[j-1],old[j],row[j],row[j-1]]
                    b.face(m,q[::-1] if s>0 else q,True)
                old=row
            skin(loop(a,radius)[1:-1])
        for x in (cab,cab+.119,.027,hood-.035):
            pts=[flank(x+.024*sin(6*t),mix(.412,belt(x),t),s,.005) for t in steps(0,1,17)]
            line(shadow,pts,.0075 if x==cab else .005)
        for x in (cab+.326,.23):
            z=belt(x)-.161
            w=width(x,z)
            ball(shadow,(x,s*w,z),(.115,.022,.041),12)
            box(gloss if offroad else bright,(x,s*(w+.031),z),(.205,.041,.031),.013)
        lo,hi=back+radius+.03,front-radius-.03
        if offroad:
            rod(plastic,(lo,s*.98,.331),(hi,s*.98,.331),.051,12)
            for x in (-.526,.559):
                box(steel,(x,s*.952,.304),(.69,.253,.041),.015)
        else:
            box(plastic,((lo+hi)/2,s*1.013,.289),(hi-lo,.199,.085),.029)
            box(bright,((lo+hi)/2,s*1.107,.277),(hi-lo-.061,.022,.024),.008)
        line(shadow,[flank(x,.466,s,.008) for x in steps(lo,hi,18)],.009)
        line(amber,[flank(x,1.02,s,.004) for x in steps(edge-.195,edge-.031,8)],.015)
        line(ruby,[flank(x,1.029,s,.005) for x in steps(-edge,-edge+.186,8)],.029)
    box(shadow,(0,0,.523),(2*edge-.198,1.262,.365),.061)

    # Both masks follow the physical front and rear corner profiles.
    # Labels are intentionally absent. Lamps and air passages distinguish them.
    for sign in sides:
        x=sign*edge
        def end(t,z,d=0):
            return longitudinal(x,z,t)+sign*d,t*width(x,z),z
        def ribbon(m,u,v,z,h,d,skew=0):
            patch(m,lambda t,w:end(t+w*skew,z+w*h,d),
                  steps(min(u,v),max(u,v),max(3,int(abs(u-v)*18))),steps(0,1,4),sign<0)
        patch(paint,end,steps(-1,1,36),steps(bottom,belt(x),20),sign<0)
        ribbon(plastic,-1,1,bottom,.139,.013)
        if sign>0:
            if offroad:
                # Inverted trapezoidal grille and three amber clearance lamps.
                for k in sides:
                    def grille(t,z):
                        return end(k*t*(.718-.204*(z-.672)/.376),z,.018)
                    patch(shadow,grille,steps(0,1,14),steps(.632,1.054,8),k<0)
                    line(plastic,[grille(1,z) for z in steps(.633,1.056,8)],.022)
                for i in range(5):
                    z=.675+i*.077
                    limit=7-i//2
                    for j in range(-limit,limit+1):
                        u=j*.083
                        line(steel,[end(u+du,z+dz,.024) for du,dz in
                             ((-.042,-.011),(0,.013),(.041,-.011),(.041,-.041))],.006,5)
                        line(plastic,[end(u+du,z+dz,.024) for du,dz in
                             ((-.042,-.041),(0,-.064),(.041,-.041))],.006,5)
                for u in (-.204,0,.204):
                    ribbon(amber,u-.039,u+.039,1.018,.021,.029)
                ribbon(steel,-.388,.388,.366,.108,.019)
                for k in sides:
                    ribbon(gloss,.589*k,k,.908,.162,.016,.019*k)
                    ribbon(white,.58*k,.97*k,1.027,.031,.026)
                    ribbon(white,.645*k,.681*k,.901,.134,.028,-.073*k)
                    ribbon(white,.765*k,.884*k,.947,.043,.024)
                    ribbon(shadow,.737*k,.919*k,.571,.178,.017,-.049*k)
                    ribbon(white,.746*k,.851*k,.646,.03,.023)
                    ribbon(red,.414*k,.528*k,.439,.042,.02)
            else:
                ribbon(shadow,-.734,.734,.649,.536,.014)
                for z in steps(.679,1.148,10):
                    ribbon(steel,-.697,.697,z,.012,.021)
                for z in (.81,1.026):
                    ribbon(bright,-.743,.743,z,.04,.032)
                for k in sides:
                    ribbon(gloss,k*.68,k,.687,.486,.02)
                    ribbon(white,k*.685,k*.958,1.129,.029,.027)
                    ribbon(white,k*.681,k*.958,.705,.029,.027)
                    ribbon(white,k*.919,k*.956,.734,.395,.027)
                    for z in (.774,.973):
                        ribbon(white,.735*k,.881*k,z,.069,.031)
                        ribbon(steel,.732*k,.891*k,z+.069,.025,.027)
                    ribbon(shadow,.708*k,.944*k,.456,.14,.022)
                    ribbon(white,.748*k,.866*k,.511,.036,.031)
                ribbon(shadow,-.581,.581,.426,.16,.029)
                ribbon(bright,-.67,.67,.395,.034,.021)
        else:
            ribbon(plastic,-1,1,.431,.164,.026)
            ribbon(steel,-.665,.665,.571,.023,.033)
            ribbon(shadow,-.162,.162,1.091,.089,.022)
            ribbon(bright,-.098,.098,1.108,.016,.027)
            for k in sides:
                ribbon(ruby,k*.763,k*.998,.704,.469,.019)
                if offroad:
                    ribbon(red,k*.792,k*.861,.758,.343,.031,.098*k)
                    ribbon(red,k*.805,k*.961,1.088,.04,.032)
                    ribbon(white,k*.867,k*.943,.775,.047,.029)
                else:
                    ribbon(red,k*.799,k*.839,.744,.393,.031)
                    ribbon(red,k*.92,k*.961,.744,.393,.031)
                    ribbon(red,k*.839,k*.92,1.094,.043,.031)
                    ribbon(white,k*.837,k*.919,.807,.059,.031)
                line(shadow,[end(k*.731,z,.006) for z in steps(.61,belt(x),15)],.008)
                ribbon(red,k*.788,k*.973,.468,.039,.036)
                box(plastic,(-half+.099,k*.548,.493),(.198,.527,.144),.025)
            box(shadow,(-half+.105,0,.335),(.186,.23,.107),.024)
            box(steel,(-half+.059,0,.302),(.093,.113,.083),.011)
        registration(sign)
        crest_badge(sign)

    # Raised power dome, boxed open bed and ribbed bed liner.
    def bonnet(x,t):
        z=belt(x)
        u=(x-hood)/(edge-hood)
        bulge=.044*(1-t*t)+(.044 if offroad else .068)*exp(-(t/.545)**8)*sin(pi*u)**2
        return longitudinal(x,z,t),width(x,z)*t,z+bulge*min(1,8*(1-u))
    patch(paint,bonnet,steps(hood,edge,24),steps(-1,1,32))
    if offroad:
        def scoop(t,u):
            x=1.371+.638*u-.041*t*t
            return x,.351*t,bonnet(x,t*.35)[2]-.008+u*(.081-.073*t**8)
        patch(paint,scoop,steps(-1,1,16),steps(0,1,9),True)
        box(gloss,(1.973,0,1.236),(.046,.579,.062),.014)
        for i in range(-4,5):
            box(steel,(1.994,.061*i,1.236),(.009,.007,.05))
    for s in sides:
        line(shadow,[bonnet(x,s*.785) for x in steps(hood,edge,20)],.005)
        patch(paint,lambda x,t:(longitudinal(x,belt(x),t),s*width(x,belt(x))*t,belt(x)),
              steps(-edge,cab,17),[.759,1],s<0)
        u=(cab-edge)*.5
        length=edge+cab
        box(plastic,(u,s*.707,.988),(length,.111,.54),.028)
        box(shadow,(u,s*.783,height+.012),(length,.134,.041),.011)
        if offroad:
            a=(cab-.187,s*.746,1.715)
            rod(plastic,(cab-.09,s*.752,1.24),a,.058,12)
            rod(plastic,(-1.916,s*.75,1.28),a,.041,12)
            rod(plastic,a,(a[0],0,1.715),.059,12)
        else:
            for x in (-2.54,-1.436):
                rod(steel,(x,s*.803,1.29),(x,s*.803,1.413),.03,9)
            rod(bright,(-2.542,s*.803,1.413),(-1.435,s*.803,1.413),.031,10)
    box(plastic,((cab-edge)*.5,0,.779),(edge+cab,1.521,.157),.022)
    for i in range(-6,7):
        box(steel,((cab-edge)*.5,.10*i,.868),(edge+cab-.02,.035,.027),.008)
    tail_top=belt(-edge)
    box(paint,(-edge+.013,0,(tail_top+.779)*.5),(.143,1.48,tail_top-.779),.022)
    patch(plastic,lambda t,v:(mix(longitudinal(-edge,tail_top,t),-edge+.089,v),
                              t*width(-edge,tail_top),tail_top+.007),
          steps(-.879,.879,20),[0,1],True)
    box(plastic,(cab-.007,0,1.021),(.117,1.621,.526),.025)
    if not offroad:
        box(steel,(cab-.236,0,1.233),(.396,1.531,.335),.021)
        box(bright,(cab-.238,0,1.411),(.421,1.588,.057),.015)
        for s in sides:
            box(shadow,(cab-.438,s*.511,1.298),(.027,.134,.098),.012)

    # Distinct greenhouses with a kicked-up quarter light on Trail and
    # dropped forward sightline beside the work truck mirrors.
    def rail(u,v,s):
        x = mix(cab,hood,u)
        r = mix(cab+(.214 if offroad else .081),crest,u)
        z = peak-.032*(2*u-1)**4
        return (mix(x,r,v)+.014*sin(pi*v),
                s*(mix(width(x,belt(x)),roof_w,v)+.031*sin(pi*v)),mix(belt(x),z,v))

    def top(u,t):
        x,w,z=rail(u,1,1)
        return x+mix(-.016,.093,u)*(1-t*t),w*t,z+.046*(1-t*t)
    patch(paint,top,steps(0,1,22),steps(-1,1,18))
    for s in sides:
        def lower(u):
            if offroad:
                return .056+.21*max(0,1-u/.268)**2
            return .107-.077*min(1,max(0,(u-.642)/.064))
        for a,c,m in [(0,.075,paint),(.075,.109,gloss),(.109,.428,glass),
                      (.428,.519,gloss),(.519,.898,glass),(.898,.939,gloss),(.939,1,paint)]:
            us=steps(a,c,max(2,round(36*(c-a))))
            patch(m,lambda u,v:rail(u,mix(lower(u),.893,v),s),us,steps(0,1,7),s>0)
            patch(paint,lambda u,v:rail(u,(lower(u)-.023)*v,s),us,[0,1],s>0)
            patch(gloss,lambda u,v:rail(u,lower(u)-.023*v,s),us,[0,1],s<0)
            patch(gloss,lambda u,v:rail(u,v,s),us,[.893,.932],s>0)
            patch(paint,lambda u,v:rail(u,v,s),us,[.932,1],s>0)
        line(plastic,[top(u,s*.81) for u in steps(.035,.94,21)],.012)
        def screen(t,v):
            x,w,z = rail((s+1)/2,v,1)
            return (x+s*(v*(.093 if s>0 else .016)+.036*sin(pi*v))*(1-t*t),
                    w*t,z+mix(.044 if s>0 else 0,.046,v)*(1-t*t))
        for a,c in [(-1,-.903),(-.903,.903),(.903,1)]:
            for lo,hi in [(0,.074),(.074,.899),(.899,1)]:
                mat=glass if a==-.903 and lo==.074 else gloss
                patch(mat,screen,steps(a,c,18 if c-a>1 else 2),steps(lo,hi,8),s<0)
        if s<0:
            line(red,[screen(t,.949) for t in steps(-.283,.283,10)],.016)
        else:
            for k in sides:
                line(shadow,[screen(t,.073) for t in steps(.04*k,.798*k,8)],.009)
        x=hood-.303
        y=s*(waist+.132)
        rod(plastic,(x-.054,s*(waist-.093),height+.027),(x,y,height+.101),.041,9)
        ball(plastic,(x,y,height+.12),(.104,.154,.092),16)
        ball(paint,(x+.023,y,height+.151),(.096,.151,.074),16)
        ball(bright,(x-.074,y,height+.127),(.031,.122,.071),14)
        line(amber,[(x+.104*cos(a),y+s*.15*sin(a),height+.127)
                    for a in steps(-.45,1.17,9)],.007)
    box(shadow,(0,0,.895),(hood-cab-.15,waist*1.78,.324),.072)
    box(plastic,(hood-.212,0,height-.066),(.402,waist*1.72,.146),.038)
    box(gloss,(hood-.408,0,height+.008),(.063,.379,.255),.024)
    rest,hub,dy,h=driver
    for s in sides:
        for x in (rest,cab+.231):
            ball(leather,(x,s*dy,h-.101),(.129,.314,.378),14)
            ball(leather,(x-.018,s*dy,h+.358),(.106,.161,.137),14)
    rod(gloss,(hub+.216,dy,h-.062),(hub,dy,h),.058,10)
    line(leather,[(hub-.06*sin(a),dy+.179*cos(a),h+.171*sin(a))
                  for a in steps(0,tau,24)],.017,7)
    box(plastic,(hub,dy,h),(.069,.321,.071),.02)
