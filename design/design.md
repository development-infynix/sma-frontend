# Salon Manager — Design Spec

Visual source: Refero Styles, **Contrast** — *neon coral signal on white silence* (light theme), warmed to earth-toned paper in the product (§2.1).
Status: adopted 2026-11-27; density pass 2026-11-30 (type scale, control heights, drawer patterns — see §3.2, §4, §5).
Supersedes `scope.md` §8.1 for colour and type; §8.2 (component inventory), §8.3 (accessibility) and all product behaviour still come from `scope.md`.

Source caveats carried over from the record: measurements are normalized, roles are interpreted, and its HTML examples are reconstructions, not production components — do not copy markup from them. The supplied copy was truncated before the shadow, component, responsive and dark-mode sections. Everything marked **DERIVED** below is this project's decision, not a source measurement; everything marked **OPEN** is missing from the source.

---

## 1. Direction

White silence interrupted by one coral signal, warmed to paper. Surfaces are an earth-toned off-white (Bone `#f7f2e8` canvas, Warm White `#fffdf8` surfaces), never `#ffffff`; near-black type, generous whitespace, rounded radii (8px `md` on buttons and inputs, pill on badges only) and shadows at 0.06 alpha. Coral is reserved for the primary action of the current screen and the active state of navigation; it is never a background wash for dense screens, never an error colour; its only text is the white primary-action label (§5 Button, a documented deviation from §2.3).

For this product the restraint matters more than the marketing flourish: the salon app is a dense, phone-first operations console. Take the palette, typography and shape language from Contrast; take layout from the product, not from the reference's hero stacks, webinar widget or multi-column card grids.

---

## 2. Colour

### 2.1 Source palette

| Name | Value | Token | Role |
| --- | --- | --- | --- |
| Signal Coral | `#ff5065` | `--color-signal-coral` | Primary action, active links, icon accents, badges — the only chromatic element allowed to fill space |
| Ember Wash | `#ff7a59` | `--color-ember-wash` | Secondary warm accent: icon borders, decorative fills, illustration strokes |
| Persimmon | `#ff5c35` | `--color-persimmon` | Deepest warm accent: icon borders, decorative fills, hero strokes |
| Coral Mist | `#ffe9eb` | `--color-coral-mist` | Soft accent wash, hover surfaces, decorative bands |
| Carbon Ink | `#0e0f10` | `--color-carbon-ink` | Primary text, filled neutral buttons, dark surfaces |
| Pure White | `#ffffff` | `--color-pure-white` | Canvas, card surfaces, text on dark fills, outlined borders |
| Fog | `#f4f4f8` | `--color-fog` | Subtle section backgrounds, tertiary surface |
| Graphite | `#2f3133` | `--color-graphite` | Badge fills, dark nav, subtle card borders |
| Slate | `#7a7b7c` | `--color-slate` | Muted helper text, icon strokes, secondary borders, dividers |
| Smoke | `#666666` | `--color-smoke` | Secondary text on light surfaces |

**DERIVED warm neutral ramp** — the source is a cool white system; the product canvas is shifted to earth-toned paper. These five replace Pure White and Fog everywhere in light mode. Pure White survives only as the primary-action label and in dark-theme text.

| Name | Value | Token | Role |
| --- | --- | --- | --- |
| Bone | `#f7f2e8` | `--color-bone` | Light canvas (`--bg`) — the “white silence”, warmed |
| Warm White | `#fffdf8` | `--color-warm-white` | Cards, inputs, sheets, popovers (`--surface`); sits just above Bone so surfaces separate without borders doing all the work |
| Sand | `#ece4d5` | `--color-sand` | Section bands, hover surfaces (`--surface-2`); the app-shell canvas |
| Clay | `#85796a` | `--color-clay` | Control edges, dividers, muted-2 marks — the warm stand-in for Slate |
| Warm Smoke | `#6b6355` | `--color-warm-smoke` | Secondary text at 14–16px — the warm stand-in for Smoke |

### 2.2 Semantic mapping (light)

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | Bone `#f7f2e8` | Light canvas; never pure white |
| `--surface` | Warm White `#fffdf8` | Cards, sheets, inputs, popovers |
| `--surface-2` | Sand `#ece4d5` | Section bands, hover surfaces; app-shell canvas |
| `--secondary` / `--secondary-ink` | The theme switch's face (`--toggle-face`) / `--ink`, in both themes | Secondary buttons, table header and footer bands. Rule in §9 |
| `--secondary-band` | The switch's light top edge and bottom shade | Depth of a secondary band |
| `--ink` | Carbon Ink | Primary text (17.20:1 on Bone, 18.87:1 on Warm White) |
| `--muted` | Warm Smoke `#6b6355` | Secondary text at 12–15px (5.32:1 on Bone) |
| `--muted-2` | Clay `#85796a` | Only at ≥18px or non-essential marks (4.18:1 — below AA for small text) |
| `--line` | 26% Clay + Warm White | Soft dividers and card edges |
| `--line-strong` | Clay `#85796a` | Control borders and anything that must read as an edge (3.81:1 on Bone > 3:1) |
| `--accent` | Signal Coral | Primary action fill, focus ring |
| `--accent-ink` | Carbon Ink | Text/icons **on** coral for every surface except the primary key (6.02:1). White is 3.19:1 and stays out of coral — the primary-action label is the one exception (§5 Button) |
| `--accent-hover` | Persimmon | Hover/pressed fill for primary actions (carbon text 6.25:1) |
| `--accent-soft` | `#f9e6e1` (DERIVED warm mist) | Selected nav, badges, hover wash |
| `--accent-text` | `#cf2a43` (DERIVED) | Coral-family links and required marks (5.08:1 on Warm White, 4.63:1 on Bone) |
| `--focus` | `#f03b53` (DERIVED, light only) | Focus ring, 2px, offset 2 (3.45:1 on Bone; Signal Coral is 2.86:1 there). Dark keeps `#ff5065` |

**DERIVED status colours** — retained from `scope.md` §8.1 because Contrast has no status system. They are functional, not brand; coral must not double as success or danger.

| Token | Value | Soft | Contrast on Warm White |
| --- | --- | --- | --- |
| `--ok` | `#1d7f53` | `#e3f4ea` | 4.90:1 |
| `--warn` | `#9d5e0a` (DERIVED, darkened from `#a8670f` to clear 4.5:1 on paper) | `#fbf0dc` | 5.11:1 |
| `--bad` | `#b8352a` | `#fbe6e3` | 5.77:1 |
| `--info` | `#2b64a8` | `#e5eefa` | 5.92:1 |

### 2.3 Contrast rules (computed from the tokens)

- Signal Coral on Warm White is **3.14:1**. It passes the 3:1 non-text threshold (control edges) and fails the 4.5:1 text threshold. Never use it for body copy, small labels or links.
- White on Signal Coral is **3.14:1**, so it fails the 4.5:1 text threshold. Primary buttons use Carbon Ink on coral, or the darkened `--accent-text` coral (`#cf2a43`) with white text if a conventional fill is required. Pick one and use it everywhere. The white label on the primary button is the one accepted exception (§5).
- Ember Wash (2.57:1) and Persimmon (3.07:1) are decorative only — never text.
- Clay is **4.18:1** on Warm White and 3.81:1 on Bone: fine for edges, reserved for ≥18px or non-essential marks. Small muted text uses Warm Smoke (5.32:1).
- Text ≥4.5:1; control edges, focus rings and state fills ≥3:1. Verify in a real browser — jsdom cannot see colour.

### 2.4 Dark theme (DERIVED — needs visual review)

The source is light only. `scope.md` requires dark mode, so these are proposed values using the same palette logic.

| Token | Dark value |
| --- | --- |
| `--bg` | `#0e0f10` |
| `--surface` | `#17181a` |
| `--surface-2` | `#1f2023` |
| `--ink` | `#f4f4f8` |
| `--muted` | `#a3a5a7` (≈7.7:1 on bg) |
| `--muted-2` | `#8b8d90` |
| `--line` | 35% Slate + dark bg |
| `--line-strong` | `#666666` (≈3.1:1 on surface) |
| `--accent` | `#ff5065` |
| `--accent-ink` | `#0e0f10` |
| `--accent-hover` | `#ff7a59` |
| `--accent-soft` | `#2a1619` |
| `--accent-text` | `#ff8091` (≈7.4:1 on surface) |
| `--ok` / `--warn` / `--bad` / `--info` | `#5cc996` / `#e3a94f` / `#ef7d72` / `#7fb0ec` |
| Shadows | Suppressed; use `--line` borders instead |
| `--toggle-*` (theme switch) | See §5 Theme switch — the one component with its own shadow stack |

### 2.5 Theme modes and switching (DERIVED)

- Three modes: `light`, `dark`, `system`. The default is `system`, which resolves from `prefers-color-scheme`.
- The mode is stored as a plain string in `localStorage.theme` and applied to `<html>` as `data-theme` holding the **resolved** value (`light` or `dark`), never the word `system`. `color-scheme` travels with it, so form controls, scrollbars and the text caret follow the theme.
- An inline script in `index.html` resolves and applies the attribute before first paint, so a reload never flashes the other theme.
- `src/lib/theme.ts` owns every rule: `resolveTheme`, `applyTheme`, `setThemeMode`, `toggleThemeMode` and the `useTheme()` hook. In `system` mode it also follows a live `prefers-color-scheme` change and a `storage` event from another tab.
- Components never read the mode. They consume tokens only, so a new component works in both themes without being touched (§9).
- The one visible control is the global theme switch in §5.

### 2.6 Canvas split (DERIVED)

- **Auth:** Bone canvas, Warm White surfaces — the “white silence” of the reference, warmed to paper.
- **App:** Sand canvas with Warm White surfaces. Dense tables and cards need separation that paper-on-paper cannot give; Sand provides it without adding a second accent.

---

## 3. Typography

### 3.1 Family

Source family: **Gilroy** (commercial — do not ship without a licence). Source substitutes: Sora, DM Sans, Manrope.

Adopted substitution (DERIVED):

- `--font-display`: **Sora** — closest geometric match for headings and the auth screen.
- `--font-body`: **Manrope** — open apertures and a tall x-height for dense UI.
- Weights: 500, 600, 700. No 400.
- Letter spacing: 0 at every size — the reference never adjusts tracking.
- Self-hosted via `@fontsource-variable/*`; no Google Fonts CDN.
- A single-family Manrope build is acceptable if the two families read inconsistently.

### 3.2 Scale

Source values, plus the dense steps an operations console needs (marked DERIVED). This
is the **second** pass of the scale (2026-11-30): the first implementation ran one step
larger at every level (12/13/14/16/18/20/24/32/48/56) and read heavy on a 420px drawer
and a 40px-row table, so everything dropped roughly 6%. Body is **15px** now; form
controls keep **16px below 640px** because anything smaller makes iOS zoom the page on
focus (§5 Field and input).

| Token | Size | Line height | Weight | Use |
| --- | --- | --- | --- | --- |
| `--text-2xs` | 11px (DERIVED) | 1.36 | 600 | Timestamps, KPI meta |
| `--text-xs` | 12px (DERIVED) | 1.42 | 500 | Helper and error text, table headers, badges, drawer card titles |
| `--text-sm` | 13px (DERIVED) | 1.46 | 500 | Labels, nav, table cells, drawer rows |
| `--text-base` | 15px (DERIVED) | 1.53 | 500 | Body, inputs on pointer devices (16px on phones, §5) |
| `--text-lg` | 17px (DERIVED) | 1.53 | 500 | Reading text, form intros, drawer title |
| `--text-xl` | 19px (DERIVED) | 1.58 | 600 | Card titles |
| `--text-2xl` | 22px (DERIVED) | 1.36 | 600 | Section headings |
| `--text-3xl` | 28px (DERIVED) | 1.21 | 700 | Page titles, auth heading |
| `--text-display` | 44px (source heading, scaled) | 1.11 | 600 | Rare display moments only |
| `--text-hero` | 52px (source display, scaled) | 0.8 | 700 | Not used in app chrome; marketing only |

- Body paragraphs max 70ch.
- Money and tabular figures use `font-variant-numeric: tabular-nums`.
- Headings are sentence case. The one all-caps element is the drawer card title (§5
  Drawer), which is small, tracked and never a heading in reading order.

---

## 4. Spacing, radii, borders, shadows

- Base unit: **8px**. Source scale: 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 112, 120.
- Dense additions (DERIVED): 4px and 12px.
- App rhythm: 4 (icon gaps), 8 (inside controls), 12 (field stacks), 16 (card padding on phone), 24 (card padding desktop, page gutters), 32/48 (section gaps).
- Radii: 4 (`sm`), 8 (`md`), 12 (`lg`), 16 (`xl`), 20 (`2xl`), 24 (`3xl`), 9999 (`pill`). Buttons use 8 (`md`) — a rounded rect rather than a pill, matching the prototype's `.btn` and the login button. Inputs use 8 (`md`); badges lean pill. Reserve `pill` for badges and chips, not actions.
- Borders: 1px. Soft dividers use `--line`; control edges use `--line-strong`.
- Shadows (DERIVED; source states 0.06 alpha, geometry missing). Warm-tinted in light (`rgb(58 46 32 / …)`), because a neutral shadow reads grey and cold on paper:
  - `--shadow-card: 0 1px 2px rgb(58 46 32 / 0.06)`
  - `--shadow-pop: 0 8px 24px rgb(58 46 32 / 0.08), 0 2px 6px rgb(58 46 32 / 0.04)`
  - Dark theme: no shadows; borders only.
- Touch targets: **40px is the default control height** (buttons, inputs, select
  triggers, table rows, nav rows). 44px is reserved for the round theme switch and
  full-size shell icon buttons; the compact details drawer shrinks its close button to
  32px and its footer actions to 32px. The density pass (2026-11-30) moved the default
  from 44 → 40 across the app; re-check the 32–40px controls on a real device.

---

## 5. Components

Visual rules only. Behaviour, keyboard handling, focus management and ARIA come from ui-sdk (`@ui-sdk/react/*`); see §6.

### Button

**DERIVED — authored for this project, no source precedent.** The Contrast record's component section was truncated (§10), and the prototype's button is flat: `--surface` fill, 1px `--line` border, 8px radius, 8px/14px padding, no gradient and no bevel. The coral gradient face and inset bevels specified below are a project decision made on the login screen. They are not a source measurement. Treat them as revisable.

**Every text button is the same beveled clay key** (client request, 2026-11-28): one `.btn` class in `src/styles/app.css`, white label (`--btn-label`) in both themes, variants pick only the face colour through `data-variant`. Icon-only controls (sidebar collapse, password reveal, bottom tabs) stay ghost; the theme switch keeps its own clay disc.

| Variant (`data-variant`) | Face (`--btn-face`) | Label | White-label contrast |
| --- | --- | --- | --- |
| `primary` (default) | `--accent` Signal Coral | `--btn-label` | 3.19:1 — accepted deviation, below |
| `danger` | `--danger-face` `#b8352a` in both themes (dark `--bad` is too light for white) | `--btn-label` | 5.77:1 |
| `neutral` | `--neutral-face` Graphite (dark: 80% Graphite + white) | `--btn-label` | ≥ 6:1 |
| `secondary` | `--secondary`: the theme switch face and depth (`--toggle-*`, `--clay-raised`). Used by the icon-only Logs button | `--secondary-ink` | not measured |

- Hover: +4% brightness. Pressed: face moves down 1px, bottom shade becomes an inner shadow. Disabled: 45% opacity, depth removed.
- `data-size="sm"`: 36px high, 0 12px padding, 13/600, pill radius — for compact chip actions.
- **`.drawer-action`**: 32px high, 0 12px padding, 12/600, 8px radius — the action pair in
  a details-drawer footer (§5 Drawer). Same bevel face as every other `.btn`; only the
  size differs.

- Height 40px (was 44 before the 2026-11-30 density pass); padding 0 24 (`--space-6`);
  radius 8 (`--radius-md`); text 15/600.
- Focus: 2px `--focus` outline, 3px offset.
- Disabled: 45% opacity, not-allowed cursor, no hover change.
- Primary label is Pure White in both themes (client request), which measures **3.19:1** on Signal Coral and so misses the 4.5:1 body-text rule in §2.3. (Measured against the flat `--accent`; the gradient face shifts slightly across the bevel.) It is an accepted brand deviation, not an oversight. The compliant fix is a Carbon Ink label at **6.02:1**, or a darker coral face that lets white reach 4.5:1.
- One coral (`primary`) button per screen; other text buttons use `neutral` or `danger`.
- Primary is a tactile key, but a soft one (a project decision, not a source measurement: face gradient and bevel only, no extruded base and no cast shadow): vertical face gradient `--bevel-light` (0%) → `--accent` (8%) → `--bevel-dark` (100%), and its edge is lit purely by inset shadows — `inset 0 1px 0 --bevel-highlight` for the top bevel, `inset 0 -2px 3px --bevel-shade` for the bottom. **No border:** a rim line on coral reads as a dark outline against the light canvas, so the button has none.
- Hover brightens the face 4%. Pressing moves the face down 1px and swaps the bottom shade for a short inner shadow. Disabled drops the depth. Every variant shares this bevel; the face gradient is computed from `--btn-face` (86% face + Pure White → face).
- Bevel tokens, defined in `src/styles/tokens.css` and derived from `--accent` with `color-mix` so they follow the theme:
  - `--bevel-light`: 86% `--accent` + Pure White — gradient stop at 0%
  - `--bevel-dark`: 85% `--accent` + Carbon Ink — gradient stop at 100%
  - `--bevel-highlight`: `rgb(255 255 255 / 0.16)` — top inset line
  - `--bevel-shade`: `rgb(14 15 16 / 0.12)` — bottom inset shade
- Press motion is **120ms** `cubic-bezier(0.2, 0, 0, 1)` on `transform`, `box-shadow` and `filter` — faster than the 160ms system default in §8, because a key press reads as sluggish above ~120ms. This is the one documented exception to §8.

### Theme switch

**DERIVED — authored for this project, no source precedent.** The Contrast record's dark-mode section was truncated (§10), and the prototype ships no theme control at all: it carries only a `prefers-color-scheme` media query and a `[data-theme="dark"]` block, with nothing in its markup that ever sets the attribute. The claymorphic treatment below is a project decision made on the login screen. Treat it as revisable.

- One global control, mounted once in the root layout so every route has it: fixed 16px from the top and right edges, above page content (`z-index: 10`).
- Shape: a 44px circle (`--radius-pill`) — the only circular control in the system; every other action is an 8px rounded rect (§4).
- Style: **claymorphic** — a puffy disc pressed out of the canvas, not a flat button and not a neumorphic cut-out. It is the one place in the system where shadows carry the form (§4 otherwise keeps depth to a 1px edge).
- Stack, outermost first:
  1. one soft drop shadow, `0 8px 16px -6px var(--toggle-shadow-dark)`
  2. a 1px bevel line inside the top edge, `inset 0 1px 0 var(--toggle-bevel-light)`
  3. a 1px bevel line inside the bottom edge, `inset 0 -1px 0 var(--toggle-bevel-dark)`
  4. inner light from the top left, `inset 3px 3px 7px var(--toggle-shadow-light)`
  5. inner clay shade from the bottom right, `inset -5px -5px 11px var(--toggle-shade)`
  6. a face gloss, `radial-gradient(circle at 32% 26%, var(--toggle-gloss), transparent 62%)`
- Rim: `1px solid var(--toggle-rim)` — a clay tint (38% Clay + Warm White) in light and a lifted surface in dark. Never black, never `--line-strong`.
- Hover lifts the drop shadow 2px; pressing squashes it: `translateY(1px)`, a 2px drop, and the bevel lines swap so the top edge shades instead of lighting.
- Content: Feather `FiSun` / `FiMoon` from `react-icons/fi` at 18px in `--ink`. `data-resolved` on the button picks the icon: the current theme's icon sits at full opacity and 0°, the other at 0 opacity, 0.4 scale and −90°.
- The press pins the opposite of what is on screen, so the first press from `system` becomes an explicit `light` or `dark`.
- The name states the action, not the state: `aria-label="Switch to dark theme"` / `"Switch to light theme"`, mirrored in `title`. The control has no visible text, so the name is never optional. The 44px target and the focus ring are unchanged by the clay treatment.
- Focus: the global 2px `--focus` outline at 3px offset.

| Token | Light | Dark |
| --- | --- | --- |
| `--toggle-face` | Warm White | 90% Surface + white (a lifted charcoal) |
| `--toggle-gloss` | `rgb(255 255 255 / 0.95)` | `rgb(255 255 255 / 0.16)` |
| `--toggle-shadow-light` | `rgb(255 255 255 / 1)` | `rgb(255 255 255 / 0.16)` |
| `--toggle-shade` | `rgb(133 121 106 / 0.42)` | `rgb(0 0 0 / 0.7)` |
| `--toggle-shadow-dark` | `rgb(58 46 32 / 0.22)` | `rgb(0 0 0 / 0.6)` |
| `--toggle-rim` | 38% Clay + Warm White | 72% Surface + white |
| `--toggle-bevel-light` | `rgb(255 255 255 / 0.95)` | `rgb(255 255 255 / 0.24)` |
| `--toggle-bevel-dark` | `rgb(133 121 106 / 0.55)` | `rgb(0 0 0 / 0.75)` |

### Field and input

- Label: 13/500 `--ink`, 6px above the control.
- Input: 15/500 (16px below 640px), 40px minimum, radius 8, 1px `--line-strong`, padding
  0 12px, `--surface` fill. The phone exception is not cosmetic: iOS zooms the page when
  a focused control is under 16px.
- Select trigger (`[data-slot="select-trigger"]`) matches the Input exactly: same height,
  border, fill and text size; the chevron sits at the end.
- Placeholder: `--muted`.
- Focus: border `--accent` plus 2px `--focus` ring at 1px offset.
- Invalid: border `--bad`; message 12/500 `--bad` below the field.
- Helper: 12/500 `--muted`.
- Required is stated in text, not only by colour.
- Use ui-sdk `Field`, `FieldLabel`, `Input`, `FieldError`; never a bare `<input>` when
  the SDK has a part for it.
- **Compact variant** for a form inside a details drawer (`.user-form--compact`): labels
  and helpers 12, controls 36px high and 13px text, action bar 32px buttons. The
  standalone create drawers keep the sizes above.

### Card

- `--surface`, radius 16 (phone) / 20 (desktop), `--shadow-card` (shell cards use
  `--clay-card`, §5 Depth), padding 16 / 24.
- Header 19/600; body 15/500; footer actions right-aligned.
- No decorative coral on cards; accent belongs to the action.

### Table

- Cell text 13/500; header 12/600 `--muted`; row height 40; 1px `--line` dividers.
- **Every table's header and footer are fixed bands in the secondary colour** (`--secondary` with `--secondary-band`; client rule, 2026-12-02), never `--surface-2` or a new colour; the header bottom and footer top share the same 1px `--line`; only the body scrolls. On desktop
  the card is always 70% of the window height, so the table never collapses to two rows.
- No zebra striping; hover uses `--surface-2`.
- Clickable rows: the whole row is the target, the name is also a real `<button>` so
  keyboard users have an element to focus; the body gets `tabIndex={0}` so it can scroll.
- Numeric columns right-aligned with tabular figures.
- Footer band: total on the left, status counts on the right, 12/500 `--muted`.
- Phone: rows become stacked cards with visible labels; never a horizontally scrolling
  table at 360px.

### Badge and pill

- 11/600, pill radius, 4px 10px padding.
- Accent badge: `--accent-soft` fill, `--accent-text` text.
- Status badges: soft fill + base status colour.
- Never a coral fill with white text.

### Drawer (details and forms)

**DERIVED — authored for this project, added 2026-11-30.** ui-sdk `Drawer` supplies the
behaviour; the visual contract below is ours.

- Side: right, `min(420px, 100vw)`, full height, `--surface`, 1px left `--line`,
  `--shadow-pop`. Backdrop `rgb(14 15 16 / 0.45)`.
- **Header** — one compact band, 48px high, 16px/600 title (truncated with an ellipsis),
  32px ghost close button on the right. The standalone create drawers keep the 56px
  header used by page shells.
- **Body** — scrolling region made of **container cards**, not a flat run of facts. Each
  card is 1px `--line`, radius 12, with a header strip and rows:
  - card background `--card-bg`, header strip `--card-head-bg`
  - **light theme:** both are `--surface`, so a card is an outline plus dividers — never a
    tinted or dark box on warm-white paper
  - **dark theme:** `--card-bg` is `--bg` and the header is `--surface-2`, so containers
    stay recessed
  - card title: 12/700, `--muted`, all-caps, 0.05em tracking (the single tracked element
    in the product, and the only all-caps one)
  - row: 13px, 128px label column (`--muted`, 600) and a value column; 1px `--line`
    between rows; below 400px the label stacks above the value
  - lists inside a row (e.g. salons a manager supervises) are pill chips, 11/600
- **Footer** — pinned under the scrolling body, 1px top `--line`, buttons right-aligned
  and only as wide as their text (never stretched). Two `--drawer-action` buttons: the
  positive action `primary`, the destructive one `danger`.
- **Edit mode is in place.** The Edit button in the footer swaps the drawer body for the
  form (header title becomes "Edit user" / "Edit salon"); Cancel or a successful save
  returns to the read-only view, and the list reloads. There is never a second drawer on
  top of the first. The in-drawer form uses the compact variant above, so text, controls
  and buttons match the view they replace.
- **Destructive actions confirm first.** Deactivate (user) and Delete (salon) open the
  Alert (§5 Dialog) above the drawer; the drawer stays put underneath. A disabled user's
  footer shows Activate (`neutral`) instead, also confirmed. The admin has no Deactivate.

### Checklists (2026-12-03)

- Same page layout as Settings: one bar, tabs on the left, then on the right the filters and the action in this order: **salon select → date range button → Edit checklists** (or only the status pill on Today). The date range button and Edit checklists are icon-only 40px primary buttons (settings icon, name and tooltip "Edit checklists") on every screen size; the salon select shows only how many salons are chosen, "Salons (3)", on desktop and only its icon below 960px. It picks several salons at once: "All salons" (tick, dash when some) then a tick box per salon; all are chosen at first. Then the fixed-height table or the content.
- **Filters are primary buttons** like the page action beside them (coral `.btn` primary, pressed while open), never flat inputs. Each has an icon (store for the salon, calendar for dates), its value and a chevron; **on phone and tablet (< 960px) they shrink to the icon only**, like Edit checklists, with the name kept for screen readers and as a tooltip.
- **Days as cards for every role** (`day-cards.tsx`), on desktop too (admin since 2026-12-04). A raised card per salon day (salon or date as the title, status pill, manager, 6px progress bar, "18 of 22 ticked", submitted time), grouped under each date (13/700 `--muted`) when several salons show. A card opens the day drawer.
- **Checklist settings drawer** (admin, Edit checklists): no title bar; its header is two tabs in the Settings tab style, **Checklists** (the list editor, New checklist in the footer) and **Config**: a **Days off** card (a tick box per weekday, Monday first; at least one day must keep a checklist; those days show the **"Off day"** status pill (`pill--off`: `--info-soft` with `--info`); the salon manager's Today tab shows, centred in a 70dvh card, the **off-day illustration** (`EmptyState art="off-day"`: the client's "Closed sign" scene, `src/assets/illustrations/off-day.svg`; it keeps its own colours, which read on both themes, and only its pink becomes `--accent`; up to 260px wide); up to 260px wide) over "It's an off day" and "No checklists today. Enjoy the break."). Cluster managers and admin keep a card per salon on an off day (the "Off day" pill); **opening it, the day drawer has no tabs**: its header shows the salon and date, and its body the off-day illustration ("It's an off day", "No checklists and nothing to approve for … on …"), then two time fields in a drawer card, "Checklists close at" and "Approvals close at" (India time, every day, empty = no limit, approvals must close later). The Config tab's **footer is fixed**: Cancel (closes the drawer) and Save; no "no limits" button. Salon managers see "Submit by 4:00 pm" (then "Closed at 4:00 pm") beside the status pill and closed cards read "Closed, not submitted"; the Approval tab starts with "Approve by 6:00 pm" (red "Approvals closed at…" once over) and late steps say "Not approved in time."; cards say "Not approved in time".
- **Approval (2 tiers):** a submitted day is approved by the cluster manager, then admin (admin alone when the salon has no cluster manager). The **day drawer's header is two tabs** in exactly the Settings tab style (recessed track, coral key with 8px corners, never a pill), **Checklists** (the day and its lists) and **Approval**: a vertical progress line running the full height of the drawer with three steps (Submitted by the salon manager → Cluster manager → Admin). 32px dots: done = coral with a white tick and a coral line to the next step, current = coral ring with a soft halo, waiting = grey, skipped = dashed. **The Approval tab is disabled (45% opacity, tooltip "Approval opens at 4:00 pm") until the day's checklists close**, and cards say "Approval opens at 4:00 pm" until then. The one whose turn it is gets a primary **Approve** under their step (confirmed by the Alert; a toast after). Day cards show "Waiting for you to approve", "Waiting for the cluster manager", "Waiting for admin" or "Approved" (coral).
- **Days load in pages of about 100 cards** (server side, `GET /records?limit=100&before=`): as many whole days as fit for the salons shown (7 salons → 14 days, 1 salon → up to 92). **Load earlier days** (secondary button, centred under the cards) adds the page before; at the salons' first day it reads "No earlier days.". No count or month band for any role. The first page starts at the date picked in the calendar (today by default).
- **The date is chosen with the date button** (`src/defaultcomponents/date-button.tsx`, ui-sdk Calendar in a Popover, single date): an **icon-only** 40px primary button (calendar icon), its name and tooltip giving the day ("Days from: 3 Dec 2026"). It **defaults to today**; one press on a day of any month picks it and closes, and the cards load from that day back (server side), with Load earlier days going further back. The popup's footer says what is shown and has a **Reset** button (secondary, 32px, back to today; disabled while today is shown). Days after today are disabled. No ranges.
- Salon day (manager, Today): **a raised card per list** (the role-card style: icon, name, "3 left" / "All ticked", a 6px coral progress bar; complete shows a coral tick emblem (**success is the primary colour, not green**, client rule 2026-12-03), "2 of 5 ticked"). A card opens a right drawer: "Tick all", then the items as 48px rows with a 24px tick box (coral when ticked), and only **Submit** (primary) in the footer. **Every tick saves as it is made** (the card band says "Saving…" meanwhile; a failed tick goes back with the reason); Submit (only when every item is ticked, confirmed by the Alert) sends them and locks that list, then a toast says how many lists are left, or "Checklist submitted" after the last one. A submitted list's card says "Submitted" and its drawer only shows the ticks. The tab row shows only the day's status pill; there is no whole-day Submit button and no count. Read-only days (the day drawer for admin, cluster and salon managers) show the lists as drawer cards, each with a line under its title: **"Submitted at 9:42 am by Anjali Krishnan"** (coral, 12/600) or "Not submitted yet" (muted).
- **Checklist cards** (salon days and lists) are on `--surface` with `--ink`, the same as the Settings user cards on phones, not the `--secondary` face of other role cards.
- **Checklists page fits the window** (every role): the window never scrolls; the tab / salon picker / calendar / Edit checklists bar stays on top and **only the cards area scrolls**, with the app's thin scrollbar (`--line-strong` thumb, as the sidebar).
- Status pills: Submitted `--ok`, In progress `--warn`, Not started neutral, Missed `--bad`, **Off day** info blue (`--info-soft` / `--info`).
- List editor: a drawer card per list, quiet 28px icon tools (move, edit, delete), "Add item" as an accent text button; New checklist in the drawer footer.

### Permission cards and switches

- One raised card per role in the secondary colour (`--secondary`, `--toggle-rim`, `--clay-card`); the whole card is the button. Icon `--muted`, no coral. Three columns, one on phone.
- Switch: 40 x 24 pill. Off `--surface-2` with a `--line-strong` thumb; on `--accent` (primary, client rule, 2026-12-03) with a `--btn-label` thumb moved right. Locked: disabled with the reason in text.

### Navigation

- Sidebar ≥960px: `--surface`, 1px right border `--line`, 240px wide.
- Inactive items stay flat (client request, 2026-11-28): hover is a plain `--surface-2` wash with no shadow or bevel; pressing only moves the row down 1px. No dividers; 4px gap between rows.
- Active item: the coral key from the Sign in button: face gradient `--bevel-light` → `--accent`, `--key-bevel`, white label and icon (`--btn-label`). Same 3.19:1 white-on-coral deviation as §5 Button. The phone bottom tab uses the same key for the current tab.
- Nav rows are 40px high (44 before the density pass); 13/600 label.
- Sidebar collapse button: flat ghost icon button (client request, 2026-11-28): transparent, `--muted` icon, `--surface-2` wash on hover, no shadow or bevel.
- Account: three levels, no badges. Coral-key avatar with white initials is the only visual anchor; name 14/600 `--ink` on its own line; one meta line 13/500 `--muted` reading "Role · scope" (e.g. "Admin · All salons"), with the role set apart by weight (700) only. A ghost key icon button at its right opens Change password (2026-12-03); on the collapsed rail it stands alone.

### Depth (DERIVED, client request 2026-11-28)

Two recipes, defined once in `tokens.css` and reused everywhere; components never hand-write these shadow stacks.

| Token | Use |
| --- | --- |
| `--key-bevel` / `--key-bevel-pressed` | Filled keys: every `.btn`, the active nav row, the active tab, the avatar |
| `--clay-raised` / `--clay-pressed` | Neutral clay controls on `--toggle-face`: reserved; no shell component uses them now (nav hover, the collapse button and the account card are flat) |
| `--clay-card` | Cards (`--surface`, 1px `--toggle-rim`): a soft lift plus top/bottom bevel lines |

This replaces the flat `--shadow-card` on shell cards and supersedes "shadows at 0.06 alpha" (§1) and "dark theme: no shadows" (§4) for these components only.
- Top bar 64px; mobile header 56px; bottom tabs 64px plus safe-area inset.

### Dialog, toast, popup

- Dialog: `--surface`, radius 20, `--shadow-pop`, backdrop `rgb(14 15 16 / 0.45)`, max width 480.
- **Alert** (`src/defaultcomponents/alert.tsx`, ui-sdk `AlertDialog`): the confirmation for
  destructive actions and signing out. Centered, 420px wide, 24px padding, radius 20, 1px `--line`; title
  17/700, consequence text 13 `--muted`; buttons right-aligned at the `.drawer-action`
  size (32px, 12/600): Cancel `neutral`, then the action (`danger`, or `primary` for a
  reversible one like Activate). It stays open while the request runs and shows a failure
  inline in the `--bad` box; the backdrop does not dismiss it, Escape and Cancel do.
- **Error screen** (`src/defaultpages/error-page.tsx`; the Page not found screen uses the same layout and illustration): the root route's and router's error component. The client's "404 Error" illustration (Storyset, `src/assets/illustrations/error-404.svg`, shown by `Illustration404`), recoloured at import to tokens (pink → `--accent`, the dark slate `#263238` kept (hair, outlines; it must stay dark in both themes), shirt → `--muted`, whites → `--surface`, greys → `--line`/`--line-strong`) so it follows the theme, up to 360px wide, a display title, a 13 `--muted` message and a primary **Try again** (reloads the route), centred. When the server can't be reached (no connection or 5xx) the title is "Can't reach the server"; otherwise "Something went wrong" with the error's message. Never the router's default "Something went wrong! Hide error".
- **Toast** (`src/defaultcomponents/toast.tsx` + `src/lib/toast.ts`, ui-sdk Toast): reuse it, never an inline "done" message. Call `toast.success(title, { description })` (also `.error`, `.warning`, `.info`); `<Toaster />` is mounted once in `root-layout.tsx`. Surface, 1px `--line`, radius 12, `--shadow-pop`; 380px at the bottom right (16px from the edges on phones); a status icon (success in the **primary colour**, error `--bad`, warning `--warn`), 13/700 title, 12/500 `--muted` description and a dismiss ×. Newer toasts stack in front and the stack opens on hover; swipe or × dismisses.
- Enter 180ms, exit 140ms; never block the page.

### Dashboard

Admin, and cluster managers for their own salons (backend `docs/dashboard.md`); `src/modules/dashboard`, classes `.dash-*`.

- **Every card states its finding** in a sentence under its title, worked out from its figures, with an icon for good,
  watch and late. A card opens its screen with **Open**.
- **Order:** collection beside *Needs you* and today's rings, the totals as one divided strip, then the cards that
  explain them. On phones *Needs you* comes first.
- **One coral panel** (the primary key's colour and bevel) holds the one large figure, the collection, over a half dial
  with a mark at today's even pace. White there only at display size; the small text is Carbon Ink.
- **Clay details:** icon keys and count badges are raised and fills carry the key's bevel. Dials and bars grow once on
  load, not with reduced motion. An empty card shows its illustration.
- **Chart colours:** `--chart-1` Signal Coral (the money, service, cash), `--chart-2` blue (product, UPI), `--chart-3`
  ochre (card), in that order beside each other, checked for colour-blind readers in both themes. Last month and the
  pace are greys. Status colours are for status only, always with a sign or a word.
- **Charts** are SVG, no library: hairline grid, 2px lines, columns up to 24px, one axis. A day reads out on pointing or
  with the arrow keys, and the same figures are in **Table**.
- **A salon manager's** (`salon-dashboard.tsx`) is their day, not a report: today's checklist beside their report and deep
  clean, their team beside the month on the coral panel, then tasks, meetings and notices. Lists, tasks, meetings and notices
  open in their own drawers on the dashboard. A tinted tile is something to open or someone; green once it is done.
- **A staff member's** (`my-dashboard.tsx`) is only their own work: their points and the way to the next star on the coral panel,
  their report, tasks, contests, leave and notices. It shares its cards with the salon manager's (`day-cards.tsx`).
- **Scrolling** is the app's: the bar stays, the area under it scrolls with the slim rounded scrollbar.

---

## 6. ui-sdk styling contract

Two documents, two jobs. This file is the design system: colour, type, spacing, shape, and the visual rules for each component. **ui-sdk is the behaviour layer** — keyboard navigation, focus, selection, dismissal, popups and the ARIA they need. It renders no styles of its own, so it never competes with this file: ui-sdk owns *how a control behaves*, `design.md` owns *how it looks*.

For behaviour detail, read the installed docs, not this file: `frontend/node_modules/@ui-sdk/react/docs/llms.txt` is the index, then only the pages the task needs (`docs/components/select.md`). The `ui-sdk` skill covers the workflow.

- **Declare the layer.** `@layer ui-sdk;` is the first line of `src/styles/app.css`, above any other import, so design-system styles win over the library's defaults.
- **Import from entries.** One component per entry (`@ui-sdk/react/select`), never from a package root, never `@ui-sdk/core/internal/*`.
- **Style from state.** Target `data-slot` (`[data-slot="select-trigger"]`) and state attributes (`data-open`, `data-pressed`, `data-disabled`, `data-side`). Never inline styles for state, never generated ids.
- **Popups** get `data-starting-style` before they enter and `data-ending-style` while they exit, and stay mounted until the exit finishes. Exit styles go on `data-ending-style`.
- **Don't hand-roll what ui-sdk ships.** Before writing any `role=` attribute, check the component table in the skill's `references/build-interface.md`. A `div` with `role="listbox"`, `"menu"`, `"dialog"`, `"tablist"`, `"switch"` or `"slider"` next to an installed ui-sdk package is almost always a bug.
- **Forms:** wrap controls in `Field` with `FieldLabel` and `FieldError`; put `Input` inside it for text. Never a bare `<input>` in a page.
- **Focus rings** use `outline` (not `border`) so layout does not shift.
- **Dark mode works without touching a component.** ui-sdk parts read tokens like every other element, so a new component is correct in both themes by construction (§9).

---

## 7. Layout

### Auth (login)

- Bone canvas; content column max 400px, centred vertically, 24px gutters on phone.
- Order: wordmark, 28/700 heading, 15/500 muted line, fields (12px gap), full-width primary button, 12/500 footer.
- No card chrome on paper; separation comes from whitespace. A single Coral Mist band is allowed behind the wordmark, never a full-page wash.
- Phone: same column, button remains full width, no modal.

### App shell

- Sidebar 240px at ≥960px; top bar 64px; content fills the window width with 24px gutters (16px on phone). No max width: dense tables use the space on large or zoomed-out screens (changed 2026-11-30; was max 1280px).
- Sand canvas, Warm White surfaces.
- Bottom tabs below 960px; thumb-reachable primary action.
- Breakpoints: 640, 960, 1280.
- Exception-first dashboards: status is text plus colour, never colour alone.

---

## 8. Motion

- 160ms `cubic-bezier(0.2, 0, 0, 1)` for state changes; 180ms enter / 140ms exit for popups.
- Exception: the primary button's press transition runs at **120ms** (§5 Button). Hover, focus and everything else stay at 160ms.
- No parallax, no looping motion, no entrance animation for data tables.
- Respect `prefers-reduced-motion: reduce` → 0ms.
- Focus moves on open/close; never scroll-jack.

---

## 9. Hard rules

- No raw hex, `rgb()` or named colours in components. Tokens only.
- No white text on coral and no coral text below 18px. Use `--accent-ink` or `--accent-text`. The primary-action label is the single documented exception (§5 Button).
- Coral is not an error colour. Errors use `--bad`.
- No coral fills for large surfaces in the app shell.
- Small muted text uses Warm Smoke (`#6b6355`), not Clay.
- No `#ffffff` canvas or surface in light mode; canvas is Bone and surfaces are Warm White.
- No all-caps, no tracking adjustments, no more than two font families. **One exception:**
  the drawer card title (12/700, caps, 0.05em) — it labels a group, not a heading.
- No tinted or dark container fills in the light theme: cards are outlines on the surface,
  using `--card-bg` / `--card-head-bg` so the dark theme can stay recessed independently.
- No CDN fonts; Gilroy requires a licence.
- No colour-only status; pair with text or an icon.
- Dark mode must work without touching a component.
- **Secondary colour = the theme switch** (client rule, 2026-12-02). Anything secondary (secondary buttons such as Logs, every table header and footer) uses `--secondary`, which is defined from the theme switch's face so both always match, in light and dark. Never give a secondary element its own colour; to change it, change the switch.

---

## 10. Open items

- **Source completeness:** shadows, component rules, responsive guidance and the HTML examples were truncated. If the full record arrives, reconcile §4–§5 against it.
- **Authored components:** §5 Button and §5 Theme switch are project decisions with no source precedent (marked DERIVED in place). Neither is a Contrast measurement.
- **Bevel tokens:** defined in `frontend/src/styles/tokens.css` (`--bevel-light`, `--bevel-dark`, `--bevel-highlight`, `--bevel-shade`), derived with `color-mix` from `--accent`. `--space-6` and `--radius-md` are also defined there. Values are implementation-side, not restated here.
- **Dark theme:** DERIVED, needs visual review.
- **Density pass (2026-11-30):** the scale and control heights in §3.2, §4 and §5 are
  reasoned from the existing values, not measured on a device. Confirm three things in a
  browser: the 40px default against 44px touch guidance, the 32px drawer actions, and the
  16px-on-phones rule for form controls (§5 Field and input).
- **Brand switch:** adopting Contrast replaces the plum/Bricolage/Figtree direction in `scope.md` §8.1. Confirm this is intended; otherwise this file is a reference only.
- **`scope.md` §3.1/§3.4 are stale on the frontend stack.** They specify Tailwind CSS 4 and list no `@ui-sdk/*`, no `react-icons`, no Fontsource; the app uses plain CSS tokens instead of Tailwind. The built app in `frontend/` uses `@ui-sdk/core` + `@ui-sdk/react`, `react-icons`, `@fontsource-variable/sora` + `manrope`, and `@tanstack/react-router` (not `react-router-dom`), on React 19. Either amend that section or record the change.
- **Logo/wordmark:** none supplied.
- **Font loading:** self-host Sora + Manrope via Fontsource before implementation.
- **Status palette:** DERIVED from the existing scope; needs sign-off.
- **Component coverage:** `scope.md` §8.2 inventories 18 components; §5 here specs nine of them plus the theme switch. `Bar`, `Progress+label`, `Tile`, `Banner`, `Seg`, `Chips`, `CheckRow`, `StepHeader`, `ChainStrip`, `EmptyState` and `KV` have no visual spec yet and will drift if left to implementation.