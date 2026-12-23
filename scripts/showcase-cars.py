"""Original Acosta traffic. Run with Blender --background --factory-startup --python scripts/showcase-cars.py"""
import bpy
from math import cos, sin, pi, sqrt
from mathutils import Vector
from pathlib import Path

if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError('Use a fresh headless Blender session')
bpy.ops.wm.read_factory_settings(use_empty=True)
root = Path(__file__).resolve().parents[1]

# Dimensions from 2025 Accord (Honda Info Center), 2024 Mustang (Ford Media),
# 2024 RAV4 (Toyota Owners) and 2024 F-150 SuperCrew (Ford Pro). All surfaces
# are drawn here. Track is averaged across the axles for the instanced tyres.
# https://www.hondainfocenter.com/2026/accord/feature-guide/specifications/
# https://media.ford.com/content/dam/fordmedia/North%20America/US/2022/09/14/2024-mustang-technical-specifications.pdf
# https://www.toyota.com/owners/warranty-owners-manuals/digital/article/rav4/2024/om42f42u/ch08se010401/
# https://content.fordpro.com/content/dam/fordpro/us/en-us/pdf/showroom/trucks/f-150/2024/2024_Ford_F-150_Tech_Specs.pdf
# Length, width, height, half-wheelbase, tyre radius, half-track, length
# in front of origin, belt, roof corners (rear screen, C, A, cowl), sill.
vehicles = {
    'Sedan': (4.97, 1.862, 1.45, 1.415, .343, .805, 2.39, .915, (-2.145, -.912, .186, 1.193), .138),
    'Sport': (4.81, 1.915, 1.397, 1.36, .342, .814, 2.345, .913, (-1.966, -.885, .056, .945), .128),
    'Utility': (4.60, 1.855, 1.701, 1.345, .365, .81, 2.255, 1.049, (-2.064, -1.642, .411, 1.218), .205),
    'Pickup': (5.885, 2.03, 1.96, 1.847, .407, .878, 2.803, 1.298, (-1.128, -1.024, .695, 1.36), .269),
}

ink, rubber, grille, steel, alloy = 0x0D1117, 0x202328, 0x15181F, 0x67737E, 0xE2E4E7
glass_tint, lens, red, white, amber = 0x18263C, 0x243142, 0xFF1C11, 0xFFFDF1, 0xFF8B14
body, tail = 0xFFFFFF, 0x92131C
sides = (-1, 1)
parts = {}


def pairs(values):
    return zip(values, values[1:])


def lerp(a, b, u):
    return a + (b-a)*u


# The game faces +X, with Y up. Convert to Blender's Z up here and let
# glTF export restore the original axes, including hand-picked face normals.
def face(part, points, tint, normal):
    vertices, faces, colors = parts.setdefault(part, ({}, [], []))
    ids = []
    for x, y, z in points:
        key = round(x, 5), round(-z, 5), round(y, 5)
        i = vertices.setdefault(key, len(vertices))
        if i not in ids:
            ids.append(i)
    if len(ids) < 3:
        return
    a, b, c = map(Vector, points[:3])
    n = (b-a).cross(c-a)
    if n.length < 1e-9:
        n = (c-a).cross(Vector(points[-1])-a)
    faces.append(ids[::-1] if n.dot(Vector(normal)) < 0 else ids)
    colors.append(tint)


def join(part, a, b, tint, normal):
    for (p, q), (r, s) in zip(pairs(a), pairs(b)):
        face(part, [p, q, s, r], tint, normal)


def oval(part, x, y, z, length, height, width, color, tilt=0):
    def row(a):
        return [(x+length*cos(a)*cos(j*pi/5), y+height*sin(a)+tilt*cos(a)*sin(j*pi/5), z+width*cos(a)*sin(j*pi/5)) for j in range(11)]
    for i in range(-2, 2):
        for (p, q), (r, s) in zip(pairs(row(i*pi/4)), pairs(row((i+1)*pi/4))):
            face(part, [p, q, s, r], color, Vector(p)+Vector(s)-2*Vector((x, y, z)))


def box(part, x, y, z, w, h, d, color):
    center = Vector((x, y, z))
    axes = [Vector((w/2, 0, 0)), Vector((0, h/2, 0)), Vector((0, 0, d/2))]
    for i, n in enumerate(axes):
        a, b = axes[i-1], axes[i-2]
        for side in sides:
            p = center + n*side
            face(part, [p+a+b, p-a+b, p-a-b, p+a-b], color, n*side)


def tag(trim, x, y, number):
    # Recessed Florida-style rear plate. Draw the letters as narrow strips
    # on the tag, sharing the vehicle atlas-free vertex colours.
    def rectangle(u, v, w, h, color, depth):
        face(trim, [(x-depth, y+v+dy, u+dz)
             for dy, dz in [(0, 0), (0, w), (h, w), (h, 0)]], color, (-1, 0, 0))

    box(trim, x, y, 0, .012, .17, .338, rubber)
    rectangle(-.153, -.076, .306, .152, 0xECEBDF, .007)
    rectangle(-.132, -.065, .264, .012, 0x7CBA91, .008)
    rectangle(-.063, .048, .126, .01, 0x447E5D, .008)
    rectangle(-.014, -.018, .028, .032, 0xED8834, .008)
    rectangle(.002, .015, .022, .009, 0x48864C, .008)
    rectangle(-.14, .044, .026, .021, 0xFFD25A, .008)
    strokes = [(0, .058, .031, .008), (.023, .03, .008, .034), (.023, 0, .008, .033),
               (0, 0, .031, .008), (0, 0, .008, .033), (0, .03, .008, .034), (0, .029, .031, .008)]
    for i, digit in enumerate(number):
        for index in ['012345', '12', '01643', '01623', '5612', '05623', '056234', '012', '0123456', '012356'][int(digit)]:
            u, v, a, b = strokes[int(index)]
            rectangle([.106, .066, .026, -.057, -.097, -.137][i]+u, v-.03, a, b, 0x235642, .009)


def vehicle(kind, length, width, height, axle, radius, track, front, belt, cabin, base):
    paint, trim, glass = (kind+name for name in ['Paint', 'Trim', 'Glass'])
    truck, utility, sport = kind == 'Pickup', kind == 'Utility', kind == 'Sport'
    tall = truck or utility
    rear, rear_post, front_post, shield = cabin
    nose = .108 if truck else .209
    tail_depth = .074 if truck else .139
    left = front-length+tail_depth
    right = front-nose
    arch = radius+(.084 if truck else .058 if utility else .038)
    roll = .106 if tall else .129

    def waist(x):
        f = max(x/right, 0)
        b = max(x/left, 0)
        muscle = .055*sin(pi*b)**4 if sport else 0
        if truck:
            return belt + .021*b - .043*f*f + .018*f**6
        return belt + muscle + (.075 if utility else .052)*b - .048*f - (.067 if utility else .10)*f**6

    def beam(x):
        t = max(x/right, x/left)
        haunch = sin(pi*min(1, abs(x)/axle*.5))**4
        return width/2 - (.033 if truck else .085)*t**9 - (.016 if tall else .034)*(1-haunch)

    def bottom(x):
        dx = abs(abs(x)-axle)
        if dx > arch+.0001:
            return base
        # Squared outer corners on the crossover cladding.
        n = 2.72 if utility else 2
        return radius + max(0, arch**n-dx**n)**(1/n)

    def skirt(x):
        """Folded rocker, negative lower door, crease, crown, hood return."""
        w = beam(x)
        lo, hi = bottom(x), waist(x)
        # The raised lip follows the tyre. Keep the belt crease at a fixed
        # height across both fenders instead of distorting it over the arch.
        arch_flare = max(0, 1-(abs(abs(x)-axle)/(arch+.237))**4)
        def contour(k, inset):
            direct = lerp(base, hi, k)
            over_arch = lerp(lo+.013, hi, k*.79)
            y = max(direct, over_arch)
            return y, w+inset*(1-.82*arch_flare)
        return [
            (lo, w-.064), (lo+.011, w-.013), contour(.115, -.009),
            contour(.177, -.022), contour(.44, -.031),
            contour(.69, -.01), contour(.793, .002),
            contour(.827, -.001), contour(.918, -.013),
            contour(.976, -.035), (hi, w-.072), (hi+.008, w-roll),
        ]

    def crown(x, u):
        ridge = .017*max(0, 1-abs(u-.72)*5) if x >= shield else 0
        return x, waist(x)+.008+(.037 if tall else .047)*(1-u*u)+ridge, (beam(x)-roll)*u

    # Sample every arch right to its edges. A pair of closely spaced cuts
    # forms the near-vertical return into each wheel well.
    cuts = [left, left+.048, left+.154, right-.164, right-.054, right, rear, shield]
    if truck:
        cuts += [left+.077, rear-.052]
    for a in (-axle, axle):
        cuts += [a-arch*cos(i*pi/16) for i in range(17)]
        cuts += [a+side*(arch+.009) for side in sides]
    cuts += [i*.236 for i in range(-6, 7) if abs(i*.236) < axle-arch-.075]
    cuts = sorted(set(cuts))

    for side in sides:
        for x, u in pairs(cuts):
            p = [(x, h, side*w) for h, w in skirt(x)]
            q = [(u, h, side*w) for h, w in skirt(u)]
            for j in range(len(p)-1):
                black = j == 0 or (tall and j == 1)
                face(trim if black else paint, [p[j], p[j+1], q[j+1], q[j]],
                     rubber if black else body, (0, .75 if j >= 8 else 0, side))
            # Dark wheel wells, sill undersides, and shaped mudguard moulding.
            face(trim, [p[0], q[0], (u, q[0][1], .58*side), (x, p[0][1], .58*side)], ink, (0, -1, 0))
            if abs(abs((x+u)/2)-axle) < arch+.005:
                def lip(a):
                    angle = (abs(a)-axle)/arch * (1 if a > 0 else -1)
                    lift = (.06 if tall else .021)*sqrt(max(0, 1-angle*angle))
                    shift = angle*(.055 if tall else .022)
                    return [(a, bottom(a)+.009, side*(beam(a)-.008)),
                            (a+shift*.25, bottom(a)+lift*.23+.011, side*(beam(a)+.022)),
                            (a+shift, bottom(a)+lift+.012, side*(beam(a)+.008))]
                join(trim if tall else paint, lip(x), lip(u), rubber if tall else body, (0, 0, side))
            if u <= rear or x >= shield:
                # Leave a true recess between the truck's box rails.
                bed = truck and x >= left+.077 and u <= rear-.052
                positions = ([.914, 1] if bed else [0, .27, .46, .62, .72, .84, .916, .954, .979, 1])
                def lid(a):
                    return [(s, y, z*side) for s, y, z in (crown(a, i) for i in positions)]
                join(paint, lid(x), lid(u), body, (0, 1, 0))
                if bed:
                    def inner(a):
                        s, y, z = crown(a, .914)
                        return [(s, y+.016, z*side), (s, .841, z*side), (s, .841, 0)]
                    join(trim, inner(x), inner(u), rubber, (0, .1, -side))

        # Underbody fills the shadowed area seen through the gaps in the arches.
        face(trim, [(a, b, side*.58) for a, b in [(left, base), (right, base),
             (right, .7), (left, .7)]], ink, (0, 0, side))
        if truck:
            box(trim, 0, .289, side*1.014, 2.48, .066, .121, rubber)
            box(trim, 0, .289, side*1.076, 2.46, .029, .01, alloy)
            box(trim, -2.061, 1.343, side*.879, 1.873, .028, .087, rubber)
            box(trim, -1.847, .897, side*.741, .843, .116, .163, rubber)
            for (y0, w0), (y1, w1) in pairs(skirt(-1.16)):
                join(trim, [(x, y0, (w0+.005)*side) for x in [-1.17, -1.157]],
                     [(x, y1, (w1+.005)*side) for x in [-1.17, -1.157]], ink, (0, 0, side))
            if side > 0:
                for x in [left+.077, rear-.052]:
                    box(trim, x, 1.078, 0, .038, .478, 1.632, rubber)
            for i in range(11):
                box(trim, -2.064, .852, side*(i+.5)*.061, 1.735, .015, .021, 0x33373D)

        # The greenhouse tapers to a crowned roof. Side glass has a distinct
        # tumblehome, a curved bottom edge and a nearly vertical B-pillar.
        def window(u, t):
            lo = lerp(rear, rear_post, t**1.21)
            hi = lerp(shield, front_post, t**1.24)
            x = lerp(lo, hi, u)
            y = lerp(waist(x)+.008, height-.112+.048*sin(pi*u), t)
            z = beam(x)-roll - (.095 if truck else .126 if utility else .143)*t**1.62
            return x, y, side*z

        post = .403 if sport else .493 if truck else .513
        cpost = .226 if truck else .145 if utility else .151
        us = [0, .039, cpost, .202 if utility else .247, .277, .325, post-.022,
              post+.022, .69, .852, .932, .962, 1]
        ts = [0, .036, .27, .54, .765, .891, .939, 1]
        for u, v in pairs(us):
            for t, q in pairs(ts):
                pillar = u < cpost or u >= .962 or t >= .939
                black = abs(u-(post-.022)) < .001 or t >= .891 or u >= .932
                black |= utility and .277 <= u < .325
                if truck and .039 <= u < cpost:
                    pillar = t >= .939
                if t < .036 and not pillar:
                    part, tint = trim, rubber if truck or sport else alloy
                elif pillar:
                    part, tint = paint, body
                elif black:
                    part, tint = trim, ink
                else:
                    part, tint = glass, glass_tint
                join(part, [window(u, t), window(v, t)], [window(u, q), window(v, q)], tint, (0, .1, side))

        # Door shut lines follow the actual side-panel facets.
        doors = [post, .943] if sport else ([.025, post, .931] if truck else [.275, post, .931])
        for u in doors:
            x = window(u, 0)[0]
            patch = []
            for j, (y, w) in enumerate(skirt(x)[1:11]):
                xp = x+(.031 if j < 6 else .012)*(1-j/9)
                patch.append([(xp, y, side*(w+.004)), (xp+.007, y, side*(w+.004))])
            for a, b in pairs(patch):
                join(trim, a, b, ink, (0, 0, side))
            if u < .9:
                x += .217
                oval(trim, x, waist(x)-.113, side*(beam(x)-.006), .093, .023, .021, ink)
                oval(paint if not truck else trim, x, waist(x)-.106, side*(beam(x)+.006), .087, .016, .014,
                     body if not truck else alloy)

        x = shield-.244
        z = side*(width/2+.092)
        h = waist(x)+.121
        oval(trim, x, h-.057, z-.13*side, .057, .039, .185, ink, .058*side)
        oval(trim, x, h, z, .09, .081 if truck else .067, .138, rubber)
        oval(paint, x+.021, h+.03, z, .083, .055, .141, body)
        oval(trim, x-.08, h, z, .012, .051, .111, steel)
        if utility:
            for u in [.051, .46, .918]:
                px = lerp(rear_post, front_post, u)
                oval(trim, px, height-.055, .546*side, .12, .081, .039, rubber)
            box(trim, -.614, height+.016, .545*side, 1.819, .037, .044, rubber)
            box(trim, -.614, height+.035, .546*side, 1.823, .026, .044, alloy)
            if side > 0:
                box(paint, rear_post+.011, height-.061, 0, .225, .057, 1.352, body)
                box(trim, rear_post-.104, height-.06, 0, .013, .024, .469, red)

        # Curved front and rear screens. They meet the roof and deck at the
        # same elevations along their full width, including centre line.
        def roof(u, k):
            x, y, z = window(u, 1)
            return x, y+.064*(1-k*k), z*k

        for end in sides:
            u = 1 if end == 1 else 0
            def screen(t, k):
                x, y, z = window(u, t)
                d = 1-k*k
                rise = lerp(crown(x, k)[1]-waist(x)-.008, .064*d, t)
                reach = .025 if truck and end < 0 else .153
                return x+end*reach*d*sin(pi*t), y+rise, z*k
            for t, q in pairs(ts):
                for k, v in pairs([0, .215, .429, .62, .773, .895, .947, 1]):
                    part = paint if k >= .947 else trim if t == 0 or t >= .939 or k >= .895 else glass
                    tint = body if part == paint else ink if part == trim else glass_tint
                    join(part, [screen(t, k), screen(t, v)], [screen(q, k), screen(q, v)], tint, (end, .48, 0))
            if end == 1:
                # Parked wiper arms follow the curvature of the laminated glass.
                def blade(u, v):
                    px, py, pz = screen(.069+.038*u*side+v, u)
                    return px+.016, py+.009, pz
                for k, r in pairs([.014, .22, .39, .577, .723, .858]):
                    join(trim, [blade(k, v) for v in [0, .023]], [blade(r, v) for v in [0, .023]],
                         rubber, (1, 1, 0))
                pivot = screen(.022, .65 if side < 0 else .15)
                fastener = (pivot[0]+.032, pivot[1]+.021, pivot[2])
                join(trim, [pivot, fastener], [blade(.45, v) for v in [.002, .025]], ink, (1, 1, 0))
        for u, v in pairs(us):
            for k, b in pairs([0, .43, .692, .863, .965, 1]):
                sunroof = not truck and not sport and k < .692 and .277 <= u < .852
                part, tint = (glass, glass_tint) if sunroof else (paint, body)
                join(part, [roof(u, k), roof(u, b)], [roof(v, k), roof(v, b)], tint, (0, 1, side*.1))

    for end in sides:
        x, depth = (left, tail_depth) if end < 0 else (right, nose)
        outer = skirt(x)
        # Parametric bumper fascia. Outer boundary uses every body seam,
        # top boundary uses the same hood camber as the sheet metal.
        def fascia(u, v, offset=0):
            dist = abs(u)
            i = min(10, max(0, int(v*11)))
            k = v*11-i
            y, w = [lerp(a, b, k) for a, b in zip(outer[i], outer[i+1])]
            rise = (crown(x, dist)[1]-waist(x)-.008)*v
            # Ease the last few centimetres of the hood around the nose.
            reach = (1-dist**(6 if truck else 4))*(depth-.038*(1-v)**3-.064*v**7)
            rise -= .016*(1-dist**2)*v**5
            return x+end*(reach+offset), y+rise, w*u

        for side in sides:
            positions = [0, .27, .46, .62, .72, .84, .916, .954, .979, 1]
            for i in range(11):
                join(paint, [fascia(k*side, i/11) for k in positions],
                     [fascia(k*side, (i+1)/11) for k in positions], body, (end, 0, 0))
            for v in [0, 1]:
                edge = [fascia(k*side, v) for k in positions]
                if v:
                    seam = [(x, y, z*side) for _, y, z in (crown(x, k) for k in positions)]
                    join(paint, edge, seam, body, (0, 1, 0))
                else:
                    join(trim, edge, [(x, y, z) for _, y, z in edge], rubber, (0, -1, 0))

        # Shape panels in metres, mapping them to the curved front or rear
        # face. A strip may slope, narrow or flare at its outboard edge.
        def locate(u, y, offset):
            y -= .035*(1-u*u)
            j = 0
            while j < 10 and outer[j+1][0] < y:
                j += 1
            v = (j+(y-outer[j][0])/(outer[j+1][0]-outer[j][0]))/11
            return fascia(u, min(1, max(0, v)), offset*.65)

        def stripe(a, b, low, high, color, offset=.015, slope=0, count=6):
            def row(i):
                t = i/count
                return [locate(lerp(a, b, t), y+slope*t, offset) for y in (low, high)]
            for i in range(count):
                join(trim, row(i), row(i+1), color, (end, 0, 0))

        def grille_shape(levels, color, offset):
            for (y, u), (h, r) in pairs(levels):
                for side in sides:
                    join(trim, [locate(side*u*j/6, y, offset) for j in range(7)],
                         [locate(side*r*j/6, h, offset) for j in range(7)], color, (end, 0, 0))

        if end == 1:
            if truck:
                grille_shape([(.504, .58), (.558, .665), (1.055, .652), (1.102, .58)], alloy, .022)
                grille_shape([(.531, .565), (.581, .629), (1.036, .622), (1.071, .57)], ink, .043)
                for j in range(8):
                    stripe(-.608, .608, .586+j*.059, .599+j*.059, steel, .061)
                stripe(-.952, .952, .798, .877, alloy, .074, count=14)
                stripe(-.938, .938, .83, .848, steel, .08, count=14)
                stripe(-.935, .935, .375, .507, alloy, .04, count=14)
                stripe(-.708, .708, .319, .469, ink, .058)
                oval(trim, front+.043, .826, 0, .027, .064, .137, alloy)
                oval(trim, front+.054, .826, 0, .031, .054, .121, 0x1C3B68)
                for s in sides:
                    stripe(.647*s, .989*s, .552, 1.095, ink, .025)
                    stripe(.674*s, .963*s, .594, 1.059, lens, .045)
                    stripe(.653*s, .97*s, 1.057, 1.085, white, .058)
                    stripe(.936*s, .972*s, .564, 1.058, white, .068, count=2)
                    stripe(.653*s, .958*s, .564, .6, white, .069)
                    stripe(.695*s, .91*s, .683, .758, alloy, .061)
                    stripe(.695*s, .91*s, .922, .989, white, .063)
                    stripe(.971*s, .998*s, .87, 1.001, amber, .066, count=2)
                    stripe(.75*s, .931*s, .396, .478, lens, .053)
                    stripe(.766*s, .901*s, .406, .44, white, .06)
            else:
                if sport:
                    grille_shape([(.39, .424), (.438, .528), (.639, .619), (.702, .46)], rubber, .021)
                    grille_shape([(.42, .407), (.471, .503), (.654, .573), (.689, .45)], ink, .036)
                    stripe(-.88, .88, .147, .195, ink, .032, count=14)
                    grille_shape([(.201, .582), (.34, .424)], ink, .026)
                    for s in sides:
                        stripe(.634*s, .94*s, .216, .421, ink, .028, .066)
                        box(trim, 1.555, .927, .264*s, .184, .022, .223, ink)
                        for vent_x in [1.49, 1.55, 1.61]:
                            box(trim, vent_x, .94, .264*s, .012, .006, .209, steel)
                elif utility:
                    grille_shape([(.424, .548), (.479, .685), (.792, .415)], rubber, .023)
                    grille_shape([(.46, .545), (.509, .632), (.768, .398)], ink, .036)
                    stripe(-.683, .683, .792, .836, ink, .036)
                    stripe(-.917, .917, .247, .395, rubber, .029, count=14)
                    stripe(-.5, .5, .236, .295, alloy, .054)
                    stripe(-.471, .471, .302, .381, ink, .05)
                    for s in sides:
                        stripe(.713*s, .936*s, .39, .54, ink, .034, .084)
                        stripe(.768*s, .88*s, .457, .486, white, .054, .033)
                else:
                    grille_shape([(.412, .48), (.52, .567), (.721, .476)], ink, .022)
                    stripe(-.907, .907, .167, .222, ink, .028, count=14)
                    grille_shape([(.212, .694), (.329, .618)], ink, .022)
                    for s in sides:
                        stripe(.662*s, .924*s, .214, .265, steel, .033, .043)
                for j in range(4):
                    y = .49+j*.055
                    stripe(-.46, .46, y, y+.009, 0x32383C, .047)
                y = .538 if sport else .814 if utility else .581
                oval(trim, front+.027, y, 0, .019, .047, .069, alloy)
                oval(trim, front+.041, y, 0, .012, .034, .051, ink)
                for s in sides:
                    y = .552 if sport else .718 if utility else .557
                    slope = .057 if sport else .084
                    inner = .583 if sport else .476 if utility else .517
                    stripe(inner*s, .988*s, y, y+.114, ink, .019, slope)
                    stripe(inner*s, .958*s, y+.017, y+.092, lens, .032, slope)
                    for j in range(3):
                        u = inner+.038+j*.115
                        h = y+.036+.018*j
                        stripe(u*s, (u+.083)*s, h, h+.039, white if sport else alloy, .044, .012, 2)
                    stripe(inner*s, .962*s, y+.09, y+.111, white, .038, slope)
                    stripe(.949*s, .988*s, y+slope+.011, y+slope+.084, amber, .042, 0, 2)
        else:
            # Rear diffuser, number plate, outer clusters and brake lamps.
            stripe(-.927, .927, base+.034, base+(.184 if tall else .115), rubber, .033, count=14)
            py = .458 if truck else .589 if utility else .387
            stripe(-.242, .242, py-.119, py+.125, ink, .033)
            tag(trim, left-tail_depth-.051, py, ['904102', '322017', '904213', '322025'][list(vehicles).index(kind)])
            for s in sides:
                stripe(.64*s, .82*s, base+.074, base+.097, red, .058)
                for i in [.37, .61, .87]:
                    stripe(i*s, (i+.022)*s, base+.122, base+.143, ink, .065, count=1)
            if truck:
                stripe(-.167, .167, 1.107, 1.206, ink, .051)
                stripe(-.121, .121, 1.16, 1.188, steel, .063)
                stripe(-.744, .744, .55, .571, ink, .051, count=10)
                stripe(-.701, .701, .586, .599, 0x821E20, .042, count=10)
                stripe(-.792, .792, 1.276, 1.32, rubber, .049, count=14)
                stripe(-.734, .734, 1.223, 1.237, 0x74191C, .036, count=14)
                # Stepped chrome bumper ends with rubber tread, lamp
                # reflectors, receiver hitch and split tailgate seams.
                box(trim, left-tail_depth-.021, .259, 0, .109, .082, .112, rubber)
                box(trim, left-tail_depth-.079, .259, 0, .01, .061, .071, ink)
                for s in sides:
                    stripe(.204*s,.971*s,.353,.492,alloy,.064,count=12)
                    stripe(.204*s,.969*s,.497,.524,rubber,.066,count=12)
                    stripe(.219*s,.834*s,.372,.397,steel,.086,count=10)
                    stripe(.718*s,.734*s,.546,1.28,ink,.052)
                    stripe(.743*s,.973*s,.601,1.248,ink,.026)
                    stripe(.733*s, .997*s, .668, 1.233, tail, .028)
                    stripe(.768*s, .951*s, .805, .992, alloy, .041)
                    stripe(.78*s, .911*s, .681, .737, red, .042)
                    stripe(.899*s, .958*s, .724, 1.191, red, .047)
                    stripe(.777*s,.895*s,1.133,1.171,red,.046)
                    for j in range(3):
                        stripe(.769*s,.889*s,.82+.041*j,.834+.041*j,steel,.056)
            elif sport:
                stripe(-.954, .954, .561, .867, ink, .036, count=16)
                for s in sides:
                    for k in range(3):
                        u = .452+k*.169
                        stripe(s*u, s*(u+.109), .603, .83, red, .065, -.014)
                    for u in [.591, .714]:
                        oval(trim, left-tail_depth, .224, s*u, .078, .061, .061, alloy)
                        oval(trim, left-tail_depth-.03, .224, s*u, .068, .047, .047, ink)
                box(paint, left+.013, .997, 0, .111, .039, 1.399, body)
            else:
                h = .939 if utility else .731
                stripe(-.812, .812, h+.064, h+.114, rubber if utility else tail, .028, count=12)
                for s in sides:
                    stripe(.37*s, .985*s, h-.018, h+.113, tail, .034, .041)
                    stripe(.431*s, .976*s, h+.077, h+.099, red, .05, .024)
                    stripe(.529*s, .844*s, h+.024, h+.063, alloy, .048, .022)
                    stripe(.661*s, .873*s, base+.097, base+.123, tail, .042)
            y = .899 if truck else .718 if sport else .852 if utility else .669
            oval(trim, left-tail_depth-.017, y, 0, .016, .048, .075, alloy)
            oval(trim, left-tail_depth-.027, y, 0, .015, .038, .059, ink)
        for s in sides:
            # Wrap the lamp over the front and rear quarter panels.
            def marker(t, v):
                offset = (.213 if end==1 else .297)*t
                a = x-end*offset
                profile = skirt(a)
                h = (1.029 if truck else .853 if utility else .705) if end == 1 else (
                    1.121 if truck else 1.009 if utility else .826)
                y = h + .034*t - (.055 if end == 1 else .119)*(1-.82*t)*v
                j = next(k for k in range(11) if profile[k+1][0]>=y)
                k = (y-profile[j][0])/(profile[j+1][0]-profile[j][0])
                w = lerp(profile[j][1], profile[j+1][1], k)
                return a, y, s*(w+.009)
            for t, u in pairs([0, .16, .34, .52, .69, .84, 1]):
                join(trim, [marker(t,v) for v in [0,1]], [marker(u,v) for v in [0,1]],
                     amber if end==1 else tail, (0, 0, s))


def wheel():
    """Unit rolling radius. Rounded shoulder, tyre beads, recessed brake
    disc and a five-pair split-spoke alloy with an exposed hub."""
    segments = 30
    def ring(r, z):
        return [(r*cos(i*2*pi/segments), r*sin(i*2*pi/segments), z) for i in range(segments+1)]
    profile = [
        (0, -.307, ink), (.918, -.307, ink), (.978, -.278, rubber),
        (1, -.192, ink), (1, .198, rubber), (.978, .278, rubber),
        (.929, .323, 0x191B1D), (.819, .335, rubber), (.736, .332, ink),
        (.706, .329, steel), (.69, .336, alloy), (.651, .336, steel),
        (.651, .192, ink), (.565, .192, 0x494D52), (0, .192, rubber),
    ]
    for (ra, za, tint), (rb, zb, _) in pairs(profile):
        for i, ((p, q), (r, s)) in enumerate(zip(pairs(ring(ra, za)), pairs(ring(rb, zb)))):
            a = (i+.5)*2*pi/segments
            face('Wheel', [p, q, s, r], tint, (cos(a)*(zb-za), sin(a)*(zb-za), ra-rb))
    for i in range(5):
        angle = i*2*pi/5
        for side in sides:
            face('Wheel', [(r*cos(angle+d*side), r*sin(angle+d*side), z)
                           for r, d, z in [(.164, -.14, .367), (.684, .144, .343),
                                           (.684, .262, .346), (.164, .4, .371)]], alloy, (0, 0, 1))
    for a, b, tint in [((.237, .261), (.192, .373), steel),
                       ((.192, .373), (.121, .379), alloy), ((.121, .379), (0, .379), ink)]:
        join('Wheel', ring(*a), ring(*b), tint, (0, 0, 1))


for name, config in vehicles.items():
    vehicle(name, *config)
wheel()
for name, (vertices, indices, colors) in parts.items():
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(list(vertices), [], indices)
    geo.update()
    if geo.validate():
        raise ValueError(f'Invalid faces in {name}')
    paint = geo.color_attributes.new(name='Finish', type='BYTE_COLOR', domain='CORNER')
    for poly, tint in zip(geo.polygons, colors):
        rgba = tuple(((tint >> s) & 255)/255 for s in (16, 8, 0))+(1.,)
        for i in poly.loop_indices:
            paint.data[i].color_srgb = rgba
        poly.use_smooth = True
    # Prevent smoothing from rolling sharp shut lines into adjacent panels.
    geo.set_sharp_from_angle(angle=.85)
    material = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):
        material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    attr = material.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Finish'
    material.node_tree.links.new(attr.outputs['Color'], shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = .13 if name.endswith('Glass') else .29
    geo.materials.append(material)
    obj = bpy.data.objects.new(name, geo)
    if name.endswith('Paint'):
        for key, value in zip(('length', 'width', 'height', 'axle', 'radius', 'track',
                               'front', 'belt', 'cabin', 'base'), vehicles[name[:-5]]):
            obj[key] = value
    bpy.context.scene.collection.objects.link(obj)
    print(name, sum(len(f)-2 for f in indices), 'triangles')
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'acosta-cars.glb'), export_format='GLB',
                          export_vertex_color='ACTIVE', export_lights=False, export_cameras=False,
                          export_extras=True)
# Keep all four vehicles separated when opening the source model in Blender.
for i, (kind, data) in enumerate(vehicles.items()):
    axle, radius, track = data[3:6]
    for obj in bpy.context.scene.objects:
        if obj.name.startswith(kind):
            obj.location.y = i*3
    for u in sides:
        for v in sides:
            wheel_part = bpy.data.objects['Wheel'].copy()
            bpy.context.scene.collection.objects.link(wheel_part)
            wheel_part.location = (u*axle, i*3-v*track, radius)
            wheel_part.rotation_euler.z = pi if v < 0 else 0
            wheel_part.scale = (radius,)*3
bpy.data.objects['Wheel'].hide_set(True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models'/'Acosta-Traffic.blend'), compress=True)
