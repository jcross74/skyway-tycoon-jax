// Fictional correspondence in the 2027 campaign. The map is the record of
// fulfilled requests. A station on a different alignment counts just as much.
import { districts, get } from './game.js'
import { awardStops, corridors } from './metro.js'

export const letters = [
  {
    id: 'brooklyn',
    place: 'Brooklyn',
    sender: 'Marisol Vega',
    role: 'Bakery owner',
    subject: 'The morning shift',
    request:
      'Our first customers come in at eight. My counter crew gets off the train at LaVilla and walks the rest of the way. Could the Skyway come one stop farther?',
    reply:
      'Now I can put everyone on the same morning shift. Come by at eight. I’ll save you a guava pastry.',
  },
  {
    id: 'fivepoints',
    place: 'Riverside',
    sender: 'Owen Hartley',
    role: 'Projectionist',
    subject: 'The Saturday matinee',
    request:
      'For our Saturday matinee we hand out a little map of places to park. I’d love to put a train stop on it instead.',
    reply: 'I just sent the printer a new map. See that little train beside the theater? That’s yours.',
  },
  {
    id: 'avondale',
    place: 'Avondale',
    sender: 'Nina Shah',
    role: 'Bookshop owner',
    subject: 'One car between us',
    request:
      'My husband drives to work downtown. I run a bookshop in Avondale. With one car, somebody always has to wait for a ride.',
    reply:
      'Tomorrow he’ll take the train downtown. I can finally say yes when a customer asks for a delivery.',
  },
  {
    id: 'square',
    place: 'San Marco',
    sender: 'Ruth Bell',
    role: 'Community theater volunteer',
    subject: 'The other San Marco',
    request:
      'Visitors see San Marco on the station sign and think they’ve reached the Square. Help us bring them the rest of the way.',
    reply: 'I can put a closer stop on the rehearsal sheet. I’ll meet the new volunteers on the platform.',
  },
  {
    id: 'main',
    place: 'Springfield',
    sender: 'Jamal Green',
    role: 'Main Street barber',
    subject: 'A chair on Main Street',
    request:
      'One of my regulars moved across the river. He still calls for an appointment, then calls back when he can’t find a ride north of downtown.',
    reply: 'My regular called. He wants his old Friday spot back.',
  },
  {
    id: 'stadium',
    place: 'Stadium District',
    sender: 'Camille Davis',
    role: 'Concessions supervisor',
    subject: 'After the final whistle',
    request:
      'My crew clocks out just as thousands of fans head for Bay Street. Give us a way home from EverBank that skips the parking lots.',
    reply: 'On game day we’ll be in line with the fans. Please keep enough trains running for everyone.',
  },
  {
    id: 'arlington',
    sender: 'Isa Grant',
    role: 'JU rower',
    subject: 'Across the Mathews',
    request:
      'I live downtown and train at Jacksonville University. From the boathouse I can see the skyline. Why does getting here take two rides?',
    reply:
      'We’re sending the team a meeting spot on the downtown platform. I get the window seat for the river crossing.',
  },
  {
    id: 'regency',
    sender: 'Leon Watts',
    role: 'Store manager',
    subject: 'East of University',
    request:
      'Half my staff lives along Atlantic Boulevard. A line that stops at University still leaves us short of Regency.',
    reply: 'We can put the train timetable in the break room now. It covers the whole trip.',
  },
  {
    id: 'north',
    sender: 'Keisha Cole',
    role: 'FSCJ nursing student',
    subject: 'From campus to clinic',
    request:
      'I split my week between North Campus and clinical rotations in Springfield. Can you put both on the Skyway?',
    reply: 'My lab partner and I have a plan. We’ll quiz each other on the ride up to North Campus.',
  },
  {
    id: 'west',
    sender: 'Rosa Santos',
    role: 'College librarian',
    subject: 'The Westside connection',
    request:
      'The students who come to Kent Campus from Blanding spend their study time waiting for a lift. Can we give them that hour back?',
    reply:
      'I’m putting a book return by the station entrance. No more late fees for running to catch the train.',
  },
  {
    id: 'south',
    sender: 'Neil Ford',
    role: 'Apprentice electrician',
    subject: 'Tools and textbooks',
    request:
      'After a job on Philips Highway I have class at Deerwood. Carrying a tool bag between rides in the rain gets old fast.',
    reply: 'I can keep my tools on the floor and my notebook on my lap. Best of all, it’ll be dry.',
  },
  {
    id: 'southeast',
    sender: 'Priya Roy',
    role: 'UNF student',
    subject: 'The gap between shifts',
    request:
      'I have forty minutes between my seminar at UNF and a shift at Town Center. Please put a stop at each end of that trip.',
    reply: 'Forty minutes used to be cutting it close. Now I can get lunch before my shift.',
  },
  {
    id: 'campuses',
    sender: 'Henry Lee',
    role: 'Transfer advisor',
    subject: 'A campus without a car',
    request:
      'At every open house someone asks which campuses they can reach without a car. Could we get all nine on one map?',
    reply: 'I have a rail map I can give out at all nine open houses.',
  },
  {
    id: 'airport',
    sender: 'Tess Wright',
    role: 'Airport baggage agent',
    subject: 'Beyond the arrivals hall',
    request:
      'Visitors have people waiting at the curb. Those of us who unload the bags have to get home, too. Could you take the Northside line out to JAX?',
    reply: 'Next time a visitor asks which shuttle goes downtown, I can tell them to follow me.',
  },
  {
    id: 'cecil',
    sender: 'Dante Rios',
    role: 'Aviation trainee',
    subject: 'Out past 103rd',
    request:
      'I train at Cecil Center. My sister works at the commerce center. We live on the same street and still need two cars to get out there.',
    reply: 'My sister and I can ride out west together. Her stop is right before mine.',
  },
  {
    id: 'beaches',
    sender: 'Marisol Vega',
    role: 'Bakery owner',
    subject: 'A Sunday off',
    request:
      'Most Saturdays I’m behind the counter. On Sundays I want to take the kids to the pier without circling for a parking space. Can the trains cross the Intracoastal?',
    reply:
      'The kids are packing their sand buckets already. I’ll bring a box of those guava pastries for the ride.',
  },
]
export const letterFor = (id) => letters.find((entry) => entry.id === id)
export const placeName = (entry) => entry.place || corridors[entry.id]
export function connected(s, entry) {
  return entry.place ? districts(s).includes(entry.place) : awardStops[entry.id].every((id) => get(s, id))
}
export function localStop(s, entry) {
  if (entry.id === 'stadium') return get(s, 'stadium')
  return s.stops.find((p) => p.district === entry.place)
}
export function localLetter(stop) {
  if (!stop) return
  return letters.find(
    (e) => e.place && (e.id === 'stadium' ? stop.id === 'stadium' : stop.district === e.place),
  )
}
export function requestState(s) {
  const local = letters.filter((e) => e.place)
  const done = local.filter((e) => connected(s, e)).length
  const regional = letters.filter((e) => !e.place && connected(s, e)).length
  const chapter =
    done === 0
      ? 'The first extension'
      : done < local.length
        ? 'Six neighborhoods'
        : regional < 10
          ? 'Beyond downtown'
          : 'A city connected'
  return { done, regional, chapter }
}
