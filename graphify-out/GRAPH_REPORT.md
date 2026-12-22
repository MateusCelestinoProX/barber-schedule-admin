# Graph Report - barber-schedule-admin  (2026-12-22)

## Corpus Check
- 8 files · ~19,588 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 83 nodes · 104 edges · 9 communities
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6f5a116a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- compilerOptions
- package.json
- vercel.json
- devDependencies
- dependencies
- scripts
- CalendarBoard.tsx

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 15 edges
2. `App()` - 11 edges
3. `haptic()` - 6 edges
4. `CalendarBoard()` - 6 edges
5. `scripts` - 4 edges
6. `react` - 4 edges
7. `isSameDay()` - 4 edges
8. `lucide-react` - 3 edges
9. `startOfDay()` - 3 edges
10. `startOfWeek()` - 3 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `isSameDay()`  [EXTRACTED]
  src/App.tsx → src/CalendarBoard.tsx

## Import Cycles
- None detected.

## Communities (9 total, 0 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.21
Nodes (14): react, App(), changeView(), handleLogin(), handleLogout(), setRowStatus(), haptic(), isSB (+6 more)

### Community 1 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+8 more)

### Community 2 - "package.json"
Cohesion: 0.17
Nodes (11): name, private, type, version, react-dom, @supabase/supabase-js, @types/react, @types/react-dom (+3 more)

### Community 3 - "vercel.json"
Cohesion: 0.29
Nodes (6): buildCommand, framework, headers, outputDirectory, rewrites, $schema

### Community 4 - "devDependencies"
Cohesion: 0.33
Nodes (6): devDependencies, @types/react, @types/react-dom, typescript, vite, @vitejs/plugin-react

### Community 5 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, lucide-react, react, react-dom, @supabase/supabase-js

### Community 6 - "scripts"
Cohesion: 0.50
Nodes (4): scripts, build, dev, preview

### Community 7 - "CalendarBoard.tsx"
Cohesion: 0.20
Nodes (13): lucide-react, CalendarBoard(), CalendarBooking, CalViewMode, haptic(), HOURS, isSameDay(), MONTHS (+5 more)

## Knowledge Gaps
- **50 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+45 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 51 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `package.json`, `CalendarBoard.tsx`?**
  _High betweenness centrality (0.101) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `CalendarBoard.tsx` to `App.tsx`, `package.json`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _50 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._