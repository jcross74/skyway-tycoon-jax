// Coordinates are in map metres. These are landmarks at the pickup point.
// Destinations at the other end of a connecting bus route stay off this map.
const cream = 0xfff4d6, blue = 0x215578, teal = 0x157f75, ink = 0x21394a
const brick = 0xb75237, roof = 0x518e91, lawn = 0x88b95f, gold = 0xffbb3a
const { PI, cos, sin } = Math
const site = (name,x,z,w,d,h,angle,draw,r) => ({ name,x,z,w,d,h,angle,draw,r })
const transfer = (name,x,z,angle,route,tint) =>
  site(name,x,z,25,10,5,angle,k => k.bus(0,0,route,tint),16)

function bandstand({box,walk,beam,tree,sign,disk}) {
  box(0,0,65,59,0,.23,lawn)
  walk(-32,17,32,17,4)
  for(let i=0;i<4;i++) box(0,10-i,22,9-i,.22,.65+i*.45,cream)
  box(0,-4,32,18,.25,10,0xe7bd83)
  box(0,5,19,1,2,9,ink)
  for(let i=-3;i<=3;i++) {
    disk(i*4.4,9,.7,1.5,10,cream,10)
    box(i*4.4,9,1.9,1.9,9,10,cream)
  }
  for(const side of [-1,1]) {
    beam([0,14,11],[side*18,10.7,11],.86,.8,cream)
    for(let i=0;i<6;i++) tree(side*(22+(i%2)*4),i*8-22,10+i%3)
  }
  box(0,-1,36,23,10,11,cream)
  box(0,-1,35,22,11,11.3,roof)
  for(let i=0;i<6;i++) box(0,-1,31-5*i,22,11+i*.48,11.52+i*.48,cream)
  sign('BRENTWOOD',0,10.1,11.5,17,1.7,0,ink,cream)
}

function river({box,beam,tree,walk,disk,sign}) {
  // North bank of the park. The ramp reaches the mapped Trout River shoreline.
  box(0,14,68,61,0,.21,lawn)
  walk(-8,43,-8,-18,5)
  box(-8,-24,6,34,.12,.68,0xb98a56)
  box(-8,-41,22,5,.12,.68,0xb98a56)
  for(const x of [-11,-5]) for(let i=0;i<5;i++) disk(x,-11-i*7,.27,0,2.1,cream,6)
  for(const x of [7,18]) for(const z of [4,13]) box(x,z,.6,.6,.1,4,brick)
  for(const side of [-1,1]) beam([12,6,8],[12,4,8+side*7],16,.6,roof)
  for(let i=0;i<6;i++) tree(i%2 ? -23 : 28,i*10-11,10+i%3)
  sign('RIVERVIEW PARK',12,2.8,13.6,13,2,0,cream,teal)
}

function play({box,walk,disk,tree,beam},long) {
  const w = long ? 46 : 18
  box(0,0,w,46,0,.22,lawn)
  for(let i=0;i<16;i++) {
    const pt = a => [(w/2-2)*cos(a),20*sin(a)]
    walk(...pt(i*PI/8),...pt((i+1)*PI/8),1.6,.34,long?0x737770:cream)
  }
  for(const side of [-1,1]) for(const z of [-13,0,14]) tree(side*(w/2-3),z,7+side)
  box(0,7,9,12,.23,.4,0xe4ae67)
  for(const side of [-1,1]) {
    for(const z of [4,7]) box(side*1.5,z,.24,.24,.39,4.7,teal)
    beam([0,5.9,5],[side*2.1,4.7,5],5,.38,brick)
    for(const z of [-6,-9]) beam([side*2,3.2,-7.5],[side*2,.25,z],.22,.22,teal)
  }
  box(0,5.5,3.3,3.2,2.3,2.6,teal)
  beam([0,2.6,7],[0,.6,11],1.4,.39,gold)
  box(0,-7.5,4.6,.26,3,3.27,teal)
  if(long) {
    for(let i=0;i<8;i++) disk(-10+4*cos(i*PI/4),-2+4*sin(i*PI/4),.19,0,4,cream,6)
    for(let i=0;i<6;i++) disk(-10,-2,5-i*.8,4+i*.39,4.4+i*.39,roof,8)
  }
}

function karts({box,walk,sign,disk,beam,tree}) {
  // Back straight, the infield hairpin and striped curbs at 103rd Street.
  box(0,0,187,126,0,.22,lawn)
  const line = [[-76,45],[76,45],[83,34],[83,-40],[72,-48],[30,-48],[22,-40],[22,7],[12,17],
    [-12,17],[-20,9],[-20,-34],[-31,-46],[-71,-46],[-82,-34],[-82,35]]
  line.forEach(([x,z],i)=>{
    const [u,v] = line[(i+1)%line.length]
    walk(x,z,u,v,10,.38, i%2 ? cream : brick)
    walk(x,z,u,v,7,.56,0x52616a)
    disk(x,z,3.55,.25,.61,0x52616a,12)
  })
  for(let j=0;j<7;j++) for(let i=0;i<3;i++) box(i,j+42,1,1,.61,.69,(i+j)%2?ink:cream)
  for(const [x,c] of [[-36,teal],[8,brick],[19,gold]]) {
    box(x,45,3,1.7,.6,1.45,c)
    disk(x,45,.53,1.4,2,ink,8)
  }
  for(let j=0;j<5;j++) box(0,53+j*1.7,49,1.7,0,1.5+j*.95,j%2?blue:cream)
  for(const side of [-1,1]) {
    beam([side*15,0,45],[side*15,9,45],.65,.65,ink)
    for(let i=-1;i<=1;i++) tree(i*45,side*58,10)
  }
  box(0,45,31,1,7,10,ink)
  sign('103RD STREET',0,8.52,45.6,25,2.83,0,cream,ink)
}

function depot({box,sign,walk,disk},training) {
  const w = training ? 52 : 238
  box(0,0,w+8,training?48:134,0,.3,0x979d9a)
  box(0,-17,w,training?12:68,.3,training?6:19,0xe4dfcf)
  const end = training ? -11 : 17
  if(!training) {
    box(0,-17,w+1,69,17,19,0x1c7394)
    box(0,-17,w-1,67,19,19.3,0xc0c7bb)
    for(let i=-6;i<=6;i++) {
      box(i*17,-19,8,6,19.3,21.3,cream)
      box(i*17,17,9,1,.4,8,ink)
    }
    sign('JAX3',0,13,17.65,41,8,0,ink)
  }
  for(let i=-1;i<=1;i++) {
    const x=i*(training?14:34)
    for(const s of [-1,1]) walk(x+s*5,end,x+s*5,end+25,.28,.39,cream)
    box(x,end+9,4.4,16,1.45,5.7,i===0?blue:cream)
    box(x,end+19,4,4,.85,4.92,i===0?cream:blue)
    box(x,end+21,3.8,.2,3,4.35,ink)
    for(const z of [4,15,19]) box(x,end+z,4.7,2,.4,2.17,ink)
    if(training) disk(x+6,16,.52,.3,1.6,0xea6229,6)
  }
}

// Fit doors, exhibits and wayfinding to the actual classroom wings built
// in campuses.js and airports.js, leaving their existing roofs intact.
function entrance(name,x,z,w,d,angle,label,color,art=false) {
  return site(name,x,z,w,d,12,angle,({box,sign,beam})=>{
    const f = d/2
    box(0,f+.5,9,1,.4,4,ink)
    box(0,f+2,14,4,4,4.55,color)
    for(const i of [-6,6]) box(i,f+3,.48,.48,.4,4.12,cream)
    const width = Math.min(w*.81, label.startsWith('FSCJ ') ? 36 : 24)
    box(0,f+.55,width+.35,.66,4.76,8.04,color)
    sign(label,0,6.4,f+.94,width,3,0,cream,color)
    if(art) for(let j=0;j<3;j++) beam([j*2-12,0,f+7],[-8-j*2,5+j,f+8],1,.9,[gold,teal,brick][j])
  },0)
}

export const north = {
  boulevard:[site('McNair Park · Brentwood Bandstand',-266,-3825,65,59,14,0,bandstand)],
  gateway:[
    site('Gateway Town Center',-526,-5112,80,55,11,0,k=>{
      k.shops(0,0,78,48,'GATEWAY',brick)
      for(const x of [-32,-25,25,32]) k.palm(x,26,0,10)
    }),
    transfer('Gateway bus plaza',-585,-5014,0,'GATEWAY',teal)
  ],
  rowe:[site('Lake Forest Post Office',-2035,-7144,35,34,9,1.5,k=>{
    k.hall(0,-2,31,23,8,'LAKE FOREST',blue)
    k.box(0,12,29,.4,4.6,5,brick)
    for(let i=0;i<3;i++) k.terrace(-8+i*2,15,1.5,1.3,.36,0,0,2.15,blue)
    k.disk(10,14,.13,0,12,cream,6)
    k.box(12,14,4,.14,9,12,brick)
    k.box(11,14.1,2,.14,10.5,12,blue)
  })],
  riverview:[site('Riverview Park · Trout River',-2707,-10000,71,88,11,.07,river)],
  capper:[transfer('Capper Road · Green Line',-3290,-11335,1.46,'GREEN LINE',teal)],
  'fscj-north':[
    entrance('FSCJ Dental Clinic',-5513,-11563,63,50,-.02,'FSCJ DENTAL CLINIC',teal),
    entrance('North Campus Library',-5631,-11561,72,50,-.02,'FSCJ LIBRARY',blue)
  ],
  'fscj-kent':[
    entrance('Kent Campus Art Gallery',-5692,2804,38,28,0,'GALLERY',brick,true),
    entrance('Kent Campus Library',-5617,2744,67,32,Math.PI/2,'LIBRARY',blue)
  ],
  shirley:[site('Cardinal Park',-6550,4211,19,46,9,0,k=>play(k,false))],
  wilson:[site('Cedar Hills Shopping Center',-7497,5923,126,57,14,-.35,k=>{
    k.shops(0,-4,122,42,'CEDAR HILLS',teal)
    for(const s of [-1,1]) k.hall(49*s,14,24,24,12,'',teal,0xf2b980)
  })],
  blanding103:[transfer('Blanding & 103rd · Route 30',-8032,8761,0,'ROUTE 30',blue)],
  morse:[transfer('Morse Avenue · Orange Line',-7535,11032,-1.26,'ORANGE LINE',0xc64f25)],
  dunn:[site('Highlands Regional Library',-1542,-12123,64,66,16,.08,k=>{
    k.hall(0,-7,57,49,10,'',blue,brick)
    k.terrace(0,15,31,21,9,0,.3,12,0x38758d)
    k.terrace(0,15,33,23,10,0,12,.7,cream)
    for(let i=-3;i<=3;i++) k.box(i*3.6,25, .6,1.5,.3,12,cream)
    k.sign('HIGHLANDS LIBRARY',0,9,25.95,25,3,0,cream,blue)
    for(const s of [-1,1]) k.tree(23*s,24,10)
  })],
  duval:[site('Pecan Park Road & International Airport Blvd',-992,-15660,25,15,9,.23,k=>{
    for(const s of [-1,1]) k.box(s*10,0,.45,.45,0,8,ink)
    for(const [y,label] of [[7,'PECAN PARK RD'],[4.5,'INTL AIRPORT BLVD']]) {
      k.box(0,0,22,.5,y-1.17,y+1.17,teal)
      k.sign(label,0,y,.3,20,2.2,0,cream,teal)
    }
    k.palm(12,-3,0,10)
  })],
  rivercity:[site('River City Marketplace',1765,-16934,122,85,13,-1.56,k=>{
    k.shops(0,-4,116,58,'RIVER CITY',brick)
    for(const s of [-1,1]) {
      k.hall(s*42,21,22,24,12,'',teal,0xe5a169)
      for(let j=0;j<3;j++) {
        k.palm(s*(11+7*j),32,0,10)
        k.disk(s*(12+7*j),27,2,3,3.6,brick,8)
        k.disk(s*(12+7*j),27,.16,0,3,ink,6)
      }
    }
  },98)],
  'airport-rd':[site('Airport Road hotels',559,-17358,76,39,23,3.14,k=>{
    k.hall(0,-4,70,28,22,'AIRPORT HOTEL',blue,0xe8ceac)
    for(const s of [-1,1]) {
      k.box(s*10,16,.8,.8,0,6,cream)
      k.palm(s*22,15,0,11)
    }
    k.box(0,13,23,12,6,7,teal)
    k.box(0,13,19,8,7,8,roof)
  })],
  airport:[
    site('JAX · Airline check-in',-2284,-18456,179,77,25,-1.37),
    site('JAX · Art Gallery',-2358,-18468,82,75,19,.2,k=>{
      // The terminal art gallery is indoors. Show a public-art installation
      // beside the courtyard windows, visible from the rail approach.
      for(let j=-2;j<=2;j++) {
        k.box(j*6,39.1,5.9,.6,2,11,[blue,teal,gold,brick,teal][j+2])
        k.disk(j*6,39.6,.42,1,12,cream,6)
        k.beam([j*6-2,3,39.7],[j*6+2,7+j,39.7],.45,.6,cream)
      }
      k.box(0,39,31,1,10,13.5,ink)
      k.sign('JAX ART GALLERY',0,11.7,39.6,31,3,0,cream,ink)
    },0)
  ],
  ricker:[site('Oak Hill Village',-11001,8670,160,64,11,PI,k=>{
    k.shops(0,0,155,56,'OAK HILL VILLAGE',teal)
    for(const x of [-62,-52,52,62]) k.tree(x,31,9)
  },112)],
  middleburg:[site('Lynn Park',-13049,8328,46,46,9,0,k=>play(k,true))],
  connie:[site('103rd Street Sports Complex',-16241,8802,190,130,11,0,karts)],
  'cecil-commerce':[site('JAX3 · Fulfillment center',-19610,8497,249,137,22,0,k=>depot(k,false))],
  cecil:[
    // The public entrance faces the drive, beside the round FSCJ lobby.
    entrance('Cecil Center Library',-22167.44,8276.17,42,25,PI-.026,'LIBRARY',blue),
    site('Commercial driver training',-22451,8240,62,50,7,.3,k=>depot(k,true))
  ]
}
