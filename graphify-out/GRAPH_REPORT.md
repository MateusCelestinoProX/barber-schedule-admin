# Graph Report - barber-schedule-admin  (2026-12-23)

## Corpus Check
- 16 files · ~24,409 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 138 nodes · 268 edges · 9 communities
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `67aead96`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App
- compilerOptions
- package.json
- vercel.json
- store.js
- dependencies
- App.tsx
- admin-login.js

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 15 edges
2. `App()` - 14 edges
3. `handler()` - 11 edges
4. `loadScheduleConfig()` - 9 edges
5. `handler()` - 9 edges
6. `listAllJson()` - 8 edges
7. `CalendarBoard()` - 8 edges
8. `setCors()` - 7 edges
9. `parseBody()` - 7 edges
10. `writeBlobJson()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `isSameDay()`  [EXTRACTED]
  src/App.tsx → src/CalendarBoard.tsx
- `handler()` --calls--> `setCors()`  [EXTRACTED]
  api/availability.js → api/_lib/store.js
- `handler()` --calls--> `setCors()`  [EXTRACTED]
  api/booking-sync.js → api/_lib/store.js
- `handler()` --calls--> `setCors()`  [EXTRACTED]
  api/lead-sync.js → api/_lib/store.js
- `handler()` --calls--> `parseBody()`  [EXTRACTED]
  api/admin-data.js → api/_lib/store.js

## Import Cycles
- None detected.

## Communities (9 total, 0 thin omitted)

### Community 0 - "App"
Cohesion: 0.33
Nodes (11): App(), changeView(), deleteRow(), handleLogin(), handleLogout(), handleSaveScheduleConfig(), setRowStatus(), haptic() (+3 more)

### Community 1 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+8 more)

### Community 2 - "package.json"
Cohesion: 0.09
Nodes (22): devDependencies, @types/react, @types/react-dom, typescript, vite, @vitejs/plugin-react, name, private (+14 more)

### Community 3 - "vercel.json"
Cohesion: 0.29
Nodes (6): buildCommand, framework, headers, outputDirectory, rewrites, $schema

### Community 4 - "store.js"
Cohesion: 0.18
Nodes (29): handler(), handler(), handler(), handler(), ALLOWED_ORIGINS, BOOKING_STATUSES, BOOKINGS_PREFIX, CONFIG_PATH (+21 more)

### Community 5 - "dependencies"
Cohesion: 0.33
Nodes (6): dependencies, lucide-react, react, react-dom, @supabase/supabase-js, @vercel/blob

### Community 6 - "App.tsx"
Cohesion: 0.13
Nodes (29): lucide-react, react, LeadRow, MainView, STATUS_STYLE, useIsMobile(), CalendarBoard(), CalendarBooking (+21 more)

### Community 7 - "admin-login.js"
Cohesion: 0.83
Nodes (3): handler(), safeEq(), signToken()

## Knowledge Gaps
- **53 isolated node(s):** `ALLOWED_ORIGINS`, `SLOT_INTERVALS`, `DEFAULT_SCHEDULE_CONFIG`, `name`, `private` (+48 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 54 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@vercel/blob` connect `package.json` to `store.js`?**
  _High betweenness centrality (0.302) - this node is a cross-community bridge._
- **Why does `react` connect `App.tsx` to `package.json`?**
  _High betweenness centrality (0.167) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `App.tsx` to `package.json`?**
  _High betweenness centrality (0.148) - this node is a cross-community bridge._
- **What connects `ALLOWED_ORIGINS`, `SLOT_INTERVALS`, `DEFAULT_SCHEDULE_CONFIG` to the rest of the system?**
  _53 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13012477718360071 - nodes in this community are weakly interconnected._