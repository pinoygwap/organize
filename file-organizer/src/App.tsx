import { useCallback, useEffect, useRef, useState } from 'react';
import { toast, Toaster } from 'sonner';
import { open } from '@tauri-apps/plugin-dialog';
import { useFileSystem } from './hooks/useFileSystem';
import { useRules } from './hooks/useRules';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { FileGrid } from './components/FileGrid';
import { FileList } from './components/FileList';
import { ActionsToolbar } from './components/ActionsToolbar';
import { StatusBar } from './components/StatusBar';
import { RuleEditor } from './components/RuleEditor';
import {
  Dialog, DialogContent, DialogFooter,
  DialogHeader, DialogTitle, DialogDescription,
} from './components/ui/dialog';
import { Button } from './components/ui/button';
import { ScrollArea } from './components/ui/scroll-area';

// Apply dark mode based on OS preference
if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
  document.documentElement.classList.add('dark');
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  document.documentElement.classList.toggle('dark', e.matches);
});

export default function App() {
  const fs = useFileSystem();
  const { rules, saveRules, organizeFolder, previewOrganize } = useRules();

  const [ruleEditorOpen, setRuleEditorOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string[] | null>(null);
  const [organizePreview, setOrganizePreview] = useState<{ from: string; to: string }[] | null>(null);
  const [organizeErrors, setOrganizeErrors] = useState<string[]>([]);
  const [organizeDestRoot, setOrganizeDestRoot] = useState<string | undefined>(undefined);
  const organizeRunning = useRef(false);

  // ── Keyboard shortcuts ──────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';

      if (e.key === 'Escape') {
        fs.clearSelection();
        return;
      }
      if (isInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        e.preventDefault();
        fs.selectAll();
        return;
      }
      if (e.key === 'Backspace' || (e.altKey && e.key === 'ArrowLeft')) {
        e.preventDefault();
        fs.goBack();
        return;
      }
      if (e.key === 'F2' && fs.selected.size === 1) {
        e.preventDefault();
        // RenameInput is triggered inside FileGrid/FileList via context menu or F2.
        // We dispatch a custom event they can listen to.
        window.dispatchEvent(new CustomEvent('rename-selected', { detail: [...fs.selected][0] }));
        return;
      }
      if (e.key === 'Delete' && fs.selected.size > 0) {
        e.preventDefault();
        setDeleteConfirm([...fs.selected]);
        return;
      }
      if (e.key === 'Enter' && fs.selected.size === 1) {
        e.preventDefault();
        const path = [...fs.selected][0];
        const entry = fs.entries.find((en) => en.path === path);
        if (entry?.is_dir) fs.navigate(entry.path);
        return;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [fs]);

  // ── Delete handler ──────────────────────────────────────────────────────────
  const handleDeleteRequest = useCallback((paths: string[]) => {
    setDeleteConfirm(paths);
  }, []);

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    const paths = deleteConfirm;
    setDeleteConfirm(null);
    let hadError = false;
    for (const p of paths) {
      try {
        await fs.deleteItem(p);
      } catch (e) {
        toast.error(`Delete failed: ${e}`);
        hadError = true;
      }
    }
    if (!hadError) toast.success(`Deleted ${paths.length} item${paths.length > 1 ? 's' : ''}`);
  };

  // ── Move / Copy via dialog picker ───────────────────────────────────────────
  const handleMoveRequest = useCallback(
    async (paths: string[]) => {
      const dest = await open({ directory: true, title: 'Move to…' });
      if (!dest) return;
      const destDir = typeof dest === 'string' ? dest : dest[0];
      let errors = 0;
      for (const p of paths) {
        const name = p.replace(/.*[\\/]/, '');
        try {
          await fs.moveItem(p, destDir + '/' + name);
        } catch (e) {
          toast.error(`Move failed: ${e}`);
          errors++;
        }
      }
      if (!errors) toast.success(`Moved ${paths.length} item${paths.length > 1 ? 's' : ''}`);
    },
    [fs],
  );

  const handleCopyRequest = useCallback(
    async (paths: string[]) => {
      const dest = await open({ directory: true, title: 'Copy to…' });
      if (!dest) return;
      const destDir = typeof dest === 'string' ? dest : dest[0];
      let errors = 0;
      for (const p of paths) {
        const name = p.replace(/.*[\\/]/, '');
        try {
          await fs.copyItem(p, destDir + '/' + name);
        } catch (e) {
          toast.error(`Copy failed: ${e}`);
          errors++;
        }
      }
      if (!errors) toast.success(`Copied ${paths.length} item${paths.length > 1 ? 's' : ''}`);
    },
    [fs],
  );

  // ── Organize ────────────────────────────────────────────────────────────────
  const handleOrganize = useCallback(async () => {
    if (!fs.currentPath || organizeRunning.current) return;
    try {
      // Public Desktop and similar system paths are read-only for subdirectory creation.
      // Prompt the user to pick a destination root folder.
      const isProtected = /[/\\]Public[/\\]/i.test(fs.currentPath);
      let destRoot: string | undefined;
      if (isProtected) {
        const picked = await open({ directory: true, title: 'Choose destination folder for organised files…' });
        if (!picked) return; // user cancelled
        destRoot = typeof picked === 'string' ? picked : picked[0];
      }
      setOrganizeDestRoot(destRoot);
      const preview = await previewOrganize(fs.currentPath, destRoot);
      setOrganizePreview(preview.moved);
      setOrganizeErrors(preview.errors);
    } catch (e) {
      toast.error(`Preview failed: ${e}`);
    }
  }, [fs.currentPath, previewOrganize]);

  const executeOrganize = async () => {
    if (organizeRunning.current) return;
    organizeRunning.current = true;
    setOrganizePreview(null);
    try {
      const result = await organizeFolder(fs.currentPath, organizeDestRoot);
      fs.refresh();
      if (result.moved.length > 0) {
        toast.success(`Moved ${result.moved.length} file${result.moved.length > 1 ? 's' : ''} into subfolders`);
      } else {
        toast.info('Nothing to organize — no files matched any rule');
      }
      if (result.errors.length > 0) {
        result.errors.forEach((err) => toast.error(err));
      }
    } catch (e) {
      toast.error(`Organize failed: ${e}`);
    } finally {
      organizeRunning.current = false;
    }
  };

  return (
    <div className="flex flex-col h-full bg-background text-foreground">
      <Toaster richColors position="bottom-right" />

      {/* Top bar */}
      <TopBar
        fs={fs}
        onOrganize={handleOrganize}
        onOpenRuleEditor={() => setRuleEditorOpen(true)}
      />

      {/* Actions toolbar (visible when files selected) */}
      <ActionsToolbar fs={fs} onDeleteRequest={handleDeleteRequest} />

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden">
        <Sidebar fs={fs} />

        <main className="flex flex-col flex-1 overflow-hidden">
          <ScrollArea className="flex-1">
            {fs.viewMode === 'grid' ? (
              <FileGrid
                fs={fs}
                onDeleteRequest={handleDeleteRequest}
                onMoveRequest={handleMoveRequest}
                onCopyRequest={handleCopyRequest}
              />
            ) : (
              <FileList
                fs={fs}
                onDeleteRequest={handleDeleteRequest}
                onMoveRequest={handleMoveRequest}
                onCopyRequest={handleCopyRequest}
              />
            )}
          </ScrollArea>
          <StatusBar fs={fs} />
        </main>
      </div>

      {/* Delete confirm dialog */}
      <Dialog open={!!deleteConfirm} onOpenChange={(o) => !o && setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {deleteConfirm?.length === 1 ? '1 item' : `${deleteConfirm?.length} items`}?</DialogTitle>
            <DialogDescription>
              This will move the selected item{deleteConfirm?.length !== 1 ? 's' : ''} to the Recycle Bin. This action can be undone from the Recycle Bin.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={executeDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Organize preview dialog */}
      <Dialog open={organizePreview !== null} onOpenChange={(o) => !o && setOrganizePreview(null)}>
        <DialogContent className="max-w-xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Preview: Organize folder</DialogTitle>
            <DialogDescription>
              {organizePreview?.length === 0
                ? 'No files match any rule — nothing will be moved.'
                : `${organizePreview?.length} file${organizePreview?.length !== 1 ? 's' : ''} will be moved:`}
            </DialogDescription>
          </DialogHeader>

          {organizePreview && organizePreview.length > 0 && (
            <ScrollArea className="h-64 border rounded-md p-2">
              <div className="space-y-1 text-sm font-mono">
                {organizePreview.map((m, i) => {
                  const fromName = m.from.replace(/.*[\\/]/, '');
                  const toFolder = m.to.replace(/.*[\\/]([^\\/]+)[\\/][^\\/]+$/, '$1');
                  return (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground truncate">{fromName}</span>
                      <span className="text-muted-foreground flex-shrink-0">→</span>
                      <span className="text-primary truncate">{toFolder}/</span>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}

          {organizeErrors.length > 0 && (
            <div className="text-xs text-destructive space-y-0.5">
              {organizeErrors.map((e, i) => <p key={i}>{e}</p>)}
            </div>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setOrganizePreview(null)}>Cancel</Button>
            <Button
              disabled={organizePreview?.length === 0}
              onClick={executeOrganize}
            >
              Organize
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rule editor */}
      <RuleEditor
        open={ruleEditorOpen}
        onClose={() => setRuleEditorOpen(false)}
        rules={rules}
        onSave={async (r) => {
          await saveRules(r);
          toast.success('Rules saved');
        }}
      />
    </div>
  );
}
