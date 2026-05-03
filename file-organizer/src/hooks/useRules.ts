import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useState } from 'react';
import type { OrganizeResult, Rule } from '../types';

const DEFAULT_RULES: Rule[] = [
  {
    name: 'Images',
    patterns: ['*.jpg', '*.jpeg', '*.png', '*.gif', '*.webp', '*.svg', '*.bmp', '*.ico'],
    destination: 'Images',
  },
  {
    name: 'Videos',
    patterns: ['*.mp4', '*.mov', '*.avi', '*.mkv', '*.wmv', '*.flv', '*.webm'],
    destination: 'Videos',
  },
  {
    name: 'Audio',
    patterns: ['*.mp3', '*.wav', '*.flac', '*.m4a', '*.aac', '*.ogg'],
    destination: 'Audio',
  },
  {
    name: 'Documents',
    patterns: ['*.pdf', '*.doc', '*.docx', '*.xls', '*.xlsx', '*.ppt', '*.pptx', '*.txt', '*.md', '*.csv'],
    destination: 'Documents',
  },
  {
    name: 'Code',
    patterns: ['*.js', '*.ts', '*.tsx', '*.jsx', '*.py', '*.rs', '*.go', '*.java', '*.cpp', '*.c', '*.h', '*.cs'],
    destination: 'Code',
  },
  {
    name: 'Archives',
    patterns: ['*.zip', '*.tar', '*.gz', '*.rar', '*.7z', '*.bz2'],
    destination: 'Archives',
  },
];

export interface RulesState {
  rules: Rule[];
  rulesLoading: boolean;
  setRules: (rules: Rule[]) => void;
  saveRules: (rules: Rule[]) => Promise<void>;
  organizeFolder: (path: string) => Promise<OrganizeResult>;
  previewOrganize: (path: string) => Promise<OrganizeResult>;
}

export function useRules(): RulesState {
  const [rules, setRulesState] = useState<Rule[]>(DEFAULT_RULES);
  const [rulesLoading, setRulesLoading] = useState(true);

  useEffect(() => {
    invoke<Rule[]>('load_rules')
      .then((loaded) => {
        setRulesState(loaded.length > 0 ? loaded : DEFAULT_RULES);
      })
      .catch(() => {
        setRulesState(DEFAULT_RULES);
      })
      .finally(() => setRulesLoading(false));
  }, []);

  const setRules = useCallback((r: Rule[]) => {
    setRulesState(r);
  }, []);

  const saveRules = useCallback(async (r: Rule[]) => {
    await invoke('save_rules', { rules: r });
    setRulesState(r);
  }, []);

  const organizeFolder = useCallback(
    async (path: string): Promise<OrganizeResult> => {
      return invoke<OrganizeResult>('organize_folder', { path, rules });
    },
    [rules],
  );

  // Preview: call organize_folder but on a dry-run basis via client-side simulation
  // We read the directory client-side and match patterns without actually moving
  const previewOrganize = useCallback(
    async (path: string): Promise<OrganizeResult> => {
      const { invoke: inv } = await import('@tauri-apps/api/core');
      const entries = await inv<import('../types').FileEntry[]>('get_dir_contents', { path });
      const moved: import('../types').MovedFile[] = [];
      const errors: string[] = [];

      for (const entry of entries) {
        if (entry.is_dir) continue;
        const name = entry.name.toLowerCase();
        const matched = rules.find((rule) =>
          rule.patterns.some((pat) => {
            // Simple glob: only support * wildcard
            const regex = new RegExp(
              '^' + pat.toLowerCase().replace(/\./g, '\\.').replace(/\*/g, '.*') + '$',
            );
            return regex.test(name);
          }),
        );
        if (matched) {
          moved.push({
            from: entry.path,
            to: path.replace(/[\\/]+$/, '') + '/' + matched.destination + '/' + entry.name,
          });
        }
      }

      return { moved, errors };
    },
    [rules],
  );

  return { rules, rulesLoading, setRules, saveRules, organizeFolder, previewOrganize };
}
