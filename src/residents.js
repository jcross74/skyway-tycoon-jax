// Fictional speakers, keyed by hearing and request. Returning letter writers
// keep their campaign names and occupations.
export const residents = {
  'brooklyn/shifts': { name: 'Marisol Vega', age: 42, voice: 'f', role: 'Bakery owner' },
  'brooklyn/yard': { name: 'Warren Tillman', age: 67, voice: 'm', role: 'Retired bookkeeper' },
  'riverside/market': { name: 'Nadia Brooks', age: 34, voice: 'f', role: 'Market potter' },
  'riverside/shops': { name: 'Owen Hartley', age: 46, voice: 'm', role: 'Projectionist' },
  'avondale/tables': { name: 'Caleb Boone', age: 29, voice: 'm', role: 'Dining room captain' },
  'avondale/parking': { name: 'Nina Shah', age: 36, voice: 'f', role: 'Bookshop owner' },
  'springfield/main': { name: 'Jamal Green', age: 51, voice: 'm', role: 'Main Street barber' },
  'springfield/clinics': { name: 'Earl Dawson', age: 73, voice: 'm', role: 'UF Health patient' },
  'san-marco/square': { name: 'Ruth Bell', age: 64, voice: 'f', role: 'Community theater volunteer' },
  'san-marco/books': { name: 'Travis Peña', age: 38, voice: 'm', role: 'Father of three' },
  'stadium/kickoff': { name: 'Denise Wilkes', age: 57, voice: 'f', role: 'Season ticket holder' },
  'stadium/waterfront': { name: 'Amina Hassan', age: 32, voice: 'f', role: 'Hotel events coordinator' },
  'downtown/encore': { name: 'Gordon Price', age: 71, voice: 'm', role: 'Florida Theatre regular' },
  'downtown/riverfront': { name: 'Talia Morgan', age: 39, voice: 'f', role: 'Bay Street paralegal' },
  'lavilla/terminal': { name: 'Joel Rivera', age: 35, voice: 'm', role: 'Intercity bus passenger' },
  'lavilla/uf': { name: 'Grace Okafor', age: 27, voice: 'f', role: 'UF graduate student' },
  'southbank/riverwalk': { name: 'Audrey Chen', age: 45, voice: 'f', role: 'Riverwalk regular' },
  'southbank/hospital': { name: 'Malcolm Tate', age: 31, voice: 'm', role: 'Respiratory therapist' },
  'eastside/errands': { name: 'Verna Simmons', age: 66, voice: 'f', role: 'Eastside block captain' },
  'eastside/gates': { name: 'Inez Porter', age: 49, voice: 'f', role: 'Food truck owner' },
  'new-town/tuition': { name: 'Elijah Grant', age: 20, voice: 'm', role: 'Edward Waters sophomore' },
  'new-town/track': { name: 'Felix Martin', age: 54, voice: 'm', role: 'Volunteer timekeeper' },
  'durkeeville/trail': { name: 'Andre Fields', age: 40, voice: 'm', role: 'Youth baseball coach' },
  'durkeeville/clinic': { name: 'Maxine Polk', age: 68, voice: 'f', role: 'Volunteer driver' },

  'arlington/interchange': { name: 'Devon Pierce', age: 33, voice: 'm', role: 'Father of twins' },
  'arlington/campus': { name: 'Jenna Patel', age: 21, voice: 'f', role: 'JU biology major' },
  'regency/transfer': { name: 'Elaine Park', age: 52, voice: 'f', role: 'Courthouse clerk' },
  'regency/townsend': { name: 'Leon Watts', age: 43, voice: 'm', role: 'Store manager' },
  'northside/clinic': { name: 'Vince Mercer', age: 61, voice: 'm', role: 'Family caregiver' },
  'northside/capper': { name: 'Keisha Cole', age: 26, voice: 'f', role: 'FSCJ nursing student' },
  'westside/tuition': { name: 'Mateo Arroyo', age: 19, voice: 'm', role: 'Kent Campus freshman' },
  'westside/morse': { name: 'Derek Owens', age: 47, voice: 'm', role: 'Morse Avenue carpool lead' },
  'lake-shore/shirley': { name: 'Rosa Santos', age: 55, voice: 'f', role: 'College librarian' },
  'lake-shore/errands': { name: 'Maya Lewis', age: 30, voice: 'f', role: 'Lake Shore parent' },
  'cedar-hills/wilson': { name: 'Leonard Shaw', age: 76, voice: 'm', role: 'Retired school principal' },
  'cedar-hills/southbound': { name: 'Joyce Nguyen', age: 41, voice: 'f', role: 'Warehouse supervisor' },
  'southside/emerson': { name: 'Holly Mason', age: 37, voice: 'f', role: 'Auto service advisor' },
  'southside/crosstown': { name: 'Samir Malik', age: 59, voice: 'm', role: 'Crosstown bus regular' },
  'baymeadows/office': { name: 'Dawn Whitaker', age: 50, voice: 'f', role: 'Insurance office manager' },
  'baymeadows/deerwood': { name: 'Neil Ford', age: 24, voice: 'm', role: 'Apprentice electrician' },
  'unf/classes': { name: 'Jared Daniels', age: 22, voice: 'm', role: 'UNF transfer student' },
  'unf/trails': { name: 'Luz Medina', age: 48, voice: 'f', role: 'Cycling club leader' },
  'towncenter/payroll': { name: 'Priya Roy', age: 21, voice: 'f', role: 'UNF student' },
  'towncenter/shoppers': { name: 'Grant Pennington', age: 44, voice: 'm', role: 'Shoe shop owner' },
  'airport/baggage': { name: 'Russell Hayes', age: 63, voice: 'm', role: 'Frequent flyer' },
  'airport/hotels': { name: 'Mina Reed', age: 28, voice: 'f', role: 'Hotel desk clerk' },
  'cecil/shifts': { name: 'Sheila Bennett', age: 53, voice: 'f', role: 'Distribution team lead' },
  'cecil/hangars': { name: 'Dante Rios', age: 23, voice: 'm', role: 'Aviation trainee' },
  'intracoastal/boulevard': { name: 'Arthur Bishop', age: 69, voice: 'm', role: 'Kernan grandfather' },
  'intracoastal/crossing': { name: 'Clare Walsh', age: 36, voice: 'f', role: 'San Pablo parent' },
  'beaches/backup': { name: 'Teresa Boyd', age: 43, voice: 'f', role: 'Penman PTA volunteer' },
  'beaches/pier': { name: 'Curtis Lane', age: 56, voice: 'm', role: 'Tackle shop owner' },
  'neptune/shore': { name: 'Evan Powell', age: 34, voice: 'm', role: 'Father of two' },
  'neptune/pier': { name: 'Jasmine Cruz', age: 25, voice: 'f', role: 'Pier attendant' },
  'atlantic/dining': { name: 'Bethany Ross', age: 46, voice: 'f', role: 'Café manager' },
  'atlantic/inland': { name: 'Colin Kim', age: 27, voice: 'm', role: 'Line cook' },

  'fscj-downtown/access': { name: 'Sofia Pruitt', age: 32, voice: 'f', role: 'Evening lab student' },
  'fscj-downtown/frequency': { name: 'Byron Knox', age: 58, voice: 'm', role: 'Rosa Parks commuter' },
  'fscj-south/access': { name: 'Adrian Walker', age: 20, voice: 'm', role: 'South Campus student' },
  'fscj-south/frequency': { name: 'Lena Abbott', age: 39, voice: 'f', role: 'Pharmacy technician' },
}

// Only these two opening statements have a recorded face and voice. A
// response to a decision always uses the recording for that exact outcome.
const filmed = new Set(['brooklyn/shifts', 'brooklyn/yard'])

export function residentMedia(speaker, take) {
  const base = '/residents/' + speaker.replace('/', '-')
  const video = take === 'quote' && filmed.has(speaker)
  return { base, recording: base + '-' + (video ? 'hearing' : take), video }
}
