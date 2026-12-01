# Pathos IoT design record

## Original photo deck restored

The build photographs again follow the scroll-driven U-shaped path from
`6cfb566`: neighbouring cards bank, recede and flip to their marble backs.
The original dwell curve, spring, sticky range and swipe motion are restored.
Current brand typography, SVG controls and palette remain. Reduced motion
keeps scroll-driven photo selection without banking or spring movement;
rendering stops offscreen and in background tabs.

## Native guided film and decoded-frame motion

Restoring the pinned layout did not address the guided renderer's quality:
it enlarged a 720p, ten-sample-per-second sequence, and its small image window
could fall behind scrolling. The guide now uses a newly rendered native
1920 × 1080, 60fps movie with all 2,880 original rig frames and two-frame GOPs.
The export converts to standard BT.709 video colour so Safari decodes and
seeks correctly, while retaining the native master for reproducibility.
The browser compositor paints the visible video directly; frames are neither
enlarged from the old preview nor crossfaded between different model poses.
One in-flight seek and a latest-target queue avoid continually cancelling
decodes. Labels and published progress follow the frame actually decoded.
Chapter changes and the final settled decode publish immediately, so controls
cannot remain on a previous picture after the render loop stops.

Time-based critically damped scrolling softens starts, reversals and settling
without introducing autonomous playback. Reduced motion keeps direct user
scrubbing. Optional Play uses the media clock and decoder's frame callback,
with no competing animation clock. The guide pauses offscreen, prepares only
near the hardware section, and retains the existing manual/adaptive 3D policy.
Legacy images remain a clearly identified media-error fallback.

Verification includes real scroll motion, decoded frame counts, maximum gaps,
forward/reverse requests, rest/offscreen suspension, native resolution, all
original frame/page timings and Chrome/Firefox/WebKit behavior. Browser-engine
checks do not substitute for a physical Mac or phone GPU measurement.

## Original pinned Blender and app tours restored

The linked `pathos-landing-tau.vercel.app` source matches commit `6cfb566`.
Its Blender scroll mapping, 1080svh/980svh track, sticky full-height stage,
in-picture shot titles and internal chapter rail are restored. The app tour
again uses the original 340vh/300vh track, four screenshot ranges and alternating
turns at each screen boundary. Scrolling in either direction updates both tours;
the MacBook display retains the original film-frame screen changes.
Reduced motion keeps this user-driven scrubbing and removes its easing rather
than silently disabling scrolling; automatic 3D promotion remains conservative.

The recent Pathos fonts, buttons, engraved planet, form fixes and single native
project-video controls remain. Guided-first/adaptive 3D and truthful mode tabs
remain; optional Play and Scroll controls sit inside the original Blender bar.
The previous release is retained on `backup/pre-scroll-restoration-11622fe`.
Browser verification now tests real forward/reverse scrolling, all four app
screens, turning motion, pinned geometry, and every MacBook display state.

## Cinematic hardware and Wispr reference adaptation

The supplied Wispr Flow document is a visual reference, not a replacement brief.
Its EB Garamond 400 display type, Figtree reading/UI type, flat 2px control edges,
12px control corners, 32px existing panels and short 160–300ms motion are adapted
to Pathos's existing palette. Primary actions use muted lilac with charcoal text;
gold marks active states and hover. Cream paper and dark stone surfaces remain.
The reference's forest/orange colors, page geometry and prohibition on 3D do not
apply. Pill shapes remain for segmented tabs and badges. Display type avoids
synthetic weight and uses readable multiline leading rather than compressed .85.

Only the hardware study's presentation returns to a full-width cinematic player
with the original shot titles over its picture. On smaller views, shot copy flows
below the image. The adaptive policy and optional play, seek and scroll controls
remain; no mandatory long scroll stage returns. Other section layouts and prior
accessibility fixes are preserved. The portable social preview outlines the same
EB Garamond and Figtree fonts used by the interface.

## Accessibility and adaptive hardware revision

The external review was checked against the rendered current site by a council
covering media, forms/navigation, compact stories, hardware runtime, hardware
interface, and independent browser design QA. The six-font partner claim was
stale: the strip already used two local families. Raw counts of historical CSS
values were treated as maintenance evidence, not proof that every rule was
visible or wrong.

The active interface now consumes `design-tokens.css`: shared palette, root-
relative type, spacing, focus, targets, radii and 160–300ms interaction timings.
The CSS compiler also converts legacy HTML font declarations to `rem`; canvas
geometry remains pixels. Enlarged type causes intrinsic grids to reflow rather
than reducing text or clipping it. Navigation uses matching 640/900/1100px
layout boundaries, with a shorter landscape header. Genuine inline prose links
are exempt from the standalone 44px target rule.

A dark floor under the hero preserves the marble while making its gold words
readable across sampled video frames. Surface-aware focus colors share one
3px/3px ring geometry. A visible film control respects deliberate pause and
reduced motion. The project film uses one native playback interface, including
seeking; its duplicate custom timeline has been removed. Form summaries update as fields are corrected;
pointer navigation does not focus whole sections. Reusable SVG controls replace
decorative arrow characters in the interactive controls.

Software screens and field photographs use direct controls instead of pinned
scroll runs. The hardware player used a compact two-column section on wide screens
before the cinematic revision above. Guided Visual and 3D Walkthrough tabs
sit above the picture, with explicit play, a timeline and all ten chapters.
Guided starts first with a bounded pre-rendered cache. The existing samples
contain a 1280 × 720 picture; native 3D retains its Full HD minimum. Auto-promotion
requires measured excellent performance of the actual full-resolution model,
never just a memory hint. Sustained lag, graphics failure or loading timeout
returns to Guided with truthful selected tabs. Manual choices invalidate pending
automatic decisions. Checks stay in the browser and send no performance data.

Both landing and standalone hardware pages share the generated player. The
share image uses outlined fonts from the site's local
licensed files, so host font substitutions cannot change its appearance.

Verification covers portrait, landscape, fallback, keyboard, reduced motion,
200% text, zoom layout, sampled hero contrast, async mode races, failed assets,
and context loss. Browser graphics tests run on software rendering here; a real
mid-range phone and physical GPU measurement remain an external validation step.

## Hardware edges and lossless loading frame · November 16, 2026

The hardware renderer retains MSAA on every device and raises oblique texture
filtering to the GPU-supported maximum up to 16×. Its Full HD picture floor,
8 Mi pixel ceiling, lazy preparation and offscreen release remain. A native
1920 × 1080 first-frame render replaces the old lossy loading still. It uses
lossless WebP with a pixel-exact check against the rendered crop. Removing the
poster crossfade avoids blending two different poses during scroll. No film
timing, model geometry or page content changes.

## Full HD hardware picture · November 16, 2026

The hardware rig now has a 1920 × 1080 picture minimum even on 1× displays.
The calculation uses the film rectangle after camera layout, so letterboxing
cannot silently reduce the rig to 720p. Denser native displays retain their
detail within the GPU and 8 Mi pixel allocation limits. On small views already
rendered well above screen density, supersampling replaces redundant MSAA
storage. Existing lazy preparation, original animation, controls and offscreen
buffer release remain. The planetary sequence and original page content are
unchanged by this hardware correction.

## Original hardware animation at native resolution · November 16, 2026

The Blender hardware study again renders its original 3D animation rather
than enlarging and blending 1280 × 720 film samples. Phones receive the same
geometry and texture sources. Native device pixels, antialiasing and 2048px
shadows preserve detail; resolution never decays in response to slow frames.

The 2 MB compressed model prepares one viewport before entry. Decoder workers
are limited to two, shader compilation is asynchronous where supported, and
environment scratch resources are released. Unchanged poses reuse animation
evaluation and shadow maps. Nothing renders at rest, offscreen or in a hidden
tab, and large draw buffers are released until the study returns. Extreme
viewports use an 8 Mi pixel allocation ceiling and GPU limits.
The historical frame sequence remains opt-in for comparisons. Original film
timing, all ten shots, labels, 360 controls and reduced motion remain intact.

## Supplied identity and engraved stone · November 16, 2026

The supplied pulse-P emblem, crossbar-free A, spaced wordmark and IoT subline
are reconstructed as native vector paths. Header and auxiliary navigation use
the horizontal lockup; the footer retains the stacked composition. Icons and
social previews share the same emblem and sampled gold.

The planet carries an inward cut in its marble material. A small packed normal
and cavity map preserves stone grain inside the letters, shades the recesses
and lights their bevels. Material coordinates keep the engraving attached as
scroll rotates the sphere. The map is optional and wakes the shared renderer
once when ready. Content, reading holds, release timing and original media
remain intact. Current interface text and accessible names use Pathos IoT.

## Scroll-driven surface narrative · November 16, 2026

The planet now delivers the content through a continuous, reversible turn.
One scroll angle drives the sphere, words printed across its marble surface,
the release point, curved tether and each original row's visual pose. There
are no timed section entrances or ambient rotation. Stopping scroll stops
the narrative; reversing it winds incoming copy back toward the surface.

All 19 original sections and their exact content remain. The same 12 selected
sections receive the effect. Sixty-nine meaningful content units keep their
native document space, controls and original handlers. Paired columns share
a trajectory and later rows stay clear of previously delivered copy. Once
in the reading band, text is fully opaque, flat and selectable.

On phones, a 110–125px sphere replaces the small thumbnail and emits from its
lower surface into the full-width reading column. Pause and reduced motion
show all content. Focused controls settle immediately. Decorative surface
words are hidden from accessibility so the original content is read once.

Geometry is cached and resize changes are coalesced. One renderer draws only
while scrolling or responding to input, with no idle spin. The original
chart/trace canvases use layout dimensions to survive resizing in transit.
The source-preservation audit and production-motion harness are supplemented
by desktop and phone browser checks and independent visual review.

## Integrated original + scoped planet · November 16, 2026

The user requested that the standalone planetary redesign be preserved in a
new repository, while the actual edit restores the founder's original work.
The standalone edition is saved on Pathos-landing-2/main at `df2831c`.
This integrated edition preserves every one of the original 19 sections.

The planet is limited to two passages matching the screenshot selection:
Partners → Problem → Meet PATHOS → Signals → Model → Parts, then MVP 2 →
Roadmap → Workshops → How it works → Founder → FAQ. Their full original
copy and UI remain normal document content. A single renderer moves between
the two passage stages. On phones it becomes a compact pinned companion.

The marble hero, proof results, film, software tour, in-page 3D hardware
study, original photo deck, contact form and footer are preserved outside
the planet passages. Only decorative margin canvases inside those passages
are replaced. All meaningful charts and controls stay.

Garamond, Figtree, ivory, bronze and lavender carry the new visual voice.
The original UI styles are consolidated into one generated CSS request,
then narrowly adapted to the dark planetary passages and full-width media.
The bounded hardware cache, local fonts, deferred films and visibility-based
rendering keep the complete page economical.

`deliverables/original-page.html` stores the original markup (with the B03
claims corrections from `deliverables/REWRITE.md` applied in place), and
`deliverables/verify-integrated.cjs` checks section text, collection counts,
scope, assets, anchors and interaction contracts. This entry supersedes
the earlier replacement-page architecture described below.

## Planetary narrative · November 16, 2026

The new landing page is authored in `experience.css` and `experience.js`,
replacing the previous cascade for the main experience. The historical
decisions below describe earlier versions and are retained for context.

The user's new reference establishes a rotating planet as the narrative
device. The existing marble becomes its tactile surface; ivory Garamond,
Figtree, bronze orbit lines, and lavender actions preserve the brand.
Four chapters connect hidden feelings, body signals, interpretation, and
care. Text enters from the planet's edge, then stays still for reading.
Real engineering and community evidence follow on open cream sections.

One optional WebGL canvas serves the opening. A still material fallback,
system motion preference, and explicit motion control provide alternatives.
Phone layouts put the illustration above readable content. Scrolling stays
native, and chapter links navigate directly. Videos and the standalone
hardware study load only when requested. The hardware frame cache is bounded.

Current and planned capabilities are visibly separate. The engineering
render is labeled as a concept; actual MVP 1 photographs remain evidence.
The WESAD caveat stays beside model claims and the film. Contact service
success is never simulated. No testimonials or new product metrics were added.

Sixteen specialist agents reviewed story, art direction, factual boundaries,
performance, mobile, accessibility, media, forms, runtime, visual captures,
cross-page consistency, and final integration. Parent browser QA supplements
the repeatable source audit in `deliverables/verify-experience.cjs`.

The working record of approved and rejected design choices. Source of rules:
`landing-page-design` skill (github.com/elayadesign/ai-design-skills,
`skills/landing-page-design/SKILL.md`). Read this before changing any section.
Tokens live in `system.css`; new work uses those classes and variables instead
of new values.

## Approved

**Primary action.** "Explore a partnership", pointing at `#contact`. The same
words are used at the top and at the final call to action. Only one primary
button above the fold; a secondary action is a plain text link.

**Editorial layer** (founder, November 2026; from a Wispr Flow style
reference, `flow.css`, loaded last). EB Garamond 400 for display headings
and stat numbers, Figtree for body and interface (Geist Mono stays for
data). Lavender (#f0d7ff) primary buttons with a 2px #1a1a1a border and
12px radius. The floating nav is a pill with a 2px ink border. A
hand-drawn lavender underline under "humans" in the hero. The film is a
dark 16:9 chamber up to 1200px wide, 40px radius (32 on phones), 2px ink
border, no shadow. Everything else keeps the PATHOS palette and marble.

**Hero background** (founder, November 2026; `heroAscii.js`). One canvas
behind the start screen draws the hand reaching for the sensor board as a
living ASCII field (" .:-=+*#%@"), built from the hand and board dot data.
It never stops moving: a director cycles reach and touch with signal rings,
data packets along the board, quick taps, a scan line, and the hand
dissolving into dust and reforming, over breathing, shimmer and drifting
dust. Cursor parts the characters, dragging splits them, a click explodes
them; springs reassemble. The canvas never takes the pointer, so the text,
pill and button stay clickable; characters behind text are drawn faint (hand 32%, rest 30%). The hand is
the subject: bold Geist Mono 700, deep orange #a8521f, full opacity, denser.
Reduced motion: one still frame. Replaces the two side halftone figures.

**Fonts.**
- Geist for all interface text.
- Geist Mono only where a monospace is functional: part numbers, data values,
  timestamps, frame counters, file names.
- Section eyebrows ("01 · Why five signals") in Geist 14/20, weight 500, muted,
  with the gold square marker (switched from mono, November 2026).
- Didot (fallback Bodoni Moda) only inside the Blender film HUD, because it
  reproduces the film's own titles.
- No italics. Maximum weight 600 (semibold).

**Text styles** (classes in `system.css`, sizes from the Tailwind scale only):

| Style | Size / line height | Weight |
|---|---|---|
| heading-1 | 60 / 60 | 600 |
| heading-2 | 48 / 48 | 600 |
| heading-3 | 36 / 40 | 600 |
| heading-4 | 30 / 36 | 600 |
| heading-5 | 24 / 32 | 600 |
| heading-6 | 20 / 28 | 600 |
| title-1 | 20 / 28 | 500 |
| title-2 | 18 / 28 | 500 |
| title-3 | 16 / 24 | 500 |
| title-4 | 14 / 20 | 500 |
| body-2 | 16 / 24 | 500 |
| body-3 | 16 / 24 | 400 |
| body-5 | 14 / 20 | 500 |
| body-6 | 14 / 20 | 400 |
| button-md | 16 / 24 | 600 |
| button-sm | 14 / 20 | 600 |
| caption-2 | 14 / 20 | 400 |
| caption-4 | 12 / 16 | 500 |

Every section now uses `.sys-head` (no section keeps a gold mono accent word). Panels use `.sys-panel` / `.sys-note` (light, bordered on all sides, radius 16). Section headings use `.sys-head`: heading-2 (48) from 1024px, heading-3 (36)
from 640px, heading-4 (30) below, with a body-3 lead.

Hero heading steps down by viewport: heading-3 under 640px, heading-2 from
640px, heading-1 from 1024px.

**Colors** (existing brand tokens, kept):
- Background `--bg` #f3e9e1, surfaces `--surface` #fbf7f2 and `--surface-2` #efe3d8
- Text `--ink` #0a0806, `--text` #4a4038, `--muted` #6b5f55 (5.17:1), `--faint` #70655b (4.74:1).
  Both pass WCAG AA on every page surface; the old #7d7166 and #a2978b are rejected.
- Accents `--gold` #7b5d23, `--gold-light` #d2af70, `--pink` #f0a3bb, `--pink-deep` #b8577a
- Lines `--line` rgba(10, 8, 6, 0.09), `--line-strong` rgba(10, 8, 6, 0.16)
- Hero heading only: text gradient #000000 to #666666, left to right. The only
  other gradient allowed is the dark tint that is part of the marble surface.
- Dark surfaces, where a section needs one (charts, instrument scenes): #131209, flat.

**Marble surface** (restored by the founder, November 2026). The brand's dark
marble is the surface for cards and panels: the feature tiles, signal toggles,
sensor table, pipeline steps and notes, hardware, In the works and roadmap
cards, Is / Isn't, workshops, the How it works scene, founder card, contact
panel, problem chart and points, project log, partner list and note, photo
deck card backs, the tour's device screen and the footer. One class,
`.marble` in `system.css` (`--panel` for long lists, `--contact` for the
contact crop), with light text on it (`--on-dark`, `--on-dark-2`,
`--on-dark-3`, gold-light accents). Layout, type, spacing and radii from the
passes stay. The cards tilt again (`tilt.js`): hover leans them toward the
pointer, drag turns them and they settle on a spring; the contact panel does
not tilt, and reduced motion turns tilt off. The photo deck's light catch (sheen) on the photo
fronts is back as well.

**The PATHOS film** (founder's film, November 2026). A dark 16:9 chamber
(see Editorial layer) right after the results panel. It plays on its own, muted and
looping, edge to edge (`object-fit: cover`), with a thin gold progress line.
It pauses while off screen and resumes on return; with reduced motion it
does not autoplay and shows ordinary controls (`film.js`, `film.css`). One
1080p file, `assets/film/film-1080.mp4`, poster `assets/film/stills/p-00.webp`.

**Spacing.** Section padding is 64px on desktop and 40px on phones (`--section-pad`).
Only 0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96 px
(`--sp-0` … `--sp-900` in `system.css`). Page gutter `--gutter` is 24px
(Spacing-300); the old 20px is rejected.

**Radius.** Tailwind steps only: 2, 4, 6, 8, 12, 16, 24 px, full. Nested
shapes with a gap under 32px use inner = outer − gap (only if the result is
over 2).

**Buttons.**
- Primary (`.btn-dark`): button-md, padding 8px 12px, radius 8px, `--ink`
  background, `--bg` text. Hover lifts 1px and lightens; active `scale(0.98)`;
  focus ring 2px `--gold` with 2px offset.
- Secondary: a text link in body-2 with an arrow, underline on hover. Never a
  second filled or outlined button beside the primary.

**Motion.** (Global `--ease` switched to this curve in pass 1.) Curve `cubic-bezier(0.22, 1, 0.36, 1)` (`--ease`), 500ms for
position, 300ms for color and opacity, never under 200ms. Transform and
opacity only. Reduced motion: opacity only.

**Copy.** Sentence case. Keep proper names and handles on one line with non-breaking
spaces ("Alice L. Walton", "by @autism_feed"). No hyphens inside sentences (product names such as
ESP32-C3 and Wi-Fi are exempt). Headings balanced, body text pretty-wrapped.

## Rejected

- One-sided borders used as dividers (the old proof band).
- Gradient patterns used to fake dashes or stripes (use solid shapes).
- Monospace for ordinal numbers (01, 02); keep it for timestamps, part numbers and data.
- Gradient fills on objects (the old iPad bezel and its radial floor shadow).
- A visual section with no heading telling visitors what they are looking at.
- Stats without a stated source.
- Gradient highlights and gradient meter fills; canvas traces drawn with gradient fills.
- A second filled button beside or after the primary (the old gold LinkedIn button and gold submit button).
- The same eyebrow on two sections.

- Competing calls to action above the fold (was: announcement link plus two buttons).
- Partner names drawn as imitation logos in invented type styles (Georgia
  italic, letter-spaced caps). Real organisations appear as plain text, and
  only with approved wording.
- A gold monospace accent word in every heading. Removed section by section.
- Background gradients, glowing orbs, neon, decorative glass.
- Invented statistics, testimonials, endorsements or affiliations.
- Generic card grids added to fill space.
- Italics and weights above 600.
- Off-scale sizes (16.5, 15.5, 19.5, 56px and others) and off-token spacing
  (20, 26, 14, 18, 22, 28, 56px and others).

## Facts

Confirmed by the founder (November 9, 2026): every claim on the page as it
stands, including the AIM reach, partner and mentor names, SkillsUSA and
science fair results.

Corrected from the @autism_feed screenshot: 13.6K likes, 1,009 reposts and
4,389 shares (the paper plane count). It was wrongly labelled "saves".

Wording rules: say the model runs on the device; make no claims about the
cloud, encryption or retention. Illustrative charts carry a visible
"Illustration, not measured data" note.

## Section log

| Section | Status | Notes |
|---|---|---|
| Hero | Restored (founder, November 2026) | The original start screen is back at the founder's request: gold "PATHOS MVP 2 is in the works" pill, "Stress awareness for humans, from sensors" with gold accents, the original subtitle, one "See the build" button and the partner name strip, with their original sizes. Pass 1 notes kept for reference: | One primary CTA ("Explore a partnership"), text link secondary, honest status line ("Research prototype"), plain text proof line limited to facts in the brief (5NEWS feature, AIM Fest demonstration), imitation logo strip removed, heading-1 / title-1 / button-md, 680px caps, tokens only, entrance animates opacity and transform only. Nav CTA renamed to match. |
| QA fixes | Done | Shares not saves; device wording; chart note; contrast tokens; meta, canonical, Open Graph and Twitter tags with a 1200x630 image; FAQ structured data; nav shows the current section; privacy notice and rebuilt 404. |
| Final CTA (contact) | Done (form) | Button reads "Explore a partnership". Form posts to FormSubmit (AJAX) for the PATHOS inbox, with Organization and Type of interest, inline errors per field, a sending state, and success only after the service confirms. The first submission triggers FormSubmit's one-time activation email. |
| Proof band | Done (pass 2) | One panel bordered on all sides (radius 16, padding 32/24) instead of one-sided dividers. Each stat: number (heading-3, 30/36 on phones), meaning (body-6), source (caption-4). Phones list one stat per row, number beside its text. No orphans from 360 to 1920px. Copy tightened, facts unchanged. |
| Software tour | Done (pass 3) | Heading added ("What the dashboard actually shows", heading-2/3/4 by width) saying these are real v1 screenshots. Scroll timing measured on a new track so the heading never shifts it. Flat bezel instead of a gradient, floor shadow without a gradient, radii 24/12/8 (16/8/6 on phones) by the nested formula. Steps: button-sm with aria-current, labels wrap on phones; captions body-3 in a fixed three or four line box. |
| Partners | Done (pass 4) | Eyebrow "Partners" (was a duplicate "Results so far"); heading without the accent word, in the shared `.sys-head` style. Six partners on one light panel bordered on all sides, each with a role (caption-4), name (title-2) and involvement (body-6); press screenshot and the $25 note beside it. SkillsUSA line states the result instead of "Where we compete with it". Official name "Alice L. Walton School of Medicine" used site-wide. |
| Project log | Done (pass 5) | Shared `.sys-head` heading with a lead line, no accent word. Light panel bordered on all sides instead of the dark marble panel with one-sided dividers. Each milestone: date (caption-4, mono as a timestamp), title (title-2), detail (body-6). Timeline drawn as one segment per milestone, dot to dot, lighting as the reader scrolls; verified to meet each dot exactly. Proper names and handles kept together with non-breaking spaces. |
| Problem | Done (pass 6) | Shared heading without the accent word. Chart on a flat dark surface (#131209, from the skill's dark palette) instead of the marble gradient; legend caption-2 with a solid-dash swatch instead of a gradient pattern; chart labels 14px. Three points on light panels bordered on all sides: number (caption-4, Geist, not mono), title (title-2), detail (body-6). |
| Features overview | Done (pass 7) | Shared `.sys-head` heading ("Meet PATHOS", no mono accent); lead says "inexpensive" instead of the hyphenated "low-cost". Eight features moved from dark marble tilt cards to light panels bordered on all sides (radius 16, padding 24, 16 on phones, gap 16): flat #131209 inset (radius 8) for each small animation, number caption-4 in Geist, title title-2, detail body-6, "See how" body-5 in gold. Hover lifts 2px over 500ms, active scale(0.98), gold focus ring; reduced motion keeps color only. Hyphens removed ("standard sensors", "a case to wear all day"); animations still pause off screen. |
| Why five signals | Done (pass 8) | Shared `.sys-head` heading without the mono accent. Four signal toggles moved from dark marble tilt cards to light panels bordered on all sides (radius 16, padding 24/16), title-2 and body-6, flat #131209 trace (radius 8). Pressed state: pink-deep border and check; focus ring gold. Meter is one solid color (grey while moving) instead of a gradient. Closing line title-1, emphasis in semibold with a solid underline when all three agree (was mono plus a gradient highlight). Live traces (here and in the sensor table) draw a flat fill and a solid line instead of gradients. Click, Enter and Space tested. |
| Sensors | Done (pass 9) | Shared `.sys-head` heading without the mono accent. Sensor table moved from a dark marble panel with one-sided row dividers to one light panel bordered on all sides (radius 16, padding 8; 4 on phones), rows separated by spacing only, each row radius 8 (12 on phones) by the nested formula, hover tint `--bg`. Header labels caption-4 in Geist (not mono); signal title-3; part number caption-2 in Geist Mono (functional); reason body-6; status caption-4 pill. Traces on #131209. Pin names kept together with non-breaking spaces. |
| The model | Done (pass 10) | Shared heading. Pipeline steps on the shared light panel (`.sys-panel`); active step gold border and solid gold progress bar (no gradient bar, no dimming filter). Discarded model note is a light panel on `--surface-2` (`.sys-note`); R² in mono via `.data`. |
| Hardware | Done (pass 11) | Shared heading. Three light panels; checklists and spec rows spaced instead of divided; spec labels caption-4 in Geist. "Real-time", "WESAD-aligned", "IRB-approved" rewritten without hyphens. |
| Hardware in 3D | Done (pass 12) | Shared heading. Film and Didot titles untouched (approved exception, sizes follow the frame). Chrome on the system: flat window bar, frame 24 with 8px bezel (16 on phones), token spacing, 12/14/16px text, Geist chapter rail, solid scrubber, balanced captions. File name and frame counter stay mono. All 3D tests pass, including fallbacks. |
| The build (photo deck) | Done (pass 13) | Shared heading. Card backs flat #131209 instead of marble plus gradient; photo sheen removed; back text caption-4 / heading-6 / body-6; caption title-2 / body-3; counter Geist with tabular figures; round buttons. |
| In the works | Done (pass 14) | Shared heading, three light panels; "skin-contact" and "3D-printed" rewritten. |
| Roadmap | Done (pass 15) | Shared heading, three light panels with spaced dot lists (`.sys-list`); Is / Isn't as light panels instead of dashed marble; "go-to low-cost" rewritten. |
| Workshops | Done (pass 16) | Shared heading; one light panel, rows spaced, numbers caption-4 in Geist. |
| How it works | Done (pass 17) | Shared heading; steps on light panels with a solid gold progress bar; scene on #131209; finger and problem chart band drawn with flat fills; "60-second" rewritten. |
| Founder | Done (pass 18) | Shared heading; light panel instead of marble tilt card; name heading-4, role Geist, facts as light chips, LinkedIn as a text link (was a second filled button); mentor names kept together. |
| FAQ | Done (pass 19) | Shared heading; each question a light panel (radius 12) instead of rows between rules. |
| Final CTA (contact) | Done (pass 20) | Light panel instead of dark marble; ink primary button per the approved style; white inputs, gold focus ring, errors in `--pink-deep`; email underlined, secondary links as text links. Form tests pass. |
| Footer | Done (pass 21) | Light panel on `--surface-2` instead of drifting marble under a gradient scrim; solid underlines on links. |
| The film | Done | Scroll-driven 4K film after the results panel; frame exact at 60 of 60 tested positions; loading stills; skip link; no-JS fallback with controls. The film's own text (the LLC question, booking by the hour, the Thanksgiving target) is the founder's and is not repeated as page copy. B03 re-cut (Dec 1, 2026, approved by Rahul): the Sense chapter (15.6–17.5 s) now lists the MVP 1 room readings (temperature, humidity, pressure) with body sensors marked MVP 2, and the WESAD accuracy card (23.9–27.3 s) is now an MVP 2 status card; frames outside 469–526 (Sense) and 705–819 (the status card, including the gold-bar entrance) decode bit-identically to the previous cut. The original file is archived outside the repo. |
| Software tour (follow-up) | Done | Step numbers Geist (ordinals); screen bezel 32px (12 on phones) on #131209 instead of 4% over marble. |


## Condensed copy

The page's text was cut to about half (visible reading text 2,143 → ~1,200 words) after a round of decisions with the founder. All animations stay.

- **Each fact said once.** The under-$25 budget lives on the problem card ($200+ tools) and the parts tagline; partners and the founder no longer repeat stats; "body sensors arrive in MVP 2" is the parts table's status column.
- **Voice.** Plain sentence first, technical detail as a small mono spec tag (`.spec-tag`) in the model steps; part numbers live in the parts table.
- **Taglines.** Every section's intro paragraph is replaced by a 3–6 word deck line (`p.body-3.sec-tag`, EB Garamond italic 24/30, 21/27 on phones).
- **The parts** (`#sensors`, now after the model): one table, What · Part · Job · Status, for the XIAO ESP32-C3 and the five sensors (traces kept), with the bus and the rest of the rig (electrodes, microSD, breadboard, power bank) underneath. Replaces "Five sensors, one bus" and "What works today". No per-part prices (not verified); total "under $25".
- **Merges.** Project log folded into the Roadmap as one timeline (planned milestones keep hollow dots, `.is-next`); "Results so far" stays, the partner cards drop the repeated numbers; the founder's mentor line is gone (it's in Partners); Meet PATHOS keeps 4 cards (five signals, $25, on-device, 3D); FAQ keeps 4 questions not answered above (medical device, who it's for, data, how to help), and its structured data matches.
- **Caveats.** Only "not a medical device" (FAQ, footer) and "not yet validated on PATHOS hardware" (model section) remain. The R² story, "no photos yet", the chart's "Illustration" label, the screenshot "simulated / not clinical" notes, the how-it-works note and the Is / Isn't row were removed.
- Section numbers: 01 Why five signals, 02 The model, 03 The parts, 04 Hardware in 3D, 05 The build, 06 In the works, 07 Workshops. The 3D chapter captions are unchanged.

## Motion on every device

A ThinkPad with Windows "Animation effects" off (common on school laptops) reports `prefers-reduced-motion: reduce`, and the site used to honour it: hero particles, margin art, charts, traces, the finger scene, the photo deck and the 3D easing all froze, and the film showed native controls. By the founder's decision, animations now run for everyone:

- Every reduced-motion branch in the scripts is a constant `false`, and every reduced-motion CSS block is removed. `deliverables/test-motion.cjs` loads the page with reduced motion on and checks that each moving part moves (it fails on the old build, passes now).
- **Film:** muted autoplay loop, never any controls. It starts downloading after the page's own load (or a screen before it's reached), so the 25 MB file never competes with first paint.
- **3D:** the scene is built once the page is idle, or two screens before the section, instead of during the hero. Built-in graphics (Intel UHD/Iris, AMD Radeon Graphics, etc.) start at 1x pixels and a 1024 shadow map; any machine under ~42 fps for 10 frames halves the shadow map, then lowers the pixel ratio in steps down to 0.55x. One frame at the laptop start costs ~25% less than before, ~47% less after adapting. Scroll easing is back on every device.
- **Spawn:** every card, panel and row (features, signals, pipeline, parts rows, partners, workshops, FAQ, problem points, how steps, founder, results) rises in with a staggered `spawn` keyframe (32px, scale 0.96, 0.85s). The backwards fill releases the transform so hover lifts and tilt still work.

## Hero film, editorial layout, pre-rendered 3D

**Hero.** The ASCII particle hand is gone from the first screen. The hero is a dark chamber (#0b0908) with a seamless 16 s loop of marble slabs (the site's marble on each face, brushed-gold edges, soft bloom) cascading from top left to the right, after the Fragment reference. It was rendered offline from a three.js scene (`deliverables/hero-render/`): 1920×1080 and a 1080×1920 portrait cut, each slab travelling the full cycle so the last frame flows into the first (seam difference equals a normal frame step). `hero.js` picks the cut by aspect ratio, plays on screen, pauses off screen and restarts a stall. The first frame is the hero background, so first paint already shows the slabs. Text sits bottom left over a shade, partners on a rule below.

**No cards.** Every boxed card is gone. Sections are organised by hairline rules (`--rule`, `--rule-strong`), numbers and Garamond titles: features, signals, pipeline and MVP 2 are columns divided by rules; partners, problem points, parts, workshops, FAQ and the timeline are rows between rules; the founder and results stand on the page. Marble is a material on real objects only: the hero slabs; instrument "screens" (problem chart, how-it-works scene, feature tiles, signal traces, part traces) as small dark-marble slabs with a gold edge; the big result numbers (marble multiplied by bronze, clipped to the type); and the closing band, where contact and footer sit on dark marble. Signal toggles light a pink rule when pressed; the active pipeline step runs a gold bar along its rule.

**3D on laptops.** Live WebGL was still slow on a ThinkPad (likely software rendering on a blocklisted driver, where no quality setting helps). On laptops and desktops the 3D film now plays from 480 pre-rendered frames (every 6th of 2880, `assets/hw-seq/`), baked from the live scene by `deliverables/hw-bake.cjs` (`?bake`) at 1.5× with 2048 shadows and downscaled to 1600×800 WebP, the 1280×720 film frame in the middle so any view from 1.6:1 to 2.2:1 is covered exactly as the live render frames it. A 2D canvas draws the two samples either side of the scroll position, blended, aligned to the film frame (titles and labels unchanged), edges feathered into the backdrop. Frames stream coarse to fine. The live scene is built only on demand (a click on the picture or the 360 view; a click made while it loads is answered when ready) and then handles labels, hover names and the 360 view; phones keep the live scene. If the frames can't load, the live scene takes over.

**Fixes.** The film was re-encoded from the 4K original for streaming (7.1 MB, SSIM 0.998), with native autoplay and a stall watchdog. Photos are visible by default (the fade-in is an animation), and `main.js` starts each feature on its own so one failure can't blank the photos.
