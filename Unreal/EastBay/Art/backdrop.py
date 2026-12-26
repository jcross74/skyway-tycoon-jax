"""Compressed East Bay skyline for the drive. Coordinates in metres, north +Y.

The distant silhouettes borrow from the north and south bank architecture in
showcase-skyline.js. They frame the street, not a second surveyed city map.
"""

from math import atan2, cos, hypot, pi, sin
from random import Random


def build(b):
    rng = Random(32202)
    box, face, rod = b.box, b.face, b.rod
    ivory = b.mat('Horizon_Shell', 0xE8E1CF, .66)
    limestone = b.mat('Horizon_Limestone', 0xC3BCAF, .71)
    granite = b.mat('Horizon_Granite', 0x858E97, .53)
    copper = b.mat('Horizon_Bronze', 0x74574C, .42, .42)
    brick = b.mat('Horizon_Clay', 0xA76249, .82)
    ochre = b.mat('Horizon_Ochre', 0xC5936E, .77)
    lead = b.mat('Horizon_Aluminium', 0x9DADAE, .34, .66)
    steel = b.mat('Horizon_Frame', 0x34404A, .32, .61)
    # Single opaque, reflective curtain walls at distance. A few closed
    # blinds and warmer rooms break up the broad sky reflections.
    river = b.mat('Horizon_Aqua', 0x47727D, .124, .47)
    sky = b.mat('Horizon_Cobalt', 0x405D77, .138, .46)
    deep = b.mat('Horizon_BlueGrey', 0x233D52, .151, .39)
    pearl = b.mat('Horizon_Silver', 0x708794, .176, .43)
    smoke = b.mat('Horizon_Tinted', 0x37474B, .173, .33)
    light = b.mat('Horizon_Interior', 0xE4BE83, .37, .19, .31)
    forest = b.mat('Horizon_Green', 0x234541, .71)

    def rounded(x, y, w, d, radius, cuts):
        # One chord per corner makes chamfered stone, more gives rolled glass.
        ring = []
        for k,(sx,sy) in enumerate(((1,-1),(1,1),(-1,1),(-1,-1))):
            cx = x+sx*(w*.5-radius)
            cy = y+sy*(d*.5-radius)
            for i in range(cuts+1):
                a = pi*.5*(k-1+i/cuts)
                ring.append((cx+radius*cos(a),cy+radius*sin(a)))
        return ring

    def links(ring):
        return zip(ring[-1:]+ring[:-1],ring)

    def skin(ring, mat, base, top, caps=False):
        for (x,y),(u,v) in links(ring):
            face(mat, [(x,y,base),(u,v,base),(u,v,top),(x,y,top)])
        if caps:
            face(mat, [(x,y,top) for x,y in ring])
            face(mat, [(x,y,base) for x,y in reversed(ring)])

    def walls(x, y, width, depth, radius, cuts, base, stories, height, pane, rail,
              ledge, pier, spacing=2.75, gap=.92, projection=.235, detail=True):
        def outline(extra):
            return rounded(x,y,width+2*extra,depth+2*extra,radius+extra,cuts)

        ring = outline(0)
        skirt = outline(.045)
        trim = outline(projection)
        top = base+stories*height
        skin(ring, pane, base, top, True)
        for i in range(stories):
            z = base+i*height
            skin(skirt,rail,z,z+gap)
            if detail:
                skin(trim,ledge,z+gap-.202,z+gap+.014,True)
        skin(trim,ledge,top-.26,top+.19,True)
        for (a,c),(d,e) in links(ring):
            length = hypot(d-a,e-c)
            nx,ny = (e-c)/length, (a-d)/length
            n = max(1,round(length/spacing))
            yaw = atan2(e-c,d-a)
            for i in range(n):
                u,v = a+(d-a)*i/n,c+(e-c)*i/n
                w = .245 if i==0 and cuts==1 else .104
                box(pier,(u+nx*.11,v+ny*.11,(base+top)*.5),
                    (w,.243,top-base),yaw=yaw)
                if not detail or length<4:
                    continue
                # Only side and street-facing spans need inset variations.
                if (ny<0 and y<0) or (ny>0 and y>0):
                    continue
                for j in range(stories):
                    if rng.random()>.17:
                        continue
                    tint = rng.choice([smoke,deep,sky,pearl,river,pearl])
                    z = base+j*height+gap+.017
                    span = length/n
                    box(tint,(u+nx*.021-ny*span*.5,v+ny*.021+nx*span*.5,
                              (z+base+(j+1)*height)/2),
                        (span-.04,.019,base+(j+1)*height-z),yaw=yaw)
        return top

    def roof(x,y,z,w,d,h):
        box(granite,(x,y,z+h*.5),(w,d,h))
        box(lead,(x,y,z+h+.12),(w+.56,d+.56,.25))
        for s in (-1,1):
            box(steel,(x,y+s*d*.5,z+h*.54),(w-.8,.26,h*.69))
            for k in range(5):
                box(lead,(x,y+s*(d*.5+.138),z+h*(.264+k*.136)),(w-.94,.13,h*.061))
        for dx,dy,rise in ((w*.31,d*.18,5.3),(w*.24,d*.18,3.1)):
            rod(lead,(x+dx,y+dy,z+h),(x+dx,y+dy,z+h+rise),.104,7,.052)

    # Blue granite rises in a series of fluted, octagonal setbacks.
    x,y = -32,113
    z = walls(x,y,37,36,6,1,0,26,3.92,sky,steel,granite,granite)
    for s in (-1,1):
        for t in (-1,1):
            box(granite,(x+t*12.25,y+s*18,z*.5),(1.12,1.31,z))
            box(granite,(x+s*18.5,y+t*11.94,z*.5),(1.31,1.12,z))
    for i in range(5):
        w = 36-5.73*i
        ring = rounded(x,y,w,w,w*.17,1)
        skin(ring, granite, z,z+4.05,True)
        skin(rounded(x,y,w+.54,w+.54,w*.17,1),lead,z+4.05,z+4.53,True)
        for s in (-1,1):
            for k in range(-2,3):
                u = k*w*.122
                box(lead,(x+u,y+s*w*.5,z+2),(.46,.73,4.08))
                box(lead,(x+s*w*.5,y+u,z+2),(.73,.46,4.08))
        z += 4.53
    roof(x,y,z,7.2,6.1,2.87)

    # A wide 1960s office bar with alternating ribbon glazing and projecting
    # limestone fins. The right end is a continuous service core.
    x,y = 12,78
    z = walls(x,y,47,27,1.15,1,0,14,4.07,smoke,limestone,ivory,lead,3.28,1.12,.46)
    for i in range(-6,7):
        box(ivory,(x+i*3.36,y-13.71,z*.5),(.248,.965,z))
    box(limestone,(x+21.82,y-1,z*.5),(5.54,27.5,z+.28))
    for i in range(7):
        box(granite,(x+24.62,y-12+i*3.17,z*.5),(.25,.15,z))
    roof(x-4,y+1,z,24,11,3.07)

    # Rounded condominium slab. Balcony rails follow the corner arcs.
    x,y = 58,129
    z = walls(x,y,35,26,7.61,6,0,24,3.48,river,granite,ivory,lead,2.61,.536,1.11)
    rails = rounded(x,y,37,28,8.61,6)
    for i in range(1,24):
        skin(rails,lead,i*3.48+1.487,i*3.48+1.581)
    for i in range(-2,3):
        box(ivory,(x+i*4.38,y-13.469,z*.5),(.337,1.317,z))
    walls(x,y,26,19,4.2,4,z,2,3.74,smoke,ivory,ivory,granite)
    roof(x+1,y,z+7.48,10,7.8,3.15)

    # Stepped terracotta block and a broad reflective office tower to the east.
    x,y = 91,76
    z = walls(x,y,39,26,1.81,1,0,9,3.98,deep,brick,ochre,copper,3.26,1.36,.33)
    for i in range(-5,6):
        box(ochre,(x+i*3.2,y-13.06,z*.5),(.65,.79,z))
    walls(x,y+1,31,21,1,1,z,2,3.98,smoke,brick,limestone,copper,3)
    roof(x-2,y,z+7.96,16,9,3.86)
    x,y = 132,104
    z = walls(x,y,43,33,2,1,0,19,4.15,river,sky,lead,lead,2.42,.71)
    for sx in (-1,1):
        for sy in (-1,1):
            box(ivory,(x+sx*20.75,y+sy*15.48,z*.5),(3.31,3.41,z+.26))
    box(ivory,(x,y,z+1.41),(44.64,34.31,2.85))
    roof(x-3,y,z+2.84,25,14,4.19)

    def commercial(x,y,w,d,n,stone,facing):
        # Side elevations use the same structural bays as the frontage so
        # a long view down the avenue doesn't end against a blank party wall.
        height = n*3.89+4.73
        box(deep,(x,y,height*.5),(w,d,height))
        box(stone,(x,y,2.07),(w+.28,d+.28,4.14))
        box(ivory,(x,y,4.26),(w+.82,d+.82,.292))
        box(stone,(x,y,height-.284),(w+.43,d+.43,.674))
        box(limestone,(x,y,height+.147),(w+.83,d+.83,.196))
        for j in range(n):
            z = 4.66+j*3.89
            box(stone,(x,y,z),(w+.34,d+.34,1.15))
            box(limestone,(x,y,z+.522),(w+.64,d+.64,.146))
        for nx,ny in ((0,facing),(1,0),(-1,0)):
            length, offset = (w,d*.5) if ny else (d,w*.5)
            count = max(3,round(length/4.78))
            pitch = length/count
            def panel(tint,u,depth,z,span,thick,h):
                center = (x+u*ny+nx*(offset+depth),y-u*nx+ny*(offset+depth),z)
                box(tint,center,(span,thick,h) if ny else (thick,span,h))
            for i in range(count):
                u = (i+.5)*pitch-length*.5
                panel(stone,u-pitch*.5,.077,height*.5,.68,.468,height)
                panel(steel,u,.03,(height+4)*.5,.127,.194,height-4)
                panel(rng.choice([river,deep,smoke]),u,.169,1.954,pitch-.75,.17,3.38)
                panel(steel,u,.268,1.954,.123,.133,3.37)
                if ny:
                    panel(forest if i%5 else copper,u,.41,3.625,pitch-.38,.794,.327)
                    panel(light,u,.82,3.639,pitch*.46,.045,.073)
            panel(stone,length*.5,.077,height*.5,.68,.468,height)
        roof(x-w*.18,y,height,w*.38,d*.35,2.18)

    for left,right,setback,levels,tint in [
        (-228,-180,6,4,ochre),(-176,-139,1.5,2,limestone),(-137,-109,2,5,brick),
        (-105,-62,4.6,3,ochre),(113,148,4.9,2,brick),(152,188,1.9,4,limestone),
        (190,214,2,2,ochre),(216,251,4.3,3,brick)]:
        commercial((left+right)*.5,setback+14,right-left,28,levels,tint,-1)

    # The main block masks the nearer skyline from a low car camera. The
    # last blocks in both directions sit just inside the vanishing point.
    x,y = -254,16
    z = walls(x,y,39,23,1.45,1,0,17,3.89,sky,lead,ivory,lead,3.5,.61,detail=False)
    for sx in (-1,1):
        for sy in (-1,1):
            box(ivory,(x+sx*19,y+sy*11,z*.5),(2.87,2.87,z+.35))
    box(ivory,(x,y,z+1.52),(40.89,24.88,3.1))
    roof(x-1,y,z+3.07,17.26,10.7,2.77)
    x,y = 276,15
    z = walls(x,y,36,24,3.8,3,0,11,3.79,river,ivory,ivory,lead,3,.99,detail=False)
    box(limestone,(x+7,y,z+1.07),(15,18,2.35))
    roof(x+7,y,z+2.16,12,10,2.26)

    # Leave the sunward side low and open behind the trees. Distant towers
    # stand well behind this row, across the implied river corridor.
    for x,y,w,tint in [(-106,-83,46,ochre),(-46,-79,51,limestone),
                        (19,-86,37,brick),(86,-78,47,ivory),(158,-83,71,ochre)]:
        commercial(x,y,w,23,1,tint,1)
    for x,y,w,d,n,tint,rail in [
        (-144,-409,58,41,15,sky,lead),(-76,-381,38,30,18,pearl,ivory),
        (-21,-419,50,36,10,river,granite),(55,-375,54,30,16,smoke,ivory),
        (137,-398,41,33,12,pearl,granite),(202,-465,50,41,19,sky,ivory)]:
        z = walls(x,y,w,d,3.61,1,0,n,3.86,tint,rail,ivory,lead,3.96,1.22,detail=False)
        roof(x,y,z,w*.47,d*.54,3.91)

    # Distant facades beyond the study's ends hide the flat horizon.
    b.group('SM_Sightlines')
    for x,y,w,d,n,tint in [(-257,-27,37,51,6,smoke),(-316,5,65,84,9,river),
                            (270,-31,32,51,7,pearl),(310,8,35,43,4,smoke),
                            (192,-47,35,37,3,deep),(-158,-51,41,40,4,river),
                            (125,-43,38,28,4,sky),(-83,-44,39,29,2,deep)]:
        z=walls(x,y,w,d,2.7,1,0,n,3.5,tint,steel,limestone,lead,3.6,.91,detail=False)
        box(ivory,(x,y,z+.32),(w+.4,d+.4,.65))
        roof(x,y,z+.65,w*.6,d*.7,2.15)
    # Pedestrian paths through the planted setback on the modern side.
    for x in [20,37,51,57]:
        for j in range(6):
            box('M_Slab1',(x,-25.99-j*1.4,.099),(3.1,1.39,.10),.008)
