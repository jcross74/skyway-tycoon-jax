# Skyway Tycoon

Start with the eight original Jacksonville Skyway stations, five trains and $25 million. Open new stops, set fares and manage the fleet as the city grows.

[Opening ride](public/intro-ride.mp4) · [Desktop controls](previews/review/desktop-quote.jpg) · [Menus](previews/Menus.png) · [Phone layout](previews/review/phone-quote.jpg) · [Design review](DESIGN-PASS.md)

## Play locally

The project uses Vite and Three.js. Use Node 22.12 or newer.

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5173/). Choose **New game** or **Continue**. Each browser keeps one city per origin. The pause menu includes **New game**. Starting over asks before replacing the save. You can also [open directly on the train](http://127.0.0.1:5173/#ride). The map and fonts are bundled locally.

### Ride the Acosta Bridge

Choose **Ride the Acosta Bridge** on the title screen or in **Stations**, or [board at San Marco](http://127.0.0.1:5173/#acosta). The ride takes about 95 seconds. At the one-minute mark, switch to **Front window** to watch the rails curve toward Central, or leave **Cinematic** on for an outside view. Press **1–4** to change cameras, **Space** to pause, **←** or **→** to move five seconds, **M** for sound and **Esc** to return. With reduced motion enabled, press **Play** to depart.

Choose **Landmarks**, press **4** or [open the architecture tour](http://127.0.0.1:5173/#landmarks). The camera leaves the train for 16 views of Jacksonville. Jump to **0:24** for the storefronts on East Bay Street or **0:48** for the riverfront lobby at Jacoby Symphony Hall. Switch back to the train at any point in the ride. See the [building references](ACOSTA-LANDMARKS.md) for photos and location notes.

This WebGL 2 preview loads its own scenery on demand and leaves your city paused. It uses the game's mapped station locations with a smoothed route between them. The bridge grades and building details are approximations. The editable [train](models/Showcase-102.blend) and [vehicles](models/Acosta-Traffic.blend) have corresponding Blender scripts under `scripts/`. The sky comes from [Kloppenheim 06 (Pure Sky)](https://polyhaven.com/a/kloppenheim_06_puresky) by Greg Zaal and Jarod Guest, CC0.

On the river, look for brick bands on the Northbank promenade and curved paving on the Southbank. These details draw on the city's [Riverwalk design guide](https://dia.jacksonville.gov/getattachment/0a49eb21-6c08-42f2-973b-c1666ad90201/DIA-Riverwalk-Continuity_Spreads.pdf?lang=en-US#page=6). The landscaping, access paths and parking layout are illustrative. The ride draws simpler trees in the distance. Desktop browsers load a sharper sky panorama, while tablets and Low graphics use the existing HDR sky for both lighting and the view.

### Ride through Brooklyn, Riverside and Avondale

Open **Stations → Ride through Riverside to Avondale** or [start at LaVilla](http://127.0.0.1:5173/#riverside). Press **Play** for a 6 minute, 33 second Saturday trip to the Shoppes of Avondale. The game builds a separate demonstration line through seven stops. You can ride before building anything in your own city.

For a closer look, choose **Jump to…** while paused. Try **Winston Family YMCA**, **Market shoppers** or **Garden walk**, then press **Play** to see the visitors pass by. Switch on **Night view** to see the lighting. Press **1** to follow the train, **2** for the front window, **3** for an overhead view or **4** for the cinematic tour. **Esc** takes you back. The ride requires WebGL 2. Low graphics mode keeps station jumps, the train and the overhead camera. See the [west route references](STATION-GUIDE.md#brooklyn-riverside-and-avondale) for the signs and storefronts.

### Ride Bay Street to EverBank

Choose **Stations → Ride Bay Street to EverBank** or [board at Central](http://127.0.0.1:5173/#bay-street). Press **Play** to depart. The trip takes 2 minutes and 21 seconds. Your city stays paused, so you can ride the proposed line before spending anything. Choose **Ride** to follow the train continuously or **Cinematic** to see the storefronts and riverfront. Drag the timeline or press **←** and **→** to move five seconds. **1–5** select Ride, Platform, Scoreboards, Cinematic and Flyover. Press **Esc** to return.

The ride runs in the playable city. In WebGL with Low graphics mode off, zoom in to see the same building details when you play. Look for [Cowford Chophouse](https://www.dcoop.com/commercial/cowford-chophouse) at 0:31, the [USS Orleck](https://www.jaxnavalmuseum.org/) at 0:59 and [One Tower Court](https://www.jaguars.com/photos/k000608-jaguars-one-tower-court-grand-opening-ceremony) at 1:50. Look over the trusses of [Daily’s Place](https://populous.com/projects/jacksonville-jaguars-amphitheater-and-flex-field) to see the south scoreboard. The route is fictional. The street fronts and entrances are approximations, with the firehouse set back about eight metres to fit the proposed Shipyards platform.

[Replay the EverBank arrival](http://127.0.0.1:5173/#everbank-replay) or choose **Stations → Stadium District → Replay the game-day arrival**. You can try the 18-second ride before you build the line. Your city stays paused while a demonstration train approaches the stadium. Press **Play** to start, then switch between **Ride**, **Platform** and **Scoreboards** during the chant. You can also use **Space** to pause or resume, **1–3** to change views and **Esc** to leave. The replay respects your sound and motion settings.

Watch No. 102 [pass the downtown train](previews/review/east-bay-passing.jpg) above East Bay Street. The line turns north beside Daily’s Place and pulls into the [southwest plaza](previews/review/east-bay-platform.jpg). New construction uses this approach. Continuing an older city keeps its built track and station locations.

### Stadium of the Future

[Open the 2028 flyover](http://127.0.0.1:5173/#stadium-2028) or choose **Stations → Stadium District → Preview the 2028 stadium**. Press **Play** for the last half minute of the trip. Pause to compare the [open-air bowl](https://commons.wikimedia.org/wiki/File:EverBank_Stadium_aerial_view.jpg) and **2028 design** from the same angle. **Night view** shows the illuminated canopy and signs. Both preview switches reset on exit. In **Stadium District**, the **2028 stadium design** switch saves the look you want for your city. WebGL uses the new design by default, independent of the game calendar. Low graphics mode keeps the overhead view. The compatibility map uses its existing artwork.

The [HOK renderings](https://www.hok.com/news/2026-03/construction-advances-on-hok-designed-jacksonville-jaguars-stadium-of-the-future/) and [Jaguars project information](https://www.jaguars.com/stadiumofthefuture/faqs) informed the mirrored sides, translucent field cover, elevated concourse and four corner decks. The southwest edge curves around the proposed platform. A cutaway keeps the boards visible during the crowd response.

### Mayor’s briefings

[Meet Mayor Brooks](http://127.0.0.1:5173/#mayor) for a briefing on your next goal. She visits at the start of each new game and on Continue for older saves. Reopen **Mayor’s briefing** from the pause menu or City milestones at any time. Her suggestions use your current network. Reviewing a route leaves your funds untouched.

When the mayor proposes a location, the camera pans to the neighborhood. Gold dots trace the proposed track from the open station to the new platform as she speaks. [Watch the Brooklyn extension](previews/Brooklyn-Extension.mp4). Pausing and replaying her speech controls the line too. **Reduce motion** shows the full route immediately. Dismissing the briefing restores your previous view and any route you were planning.

Mayor Brooks returns when the daily ridership display first crosses 7,500, 11,000, 15,000, 19,000, 24,000 or 30,000. Her [neighborhood proposals](src/mayor.js) reflect the network you’ve built. The game pauses while you read. Select the route to review a quote or map, or return to your city to keep your current plan. Regional funding still requires both a qualifying service day and enough fare revenue.

The mayor’s words appear as she speaks. Select **Show full text** on her portrait to read ahead while she keeps talking. You can pause, replay or mute her there too. Route instructions, costs and ridership figures are available right away. With the mayor muted or **Reduce motion** on, you’ll see the whole quote from the start. If your browser blocks sound, choose **Play with sound** to hear the briefing.

[Preview all 24 briefings](http://127.0.0.1:5173/previews/Mayor-Briefings.html) without changing your saved city. The [Brooklyn briefing](public/mayor/brooklyn.mp4) and [EverBank proposal](public/mayor/stadium.mp4) are among the [prerecorded lines](scripts/mayor-poses.md) with a synthetic voice.

**Settings → Mayor’s voice** works independently of sound effects. **Reduce motion** keeps the portrait still and loads only the audio. With both motion and narration off, the game skips the media download.

The title screen plays a twelve-second trip across the St. Johns River. You can start immediately, skip the ride or replay it. Reduce motion in Settings to start on the illustration.

## Your first extension

In Mayor Evelyn Brooks’s opening briefing, choose **Show me how to play** for a [40-second walkthrough](http://127.0.0.1:5173/#how-to-play). Select **Try it** at any time to follow the highlights in your city. You’ll choose **Build**, set **From** to LaVilla and **To** to Brooklyn, check the price and start service. The city starts paused. Planning is free until you select the gold button with the price.

For a head start, choose **Review LaVilla → Brooklyn** to open an editable proposal. **Explore freely** takes you straight to the map. The title and pause menus both have **How to play**, where you can replay the video and check what each tool does.

You can check **Finances** or buy a train while planning. Select **Back to Brooklyn route** to return with your bends and undo history intact. The figures update to reflect any purchases or fare changes. The draft stays in this tab until you clear it, leave the editor for the map, start another route or reload. Completed construction saves with your city when browser storage is available.

The first grant pays $8 million at 7,500 daily riders. On opening Friday, extend to Brooklyn and then Five Points. You'll be 414 riders short. A $600,000 upgrade at Five Points earns the grant and brings in more profit each month. A $1.50 fare also earns it and leaves you more cash to build your next line. [Compare the two options](previews/review/phone-choices.jpg).

Open **City milestones** with the trophy to see the next goal. After you win, choose **Keep building** to work toward the regional grants. **Run service** starts the trains. At 7 PM the city records your best day and adds ticket sales to your running total. The bar above the map tracks whichever requirement needs more work.

Open the envelope to read [Letters to the mayor](previews/Menus.png). Six neighborhood letters and ten regional requests follow the service you actually build. You can give Riverside a stop at Arts Market or Five Points. The stadium crew needs a stop at EverBank itself. The mayor and residents are fictional. Their replies reflect the current network, so replacing a station can change which letters have replies.

### Your Skyway pass

Your first stretch of track earns the **First tracks** stamp and a promotion from station agent to dispatcher. Open the trophy and unfold your [Skyway pass](http://127.0.0.1:5173/#goals) to see all ten stamps. You can earn them in different orders. A council grant, opening EverBank Stadium and completing the college route each count toward your next promotion.

You start at level 1. You move up at 1, 3, 6 and 9 stamps. At level 5 you’re the Skyway director. The pass reads your city’s existing records, so older saves count and you can’t earn a stamp twice. Your rank has no effect on fares, funding or which stations you can build.

## Neighborhood hearings

Open **Stations → [All public hearings](http://127.0.0.1:5173/#hearings)**. Each of the 28 districts has one hearing. FSCJ Downtown and FSCJ South have their own campus hearings. You can read all 30 from day one. Requests open for funding when you unlock the stations they need.

Tap a portrait to listen, pause or replay without changing your choice. Both statements stay on screen as the speaker talks. When the council makes its decision, the resident you backed returns to tell you how the service worked out.

Use the speaker button or **Settings → Residents’ voices** to mute the hearings independently of the mayor. **Reduce motion** keeps the audio and full transcript while holding the portrait still.

[Meet the 60 residents](previews/Residents.png) in the same painted Florida travel poster style as Mayor Brooks. [Marisol and Warren’s opening statements in Brooklyn](previews/Brooklyn-Residents.mp4) use the approved Higgsfield videos. For the other 58 speakers and every response to a council decision, Three.js animates each portrait in time with the resident’s recorded voice. [How the cast was made](scripts/resident-art.md) covers the artwork, voices and animation.

Two groups compete for a single grant at each hearing. Select a group to see how your service would fare on the next date the council checks. Backing a request costs nothing. If the stop needs track, Build shows the first section and asks you to approve each purchase. The construction estimate covers the route to the named stop. Budget separately for any additional stops, upgrades or trains.

- [Riverside](http://127.0.0.1:5173/#hearing/riverside) vendors want weekend service to both the Arts Market and Five Points for $2 or less. The council offers $560,000 per qualifying weekend day. Shop crews want a weekday upgrade at Five Points serving at least 1,100 riders, worth $270,000 per qualifying weekday.
- [Stadium District](http://127.0.0.1:5173/#hearing/stadium) fans want capacity for at least 2,700 fans at EverBank with fares capped at $2.25. Meeting both terms at the next simulated home game earns $2.2 million. East Bay employees want an upgraded station serving at least 780 riders every day. Their request can earn $210,000 a day. The $4 million stadium construction grant remains separate.
- [Jacksonville Beach](http://127.0.0.1:5173/#hearing/beaches) families want a second way home after events. Pier businesses want weekend crowds on the train. [Preview the two offers](previews/Beach-Hearing.png) before unlocking the coast.

You can switch requests until the named station opens. For an existing stop, **Start the review** locks in your choice immediately. The council checks the service you run at 7 PM. Weekly reviews cover seven calendar days, counting weekdays, weekends or every day as specified. Home-game reviews finish at the next Jaguars home game, including today if it’s game day. Removing a station leaves the clock running. A missed check earns nothing, and each hearing pays once. Return to **All public hearings** for the daily record, the grant and the group’s response.

[The neighborhood research notes](HEARING-SOURCES.md) connect the game’s fictional testimony and grant conditions to residents’ discussions. [See the Riverside ballot](previews/Riverside-Hearing.png) or [a partial Brooklyn award](previews/Brooklyn-Decision.png).

### Campus hearings

[Open the Downtown hearing](http://127.0.0.1:5173/#fscj) or find the two campus hearings under **Colleges & universities**.

| Campus | Access grant · $240,000 per weekday | Frequency grant · $360,000 per weekday |
| --- | --- | --- |
| FSCJ Downtown | Get at least 110 of 120 students homeward by 7 PM with fares at $2 or less. | Keep trains at most five minutes apart on average and serve all citywide demand. |
| [FSCJ South](http://127.0.0.1:5173/#fscj-south) · Tier 3 | Upgrade the entrance so the walk fits between the 5:21 arrival and the 5:25 bus. | Keep trains at most ten minutes apart on average and serve all citywide demand. |

In the Downtown model, the 6:50 class has four minutes left after walking to the platform. The game estimates the fraction who board from the train interval and available capacity. A $600,000 upgrade includes a scheduled 6:58 departure, still subject to capacity. This is a service forecast using existing boardings. It adds no second fare or separate train to the 3D map. [Research and timetable notes](FORUM.md) explain the South Campus connection and the fictional assumptions.

## On the map

- Choose [River view](http://127.0.0.1:5173/#river) from Follow train for a low view of the Acosta crossing. On desktop you can also open it from City view. The camera follows passing trains and widens to show the Northbank between crossings. Click the clock to see the river at night. The compatible renderer opens an overhead view of the bridge.
- Press **F** to follow a train. Choose **Depart** to start service. Press **F** again or choose **Next line** to switch routes. After opening a station, **Ride this line** takes you straight to a train serving it. Choose **City view** to return to the network.
- [Ride into San Marco Square](previews/San-Marco.mp4). When a train approaches a stop in another neighborhood, the district name and a local sight appear briefly. The original San Marco station is on the Southbank. Extend south to enter the San Marco district.
- All 83 named stops have a second announcement. Listen for “Exit here” for nearby sights and services, or “Transfer here” for a connecting bus. The intercom also names numbered stations you build. It reuses local directions only within 125 metres of a named stop in the same district.
- Follow a train at **1×** to see the landmarks as the announcer names them. The corner postcards switch to evening views as the city gets dark. Turn off the intercom to keep the pictures without the voice. At faster speeds, pictures accompany directions only when there’s time for the full call.
- [See and hear all 83 stops](http://127.0.0.1:5173/previews/Station-Announcements.html) with the development server running, or [check the local references for each stop](STATION-GUIDE.md).
- At **San Marco**, listen for Friendship Fountain and the Southbank Riverwalk. At **San Marco Square**, the announcer points out the San Marco Theatre and Three Lions Fountain.
- The EverBank announcement says “Arriving at EverBank Stadium. Exit here for Daily’s Place and the Four Seasons Hotel.” On home dates, listen for Travis Hunter’s “DUUUVALLL!” and [the fans’ answer](previews/EverBank-Intercom.mp3).
- [Ride into EverBank Stadium on game day](previews/EverBank-Arrival.mp4). Follow an inbound train at 1× with **Station announcements** on. The 3D camera moves from the rear car to the platform as fans raise their hands, then cuts to the south scoreboard for the last beat. **Reduce motion** keeps the lettering steady and skips the gestures and camera cuts.
- On short approaches the game skips the crowd response first, then the announcer’s chant, then the directions. If the station name would run into the chime, the intercom stays quiet. **Settings → Station announcements** mutes the announcer and the fans together.
- Listen for the motor winding down, the arrival chime and the doors sliding open. **Settings → Sound effects** controls these sounds. Both the intercom and the train sounds pause when you open a menu or leave the tab.
- [San Marco Square](http://127.0.0.1:5173/#landmark/san-marco) frames the theatre marquee and Three Lions Fountain. In the 3D [river view](http://127.0.0.1:5173/#river), click the clock to see the blue lights atop VyStar Tower on game night.
- Watch the doors at LaVilla as you press **Depart**. Riders step off first, then the queue moves forward to board. Zoom in on any station to see passengers using the stairs. **Reduce motion** hides the walking passengers. Platform view shows the same daily ridership as the Stations list.
- Open [Central's platform](http://127.0.0.1:5173/#platform/central) and press **Space**. On a new network, trains arrive around 7:40 AM and 5:05 PM on the first Friday. The platform bar shows how many people get off and on each train. Nearby buildings that block the stairs are temporarily hidden in the 3D platform view.
- Choose **City view → Traffic → Bridge view** or open [Main Street Bridge](http://127.0.0.1:5173/#commute). Press **Play** to watch the commute change direction. The counts include both approaches and the entire span. Inbound cars are heading downtown.
- Choose **Stations → Stadium District → Watch Bay Street traffic** or open [Bay Street](http://127.0.0.1:5173/#gameday). The counter shows cars on the stretch west of EverBank. **Follow car** picks a driver going with the fans. From a new game, the first home date is January 7. At 8× speed, it takes about 54 seconds to get there.
- To catch the chant, connect **EverBank Stadium** before the first home game. On January 7, open **Stations → Stadium District → Watch the platform** by 10 AM and run at **1×** with **Station announcements** on. The first home-game arrival is scheduled for 12:30 PM, half an hour before kickoff. Trains then keep their regular spacing.
- Switch between **Scoreboards**, **Platform** and **Follow train** during the call. All three views stay with the same train, even if you pause to look around. Fans waiting in line join the chant while riders on the stairs keep moving. Look for numbered jerseys on trains serving EverBank, Veterans Arena and East Bay Street.
- Open [Build track](http://127.0.0.1:5173/#build) or press **B**. Drag from a blue station such as **LaVilla** to **Brooklyn**. The track snaps to nearby stations and green sites. Drop on dry land for a custom station. You can also click the endpoints or pick them from the dropdowns.
- While you drag, the panel shows construction cost, the change in daily riders and the monthly profit forecast. Release to review the plan. Drag a **+** on the preview to curve the track. Drag a gold bend to reshape it, or tap it to remove it. You can also use **Add bend** to place up to ten bends. Drag the destination to move it.
- Elevated track favors streets and their verges. For Brooklyn the line follows Water Street and Riverside Avenue. A red footprint marks a conflict the planner couldn’t resolve. Move a bend or the station, or try a tunnel. A tunnel still needs an open site for the platform. Bridges cost extra over water.
- **Esc** cancels a drag. **Undo** reverses an edit. **Build for…** constructs the quoted route. Green links show your expansions.
- Open **Compare service** below a quote to compare the current network, the proposed line and one more train. **Buy one train** spends the displayed amount and keeps the draft open. [Jacksonville’s Skyway debate](FORUM.md) covers the 18-page community discussion that inspired these choices.
- Click **Stadium District** to plan service to EverBank Stadium, Veterans Arena and East Bay Street. East Bay serves the Four Seasons and One Tower Court. Choose **View stadium boards** to [watch “DUUUVALLL!” light up both end zones](previews/EverBank-Board-Closeup.mp4). Gold sweeps across the letters with each syllable of the crowd’s reply. When the chant ends, the Jaguars artwork returns.
- Select an open station to zoom in, upgrade, extend, or remove a newly built terminus. Use **Trains** to adjust capacity and **Finances** to set fares. The trophy lists grant requirements.
- Serve all six targets and reach 15,000 daily riders at a profit. You can keep building after winning. A negative balance ends the game.

Drag or use the arrow keys to pan. Pinch, scroll, double-click or use **+** and **−** to zoom. **Space** toggles time. **1**, **2** and **3** set 1×, 3× and 8×. **B** toggles building, **M** opens Metro expansion and **H** recenters. **Escape** cancels a drag or closes a tool. On the main map it opens the pause menu. The menu button in the upper left also pauses the game. Choose **Save & exit to title** to return to the start screen. In WebGL, right-drag to orbit and tilt, or use **Q** and **E** to rotate. The layers menu includes a demand overlay.

## Building beyond downtown

Open **Stations → Metro expansion** to see [the route to Regency](http://127.0.0.1:5173/#metro/regency). Start with Central → Veterans Arena → EverBank Stadium → Mathews Bridge. Select **Plan** to price each link. You can reshape the track, change the starting station or choose a tunnel before committing. Add trains when the passenger count reaches capacity. [View the route map](previews/Metro.png).

Each expansion requires a record day for ridership and a cumulative total for ticket sales. The game checks both when service ends at 7 PM. A fare change applies to that day's boardings. Grants and subsidies stay out of the fare total. Buying trains and building stations leave your progress intact. Existing metro saves keep their best day and fare totals. A save from before metro expansion starts recording those figures on the next completed day.

| New destinations | Best day | Fares collected | Construction grant |
| --- | ---: | ---: | ---: |
| Arlington and JU | 7,500 | $45,000 | $18 million |
| Regency and more of the Northside and Westside | 11,000 | $125,000 | $24 million |
| UNF, Town Center and Baymeadows | 15,000 | $275,000 | $30 million |
| [Jacksonville International Airport](http://127.0.0.1:5173/#metro/airport) | 19,000 | $475,000 | $40 million |
| [103rd Street and Cecil Center](http://127.0.0.1:5173/#metro/cecil) | 24,000 | $750,000 | $47 million |
| [The Beaches](http://127.0.0.1:5173/#metro/beaches) | 30,000 | $1,100,000 | $55 million |

At University Boulevard, branch north for Old Arlington and Jacksonville University. To reach Regency, run east through Cesery Boulevard, Arlington Road and Townsend Boulevard. Each of the nine routes offers a one-time $10 million grant for serving the stops shown in bold. The dashed lines suggest alignments. You choose how the stops connect.

Use the trophy to jump to a regional route. The eye button opens a [landmark preview](previews/Regional.png) before construction unlocks. **Route map** brings you back. Each section can be up to 4.5 km long.

- **JAX** branches at Capper Road. Serve Dunn Avenue, Biscayne and Duval, River City Marketplace, Airport Road and the terminal. The airport has steady base demand throughout the week. Its model includes the [planned six gates of Concourse B](https://www.flyjacksonville.com/PDFs/PFC26-14-C-00-JAX.pdf#page=1).
- **Cecil Center** runs west from Blanding and 103rd via Ricker, Old Middleburg, Connie Jean and Cecil Commerce Center. Travel to the [FSCJ academic campus](https://www.fscj.edu/campuses/cecil-center) and the commerce center peaks on weekdays. Cecil has its own route grant and leaves the nine-campus challenge intact.
- **The Beaches** branches from FSCJ South. Follow Beach Boulevard through Kernan, Hodges and San Pablo, then price the Intracoastal crossing to Penman. Head to [Jacksonville Beach Pier](https://wginc.com/projects/jacksonville-beach-pier/), then north through Neptune Beach to [Beaches Town Center](https://www.visitjacksonville.com/directory/beaches-town-center/). Base demand at these four coastal stops rises 35% on weekends. Actual boardings still depend on capacity.

**Stations → [Colleges & universities](http://127.0.0.1:5173/#metro/campuses)** offers another $10 million for serving all nine sites. You can reach UF Jacksonville in LaVilla, Edward Waters University, FSCJ Downtown and FSCJ Kent from the initial build area. Extend through the Northside to FSCJ North, through Baymeadows to Deerwood Center, and south of Regency to FSCJ South and UNF. At campus stops more people arrive during the morning rush and leave in the evening. The weekend demand estimate is 47% of the weekday figure before service and capacity adjustments.

Choose the eye beside any school to [tour the campus](previews/Campuses.png), even before you unlock it. The graduation cap returns you to the map.

The terrain covers 57 by 40.2 km, with a smaller buildable area. Proposed stations borrow locations from [JTA's transit data](https://ride.jtafla.com/gtfs-archive/gtfs.zip). Campus landmarks draw on [JU](https://www.ju.edu/locations/), [UNF](https://www.unf.edu/visit/directions.html), [FSCJ](https://catalog.fscj.edu/about/the-college/locations) and [UF's plans for a permanent LaVilla building](https://news.ufl.edu/2026/11/uf-jacksonville-building-approval/). The Regency model retains the historic mall footprint.

## Landmarks and game nights

Choose **City view → Landmarks** to tour the [waterfront](previews/Waterfront.png), parks, bridges and campuses. Click the clock to [preview a home game](previews/Game-Night.png) at 6:10 PM. Click it again to return to your service day. The preview pauses time and leaves ridership, fares and the date alone. In regular play, sunrise fades into daylight, dusk begins around 4:55 PM and the lights come on before the last train. The clock skips from 7 PM to the next 7 AM.

Look for the blue and white signs at [Daily’s Place](http://127.0.0.1:5173/#night/dailys), the warm lettering above the [Four Seasons terrace](http://127.0.0.1:5173/#night/hotel) and the lights below the [JU entrance sign](http://127.0.0.1:5173/#night/ju). See close-ups of the [stadium district](previews/Stadium-Lights.png), [campuses](previews/Campus-Lights.png) and [downtown](previews/Downtown-Lights.png).

Visit the [Florida Theatre at night](http://127.0.0.1:5173/#night/florida) to see the neon and the rows of bulbs over the East Forsyth Street entrance. Compare the [morning](previews/Florida-Theatre-Day.png) and [evening](previews/Florida-Theatre-Night.png) views. In compatible mode, a postcard shows the entrance from across the street.

On home dates, [Kismet](http://127.0.0.1:5173/#night/kismet) approaches the Shipyards from 7 AM, ties up at 10:30 AM and starts to cast off at 6:15 PM. The schedule and berth are fictional. The yacht model draws on [Lürssen’s 122 m Kismet](https://www.lurssen.com/en/new-build/yachts/kismet-2024/). Look across the river for the [CSX sign](http://127.0.0.1:5173/#night/csx) or visit [SIP](http://127.0.0.1:5173/#night/sip) above Bay Street. The game uses the [real CSX display](https://www.jaxdailyrecord.com/news/2025/mar/06/csx-switches-on-one-of-a-kind-digital-signage-on-headquarters/) and [rooftop address](https://www.sipontheroof.com/) as references.

The waterfront scenes draw on [Populous's amphitheater and flex field](https://populous.com/projects/jacksonville-jaguars-amphitheater-and-flex-field), [the city's Riverfront Plaza description](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/riverfront-plaza) and [HKS's Four Seasons design](https://www.hksinc.com/what-we-do/projects/four-seasons-hotel-and-private-residences-jacksonville/).

## Scope and sources

This is a fictional January 2027 restart following the [service pause announced by JTA](https://www.jtafla.com/transit-services/skyway/). The new routes, fares, costs, grants, demand and event calendar are gameplay assumptions. The simulation estimates station demand from location, access, route length, price, frequency and capacity. It does not model individual trips, real construction approvals or actual event schedules. A tunnel is a dashed connection between stations.

New elevated links check the guideway, moving train and station against the map’s building footprints and hand-built venues. Coverage varies by neighborhood. These checks do not establish property rights, bridge clearances or structural feasibility. Older saves retain the tracks and cleared sites they already had. After editing landmarks run `node scripts/landmark-footprints.mjs`. After changing streets or station sites run `node scripts/plan-streets.mjs` to compare alternative routes and refresh the proposed alignments.

Each elevated link carries two guideways. The price covers the pair. Each coach follows its own track through bends. Doors open only toward the boarding platform, and departing trains switch tracks beyond the platform at a terminus. On the original five-train schedule, Southbank trains can wait at Kings Avenue for a clear path through Central. Other fleets and extensions run on simplified timetables without junction reservations.

The game adds the blue finish, wraparound glass, headlights and fleet numbers to the Blender model when it loads. [Jacksonville’s skyline and Main Street Bridge](src/train-livery.js) extend onto the sliding doors.

Street markings follow the mapped paths at the current screen resolution. When ordinary streets shrink to about a pixel across, the regional map uses a simplified road layer. For a repeatable morning traffic comparison, run `GAME=1 ROUNDS=3 SHOTS=/tmp/roads node scripts/road-bench.mjs` with the dev server running. The benchmark measures the 3D simulation without the interface or audio.

[Google Maps](https://www.google.com/maps/@30.3208,-81.6607,14z) informed the geographic review. Streets, shorelines and buildings come from OpenStreetMap. See [map data and license](GEODATA.md). Existing guideways use the [Northbank](https://www.openstreetmap.org/relation/8764537) and [Southbank](https://www.openstreetmap.org/relation/8764536) route geometry, simplified for play. Most heights are estimated. Architecture, trains and boats are original stylized models.

The waterfront shows the [Four Seasons hotel and private residences](https://www.jacksonvilleprivateresidences.com/) and marina as completed, beside the [Jaguars’ business headquarters at One Tower Court](https://www.jaguars.com/news/k000589-jaguars-cut-ribbon-on-new-business-headquarters-at-one-tower-court). Placement follows the [city’s Shipyards plans](https://dia.jacksonville.gov/cms/getattachment/9940d340-eb78-4c67-a906-a063843760c2/20230511_DDRB-AGENDA-PACKET#page=169). The stadium is depicted in its open-air configuration.

The browser uses WebGL 2 when available. [Compatible mode](http://127.0.0.1:5173/?compat) uses a fixed-angle rendering of the same city, with live routes and trains. Both renderers use the same train, boat and street traffic simulation. The compatible view uses pre-rendered buildings and foliage. Rebuild those layers with `node scripts/bake.mjs`, `node scripts/detail.mjs` and `node scripts/visibility.mjs` while the dev server is running. Run `node scripts/bake-signs.mjs` to refresh the night lighting whenever signs or buildings change.

## Models and motion

The service day runs from 7 AM to 7 PM and lasts 72 seconds at normal speed, 24 seconds at 3× or 9 seconds at 8×. On weekdays, downtown arrivals peak from 7 to 10 AM. From 4 to 7 PM more passengers board to head home. Residential stations and park-and-ride stops show the opposite pattern. Weekends have no commuter peaks. These hours and commuting patterns are gameplay assumptions.

Crowd sizes reflect simulated daily riders served after fares, train capacity, upgrades and home games. Off peak, one standing figure represents about 75 daily riders. One passenger gets on and one gets off per roughly 200 daily riders, up to three per doorway in each direction. Rush hour changes this mix and the length of the queue without counting any extra fares. Game-day fans keep their own travel pattern. People still on the stairs may miss a train. An exchange finishes even if the peak period ends while the doors are open.

[Skyway 200](models/Skyway-200.blend) and [the river fleet](models/Skyway-Boats.blend) are editable Blender projects. Their generators are [scripts/train.py](scripts/train.py) and [scripts/boats.py](scripts/boats.py). Run each with Blender in a clean background session to regenerate its .blend and GLB files. The train is a fictional mass-transit design. The [Jaguars mark](https://static.www.nfl.com/league/api/clubs/logos/JAX.svg) on the field and both video boards comes from the NFL. It belongs to the team.

The [EverBank game-day announcement](previews/EverBank-Intercom.mp3) combines two recordings. Travis Hunter’s chant comes from the end of [NFL on Prime’s Instagram reel](https://www.instagram.com/reel/DI2sVRJNryW/) (0:09–0:11.2). The crowd answers from the [Jaguars’ First DUUUVAL video](https://www.youtube.com/watch?v=GIALjBWTpXE&t=4s) (0:04–0:07.7).

The platform voices use the same stadium recording. They fade in over the train crowd as the caller finishes, 0.38 seconds into the response. Both groups follow the audio playback clock, including pauses.

On simulated home dates the [stands at EverBank](previews/review/crowd-replay.jpg) fill from 10:30 AM until kickoff and empty over the hour after the final whistle. Attendance follows the game clock independently of train ridership. In 3D the seated fans raise their hands with the chant. The fixed-angle view and **Reduce motion** keep them seated without the gesture.

Permission to redistribute either recording is unverified. Before publishing, confirm permission or replace the recordings and update the preview. The [voice generator](scripts/voice/intercom.py) preserves both clips by default. To replace both with synthetic versions, run `uv run scripts/voice/intercom.py --synthetic-lead --synthetic-fans duuuval duuuval-fans`.

Drivers follow the same weekday peaks as train passengers. Extra cars travel toward downtown in the morning and away in the evening on streets and all five road bridges. They join gaps in traffic as the rush builds. The game keeps two-way traffic through midday and on weekends. These volumes are simulated.

On home dates, fans start driving toward EverBank at 10 AM. Traffic thins out by the 1 PM kickoff. Drivers leave after the 4:15 PM finish, with traffic easing back to the usual evening commute by 6:45 PM. The surge affects the Stadium District approaches and the Hart and Mathews bridges, even before you build a stadium station. The times and traffic volumes are fictional. [Compare the two directions on Bay Street](previews/Jaguars-Traffic.mp4).

At normal speed, street traffic travels in map metres per second. Target speeds range from 20 mph on local roads to 60 mph on motorways. The bundled map lacks individual speed limits, signal timing and one-way tags, so vehicles follow simplified lanes and yield rules. Bridge vehicles cycle across their modeled decks. Boats follow closed river courses. The game calendar is accelerated independently of vehicle speeds.

Three.js uses the MIT license. Interface icons use [Lucide](https://lucide.dev/license), with a [local license copy](public/lucide-license.txt). Outfit, Nunito Sans, [Fugaz One](public/type/Fugaz-One-OFL.txt) and [Barlow Condensed](public/type/OFL.txt) use the SIL Open Font License. [Yellowtail](public/type/Yellowtail-Apache.txt) uses the Apache License 2.0. See the packages in node_modules for their respective license files.

## Verification

```sh
npm test
npm run build
npm run preview
```

With Google Chrome installed, run the browser checks in a second terminal. Each starts with a temporary profile.

```sh
node tests/interface.mjs
node tests/poster-ui.mjs
node tests/first-day.mjs
node tests/first-route.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/acosta.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/play.mjs
GAME_URL='http://127.0.0.1:4173/?compat' node tests/play.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/track-drag.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/track-touch.mjs
node tests/riverfront.mjs
node tests/landmarks.mjs
node tests/skyline-signs.mjs
node tests/metro.mjs
node tests/hearing.mjs
COUNCIL_WEEK=1 node tests/council.mjs
node tests/council-branches.mjs
node tests/neighborhoods.mjs
node tests/residents.mjs
node tests/journey.mjs
node tests/ride-sound.mjs
node tests/intercom.mjs
node tests/briefing-camera.mjs
node tests/regional.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/passengers.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/stadium-crowd.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/everbank-arrival.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/everbank-replay.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/rush-hour.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/traffic-rush.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/stadium-traffic.mjs
GAME_URL=http://127.0.0.1:4173/ node tests/views.mjs
GAME_URL='http://127.0.0.1:4173/?compat' node tests/views.mjs
```

With `npm run dev` running, `node tests/station-announcements.mjs` checks the listening page and the timing of every named stop’s full announcement using Chrome’s MP3 decoder.
