# thirty-lives

The Konami code (↑ ↑ ↓ ↓ ← → ← →) as an easter egg on one text input. Standalone: no app
imports, no `$app/*`, no Tailwind, no CSS file. `svelte` is an optional peer, used only for the
`Attachment` type; without Svelte, call `attachThirtyLives(input, options)`.

```svelte
<script lang="ts">
  import { thirtyLives } from "thirty-lives"
</script>

<input {@attach thirtyLives({ action: () => console.log("30 lives") })} />
```

`action` is a URL (`window.location.assign`) or any callback: `goto`, open a menu, a toast.
Options: `timeoutMs` (2000), `pace` (`{ min, max, fallback }` in ms), `typeBA` (false),
`showBA` (`"overlay"` or `"field"`, default `"overlay"`).
`attachThirtyLives(input, options)` returns the cleanup, for an `$effect` on a bound ref or non-Svelte
callers.

## Behavior

- Counts only while the input has focus. The first key since focus decides: ArrowUp enters
  sequence mode, anything else leaves the input alone until it is focused again.
- In sequence mode the input shows the arrows as large bold glyphs (drawn over it; its value is
  never written), and the arrows are held back from the caret and from every other key handler.
- A wrong key, a pause over `timeoutMs` (2s) or a blur restores the input; that key behaves
  normally. The attempt re-arms, so the next ArrowUp starts over without leaving the field.
- The full sequence plays B, A, Start one typed pace apart (the mean gap between the arrows,
  clamped to 90 to 600ms), holds Start, then runs `action`. While it plays it holds every key
  but Cmd or Ctrl shortcuts (a typed B, A, Enter lands nowhere); Escape or a click cancels it.
- `typeBA: true`: after the arrows the player types B, A, then Enter (Start), either case; each
  shows as it is pressed. A wrong key or the pause aborts, as with the arrows.
- `showBA`: where B, A and Start show. `"overlay"` is the full-screen overlay; `"field"` adds
  them after the arrows in the field as small controller buttons. Either way the action runs
  after Start holds. Combines with `typeBA`: played or typed, in the overlay or the field.
- Reduced motion keeps the pacing and drops every transform (opacity only).

## Files

| File | What |
| --- | --- |
| `sequence.ts` | Pure reducer: `step(state, key, at)`. Tested. |
| `timing.ts` | Pure pace and B, A, Start schedule from the key times. Tested. |
| `controller.ts` | The B, A and Start buttons, shared by the overlay and the field. |
| `glyph-layer.ts` | The glyphs drawn over the input. |
| `overlay.ts` | The B, A, Start overlay (Web Animations, inline styles, theme variables). |
| `thirty-lives.ts` | The attachment wiring them to an input. |

`pnpm check` runs `tsc` and the `node --test` suites (Node 22.18+ runs the TypeScript directly).
