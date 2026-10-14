# Blueprint design system

Blueprint is the visual language of the scorecard and the generated diagrams. It reads like a technical drawing: a slate outline on paper, a faint grid, one accent reserved for compute and three status colors that always travel with a glyph. There are no vendor logos anywhere; a resource is recognized by its shape and its name, not by a product icon.

The tokens exist once in code, in `blueprint/src/tokens.ts`, and are mirrored as a Tailwind v4 `@theme` in `scorecard/src/styles/tokens.css`. `scorecard/src/test/tokens.test.ts` fails if the two disagree, and the theme resets Tailwind's default palette so no color outside Blueprint can be used by accident.

## Color

| Token | Hex | Role | Contrast |
|---|---|---|---|
| Slate | `#0f172a` | Text, labels, resource names and every outline except compute | 17.85:1 on panel, 17.06:1 on paper, 16.30:1 on wash |
| Paper | `#f8fafc` | Page and diagram background | |
| Sky | `#0284c7` | Compute only: the container service, its tasks, their connectors and the focus ring | 4.10:1 on panel |
| Emerald | `#059669` | Passing checks, drawn as a tick glyph | 3.77:1 on panel |
| Amber | `#d97706` | Warnings and acknowledged findings, drawn as a triangle glyph | 3.19:1 on panel |
| Rose | `#e11d48` | Failing checks, drawn as a cross glyph | 4.70:1 on panel |
| Grid | `#cbd5e1` | Grid lines, table rules and dividers that never carry meaning | 1.48:1 on panel, decorative only |
| Muted | `#475569` | Secondary text such as captions and column headers | 7.58:1 on panel, 6.92:1 on wash |
| Panel | `#ffffff` | Cards, tables and the diagram canvas | |
| Wash | `#f1f5f9` | Subnet bands, zebra rows and pressed states | |
| Sky, emerald, amber and rose washes | `#e0f2fe`, `#ecfdf5`, `#fffbeb`, `#fff1f2` | Backgrounds of the compute band and of summary tiles | |

The contrast column is computed with the kit's own WCAG function (`blueprint/src/contrast.ts`). Text is always slate or muted, so every text pair is above 4.5:1. Sky and the status colors are used only for strokes and glyphs, where the requirement is 3:1; `blueprint/src/blueprint.test.ts` asserts both thresholds.

## Type, space and shape

- Inter (variable) for text and JetBrains Mono (variable) for resource names, rule IDs, ARNs and numbers that are compared down a column; both are bundled from `@fontsource-variable`, so the page loads no font from a third party
- Sizes: caption 12, small 13, body 14, lead 16, title 20, headline 24 and display 32 pixels
- Spacing is a 4 px grid (`--spacing: 4px`), so every Tailwind spacing step is a multiple of 4
- Radii: 2 px for controls, chips and table cells, 6 px for panels and tiles
- Strokes: 1 px hairlines, 1.5 px outlines, 2 px emphasis, a dashed `8 4` region frame and a dashed `4 4` zone frame

## Shape language

The diagram and the scorecard draw five kinds of thing, each with exactly one shape (`blueprint/src/glyphs.ts`):

| Shape | Means |
|---|---|
| Rounded box with a sky outline | Compute: containers and the service that runs them |
| Cylinder | Anything that keeps data at rest, from the database to a log bucket |
| Square-cornered box | Traffic paths: load balancers, NAT, endpoints and the CDN |
| Box with a double rule on the left | Control: keys, audit, detection, secrets and alarms |
| Circle | Actors outside the platform, such as users and CI |

Status glyphs follow the same rule: pass is a circle with a tick, a warning or acknowledgment is a triangle, a failure is a circle with a cross and information is a circle with an "i". Color is never the only signal, which the glyph test checks by requiring four distinct shapes.

## Components

Shared components live in `scorecard/src/components/`; each renders and nothing else, and its data comes from hooks or model files.

| Component | Use |
|---|---|
| `AppShell`, `Sidebar`, `TopBar` | Skip link, section navigation, environment switch, region and account |
| `PageHeader` | The page title and its one-paragraph lead |
| `Panel` | A titled card with an optional action; tables scroll inside it on narrow screens |
| `Tile` | A headline number with a status glyph and a tinted background for pass, warning or failure |
| `Chip` | A short label; the compute tone uses the sky outline |
| `StatusGlyph`, `OutcomeCounts` | Glyph plus count for pass, acknowledged, warning and fail |
| `SearchField`, `Segmented` | Filters; the segmented control is a group of native radio inputs |
| `LoadingState`, `EmptyState`, `ErrorState` | Skeletons while the report loads, an empty result with a way back, and a specific error with a retry |

## Accessibility

- A skip link leads to the main content, the navigation marks the current section with `aria-current="page"` and, on a phone, scrolls it into view
- Every interactive element shows a 2 px sky focus ring with an offset; the segmented control uses native radios, so arrow keys and screen readers work without extra code
- Tables use `th` with a scope, and status is announced as text beside the glyph
- Skeleton pulses and color transitions run only under `prefers-reduced-motion: no-preference`
- The layout works from 390 px to 1440 px; `scorecard/e2e/smoke.spec.ts` loads every view at 390 px and fails on horizontal page scroll

## Why it looks like this

The scorecard is read by engineers and auditors who compare the same facts across environments. A drawing-board look keeps attention on structure, monospace keeps resource names aligned, one accent color makes compute easy to find in a busy diagram, and tying every status to a shape keeps the page usable in grayscale prints and for people who do not distinguish red from green.
