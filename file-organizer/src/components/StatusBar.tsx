import { formatSize } from '../lib/icons';
import type { FileSystemState } from '../hooks/useFileSystem';

interface StatusBarProps {
  fs: FileSystemState;
}

export function StatusBar({ fs }: StatusBarProps) {
  const { entries, selected, diskInfo } = fs;
  const total = entries.length;
  const selCount = selected.size;
  const selectedEntries = entries.filter((e) => selected.has(e.path));
  const selSize = selectedEntries.reduce((s, e) => s + e.size, 0);

  return (
    <div className="flex items-center justify-between px-4 py-1.5 border-t border-border bg-background text-xs text-muted-foreground">
      <span>
        {selCount > 0
          ? `${selCount} of ${total} selected · ${formatSize(selSize)}`
          : `${total} item${total !== 1 ? 's' : ''}`}
      </span>
      {diskInfo && diskInfo.total > 0 && (
        <span>
          {formatSize(diskInfo.free)} free of {formatSize(diskInfo.total)}
        </span>
      )}
    </div>
  );
}
