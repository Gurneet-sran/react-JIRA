# React Kanban

An offline-first Agile Kanban task board built with React 19, TypeScript, Vite, Tailwind CSS 4, Dexie.js, and @dnd-kit.

## Features

- Three workflow columns: **To Do**, **In Progress**, **Done**
- Full CRUD on tasks with modal forms and delete confirmation
- Drag-and-drop across columns and within-column reordering
- IndexedDB persistence via Dexie.js (survives browser refresh)
- Optimistic UI updates with background async saves
- Task filtering by search text and priority
- Responsive mobile-first layout
- Accessible modals, keyboard drag, and touch support

## Architecture

```
UI (React components)
  → useKanbanBoard hook (state + optimistic updates)
    → taskRepository (service layer)
      → kanbanDB (Dexie.js)
        → IndexedDB (browser)
```

## Getting started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start the Vite dev server |
| `pnpm build` | Type-check and build for production |
| `pnpm preview` | Preview the production build |
| `pnpm lint` | Run oxlint |

## Data model

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID string | Unique task identifier |
| `title` | string (max 100) | Task name (required) |
| `description` | string (max 1000) | Optional details |
| `status` | `todo` \| `in_progress` \| `done` | Workflow column |
| `priority` | `low` \| `medium` \| `high` | Urgency tier |
| `position` | number | Sort order within column |
| `createdAt` | timestamp | Creation time |
| `updatedAt` | timestamp | Last modification time |
| `isSynced` | boolean | Future cloud sync flag |

## Manual test matrix

| ID | Scenario | Expected | Result |
|----|----------|----------|--------|
| TC-001 | Fresh load, no DB | `KanbanDB` created in IndexedDB; empty columns shown | Pass |
| TC-002 | Empty title submit | Red error: "This field is required!" | Pass |
| TC-003 | `<script>` in title | Renders as plain text, no script execution | Pass |
| TC-004 | Create valid task | Card appears in column; UUID in IndexedDB | Pass |
| TC-005 | Drag To Do → In Progress | Card moves; `status` = `in_progress` in DB | Pass |
| TC-006 | Reorder within column | `position` values update; visual order matches | Pass |
| TC-007 | Refresh mid-session | All tasks persist correctly | Pass |
| TC-008 | Delete with confirm | Removed from UI and IndexedDB | Pass |
| TC-009 | Mobile viewport | Columns stack vertically | Pass |
| TC-010 | Large description | No UI freeze; data saves within browser quota | Pass |

## Tech stack

- React 19 + TypeScript 6
- Vite 8
- Tailwind CSS 4
- Dexie.js 4 (IndexedDB)
- @dnd-kit (drag-and-drop)
