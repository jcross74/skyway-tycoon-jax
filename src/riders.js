export const walkingStep = 1.35
export const jaguarsTeal = 0x006778
const white = 0xfffcf3
export const fanJerseys = [
  { color: jaguarsTeal, number: 11 },
  { color: white, number: 12 },
  { color: 0x101a22, number: 16 },
  { color: jaguarsTeal, number: 23 },
  { color: white, number: 41 },
  { color: jaguarsTeal, number: 44 },
]

// Keep the outfit IDs stable across the city, the train and the 2D atlas.
export const streetOutfits = 18
export const fanOutfits = fanJerseys.map((_, i) => streetOutfits + i)
export const fanRows = [
  [0, 1, 3, 2],
  [4, 2, 5, 3],
]
