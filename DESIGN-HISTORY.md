# Skyway Tycoon first session review

The screenshots below show the latest artwork. The scores record the earlier first-session assessment. See the [travel-poster pass](UI-RESEARCH.md#carrying-the-florida-poster-into-play) for the visual changes since that assessment.

The best thing about the original opening was the scale of the train beside the platform. The worst was the moment after it stopped. A new director with $25 million had no reason to build a particular line. The revised game starts with a letter about a morning shift in Brooklyn. Players can price the trip immediately or make their own case for another neighborhood.

## What changed

I scored the first session in Chrome, from the title through the first city grant. Each criterion has equal weight. A 5 means the task works but a player has to guess. A 9 means the next action, its consequences and a way back were evident on the reviewed paths. These scores reflect design judgment. No first-time players participated.

| Criterion | Before | After | Evidence |
| --- | ---: | ---: | --- |
| Teaching | 3 | 9 | Step 2 gives the starting budget, an optional route and the win condition. |
| Objectives | 4 | 9.5 | Steps 3–5 keep the active grant visible while the player plans, builds and follows up. |
| Visual hierarchy | 5 | 9 | Step 1 has one selected choice. The map reserves its strongest action color for a purchase or departure. |
| Strategic feedback | 5 | 9 | Steps 3–5 show the forecast, actual change and remaining grant requirement. |
| Phone usability | 6 | 9 | The 390-pixel layout fits the first quote and payment action below the route. |
| Navigation and recovery | 7 | 9 | Steps 4 and 6 return to the quote, confirm resets and restore saved cities. |
| Construction | 8 | 9 | Step 3 keeps the established drag editor, adds the grant projection and names the price button. |
| Jacksonville identity | 8 | 9.5 | Steps 1, 2 and 4 connect the St. Johns River and the original train to a local story. |
| **Mean** | **5.8** | **9.1** | Rounded to one decimal place. |

### Baseline

![Original title, paused train, construction panel and pause menu](previews/Before.png)

The initial build put Pause, Inspect and Depart in matching gold boxes. Entering Build hid the milestone. A later title experiment also put a diagonal strip through the skyline and showed competing selection cues, as seen in the supplied screenshot. The baseline above predates that experiment.

### 1–4. From the title to the first passenger

![Return to title with a save, new game briefing, first quote and Brooklyn reply, in reading order](previews/Interface.png)

1. **Choose a city.** The full river scene leaves room over the water for an open menu. The painted title replaces the angular lettering and slanted panel. Continue only appears with a valid save, as shown here in a test profile. An empty profile starts on New game. Mouse movement and arrow keys move the same selection.
2. **Hear the case for Brooklyn.** Fictional Mayor Evelyn Brooks explains who would use a new Brooklyn stop in each direction. A player can price LaVilla to Brooklyn without spending anything, or decline the suggestion. The brief names the first grant and the goal of 15,000 daily riders at a profit across six neighborhoods.
3. **Check the route.** The original straight alignment costs $2.61 million on opening day. It projects 5,907 daily riders against a target of 7,500. Moving a bend changes the price. A player can also use the station lists and Add bend. Only the priced confirmation commits the job.
4. **See what changed.** The bakery owner replies alongside the increase of 1,040 daily riders. Her letter is fiction. The number comes from comparing the two network states. The remaining 1,593 riders put a second decision in reach. Selecting Five Points opens another quote.

### 5. Earn the first grant

![Opening ride, live LaVilla platform, grant receipt and the mayor’s next recommendation](previews/Service.png)

The [12-second opening ride](public/intro-ride.mp4) uses a staged Three.js view of the game train. It leaves the saved city and clock alone. The station view remains available in play. On the guided route, upgrading Five Points brings ridership to 7,882. The city pays $8 million immediately. The next grant counts neighborhoods, and regional eligibility uses completed service days at 7 PM. City milestones now carries a recommendation the player can revisit after a train purchase or upgrade.

The intermediate review scored 8.6. A player who used Arts Market instead of Five Points could get stuck following advice. The advisor now accepts other origins. The opening receipt also stopped repeating a completed objective in a second banner, and letter replies no longer assume time has passed while the city is paused.

### 6. Leave and come back

![Pause, settings, a letter with a way back to the quote and the inbox](previews/Menus.png)

Pause keeps the plan and previous speed. New game asks before replacing a save. Display and audio settings stay separate from that action. Reading a rider’s letter from a quote gives a direct route back. All sixteen requests use the current network, including existing saves. For example, Riverside accepts Arts Market or Five Points. The stadium crew needs EverBank itself. A removed connection can reopen a request.

### Phone and accessibility checks

![Phone title, introduction, route confirmation and outcome](previews/Interface-Mobile.png)

The first quote leaves both stations in view on a 390 × 844 viewport. The map credit sits below the panel. The letter action remains reachable, and a dark upper edge keeps the white replay label legible over foliage. Short screens require scrolling inside longer panels. The trophy and envelope share a compact strip on phones. Their touch accuracy needs checking with actual fingers on a small device.

Chrome checks covered the title, menu selection with a stationary mouse, keyboard navigation, skip and replay, reduced motion, quote recovery, building by touch, grants and the save lifecycle. A separate layout check covered 15 viewport sizes from 320 × 568 to 1920 × 1080. Automated checks and captures cannot establish novice comprehension. Screen-reader behavior on the canvas, physical-device ergonomics and low-vision performance across moving scenery still need human assessment.

## Research that changed a decision

- The [Anno 1800 interface team](https://www.anno-union.com/devblog-user-interface-2/) discusses how persistent chrome competes with the city. A dark operating strip carries numbers here. A light work surface opens when the player has a decision to make.
- The [SimCity 4 advisor system](https://cdn.akamai.steamstatic.com/steam/apps/24780/manuals/SIMC4DpcMAN%28ukeng%29_DDAM.pdf#page=27) gives advice in the context of city operations. Mayor Brooks reads the actual network, including a shortage of train seats. The [SimCity road tool](https://akamai.cdn.ea.com/eadownloads/u/f/manuals/GAME-SIMCITY/SimCity_2013.pdf#page=6) informed the moving quote. A separate confirmation leaves time to compare routes.
- The [Factorio tutorial retrospective](https://factorio.com/blog/post/fff-241) describes how early constraints shape a player’s understanding. The opening recommendation goes through the regular track editor. The [Transport Fever 2 campaign](https://www.transportfever2.com/wiki/gamemanual/campaign.html) separates missions from optional tasks. The regional letters give the player reasons to keep playing after the city win.
- [Don Hopkins’s account of Will Wright’s discussion of simulation interfaces](https://www.donhopkins.com/home/catalog/simcity/WillWright.html) describes how players infer causes from the screen. This is why the reply appears beside the measured change in ridership, with the timing of regional grants explained separately.

The [interface notes](UI-RESEARCH.md) cover asset sources, controls and the opening recording. [Verification instructions](README.md#verification) describe how to repeat the browser checks.
