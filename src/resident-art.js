import { residents } from './residents.js'
import { scenery } from './resident-scenery.js'

// Art direction per speaker. Skin ink, hair cut and color, clothing style
// and color, then glasses or other details. Shared faces use different
// proportions as well as different silhouettes.
const casting = {
  'brooklyn/shifts':       '3 bun espresso apron poppy hoops',
  'brooklyn/yard':         '5 recede salt shirt teal specs moustache',
  'riverside/market':      '6 coils ink vneck clay drops',
  'riverside/shops':       '1 part chestnut shirt ocean rounds beard',
  'avondale/tables':       '4 short ink suit navy stubble',
  'avondale/parking':      '4 waves espresso dress teal specs',
  'springfield/main':      '6 fade ink shirt poppy beard',
  'springfield/clinics':   '2 bald silver knit denim moustache',
  'san-marco/square':      '1 crop silver jacket plum drops',
  'san-marco/books':       '3 swept espresso knit olive beard',
  'stadium/kickoff':       '5 cap ink jersey teal hoops',
  'stadium/waterfront':    '4 waves ink jacket navy pearls',
  'downtown/encore':       '0 part silver suit olive rounds',
  'downtown/riverfront':   '5 bun espresso jacket plum specs',
  'lavilla/terminal':      '3 short espresso tee denim moustache',
  'lavilla/uf':            '6 puff ink tee ocean hoops',
  'southbank/riverwalk':   '2 bob espresso dress poppy specks',
  'southbank/hospital':    '5 fade ink vneck teal stubble',
  'eastside/errands':      '6 coils silver jacket clay rounds pearls',
  'eastside/gates':        '3 bun chestnut apron navy wrap',
  'new-town/tuition':      '5 curls espresso jersey gold',
  'new-town/track':        '2 cap salt knit poppy stubble',
  'durkeeville/trail':     '6 cap ink jersey navy beard',
  'durkeeville/clinic':    '4 crop salt dress gold specs',
  'arlington/interchange': '1 swept auburn knit denim beard',
  'arlington/campus':      '4 waves ink tee poppy drops',
  'regency/transfer':      '2 bob ink jacket jade rounds',
  'regency/townsend':      '6 short espresso shirt gold moustache',
  'northside/clinic':      '3 recede silver knit teal beard',
  'northside/capper':      '5 coils espresso vneck ocean specs',
  'westside/tuition':      '3 curls espresso tee gold',
  'westside/morse':        '1 cap chestnut shirt denim beard',
  'lake-shore/shirley':    '3 bob salt dress jade specs',
  'lake-shore/errands':    '4 puff chestnut dress poppy wrap',
  'cedar-hills/wilson':    '6 bald silver suit plum rounds moustache',
  'cedar-hills/southbound':'2 bun ink shirt olive hoops',
  'southside/emerson':     '0 cap auburn shirt navy',
  'southside/crosstown':   '4 part salt shirt jade specs beard',
  'baymeadows/office':     '1 crop honey jacket ocean specs',
  'baymeadows/deerwood':   '5 fade espresso tee clay',
  'unf/classes':           '2 swept honey jersey navy',
  'unf/trails':            '3 cap espresso tee gold hoops',
  'towncenter/payroll':    '4 bun ink tee plum rounds',
  'towncenter/shoppers':   '1 part chestnut knit jade moustache',
  'airport/baggage':       '5 bald salt shirt denim specs beard',
  'airport/hotels':        '1 waves auburn jacket teal pearls',
  'cecil/shifts':          '5 coils salt shirt navy hoops',
  'cecil/hangars':         '3 part espresso vneck ocean',
  'intracoastal/boulevard':'1 cap silver shirt jade rounds',
  'intracoastal/crossing': '0 waves auburn knit green specks',
  'beaches/backup':        '2 bun honey dress ocean drops',
  'beaches/pier':          '3 cap salt shirt clay beard',
  'neptune/shore':         '1 swept honey tee olive stubble',
  'neptune/pier':          '3 cap chestnut jersey poppy',
  'atlantic/dining':       '1 bob auburn apron jade specs',
  'atlantic/inland':       '2 short ink tee navy goldstud',
  'fscj-downtown/access':  '2 bun chestnut tee teal rounds',
  'fscj-downtown/frequency':'6 recede salt jacket navy beard',
  'fscj-south/access':     '4 curls espresso tee teal specs',
  'fscj-south/frequency':   '0 bob chestnut vneck ocean pearls',
}

const skin = [
  ['#f7c39a','#dd8c68','#aa5340','#ffdec1'],
  ['#efad79','#c97550','#8f4233','#ffcf99'],
  ['#e8a466','#c17040','#91422d','#ffd093'],
  ['#dc8c54','#b15936','#7e3929','#ffbb7b'],
  ['#c67a48','#9a4b30','#622d26','#f0a662'],
  ['#a65c37','#7d3928','#512524','#d38b56'],
  ['#85442c','#622e26','#421f21','#be7347'],
]
const hair = {
  espresso: ['#2b1e20','#52322a','#955541'], ink: ['#171b24','#322a30','#65433a'],
  silver: ['#73625b','#c5b6a0','#fff0ce'], salt: ['#38303a','#766460','#b9a48c'],
  chestnut: ['#492322','#773627','#bc6036'], auburn: ['#642721','#ad4129','#f08540'],
  honey: ['#93552f','#da8c44','#ffd480'],
}
const cloth = {
  poppy: ['#c5412e','#822931','#fa7142'], clay: ['#bb542f','#79342e','#e98648'],
  denim: ['#3e6580','#213b56','#7299a5'], gold: ['#e6a124','#b4591b','#ffd45a'],
  navy: ['#1d3b58','#152338','#476481'], olive: ['#858345','#4a522f','#bebb65'],
  jade: ['#22876f','#145352','#4db69b'], teal: ['#008087','#0e4650','#32b7af'],
  green: ['#447658','#243f38','#94ad5a'], ocean: ['#226998','#1a3e64','#4aa0be'],
  plum: ['#7c3655','#51263e','#bd5670'],
}

const path = (fill, d, attrib = '') => `<path fill="${fill}" d="${d}" ${attrib}/>`
const stroke = (ink, width, d, opacity = 1) => path('none', d, `stroke="${ink}" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round"`)
const oval = (fill, x, y, rx, ry = rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`
const cream = '#fff0cd', gold = '#ffc754', ink = '#281b21'

function outfit({ wardrobe, dress, tones: [base, shade, deep, light], female }) {
  const [color, dark, bright] = dress
  const collar = ['suit','jacket','shirt'].includes(wardrobe)
  const blazer = ['suit','jacket'].includes(wardrobe)
  const neckline = wardrobe === 'vneck' ? 190 : female ? 181 : 172
  return `<g data-shoulders="">
    ${path(dark, 'M-10 208L0 187Q4 172 22 166L62 149L119 148L160 166Q176 174 180 187L190 208Z')}
    ${path(color, 'M3 201Q12 172 30 166L62 149L119 148L162 167Q175 174 184 204H160L148 184L149 205H26L30 179L16 205Z')}
    ${path(bright, 'M125 155L160 166Q173 170 180 190L164 177L139 175L152 171Z')}
    ${path(dark, 'M12 179L49 158L58 161L68 192L41 171L28 172ZM141 179L154 184L167 207H162Z')}
    ${path(deep, 'M65 114L116 113L119 145Q121 150 129 154L97 169L52 157Q64 152 64 139Z')}
    ${path(shade, `M67 130Q98 144 116 121L119 145L128 155Q114 168 92 ${neckline}Q62 164 54 155Q66 152 67 130`)}
    ${path(base, `M115 131L119 147L125 153L94 ${neckline - 4}L77 162Z`)}
    ${path(light, 'M116 144L120 150L98 165Z')}
    ${collar ? `${path(blazer ? cream : dark, 'M56 148L91 170L123 146L121 157L98 205H79Z')}
      ${path(dark, 'M59 139L92 169L53 184L41 166ZM121 138L91 169L116 183L139 162Z')}
      ${path(blazer ? cream : color, 'M62 137L91 169L54 176L47 157ZM119 137L92 169L122 175L131 155Z')}
      ${path(blazer ? '#d6b698' : bright, 'M120 139L132 155L122 174L94 169L120 163ZM57 143L80 164L52 151Z')}
      ${blazer ? path(dark, 'M44 159L62 141L90 205H77L50 185L56 176L40 170ZM131 151L148 168L127 175L132 181L103 205H95Z') : oval(cream,92,187,2)}
      ${wardrobe === 'suit' ? path('#9d392e','M80 167L102 167L97 179L103 201H81L87 179Z') : ''}
      ${blazer ? oval(gold,128,181,4) + oval(cream,129,180,1.4) : ''}` :
      stroke(dark, 5, `M55 155Q75 ${neckline} 92 ${neckline}Q111 ${neckline} 125 155`)}
    ${wardrobe === 'apron' ? path('#ffe6b3','M39 158L48 154L63 185H119L133 154L143 159L132 204H53Z') + stroke(color,2,'M60 191H125') : ''}
    ${wardrobe === 'jersey' ? stroke(cream,6,'M14 177L32 191M169 180L149 193M56 156L91 174L126 154') + stroke(gold,3,'M10 184L28 198M174 186L153 200') : ''}
    ${wardrobe === 'knit' ? stroke(cream,3,'M30 186H149M30 195H151') : ''}
  </g>`
}

// Curl clusters follow the silhouette, with a broken rim of light on the sun side.
function curls([dark, mid, glint], cx, cy, rx, ry, n) {
  let shapes = oval(dark,cx,cy,rx,ry)
  for (let i=0; i<n; i++) {
    const t = 6.283 * i / n
    const x = Math.round(cx + Math.cos(t)*rx*.89), y = Math.round(cy + Math.sin(t)*ry*.84)
    const r = (i * 17 % 7) + 8
    shapes += oval(dark,x,y,r)
    if (x>cx || y<cy) shapes += path(i%5 ? mid : glint, `M${x-r} ${y}q${r} -${r*2} ${r*2} 1q-${r} -${r} -${r*2} -1`)
  }
  return shapes
}

function hairstyle({ cut, hair: colors, dress, features, female }) {
  const [dark, mid, glint] = colors
  let back = '', front = ''
  const part = path(dark, 'M44 92Q32 49 55 31Q72 15 108 21Q148 25 137 87L130 74Q129 50 111 42Q92 60 59 58Q52 62 50 78Z') +
    path(mid, 'M43 64Q45 25 90 23L109 27Q98 30 85 42Q72 51 49 52Q73 41 77 36Q56 40 43 64M110 29Q136 30 137 69Q128 46 110 38Z') +
    path(glint, 'M60 43Q76 25 104 27Q85 29 74 38ZM117 32Q132 36 134 53Z')
  if (['bob','waves'].includes(cut) || cut === 'cap' && female) {
    back = path(dark, cut==='bob'
      ? 'M45 139Q24 114 37 60Q44 16 88 15Q139 12 145 68Q152 122 133 144L115 151H62Z'
      : 'M25 193Q7 176 28 142Q38 126 31 104Q21 74 43 42Q58 12 96 16Q147 17 148 90Q144 115 157 132Q180 151 158 193L130 180L80 184Z') +
      path(mid,'M37 80Q32 126 58 144Q41 123 44 73ZM143 68Q138 116 120 143Q144 127 143 68')
    front = part
    if (cut === 'waves') front += path(dark,'M55 48Q17 82 37 117Q56 144 28 183Q64 152 50 109Q39 84 55 48M125 47Q148 85 134 113Q117 146 148 182Q129 141 144 114Q158 75 125 47') +
      stroke(mid,4,'M41 73Q31 99 45 123Q52 143 39 163M137 65Q149 85 137 110Q120 147 145 170') + stroke(glint,2,'M141 77Q146 95 137 108M135 125Q131 135 134 146')
  }
  if (cut === 'bun' || cut === 'puff') {
    back = cut === 'puff' ? curls(colors,69,38,44,28,18) :
      oval(dark,60,33,32,26)+path(mid,'M34 34Q47 1 77 17Q55 14 43 34ZM41 22Q46 17 57 15L50 19Z') + stroke(glint,2,'M52 12Q64 9 73 14')
    front = path(dark,'M44 90Q19 23 84 19Q144 12 137 86L128 71Q126 48 103 36Q83 55 59 56L48 80Z') +
      path(mid,'M43 65Q42 27 92 23Q63 33 50 55Q78 31 99 30Q74 48 52 52ZM106 26Q132 30 135 63Q120 37 106 34Z') +
      stroke(glint,2,'M109 29Q127 37 130 49M76 38L89 32')
    if (features.includes('wrap')) front += path(dress[0], 'M39 72Q32 28 98 19Q58 39 43 76Z') + oval(dress[2],50,33,13,8)
  }
  if (cut === 'part') front = part
  if (cut === 'swept' || cut === 'crop') front = part +
    path(dark,'M39 70Q41 53 24 52Q36 54 48 32Q67 7 103 15Q124 17 132 36Q116 25 109 35Q62 76 42 57Z') +
    path(mid,'M33 53Q45 50 57 30Q77 10 112 23Q82 23 69 41Q52 54 33 53M67 50Q97 24 108 27Q89 49 67 50') +
    stroke(glint,2.6,'M58 37Q80 16 102 21M78 47L97 33')
  if (cut === 'coils') {
    back = curls(colors,90,79,61,65,26)
    front = curls(colors,86,40,50,22,15)+oval(dark,46,66,9,19)+oval(dark,132,59,10,21)
  }
  if (cut === 'curls') front = part + curls(colors,86,35,45,20,17)
  if (cut === 'fade' || cut === 'short') {
    front = path(dark, 'M45 86Q32 43 54 26Q70 11 106 17Q147 19 135 88L129 76L128 55L118 53L115 43Q78 45 62 42L60 55L50 60Z') +
      path(mid, 'M47 50Q46 17 102 20Q85 24 57 43ZM118 26Q137 29 136 68L129 52L126 42Z')
    if (cut === 'short') front += path(dark,'M43 41L36 19L55 24L77 10L84 18L96 12L116 22Q114 53 78 43L83 39Q62 51 43 41') +
      stroke(mid,4,'M66 35L80 20M86 35L102 21M92 37L110 32')
  }
  if (cut === 'recede' || cut === 'bald') {
    front = path(mid,'M49 93Q33 69 51 44L57 57L49 71ZM134 92Q146 64 129 45L123 55L131 71Z') +
      path(glint,'M128 51Q140 66 135 80L132 64ZM45 66L51 51L52 61Z')
    if (cut === 'recede') front += path(mid,'M46 64C38 10 119 8 132 44Q117 31 106 39L86 45L67 37Q56 34 46 64') + path(glint,'M56 41Q69 15 119 32Q94 28 81 36Z')
  }
  if (cut === 'cap') front = path(dark,'M40 79L39 51Q72 17 136 58L136 87L124 57L52 59L49 91Z') +
    path(dress[1], 'M36 64Q31 14 90 13Q139 14 141 64L101 56Z') +
    path(dress[0], 'M54 53Q60 8 107 16Q136 25 135 57L100 48Z') +
    path(dress[2], 'M117 23Q137 32 138 61L129 50Z') +
    path(dress[1], 'M36 64Q110 39 162 62Q156 72 133 67Q99 60 36 64') +
    stroke(dress[2],2,'M39 63Q113 43 158 62') + path(cream,'M87 34L106 28L100 35L109 34L94 43Z')
  return { back, front }
}

function eyes({ tones: [,shade,deep,light], female, hair, age, index, features }) {
  const gap = 17 + index % 4
  const iris = ['#603728','#392634','#553328','#444832','#37616a'][index%5]
  const pair = draw => [-1,1].map(side => `<g transform="translate(${90+gap*side} 83) scale(${side} 1)">${draw(side)}</g>`).join('')
  const brow = female ? 'M-12 -9Q-13 -12 -8 -14Q6 -18 14 -10Q4 -14 -6 -10Z'
    : 'M-13 -10L-11 -15Q3 -17 14 -11Q13 -9 9 -10Q3 -12 -6 -9Z'
  const lines = pair(() => `
    ${path(shade,'M-14 -4Q-8 -15 12 -9L15 -2Q4 -8 -7 -3L-11 6Z')}
    ${stroke(deep,.9,'M-9 -4Q1 -11 11 -5')}
    ${path(light,'M-9 6Q-3 9 13 3Q10 9 1 10Z')}
    ${age>44 ? stroke(deep,1,'M-5 6Q6 11 11 5M12 2L17 3M12 1L18 -2',.68) : ''}
    ${age>60 ? stroke(shade,1.3,'M-1 10Q7 13 11 8M11 3L18 8') : ''}`)
  const lid = pair(side => `<g transform="scale(1 ${(female?1:.93) - (index%3)*.055}) rotate(${(index%5-2)*2})">
    ${path('#fff3d7','M-10 1C-5 -5 3 -7 11 -1Q7 4 -3 4Z')}
    ${oval(iris,0,0,4.65,4.15)}${oval('#1a1820',0,-.2,2.85,3.3)}
    ${oval('#fff8d7',side*1.2,-1.6,1)}
    ${path(ink, female ? 'M-10 1Q-3 -8 9 -3L14 -5L11 -2L15 -3L10 0Q4 -6 -10 1' : 'M-10 1Q-3 -8 11 -2L12 0Q2 -6 -10 1')}
    ${stroke(deep,.8,'M-9 2Q0 6 8 2')}</g>`)
  const glasses = features.includes('specs') || features.includes('rounds')
  const lens = features.includes('rounds') ? 'M-14 0C-14 -15 15 -15 15 0C15 16 -14 16 -14 0Z'
    : 'M-15 -6Q-12 -10 13 -8Q17 -7 13 5Q11 12 -10 8Q-14 7 -15 -6Z'
  return lines + `<g data-brows="">${pair(()=>path(hair[0],brow))}</g>
    <g data-eyes="">${lid}</g>` +
    (glasses ? pair(()=> path('#9ec9be',lens,'opacity=".12"') + stroke('#30242a',2.4,lens) +
      stroke('#31222a',2.8,'M15 -5L23 -7') + stroke(cream,1.2,'M5 -6L9 -4',.8)) +
      stroke('#352228',2.4,`M${104-gap} 81Q90 78 ${76+gap} 81`) : '')
}

function face({ tones: [base,shade,deep,light], age, index, female, features, hair }) {
  const jaw = (female? 13:18) + index%5
  const chin = female ? 145 : 148
  const edge = `M47 74Q45 37 71 30Q100 18 122 38Q136 49 133 85L130 104Q127 121 ${90+jaw} ${chin-7}Q90 ${chin+8} ${90-jaw} ${chin-7}Q55 124 51 108Z`
  const beard = features.includes('beard') || features.includes('stubble')
  return `<g data-jaw="">
    ${path(base,edge,`stroke="${deep}" stroke-width="1.5"`)}
    ${path(shade,`M47 69L57 49Q59 91 66 98L62 109Q66 126 83 131L76 136Q90 145 ${90+jaw} ${chin-7}Q90 ${chin+7} ${90-jaw} ${chin-7}Q55 124 51 108Z`)}
    ${path(deep,'M47 74L54 63L54 84L52 92L63 117L55 115L51 105Z')}
    ${path(light,'M102 41Q123 44 126 69Q111 60 94 63L82 53ZM102 101L128 88L122 102L113 110ZM76 98L61 95L69 102Z','opacity=".7"')}
    ${path(shade,'M76 101L84 108L79 111L70 116ZM102 106L112 115L106 107ZM81 132Q92 140 103 130Z')}
    ${age>42 ? stroke(deep,1.15,'M75 105Q65 111 67 123M104 105Q114 110 114 121',.64) : ''}
    ${age>57 ? stroke(deep,1.15,'M63 113Q62 121 68 126M109 128L114 123M74 56Q91 52 105 56M78 60Q91 57 102 59',.52) : ''}
    ${features.includes('specks') ? [66,71,74,101,105,108,114,117].map(x=>oval(deep,x,95+x%5,1)).join('') : ''}
    ${beard ? path(hair[0],`M50 78Q57 108 70 112L80 110Q65 128 85 130L96 130Q117 128 101 110L110 112Q126 105 132 79L130 110Q120 147 96 151H79Q56 137 51 110Z`,features.includes('stubble')?'opacity=".32"':'') : ''}
    ${features.includes('beard') ? path(hair[1],'M99 138Q117 130 126 113Q118 141 93 148ZM61 123L75 140L68 137Z') : ''}
  </g>`
}

function nose({ tones: [base,shade,deep,light], index, features, hair }) {
  const width = 0.82 + index%6*.075
  return `<g transform="translate(90 103) scale(${width} 1)">
    ${path(shade,'M-8 -31Q-1 -24 -6 -12L-10 -4Q-15 2 -6 3L-1 6L9 3L4 -2L-2 -16Z')}
    ${path(base,'M4 -25Q5 -13 10 -4L4 0L-3 -1L1 -21Z')}
    ${path(light,'M0 -5L4 -20L7 -5Z')}
    ${path(deep,'M-10 1Q-7 -2 -4 2Q-4 5 -10 1M4 2Q7 -2 10 1Q7 3 4 2M-4 4L4 4Q1 7 -4 4')}
    ${features.includes('moustache') || features.includes('beard') ? path(hair[0], 'M-1 8Q-11 5 -21 19L-13 15L-16 18L0 12L17 18L14 15L20 19Q13 6 1 8Z') : ''}
  </g>`
}

// Coordinates relative to the center of the lips. The inside of the mouth,
// both lips and the teeth meet at the same two corners in every pose.
export function lipPaths(open, width, round, teeth, smile) {
  const x = width, y = 1.3 - smile, top = -open*.23, bottom = open*.77
  const upper = `M${-x} ${y} Q0 ${top*1.95-y} ${x} ${y}`
  const lower = `Q0 ${bottom*1.95-y} ${-x} ${y}Z`
  return [
    upper + `Q${x*.44} ${top-4} 0 ${top-2.3-round}Q${-x*.42} ${top-4.2} ${-x} ${y}Z`,
    upper + lower,
    `M${-x} ${y} Q0 ${bottom*1.95-y+7} ${x} ${y}` + lower,
    upper + `Q0 ${top*1.95-y+Math.min(open*1.5,5.4*teeth)} ${-x} ${y}Z`,
    `M${-x*.5} ${bottom*.68+y*.3}Q0 ${bottom+1} ${x*.55} ${bottom*.65+y*.3}Q0 ${bottom*.32} ${-x*.5} ${bottom*.68+y*.3}Z`,
  ]
}

function mouth({ female, tones, index }) {
  const red = female ? '#8d2926' : tones[2]
  const lower = female ? '#d0513c' : tones[1]
  const colors = [red, '#3c161b', lower, '#fff1d8', '#b94c42']
  return `<g transform="translate(90 119) scale(${.93+(index%4)*.055} ${female?1.08:.93})">
    <g data-lips="">${lipPaths(.7,17,0,0,3.6).map((d,i)=>path(colors[i],d)).join('')}</g>
    </g>`
}

export function residentPortrait(id) {
  const person = residents[id]
  const [tone, cut, color, wardrobe, outfitColor, ...features] = casting[id].split(' ')
  const index = [...id].reduce((sum,c) => (sum*31+c.charCodeAt(0)) % 1009, 0)
  const female = person.voice === 'f'
  const model = {
    ...person, tones: skin[tone], hair: hair[color], dress: cloth[outfitColor],
    cut, wardrobe, features, index, female,
  }
  const [, shade, deep] = model.tones
  const {back, front} = hairstyle(model)
  const ears = [1,-1].map(side => `<g transform="translate(${90+42*side} 92) scale(${side} 1)">
    ${oval(shade,1,0,8.3,13)}${path(deep,'M1 -4Q6 -13 7 1L4 0L1 7Z')}
    ${features.includes('hoops') ? stroke(gold,2.7,'M3 11C14 11 11 31 3 31Q-7 30 1 11Z') : ''}
    ${features.includes('drops') ? path(gold,'M2 10L7 24L2 30L-2 24Z') : ''}
    ${female || features.includes('goldstud') ? oval(features.includes('pearls') ? cream : gold,2,11,3.4)+oval(cream,3,10,1.25) : ''}
    </g>`).join('')
  const sx = (female ? .92 : .97) + (index%6)*.024
  const sy = .96 + (index%5)*.016
  return `<svg xmlns="http://www.w3.org/2000/svg" class="residentPortrait" aria-hidden="true" viewBox="0 0 180 200">
    <title>${person.name}</title>
    <g data-scenery="">${scenery(id)}</g>
    <g data-back="">${back}</g>
    ${outfit(model)}
    <g transform="rotate(${(index%7-3)*.7} 90 102) translate(90 90) scale(${sx} ${sy}) translate(-90 -90)">
      <g data-head="">
        ${ears}${face(model)}
        <g data-features="">${eyes(model)}${nose(model)}${mouth(model)}</g>
        <g data-hair="">${front}</g>
      </g>
    </g>
    </svg>`
}
