"""East Bay sidewalk tables, in metres along the storefront elevation."""
from math import cos, sin, pi


def build(b):
    b.group('SM_Terrace')
    brass = b.mat('Bay_BrushedBrass', 0xD4A65C, .28, .79)
    iron = b.mat('Bay_BlackenedSteel', 0x20292B, .32, .57)
    teak = b.mat('Bay_Teak', 0x8B502D, .47, 0, .07)
    honey = b.mat('Cafe_Honey', 0xD99A50, .38)
    clay = b.mat('Cafe_Clay', 0xC15935, .74)
    ivory = b.mat('Cafe_Porcelain', 0xFFF3D7, .19)
    coffee = b.mat('Cafe_Espresso', 0x43271C, .25)
    sage = b.mat('Cafe_Sage', 0x89AB55, .59)
    leaf = b.mat('Bay_Foliage', 0x647949, .61)
    ground = .15
    top = ground + .858

    def turn(mat, x, y, z, h, r, end=None, n=16):
        b.rod(mat, (x, y, z), (x, y, z+h), r, n, end)

    def chair(x, y, angle):
        # In chair space +Y faces the tabletop.
        c, s = cos(angle), sin(angle)

        def p(u, v, h):
            return x + c*u - s*v, y + s*u + c*v, ground + h

        for i in (-1, 1):
            for j in (-1, 1):
                foot = p(.204*i, .192*j, 0)
                turn(brass, *foot, .061, .021, .018, 8)
                b.rod(iron, p(.204*i, .192*j, .055), p(.155*i, .146*j, .443), .016, 8)
            b.rod(brass, p(.182*i, -.171, .217), p(.182*i, .171, .217), .012, 7)
            b.rod(iron, p(.166*i, -.158, .424), p(.223*i, -.193, .921), .017, 8)
            b.ball(brass, p(.223*i, -.193, .921), (.023, .023, .024), 8)
        turn(iron, x, y, ground+.414, .034, .237, n=20)
        turn(brass, x, y, ground+.448, .013, .244, n=20)
        # Individual planks span a round frame, with rounded ends.
        for i in range(-3, 4):
            v = i*.068
            width = 2*(.244**2-v**2)**.5
            b.box(teak if i%2 else honey, p(0, v, .475), (width, .063, .032), .008, angle)
        # Curved back rails with a crossed pair of brass stays.
        for h, radius, mat in [(.747, .022, teak), (.876, .032, teak), (.91, .012, brass)]:
            arc = [p(.245*sin(a), -.083-.184*cos(a), h) for a in (i*.28 for i in range(-4, 5))]
            for a, d in zip(arc, arc[1:]):
                b.rod(mat, a, d, radius, 8)
        for i in (-1, 1):
            b.rod(brass, p(.135*i, -.178, .447), p(-.17*i, -.214, .747), .01, 7)

    def setting(x, y, angle):
        def at(u, v):
            return x + u*cos(angle) - v*sin(angle), y + u*sin(angle) + v*cos(angle)

        cx, cy = at(0, .121)
        turn(clay, cx, cy, top, .126, .067, .095)
        turn(clay, cx, cy, top+.112, .026, .104)
        turn(coffee, cx, cy, top+.138, .003, .089)
        for j in range(10):
            a = angle + j*2.4
            r = .063 if j < 6 else .028
            h = .198 if j < 6 else .23
            b.ball(leaf if j%2 else sage, (cx+r*cos(a), cy+r*sin(a), top+h),
                   (.034, .033, .063+.02*cos(j)), 8)
        for i in (-1, 1):
            u, v = .253*i, -.085+.073*i
            px, py = at(u, v)
            turn(ivory, px, py, top, .017, .068, .098)
            turn(ivory, px, py, top+.017, .077, .037, .058)
            turn(coffee, px, py, top+.094, .001, .048)
            handle = [(*at(u+i*(.046+.038*sin(j*pi/6)), v), top+.061+.025*cos(j*pi/6))
                      for j in range(7)]
            for a, d in zip(handle, handle[1:]):
                b.rod(ivory, a, d, .008, 6)

    # The restaurant occupies the east end of the block. Keep both umbrellas
    # outside the door swing and leave the sidewalk clear for passing pedestrians.
    parasol = b.mat('Bay_GrillRed',0xB63722,.68)
    accent = b.mat('Grill_Cloth',0xDF512F,.72)
    for i,x in enumerate((53.04,62.46)):
        y=-1.19
        turn(iron,x,y,top+.003,1.55,.027)
        turn(brass,x,y,top+1.54,.052,.052)
        for j in range(8):
            def rim(k):
                return (x+1.196*cos(k*pi/4), y+1.196*sin(k*pi/4), 2.28)
            v0,v1=rim(j),rim(j+1)
            peak=(x,y,2.587)
            b.face(accent if j%2 else parasol,[peak,v0,v1])
            b.rod(iron,(x,y,2.562),v0,.012,6)
            b.face(parasol,[v0,v1,(*v1[:2],2.185),(*v0[:2],2.185)])
        turn(iron, x, y, ground, .04, .228, .214, 24)
        turn(iron, x, y, ground+.04, .111, .214, .052)
        turn(brass, x, y, ground+.151, .038, .056)
        turn(iron, x, y, ground+.189, .544, .042, .036)
        turn(brass, x, y, ground+.733, .061, .042, .194)
        turn(teak, x, y, top-.064, .042, .459, .474, 32)
        turn(brass, x, y, top-.022, .017, .475, n=32)
        turn(honey, x, y, top-.005, .005, .455, n=32)
        setting(x, y+.079, (i%2)*pi + .11*i)
        for side in (-1, 1):
            pull = .755 + .057*cos(i*2.1 + side)
            chair(x + side*pull, y - .04*side, side*pi/2 + .155*sin(i*3.6 + side))
