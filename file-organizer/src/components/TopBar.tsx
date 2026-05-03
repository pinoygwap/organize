import { useRef } from 'react';
import {
  ArrowLeft, ArrowRight, Grid2X2, List, RefreshCw,
  Search, Settings2, Wand2,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Input } from './ui/input';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { breadcrumbs } from '../lib/icons';
import type { FileSystemActions, FileSystemState } from '../hooks/useFileSystem';

interface TopBarProps {
  fs: FileSystemState & FileSystemActions;
  onOrganize: () => void;
  onOpenRuleEditor: () => void;
}

export function TopBar({ fs, onOrganize, onOpenRuleEditor }: TopBarProps) {
  const {
    currentPath, history, historyIndex,
    viewMode, sortBy, sortDir,
    searchQuery, setSearchQuery,
    goBack, goForward, refresh,
    setViewMode, setSortBy, setSortDir,
    navigate,
  } = fs;

  const searchRef = useRef<HTMLInputElement>(null);
  const crumbs = breadcrumbs(currentPath);
  const canBack = historyIndex > 0;
  const canForward = historyIndex < history.length - 1;

  const SORTS = [
    { label: 'Name', value: 'name' },
    { label: 'Size', value: 'size' },
    { label: 'Date Modified', value: 'modified' },
    { label: 'Kind', value: 'kind' },
  ] as const;

  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-background">
      {/* Nav buttons */}
      <Button
        variant="ghost" size="icon"
        disabled={!canBack}
        onClick={goBack}
        title="Back (Alt+Left)"
      >
        <ArrowLeft className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost" size="icon"
        disabled={!canForward}
        onClick={goForward}
        title="Forward"
      >
        <ArrowRight className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={refresh} title="Refresh">
        <RefreshCw className="h-4 w-4" />
      </Button>

      {/* Breadcrumb */}
      <div className="flex items-center gap-0.5 flex-1 min-w-0 overflow-hidden">
        {crumbs.map((crumb, i) => (
          <span key={crumb.path} className="flex items-center min-w-0">
            {i > 0 && <span className="text-muted-foreground mx-0.5 text-xs">›</span>}
            <button
              className={cn(
                'text-sm truncate max-w-[140px] hover:text-primary transition-colors',
                i === crumbs.length - 1
                  ? 'font-medium text-foreground'
                  : 'text-muted-foreground',
              )}
              onClick={() => navigate(crumb.path)}
            >
              {crumb.label}
            </button>
          </span>
        ))}
      </div>

      {/* Search */}
      <div className="relative w-52">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input
          ref={searchRef}
          placeholder="Search…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-7 h-8 text-sm"
        />
      </div>

      {/* View mode toggle */}
      <Button
        variant="ghost" size="icon"
        onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
        title={viewMode === 'grid' ? 'Switch to list' : 'Switch to grid'}
      >
        {viewMode === 'grid' ? <List className="h-4 w-4" /> : <Grid2X2 className="h-4 w-4" />}
      </Button>

      {/* Sort dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="gap-1 text-xs">
            Sort: {SORTS.find((s) => s.value === sortBy)?.label}
            {sortDir === 'asc' ? ' ↑' : ' ↓'}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {SORTS.map((s) => (
            <DropdownMenuItem
              key={s.value}
              onClick={() => {
                if (sortBy === s.value) {
                  setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
                } else {
                  setSortBy(s.value);
                  setSortDir('asc');
                }
              }}
              className={cn(sortBy === s.value && 'font-semibold')}
            >
              {s.label} {sortBy === s.value && (sortDir === 'asc' ? '↑' : '↓')}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setSortDir(sortDir === 'asc' ? 'desc' : 'asc')}>
            Toggle direction
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Organize + Rules */}
      <Button variant="outline" size="sm" onClick={onOrganize} className="gap-1 text-xs">
        <Wand2 className="h-3.5 w-3.5" />
        Organize
      </Button>
      <Button variant="ghost" size="icon" onClick={onOpenRuleEditor} title="Edit rules">
        <Settings2 className="h-4 w-4" />
      </Button>
    </div>
  );
}
