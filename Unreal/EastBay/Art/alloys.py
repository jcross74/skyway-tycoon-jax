"""East-facing vehicle wheels in metres. Axle is Y. Outer face points south."""
from math import cos, sin, tau


def build(b):
    rubber = b.mat('AlloyTire', 0x202124, rough=.70)
    tread = b.mat('AlloyTread', 0x2A2B2C, rough=.77)
    rib = b.mat('AlloyRubberRib', 0x313235, rough=.59)
    black = b.mat('AlloyBlackLacquer', 0x17191F, rough=.19, metal=.56)
    dark = b.mat('AlloyInnerBarrel', 0x292B30, rough=.37, metal=.63)
    machined = b.mat('AlloyDiamondCut', 0xE0E2E5, rough=.21, metal=.84)
    satin = b.mat('AlloySatin', 0x92979F, rough=.29, metal=.82)
    rotor = b.mat('AlloySteel', 0x888681, rough=.36, metal=.74)
    track = b.mat('AlloyDiscTrack', 0x686765, rough=.42, metal=.68)
    hole = b.mat('AlloyRecess', 0x08090A, rough=.84)
    bronze = b.mat('AlloyTitanium', 0xA79880, rough=.28, metal=.79)

    def p(r, a, out):
        return r*cos(a), -out, r*sin(a)

    def lathe(mat, profile, smooth=True, segments=80):
        prev = None
        for r, out in profile:
            row = [p(r, tau*i/segments, out) for i in range(segments)]
            if prev:
                for i in range(segments):
                    b.face(mat, (prev[i-1], prev[i], row[i], row[i-1]), smooth=smooth)
            prev = row

    def ring(mat, inner, outer, out, rise=0):
        lathe(mat, [(outer, out), (inner, out + rise)], False)

    def cap(mat, radius, out, depth, segments=48):
        b.rod(mat, (0, depth-out, 0), (0, -out, 0), radius, segments)

    def spoke(theta, stations, face, bevel):
        # Each section sets radius, sweep angle, half-width in metres, and
        # face offset. Sloping shoulders catch light at shallow road angles.
        sections = []
        for r, twist, w, out in stations:
            angle = theta + twist
            lip = min(.004, w*.3)
            sections.append([p(r, angle + t/r, out - d) for t, d in
                             [(-w, .036), (w, .036), (w, .006),
                              (w-lip, 0), (lip-w, 0), (-w, .006)]])
        b.face(dark, sections[0][::-1])
        b.face(black, sections[-1])
        for lo, hi in zip(sections, sections[1:]):
            for i, mat in enumerate((dark, black, bevel, face, bevel, black)):
                j = (i+1) % 6
                b.face(mat, (lo[i], lo[j], hi[j], hi[i]))

    def casing(R, rim, w, truck):
        groove = .006 if truck else .004
        deck = R - groove
        shoulder = [(rim-.004, w*.82), (rim+.006, w*.94), (rim+.021, w*.987),
                    ((rim+R)/2, w), (R-.027, w*.95), (R-.012, w*.865), (deck, w*.78)]
        lathe(rubber, [(r, -d) for r, d in shoulder] + shoulder[::-1])
        # Thin raised moulding lines around the tyre bead and shoulder.
        for r, out in [(rim+.02, .987*w), (R-.028, .956*w)]:
            lathe(rib, [(r+.002, out-.001), (r, out+.0015), (r-.002, out-.001)])
        # Four staggered tread bands. The outer lugs wrap onto each shoulder.
        count = 56 if truck else 72
        pitch = tau/count
        for side in (-1, 1):
            for edge in (False, True):
                if edge:
                    section = [(.405, deck-.001), (.405, R), (.736, R),
                               (.825, R-.004), (.902, R-.015), (.913, R-.020)]
                else:
                    section = [(.028, deck-.001), (.028, R), (.353, R), (.353, deck-.001)]
                if side > 0:
                    section.reverse()
                for i in range(count):
                    a = (i + .25*side + .36*edge)*pitch
                    def row(offset):
                        return [p(r, a + pitch*(offset + (.92 if edge else -.57)*t), side*t*w)
                                for t, r in section]
                    lo, hi = row(0), row(.85 if truck else .90)
                    b.face(rubber, lo[::-1])
                    b.face(rubber, hi)
                    for j in range(1, len(lo)):
                        b.face(tread, (lo[j-1], lo[j], hi[j], hi[j-1]), smooth=False)

    def brakes(rim, drilled):
        radius = rim*.732
        cap(track, radius, .034, .023, 72)
        ring(rotor, .109, radius-.004, .0346)
        for r in (.116, .125, radius-.021, radius-.009):
            ring(track, r, r+.0013, .035)
        cap(dark, .107, .048, .016)
        ring(satin, .099, .105, .049)
        if drilled:
            for i in range(22):
                for j in range(3):
                    r = radius - .015 - .021*j
                    a = tau*i/22 + .062*j
                    x, y, z = p(r, a, .0351)
                    # A shallow machined chamfer around each dark bore.
                    b.rod(track, (x, y+.001, z), (x, y, z), .0051, 8, .0043)
                    b.face(hole, [(x + .0037*cos(tau*n/8), y-.0001, z + .0037*sin(tau*n/8))
                                  for n in range(8)])

    def wheel(name, radius, rim, width, count, bolts):
        b.group('SM_Rim' + name)
        truck = name in ('Volt', 'Ridge', 'Trail')
        w = width/2
        front = .925*w
        casing(radius, rim, w, truck)
        # Hollow painted barrel, turned edge and polished return.
        lathe(dark, [(rim-.022, front), (rim-.022, -front), (rim+.006, -front),
                     (rim+.006, front-.008), (rim, front)], False)
        ring(black, rim-.022, rim, front)
        ring(machined, rim-.006, rim+.001, front+.0007, .002)
        ring(satin, rim-.024, rim-.020, front+.0005, -.006)
        brakes(rim, name in ('GT', 'Apex'))
        hub = .089 if truck else .078
        for i in range(count):
            angle = tau*i/count
            if name in ('Trail', 'Ridge', 'Metro'):
                # Straight sixes on the work truck, deep bronze concave eights
                # on the off-roader and narrow polished fins on the saloon.
                face, width = {'Trail': (bronze, .024), 'Ridge': (machined, .041),
                               'Metro': (satin, .014)}[name]
                spoke(angle, [(hub-.014, 0, width*.72, front-.020),
                              (.138, 0, width, front-.008),
                              (rim-.009, 0, width*1.19, front+.001)], face, black)
                if name == 'Ridge':
                    spoke(angle, [(.131, 0, .010, front-.007),
                                  (rim-.02, 0, .014, front+.003)], dark, satin)
            elif name in ('Apex', 'Summit', 'Cove'):
                face, sweep = {'Apex': (dark, .125), 'Summit': (satin, .08),
                               'Cove': (machined, .22)}[name]
                for side in (-1,1):
                    spoke(angle, [(hub-.012, .095*side, .008, front-.016),
                                  (.139, .08*side+sweep*.5, .013, front-.002),
                                  (rim-.012, sweep+.142*side, .017, front+.001)],
                          face, satin if name == 'Apex' else black)
            elif truck:
                # Broad recessed hexagonal roots split into raised silver tips.
                spoke(angle, [(hub-.017, 0, .030, front-.017),
                              (.122, 0, .045, front-.010),
                              (.199, .04, .055, front-.003),
                              (rim-.01, .07, .067, front-.007)], black, satin)
                for sign in (-1, 1):
                    spoke(angle, [(.096, .115*sign, .007, front-.010),
                                  (.155, .025+.202*sign, .013, front-.001),
                                  (rim-.012, .07+.192*sign, .014, front+.001)], machined, black)
            elif name == 'Cross':
                # Swept turbine blades with a slim shadow spoke in each gap.
                spoke(angle, [(hub-.016, 0, .014, front-.018),
                              (.127, .025, .023, front-.004),
                              (.208, .118, .028, front+.002),
                              (rim-.009, .224, .032, front-.004)], machined, satin)
                spoke(angle+.29, [(hub-.012, 0, .008, front-.023),
                                  (.168, .020, .009, front-.013),
                                  (rim-.012, .145, .015, front-.010)], black, satin)
            else:
                spoke(angle, [(hub-.018, 0, .026, front-.020),
                              (.115, 0, .025, front-.004),
                              (.148, 0, .034, front-.002)], black, satin)
                for sign in (-1, 1):
                    spoke(angle, [(.098, sign*.093, .010, front-.006),
                                  (.148, sign*.132, .016, front+.002),
                                  (.206, sign*.227, .013, front+.003),
                                  (rim-.010, sign*.305, .017, front-.002)], machined, black)
        cap(black, hub, front-.014, .060)
        ring(satin, hub-.005, hub, front-.013, .002)
        for j in range(bolts):
            a = tau*(j+.5)/bolts
            r = hub-.022
            b.rod(hole, p(r,a,front-.015), p(r,a,front-.013), .014, 16, .012)
            b.rod(bronze if truck else satin, p(r,a,front-.013), p(r,a,front-.006), .0095, 6, .008)
        cap(machined, .036, front-.009, .008)
        cap(black, .033, front-.007, .004)
        ring(satin, .025, .027, front-.0065)
        # Short Schrader valve tucked against the inside of the flange.
        a = tau*.39/count
        b.rod(rubber, p(rim-.018,a,front-.016), p(rim-.038,a,front), .004, 10)
        b.rod(satin, p(rim-.038,a,front), p(rim-.043,a,front+.004), .0045, 10)

    wheel('Volt', .405, .2794, .295, 6, 6)
    wheel('Cross', .372, .2794, .265, 10, 5)
    wheel('GT', .353, .2667, .255, 5, 5)
    wheel('Apex', .353, .254, .275, 7, 5)
    wheel('Metro', .353, .229, .235, 15, 5)
    wheel('Cove', .372, .229, .235, 5, 5)
    wheel('Summit', .405, .267, .265, 10, 5)
    wheel('Ridge', .405, .254, .275, 6, 6)
    wheel('Trail', .405, .229, .275, 8, 6)
