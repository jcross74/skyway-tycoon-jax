"""Twin East Bay guideways, running east-west. Dimensions in metres."""

# The two directions share piers, never a running beam. Use these ordinates
# unchanged when placing the coaches. Their lowest tyre point is local z=0.
TRACK_Y = (-17.8, -13.65)
RAIL_Z = 7.75
PIER_Y = -21.75
PIERS = (-177, -153, -129, -105, -81, -55.5, -32, -7, 18.5,
         42.5, 60, 81, 105, 129, 153, 177, 201, 217)
EXTENT = (-180, 220)


def build(b):
    box, face, rod = b.box, b.face, b.rod
    cast = b.mat('GuidewayCast', 0xF4EFDF, .74, texture='T_Cast.png')
    fascia = b.mat('GuidewayEdge', 0xFFFAEE, .60, texture='T_Cast.png')
    precast = b.mat('GuidewayWeb', 0xD7D6CD, .78, texture='T_Cast.png')
    grout = b.mat('GuidewayGrout', 0x706F67, .74)
    steel = b.mat('GuidewaySteel', 0x87979E, .37, .59)
    head = b.mat('GuidewayContact', 0xC1C9CA, .23, .72)
    aluminum = b.mat('GuidewayGalvanized', 0xB3B9B4, .41, .51)
    iron = b.mat('GuidewayIron', 0x3B4C59, .49, .45)
    rubber = b.mat('GuidewayBearings', 0x252B30, .74)
    wear = b.mat('GuidewayTread', 0x555D5E, .58)
    blue = b.mat('GuidewayBlue', 0x145973, .34, .25)
    brass = b.mat('GuidewayBronze', 0xB78A50, .38, .54)
    lens = b.mat('GuidewayWorklight', 0xFFE5BD, .28, glow=1.35)
    signs = (-1, 1)

    def section(start, end, y, profile, cap):
        # Clockwise in (north,height). A face inherits the material at
        # the start of its section to preserve the shaded fascia reveals.
        lo = [(start,y+d,h) for d,h,_ in profile]
        hi = [(end,y+d,h) for d,h,_ in profile]
        for i,(_,_,mat) in enumerate(profile):
            j = (i+1)%len(profile)
            face(mat,[lo[i],hi[i],hi[j],lo[j]])
        face(cap,lo)
        face(cap,hi[::-1])

    # The same tapered cross-section and center service walk as viaduct.js,
    # scaled here to full-size tyres, road headroom, and the 4.15 m spacing.
    girder = [
        (-1.61,7.58,fascia), (-1.381,7.58,iron), (-1.381,7.443,grout),
        (1.381,7.443,iron), (1.381,7.58,fascia), (1.61,7.58,fascia),
        (1.646,7.544,fascia), (1.646,7.433,steel), (1.616,7.421,blue),
        (1.616,7.329,steel), (1.646,7.321,cast), (1.646,7.103,cast),
        (1.463,6.993,precast), (1.108,6.482,cast), (1.012,6.396,precast),
        (-1.012,6.396,cast), (-1.108,6.482,precast), (-1.463,6.993,cast),
        (-1.646,7.103,cast), (-1.646,7.321,steel), (-1.616,7.329,blue),
        (-1.616,7.421,steel), (-1.646,7.433,fascia), (-1.646,7.544,fascia),
    ]
    guide = [
        (-.157,RAIL_Z,head), (.157,RAIL_Z,head), (.206,7.709,steel),
        (.206,7.506,iron), (.29,7.506,steel), (.29,7.432,steel),
        (-.29,7.432,iron), (-.29,7.506,steel), (-.206,7.506,steel),
        (-.206,7.709,head),
    ]

    start, end = EXTENT
    middle = sum(TRACK_Y)*.5
    length = end-start
    center = (start+end)*.5
    stations = (start,)+PIERS+(end,)

    # Continuously welded guidance beams with two rubber-tyre running
    # surfaces on each deck. The imported contact patches span 0.53–0.96 m.
    for y in TRACK_Y:
        section(start,end,y,guide,iron)
        for s in signs:
            way = y+s*.765
            box(iron, (center,way,7.559), (length,.687,.236))
            box(steel, (center,way,7.709), (length,.652,.064))
            box(wear, (center,way,RAIL_Z-.006), (length,.56,.012))
            box(aluminum, (center,y+s*1.508,7.592), (length,.072,.027))
        # Continuous power/communications conduit on the sheltered face.
        rod(iron,(start,y,6.335),(end,y,6.335),.069,10)
        rod(steel,(start,y+.183,6.35),(end,y+.183,6.35),.05,8)

    for left,right in zip(stations,stations[1:]):
        x,span = (left+right)/2,right-left
        for y in TRACK_Y:
            section(left+.022,right-.022,y,girder,grout)
        box(cast,(x,middle,7.38),(span-.038,.897,.31))
        box(steel,(x,middle,7.233),(span-.05,.705,.076))
        # Restrained panel joints visible looking up from the pavement.
        n = max(1,round(span/3.5))
        for i in range(n):
            u = left+(i+.5)*span/n
            box(iron,(u,middle,7.54),(.032,.86,.017))
            for y in TRACK_Y:
                box(steel,(u,y+.08,6.265),(.105,.531,.029))
                for d in (-.161,.321):
                    box(steel,(u,y+d,6.333),(.101,.033,.146))
            if i%2==0:
                box(iron,(u,middle,7.132),(1.28,.27,.144),.031)
                box(lens,(u,middle,7.051),(1.12,.184,.032),.009)

    # A curved haunch transitions from the verge column into a tapered cap.
    # The south curb is at -20.70. The lowest part over traffic is above
    # 4.9 m, and the through-span stays above the existing signal arms.
    cap = [
        (-.769,6.182,cast), (9.37,6.182,fascia), (9.45,6.102,fascia),
        (9.45,5.735,cast), (9.341,5.607,precast), (3.05,5.236,precast),
        (2.38,5.195,precast), (1.86,5.132,precast), (1.42,5.04,precast),
        (1.08,4.927,precast), (.858,4.795,precast), (.697,4.644,precast),
        (.57,4.416,precast), (.52,4.11,cast), (-.52,4.11,cast),
        (-.602,4.441,cast),(-.791,4.715,cast),(-.895,4.982,fascia),
        (-.895,6.056,fascia),
    ]
    for x in PIERS:
        y = PIER_Y
        box(precast,(x,y,.239),(1.82,1.58,.265),.055)
        box(cast,(x,y,.444),(1.65,1.395,.184),.032)
        box(cast,(x,y,2.325),(1.402,1.092,3.709),.114)
        for s in signs:
            for d in (-.37,0,.37):
                box(fascia,(x+d,y+s*.543,2.343),(.123,.117,3.55),.014)
            # Slim construction joint on each return.
            for z in (1.13,2.79,4.056):
                box(grout,(x+s*.702,y,z),(.011,.86,.012))
        section(x-.745,x+.745,y,cap,cast)
        for s in signs:
            box(steel,(x+s*.754,y+4.247,5.96),(.048,10.10,.126))
            box(brass,(x+s*.786,y+4.247,5.951),(.032,10.084,.031))
        box(blue,(x,y-.9,5.619),(1.28,.054,.296),.026)
        for i in (-1,0,1):
            box(aluminum,(x+i*.316,y-.931,5.619),(.268,.022,.036))
        # Four individual bearing seats support each pair of girder ends.
        for track in TRACK_Y:
            for s in signs:
                pos = track+s*.65
                box(steel,(x,pos,6.207),(1.238,.547,.062),.011)
                box(rubber,(x,pos,6.278),(1.144,.465,.104))
                box(aluminum,(x,pos,6.357),(1.257,.559,.082),.011)
            box(grout,(x,track,7.051),(.045,2.73,.732))
            for s in signs:
                box(iron,(x,track+s*1.584,7.305),(.047,.097,.43))
