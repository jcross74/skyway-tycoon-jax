# Station announcements

[Listen to a station](http://127.0.0.1:5173/previews/Station-Announcements.html) with the development server running. Search for a destination to hear which stop serves it. The recordings follow the platform names and coordinates in the game, including proposed extensions.

For “Exit here,” start at the platform and look for a nearby entrance. The review used the [map’s streets and paths](GEODATA.md), campus maps and venue addresses, aiming for walks of roughly half a mile or less. A gate or crossing can make a big difference. For example, the S-Line is close to Durkeeville, while the walk up Myrtle Avenue to J. P. Small Stadium is near the outer edge of that range. These are estimates for gameplay. They don’t establish accessible routes, current opening hours or public access to private sites.

A “Transfer here” call names a bus you can catch by the platform. The destination at the end of the bus ride may be miles away. Connections were checked against [JTA stop and route data](https://ride.jtafla.com/gtfs-archive/). Bus service can change.

The table points to local sources for [the recorded lines](src/intercom.js). The San Marco Theatre call refers to the historic building. The hotel and office calls use the Shipyards development as depicted in the simulation.

## What riders see

Watch the approaching train at 1×. The pictures follow the intercom’s audio clock. The cuts between subjects within a single recording use approximate timings. Without voice, the pictures follow the remaining travel time. The separate EverBank game-day replay keeps the full frame for the train, fans and scoreboard.

The [station list](src/arrival-sites.js) pairs every call with a model or a detail of an existing place. The game picks daylight or evening pictures as the train approaches and keeps the same lighting throughout the announcement. Some shots look past trees or neighboring buildings to show an entrance. For destinations inside a building, look for the exterior or entrance sign. At a bus transfer, look for the bus or shelter at the station. The models use approximate footprints and simplify architectural details to suit the city scale.

After editing a model, run `node scripts/landmark-footprints.mjs` to update track clearance. With the development server running, use `node scripts/arrival-prints.mjs` for daylight pictures and `NIGHT=1 node scripts/arrival-prints.mjs` for evening pictures. To refresh specific stops, append station IDs as in `NIGHT=1 node scripts/arrival-prints.mjs riverplace arena`. Rebuild the [compatible map layers](README.md) for geometry changes.

### Brooklyn, Riverside and Avondale

On the [Saturday ride from LaVilla](http://127.0.0.1:5173/#riverside), the first view of the [Winston Family YMCA](https://fcymca.org/locations/winston-family-ymca/) faces Riverside Avenue. After Brooklyn station, the camera looks back from the river. The teal lettering follows the curved glass wing. The [opening coverage](https://www.news4jax.com/community/2016/08/23/ymca-prepares-to-open-revamped-facility-in-riverside/) and [building photos](https://www.loc8nearme.com/florida/jacksonville/winston-family-ymca/2799147/) informed the design. The Y artwork uses the national mark from [YMCA of Greater Seattle](https://www.seattleymca.org/) in local colors.

Beneath the Fuller Warren Bridge, the yellow banner borrows its wording from [photos of the market](https://en.wikipedia.org/wiki/Riverside_Arts_Market). The entrance pairs the [market’s bridge logo](https://riversideartsmarket.org/wp-content/uploads/2025/11/RAM_RAM_Bridge_Logo_Lockup_RGB.png) with its [Saturday hours](https://riversideartsmarket.org/). The gantry, sign sizes and stall positions are estimates for the game.

The [Cummer entrance](https://www.loc.gov/pictures/item/2020720339/) still reads “Cummer Gallery of Art.” The model sets that inscription into the stone. The red banner and street sign use the [museum’s current wordmark](https://www.cummermuseum.org/wp-content/uploads/2023/11/cm_horizontal_logo_hq-1024x118.png). The [visitor map](https://www.cummermuseum.org/wp-content/uploads/2025/03/CMA-25002_MuseumMap_Brochure_Updates_M_NoBleed.pdf) informed the layout of the riverfront gardens.

The other storefronts draw on [Brooklyn Station](https://www.regencycenters.com/property/detail/60648/Brooklyn-Station-on-Riverside), [FIVE on Park Street](https://www.visitjacksonville.com/directory/five/) and [St. Johns Avenue](https://www.moderncities.com/article/2020-nov-walkable-jacksonville-shoppes-of-avondale-page-2). [Biscottis](https://www.biscottis.net/), [Josephine](https://www.josephineavondale.com/), [Southern Grounds](https://www.southerngrounds.com/) and [The Happy Cake Shop](https://www.thehappycakeshop.com/) supplied the visual references for their respective marks. The other Avondale signs are redrawings. Colors, lighting and building dimensions are artistic estimates. All brands belong to their respective owners.

### Skyline signs

At dusk, light follows the shape of the lettering and logos. Campus monuments get a warm wash from below. Colors and brightness are artistic estimates for the game. To compare close-ups from the same angle, run `BOTH=1 SHOTS=/tmp/skyway-signs node scripts/sign-night.mjs` with the dev server running.

The [Florida Theatre](https://fwtmagazine.com/why-florida-theatre-is-jacksonvilles-must-visit-entertainment-landmark/) entrance uses the [theatre’s FT logo](https://www.floridatheatre.com/assets/production/c04ad59c40/images/svg/logo-header.svg). Two reference photos guided the neon lettering, pink canopy, lamps, tile patterns and doors. The posters advertise fictional programs. The [theatre’s renovation notes](https://www.floridatheatre.com/connect/press-and-news) discuss the former vertical sign.

The two digital boards on [CSX headquarters](http://127.0.0.1:5173/#landmark/csx) use the [CSX wordmark](https://brightspotstatic.csx.com/1d/f7/2dd3ddaa44bb91ed44009e25d516/csx-logo-header.svg) in gold on navy. Both boards switch to “GO JAGS” on home game afternoons. The [Jacksonville Daily Record](https://www.jaxdailyrecord.com/news/2025/mar/06/csx-switches-on-one-of-a-kind-digital-signage-on-headquarters/) shows the real installation. The game combines the two displays on each side into a single panel.

The tower, arena and ballpark use [VyStar’s compass and lettering](https://images.ctfassets.net/kw2oi7dtt7lh/4b9djZFsdD4Aja61WBgPyO/674a5b2727d72615d16e8c7761ead0cf/logo-vystar-blue.svg). The red lion and lettering on both faces of Riverplace Tower come from [Ameris Bank’s published logo](https://www.amerisbank.com/getContentAsset/71dc0f82-d559-4fc0-8c83-06e524c0edd1/c03b315a-46e9-462a-9072-f0e24631b193/Properties-for-sale.pdf#page=1). The sign renderer adapts colors for visibility against the buildings. The marks belong to their respective owners.

At Emerson and Hodges the storefront panels use the [Walmart wordmark and spark](https://commons.wikimedia.org/wiki/File:Walmart_logo_(2008).svg) and [Target bullseye](https://commons.wikimedia.org/wiki/File:Target_Corporation_logo_(vector).svg) in white against the buildings. The simulation uses the older Walmart storefront design.

### Stadium District and Shipyards

[See the four venue signs in the game](previews/Stadium-and-Shipyards.png). The artwork is stored locally. The model scales and positions each sign for the approaching train. The renderings simplify the façades and do not document the exact installation at each address.

| In-game view | Artwork and placement |
| --- | --- |
| [EverBank Stadium](http://127.0.0.1:5173/#stadium) | The [stadium’s logo](https://images.squarespace-cdn.com/content/v1/584ad488e3df2877e7c58bdc/54a632b4-d868-4d71-a656-ca21ed0e934d/everbank-stadium-logo-platblue_rev-rgb.png) sits above glass on both long sides. The [team’s media guide](https://static.www.nfl.com/league/apps/league-site/media-guides/2025/JAX.pdf#page=7) shows the entrance. The video boards still carry the home crowd chant. |
| [Daily’s Place](http://127.0.0.1:5173/#landmark/dailys) | The [venue’s blue sign](https://www.dailysplace.com/assets/production/70e9cb05cf/images/dailys_place_logo.jpg) includes the sun and roof emblem. Its original resolution is 365 × 73 pixels. |
| [Four Seasons](http://127.0.0.1:5173/#landmark/hotel) | The entrance and rooftop use the tree and lettering from the [Jacksonville residences artwork](https://www.jacksonvilleprivateresidences.com/assets/images/template/four-seasons-private-residences-jacksonville-logo-new3.svg), arranged side by side to fit the hotel. |
| [One Tower Court](http://127.0.0.1:5173/#landmark/offices) | The [Jaguars offices](https://www.jaguars.com/news/k000589-jaguars-cut-ribbon-on-new-business-headquarters-at-one-tower-court) use the [same crest as the stadium](public/jaguars.svg) facing Bay Street and the river. The street address stays above the lobby. |

### College and university signs

[See the campus signs](previews/Campus-Signs.png). [Jacksonville University’s nameplate](https://www.ju.edu/_resources/img/ju-logo-nameplate-green.png) marks the arts entrance. The [UNF osprey](https://www.unf.edu/images/logos/UNFLogo.svg) hangs on the student union and the [UF Jacksonville monogram](https://jax.ufl.edu/media/templates/mercury-10/img/MercuryLogo-OrangeBlock.svg) appears on the proposed LaVilla campus. The [Edward Waters mark](https://www.ew.edu/wp-content/uploads/2026/04/cropped-cropped-cropped-cropped-cropped-cd3212a25a4eb7c35b0cf1956ab7b80a_51207805-5e96-4b3d-b54e-bd546395defc.png) stands beside the front steps of Centennial Hall.

The [FSCJ horizontal logo](https://www.fscj.edu/discover/governance-administration/oiea/marketing-and-communications/fscj-brand-and-style-guide) appears at [Downtown](http://127.0.0.1:5173/#landmark/fscj-downtown), [Kent](http://127.0.0.1:5173/#landmark/fscj-kent), [North](http://127.0.0.1:5173/#landmark/fscj-north), [South](http://127.0.0.1:5173/#landmark/fscj-south), [Deerwood](http://127.0.0.1:5173/#landmark/fscj-deerwood) and [Cecil](http://127.0.0.1:5173/#landmark/cecil). The game adds entrance labels beside the logo so riders can distinguish the buildings.

Run `node tests/skyline-signs.mjs` with the dev server running to check the sign textures and game-day switch. Set `SHOTS` to a directory to save close-ups.

## Original Skyway

| Station | Local references |
| --- | --- |
| LaVilla | [JTA station guide](https://jtafla.com/transit-services/skyway/) · [Downtown Jacksonville](https://dtjax.com/blog/explore-dtjax-on-the-skyway/) |
| Jefferson | [Downtown Jacksonville](https://dtjax.com/blog/explore-dtjax-on-the-skyway/) · [Duval County Courthouse](https://www.duvalclerk.com/about/office-locations) |
| Central | [Jacksonville Symphony](https://www.jaxsymphony.org/visit/) · [Riverfront Plaza](https://dtjax.com/venue/the-landing/) · [Northbank Riverwalk](https://www.visitjacksonville.com/directory/northbank-riverwalk/) |
| James Weldon Johnson Park | [James Weldon Johnson Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/james-weldon-johnson-park) · [MOCA Jacksonville](https://dtjax.com/artwalk/moca/) |
| Rosa Parks | [JTA station guide](https://jtafla.com/transit-services/skyway/) · [FSCJ Downtown Campus](https://www.fscj.edu/docs/default-source/campuses/campus-maps/downtown-campus-map.pdf#page=1) |
| San Marco | [St. Johns River Park and Friendship Fountain](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/st-johns-river-park) · [Downtown Jacksonville](https://dtjax.com/blog/explore-dtjax-on-the-skyway/) |
| Riverplace | [Downtown Jacksonville](https://dtjax.com/blog/explore-dtjax-on-the-skyway/) · [JTA station guide](https://jtafla.com/transit-services/skyway/) |
| Kings Avenue | [Kings Avenue garage](https://dtjax.com/poi/jta-kings-ave-garage-lot/) · [JTA station guide](https://jtafla.com/transit-services/skyway/) |

## Brooklyn, Riverside and Avondale

| Station | Local references |
| --- | --- |
| Brooklyn | [Winston Family YMCA](https://fcymca.org/locations/winston-family-ymca/) · [Northbank Riverwalk](https://www.visitjacksonville.com/directory/northbank-riverwalk/) |
| Arts Market | [Cummer Museum of Art and Gardens](https://www.cummermuseum.org/cummer-museum-gardens/) · [Riverside Arts Market](https://www.visitjacksonville.com/events/riverside-arts-market/) |
| Five Points | [Riverside Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/riverside-park) · [FIVE](https://www.fivejax.com/visit) |
| Memorial Park | [Life at Memorial Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/memorial-park) |
| Stockton | [Church of the Good Shepherd](https://www.goodshepherdjax.org/pool) |
| Park & King | [Riverside Baptist Church](https://jaxhistory.org/riverside_baptist_church/) · [King Street restaurants](https://www.visitjacksonville.com/directory/riverside-liquors-the-restaurant-in-riverside/) |
| St. Vincent’s | [Ascension St. Vincent’s Riverside](https://healthcare.ascension.org/locations/florida/fljac/jacksonville-ascension-st-vincents-riverside/departments/dillon-building/primary-care) |
| Willow Branch | [Willowbranch Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/willowbranch-park) · [Willowbranch Rose Garden Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/willowbranch-rose-garden-park) |
| Edgewood | [Adams Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/adams-park) |
| Shoppes of Avondale | [Boone Park south playground](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/boone-park) · [St. Johns Avenue dining](https://www.openstreetmap.org/#map=18/30.296768/-81.704142) |

## Springfield and the Northwest

| Station | Local references |
| --- | --- |
| Klutho Park | [Trolley Track Exhibit at Klutho Park](https://www.visitjacksonville.com/blog/springfield-historic-neighborhood-tour/) · [Springfield Disc Golf Course](https://www.sparcouncil.org/visitspringfield) |
| Main Street | [Springfield Historic Neighborhood Tour](https://www.visitjacksonville.com/blog/springfield-historic-neighborhood-tour/) |
| 8th & Main | [Henry John Klutho House](https://www.visitjacksonville.com/blog/springfield-historic-neighborhood-tour/) · [Strings Sports Brewery](https://stringssportsbrewery.com/) |
| UF Health | [UF Health Jacksonville](https://ufhealthjax.org/locations/uf-health-jacksonville) · [UF Health Proton Therapy Institute](https://www.floridaproton.org/contact) |
| Ritz Theatre | [Ritz Theatre and Museum](https://theritz.jaxevents.com/museum/) · [LaVilla School of the Arts](https://dcps.duvalschools.org/o/lavilla/page/about-us) |
| Edward Waters | [Edward Waters University](https://www.ew.edu/) · [Centennial Hall](https://www.ew.edu/ewu-library/) |
| Durkeeville | [S-Line Rail Trail](https://www.groundworkjacksonville.org/emerald-trail/s-line/) · [J. P. Small Memorial Stadium](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/james-p-small-park) |

## San Marco

| Station | Local references |
| --- | --- |
| Baptist Medical | [Baptist Medical Center campus map](https://cdn.baptistjax.com/image/upload/v1696025555/Baptist%202.0/BMCJ_CampusMap_Brochure.pdf#page=1) |
| San Marco Library | [San Marco Branch](https://jaxpubliclibrary.org/locations/san-marco-branch) · [Southside Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/southside-park) · [Jack Rabbits](https://www.visitjacksonville.com/directory/jack-rabbits-restaurant-nightlife-w-meeting-space/) |
| San Marco Square | [San Marco walking tour](https://www.visitjacksonville.com/blog/san-marco-historic-neighborhood-tour/) · [Theatre closure](https://www.jaxdailyrecord.com/news/2022/dec/28/san-marco-theatre-announces-it-is-closing/) |

## Bay Street and the Eastside

| Station | Local references |
| --- | --- |
| Florida Theatre | [Decca Live and SIP](https://dtjax.com/organizer/decca-live/) |
| Shipyards | [Jacksonville Naval Museum and USS Orleck](https://www.visitjacksonville.com/directory/jacksonville-naval-museum-uss-orleck/) |
| Veterans Arena | [Jacksonville History Center](https://jaxhistory.org/history-center-campus/) · [Jumbo Shrimp ballpark directions](https://www.milb.com/jacksonville/ballpark/getting-to-the-game) |
| East Bay Street | [Shipyards site plan](https://dia.jacksonville.gov/cms/getattachment/9940d340-eb78-4c67-a906-a063843760c2/20230511_DDRB-AGENDA-PACKET#page=169) · [Metropolitan Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/metropolitan-park) |
| EverBank Stadium | [Jaguars stadium map](https://static.clubs.nfl.com/image/upload/v1756840626/jaguars/gpngjohtbd67vseu5zak.pdf#page=1) · [Shipyards site plan](https://dia.jacksonville.gov/cms/getattachment/9940d340-eb78-4c67-a906-a063843760c2/20230511_DDRB-AGENDA-PACKET#page=169) |
| A. Philip Randolph | [Buster Ford Checkerboard Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/buster-ford-checkerboard-park) · [Heritage Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/specialty-parks) |

## Downtown campuses

| Station | Local references |
| --- | --- |
| UF Jacksonville | [Lift Ev’ry Voice and Sing Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/lift-ev-ry-voice-and-sing-park) |
| FSCJ Downtown | [FSCJ Downtown Campus](https://www.fscj.edu/docs/default-source/campuses/campus-maps/downtown-campus-map.pdf#page=1) |

## Arlington and Regency

| Station | Local references |
| --- | --- |
| Mathews Bridge | [EverBank Stadium, Lot A](https://static.clubs.nfl.com/image/upload/v1756840626/jaguars/gpngjohtbd67vseu5zak.pdf#page=1) |
| University & Arlington Expy | [College Park shopping center](https://www.jaxdailyrecord.com/news/2023/sep/20/winn-dixie-returns-to-college-park-in-arlington/) |
| Old Arlington | [The Crossroads historical marker](https://www.hmdb.org/m.asp?m=143895) |
| Jacksonville University | [Swisher Theater and Terry Concert Hall](https://www.visit.ju.edu/music/facilities-and-resources.php) |
| Cesery Boulevard | [JTA Route 50](https://www.jtafla.com/media/3j4mnt3l/bus-25091-route-50-may-2025.pdf#page=1) |
| Arlington Road | [Christ the King campus](https://ctkcatholic.com/) |
| Townsend Boulevard | [JTA Route 23](https://jtafla.com/media/agxohxeb/bus-26028-route-23-november-2026.pdf#page=1) |
| Regency Square Mall | [Regency Square Hub](https://www.jtafla.com/media/hbjlikqb/bus-26048-route-109-red-line-november-2026-v2.pdf#page=1) |

## Northside

| Station | Local references |
| --- | --- |
| Boulevard & MLK | [Catherine Hester McNair Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/catherine-hester-mcnair-park) |
| Gateway | [Gateway Transit Hub](https://jtafla.com/media/hjujdpqz/bus-25092-route-51-may-2025.pdf#page=1) · [Gateway Town Center](https://www.jaxdailyrecord.com/news/2024/jul/09/hibbett-sports-is-expanding-at-gateway-town-center/) |
| Lem Turner & Rowe | [Lake Forest Post Office](https://www.postallocations.com/fl/jacksonville/lake-forest) |
| Riverview | [Riverview Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/riverview-park) |
| Capper Road | [Green Line to Armsdale Park and Ride](https://www.jtafla.com/media/xlwp4d4y/bus-26046-route-102-green-line-november-2026-v2.pdf#page=1) |
| FSCJ North | [North Campus dental clinic, Building A](https://www.fscj.edu/docs/default-source/campuses/campus-maps/north-campus-map.pdf#page=1) · [North Campus Library](https://library.fscj.edu/hours) |

## Westside

| Station | Local references |
| --- | --- |
| FSCJ Kent | [Kent Campus gallery, Building E](https://www.fscj.edu/art-galleries) · [Kent Campus Library](https://library.fscj.edu/hours) |
| Shirley Avenue | [Cardinal Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/cardinal-park) |
| Wilson Boulevard | [Cedar Hills Shopping Center](https://www.jaxdailyrecord.com/news/2026/jan/15/aldi-on-blanding-boulevard-opening-jan-22/) |
| Blanding & 103rd | [JTA Route 30](https://jtafla.com/media/1osbnvpx/route-30-january-2025.pdf#page=1) |
| Morse Avenue | [Orange Line to Orange Park Mall](https://sustainability.jtafla.com/fcf/destinations/shopping/) |

## Southside and UNF

| Station | Local references |
| --- | --- |
| Philips & St. Augustine | [Douglas Anderson School of the Arts](https://dcps.duvalschools.org/o/dahs/page/about-douglas-anderson-school-of-the-arts) |
| Emerson Street | [Walmart Supercenter on Philips Highway](https://www.walmart.com/store/3309-jacksonville-fl) · [Blue Line](https://www.jtafla.com/media/vkadbwra/bus-26047-route-107-blue-line-november-2026-v2.pdf#page=1) |
| University Transit Hub | [Blue Line to Avenues Walk](https://www.jtafla.com/media/vkadbwra/bus-26047-route-107-blue-line-november-2026-v2.pdf#page=1) |
| JTB Park & Ride | [Philips Highway and JTB park and ride](https://www.jtafla.com/rider-guide/getting-around/park-n-ride/) |
| Baymeadows Road | [Redwire headquarters](https://rdw.com/locations/jacksonville/) · [JTA Route 28](https://ride.jtafla.com/media/sn2hrjku/bus-25107-route-28-january-2026.pdf#page=1) |
| FSCJ Deerwood Center | [Deerwood Center Library](https://library.fscj.edu/hours) · [Deerwood Village Shopping Center](https://www.publix.com/locations/1841-deerwood-village-shopping-center) |
| Beach & Southside | [Red Line to Jacksonville Beach](https://sustainability.jtafla.com/fcf/rider-tools/view-all-lines/red/) |
| St. Johns Bluff | [Apna Bazar](https://www.visitjacksonville.com/directory/apna-restaurant-pakistani-indian-cuisine-specialty-food-shopping/) |
| FSCJ South | [South Campus Library and the Wilson Center](https://www.fscj.edu/docs/default-source/campuses/campus-maps/south-campus-map.pdf#page=1) |
| University of North Florida | [Thomas G. Carpenter Library](https://tour.unf.edu/index.html) · [Delaney Student Union](https://www.unf.edu/studentunion/facility-and-organization/maps.html) · [J. B. Coxwell Amphitheater](https://events.unf.edu/jb_coxwell_amphitheater) |
| St. Johns Town Center | [Midtown Parkway at Town Center Parkway](https://www.simon.com/mall/st-johns-town-center/about) |

## Airport corridor

| Station | Local references |
| --- | --- |
| Dunn Avenue | [Highlands Regional Library](https://jaxpubliclibrary.org/locations/highlands-regional) |
| Biscayne & Duval | [Pecan Park Road at Biscayne Boulevard](https://www.openstreetmap.org/#map=18/30.466208/-81.670657) · [International Airport Boulevard](https://www.aaroads.com/guides/fl-243) |
| River City Marketplace | [River City Marketplace](https://www.visitjacksonville.com/directory/river-city-marketplace/) · [River City Marketplace dining](https://www.visitjacksonville.com/blog/dining-guide-for-jacksonvilles-shopping-centers/) |
| Airport Road | [Airport hotel district](https://www.hilton.com/en/hotels/jaxhshx-hampton-suites-jacksonville-airport/) |
| Jacksonville International Airport | [Jacksonville International Airport terminal](https://www.flyjacksonville.com/Content.aspx?id=432) · [JAX Art Gallery](https://jaxairportarts.com/) |

## Cecil corridor

| Station | Local references |
| --- | --- |
| 103rd & Ricker | [Oak Hill Village](https://www.slategroceryreit.com/property/oak-hill-village/) |
| Old Middleburg Road | [Lynn Park](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/lynn-park) |
| Connie Jean Road | [103rd Street Sports Complex](https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/103rd-street-sports-complex) · [Kart track](https://www.northflkarting.com/track-configuration/) |
| Cecil Commerce Center | [Amazon Fulfillment Center JAX3](https://www.jaxdailyrecord.com/news/2026/jan/15/amazon-138-million-conveyor-upgrade-approved-in-west-jacksonville/) |
| FSCJ Cecil Center | [FSCJ Cecil Center North](https://library.fscj.edu/hours) · [Commercial Vehicle Driving program](https://www.fscj.edu/campuses/cecil-center) |

## The Beaches

| Station | Local references |
| --- | --- |
| Kernan Boulevard | [Kernan Square](https://www.sleiman.com/property/kernan-square/) |
| Hodges Boulevard | [Target Jacksonville East](https://www.target.com/sl/store/1921) |
| San Pablo Road | [Intracoastal Plaza](https://www.publix.com/locations/433-intracoastal-plaza) |
| Penman Road | [Penman Park](https://www.jacksonvillebeach.org/Facilities/Facility/Details/Penman-Park-26) · [Wingate Park](https://www.jacksonvillebeach.org/Facilities/Facility/Details/Wingate-Park-17) |
| Jacksonville Beach Pier | [Seawalk Pavilion](https://www.visitjacksonville.com/directory/seawalk-pavilion/) · [Beaches Museum](https://beachesmuseum.org/) |
| Neptune Beach | [Jarboe Park](https://www.visitjacksonville.com/directory/jarboe-park/) · [Davis Street beach access](https://www.visitjacksonville.com/directory/davis-st-ocean-front-public-beach-access/) |
| Beaches Town Center | [Seahorse Oceanfront Inn](https://www.beachestowncenter.com/post/stay-beachfront-at-the-seahorse-oceanfront-inn) · [Lemon Bar](https://www.visitjacksonville.com/directory/lemon-bar/) |
