import { useRef, useState } from 'react';
import { open } from '@tauri-apps/plugin-shell';
import { cn } from '../lib/utils';
import { iconForEntry } from '../lib/icons';
import {
  ContextMenu, ContextMenuContent, ContextMenuItem,
  ContextMenuSeparator, ContextMenuTrigger,
} from './ui/context-menu';
import { RenameInput } from './RenameInput';
import type { FileSystemActions, FileSystemState } from '../hooks/useFileSystem';
import type { FileEntry } from '../types';

interface FileGridProps {
  fs: FileSystemState & FileSystemActions;
  onDeleteRequest: (paths: string[]) => void;
  onMoveRequest: (paths: string[]) => void;
  onCopyRequest: (paths: string[]) => void;
}

export function FileGrid({ fs, onDeleteRequest, onMoveRequest, onCopyRequest }: FileGridProps) {
  const { entries, selected, loading, navigate, selectFile, clearSelection, renameItem, createFolder, refresh } = fs;
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const lastClickTime = useRef<Record<string, number>>({});

  const handleClick = (e: React.MouseEvent, entry: FileEntry) => {
    const now = Date.now();
    const last = lastClickTime.current[entry.path] ?? 0;
    lastClickTime.current[entry.path] = now;

    if (now - last < 400 && selected.has(entry.path)) {
      // Double-click
      if (entry.is_dir) navigate(entry.path);
      else open(entry.path).catch(() => {});
      return;
    }

    selectFile(entry.path, e.shiftKey, e.ctrlKey || e.metaKey);
  };

  const handleEmptyClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) clearSelection();
  };

  if (loading) {
    return (
      <div className="flex-1 p-4 grid grid-cols-[repeat(auto-fill,minmax(90px,1fr))] gap-3 content-start">
        {Array.from({ length: 20 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-2 p-2">
            <div className="w-12 h-12 rounded-md bg-muted animate-pulse" />
            <div className="w-16 h-3 rounded bg-muted animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-3">
        <span className="text-5xl">📂</span>
        <p className="text-sm">This folder is empty</p>
      </div>
    );
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          className="flex-1 p-4 grid grid-cols-[repeat(auto-fill,minmax(90px,1fr))] gap-3 content-start overflow-auto"
          onClick={handleEmptyClick}
        >
          {entries.map((entry) => {
            const isSelected = selected.has(entry.path);
            const isRenaming = renamingPath === entry.path;

            return (
              <ContextMenu key={entry.path}>
                <ContextMenuTrigger asChild>
                  <div
                    className={cn(
                      'flex flex-col items-center gap-1.5 p-2 rounded-lg cursor-pointer select-none transition-colors',
                      isSelected
                        ? 'bg-primary/20 ring-1 ring-primary'
                        : 'hover:bg-accent/60',
                    )}
                    onClick={(e) => handleClick(e, entry)}
                  >
                    <span className="text-4xl leading-none">{iconForEntry(entry.is_dir, entry.extension)}</span>
                    {isRenaming ? (
                      <RenameInput
                        initialName={entry.name}
                        onCommit={async (newName) => {
                          const dir = entry.path.replace(/[\\/][^\\/]+$/, '');
                          const sep = entry.path.includes('\\') ? '\\' : '/';
                          await renameItem(entry.path, dir + sep + newName);
                          setRenamingPath(null);
                        }}
                        onCancel={() => setRenamingPath(null)}
                      />
                    ) : (
                      <span className="text-xs text-center leading-tight max-w-[80px] truncate w-full text-center">
                        {entry.name}
                      </span>
                    )}
                  </div>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  <ContextMenuItem onClick={() => {
                    if (entry.is_dir) navigate(entry.path);
                    else open(entry.path).catch(() => {});
                  }}>
                    Open
                  </ContextMenuItem>
                  <ContextMenuItem onClick={() => setRenamingPath(entry.path)}>
                    Rename <span className="ml-auto text-xs text-muted-foreground">F2</span>
                  </ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem onClick={() => onCopyRequest([entry.path])}>Copy</ContextMenuItem>
                  <ContextMenuItem onClick={() => onMoveRequest([entry.path])}>Move to…</ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => onDeleteRequest([entry.path])}
                  >
                    Delete
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            );
          })}
        </div>
      </ContextMenuTrigger>
      {/* Empty-space context menu */}
      <ContextMenuContent>
        <ContextMenuItem onClick={() => {
          const name = prompt('Folder name:');
          if (name?.trim()) createFolder(name.trim());
        }}>
          New Folder
        </ContextMenuItem>
        <ContextMenuItem onClick={refresh}>Refresh</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
