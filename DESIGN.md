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

Cool indigo that warms to apricot, with sign-in on smoky glass that melts into the page. The patterns come from the project's reference images; the colours are TimePulz's own. Values are defined in `src/styles/tokens.css`.

## Colors

- **Indigo 700** (#2b2f77): headings and the main brand ground. **Indigo 900** (#1e2150) is text; **Indigo 500** (#4349a8) is links and focus rings.
- **Indigo 50 and 100**: tinted panels, information messages, and soft text on indigo.
- **Apricot 400** (#ffb38a): the main action, and small highlights on indigo.
- **Danger** (#b3263a) on light surfaces, **#ffb9c2** on glass: errors only, always with an icon and words.

**The Dark-on-Apricot Rule.** Text on apricot is Indigo 900, never white. Apricot text appears only on indigo, never on white, because both fail contrast.

## Typography

Montserrat for headings, buttons, the logo and the clock. Rubik for everything people read or fill in. Both are bundled with the site.

## Layout

On sign-in pages the gradient fills the window: clock on the left, form (up to 25rem) on the right. Below 52rem the clock moves above the form. Forms leave 1.375rem between groups.

## Elevation & Depth

Glass is part of the background, not a container. The form side of the page frosts over (30px blur, soft light from above) and thins out towards the clock through a long eased mask. No edge, corner or shadow marks where it starts. The fill token is `--glass-fill`.

**The No Box Rule.** Don't put a border, radius or shadow around the sign-in form.

**The Smoky Glass Rule.** Glass is always tinted indigo (58%), never clear or white, so white text stays readable over the apricot glow. It turns solid when reduced transparency is requested.

## Shapes

Fields have 8px corners, buttons are pills. Soft concentric circles appear only on gradient grounds.

## Components

- **Primary button:** glossy apricot pill, one per view. Its label says what is happening while it works.
- **Google button:** white pill with Google's own mark and text colour, as its branding rules require.
- **Text field:** outlined, with the label in a notch on the top edge. Apricot on focus; pink with a message underneath on error.
- **Message:** tinted 8px box with a filled icon, for results that concern the whole form.
- **Rings:** three circles beat from the centre outwards every 3.2 seconds, each beat sending out a thin fading wave beneath the glass. Still when reduced motion is requested.
- **Icons:** Phosphor, filled style.

## Do's and Don'ts

- **Do** take every colour, font and corner from the tokens file.
- **Don't** put data tables on glass or gradient; use plain light surfaces for them.
- **Don't** use a second apricot button in the same view.
