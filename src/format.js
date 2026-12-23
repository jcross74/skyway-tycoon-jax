export const number = (n) => n.toLocaleString('en-US')
export const dollars = (n) => (n < 0 ? '−' : '') + '$' + number(Math.abs(n))
export const money = (n) =>
  (n < 0 ? '−' : '') +
  '$' +
  (Math.abs(n) >= 1e6
    ? (Math.abs(n) / 1e6).toFixed(2) + 'M'
    : Math.abs(n) >= 1000
      ? (Math.abs(n) / 1000).toFixed(1) + 'K'
      : number(Math.abs(n)))
