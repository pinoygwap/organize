import { useEffect, useRef, useState } from 'react';
import { Input } from './ui/input';

interface RenameInputProps {
  initialName: string;
  onCommit: (newName: string) => Promise<void>;
  onCancel: () => void;
}

export function RenameInput({ initialName, onCommit, onCancel }: RenameInputProps) {
  const [value, setValue] = useState(initialName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    // Select filename without extension
    const dotIdx = initialName.lastIndexOf('.');
    el.setSelectionRange(0, dotIdx > 0 ? dotIdx : initialName.length);
  }, [initialName]);

  const commit = async () => {
    const trimmed = value.trim();
    if (trimmed && trimmed !== initialName) {
      await onCommit(trimmed);
    } else {
      onCancel();
    }
  };

  return (
    <Input
      ref={inputRef}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') onCancel();
      }}
      onClick={(e) => e.stopPropagation()}
      className="h-6 px-1 py-0 text-xs w-full min-w-0"
    />
  );
}
