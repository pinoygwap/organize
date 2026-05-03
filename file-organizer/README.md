# File Organizer

A desktop file manager built with Tauri 2, React, TypeScript, and shadcn/ui. Browse, search, sort, rename, copy, move, and delete files — all from a native desktop window.

---

## Features

- **Grid and list views** with sortable columns (name, size, date modified, kind)
- **Breadcrumb navigation** with back/forward history
- **Search** — filters the current directory by filename (client-side, instant)
- **Multi-select** with Shift-click, Ctrl/Cmd-click, and Ctrl/Cmd+A
- **Context menu** — right-click for Open, Rename, Copy, Move, Delete, Show in Explorer
- **Keyboard shortcuts** — Backspace (back), Enter (open), F2 (rename), Delete (delete), Escape (deselect)
- **Inline rename** — F2 or slow double-click on a selected file
- **Disk usage** displayed in the status bar
- **Dark mode** — follows system preference via shadcn CSS variables
- **Rule-based auto-organizer** — define rules to automatically move files matching patterns into target folders

---

## Prerequisites

| Tool | Version |
|---|---|
| [Node.js](https://nodejs.org) | 18+ |
| [Rust](https://rustup.rs) | stable (latest) |
| [Tauri CLI prerequisites](https://tauri.app/start/prerequisites/) | platform-specific (WebView2 on Windows, webkit2gtk on Linux) |

---

## Getting Started

```sh
# Clone the repo
git clone <repo-url>
cd file-organizer

# Install JS dependencies
npm install

# Start in development mode (hot-reload)
npm run tauri dev

# Build a production binary
npm run tauri build
```

The dev window opens automatically. Rust compilation on the first run takes a minute or two.

---

## Project Structure

```
file-organizer/
├── src/                        # React + TypeScript frontend
│   ├── App.tsx                 # Root component — wires everything together
│   ├── types.ts                # Shared TypeScript interfaces (FileEntry, DiskInfo, …)
│   ├── hooks/
│   │   ├── useFileSystem.ts    # All filesystem state + Tauri command calls
│   │   └── useRules.ts         # Rule management state
│   ├── components/
│   │   ├── Sidebar.tsx         # Quick-access shortcuts + directory tree
│   │   ├── TopBar.tsx          # Back/forward, breadcrumb, search, view toggle
│   │   ├── FileGrid.tsx        # Icon grid view
│   │   ├── FileList.tsx        # Detailed list view
│   │   ├── ActionsToolbar.tsx  # Toolbar shown when files are selected
│   │   ├── StatusBar.tsx       # Item count, selected size, free disk space
│   │   ├── RenameInput.tsx     # Inline rename input
│   │   ├── RuleEditor.tsx      # UI for defining auto-organize rules
│   │   └── ui/                 # shadcn/ui primitives
│   └── lib/
│       ├── icons.ts            # File extension → emoji icon mapping
│       └── utils.ts            # Tailwind class helpers
└── src-tauri/                  # Rust backend
    ├── Cargo.toml
    ├── tauri.conf.json
    ├── capabilities/
    │   └── default.json        # Tauri permission grants (fs, dialog, shell, os, path)
    └── src/
        ├── lib.rs              # Plugin registration + invoke_handler
        ├── main.rs             # Entry point
        └── commands.rs         # All #[tauri::command] implementations
```

### Backend commands (`commands.rs`)

| Command | Description |
|---|---|
| `get_dir_contents` | List directory entries with metadata |
| `get_home_dir` | Resolve the user's home directory |
| `get_special_dirs` | Desktop, Documents, Downloads, Pictures paths |
| `rename_item` | Rename/move a single item |
| `delete_item` | Move to trash (falls back to `std::fs`) |
| `create_folder` | Create a new directory |
| `copy_item` | Copy a file or directory |
| `move_item` | Move a file or directory |
| `get_disk_info` | Total and free bytes for a given path |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop shell | Tauri 2 (Rust) |
| UI framework | React 18 + TypeScript |
| Bundler | Vite |
| Components | shadcn/ui (New York style, zinc, CSS variables) |
| Styling | Tailwind CSS |
| Icons | Lucide React + emoji file-type icons |
| Toasts | Sonner |

---

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) with the following extensions:
- [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode)
- [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
