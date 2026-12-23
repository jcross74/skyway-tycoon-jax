# Skyway Tycoon interface notes

[Desktop screens](previews/Interface.png) · [Phone screens](previews/Interface-Mobile.png) · [Lucide controls](previews/Toolbar.png) · [Title art](previews/Title.png) · [First session audit](DESIGN-PASS.md)

## Carrying the Florida poster into play

![Construction and pause before and after the travel-poster pass, with the revised screens on the right](previews/Poster-Comparison.png)

1. **Build a line.** The first toolbar gave the entire bottom edge to a strip of empty space and buttons. On wide screens, the tools and camera commands now float separately, leaving the river visible between them. Construction uses the same painted train as the fleet window. Route prices, monthly profit and ridership use plain figures with steady spacing.
2. **Read a letter.** A [Jacksonville postmark](public/postmark.svg), signature and airmail edge identify personal mail. The body stays in an upright serif. Returning to the quote keeps the alignment and price. [Compare the letter with construction and finance](previews/Poster-Panels.png).
3. **Follow the route.** The Lines guide joins station dots in service order, including new track built from either end. It uses the map’s blue and green tracks. Color still carries the distinction between sections in this small diagram. Stop names and order remain readable without color.
4. **Pause and return.** The old drawer covered the left side of the map. The [new pause menu](previews/Poster-Pause.png) opens like a travel folder with one selection. On phones the cover sits above the choices. Settings has marked volume increments, square checkmarks and a beach illustration.

![Letter, route diagram, pause and settings at 390 pixels wide](previews/Poster-Mobile.png)

The [Skyway sheet](public/posters-skyway.webp) and [coast sheet](public/posters-coast.webp) are original illustrations made with OpenAI image generation. A capture of the modeled train informed the elevated railway artwork. The illustrations use a fictional period treatment of the city. [Yellowtail](public/type/Yellowtail-Apache.txt) is reserved for display lettering and signatures. [Fugaz One](public/type/Fugaz-One-OFL.txt) sets actions and neighborhood names. The [compass face](public/compass.svg) sits beneath the rotating needle.

A layout check found that Map Layers covered part of the tablet camera controls and map attribution. It now clears both. The browser checks use emulated touch and keyboard input. Small-screen accuracy with real fingers, screen reader support and legibility of script text for low-vision players still need direct testing.

## What should stay on the map?

A player deciding whether to extend a line needs the cash balance, current ridership and the effect on monthly profit. Those figures now sit together on the upper left. Select the balance or profit to check fares and expenses. Select ridership to compare the stations. The clock and speed controls sit at the right. The active grant and letters occupy the center. Phones give the clock a second row and put the grant and envelope immediately below it.

[SimCity 4 Deluxe, pp. 9–11](https://cdn.akamai.steamstatic.com/steam/apps/24780/manuals/SIMC4DpcMAN%28ukeng%29_DDAM.pdf#page=9) separates simulation speed, navigation and city-building tools. The distinction matters when laying track. A player can stop service with Space while continuing to edit. Opening the pause menu freezes the city and keeps the current plan, camera and running speed for Resume.

[SimCity, pp. 5–6](https://akamai.cdn.ea.com/eadownloads/u/f/manuals/GAME-SIMCITY/SimCity_2013.pdf#page=5) pairs each construction category with relevant information and lets the player switch data maps. Here, station names appear during construction even with ordinary labels off. The demand overlay remains optional because it can mask the riverbank and the exact position of a station. Labels try alternate positions around the station ring to avoid the controls.

## How much will this line cost?

Try dragging from LaVilla to Brooklyn. The length and price travel beside the pointer or above a finger. Daily riders and projected profit stay in the panel. If the quote would cover the active station or run off the screen, the panel can hold it instead. All of these figures come from the same survey. Release to review, then choose **Build for…** to spend the money.

The [SimCity road tool](https://akamai.cdn.ea.com/eadownloads/u/f/manuals/GAME-SIMCITY/SimCity_2013.pdf#page=6) shows a running price at the cursor and accepts Escape during a drag. The [Cities: Skylines II road tools](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/road-tools) demonstrate how snapping and guides help players draw a precise path. Skyway highlights the start and snapped destination and uses handles to adjust bends. For an alternative to dragging, pick both endpoints in the lists, select **Add bend**, and tap the map. This also follows the [W3C guidance on dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).

The campus dropdown in the original screenshot left almost no clearance beside the arrow. The revised control reserves 39 CSS pixels for a 16-pixel chevron inset 13 pixels from the right. The compact station lists reserve 26 pixels for a 14-pixel chevron with an 8-pixel inset. They keep the browser's native option picker. Forced-colors mode restores the system arrow.

## From the network to one station

[Transport Fever 2’s line manager](https://transportfever2.com/wiki/gamemanual/linesvehicles.html) connects a list of lines to an ordered list of stops. [Cities: Skylines II’s transit overview](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/public-cargo-transportation) lets players examine services at several levels. Skyway's **Lines** view groups stops in travel order. Choose a stop for local ridership, connections and platform access. **Stations** is the faster entry point when the player already knows the destination. The phone layout leaves the upper part of the map clear for selecting stops.

## How the visual language was chosen

I compared the [itch.io UI collection](https://itch.io/game-assets/tag-user-interface), including the separate speed, resource and building controls in [Tiny Iso UI](https://manolloz.itch.io/tiny-iso-ui), with the [Unity GUI catalog](https://assetstore.unity.com/listing?f-ec_category=2d+%3E+gui) and [City UI](https://assetstore.unity.com/packages/2d/gui/city-ui-346624). The useful test was whether each tool could still be recognized at phone size. The first pass used miniature illustrations. The revised toolbar uses the requested [Lucide](https://lucide.dev/icons/) outlines with a common stroke weight. An amber brush mark identifies the active tool. A ticket in the operating strip shows grant progress. The trophy stays with the progress count so it takes a single tap to check grant requirements.

| Control | Lucide glyph |
| --- | --- |
| Inspect | Search |
| Build | [TrainTrack](https://lucide.dev/icons/train-track) |
| Stations | MapPin |
| Lines | Route |
| Trains | [TrainFront](https://lucide.dev/icons/train-front) |
| Finances | Coins |
| City milestones | Trophy |

I reviewed [Synty INTERFACE](https://syntystore.com/collections/interface) and the [Modern Menus components](https://syntystore.com/products/interface-modern-menus) alongside the local Modern Menus, Military HUD and Complete UI Essential packages. The shared button states and condensed lettering fit the game. The local Modern Menus package supplied Barlow Condensed Medium and Bold, distributed with the [Barlow license](public/type/OFL.txt). The panels and menus are native browser controls and CSS. The [Lucide license](public/lucide-license.txt) ships with the game.

The title screen uses two fictional views across the St. Johns River. [Higgsfield’s landscape illustration](public/intro-river.webp) leaves the water clear on the left for the menu. Portrait screens use [a closer view from OpenAI image generation](public/intro.webp) so the train stays in frame above the buttons. The [painted title](public/skyway-title.webp) and [portrait of the mayor](public/mayor.webp) use OpenAI image generation. A small [route symbol](public/railmark.svg) fits the operating strip. The title stays legible without a separate opaque panel covering the river.

The [opening ride](public/intro-ride.mp4) plays once. The [camera scene](scripts/introRideScene.js) uses the game’s original Three.js train and a staged view of downtown. With the dev server running, Chrome installed and FFmpeg on the path, run `node scripts/introRide.mjs /tmp/skyway-ride` to render a new clip for review. The title menu stays active while the video plays. Help and Settings hold playback. Reduced motion skips the video download.

## Rechecking a change

After building and starting Vite preview, run `node tests/interface.mjs` in a separate terminal. The test starts with empty browser profiles and checks opening settings before playing, the seven outline icons, speed and pause, the campus selector, save and exit, canceling a reset, continuing after reload and planning a tutorial link. Run `node tests/poster-ui.mjs` for overlap and hit testing at desktop, tablet and phone sizes. Run `node tests/first-day.mjs` for the mayor, letters, construction, grant and next recommendation. The desktop and touch construction checks are in `tests/track-drag.mjs` and `tests/track-touch.mjs`.
