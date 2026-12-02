# Groovebox editor and homepage player

The homepage player opens on House. It exposes four drum lanes, one bar at a time, and switches to the second bar as playback advances. Its link opens the full editor with the current pattern. In the editor, Share writes a URL containing both bars and the control settings. Both surfaces render their controls in the initial HTML and defer sample requests until Play.

## Production design check

Checked the homepage and `/examples/groovebox` against the Phase 76 plans and the full and compact instruments in `.planning/DESIGN-HANDOFF/02 Groovebox.dc.html`. The screenshots show the instrument itself. Chromium used desktop input at 1280 pixels and touch input at 390 and 320 pixels, with light and dark system themes at each width.

| Route | Expected from the handoff | Observed in the build | Deviation |
| --- | --- | --- | --- |
| Homepage | Compact instrument below the tagline and existing calls to action | Hero and its three actions, compact instrument, feature cards, then existing home content | None |
| Homepage | Play, three presets, editable drum grid and link to the full version | Four lanes × 16 steps, three presets, one link in the instrument. The main content contains eight visible links including the existing three hero actions. | None |
| Full editor | Transport, presets and Share, grid, bass and lead controls, master effects | Six lane headers, 32 steps per editable lane, lead arp ribbon, mute/solo per lane, three delay controls and one reverb send. The page links to Transport and Sequencer and Effects Chain. | None |
| Both | Playhead spans all lanes | Measured 184 pixels across the four homepage rows and 276 across the six editor rows. Both advanced on Play and stopped on Stop. | None |
| Both | Keep labels visible while narrow grids scroll | At 1280 pixels all 32 editor steps and all 16 compact steps fit. At 390 and 320 pixels the grids scroll within their panels. Touch cells and full-editor mute/solo controls measured 44 × 44 pixels. Document width matched the viewport on every route. | None |
| Both | Light and dark themes, immediately editable without audio initialization | Both themes rendered the House grid in the initial HTML. All 12 checks had zero pre-play audio requests, browser exceptions or hydration warnings. | None |

During the check, the full editor originally clipped its second bar on desktop. Removing the right outline for this route and reducing the grid's desktop minimum exposed both bars. Production hydration also exposed a pre-existing mismatch in the shared documentation footer. The generated size of the full documentation download now remains visible after a fresh load and after following the homepage link into the editor.

## Additional desktop engines

Firefox 146.0.1 played House on the first click, advanced to step 21 and measured 0.362 on the master meter. Stop returned the playhead to its idle position and the meter to zero. The initial headless run lacked a usable audio output. In that run a plain Web Audio oscillator also stayed suspended at audio time zero. Giving the browser process the desktop audio socket allowed both the control tone and the instrument to play.

WebKitGTK 2.52.6 ran the same production page in an ephemeral browser context on a virtual X11 display. A trusted Play click advanced through all 32 steps in five seconds with a measured peak of 0.434. A trusted Stop click returned the playhead to idle and the meter stayed at zero in the final 0.9-second sample. Safari on iOS remains a separate listening and device check.

## Screenshots

| Viewport | Full editor | Homepage player |
| --- | --- | --- |
| 1280 | [Light](screenshots/full-1280-light.png) · [Dark](screenshots/full-1280-dark.png) | [Light](screenshots/hero-1280-light.png) · [Dark](screenshots/hero-1280-dark.png) |
| 390 | [Light](screenshots/full-390-light.png) · [Dark](screenshots/full-390-dark.png) | [Light](screenshots/hero-390-light.png) · [Dark](screenshots/hero-390-dark.png) |
| 320 | [Light](screenshots/full-320-light.png) · [Dark](screenshots/full-320-dark.png) | [Light](screenshots/hero-320-light.png) · [Dark](screenshots/hero-320-dark.png) |

Seth's listening checkpoint covers the presets' feel and balance. The companion [engine summary](76-01-SUMMARY.md) records signal measurements by lane and preset.
