# TypeDiff

A **100% client-side, privacy-first, keyboard-first** developer tool for comparing **JSON, JSONC, and YAML 1.2** payloads and generating **diff-aware TypeScript interfaces and Zod schemas** directly in the browser.

---

## Screenshots

### 4-Pane Workspace (JSON Diff & TypeScript Interfaces)
<kbd><img src="docs/screenshots/workspace-json-diff.png" alt="" /></kbd>

### YAML 1.2 Diff, Changes-Only Filter & Strict Zod Schemas
<kbd><img src="docs/screenshots/yaml-and-zod.png" alt="" /></kbd>

### JSONC Comments, Special Keys & Zero-Backend URL Sharing
<kbd><img src="docs/screenshots/jsonc-share-link.png" alt="" /></kbd>

### Fuzzy Command Palette (`Cmd/Ctrl + K`)
<kbd><img src="docs/screenshots/command-palette.png" alt="" /></kbd>

### Keyboard Shortcuts Reference (`?`)
<kbd><img src="docs/screenshots/shortcuts-modal.png" alt="" /></kbd>

### Mobile-Responsive Layout (`390×844`)
<kbd><img src="docs/screenshots/mobile-responsive.png" alt="" width="360" /></kbd>

---

## Features

- **Zero-Server & Privacy-First:** All parsing, semantic diffing, type inference, syntax highlighting, and URL compression execute strictly in the browser inside a dedicated Web Worker. Zero payload bytes leave your machine.
- **Unified JSON / JSONC / YAML 1.2 Parsing:** Auto-detects JSON, JSON with comments and trailing commas (JSONC), and YAML 1.2 using `jsonc-parser` and `yaml`, surfacing 1-indexed line and column diagnostics inline in the editors.
- **Prototype-Pollution Safe:** Clones parsed structures via `Object.defineProperty` so literal `__proto__`, `constructor`, and `prototype` keys are preserved as data without mutating `Object.prototype`.
- **Virtualized Semantic Diff Tree:** Powered by `jsondiffpatch` and `@tanstack/react-virtual` for smooth scrolling on large payloads, with **Ignore Key Order**, **Ignore Array Order**, **Changes Only**, expand/collapse controls, and instant Next/Prev diff jumping.
- **Diff-Aware TypeScript & Zod Generation:**
  - **Merged (Diff-Aware)**, **Left Only**, or **Right Only** schema inference.
  - Keys present in only one payload automatically become optional (`?` in TypeScript, `.optional()` in Zod); differing types collapse into deduplicated unions; heterogeneous arrays merge element shapes.
  - Configurable output options: `TypeScript` (`interface` or `type`) vs `Zod` (`.strict()`, `z.infer` type export), `export` keyword, custom root type name, and `Flat Named` vs `Inline` nested structures.
- **Zero-WASM Syntax Highlighting:** Uses `shiki/core` with the pure JavaScript regex engine (`shiki/engine/javascript`) and the TypeScript grammar only—emitting zero `.wasm` files and rendering tokens directly as React elements.
- **Zero-Backend URL Sharing:** Compresses workspace state with `fflate` (deflate level 9 + Base64URL) into `location.hash` (`#s=...`) with a 32,768-character guardrail and strict runtime validation on load.
- **Keyboard-First & Mobile-Friendly:** Global and scoped shortcuts via `tinykeys`, fuzzy Command Palette via `cmdk`, a shortcut reference modal, and a responsive `< 1024px` mobile pane switcher (`A`, `B`, `Diff`, `TS`/`Zod`, and `Stack` mode).
- **Offline PWA & Strict Security Headers:** Configured with `vite-plugin-pwa` (`generateSW`) for offline usage and strict Cloudflare Pages security headers in `public/_headers`.

---

## Keyboard Shortcuts

Unmodified keys (`?`, `j`, `k`) are scoped outside text editors and inputs so they never interfere with typing.

| Shortcut | Scope | Action |
| :--- | :--- | :--- |
| `Cmd/Ctrl + K` | Global | Open Command Palette |
| `Cmd/Ctrl + 1 / 2 / 3 / 4` | Global | Focus Left Editor / Right Editor / Diff Tree / Type Output |
| `Alt + ]` / `Alt + [` | Global | Jump to Next / Previous diff node |
| `?` | Global (non-editor) | Open Keyboard Shortcut Reference |
| `Cmd/Ctrl + Shift + F` | Editors | Format / Prettify active (or both) editors |
| `Cmd/Ctrl + Shift + S` | Editors | Swap Left and Right payloads |
| `j` / `k` (or `↑` / `↓`) | Diff Tree | Move selection down / up |
| `Enter` / `Space` | Diff Tree | Expand or collapse selected branch |
| `Cmd/Ctrl + Shift + U` | Diff Tree | Toggle "Changes Only" (Hide Unchanged) |
| `Cmd/Ctrl + Shift + C` | Output | Copy active TypeScript / Zod output |
| `Cmd/Ctrl + Shift + T` | Output | Toggle output target (TypeScript / Zod) |

---

## Tech Stack

- **Framework & Build:** React 18, TypeScript (strict mode), Vite, Tailwind CSS v4, `vite-plugin-pwa`
- **State & Workers:** Zustand, Dedicated Web Worker (`src/workers/engine.worker.ts`)
- **Editors & Virtualization:** CodeMirror 6, `@tanstack/react-virtual`
- **Parsing, Diffing & Compression:** `jsonc-parser`, `yaml`, `jsondiffpatch`, `fflate`
- **Highlighting & Shortcuts:** `shiki/core` (`shiki/engine/javascript`), `tinykeys`, `cmdk`
- **Testing:** Vitest

---

## Project Structure

```text
├── public/
│   ├── _headers                 # Cloudflare Pages CSP & security headers
│   ├── manifest.webmanifest     # PWA manifest
│   ├── robots.txt               # Search crawler directives
│   └── icons/icon.svg           # Vector app icon & favicon
├── src/
│   ├── core/                    # Framework-agnostic pure TypeScript engine
│   │   ├── parser/              # Format auto-detection, JSONC/YAML parsing, sanitization
│   │   ├── diff/                # Semantic diff adapter & flat virtual row builder
│   │   ├── inferrer/            # Type IR, diff-aware merger, TS/Zod emitters, naming
│   │   └── share/               # fflate + Base64URL hash codec
│   ├── workers/                 # Typed worker protocol & Web Worker entrypoint
│   ├── store/                   # Zustand workspace store, presets & localStorage prefs
│   ├── hooks/                   # Debounced worker, Shiki singleton & keyboard shortcuts
│   ├── components/              # Layout shell, CodeMirror editors, virtual tree, codegen, cmdk
│   ├── styles/index.css         # Tailwind CSS & design tokens
│   ├── App.tsx
│   └── main.tsx
├── tests/                       # Vitest unit, boundary, store, worker & security suites
├── index.html
├── vite.config.ts
└── tsconfig.json
```

---

## Getting Started

### Prerequisites

- Node.js 20+ (or 21+) and npm

### Installation & Local Development

```bash
npm install
npm run dev
```

### Verification Commands

```bash
# TypeScript strict check
npx tsc --noEmit

# Run Vitest unit test suite
npm run test

# Watch mode for tests
npm run test:watch

# Production build (outputs static bundle to dist/)
npm run build

# Preview production build locally
npm run preview
```

---

## Deployment (Cloudflare Pages)

TypeDiff compiles to a static bundle in `dist/` with security headers defined in `public/_headers`:

- **Build command:** `npm run build`
- **Build output directory:** `dist`
