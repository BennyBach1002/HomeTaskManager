---
name: Home Task Manager
description: A calm, clean household app on FlyonUI's black theme: dark neutral surfaces, one violet interactive accent, rounded soft cards, phone-first.
colors:
  base-100: "oklch(23.2% 0.006 285.95)"
  base-200: "oklch(14% 0.005 285.823)"
  base-300: "oklch(14% 0 0)"
  base-content: "oklch(96% 0.001 286.375)"
  primary: "oklch(58% 0.233 277.117)"
  primary-content: "oklch(98% 0.022 95.277)"
  secondary: "oklch(60% 0.118 184.704)"
  accent: "oklch(51% 0.27 271.36)"
  info: "oklch(58% 0.158 241.966)"
  success: "oklch(64% 0.2 131.684)"
  warning: "oklch(55% 0.163 48.998)"
  error: "oklch(63% 0.237 25.331)"
  light-screen: "#fdfefe"
  light-primary: "#4cc4c4"
  light-primary-strong: "#2ea7ae"
typography:
  display:
    fontFamily: "Inter, 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter, 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
  body:
    fontFamily: "Inter, 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.5
  label:
    fontFamily: "Inter, 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
rounded:
  field: "0.25rem"
  box: "0.5rem"
  row: "0.75rem"
  selector: "2rem"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
components:
  card:
    backgroundColor: "{colors.base-100}"
    textColor: "{colors.base-content}"
    rounded: "{rounded.box}"
    padding: "16px"
  task-row:
    backgroundColor: "{colors.base-200}"
    textColor: "{colors.base-content}"
    rounded: "{rounded.row}"
    padding: "12px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-content}"
    rounded: "{rounded.field}"
    height: "2rem"
  badge-soft-primary:
    textColor: "{colors.primary}"
    rounded: "{rounded.selector}"
  nav-item:
    textColor: "{colors.base-content}"
    rounded: "{rounded.row}"
    padding: "8px 4px"
  nav-item-active:
    textColor: "{colors.primary}"
---

# Design System: Home Task Manager

## Overview

**Creative North Star: "The Calm Household"**

Home Task Manager looks like a clear, quiet room at night: near-neutral dark surfaces, calm cards with generous rounding, and one violet accent that marks what you can act on. The tone is reassuring, but the content stays clean and utilitarian: short labels, small restrained type, plain lists and cards. Nothing shouts. A member should read the state of the home at a glance on a phone and move on.

The app is built on FlyonUI's semantic theme tokens, and **the default and reference theme is FlyonUI's built-in `black`** (set in `src/store/themeSlice.js`). Six themes are selectable (light, black, dark, spotify, valorant, ghibli); because every component uses semantic tokens (`bg-base-100`, `text-primary`), they all re-skin the same structure. Always reference the token, never a hex, so the system survives a theme switch.

**Key Characteristics:**
- Near-neutral dark surfaces in three depths (`base-100`, `base-200`, `base-300`), with soft off-white text.
- One interactive accent: violet `primary`. Status colors appear only as status.
- Soft, rounded shapes with hairline borders; shadows are small and quiet.
- Small, muted type (mostly 0.75-0.875rem), with headings carrying the weight.
- Phone-first single column; the bottom nav is the main way around.

## Colors

Semantic FlyonUI tokens, shown here for the `black` theme. Approximate hex in parentheses is for reading only; the oklch values in the frontmatter are normative.

### Primary
- **Primary violet** (`primary`, about #605dff): links ("View all", "Open chat"), the active nav item, soft badges, focus and the main button fill.
- **Primary content** (`primary-content`, about #fdf9e8): text on a solid primary fill.

### Secondary / Accent
- **Secondary teal** (`secondary`, about #009689): the theme's teal. Not used on Home today; available as a second identity color.
- **Accent indigo** (`accent`, about #3c3dfc): a deeper indigo for rare emphasis.

### Neutral
- **Base 100** (`base-100`, about #1d1d20): page and card background.
- **Base 200** (`base-200`, about #09090b) and **Base 300** (`base-300`, about #090909): deeper layers. Task rows use base-200 at 60% opacity.
- **Base content** (`base-content`, about #f2f2f2): primary text. Secondary text is `base-content` at 60% opacity; hairline borders are `base-content` at 10%.

### Status
- `success`, `info`, `warning` and `error` map to task state through FlyonUI badges (Done = success, Taken = info, Overdue = error, Pending = neutral).

### Light theme (reference only)
The earlier hand-written stylesheet (`src/App.css`, removed because nothing imported it) defined a light palette: screen #fdfefe, aqua teal #4cc4c4 and stronger teal #2ea7ae. It is not applied today. The file is in git history.

### Named Rules
**The Semantic Token Rule.** Style with theme tokens (`bg-base-100`, `text-primary`, `border-base-content/10`). Never hard-code a hex that a theme could change.
**The One Accent Rule.** Violet `primary` is the only interactive color. Status colors never decorate.
**The Tint Not Fill Rule.** Badges are soft tints (`badge-soft`), reserving a solid `primary` fill for the main button and active states.

## Typography

**Font:** Inter (with Noto Sans SC, Microsoft YaHei, PingFang SC, then system sans) for everything. The Ghibli theme swaps in Amaranth.

**Character:** One neutral sans with a CJK fallback so Simplified Chinese renders cleanly. Hierarchy comes from size and weight.

### Hierarchy
- **Display** (700, 1.875rem / `text-3xl`, tight tracking): not used at present. Its one use, the Home greeting, is commented out in `HomePage.jsx`.
- **Title** (600, 1rem): card and section titles (`card-title text-base`).
- **Body** (400, 0.875rem, line-height 1.5): list content and descriptions.
- **Label** (500, 0.75rem): stat labels, meta lines, chips. The bottom-nav labels are 0.58rem (9.28px), which is below readable size.
- **Input text** is 16px so iOS does not zoom on focus.

### Named Rules
**The Quiet Type Rule.** Secondary text is small and muted; only values and titles carry weight.

## Layout

A full-height column: optional header card, one scrolling main region, and a bottom navigation bar of five items. The main region has 12px side padding and the container caps at 1920px; the design assumes a phone width. Stat summaries use a responsive grid (1 column, 2 from `sm`, 4 from `lg`); everything else is a single column of cards and rows with 12-16px gaps. Safe-area insets are respected at the top and bottom.

## Elevation & Depth

Quiet and hairline. Cards separate from the page by a 1px hairline (`border-base-content/10`) and a small shadow (`shadow-sm`), with surface depth coming from the three base layers. Stat cards lift slightly on hover (`-translate-y-0.5` plus `shadow-md`); this has no effect on touch. The bottom nav is translucent (`bg-base-100/80`) with a backdrop blur. The black theme sets `--depth: 1`.

### Named Rules
**The Quiet Lift Rule.** Shadows are small and ambient. They never replace the hairline border and never carry color.

## Shapes

Rounded but restrained. Cards use the theme's box radius (0.5rem), task rows 0.75rem (`rounded-xl`), inputs and small buttons the field radius (0.25rem), and badges and chips the selector radius (up to a full pill). Borders are 1px hairlines on cards and rows; the black theme's own control border is 2px.

## Components

Rounded, soft and tappable, built from FlyonUI parts.

### Cards / Containers
- **Class pattern:** `card bg-base-100 shadow-sm` with `card-body p-4` and a hairline border on the stat cards.
- **Corner Style:** 0.5rem (`--radius-box`).
- **Header card:** the signed-in user, with a circular avatar (`bg-primary/15`, `text-primary` initials) and the notification bell.

### Buttons
- **Primary:** FlyonUI `btn btn-primary`; buttons inside cards use `btn-sm` (about 2rem tall).
- **Text links:** primary-colored, semibold ("View all", "Open chat").
- **Touch target note:** several controls measured below 44px (bell 30×30, "View all" 63×24).

### Badges
- **Delta/status badges:** `badge badge-soft badge-primary` for stat deltas; `badge-soft` with success, error, info or neutral for task status, in a 24px rounded square (`size-6 rounded-md`).

### Task rows
- **My tasks:** `rounded-xl bg-base-200/60 p-3`, hover `bg-base-200`, status icon, truncated title and a chevron.
- **Available tasks:** `rounded-xl border border-base-content/10 p-3`, with no chevron.
- Rows are keyboard-operable (`role="button"`, Enter and Space) with a primary focus outline.

### Navigation
Bottom bar, five equal items (icon over a 0.58rem label): Home, IoT, Documents, Chat, Profile. Inactive items use `text-base-content/60`; the active item uses `text-primary` with the filled icon variant where one exists. Icons come from Tabler via `TablerIcon`.

### Empty, loading and error states
Empty states are centered muted text with a next action (an explanation and a button, as in the Home family card). Loading uses `SkeletonScreen`. Errors show a message and a retry control.

## Do's and Don'ts

### Do:
- **Do** use semantic tokens for every color and keep violet `primary` as the only interactive accent.
- **Do** keep text on `base-100` at 4.5:1 or better: use `base-content` or a lighter primary tint for small primary text.
- **Do** give every data section loading, error and empty states, following the Home family card.
- **Do** keep touch targets at least 44px where possible and input text at 16px.
- **Do** make every layout work equally in English, Vietnamese and Simplified Chinese.

### Don't:
- **Don't** set small `text-primary` text directly on `base-100`; it measures 3.6:1 and fails.
- **Don't** put `primary-content` text on a solid `primary` fill at small sizes; it measures 4.4:1.
- **Don't** use red or blue outside task status.
- **Don't** set UI text below 11px; the 9.28px nav labels are a known defect, not a pattern.
