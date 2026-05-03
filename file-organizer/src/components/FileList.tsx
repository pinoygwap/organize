import { useState } from 'react';
import { open } from '@tauri-apps/plugin-shell';
import { cn } from '../lib/utils';
import { iconForEntry, formatSize, formatDate } from '../lib/icons';
import {
  ContextMenu, ContextMenuContent, ContextMenuItem,
  ContextMenuSeparator, ContextMenuTrigger,
} from './ui/context-menu';
import { RenameInput } from './RenameInput';
import type { FileSystemActions, FileSystemState } from '../hooks/useFileSystem';
import type { FileEntry } from '../types';

interface FileListProps {
  fs: FileSystemState & FileSystemActions;
  onDeleteRequest: (paths: string[]) => void;
  onMoveRequest: (paths: string[]) => void;
  onCopyRequest: (paths: string[]) => void;
}

export function FileList({ fs, onDeleteRequest, onMoveRequest, onCopyRequest }: FileListProps) {
  const { entries, selected, loading, navigate, selectFile, clearSelection, renameItem, createFolder, refresh } = fs;
  const [renamingPath, setRenamingPath] = useState<string | null>(null);

  const handleRowClick = (e: React.MouseEvent, entry: FileEntry) => {
    selectFile(entry.path, e.shiftKey, e.ctrlKey || e.metaKey);
  };

  const handleRowDoubleClick = (entry: FileEntry) => {
    if (entry.is_dir) navigate(entry.path);
    else open(entry.path).catch(() => {});
  };

  const handleEmptyClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('tr') === null) clearSelection();
  };

  if (loading) {
    return (
      <div className="flex-1 overflow-auto p-4 space-y-2">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="flex gap-3 items-center">
            <div className="w-5 h-5 rounded bg-muted animate-pulse" />
            <div className="flex-1 h-4 rounded bg-muted animate-pulse" />
            <div className="w-16 h-4 rounded bg-muted animate-pulse" />
            <div className="w-24 h-4 rounded bg-muted animate-pulse" />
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
        <div className="flex-1 overflow-auto" onClick={handleEmptyClick}>
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-background border-b border-border">
              <tr className="text-left text-muted-foreground">
                <th className="px-4 py-2 font-medium w-full">Name</th>
                <th className="px-4 py-2 font-medium text-right whitespace-nowrap">Size</th>
                <th className="px-4 py-2 font-medium text-right whitespace-nowrap">Modified</th>
                <th className="px-4 py-2 font-medium whitespace-nowrap">Kind</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const isSelected = selected.has(entry.path);
                const isRenaming = renamingPath === entry.path;

                return (
                  <ContextMenu key={entry.path}>
                    <ContextMenuTrigger asChild>
                      <tr
                        className={cn(
                          'cursor-pointer select-none transition-colors',
                          isSelected ? 'bg-primary/20' : 'hover:bg-accent/40',
                        )}
                        onClick={(e) => handleRowClick(e, entry)}
                        onDoubleClick={() => handleRowDoubleClick(entry)}
                      >
                        <td className="px-4 py-1.5 flex items-center gap-2 min-w-0">
                          <span className="text-lg flex-shrink-0">{iconForEntry(entry.is_dir, entry.extension)}</span>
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
                            <span className="truncate">{entry.name}</span>
                          )}
                        </td>
                        <td className="px-4 py-1.5 text-right text-muted-foreground whitespace-nowrap">
                          {entry.is_dir ? '—' : formatSize(entry.size)}
                        </td>
                        <td className="px-4 py-1.5 text-right text-muted-foreground whitespace-nowrap">
                          {formatDate(entry.modified)}
                        </td>
                        <td className="px-4 py-1.5 text-muted-foreground capitalize whitespace-nowrap">
                          {entry.is_dir ? 'Folder' : (entry.extension || 'File')}
                        </td>
                      </tr>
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
            </tbody>
          </table>
        </div>
      </ContextMenuTrigger>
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
