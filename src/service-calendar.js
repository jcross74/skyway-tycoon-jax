// Day zero is Friday, January 1, 2027. Home games start on day six.
export const isWeekend = day => [1, 2].includes(day % 7)
export const eventIn = (s) => (20 - (s.day % 14)) % 14
