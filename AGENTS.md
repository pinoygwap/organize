# File Organizer — Agent Context

This file is the canonical reference for every session working on this project.
Update this file whenever architecture changes, new features are added, or implementation decisions are made.

---

## Project Overview

A fully functional desktop file organizer built with Tauri + React + TypeScript + Vite + shadcn/ui.
**Not a mockup — must compile and run with `npm run tauri dev` with no errors.**

---

## Stack

| Layer | Technology |
|---|---|
| Desktop shell | Tauri 2.x (Rust backend) |
| UI framework | React 18 + TypeScript |
| Bundler | Vite |
| Component library | shadcn/ui — New York style, zinc base color, CSS variables |
| Styling | Tailwind CSS (required by shadcn) |

---

## Scaffold Steps (run in order)

```sh
npm create tauri-app@latest file-organizer -- --template react-ts
cd file-organizer
npm install
npx shadcn@latest init   # New York style, zinc, CSS vars (non-interactive)
npx shadcn@latest add button input badge separator scroll-area tooltip dialog context-menu dropdown-menu
npm run tauri dev        # verify it boots before adding features
```

A `setup.sh` at the repo root automates all of the above.

---

## Tauri Permissions

### `src-tauri/capabilities/default.json` (or `tauri.conf.json`)

Enable:
- `fs` — readDir, readFile, copyFile, renameFile, removeFile, metadata; scope: home + recursive
- `dialog` — open, save
- `shell` — open (for "open in system app")
- `path` — all
- `os` — all

### `Cargo.toml` dependencies

```toml
tauri-plugin-fs = "2"
tauri-plugin-dialog = "2"
tauri-plugin-shell = "2"
tauri-plugin-os = "2"
sysinfo = "0.30"
trash = "5"
```

### `src-tauri/src/main.rs` (or `lib.rs`)

Register all plugins:
```rust
tauri_plugin_fs::init()
tauri_plugin_dialog::init()
tauri_plugin_shell::init()
tauri_plugin_os::init()
```

---

## Rust Backend Commands

All exposed via `#[tauri::command]` and registered in `.invoke_handler(...)`.

| Command | Signature | Notes |
|---|---|---|
| `get_dir_contents` | `(path: String) -> Vec<FileEntry>` | name, path, is_dir, size, modified, extension |
| `get_home_dir` | `() -> String` | |
| `get_special_dirs` | `() -> SpecialDirs` | desktop, documents, downloads, pictures |
| `rename_item` | `(old_path: String, new_path: String) -> Result<(), String>` | |
| `delete_item` | `(path: String) -> Result<(), String>` | trash crate preferred; fallback std::fs |
| `create_folder` | `(path: String) -> Result<(), String>` | |
| `get_disk_info` | `(path: String) -> DiskInfo` | total + free bytes via sysinfo |
| `copy_item` | `(src: String, dest: String) -> Result<(), String>` | |
| `move_item` | `(src: String, dest: String) -> Result<(), String>` | |

### Rust structs (serialize with serde)

```rust
#[derive(Serialize)]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub modified: u64,   // Unix timestamp ms
    pub extension: String,
}

#[derive(Serialize)]
pub struct SpecialDirs {
    pub home: String,
    pub desktop: String,
    pub documents: String,
    pub downloads: String,
    pub pictures: String,
}

#[derive(Serialize)]
pub struct DiskInfo {
    pub total: u64,
    pub free: u64,
}
```

---

## React Frontend Architecture

### State — `useFileSystem` hook

Single hook, no external state library.

```ts
interface FileSystemState {
  currentPath: string;
  entries: FileEntry[];
  selected: Set<string>;
  history: string[];
  historyIndex: number;
  viewMode: 'grid' | 'list';
  sortBy: 'name' | 'size' | 'modified' | 'kind';
  sortDir: 'asc' | 'desc';
  searchQuery: string;
}
```

### TypeScript interfaces (no `any`)

```ts
interface FileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
  modified: number;
  extension: string;
}

interface SpecialDirs {
  home: string;
  desktop: string;
  documents: string;
  downloads: string;
  pictures: string;
}

interface DiskInfo {
  total: number;
  free: number;
}
```

### File type → icon mapping

```ts
const iconForFile = (ext: string): string => ({
  png:'🖼️', jpg:'🖼️', jpeg:'🖼️', gif:'🖼️', webp:'🖼️', svg:'🖼️',
  mp4:'🎬', mov:'🎬', avi:'🎬', mkv:'🎬',
  mp3:'🎵', wav:'🎵', flac:'🎵', m4a:'🎵',
  pdf:'📄', doc:'📝', docx:'📝', txt:'📄', md:'📄',
  js:'💻', ts:'💻', tsx:'💻', jsx:'💻', py:'💻', rs:'💻', go:'💻',
  zip:'🗜️', tar:'🗜️', gz:'🗜️', rar:'🗜️',
} as Record<string, string>)[ext.toLowerCase()] ?? '📄';
```

---

## UI Features

### Left Sidebar
- Quick-access shortcuts: Home, Desktop, Documents, Downloads, Pictures (resolved via path plugin)
- Current path breadcrumb below shortcuts
- Directory tree that expands inline (one level deep)

### Main File Grid / List View
- Toggle between grid (icon + name) and list (name, size, modified, kind)
- Real files via Tauri `readDir` + metadata
- File type icons (emoji or simple SVG)
- Click folder → navigate; click file → open with system default (shell plugin)
- Double-click = open; single-click = select

### Selection & Actions Toolbar (visible when files are selected)
- Multi-select: click + Shift-click range, Ctrl/Cmd+click toggle
- Select all: Ctrl/Cmd+A
- Toolbar actions: Move to…, Copy to…, Rename, Delete, Get info

### Top Bar
- Back / Forward buttons (history stack in React state)
- Clickable breadcrumb path segments
- Search box — filters current directory listing by filename (client-side, no indexing)
- Grid / List toggle
- Sort dropdown: name, size, date modified, kind (asc/desc)

### Right-Click Context Menu (shadcn `context-menu`)
- On file: Open, Rename, Copy, Move to…, Delete, Show in Finder/Explorer
- On empty space: New Folder, Paste (if clipboard has copied files), Refresh

### Keyboard Shortcuts

| Key | Action |
|---|---|
| Backspace / Alt+Left | Go back |
| Enter | Open selected |
| F2 | Rename selected |
| Delete | Delete selected (with confirm dialog) |
| Ctrl/Cmd+A | Select all |
| Escape | Deselect all |

### Status Bar (bottom)
- Item count: "X items" or "X of Y selected"
- Total size of selected items
- Free disk space for current volume

---

## Polish Requirements
- Dark mode via shadcn CSS vars (respect system preference)
- Loading skeleton while directory loads
- Empty state (simple SVG or text) when folder is empty
- Error toast on failed file operations
- Smooth hover states on all interactive elements
- Rename in-place: F2 or slow-double-click on selected file turns name into inline `<input>`

---

## Deliverables Checklist

- [ ] `setup.sh` — scaffolds entire project in one run
- [ ] `src-tauri/src/main.rs` — all Rust commands implemented
- [ ] `src-tauri/Cargo.toml` — all dependencies listed
- [ ] `src-tauri/capabilities/default.json` — all permissions granted
- [ ] `src/hooks/useFileSystem.ts` — full state hook
- [ ] `src/components/Sidebar.tsx`
- [ ] `src/components/TopBar.tsx`
- [ ] `src/components/FileGrid.tsx`
- [ ] `src/components/FileList.tsx`
- [ ] `src/components/StatusBar.tsx`
- [ ] `src/components/RenameInput.tsx`
- [ ] `src/lib/icons.ts` — file type icon mapping
- [ ] `src/types.ts` — all shared TypeScript interfaces
- [ ] `src/App.tsx` — root component wiring everything together
- [ ] App compiles and runs with `npm run tauri dev` with no errors

---

## Change Log

| Date | Change |
|---|---|
| 2026-05-02 | Initial architecture document created |
