"""East Bay street planting. Local metres, north +Y, pavement at 0.15."""
from math import cos, sin, tau, pi
from random import Random


def offset(p, a, reach=0, rise=0, side=0):
    return (p[0] + reach*cos(a) - side*sin(a), p[1] + reach*sin(a) + side*cos(a), p[2] + rise)


def build(b):
    rng = Random(81433)
    vary, pick = rng.uniform, rng.choice
    iron = b.mat('Tree grate', 0x394040, rough=.48, metal=.68)
    soil = b.mat('Pine mulch', 0x413227, rough=.96)
    shell = b.mat('Shell stone', 0xB7A68B, rough=.93)
    bark = [b.mat('Bark ' + n, c, rough=.93) for n, c in [
        ('cleft', 0x443A31), ('oak', 0x625548), ('weathered', 0x857462),
        ('sabal', 0xA9977D), ('scar', 0xBDAB91)]]
    palm = [b.mat('Frond ' + n, c, rough=.66) for n, c in [
        ('dry', 0x98703D), ('straw', 0xBC9B59), ('old', 0x3B562B),
        ('blue green', 0x3E6A43), ('green', 0x60863E), ('tip', 0x829741),
        ('new', 0xA1B24C)]]
    oak = [b.mat('Live oak ' + str(i), c, rough=.72)
           for i, c in enumerate([0x2A492F, 0x3B6038, 0x52743E, 0x708F49])]
    moss = b.mat('Spanish moss', 0x959D87, rough=.98)

    def grate(x, y, wide=False):
        # Recessed soil, cast radial slots and a flush outer lip.
        foot = (x, y, .155)
        inner = .56 if wide else .36
        b.rod(soil, (x, y, .149), foot, .97, 32)
        def arc(a, d, r, s):
            pts = [offset(foot, t, u, .012) for t, u in [(a, r), (a, s), (d, s), (d, r)]]
            b.face(iron, pts)
        for k in range(40):
            a, d = tau*k/40, tau*(k+1)/40
            arc(a, d, .884, .98)
            arc(a, d, inner, inner+.065)
            arc(a, d - .054, inner+.065, .884)

    def fan(base, bearing, pitch, size, age, blades):
        # The petiole reaches into the leaf. Fold each segment toward that
        # rib, then free its two tips to curl down at slightly different rates.
        hue = 0 if age > .91 else (2 if age > .68 else (3 if age > .22 else 5))
        roll = vary(-.45, .45)
        stem = offset(base, bearing, size*.54*cos(pitch), size*(.55*sin(pitch)+.08))
        hub = offset(base, bearing, size*cos(pitch), size*sin(pitch), size*vary(-.09, .09))
        petiole = palm[1 if hue == 0 else 5]
        if blades > 12:
            b.rod(petiole, base, stem, .043*size, 5, .031*size)
            b.rod(petiole, stem, hub, .032*size, 5, .018*size)
        else:
            b.rod(petiole, base, hub, .036*size, 4, .017*size)
        slope = pitch - .22 - .26*age
        spread = vary(1.07, 1.34)
        fold = .026 if blades > 12 else .04
        sag = vary(.13, .29) + age*.24

        def point(angle, r, rib=0, droop=0):
            across = sin(angle)*r*.85
            along = cos(angle)*r + .19*r
            lift = rib + across*sin(roll) - .30*across**2 - sag*r*r - droop
            return offset(hub, bearing, size*(along*cos(slope)-lift*sin(slope)),
                          size*(along*sin(slope)+lift*cos(slope)), size*across*cos(roll))

        for k in range(blades):
            a = spread * ((2*k+1)/blades - 1)
            w = spread / blades
            length = vary(.82, 1.07) - .16*abs(a)
            light = palm[min(6, hue + pick((0, 1, 1)))]
            shade = palm[hue]
            left, right = point(a-w, .42), point(a+w, .42)
            ridge = point(a, .42, fold)
            b.face(shade, [hub, left, ridge])
            b.face(light, [hub, ridge, right])
            tip = point(a, length, 0, vary(.02, .13))
            if blades <= 12:
                b.face(shade, [left, tip, ridge])
                b.face(light, [ridge, tip, right])
                continue
            joint = length*.82
            l, r = point(a-.68*w, joint), point(a+.68*w, joint)
            mid = point(a, joint, fold*.65)
            b.face(shade, [left, l, mid, ridge])
            b.face(light, [ridge, mid, r, right])
            b.face(shade, [l, point(a-w*.42, length*.96, 0, vary(.04, .22)), mid])
            b.face(light, [mid, tip, r])

    def sabal(x, y, height, lean, hero=False, far=False):
        base = (x, y, .15 if not far else .12)
        skew = vary(-.15, .15)
        def axis(t):
            u = t*(2-t)
            return (x+lean*u, y+skew*sin(t*pi)-.11*u, base[2]+height*t)
        # Widely flared root, taper and slight swelling at the leaf bases.
        # The irregular rings are scars left by successive leaf attachments.
        sides = 13 if hero else 8
        n = int(height * (4.5 if hero else 2.1))
        phase = vary(0, tau)
        prev = None
        for k in range(n+1):
            t = k/n
            radius = .216 - .047*t + .12*(1-t)**14 + .092*t**12
            for lip in ([False, True] if hero and k < n else [False]):
                p = axis(t + (.149/n if lip else 0))
                band = []
                for i in range(sides):
                    a = tau*i/sides
                    r = radius*(1.055 if lip else 1) + .006*sin(3*a + phase + t*4)
                    band.append(offset(p, a, r, .024*sin(2*a+k*.9)*sin(pi*t)))
                if prev:
                    for i in range(sides):
                        shade = 2 if lip else pick((2, 3, 3, 3, 4))
                        b.face(bark[shade], [prev[i-1], prev[i], band[i], band[i-1]])
                prev = band
        # Broken boot bases interlock below the crown. Keep the lower stem clean.
        for i in range(40 if hero else 20):
            a = phase + i*2.4
            t = 1 - i*(.004 if hero else .008)
            p = axis(t)
            foot = offset(p, a, .146, -.21)
            knee = offset(p, a, .267, .025)
            for side in (-1, 1):
                b.face(pick(bark[:3]), [foot, offset(p, a, .229, -.06, side*.125),
                       offset(p, a, .30, vary(.12, .25), side*.098), knee])
        count = 33 if hero else (20 if far else 26)
        for i in range(count):
            age = i/(count-1)
            a = phase + i*2.39996 + vary(-.12, .12)
            pitch = 1.41 - age**1.25*2.25 + vary(-.11, .11)
            p = axis(1-age*.063)
            size = vary(.95, 1.16) * (.8 + .2*sin(age*pi))
            if hero:
                size *= .965 - .19*max(0, sin(a))
            fan(p, a, pitch, size, age, 22 if hero else (10 if far else 16))

    def drape(p, a, count):
        # Loose curtains attached along a limb. Keep the longest tangles
        # near the centre and leave light between the trailing fibres.
        length = vary(.68, 1.72)
        for j in range(count):
            u = (j+.5)/count - .5
            q = offset(p, a, 0, .048, u*.32)
            h = length*vary(.56, 1.1)*(1-u*u*1.6)
            angle = a + j*2.4
            w = vary(.017, .046)
            edge = offset(q, angle, w)
            for n in range(1, 5):
                next_p = offset(q, a, vary(-.017, .078), -h*.25, vary(-.064, .064))
                if n < 4:
                    far = offset(next_p, angle + .29*n, w*(1 - n*.15))
                    b.face(moss, [q, edge, far, next_p])
                    q, edge = next_p, far
                else:
                    b.face(moss, [q, edge, next_p])

    def spray(p, r, bright, far):
        # Irregular sprays nest in one another. Ragged leaf tips break up
        # the edges while the dark skirt screens the inner twigs.
        shade = 1 if bright else 0
        phase = vary(0, tau)
        base = offset(p, phase, 0, -r*.37)
        peak = offset(p, phase, r*.21, r*vary(.51, .83))
        count = 8 if far else 11
        rim, shoulder = [], []
        for j in range(count):
            a = phase+tau*j/count
            rim.append(offset(p, a, vary(.67, 1.13)*r, vary(-.23, .10)*r))
            shoulder.append(offset(p, a+.16, vary(.51, .8)*r, vary(.21, .57)*r))
        for j in range(count):
            top = oak[pick((1, 2, 2, 3)) if bright else pick((1, 1, 2))]
            b.face(oak[shade], [base, rim[j], rim[j-1]])
            b.face(oak[shade+pick((0, 1))], [rim[j-1], rim[j], shoulder[j], shoulder[j-1]])
            b.face(top, [shoulder[j-1], shoulder[j], peak])
            for k in range(2 if far else 4):
                a = phase + tau*j/count + vary(-.49, .49)
                start = shoulder[j] if k % 2 else rim[j]
                angle = a + vary(-.96, .96)
                span = r*vary(.2, .47)
                pitch = vary(-.92, .91)
                mid = offset(start, angle, span*.46, span*(.2 + .44*pitch))
                tip = offset(start, angle, span, span*pitch)
                width = span*vary(.19, .42)
                b.face(top, [start, offset(mid, angle, 0, width*.36, -width), tip])
                b.face(oak[shade+1], [start, tip, offset(mid, angle, 0, 0, width)])
                if not far:
                    for u in (-1, 0, 1):
                        bearing = angle + u*.95
                        size = .12 + .075*sin(angle*3+k+u)**2
                        end = offset(tip, bearing, size, size*(.56*pitch-.26*u))
                        joint = offset(tip, bearing, size*.45, size*(.27*pitch-.13*u+.18))
                        b.face(top, [tip, offset(joint, bearing, 0, 0, -.21*size), end])
                        b.face(oak[shade+1], [tip, end, offset(joint, bearing, 0, -.03, .21*size)])

    def live_oak(x, y, scale, far=False):
        base = (x, y, .12 if far else .15)
        phase = vary(0, tau)
        # Fluted buttresses blend into a short, twisting bole.
        bole = 3.31*scale + (0 if far else .52)
        joint = offset(base, phase, .34, bole)
        last = None
        for t, r in [(0,.54), (.16,.44), (.68,.33), (1,.42)]:
            ring = []
            for j in range(16):
                a = tau*j/16
                radius = r*(1 + .105*cos(7*a+phase) - .052*sin(a*3))
                ring.append(offset(offset(base, phase, .34*t*t, bole*t), a+.25*t, radius))
            if last:
                for j in range(16):
                    b.face(bark[j%3], [last[j-1], last[j], ring[j], ring[j-1]])
            last = ring
        for j in range(7):
            a = phase + j*2.4
            # Strong spreading elbows, a slight sag and upturned ends.
            def point(distance, height, side=0):
                return offset(joint, a, distance*scale, height*scale, side*scale)
            d = vary(3.78, 5.54)
            lift = vary(2.46, 3.56)
            elbow = point(1.34, lift*.51, vary(-.54,.54))
            fork = point(d*.55, lift*.73, vary(-.42,.42))
            b.rod(bark[1], point(0, -.21), elbow, .265, 8, .192)
            b.rod(bark[1], elbow, fork, .21, 7, .145)
            if j % 2 or not far:
                drape(elbow, a, 4 if far else 8)
            for side in (-1, 1):
                knee = point(d*.81, lift*.71 + vary(-.24, .49), side*.74)
                twig = point(d, lift, side*vary(.68, 1.52))
                b.rod(bark[1], fork, knee, .14, 6, .092)
                b.rod(bark[2], knee, twig, .096, 5, .032)
                spray(twig, vary(1.15,1.59)*scale, False, far)
                end = point(d*.8, lift + vary(.96, 2.47), side*1.18)
                b.rod(bark[1], knee, end, .089, 5, .027)
                spray(end, vary(1.55,2.05)*scale, True, far)
                if side < 0 and not far:
                    drape(knee, a, 6)
            high = point(1.86, lift + vary(2.17, 3.38))
            b.rod(bark[1], elbow, high, .145, 6, .056)
            spray(high, vary(1.92, 2.46)*scale, True, far)
            if not far:
                spray(point(2.98, lift+.68), 1.46*scale, False, far)
        spray(offset(joint, phase, .42, scale*6.31), 2.15*scale, True, far)

    def bed(x, y):
        center = (x, y, .24)
        rim = [(x+3.44*cos(i*tau/20), y+1.46*sin(i*tau/20), .136) for i in range(20)]
        for i in range(20):
            b.face(soil, [center, rim[i-1], rim[i]])
        for side in (-1, 1):
            for i in range(3):
                b.ball(shell, (x+side*vary(1.45, 2.52), y+side*vary(.74, .96), .18),
                       (vary(.15,.34), .17, vary(.09,.23)), segments=6)
        for i in range(3):
            p = (x + (i-1)*1.87, y+vary(-.26,.26), .125)
            for j in range(10):
                fan(p, j*2.4+i, 1.24-j*.124, vary(.42,.61), j*.08, 9)
        for i in range(16):
            p = (x+(i-7.5)*.36, y+(-1)**i*vary(.53,.86), .125)
            size = vary(.56, .97)
            for j in range(22):
                a = j*2.4 + i
                reach = size*vary(.29, .85)
                height = size*vary(.41, .93)
                tip = offset(p, a, reach, height*(1-.58*reach))
                knee = offset(p, a, reach*.49, height)
                w = vary(.021, .066)
                left, right = offset(knee, a, 0, -.02, -w), offset(knee, a, 0, .02, w)
                b.face(pick(palm[2:5]), [p, left, right])
                b.face(pick(palm[3:]), [left, tip, right])

    for x, h, lean in [(1, 6.85, .38), (20, 7.44, -.45), (39, 6.58, .57),
                       (66.15, 7.32, .16), (77, 7.08, -.46)]:
        grate(x, -2.3)
        sabal(x, -2.3, h, lean, hero=True)
    # Broad crowns belong in the planting strip behind the sidewalk.
    # Keep both the guideway clearance and the south shop windows free.
    for x in (-26, 10.6, 48.6, 67.6, 86.6):
        if x in (-26, 10.6, 67.6):
            b.rod(soil, (x,-26.65,.118), (x,-26.65,.155), 1.08, 24)
            live_oak(x, -26.65, .75*vary(1, 1.11))
        else:
            grate(x, -23)
            sabal(x, -23, vary(8, 10), vary(-.56, .68))
    for x in (-18, -3, 15, 32, 47, 61, 81, 97):
        bed(x, -28 + vary(-.36, .36))
    for x in (-55,-47,-6,24,78,89,104):
        live_oak(x, vary(-54, -49), vary(1.03, 1.32), far=True)
    for x in (-36, -8, 2, 24, 29, 70, 80, 94, 107):
        sabal(x, -24 if x < -22 or x > 95 else vary(-31.25,-30.5), vary(8, 13), vary(-1, 1), far=True)
