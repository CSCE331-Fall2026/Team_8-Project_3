# Accessibility Compliance Report (WCAG 2.2 AA & WebAIM Checklist)

This report documents the accessibility audit and code changes made to the Panda Express POS frontend application (`src/frontend`) to meet [WCAG 2.2 Level AA](https://www.w3.org/WAI/WCAG22/quickref/) and the [WebAIM WCAG 2 Checklist](https://webaim.org/standards/wcag/checklist).

---

## 1. Colors: High Contrast & Non-Color Distinction

**WCAG Criteria:** 1.4.1 (Use of Color), 1.4.3 (Contrast Minimum), 1.4.11 (Non-text Contrast), 2.4.7 (Focus Visible)

### Issues Identified
- `--muted-foreground` (`oklch(0.556 0 0)`) fell below 4.5:1 (~4.36:1) against muted/preview surfaces (`#f5f5f5` / `bg-muted`).
- `.theme-panda` `--primary` (`#da291c`) fell below 4.5:1 (4.46:1) on `#f5f5f5` in the meal preview pane, dropped below 3.5:1 on `hover:bg-primary/80`, and used `text-primary-foreground/80` on premium price badges.
- `--destructive` (`oklch(0.577 0.245 27.325)`) had borderline contrast on tinted alert backgrounds (`bg-destructive/10`).
- `--input` and `--border` (`oklch(0.922 0 0)`) had ~1.26:1 contrast against white, failing WCAG 1.4.11 (3:1 minimum for UI components). `--ring` (`oklch(0.708 0 0)`) had ~2.58:1 contrast.
- Color alone was used to indicate:
  - Links (`Button` `link` variant was only underlined on hover; header `Profile` link used borderless `ghost` styling).
  - Low-stock status in `Kitchen.tsx` and `ManagerReports.tsx` (`RestockReport`).
  - Selected meal size cards and progress bars in `OrderScreen.tsx`.
  - Error and success messages across `Login.tsx`, `Profile.tsx`, `Kitchen.tsx`, `Manager.tsx`, and `OrderScreen.tsx`.

### Changes Implemented
- **Updated warm high-contrast palette in `src/frontend/src/index.css`** (all verified mathematically, preserving the Panda Express red & warm cream/gold theme from `main`):
  | Pair | Foreground | Background | Verified Contrast | Requirement |
  | --- | --- | --- | --- | --- |
  | Primary text | `#1c1714` | `#ffffff` | **17.77:1** | ≥ 4.5:1 (AA) |
  | Secondary button text | `#1c1714` | `#f2e4c2` | **14.09:1** | ≥ 4.5:1 (AA) |
  | Muted text on white | `#4d453d` | `#ffffff` | **9.40:1** | ≥ 4.5:1 (AA) |
  | Muted text on warm muted / preview | `#4d453d` | `#f5f0e6` / `#f5f5f5` | **8.28:1** / **8.62:1** | ≥ 4.5:1 (AA) |
  | Panda red button & label | `#b81d13` | `#ffffff` | **6.52:1** | ≥ 4.5:1 (AA) |
  | Panda red on preview surface | `#b81d13` | `#f5f5f5` | **5.98:1** | ≥ 4.5:1 (AA) |
  | Destructive text on white | `#b91c1c` | `#ffffff` | **6.47:1** | ≥ 4.5:1 (AA) |
  | Destructive text on 10% tint | `#b91c1c` | `#f8e8e8` | **5.45:1** | ≥ 4.5:1 (AA) |
  | Input / control borders | `#6b635a` | `#ffffff` | **5.90:1** | ≥ 3.0:1 (1.4.11) |
  | Keyboard focus ring | `#1d4ed8` | `#ffffff` | **6.70:1** | ≥ 3.0:1 (1.4.11) |
  | Success messages | `#166534` / `#14532d` | `#ffffff` / `#f0fdf4` | **7.13:1** / **8.70:1** | ≥ 4.5:1 (AA) |
- Replaced translucent `hover:bg-primary/80` in `button.tsx` with solid darkening (`color-mix(in srgb, var(--primary) 82%, black)`) and removed `text-primary-foreground/80` on `OrderScreen.tsx` premium pricing.
- Added global underline styling for non-button links (`a:not([data-slot="button"])`) and made `Button` `link` variant permanently underlined (`underline underline-offset-4 decoration-2`). Updated header navigation links (`Home`, `Profile`) to include icons, visible borders (`variant="outline"`/`"secondary"`), and underlines when active (`aria-current="page"`).
- Added non-color visual cues:
  - `Kitchen.tsx` & `ManagerReports.tsx`: `<AlertTriangle>` icon + `"Low stock"` / `"Restock needed"` / `"(Low)"` text badges.
  - `OrderScreen.tsx`: `<Check>` icon + `"Selected"` badge on selected meal size buttons, `<Check>` icon on active `"Using points"` rewards toggles, and visible `"Step X of Y: <Step>"` text alongside the progress bar (`role="progressbar"`).
  - Error & success banners: `<AlertCircle>` + `"Error:"` prefix on errors, `<CheckCircle2>` on confirmations.

---

## 2. Text: Accessible Fonts & Readable Sizes

**WCAG Criteria:** 1.4.4 (Resize Text), 1.4.12 (Text Spacing), 2.5.8 (Target Size Minimum)

### Issues Identified
- App previously imported `@fontsource-variable/geist` (`Geist Variable`) instead of a standard accessible sans-serif font (Roboto, Verdana, Arial).
- Small `text-xs` (`12px`) and `text-[0.8rem]` (`12.8px`) text was used extensively across `Kitchen.tsx`, `Manager.tsx`, `ManagerReports.tsx`, `Profile.tsx`, `OrderScreen.tsx`, and `button.tsx`.
- Small button sizes (`xs` at 24px height, `sm` at 28px height) made targets tight for motor-impaired and touch users.

### Changes Implemented
- Installed `@fontsource/roboto` (weights 400, 500, 600, 700) and configured `--font-sans` and `--font-heading` in `src/frontend/src/index.css` to `'Roboto', Verdana, Arial, sans-serif`.
- Set base body typography to `16px` (`text-base`) with `leading-relaxed` (`1.625` line height) and `font-size: 100%` on `html` so browser zoom up to 200%+ scales cleanly without breaking layouts.
- Eliminated all `text-xs` and `text-[0.8rem]` instances across the application: secondary/helper labels are at least `text-sm` (`14px`) and primary content/inputs are `text-base` (`16px`).
- Increased interactive target sizes in `button.tsx` and `checkbox.tsx` (`min-h-9`/`min-h-10`/`min-h-11`, `size-5` checkboxes with expanded hit area).

---

## 3. Images, 3D Preview & Non-Text Content

**WCAG Criteria:** 1.1.1 (Non-text Content), 2.2.2 (Pause, Stop, Hide), 2.3.3 (Animation from Interactions), 4.1.2 (Name, Role, Value)

### Issues Identified
- The interactive Three.js WebGL `<canvas>` in `MealPreview.tsx` had no text alternative (`role="img"`, `aria-label`) for screen readers and continuously rotated with no user-facing pause control.
- Decorative Lucide SVG icons across `Kitchen.tsx`, `Manager.tsx`, `ManagerReports.tsx`, `Profile.tsx`, `OrderScreen.tsx`, and `checkbox.tsx` lacked `aria-hidden="true"`, causing redundant announcements.
- Icon/action buttons in cart items (`OrderScreen.tsx`) and price rows (`Manager.tsx`) lacked item-specific accessible names (e.g., `"Decrease quantity"`, `"Save"`).

### Changes Implemented
- **`src/frontend/src/components/MealPreview.tsx`**:
  - Added dynamic, descriptive text alternatives via `describeMeals(meals)` applied to the canvas (`role="img"`) and preview region (`aria-label`), describing the exact container(s) and selected menu items (or empty state).
  - Added visible, keyboard-accessible **Rotate left**, **Pause / Play auto-rotation**, and **Rotate right** controls, plus keyboard support (`ArrowLeft`, `ArrowRight`, `Space`/`P`) when focused — satisfying WCAG 1.1.1, 2.1.1, 2.2.2, and 2.5.7 (Dragging Movements).
- Marked all decorative SVGs, color swatches, and redundant visual elements (e.g., user initials avatar in `Profile.tsx`, visual bars duplicated by the data table in `ManagerReports.tsx`) with `aria-hidden="true"`.
- Added specific `aria-label` descriptions to every repeated action button (`Decrease quantity of Bowl`, `Increase quantity of Bowl`, `Edit Bowl`, `Remove Bowl from order`, `Use rewards points for Bowl`, `Save price for <ingredient>`).
- Added a global `@media (prefers-reduced-motion: reduce)` rule in `index.css` complementing `MealPreview.tsx`'s reduced-motion check.

---

## 4. Navigation: Keyboard Shortcuts, Semantic Headings, Landmarks & Forms

**WCAG Criteria:** 1.3.1 (Info and Relationships), 1.3.5 (Identify Input Purpose), 2.1.1 (Keyboard), 2.1.2 (No Keyboard Trap), 2.1.4 (Character Key Shortcuts), 2.4.1 (Bypass Blocks), 2.4.2 (Page Titled), 2.4.3 (Focus Order), 2.4.6 (Headings and Labels), 3.3.1 (Error Identification), 3.3.2 (Labels or Instructions), 4.1.3 (Status Messages)

### Issues Identified
- `index.html` used a generic `<title>frontend</title>` that never updated across routes.
- No "Skip to main content" link or `<nav>` landmark existed in `UserLayout.tsx`.
- `CardTitle` in `card.tsx` rendered a styled `<div>` instead of a semantic heading; `OrderScreen.tsx` used `<p>` tags for item category headings (`Entrees`, `Sides`, `Appetizers`, `Drinks`); `Login.tsx`, `OrderScreen.tsx`, `RequireRole.tsx`, and the 404 route lacked `<main>` landmarks.
- `Login.tsx` inputs had no `<label>` elements (relying only on `placeholder`) and lacked `autocomplete`, `aria-invalid`, and `role="alert"` error regions.
- No keyboard shortcuts existed for common workflows, and step transitions in `OrderScreen.tsx` did not move focus.
- Data tables in `ManagerReports.tsx` lacked `<caption>` and `<th scope="col">`.

### Changes Implemented
- **Semantic Headings & Landmarks**:
  - Updated `CardTitle` (`src/frontend/src/components/ui/card.tsx`) to render semantic heading elements (`as?: "h2" | "h3" | "h4" | "div"`, defaulting to `"h2"`), establishing strict, non-skipped heading hierarchies across every page (`h1` → `h2` → `h3`):
    - `Profile.tsx`: `h1` ("My Profile") → `h2` (user name, "Rewards", "Account details").
    - `Kitchen.tsx`: `h1` ("Kitchen Inventory") → `h2` ("Inventory summary", "Inventory") → `h3` (each ingredient).
    - `Manager.tsx` & `ManagerReports.tsx`: `h1` ("Manager Dashboard") → `h2` ("Sales overview", "Item Prices", "Orders", "Reports") → `h3` (each order, "Sales Report", "X-Report", "Product Usage Chart", "Restock Report").
    - `OrderScreen.tsx`: `h1` (current step title, focused automatically on step change) → `h2` (category headings in `ChipGroup`, "Order items", "3D Meal Preview") → `h3` (cart items).
  - Ensured every route renders a single `<main id="main-content" tabIndex={-1}>` landmark, `<header>`, `<nav aria-label="Primary navigation">`, and a focus-visible **Skip to main content** link.
  - Added `<caption className="sr-only">` and `scope="col"` on all report tables in `ManagerReports.tsx`.
- **Dynamic Page Titles**:
  - Updated `index.html` title to `Panda Express POS` and added `RouteTitleManager` in `App.tsx` to set descriptive route-specific titles on every page.
- **Full Keyboard Navigation & Shortcuts (No Mouse Required)**:
  - Implemented global and page-specific shortcuts using `Alt` modifier keys (compliant with WCAG 2.1.4 Character Key Shortcuts) and an editable-field guard (`src/frontend/src/lib/shortcuts.ts`):
    - **Global (`UserLayout.tsx`)**: `Alt + H` (Home), `Alt + P` (Profile), `Alt + M` (Jump to main content), `Alt + /` or `?` (Open Keyboard Shortcuts dialog).
    - **Order Screen (`OrderScreen.tsx`)**: `Alt + 1`–`Alt + 9` (select size / toggle menu item 1–9), `Alt + N` / `Alt + →` (Continue / Add to order), `Alt + B` / `Alt + ←` (Back), `Alt + O` (View order), `Alt + A` (Add another item), `Alt + C` (Check out), `Esc` (Cancel item edit).
    - **3D Meal Preview (`MealPreview.tsx`)**: `←` / `→` (Rotate), `Space` / `P` (Pause/Resume rotation).
    - **Kitchen & Manager (`Kitchen.tsx`, `Manager.tsx`)**: `Alt + R` (Refresh data).
    - **Profile (`Profile.tsx`)**: `Alt + E` (Edit details), `Esc` (Cancel editing).
  - Created `src/frontend/src/components/KeyboardShortcutsDialog.tsx` — a focus-trapped, Escape-dismissible `role="dialog"` modal accessible from the header `Shortcuts` button or `Alt + /`.
  - Added global high-contrast `:focus-visible` outlines (`3px solid #1d4ed8`, `outline-offset: 2px`) across all interactive controls.
- **Forms & Live Regions**:
  - Added explicit `<label htmlFor>`, `id`, `autoComplete`, `aria-invalid`, and `aria-describedby` attributes on all inputs in `Login.tsx`, `Profile.tsx`, `Manager.tsx`, `ManagerReports.tsx`, and `OrderScreen.tsx`.
  - Added `role="alert"` / `aria-live="assertive"` for errors and `role="status"` / `aria-live="polite"` for loading states, saved confirmations, and order-builder announcements.

---

## 5. Summary of Modified & Added Files

- `src/frontend/index.html` — descriptive page title (`Panda Express POS`).
- `src/frontend/package.json` — added `@fontsource/roboto`.
- `src/frontend/src/index.css` — Roboto/Verdana/Arial font stack, WCAG AA/AAA contrast palette, default link underlines, high-contrast `:focus-visible` outlines, skip-link styles, reduced-motion CSS support.
- `src/frontend/src/lib/shortcuts.ts` *(new)* — helper to prevent shortcuts from interfering with form inputs.
- `src/frontend/src/components/KeyboardShortcutsDialog.tsx` *(new)* — accessible focus-trapped keyboard shortcuts help modal.
- `src/frontend/src/components/ui/button.tsx` — solid high-contrast hover states, underlined `link` variant, minimum accessible touch/target sizes, high-contrast borders.
- `src/frontend/src/components/ui/card.tsx` — semantic heading `CardTitle` (`h2`/`h3`/`h4`), `text-base` sizing, visible border contrast.
- `src/frontend/src/components/ui/checkbox.tsx` — `aria-hidden` icon, larger target size, high-contrast border.
- `src/frontend/src/components/UserLayout.tsx` — skip link, `<nav>` landmark, `Home`/`Profile`/`Shortcuts`/`Sign out` controls with `aria-current="page"`, global keyboard shortcuts.
- `src/frontend/src/components/RequireRole.tsx` — accessible `<main>` landmarks, `role="status"`/`role="alert"`, recovery links on 403 and missing-profile screens.
- `src/frontend/src/App.tsx` — dynamic route-specific page titles and accessible 404 `<main>` page.
- `src/frontend/src/pages/Login.tsx` — explicit `<label>`s, `autoComplete`, `aria-invalid`/`aria-describedby`, `role="alert"` error box, high-contrast buttons and focus rings.
- `src/frontend/src/components/CollapsibleCard.tsx` — WAI-ARIA disclosure pattern with semantic heading (`headingLevel` prop) wrapping the toggle `<button>` (fixing invalid heading-inside-button nesting), unique `useId()` IDs, `role="region"` + `aria-labelledby`, and high-contrast `:focus-visible` indicator.
- `src/frontend/src/components/Navbar.tsx` — high-contrast text on Panda red (`text-white` instead of low-contrast `neutral-300`/`neutral-400`), bumped `0.65rem`/`text-xs` labels to `text-sm` (14px), permanent underlines and active background pill so navigation links never rely on color alone, and high-contrast white focus outlines.
- `src/frontend/src/pages/OrderScreen.tsx` — `<main>` landmark, focus management on step changes, accessible progress bar, non-color selection badges, `<h2>`/`<h3>` headings, accessible multi-entree `CountChip` (with `aria-hidden` swatches, count-aware `aria-label`, high-contrast remove button, `Alt+1..9` add & `Alt+Shift+1..9` remove shortcuts), item-specific button labels, accessible rewards balance status/error banners (`aria-live`, `<AlertCircle>`), and full keyboard shortcuts (`Alt+1..9`, `Alt+N`, `Alt+B`, `Alt+O`, `Alt+A`, `Alt+C`, `Esc`).
- `src/frontend/src/pages/CashierOrderScreen.tsx` — `<main>` landmark and `h1` → `h2` → `h3` heading structure, replaced nested interactive `<Checkbox>`-inside-`<Button>` controls with valid `aria-pressed` toggle buttons (`MenuOptionButton`) showing premium charges, added non-color `"Selected"` / `"Editing"` badges, item-specific cart button labels, live region announcements, error toast/alert feedback, and cashier keyboard shortcuts (`Alt+1..5`, `Alt+A`, `Alt+C`, `Alt+X`, `Esc`) aligned with dynamic `/combos` pricing and `Drink`/`Single Item` modes.
- `src/frontend/src/components/MealPreview.tsx` — dynamic screen-reader description (`role="img"` + `aria-label`) of the 3D meal (including drink cups), keyboard (`←`/`→`/`Space`) and button controls to rotate and pause/resume auto-rotation, and `prefers-reduced-motion` support including the drink-pouring animation.
- `src/frontend/src/pages/Kitchen.tsx` — `<main>` landmark, semantic headings & list items, non-color `"Low stock"` / `"Restock needed"` badges, `role="alert"`/`role="status"`, larger text, `Alt+R` shortcut.
- `src/frontend/src/pages/Manager.tsx` — `<main>` landmark, semantic `h1` → `h2` → `h3` → `h4` headings across collapsible sections & order history, explicit input labels and item-specific `Save` labels, `role="status"` save confirmations, `Alt+R` shortcut.
- `src/frontend/src/components/ManagerReports.tsx` — `<h3>` report card titles inside an `<h2>` collapsible section, upgraded SVG chart labels from `11px`/`12px` to `14px` (`text-sm`), added visible bar counts and accessible `sr-only` data tables (`<caption>` + `<th scope="col">`) for the Sales Report and X-Report charts, `role="alert"` + `<AlertCircle>` report error banner, `aria-live="polite"` loading regions, non-color low-stock indicators, and `text-base` filter inputs.
- `src/frontend/src/pages/Profile.tsx` — `<main>` landmark, `<h2>` headings, `autoComplete` on form inputs, `aria-hidden` decorative avatar/icons, `role="alert"`/`role="status"` notifications, `Alt+E` and `Esc` shortcuts.

---

## 6. Verification

- `npm run build` (`tsc -b && vite build`) — **passed** with 0 TypeScript or build errors; Roboto font subsets bundled cleanly.
- `npm run lint` (`oxlint`) — **passed** with 0 errors and 0 new warnings.
- Contrast ratios mathematically verified against WCAG 2.2 AA (≥ 4.5:1 normal text, ≥ 3.0:1 UI components and focus indicators).
