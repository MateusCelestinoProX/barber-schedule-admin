# Graph Report - barber-schedule-admin  (2026-12-22)

## Corpus Check
- 10 files · ~21,758 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 100 nodes · 158 edges · 9 communities
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6dc7c6f7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- compilerOptions
- package.json
- vercel.json
- devDependencies
- dependencies
- scheduleConfig.ts
- CalendarBoard.tsx

## God Nodes (most connected - your core abstractions)
1. `App()` - 15 edges
2. `compilerOptions` - 15 edges
3. `CalendarBoard()` - 8 edges
4. `haptic()` - 6 edges
5. `ScheduleSettings()` - 6 edges
6. `generatePreviewSlots()` - 6 edges
7. `react` - 5 edges
8. `parseTimeToMinutes()` - 5 edges
9. `normalizeScheduleConfig()` - 5 edges
10. `validateScheduleConfig()` - 5 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `isSameDay()`  [EXTRACTED]
  src/App.tsx → src/CalendarBoard.tsx
- `CalendarBoard()` --calls--> `formatDaysSummary()`  [EXTRACTED]
  src/CalendarBoard.tsx → src/scheduleConfig.ts
- `CalendarBoard()` --calls--> `parseTimeToMinutes()`  [EXTRACTED]
  src/CalendarBoard.tsx → src/scheduleConfig.ts
- `App()` --calls--> `loadLocalScheduleConfig()`  [EXTRACTED]
  src/App.tsx → src/scheduleConfig.ts
- `App()` --calls--> `normalizeScheduleConfig()`  [EXTRACTED]
  src/App.tsx → src/scheduleConfig.ts

## Import Cycles
- None detected.

## Communities (9 total, 0 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.16
Nodes (20): react, App(), changeView(), handleLogin(), handleLogout(), handleSaveScheduleConfig(), setRowStatus(), haptic() (+12 more)

### Community 1 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+8 more)

### Community 2 - "package.json"
Cohesion: 0.12
Nodes (16): name, private, scripts, build, dev, preview, type, version (+8 more)

### Community 3 - "vercel.json"
Cohesion: 0.29
Nodes (6): buildCommand, framework, headers, outputDirectory, rewrites, $schema

### Community 4 - "devDependencies"
Cohesion: 0.33
Nodes (6): devDependencies, @types/react, @types/react-dom, typescript, vite, @vitejs/plugin-react

### Community 5 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, lucide-react, react, react-dom, @supabase/supabase-js

### Community 6 - "scheduleConfig.ts"
Cohesion: 0.32
Nodes (12): DEFAULT_SCHEDULE_CONFIG, formatDaysSummary(), formatMinutesToTime(), generatePreviewSlots(), parseTimeToMinutes(), ScheduleConfig, SLOT_INTERVALS, SlotInterval (+4 more)

### Community 7 - "CalendarBoard.tsx"
Cohesion: 0.31
Nodes (9): CalendarBoard(), haptic(), isSameDay(), MONTHS, startOfDay(), startOfWeek(), STATUS_COLORS, WEEKDAYS (+1 more)

## Knowledge Gaps
- **49 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+44 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 50 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `package.json`, `scheduleConfig.ts`, `CalendarBoard.tsx`?**
  _High betweenness centrality (0.112) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `package.json` to `App.tsx`, `scheduleConfig.ts`, `CalendarBoard.tsx`?**
  _High betweenness centrality (0.100) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _49 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._