# Graph Report - barber-schedule-admin  (2026-12-22)

## Corpus Check
- 7 files · ~1,649 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 67 nodes · 70 edges · 9 communities (7 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- App.tsx
- compilerOptions
- package.json
- vercel.json
- devDependencies
- dependencies
- scripts
- tsconfig.json

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 15 edges
2. `App()` - 7 edges
3. `scripts` - 4 edges
4. `react` - 3 edges
5. `@supabase/supabase-js` - 2 edges
6. `lucide-react` - 2 edges
7. `@vitejs/plugin-react` - 2 edges
8. `vite` - 2 edges
9. `seedBookings()` - 2 edges
10. `seedLeads()` - 2 edges

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Import Cycles
- None detected.

## Communities (9 total, 1 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.17
Nodes (10): lucide-react, react, @supabase/supabase-js, App(), BookingRow, isSB, LeadRow, seedBookings() (+2 more)

### Community 1 - "compilerOptions"
Cohesion: 0.13
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+7 more)

### Community 2 - "package.json"
Cohesion: 0.18
Nodes (10): name, private, type, version, react-dom, @types/react, @types/react-dom, typescript (+2 more)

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

## Knowledge Gaps
- **45 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+40 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 49 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.089) - this node is a cross-community bridge._
- **Why does `dependencies` connect `dependencies` to `package.json`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Why does `react` connect `App.tsx` to `package.json`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _45 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._