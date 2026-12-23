# Skyway Tycoon gameplay review

**9.2/10 across eight criteria.** The biggest improvement comes just after Five Points opens. With 414 riders to go, you can put $600,000 into the station or cut the fare and save that cash for track. You can check either offer, see how it affects profit and get back to your plan.

[Play locally](http://127.0.0.1:5173/) · [Try the game-day arrival](http://127.0.0.1:5173/#everbank-replay) · [Earlier first-session review and research](DESIGN-HISTORY.md#research-that-changed-a-decision)

## Scorecard

I used the eight criteria from the earlier review and gave each equal weight. This pass went further, through a campaign win and the first regional grant. The starting scores reflect the build I played at the beginning of this pass. A 5 means you can finish with guesswork. A 9 means the reviewed task has a clear next move, visible consequences and a way to reconsider before committing. For Jacksonville identity, I looked for places and local events that change what you see and what you do.

| Criterion | Start | Now | What earned the score |
| --- | ---: | ---: | --- |
| Teaching | 7.5 | 9 | The mayor explains who needs the route, gives a price and offers a free review or an independent start. |
| Objectives | 7.5 | 9.5 | The city goal gives way to the next funding requirement, then to unfinished regional routes. |
| Visual hierarchy | 8 | 9 | Route, cost and decision stay together. The letter and local context follow the price. |
| Strategic feedback | 7 | 9.5 | Two viable paths to the first grant show the cost of keeping more cash on hand. A capacity warning explains why a new line can leave people waiting. |
| Phone usability | 6.5 | 9 | At 320 × 568 the forecast and confirmation fit together. Both stops remain visible above the editor. |
| Navigation and recovery | 6 | 9 | A trip through Finances and Trains preserves a bend, Undo and the current balance. Keyboard controls work during replay. |
| Construction | 8 | 9 | Changing the alignment updates the exact price. The quote accounts for immediate grants and checks that you can afford construction up front. |
| Jacksonville identity | 8.5 | 9.5 | The opening route follows Water Street and Riverside Avenue. On game day the stands fill, fans cheer and both EverBank boards answer. |
| **Mean** | **7.4** | **9.2** | Rounded to one decimal place. |

These are my design judgments from play and code review. No first-time players took part. Prices, demand and game dates below come from the simulation.

## 1. Start with a reason to build

The [earlier briefing](previews/review/before-05-phone-brief.jpg) asked the player to draw a route the game had already prepared. Mayor Brooks now explains the two-way commute and offers **Review LaVilla → Brooklyn**. The player can change the track before paying or choose another neighborhood. Both choices leave the clock paused.

![Opening briefing with the route drawn between LaVilla and Brooklyn, the first grant and both choices](previews/review/phone-brief.jpg)

On opening Friday the city has $25 million and 4,867 daily riders. The Brooklyn proposal costs $3.45 million. It adds 918 riders and about $64,700 in monthly profit. The [opening receipt](previews/review/phone-open.jpg) confirmed the 918-rider increase. That leaves 1,715 to earn the first grant.

## 2. Check the price without losing the map

![The editable Brooklyn alignment alongside a breakdown of track cost, station cost and the projected balance](previews/review/desktop-quote.jpg)

At 320 × 568 the previous buy button sat over the controls. The revised panel puts the price immediately below the estimate. The camera fits the curved line into the space left by the tools. Long letters and secondary details still scroll.

| Before, 320 × 568 | Revised, 320 × 568 |
| --- | --- |
| ![Purchase button obscures the editing controls](previews/review/before-07-small-quote.jpg) | ![The compact estimate and both station markers are visible with the price below](previews/review/small-quote.jpg) |

[390 × 844 quote](previews/review/phone-quote.jpg) · [844 × 390 landscape quote](previews/review/landscape-quote.jpg) · [Small-screen briefing](previews/review/small-brief.jpg)

## 3. Change your mind

Previously, checking funds could [drop the player back into Inspect](previews/review/before-04-lost-route.jpg). I bent the track, checked [Finances](previews/review/finances.jpg) and returned to the [same $3.406 million route](previews/review/returned-draft.jpg). In a second check I bought a sixth train for $1.25 million while away. On return the alignment stayed put and the projected balance fell to $20,344,000. Undo restored the $3.45 million route and kept the sixth train.

The editor holds a draft in the current tab. Leaving the editor for the map, replacing the plan or reloading clears it. The city save records completed work. If storage is unavailable, Continue still works within that session.

## 4. Earn the first $8 million

Brooklyn to Five Points cost $3.407 million and brought daily ridership to 7,086. I played both [offers at Five Points](previews/review/phone-choices.jpg) from equivalent opening cities.

| Decision | Daily riders | Monthly profit | Cash after grant |
| --- | ---: | ---: | ---: |
| [Upgrade the station](previews/review/phone-upgrade.jpg) for $600,000 at the $2 fare | 7,629 | $400,434 | $25,543,000 |
| [Lower the fare](previews/review/phone-fare.jpg) to $1.50 | 7,600 | $287,076 | $26,143,000 |

Both clear 7,500. The [fare result](previews/review/fare-award.jpg) leaves $600,000 more for the next extension. The upgrade earns $113,358 more each month at opening-day demand. The mayor then [makes the case for Avondale](previews/review/phone-award.jpg). The recommendation can change with the network. A costly river crossing may still require running service to raise cash.

## 5. See what happens at EverBank

An [early replay](previews/review/scoreboard-replay.jpg) had two animated scoreboards facing empty seats. Now groups fill the stands before kickoff, leaving the aisles open. They disperse over the hour after the whistle. Attendance follows a fictional home-game schedule independently of train ridership. The station still needs enough trains to handle [passengers waiting for seats](previews/review/capacity.jpg).

![Both end-zone boards display DUUUVALLL! with the Skyway platform beside the filled stands](previews/review/crowd-replay.jpg)

In the [replay](http://127.0.0.1:5173/#everbank-replay), press **Play**, then **3** for Scoreboards. I checked camera switching, Tab and Space on a focused control, and exit with the city's figures intact. The [fixed-angle view](previews/review/compat-stands.jpg) shows seated fans. The crowd in the stands raises its arms in 3D with motion enabled. This pass checked the visual timing and controls. I did not independently evaluate the audio mix.

## 6. Keep building after the win

I finished the Chrome campaign with 16 stations, ten trains, all six neighborhoods served, **15,598 daily riders** and about **$818,600 in monthly profit**. The [victory message](previews/review/win.jpg) offered Keep building. Initially that led to [All milestones reached](previews/review/post-win.jpg) with regional routes still locked.

The new goal bar tracks the requirement furthest from completion. City milestones explains how the 7 PM count works. I reloaded the city and ran service.

| [After the win](previews/review/phone-region.jpg) | [One completed day](previews/review/phone-day-one.jpg) | [Two completed days](previews/review/phone-day-two.jpg) |
| --- | --- | --- |
| Arlington needs a 7,500-rider day and $45,000 in fares. | 15,598 riders qualify. Fares stand at $31,196. | $62,392 unlocks Arlington's $18 million. Regency is next at $125,000 in fares. |

After the sixth funding tier, the goal tracks unfinished routes until all ten awards are earned. A [separate simulation test](tests/advice.test.js) continued through every award with positive cash and profit and verified the save after reload.

## Verification and limits

- Chrome checks used separate test cities at 1366 × 768, 390 × 844, 320 × 568 and 844 × 390. The small sizes were simulated viewports. The screenshots above include detail crops of the editor and the win message.
- All **179 Node tests** passed, including [forecast and camera](tests/project-forecast.test.js), [editor recovery and keyboard](tests/session.test.js) and [stadium crowd](tests/stadium-seats.test.js) checks. The production build succeeded. Vite flagged the main JavaScript bundle at 1.12 MB minified, 365 kB compressed. [Verification commands](README.md#verification) include separate browser scripts, which were not part of the Node run.
- The tightest layout has little room for map gestures. A physical phone test should check target accuracy near the plus signs. First-time comprehension, screen-reader navigation of the map and performance on older hardware remain unmeasured.
