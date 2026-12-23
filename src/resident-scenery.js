// Small poster prints for the 180 × 200 portrait. The sitter covers the
// middle of the river, leaving the tower and the bridge at opposite edges.
const skyline = `
  <path fill="#92b3ac" d="M0 111V83h9v9h8V77h9v8h14V73h8v34h77V91h9V79h10V68h12v25h12V80h12v31Z"/>
  <path fill="#779b9d" d="M0 111V93h8V76h4v-9h3v-5h7v5h3v9h3v25h7v-9h12v19ZM145 111V87h12V64l11-8 5 8v36h7v11Z"/>
  <path fill="#fff1c7" opacity=".49" d="M12 77h3v26h-3zm6 0h2v26h-2zm5 0h2v26h-2zm134-13 11-8v6l-11 8z"/>`

// Main Street lift span, seen from the water.
const bridge = `
  <path fill="none" stroke="#557f8e" stroke-width="3" d="M0 103l43 4 108-1 29-4M150 116V81h10v35M0 103l19-9 22 12M160 94l20-8"/>
  <path fill="none" stroke="#557f8e" stroke-width="1.7" d="M3 102l16-8v10l10-6 3 7M150 81l10 12-10 11m10-23-10 12 10 11M162 94l7 9 7-14"/>
  <path fill="#557f8e" d="M147 81v-5l8-3 8 3v5zm-5 37v-5h24v5zM15 115v-10h8v10z"/>`

const pier = `
  <path fill="#7b9d98" d="M0 98h58v5H0zM3 96l8-6h11l7 6zM7 96h3v3H7zm16 0h3v3h-3z"/>
  <path fill="none" stroke="#7b9d98" stroke-width="3" d="M5 102l1 16m8-16-1 16m11-16v17m10-17v15m11-15v14"/>
  <path fill="#fff5d8" d="M0 129q16-6 26-3l24 3-24 1zm132-10q15-6 25-3l23 3zm0 24q30-5 48-11v10Z"/>`

// Broad leaves enter from the top of the print. Cut notches into the edges
// so the individual leaflets still read at thumbnail size.
const fronds = `
  <path fill="#6ba496" d="M180 0h-42q-13 4-20 12l16-4-3 5 17-7-4 5 15-5q-19 9-27 31l12-12-1 6 10-13-1 7 13-14 15-5Z"/>
  <path fill="#478987" d="M180 5q-27 12-29 49l7-13-1 9 6-15 1 8 6-20-1 13 6-17q-6 25 5 48V48l-3-10 3 3Z"/>`

export function scenery(id) {
  const [area, choice = ''] = id.split('/')
  const coast = ['beaches', 'atlantic', 'neptune', 'intracoastal'].includes(area)
  const palms = coast || ['riverside', 'avondale', 'san-marco', 'southbank', 'unf'].includes(area)
  const city = ['brooklyn', 'lavilla', 'downtown', 'stadium', 'eastside', 'springfield', 'fscj-downtown'].includes(area)
  const peach = (id.length + id.charCodeAt(id.length - 1)) % 2
  const mirror = choice.charCodeAt(1) % 2 ? ' transform="translate(180 0) scale(-1 1)"' : ''
  return `<g${mirror}>
    <path fill="#fff1cd" d="M0 0h180v200H0z"/>
    <path fill="${peach ? '#f7bd99' : '#91d0cf'}" d="M0 0h180v78L0 96Z"/>
    <path fill="#fff6d4" opacity=".32" d="M25 36 0 23V12ZM25 36 4 0h12ZM25 36 31 0h14ZM25 36 69 0h21ZM25 36l72-18 4 14ZM25 36l51 9-3 12ZM25 36 0 63V49Z"/>
    <circle cx="25" cy="36" r="17" fill="#ffd05c"/>
    <path fill="#fff2d4" opacity=".8" d="M0 53q8-5 15-3 6-5 13 0l22 3Zm180 4q-12-5-19-3-11-8-22 1l-23 2Z"/>
    ${coast ? '' : skyline}
    <path fill="${peach ? '#83bcbb' : '#77b8bd'}" d="M0 109h180v91H0z"/>
    <path fill="#fff4cf" opacity=".65" d="M0 116h39l-28 3H0zm6 9 36-2-14 3zm124 1 50-4v3zm18 10 21-3 11 2zM0 141l30-4-11 4z"/>
    ${coast ? pier : city || palms ? bridge : ''}
    ${palms ? fronds : ''}
  </g>`
}
