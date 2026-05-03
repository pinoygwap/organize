import { useState } from 'react';
import { ChevronRight, HardDrive, Home, Image, Video, Music, FileText, Download } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { cn } from '../lib/utils';
import { ScrollArea } from './ui/scroll-area';
import type { FileSystemActions, FileSystemState } from '../hooks/useFileSystem';
import type { FileEntry } from '../types';

interface SidebarProps {
  fs: FileSystemState & FileSystemActions;
}

const SHORTCUT_ICONS: Record<string, React.ReactNode> = {
  home: <Home className="h-4 w-4" />,
  desktop: <HardDrive className="h-4 w-4" />,
  public_desktop: <HardDrive className="h-4 w-4" />,
  documents: <FileText className="h-4 w-4" />,
  downloads: <Download className="h-4 w-4" />,
  pictures: <Image className="h-4 w-4" />,
};

export function Sidebar({ fs }: SidebarProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [children, setChildren] = useState<Record<string, FileEntry[]>>({});

  const { specialDirs, currentPath, navigate } = fs;

  const shortcuts = specialDirs
    ? [
        { key: 'home', label: 'Home', path: specialDirs.home },
        { key: 'desktop', label: 'Desktop', path: specialDirs.desktop },
        { key: 'public_desktop', label: 'Public Desktop', path: specialDirs.public_desktop },
        { key: 'documents', label: 'Documents', path: specialDirs.documents },
        { key: 'downloads', label: 'Downloads', path: specialDirs.downloads },
        { key: 'pictures', label: 'Pictures', path: specialDirs.pictures },
      ]
    : [];

  const toggleExpand = async (path: string) => {
    const next = new Set(expanded);
    if (next.has(path)) {
      next.delete(path);
    } else {
      next.add(path);
      if (!children[path]) {
        try {
          const entries = await invoke<FileEntry[]>('get_dir_contents', { path });
          setChildren((prev) => ({
            ...prev,
            [path]: entries.filter((e) => e.is_dir),
          }));
        } catch {
          setChildren((prev) => ({ ...prev, [path]: [] }));
        }
      }
    }
    setExpanded(next);
  };

  return (
    <aside className="w-52 flex-shrink-0 border-r border-border bg-background flex flex-col">
      <div className="p-3 border-b border-border">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1">
          Quick Access
        </p>
      </div>
      <ScrollArea className="flex-1">
        <nav className="p-2 space-y-0.5">
          {shortcuts.map((sc) => {
            const isActive = currentPath === sc.path;
            const isExpanded = expanded.has(sc.path);
            const kids = children[sc.path] ?? [];

            return (
              <div key={sc.key}>
                <div
                  className={cn(
                    'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm cursor-pointer select-none group',
                    isActive
                      ? 'bg-accent text-accent-foreground'
                      : 'hover:bg-accent/50 text-foreground',
                  )}
                  onClick={() => navigate(sc.path)}
                >
                  <button
                    className="p-0.5 rounded hover:bg-accent"
                    onClick={(e) => { e.stopPropagation(); toggleExpand(sc.path); }}
                    aria-label={isExpanded ? 'Collapse' : 'Expand'}
                  >
                    <ChevronRight
                      className={cn(
                        'h-3 w-3 transition-transform text-muted-foreground',
                        isExpanded && 'rotate-90',
                      )}
                    />
                  </button>
                  <span className="text-muted-foreground">{SHORTCUT_ICONS[sc.key]}</span>
                  <span className="flex-1 truncate">
                    {sc.label}
                  </span>
                </div>

                {isExpanded && (
                  <div className="ml-6 mt-0.5 space-y-0.5">
                    {kids.length === 0 ? (
                      <p className="text-xs text-muted-foreground px-2 py-1">Empty</p>
                    ) : (
                      kids.map((child) => (
                        <div
                          key={child.path}
                          className={cn(
                            'flex items-center gap-1.5 rounded-md px-2 py-1 text-xs cursor-pointer select-none',
                            currentPath === child.path
                              ? 'bg-accent text-accent-foreground'
                              : 'hover:bg-accent/50 text-foreground',
                          )}
                          onClick={() => navigate(child.path)}
                        >
                          <span>📁</span>
                          <span className="truncate">{child.name}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </ScrollArea>
    </aside>
  );
}
