# Graph Report - Juken-babi  (2026-12-31)

## Corpus Check
- 33 files · ~17,866 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .icns 1, .ico 1)

## Summary
- 278 nodes · 494 edges · 18 communities (13 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4721b1d1`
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
- demoMap.ts
- compilerOptions
- default.json
- juken-babi
- WorkspaceSection.tsx
- Juken ECU Studio prototype
- AGENTS.md
- devDependencies

## God Nodes (most connected - your core abstractions)
1. `ui()` - 24 edges
2. `Button()` - 16 edges
3. `compilerOptions` - 16 edges
4. `cn()` - 13 edges
5. `read_map()` - 12 edges
6. `WorkspaceSection()` - 12 edges
7. `react` - 11 edges
8. `ActiveLink` - 11 edges
9. `App()` - 11 edges
10. `LoggerWorkspace()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `FuelUsagePage()`  [EXTRACTED]
  src/App.tsx → src/components/FuelUsagePage.tsx
- `App()` --calls--> `Badge()`  [EXTRACTED]
  src/App.tsx → src/components/ui/badge.tsx
- `App()` --calls--> `WorkspaceSection()`  [EXTRACTED]
  src/App.tsx → src/components/WorkspaceSection.tsx
- `App()` --calls--> `ui()`  [EXTRACTED]
  src/App.tsx → src/lib/ui.ts
- `SidebarGroup()` --calls--> `ui()`  [EXTRACTED]
  src/App.tsx → src/lib/ui.ts

## Import Cycles
- None detected.

## Communities (18 total, 5 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.10
Nodes (34): @radix-ui/react-slot, react-dom, App(), mapFields, mapNavigation, navigation, SidebarGroup(), SidebarItem() (+26 more)

### Community 1 - "lib.rs"
Cohesion: 0.08
Nodes (40): ActiveLink, Serial, Tcp, bluetooth_com_ports(), BluetoothDeviceInfo, BULK_END, CAL_SIZE, connect_serial() (+32 more)

### Community 2 - "package.json"
Cohesion: 0.06
Nodes (31): dependencies, class-variance-authority, clsx, lucide-react, @radix-ui/react-slot, react, react-dom, tailwind-merge (+23 more)

### Community 3 - "FuelUsagePage.tsx"
Cohesion: 0.20
Nodes (15): clsx, react, tailwind-merge, defaults, FuelUsagePage(), NumberField(), numericValue(), CardAction() (+7 more)

### Community 4 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+10 more)

### Community 5 - "tauri.conf.json"
Cohesion: 0.11
Nodes (17): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+9 more)

### Community 6 - "Juken ECU app rebuild brief"
Cohesion: 0.10
Nodes (19): Build order, Decisions to record before implementation, Essential to build and verify, Existing code landmarks, Goal, Information and access needed, Juken ECU app rebuild brief, Main risks and unknowns (+11 more)

### Community 7 - "demoMap.ts"
Cohesion: 0.40
Nodes (3): demoFuelMap, demoRpm, demoTps

### Community 8 - "compilerOptions"
Cohesion: 0.25
Nodes (7): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, include

### Community 9 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 14 - "WorkspaceSection.tsx"
Cohesion: 0.15
Nodes (24): class-variance-authority, lucide-react, formatSize(), formatTime(), loadSavedSessions(), LoggerWorkspace(), LogPoint, LogSession (+16 more)

### Community 15 - "Juken ECU Studio prototype"
Cohesion: 0.29
Nodes (6): Data logger CSV playback, Juken ECU Studio, Map read and write, Physical connections, Run, Source layout

### Community 17 - "devDependencies"
Cohesion: 0.22
Nodes (9): devDependencies, tailwindcss, @tailwindcss/vite, @tauri-apps/cli, @types/react, @types/react-dom, typescript, vite (+1 more)

## Knowledge Gaps
- **7 isolated node(s):** `@tauri-apps/plugin-opener`, `@tauri-apps/cli`, `@types/react`, `@types/react-dom`, `tailwindcss` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 143 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `FuelUsagePage.tsx` to `App.tsx`, `package.json`, `WorkspaceSection.tsx`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **What connects `@tauri-apps/plugin-opener`, `@tauri-apps/cli`, `@types/react` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10336817653890824 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `WorkspaceSection.tsx` to `App.tsx`, `package.json`, `FuelUsagePage.tsx`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `lib.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.07617051013277429 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.062388591800356503 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._