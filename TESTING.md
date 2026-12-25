# Testing summary

## What was checked

**Simulation unchanged.** `js/sim.js`, `js/events.js`, `js/insure.js` and `js/data.js` are byte-identical to the original build (checked with `cmp`).

**Same books, same outcomes.** `node tests/sim-regression.mjs` plays five seeded games to the end with scripted decisions and compares a hash of the whole saved state with the original build's (`tests/sim-baseline.json`). Result: **PASS for all five seeds**, both with the new story layer active (`--story`) and without it. The story layer produced 32 to 46 diary entries per game without moving a single number.

**Old saves.** A save made by the original build (month 22, no `S.story`) loads, gets a story created on the fly, does not replay "first harvest", and plays on through a month end with its report.

**Full flow in a browser.** Headless Chromium (software WebGL) ran: title screen, Start a New Enterprise, Sunil's welcome, Marg's tutorial, several month ends with moments, reports, claims and event encounters (choices picked by keyboard and mouse), settings, the almanac, observation mode shots, and the ending. No page errors or console errors were raised.

**Screens reviewed by eye** at 1280×800 and 390×844 (phone): title, farm HUD, every record (Finance, Paddocks, Flock, Market, Weather, News, People, Homestead, Insurance), each encounter tier, the Rural Wire dispatch, month report, claim dossier, moments, the ending, and the 3D atmospheres (drought dust and dust devils, creek mist, bushfire smoke and burnt hills, flood over Creek Flat, seasonal light at dawn, midday, dusk and night).

**Artwork loading (28 November 2026).** Tested on the exported single file itself, opened from disk in Chromium, as well as the development build. Test cards (plain labelled rectangles, not shipped) stood in for all eleven portraits, one expression, an event scene, a season band and the title painting.

| Build | Eleven portraits | Expression fallback | Title, coach, People, encounter | Stray requests |
|---|---|---|---|---|
| Single file, art embedded | 11 of 11 | `diane-stern` used when present; `diane-concerned` → neutral; `tom-hurt` → neutral | all show the art; Marg's coach portrait 120 × 160 | none |
| Single file, no art | monograms | → initials | monograms, live farm | none |
| Single file built `--loose`, art in `assets/` beside it | 11 of 11 | as above | all show the art | one not-found per missing picture (expected) |
| Development build, `installed.json` empty and strict (the state that hid all art before) | 11 of 11 | as above | all show the art | one not-found per missing picture (expected) |

`tools/scan-assets.mjs` flagged a deliberately misnamed `Marg Kelly.PNG` and suggested `characters/marg.webp`. A second bug turned up and was fixed: a loaded portrait or scene was painted underneath its monogram or painted-plate fallback, so even working art would have stayed invisible.

**The OzBot look, goal, radio, weather and photo textures (4 December 2026).** `npm test` passes: the five regression books are identical, the story, saves and linked tests pass, and `tests/goal-test.mjs` (6 tests) checks that the goal banner and the weather chip follow real state in the classic, story and linked games and never write to it. `dist/kd-linked.mjs` rebuilt byte-identical. `node tools/build-web.mjs` builds `_site/` with the 14 textures and three ambience files in it.

Headless Chromium (software WebGL, 1440 × 900) ran the standalone game and the linked game inside a small stand-in hub page: title screen, HUD, Finance record, menu, yard and shed close-ups, and forced weather (dry winter with frost, soaking winter rain, spring storms, summer storm, drought with a low dam). No page errors. In the stand-in hub the radio widget showed the hub's station, the farm added no music, and the goal read "Build the farm's net worth while the nation's economy shifts around you" with the bar at the share of the way to the next million. Screenshots are in the project's `polish/screenshots/farm/` folder (not in this repository).

Draw cost for one frame, from `renderer.info`, High quality, the same farm and camera before and after:

| View | | Draw calls | Triangles | Textures | Geometries | Programs |
|---|---|---|---|---|---|---|
| Whole farm | before | 834 | 8,017,932 | 38 | 613 | 124 |
| | after | 820 | 8,020,180 | 58 | 604 | 126 |
| Yard close-up | before | 618 | 8,008,176 | 38 | 613 | 124 |
| | after | 606 | 8,010,736 | 58 | 604 | 126 |

Draw calls fell because the fuel drums now share one material. The tufts are one instanced mesh (about 2,300 triangles, none on Low). Of the 20 extra textures, 14 are the photographs (512 px with mipmaps, about 1.4 MB each in graphics memory) and the rest are 1 × 1 stand-ins and per-material copies that share the same image. Each photograph is decoded off the main thread and uploaded on a frame of its own after the farm is drawing.

**Playtest fixes (25 December 2026).** `npm test` passes: the five regression books are identical, and the story, saves, report (`tests/report-test.mjs`, 9 tests, new), linked (17 tests) and goal tests pass. The hub's own 69 unit tests pass with the rebuilt `dist/kd-linked.mjs` in a scratch copy of the hub.

In headless Chromium (software WebGL, 1440 × 900), with this build put in place of `farm/` in a copy of the built hub site (seed 7, Treasurer; crises were left on, though none landed in the final run): the old build was thrown out of the hub at the first month-end card ("The farm came back at 2027-04, but the map expected 2027-03"). The new build played March to November 2027, nine months in a row, with the hub's date and the farm's month equal after every month and no console errors, through decision cards, a "Header breakdown" claim card (queued by the test for June, since the seeded one did not fall in this run), the year-end card, leaving and reopening the farm, and a Budget owed on the map. The farm's cash rate, inflation and dollar matched the hub's bar in every month it was still trading. Sowing six paddocks of cotton on borrowed money then put the farm into receivership: the report said what the bank sold and that it would not lend, no cards followed, and "Back to the map" closed the frame cleanly.

Standalone, with real clicks: a chip on the April report and on a "Stock theft" claim card opened the concept under the chip and the month end carried on. A plain drag moved the view; Shift-, Cmd-, Ctrl- and Alt-drag turned it. A tab closed with Esc left Enter free to finish the month.

Not checked here: touch gestures on a real phone or tablet, and a real Mac trackpad (the drag checks used a synthetic mouse). After a linked farm ends in receivership its gauges keep the last month's economy, since a finished farm is no longer updated.

## Unresolved or untested

- **Real GPU performance is untested.** All browser runs used software rendering, which is far slower than any real machine. The new effects are small (under 900 point sprites and one water plane), and adaptive quality still applies, but frame rates on a real laptop or phone have not been measured.
- **Placeholder art and sound.** Portraits are monogram frames, event scenes play over the live farm, and the soundscape is synthesised until files from `ART_ASSET_SPEC.md` are supplied.
- **Art embedding is tested with test cards only.** Real commissioned files have not been through it yet. A large set could push the single file past about 16 MB, the limit for publishing it as a web page; the embed tool warns when that happens.
- **Low quality skips the grade.** On the Low setting post-processing is off, so heat shimmer, mist, dust and smoke tints in the grade are not shown (the particles still are).
- **Paddock label overlap.** On some camera angles a paddock's floating label can sit behind the dock at the bottom of the screen.
- **Marg's portrait** is a monogram frame until `characters/marg.webp` is supplied. She appears in the tutorial coach panel, People and the Almanac; no event is fronted by her, so she has no encounter scene.
- **Smoke and floodwater** were tuned from screenshots only; they may want a final pass on a real screen.
- **Audio** was checked for errors and scheduling only; headless runs cannot listen to the mix.
- **Photo textures and weather were judged from software-rendered screenshots.** Frame rates could not be measured (the test machine was shared and frames took seconds), only the draw counts above. The textures add about four texture reads per ground pixel; on a weak GPU, `localStorage['kurrajong-phototex'] = 'off'` turns them off, and Low quality drops the tufts.
- **The radio and its weather bed were not heard.** Station, track changes, the hub handover and the ambience calls were checked by state only.
- **Framed by the real hub** was tested against a stand-in page that configures `OzUI.radio` as the hub does, not the hub itself.
- **The single-file export** embeds the textures but not the three ambience files, so that build has music and no rain or fire sound.
