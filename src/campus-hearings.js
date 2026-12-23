// Speakers are fictional groups. We use the two bus timetable entries at
// South Campus as a point of departure, not a claim about missed transfers.
export const campusHearings = {
  'fscj-downtown': {
    name: 'FSCJ Downtown', scene: 'viaduct', route: 'north',
    intro: 'Students cross State Street to reach Rosa Parks. A campus stop cuts the walk, but running the same trains on a longer line means a longer wait.',
    requests: {
      access: {
        at: 'fscj-downtown', days: 'weekdays', rate: 240000, rules: { caught: 110, fare: 2 },
        group: 'FSCJ evening students',
        quote: 'Our labs end at 6:50. By the time we pack up and get to the platform, will we still have a ride home?',
        name: 'The last train',
        target: `Get 110 of 120 students aboard by 7 PM. Keep fares at $2 or less.`,
        change: `A six-minute walk leaves four minutes to catch a train. The $600K station upgrade adds a 6:58 departure.`,
        reply: 'We used to leave lab early on cleanup nights. Now we can stay to put everything away.',
        missed: 'Some nights we still had to find rides after class. Could you save us room on that last train?',
        fareMiss: 'Some of us budget four dollars a day for the round trip. We couldn’t count on that fare all week.',
      },
      frequency: {
        at: 'fscj-downtown', days: 'weekdays', rate: 360000, rules: { interval: 5, left: 0 },
        target: 'Run trains every 5 minutes or less on average. Leave no riders behind citywide.',
        group: 'Rosa Parks bus riders',
        quote: 'Our bus leaves Rosa Parks right on the hour. When there’s a long gap between trains, we miss it.',
        name: 'Rosa Parks transfers',
        reply: 'We used to take an earlier train just in case. This week we got those extra minutes back.',
        missed: 'We still have to allow extra time between connections. Could you run the trains closer together?',
        capacityMiss: 'A few more trains would help. It’s hard to count on a connection when there’s no room to board.',
      },
    },
  },
  'fscj-south': {
    name: 'FSCJ South', scene: 'grove', route: 'southeast',
    intro: 'Route 23 from Regency arrives at 5:21 PM. Route 34 leaves for the Southside at 5:25. Anyone who misses it waits until 6:25.',
    requests: {
      access: {
        at: 'fscj-south', days: 'weekdays', rate: 240000, rules: { walk: 4 },
        group: 'South Campus transfers',
        quote: 'We have four minutes to change buses. A shorter walk through the station would save us an hour.',
        name: 'The four-minute change',
        target: 'Upgrade the station to bring the walk between bus stops down from six minutes to three.',
        change: `The $600K station upgrade gives riders a minute to spare before the 5:25 bus.`,
        reply: 'We can see the 34 from the new entrance. This week we actually had time to walk over to it.',
        missed: 'On the long walk around the station, we could see the 5:25 pulling away.',
      },
      frequency: {
        at: 'fscj-south', days: 'weekdays', rate: 360000, rules: { interval: 10, left: 0 },
        target: 'Run trains every 10 minutes or less on average. Leave no riders behind citywide.',
        group: 'Beach Boulevard workers',
        quote: 'When the bus is late, we need another way to get to work. How often could we catch a train?',
        name: 'Beach Boulevard service',
        reply: 'When the 23 was late, we took the train instead of waiting another hour for the next bus.',
        missed: 'On the days the 23 ran late, we still waited ages for a train to the Boulevard.',
        capacityMiss: 'The train came by, but we couldn’t all fit. Some of us still had to wait for the next bus.',
      },
    },
  },
}
