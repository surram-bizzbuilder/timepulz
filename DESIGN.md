---
name: TimePulz
description: Timesheets for teams, in indigo and apricot.
colors:
  indigo-900: "#1e2150"
  indigo-700: "#2b2f77"
  indigo-500: "#4349a8"
  indigo-300: "#8387b3"
  indigo-100: "#dcdff2"
  indigo-50: "#eef0fa"
  apricot-500: "#ff9f6e"
  apricot-400: "#ffb38a"
  apricot-300: "#ffc7a8"
  text-soft: "#565a86"
  danger: "#b3263a"
  danger-bg: "#fdeef0"
  white: "#ffffff"
typography:
  display:
    fontFamily: "Montserrat Variable, Montserrat, sans-serif"
    fontSize: "clamp(4rem, 8.4vw, 6rem)"
    fontWeight: 300
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Montserrat Variable, Montserrat, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Rubik Variable, Rubik, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Rubik Variable, Rubik, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
rounded:
  field: "8px"
  pill: "999px"
components:
  button-primary:
    backgroundColor: "{colors.apricot-400}"
    textColor: "{colors.indigo-900}"
    rounded: "{rounded.pill}"
    padding: "0 2rem"
    height: "3.25rem"
  button-primary-hover:
    backgroundColor: "{colors.apricot-500}"
  text-field:
    backgroundColor: "{colors.white}"
    textColor: "{colors.indigo-900}"
    rounded: "{rounded.field}"
    height: "3.375rem"
---

# Design System: TimePulz

## Overview

Cool indigo that warms to apricot, with content on smoky glass that melts into the page. The patterns come from the project's reference images; the colours are TimePulz's own. Values are defined in `src/styles/tokens.css`.

## Colors

- **Indigo 700** (#2b2f77): headings and the main brand ground. **Indigo 900** (#1e2150) is text; **Indigo 500** (#4349a8) is links and focus rings.
- **Indigo 50 and 100**: tinted panels, information messages, and soft text on indigo.
- **Apricot 400** (#ffb38a): the main action, and small highlights on indigo.
- **Danger** (#b3263a) on light surfaces, **#ffb9c2** on glass: errors only, always with an icon and words.

**The Dark-on-Apricot Rule.** Text on apricot is Indigo 900, never white. Apricot text appears only on indigo, never on white, because both fail contrast.

## Typography

Montserrat for headings, buttons, the logo and the clock. Rubik for everything people read or fill in. Both are bundled with the site.

## Layout

The gradient fills the window on every page and stays in place between them. On sign-in pages: clock on the left, form (up to 25rem) on the right. Below 52rem the clock moves above the form. Forms leave 1.375rem between groups.

The landing page holds only the tiles and today's shift, side by side: tiles up to three across, two below 40rem. Below 60rem the shift sits above them.

## Elevation & Depth

Glass is part of the background, not a container. Behind text the page is tinted indigo (`--glass-fill`) and its circles are frosted; both thin out gradually. No edge or shadow marks where it starts.

**The No Box Rule.** Don't put a border, radius or shadow around the sign-in form.

**The Smoky Glass Rule.** Glass is always tinted indigo (62%), never clear or white, so white text stays readable over the apricot glow. The page turns solid indigo when reduced transparency is requested.

## Shapes

Fields have 8px corners, buttons are pills. Soft concentric circles appear only on gradient grounds.

## Components

- **Primary button:** glossy apricot pill, one per view. Its label says what is happening while it works.
- **Google button:** white pill with Google's own mark and text colour, as its branding rules require.
- **Text field:** outlined, with the label in a notch on the top edge. Apricot on focus; pink with a message underneath on error.
- **Message:** tinted 8px box with a filled icon, for results that concern the whole form.
- **Area tile:** a 30%-rounded glass square, lit from above and fading towards its lower edge, with a solid apricot icon and a white Montserrat label below. Brightens and lifts 4px on hover.
- **Shift panel:** glass with 28px corners and no border, lit from the top left and gone before the far side. One sentence in the tile labels' lettering, with the hours in apricot.
- **Arrival:** once per sign-in, the tiles fade in from left to right, rest in the centre, hop 16px, then slide aside as the shift panel fades in. The same for everyone. Nothing on the page moves after that.
- **Tile layout:** follows the number of tiles. Three in a row; four as two rows of two; five as three with two centred beneath; six as two rows of three.
- **Approval tracker:** a sheet of glossy glass holding glass orbs joined by a tube that fills with apricot as steps finish. Solid apricot is done, a ringed clear orb is the current step, faint glass is still to come, pink with a cross is where it stopped. Every state also has words. Runs downwards when narrower than 38rem.
- **Choice tiles:** small glass tiles with an icon, for picking several of a few options. Chosen ones turn glossy apricot.
- **Approval count:** a row of choices (1, 2, 3, All; for one person also "Usual"), the chosen one solid apricot, above the people it adds up to: stacked rows lit from the first approver up to the last. On the org chart, a pill under each level's name shows the usual number and a badge on each card shows that person's; solid apricot marks someone with their own number.
- **Rings:** on sign-in pages only, three circles beat from the centre outwards every 4 seconds, each beat sending out a thin fading wave. Animate only `transform` and `opacity`; never blur them live, which makes them twitch. The landing page has no circles at all. Management pages keep still. Also still when reduced motion is requested.
- **Management pages:** up to 56rem wide, left-aligned: apricot title, underlined tabs, one line of guidance beside the primary button, then rows split by hairlines. Editing a position replaces the list with a form up to 26rem wide; people open in the popup.
- **Org chart:** up to 84rem wide. One faint glass band per level, its name in a column on the left; glossy glass cards (200 by 60px, 18px corners, bright upper edge) joined by thin apricot lines. Teams of more than two without reports of their own wrap into a block. The "New person" container stays in reach at the top. While dragging, the target lights up in apricot and a label under the container says what would happen there. Everything a drag does also works by pressing the container, then a spot.
- **Popup:** near-solid indigo with 24px corners over a blurred page, for adding, editing or moving a person and for approval settings. Forms elsewhere still replace the list.
- **Name menu:** initials, name and a three-line icon at the top right, opening a small near-solid indigo menu beneath. Closes on Escape or a click elsewhere.
- **Bell:** solid white, left of the name, with the unread number in an apricot pill at its top right. Swings once (1.1 seconds) per arrival, and once after signing in when some are unread, after the landing animation. Never repeats, and stays still when reduced motion is requested.
- **Notifications:** rows under Today, Yesterday and Earlier. A round icon (apricot approved, pink not approved, glass otherwise), a sentence, then details. Unread rows are tinted, bolder and carry an apricot dot; an arrow marks read ones that still open something.
- **Back link:** left arrow and "Back to home" above the page title.
- **Icons:** Phosphor, filled style, for controls. Area icons are drawn for TimePulz in `src/pages/areas.tsx`.

## Do's and Don'ts

- **Do** take every colour, font and corner from the tokens file.
- **Do** put lists and forms on the evenly tinted background (`work` scene in `Backdrop.css`), where text stays readable anywhere on the page.
- **Don't** put lists on the bare gradient.
- **Don't** use a second apricot button in the same view.
