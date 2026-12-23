// A second edit of the same ride. Each row holds the start time in seconds,
// caption, location, camera start and finish (metres), focal point and lens.
// A cut never changes the train's position or the player's chosen speed.
export const views = [
  [0, '701 San Marco', 'Southbank', [-195, 46, 612, -147, 38, 602], [-2, 38, 757], 38],
  [6, 'Eight Forty One', '841 Prudential Dr', [-199, 52, 688, -252, 49, 637], [-330, 47, 843], 36],
  [12, 'Riverplace Tower', '1301 Riverplace Blvd', [228, 46, 383, 272, 49, 367], [305, 58, 625], 37],
  [18, 'One Independent Square', 'Northbank', [-74, 40, 155, -140, 47, 118], [94, 71, -111], 35],
  [24, 'Cowford Chophouse', '101 E Bay St', [309, 6.3, -104, 315, 5, -99], [334, 6.5, -116], 44],
  [30, 'Holmes Building', '105–113 E Bay St', [379, 4.4, -81, 373, 5.5, -84], [356, 5.3, -108], 34],
  [36, 'VyStar Tower', '76 S Laura St', [41, 4.7, -84, 35, 3.3, -93], [21, 4.2, -97], 44],
  [42, '100 West Bay', 'Bay & Laura streets', [55, 4.4, -181, 59, 6.7, -176], [35, 9, -165], 48],
  [48, 'Jacoby Symphony Hall', 'Northbank Riverwalk', [-292, 11, 123, -247, 9, 108], [-245, 10, 32], 36],
  [
    54,
    'Jacksonville Center for the Performing Arts',
    '300 Water St',
    [-112, 4.7, 22, -102, 5.6, 16],
    [-144, 7, 6],
    41,
  ],
  [
    60,
    'Marriott Jacksonville Downtown',
    '245 Water St',
    [-306, 51, -142, -293, 49, -112],
    [-200, 40, -113],
    41,
  ],
  [66, 'CSX headquarters', '500 Water St', [-484, 23, 227, -425, 24, 232], [-383, 35, 41], 35],
  [72, 'Water Street Garage', '541 Water St', [-480, 11.5, -116, -499, 11, -115], [-500, 15, -186], 43],
  [78, 'EverBank Center', '301 W Bay St', [-122, 106, -182, -107, 112, -214], [-199, 105, -280], 36],
  [84, '301 West Bay', 'Bay Street entrance', [-202, 3.4, -248, -209, 4, -247], [-211, 4.3, -270], 47],
  [90, 'Central Station', 'Bay & Julia streets', [-246, 33, -171, -271, 32, -178], [-213, 32, -285], 45],
]

export function landmarkShot(time, duration, reduce, shot) {
  const i = views.findLastIndex(([t]) => time >= t)
  const view = views[Math.max(i, 0)]
  const [start, , , p, target, fov] = view
  const end = views[i + 1]?.[0] ?? duration
  const t = reduce ? 0.5 : Math.min(1, Math.max(0, (time - start) / (end - start)))
  shot(p[0] + t * (p[3] - p[0]), p[1] + t * (p[4] - p[1]), p[2] + t * (p[5] - p[2]), ...target, fov)
  return view
}
