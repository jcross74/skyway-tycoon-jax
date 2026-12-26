"""Static vehicles in the Bay and Ocean lot. Slot index, model, finish, nose out."""
from roster import models

slots = [
    [(0,'Apex','Glacier',False), (2,'Metro','Midnight',True), (5,'Cove','Sage',True),
     (6,'Summit','Silver',False), (9,'Ridge','Burgundy',False), (11,'GT','Graphite',True),
     (16,'Cross','Sand',True), (18,'Metro','Lagoon',False)],
    [(1,'Volt','Cement',False), (4,'Trail','Glacier',True), (10,'Apex','Garnet',False),
     (14,'Cross','Ink',True), (19,'Cove','Midnight',False)]
]


def parking():
    for row, spaces in enumerate(slots):
        for stall, model, paint, toward_aisle in spaces:
            fit = models[model]
            label = f'Parked_{row}_{stall:02}_{model}'
            x, y = 2.8+3.2*stall, (-36.51,-49.03)[row]
            direction = (-1 if toward_aisle else 1) * (-1 if row else 1)
            yaw = -90 * direction
            yield label, 'SM_Fleet'+model, (x,y,.14), yaw, (fit.paint_slot, 'M_Paint_'+paint)
            yield label+'_Glass', 'SM_Fleet'+model+'_Glass', (x,y,.14), yaw, None
            for axle,offset in [('F',fit.front),('R',fit.rear)]:
                for side in (-1,1):
                    pos=(x-side*direction*fit.track_half, y+direction*offset, .14+fit.radius)
                    yield label+'_'+axle+('L' if side>0 else 'R'), 'SM_Rim'+model, pos, yaw+(180 if side>0 else 0), None
