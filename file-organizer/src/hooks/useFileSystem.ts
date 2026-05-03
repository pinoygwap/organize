import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { parentPath } from '../lib/icons';
import type {
  DiskInfo,
  FileEntry,
  SpecialDirs,
  SortBy,
  SortDir,
  ViewMode,
} from '../types';

export interface FileSystemState {
  currentPath: string;
  entries: FileEntry[];
  selected: Set<string>;
  history: string[];
  historyIndex: number;
  viewMode: ViewMode;
  sortBy: SortBy;
  sortDir: SortDir;
  searchQuery: string;
  loading: boolean;
  error: string | null;
  specialDirs: SpecialDirs | null;
  diskInfo: DiskInfo | null;
}

export interface FileSystemActions {
  navigate: (path: string) => void;
  goBack: () => void;
  goForward: () => void;
  refresh: () => void;
  setViewMode: (mode: ViewMode) => void;
  setSortBy: (by: SortBy) => void;
  setSortDir: (dir: SortDir) => void;
  setSearchQuery: (q: string) => void;
  selectFile: (path: string, shift: boolean, ctrl: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  renameItem: (oldPath: string, newPath: string) => Promise<void>;
  deleteItem: (path: string) => Promise<void>;
  createFolder: (name: string) => Promise<void>;
  copyItem: (src: string, dest: string) => Promise<void>;
  moveItem: (src: string, dest: string) => Promise<void>;
}

function sortEntries(entries: FileEntry[], sortBy: SortBy, sortDir: SortDir): FileEntry[] {
  const dirs = entries.filter((e) => e.is_dir);
  const files = entries.filter((e) => !e.is_dir);

  const compare = (a: FileEntry, b: FileEntry): number => {
    let result = 0;
    switch (sortBy) {
      case 'name':
        result = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        break;
      case 'size':
        result = a.size - b.size;
        break;
      case 'modified':
        result = a.modified - b.modified;
        break;
      case 'kind':
        result = a.extension.localeCompare(b.extension, undefined, { sensitivity: 'base' });
        break;
    }
    return sortDir === 'asc' ? result : -result;
  };

  return [...dirs.sort(compare), ...files.sort(compare)];
}

export function useFileSystem(): FileSystemState & FileSystemActions {
  const [currentPath, setCurrentPath] = useState('');
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [viewMode, setViewModeState] = useState<ViewMode>('grid');
  const [sortBy, setSortByState] = useState<SortBy>('name');
  const [sortDir, setSortDirState] = useState<SortDir>('asc');
  const [searchQuery, setSearchQueryState] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [specialDirs, setSpecialDirs] = useState<SpecialDirs | null>(null);
  const [diskInfo, setDiskInfo] = useState<DiskInfo | null>(null);

  // Keep a ref to sorted+filtered entries list for shift-click range
  const lastClickedRef = useRef<string | null>(null);
  const rawEntriesRef = useRef<FileEntry[]>([]);
  const sortedEntriesRef = useRef<FileEntry[]>([]);

  const loadDir = useCallback(async (path: string) => {
    setLoading(true);
    setError(null);
    setSelected(new Set());
    try {
      const result = await invoke<FileEntry[]>('get_dir_contents', { path });
      rawEntriesRef.current = result;
      setEntries(result);
      // Load disk info for new path
      const di = await invoke<DiskInfo>('get_disk_info', { path });
      setDiskInfo(di);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  // Load special dirs once on mount
  useEffect(() => {
    invoke<SpecialDirs>('get_special_dirs').then((dirs) => {
      setSpecialDirs(dirs);
      // Navigate to home on startup
      navigate(dirs.home);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = useCallback(
    (path: string) => {
      setCurrentPath(path);
      setHistory((prev) => {
        const trimmed = prev.slice(0, historyIndex + 1);
        return [...trimmed, path];
      });
      setHistoryIndex((prev) => prev + 1);
      loadDir(path);
      lastClickedRef.current = null;
    },
    [historyIndex, loadDir],
  );

  const goBack = useCallback(() => {
    if (historyIndex <= 0) return;
    const newIndex = historyIndex - 1;
    const path = history[newIndex];
    setHistoryIndex(newIndex);
    setCurrentPath(path);
    loadDir(path);
  }, [history, historyIndex, loadDir]);

  const goForward = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const newIndex = historyIndex + 1;
    const path = history[newIndex];
    setHistoryIndex(newIndex);
    setCurrentPath(path);
    loadDir(path);
  }, [history, historyIndex, loadDir]);

  const refresh = useCallback(() => {
    if (currentPath) loadDir(currentPath);
  }, [currentPath, loadDir]);

  // Derived: filter + sort
  const displayedEntries = (() => {
    let list = searchQuery
      ? entries.filter((e) =>
          e.name.toLowerCase().includes(searchQuery.toLowerCase()),
        )
      : entries;
    list = sortEntries(list, sortBy, sortDir);
    sortedEntriesRef.current = list;
    return list;
  })();

  const selectFile = useCallback(
    (path: string, shift: boolean, ctrl: boolean) => {
      const sorted = sortedEntriesRef.current;

      if (shift && lastClickedRef.current) {
        const fromIdx = sorted.findIndex((e) => e.path === lastClickedRef.current);
        const toIdx = sorted.findIndex((e) => e.path === path);
        if (fromIdx !== -1 && toIdx !== -1) {
          const [start, end] = fromIdx < toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx];
          const range = sorted.slice(start, end + 1).map((e) => e.path);
          setSelected((prev) => {
            const next = new Set(prev);
            range.forEach((p) => next.add(p));
            return next;
          });
          return;
        }
      }

      if (ctrl) {
        setSelected((prev) => {
          const next = new Set(prev);
          if (next.has(path)) next.delete(path);
          else next.add(path);
          return next;
        });
      } else {
        setSelected(new Set([path]));
      }
      lastClickedRef.current = path;
    },
    [],
  );

  const selectAll = useCallback(() => {
    setSelected(new Set(sortedEntriesRef.current.map((e) => e.path)));
  }, []);

  const clearSelection = useCallback(() => {
    setSelected(new Set());
    lastClickedRef.current = null;
  }, []);

  const renameItem = useCallback(
    async (oldPath: string, newPath: string) => {
      await invoke('rename_item', { oldPath, newPath });
      refresh();
    },
    [refresh],
  );

  const deleteItem = useCallback(
    async (path: string) => {
      await invoke('delete_item', { path });
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(path);
        return next;
      });
      refresh();
    },
    [refresh],
  );

  const createFolder = useCallback(
    async (name: string) => {
      const newPath = currentPath.replace(/[\\/]+$/, '') + '/' + name;
      await invoke('create_folder', { path: newPath });
      refresh();
    },
    [currentPath, refresh],
  );

  const copyItem = useCallback(
    async (src: string, dest: string) => {
      await invoke('copy_item', { src, dest });
      refresh();
    },
    [refresh],
  );

  const moveItem = useCallback(
    async (src: string, dest: string) => {
      await invoke('move_item', { src, dest });
      refresh();
    },
    [refresh],
  );

  return {
    currentPath,
    entries: displayedEntries,
    selected,
    history,
    historyIndex,
    viewMode,
    sortBy,
    sortDir,
    searchQuery,
    loading,
    error,
    specialDirs,
    diskInfo,
    navigate,
    goBack,
    goForward,
    refresh,
    setViewMode: setViewModeState,
    setSortBy: setSortByState,
    setSortDir: setSortDirState,
    setSearchQuery: setSearchQueryState,
    selectFile,
    selectAll,
    clearSelection,
    renameItem,
    deleteItem,
    createFolder,
    copyItem,
    moveItem,
  };
}

export { parentPath };
