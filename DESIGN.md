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
  sheet: "28px"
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

Cool indigo that warms to apricot, with calm white working surfaces. The patterns come from the project's reference images; the colours are TimePulz's own. Values are defined in `src/styles/tokens.css`.

## Colors

- **Indigo 700** (#2b2f77): headings and the main brand ground. **Indigo 900** (#1e2150) is text; **Indigo 500** (#4349a8) is links and focus rings.
- **Indigo 50 and 100**: tinted panels, information messages, and soft text on indigo.
- **Apricot 400** (#ffb38a): the main action, and small highlights on indigo.
- **Danger** (#b3263a): errors only, always with an icon and words.

**The Dark-on-Apricot Rule.** Text on apricot is Indigo 900, never white. Apricot text appears only on indigo, never on white, because both fail contrast.

## Typography

Montserrat for headings, buttons, the logo and the clock. Rubik for everything people read or fill in. Both are bundled with the site.

## Layout

The login page splits in half. Below 52rem the gradient becomes a header and the sheet rises over it. Forms are at most 25rem wide with 1.5rem between groups.

## Elevation & Depth

No shadows so far. Depth comes from a white rounded sheet lying over the gradient.

## Shapes

Large panels have 28px corners where they meet the gradient, fields have 8px, and primary buttons are pills. Soft concentric circles appear only on gradient grounds.

## Components

- **Primary button:** apricot pill, one per view. Darker on hover, lighter while working, and its label says what is happening.
- **Text field:** outlined, with the label in a notch on the top edge. The outline thickens in Indigo 700 on focus; errors turn it red with a message underneath.
- **Message:** tinted 8px box with a filled icon, for results that concern the whole form.
- **Rings:** three circles beat from the centre outwards every 3.2 seconds, each beat sending out a thin fading wave. Still when reduced motion is requested.
- **Icons:** Phosphor, filled style.

## Do's and Don'ts

- **Do** take every colour, font and corner from the tokens file.
- **Don't** use the gradient behind forms or tables.
- **Don't** use a second apricot button in the same view.
