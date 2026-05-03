import { open } from '@tauri-apps/plugin-dialog';
import { Clipboard, Copy, Info, MoveRight, Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { formatSize } from '../lib/icons';
import type { FileSystemActions, FileSystemState } from '../hooks/useFileSystem';

interface ActionsToolbarProps {
  fs: FileSystemState & FileSystemActions;
  onDeleteRequest: (paths: string[]) => void;
}

export function ActionsToolbar({ fs, onDeleteRequest }: ActionsToolbarProps) {
  const { selected, entries, clearSelection, copyItem, moveItem } = fs;
  const selectedCount = selected.size;
  if (selectedCount === 0) return null;

  const selectedEntries = entries.filter((e) => selected.has(e.path));
  const totalSize = selectedEntries.reduce((s, e) => s + e.size, 0);

  const handleCopyTo = async () => {
    const dest = await open({ directory: true, title: 'Copy to…' });
    if (!dest) return;
    const destDir = typeof dest === 'string' ? dest : dest[0];
    for (const path of selected) {
      const name = path.replace(/.*[\\/]/, '');
      await copyItem(path, destDir + '/' + name).catch(() => {});
    }
  };

  const handleMoveTo = async () => {
    const dest = await open({ directory: true, title: 'Move to…' });
    if (!dest) return;
    const destDir = typeof dest === 'string' ? dest : dest[0];
    for (const path of selected) {
      const name = path.replace(/.*[\\/]/, '');
      await moveItem(path, destDir + '/' + name).catch(() => {});
    }
  };

  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-muted/30">
      <span className="text-sm text-muted-foreground mr-1">
        {selectedCount} selected · {formatSize(totalSize)}
      </span>

      <Button variant="outline" size="sm" onClick={handleMoveTo} className="gap-1 text-xs h-7">
        <MoveRight className="h-3.5 w-3.5" />
        Move to…
      </Button>
      <Button variant="outline" size="sm" onClick={handleCopyTo} className="gap-1 text-xs h-7">
        <Copy className="h-3.5 w-3.5" />
        Copy to…
      </Button>
      <Button
        variant="outline" size="sm"
        className="gap-1 text-xs h-7 text-destructive hover:text-destructive"
        onClick={() => onDeleteRequest([...selected])}
      >
        <Trash2 className="h-3.5 w-3.5" />
        Delete
      </Button>

      <div className="flex-1" />
      <Button variant="ghost" size="sm" onClick={clearSelection} className="text-xs h-7">
        Deselect
      </Button>
    </div>
  );
}
