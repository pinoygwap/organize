import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import {
  Dialog, DialogContent, DialogFooter,
  DialogHeader, DialogTitle,
} from './ui/dialog';
import type { Rule } from '../types';

interface RuleEditorProps {
  open: boolean;
  onClose: () => void;
  rules: Rule[];
  onSave: (rules: Rule[]) => Promise<void>;
}

interface EditableRule extends Rule {
  patternsStr: string; // comma-separated string for the UI
}

function toEditable(r: Rule): EditableRule {
  return { ...r, patternsStr: r.patterns.join(', ') };
}

function fromEditable(r: EditableRule): Rule {
  return {
    name: r.name,
    destination: r.destination,
    patterns: r.patternsStr
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean),
  };
}

export function RuleEditor({ open, onClose, rules, onSave }: RuleEditorProps) {
  const [local, setLocal] = useState<EditableRule[]>(() => rules.map(toEditable));
  const [saving, setSaving] = useState(false);

  // Re-sync when dialog opens with new rules
  const handleOpenChange = (o: boolean) => {
    if (o) setLocal(rules.map(toEditable));
    if (!o) onClose();
  };

  const update = (idx: number, patch: Partial<EditableRule>) => {
    setLocal((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const addRule = () => {
    setLocal((prev) => [
      ...prev,
      { name: 'New Rule', patterns: [], patternsStr: '', destination: 'New Folder' },
    ]);
  };

  const removeRule = (idx: number) => {
    setLocal((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(local.map(fromEditable));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Organize Rules</DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          Files matching a rule's patterns (glob, e.g. <code>*.jpg</code>) will be moved to
          the destination subfolder when you click "Organize".
        </p>

        <div className="flex-1 overflow-auto min-h-0 space-y-2 py-2">
          {/* Header row */}
          <div className="grid grid-cols-[1fr_2fr_1fr_auto] gap-2 px-1">
            <span className="text-xs font-semibold text-muted-foreground">Category</span>
            <span className="text-xs font-semibold text-muted-foreground">Patterns (comma-separated)</span>
            <span className="text-xs font-semibold text-muted-foreground">Destination folder</span>
            <span />
          </div>

          {local.map((rule, idx) => (
            <div key={idx} className="grid grid-cols-[1fr_2fr_1fr_auto] gap-2 items-center">
              <Input
                value={rule.name}
                onChange={(e) => update(idx, { name: e.target.value })}
                placeholder="Category name"
                className="h-8 text-sm"
              />
              <Input
                value={rule.patternsStr}
                onChange={(e) => update(idx, { patternsStr: e.target.value })}
                placeholder="*.jpg, *.png, *.gif"
                className="h-8 text-sm font-mono"
              />
              <Input
                value={rule.destination}
                onChange={(e) => update(idx, { destination: e.target.value })}
                placeholder="Images"
                className="h-8 text-sm"
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={() => removeRule(idx)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}

          <Button variant="outline" size="sm" onClick={addRule} className="gap-1 text-xs mt-2">
            <Plus className="h-3.5 w-3.5" />
            Add rule
          </Button>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save rules'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
