# Graph Report - Juken-babi  (2026-12-31)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 220 nodes · 405 edges · 14 communities (10 shown, 4 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7fa9d93e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 12

## God Nodes (most connected - your core abstractions)
1. `ui()` - 22 edges
2. `compilerOptions` - 16 edges
3. `Button()` - 14 edges
4. `WorkspaceSection()` - 13 edges
5. `cn()` - 13 edges
6. `read_map()` - 12 edges
7. `ActiveLink` - 11 edges
8. `react` - 11 edges
9. `App()` - 9 edges
10. `MapWorkspace()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `FuelUsagePage()`  [EXTRACTED]
  src/App.tsx → src/components/FuelUsagePage.tsx
- `App()` --calls--> `Badge()`  [EXTRACTED]
  src/App.tsx → src/components/ui/badge.tsx
- `ConnectionDialog()` --calls--> `Input()`  [EXTRACTED]
  src/components/ConnectionDialog.tsx → src/components/ui/input.tsx
- `MetricCard()` --calls--> `CardContent()`  [EXTRACTED]
  src/components/MetricCard.tsx → src/components/ui/card.tsx
- `FuelUsagePage()` --calls--> `Button()`  [EXTRACTED]
  src/components/FuelUsagePage.tsx → src/components/ui/button.tsx

## Import Cycles
- None detected.

## Communities (14 total, 4 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.11
Nodes (39): lucide-react, App(), mapFields, navigation, BluetoothScanPanel(), ConnectionDialog(), Props, CalibrationValues() (+31 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (32): ActiveLink, Serial, Tcp, bluetooth_com_ports(), BluetoothDeviceInfo, BULK_END, CAL_SIZE, connect_serial() (+24 more)

### Community 2 - "Community 2"
Cohesion: 0.08
Nodes (24): name, private, scripts, build, dev, preview, tauri, type (+16 more)

### Community 3 - "Community 3"
Cohesion: 0.17
Nodes (18): clsx, react, tailwind-merge, defaults, FuelUsagePage(), NumberField(), numericValue(), Badge() (+10 more)

### Community 4 - "Community 4"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+10 more)

### Community 5 - "Community 5"
Cohesion: 0.11
Nodes (17): app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl, frontendDist (+9 more)

### Community 6 - "Community 6"
Cohesion: 0.20
Nodes (10): dependencies, class-variance-authority, clsx, lucide-react, @radix-ui/react-slot, react, react-dom, tailwind-merge (+2 more)

### Community 7 - "Community 7"
Cohesion: 0.22
Nodes (9): devDependencies, tailwindcss, @tailwindcss/vite, @tauri-apps/cli, @types/react, @types/react-dom, typescript, vite (+1 more)

### Community 8 - "Community 8"
Cohesion: 0.25
Nodes (7): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, include

### Community 9 - "Community 9"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

## Knowledge Gaps
- **7 isolated node(s):** `juken-babi`, `tailwindcss`, `@tauri-apps/cli`, `@tauri-apps/plugin-opener`, `@types/react` (+2 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 107 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Community 3` to `Community 0`, `Community 2`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._
- **What connects `juken-babi`, `tailwindcss`, `@tauri-apps/cli` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.1125886524822695 - nodes in this community are weakly interconnected._
- **Why does `dependencies` connect `Community 6` to `Community 2`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.08985200845665962 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Community 0` to `Community 2`, `Community 3`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.07635467980295567 - nodes in this community are weakly interconnected._