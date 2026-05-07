# MS Web App — Style Kit

A modular build system for the MS web app suite. Write clean, separated source files.

---

## Files

```
ms-style-kit/
├── base.css          ← CSS variables, palette, reset, layout helpers
├── components.css    ← Buttons, forms, cards, bubbles, animations
├── patterns.js       ← Reusable JS utility functions
├── ai-prompt.md      ← Prompt templates for Claude / AI coding assistants
├── build.js          ← Node.js build script (no dependencies)
├── src/
│   └── MyTool/
│       ├── template.html   ← HTML structure only
│       ├── styles.css      ← Tool-specific styles
│       └── app.js          ← Tool-specific JS
└── dist/
    └── MyTool.html         ← Built output (single file, ready to deploy if neccessary)
```

---

## Writing tool-specific code

**`src/MyTool/styles.css`** — Only tool-specific rules. All CSS variables from `base.css`
are already in scope. Never hardcode hex values — use variables:

```css
/* Good */
.my-thing { background: var(--c-surface); border: 1px solid var(--c-border); }

/* Bad */
.my-thing { background: #e6e3df; border: 1px solid #d4ceca; }
```

**`src/MyTool/app.js`** — All utility functions from `patterns.js` are already loaded.
Wrap everything in a single `DOMContentLoaded` listener:

```js
document.addEventListener('DOMContentLoaded', () => {
  initScrollReveal('.reveal');
  initProgressBar();
  // your tool logic here
});
```

**`src/MyTool/template.html`** — Structural HTML only. Must include both placeholders:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My Tool — MS</title>
  <link href="https://fonts.googleapis.com/css2?family=Pangolin&family=Montserrat:wght@400;600;800&display=swap" rel="stylesheet">
  <!-- STYLES -->
</head>
<body>
  <!-- your markup -->
  <!-- SCRIPTS -->
</body>
</html>
```

---

## Colour palette reference

| Variable          | Value     | Use                              |
| ----------------- | --------- | -------------------------------- |
| `--c-bg`          | `#f2efed` | Page background                  |
| `--c-bg-alt`      | `#fffaeb` | Alternate card / section tint    |
| `--c-surface`     | `#e6e3df` | Card / panel fill                |
| `--c-yellow`      | `#fbf236` | Bold accent, primary CTA         |
| `--c-gold`        | `#ffd966` | Focus rings, softer accent       |
| `--c-green-light` | `#99e550` | Success, badges                  |
| `--c-green-dark`  | `#37946e` | Active states, confirmed         |
| `--c-dark`        | `#222033` | Stage background, dark panels    |
| `--c-dark-deep`   | `#5b0f00` | Danger, deep emphasis            |
| `--c-text-muted`  | `#7a6f6a` | Labels, hints                    |
| `--c-border`      | `#d4ceca` | Input borders, dividers          |

---

## JS utility functions (patterns.js)

| Function                            | Purpose                              |
| ----------------------------------- | ------------------------------------ |
| `startClock()`                      | Live clock in `#datePart` / `#timePart` |
| `goFullscreen()` / `toggleFullscreen()` | Fullscreen API                   |
| `setupPiP(canvasId, videoId, btnId)` | Picture-in-Picture from canvas      |
| `downloadAsPNG(element, filename)`  | html2canvas PNG export               |
| `syncWidth(elA, elB)`               | Sync two contenteditable widths      |
| `stripPaste(element)`               | Plain-text paste (strip formatting)  |
| `initScrollReveal(selector)`        | IntersectionObserver reveal          |
| `initProgressBar(barId)`            | Scroll progress bar                  |
| `copyToClipboard(text)`             | Async clipboard write                |
| `showToast(message, type)`          | Self-removing toast notification     |
| `lsSet(ns, key, val)` / `lsGet()`  | Namespaced localStorage helpers      |
| `slideIn(element, delayMs)`         | Slide-in animation trigger           |

---

## Using with AI (Claude)

See `ai-prompt.md` for ready-to-paste prompt blocks:
- **Block A** — New builder/tool UI
- **Block B** — New stage/display app
- **Block C** — Editing an existing tool
- **Block D** — Adding a component

Always tell the AI which file you're targeting (`template.html`, `styles.css`, or `app.js`).
The AI should write modular additions, not whole-file rewrites.
