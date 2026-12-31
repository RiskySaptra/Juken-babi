# Graph Report - Juken-babi  (2026-12-31)

## Corpus Check
- 34 files · ~18,960 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .icns 1, .ico 1)

## Summary
- 284 nodes · 527 edges · 16 communities (11 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `aef14f72`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- lib.rs
- package.json
- LiveMappingPage.tsx
- compilerOptions
- tauri.conf.json
- Juken ECU app rebuild brief
- compilerOptions
- default.json
- juken-babi
- Juken ECU Studio prototype
- AGENTS.md
- dependencies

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
- `App()` --calls--> `LiveMappingPage()`  [EXTRACTED]
  src/App.tsx → src/components/LiveMappingPage.tsx
- `App()` --calls--> `Badge()`  [EXTRACTED]
  src/App.tsx → src/components/ui/badge.tsx
- `App()` --calls--> `WorkspaceSection()`  [EXTRACTED]
  src/App.tsx → src/components/WorkspaceSection.tsx
- `FuelUsagePage()` --calls--> `Card()`  [EXTRACTED]
  src/components/FuelUsagePage.tsx → src/components/ui/card.tsx
- `LiveMappingPage()` --calls--> `Button()`  [EXTRACTED]
  src/components/LiveMappingPage.tsx → src/components/ui/button.tsx

## Import Cycles
- None detected.

## Communities (16 total, 5 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.11
Nodes (38): lucide-react, react, react-dom, App(), mapFields, mapNavigation, navigation, SidebarGroup() (+30 more)

### Community 1 - "lib.rs"
Cohesion: 0.08
Nodes (40): ActiveLink, Serial, Tcp, bluetooth_com_ports(), BluetoothDeviceInfo, BULK_END, CAL_SIZE, connect_serial() (+32 more)

### Community 2 - "package.json"
Cohesion: 0.05
Nodes (38): devDependencies, tailwindcss, @tailwindcss/vite, @tauri-apps/cli, @types/react, @types/react-dom, typescript, vite (+30 more)

### Community 3 - "LiveMappingPage.tsx"
Cohesion: 0.10
Nodes (35): fieldClass, LiveMappingPage(), loadLabel(), Props, rpmLabel(), Sample, formatSize(), formatTime() (+27 more)

### Community 4 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+10 more)

### Community 5 - "tauri.conf.json"
Cohesion: 0.11
Nodes (17): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+9 more)

### Community 6 - "Juken ECU app rebuild brief"
Cohesion: 0.10
Nodes (19): Build order, Decisions to record before implementation, Essential to build and verify, Existing code landmarks, Goal, Information and access needed, Juken ECU app rebuild brief, Main risks and unknowns (+11 more)

### Community 8 - "compilerOptions"
Cohesion: 0.25
Nodes (7): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, include

### Community 9 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 15 - "Juken ECU Studio prototype"
Cohesion: 0.25
Nodes (7): Data logger CSV playback, Juken ECU Studio, Live mapping workflow, Map read and write, Physical connections, Run, Source layout

### Community 17 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, class-variance-authority, clsx, lucide-react, @radix-ui/react-slot, react, react-dom, tailwind-merge (+2 more)

## Knowledge Gaps
- **7 isolated node(s):** `@tauri-apps/plugin-opener`, `@tauri-apps/cli`, `@types/react`, `@types/react-dom`, `tailwindcss` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 143 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `package.json`, `LiveMappingPage.tsx`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **What connects `@tauri-apps/plugin-opener`, `@tauri-apps/cli`, `@types/react` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10823311748381129 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `App.tsx` to `package.json`, `LiveMappingPage.tsx`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `lib.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.07617051013277429 - nodes in this community are weakly interconnected._
- **Why does `dependencies` connect `dependencies` to `package.json`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.052854122621564484 - nodes in this community are weakly interconnected._