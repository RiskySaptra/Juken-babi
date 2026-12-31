# Graph Report - Juken-babi  (2026-12-31)

## Corpus Check
- 34 files · ~17,672 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .icns 1, .ico 1)

## Summary
- 269 nodes · 494 edges · 17 communities (12 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a159700c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- lib.rs
- package.json
- FuelUsagePage.tsx
- compilerOptions
- tauri.conf.json
- Juken ECU app rebuild brief
- devDependencies
- compilerOptions
- default.json
- juken-babi
- LoggerWorkspace.tsx
- Juken ECU Studio prototype
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `ui()` - 27 edges
2. `Button()` - 18 edges
3. `compilerOptions` - 16 edges
4. `react` - 13 edges
5. `cn()` - 13 edges
6. `read_map()` - 12 edges
7. `App()` - 12 edges
8. `WorkspaceSection()` - 12 edges
9. `Card()` - 12 edges
10. `ActiveLink` - 11 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `FuelUsagePage()`  [EXTRACTED]
  src/App.tsx → src/components/FuelUsagePage.tsx
- `ConnectionDialog()` --calls--> `Input()`  [EXTRACTED]
  src/components/ConnectionDialog.tsx → src/components/ui/input.tsx
- `NumberField()` --calls--> `ui()`  [EXTRACTED]
  src/components/FuelUsagePage.tsx → src/lib/ui.ts
- `FuelUsagePage()` --calls--> `Button()`  [EXTRACTED]
  src/components/FuelUsagePage.tsx → src/components/ui/button.tsx
- `FuelUsagePage()` --calls--> `Card()`  [EXTRACTED]
  src/components/FuelUsagePage.tsx → src/components/ui/card.tsx

## Import Cycles
- None detected.

## Communities (17 total, 5 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.09
Nodes (50): lucide-react, @radix-ui/react-slot, App(), mapFields, mapNavigation, navigation, SidebarGroup(), SidebarItem() (+42 more)

### Community 1 - "lib.rs"
Cohesion: 0.09
Nodes (32): ActiveLink, Serial, Tcp, bluetooth_com_ports(), BluetoothDeviceInfo, BULK_END, CAL_SIZE, connect_serial() (+24 more)

### Community 2 - "package.json"
Cohesion: 0.06
Nodes (30): dependencies, class-variance-authority, clsx, lucide-react, @radix-ui/react-slot, react, react-dom, tailwind-merge (+22 more)

### Community 3 - "FuelUsagePage.tsx"
Cohesion: 0.16
Nodes (18): class-variance-authority, clsx, react, tailwind-merge, defaults, FuelUsagePage(), NumberField(), numericValue() (+10 more)

### Community 4 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+10 more)

### Community 5 - "tauri.conf.json"
Cohesion: 0.11
Nodes (17): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+9 more)

### Community 6 - "Juken ECU app rebuild brief"
Cohesion: 0.10
Nodes (19): Build order, Decisions to record before implementation, Essential to build and verify, Existing code landmarks, Goal, Information and access needed, Juken ECU app rebuild brief, Main risks and unknowns (+11 more)

### Community 7 - "devDependencies"
Cohesion: 0.22
Nodes (9): devDependencies, tailwindcss, @tailwindcss/vite, @tauri-apps/cli, @types/react, @types/react-dom, typescript, vite (+1 more)

### Community 8 - "compilerOptions"
Cohesion: 0.25
Nodes (7): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, include

### Community 9 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 14 - "LoggerWorkspace.tsx"
Cohesion: 0.26
Nodes (10): formatSize(), formatTime(), loadSavedSessions(), LoggerWorkspace(), LogPoint, LogSession, parseCsvRows(), parseLoggerCsv() (+2 more)

### Community 15 - "Juken ECU Studio prototype"
Cohesion: 0.29
Nodes (6): Data logger CSV playback, Juken ECU Studio prototype, Physical connections, Read-only map slice, Run, Source layout

## Knowledge Gaps
- **7 isolated node(s):** `@tauri-apps/plugin-opener`, `@tauri-apps/cli`, `@types/react`, `@types/react-dom`, `tailwindcss` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 138 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `FuelUsagePage.tsx` to `App.tsx`, `package.json`, `LoggerWorkspace.tsx`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **What connects `@tauri-apps/plugin-opener`, `@tauri-apps/cli`, `@types/react` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09180327868852459 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.tsx` to `package.json`, `FuelUsagePage.tsx`, `LoggerWorkspace.tsx`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `lib.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.08985200845665962 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.062388591800356503 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._