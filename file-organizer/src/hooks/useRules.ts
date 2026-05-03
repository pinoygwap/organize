import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useState } from 'react';
import type { OrganizeResult, Rule } from '../types';

const DEFAULT_RULES: Rule[] = [
  {
    name: 'Images',
    patterns: ['*.jpg', '*.jpeg', '*.png', '*.gif', '*.webp', '*.svg', '*.bmp', '*.ico', '*.xcf'],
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
    patterns: ['*.js', '*.ts', '*.tsx', '*.jsx', '*.py', '*.rs', '*.go', '*.java', '*.cpp', '*.c', '*.h', '*.cs', '*.html', '*.css', '*.json', '*.db', '*.sql', '.gitignore', '*.env'],
    destination: 'Code',
  },
  {
    name: 'Archives',
    patterns: ['*.zip', '*.tar', '*.gz', '*.rar', '*.7z', '*.bz2'],
    destination: 'Archives',
  },
  {
    // Catches common productivity/utility apps by keyword — runs BEFORE Games so
    // things like "Opera Browser.lnk" or "Zoom Workplace.lnk" don't get misclassified.
    name: 'Applications',
    patterns: [
      // Substring keywords — distinctive enough not to appear in game titles
      'regex:(?i)^.*(Browser|Workplace|Updater|Messenger|Antivirus|Installer|Firewall|VPN|Reader|Suite|Office|Driver|Service|Client|Setup|Compass|Storm|Charm|Community|Database|Manager|Monitor|Dashboard|Workspace|Platform|Terminal|Editor|Viewer|Convert|Downloader|Recorder|Scanner|Cleaner|Backup|Sync|Player|Codec|Runtime|Framework|Toolbox|Design|Photo|Builder|Maker|Creator|Page|Optimizer|Shortcut).*\\.(exe|lnk|url)$',
      // Short keywords — need word boundaries to avoid substring false-positives
      'regex:(?i)^.*\\b(IDE|SDK)\\b.*\\.(exe|lnk|url)$',
      // Known single-word apps with no distinguishing keyword
      'regex:(?i)^(Safari|Firefox|Brave|Discord|Slack|Skype|Spotify|Telegram|Signal|Notion|Figma|Postman|Insomnia|Obsidian|Stickies|Grammarly|Canva|Loom)\\.(exe|lnk|url)$',
      'regex:(?i)^Google Play.*\\.(exe|lnk|url)$',
      '*.msi',
    ],
    destination: 'Applications',
  },
  {
    // Multi-word Title Case .exe/.lnk — catches game shortcuts and executables.
    // Allows any characters in the name (colons, numbers, dashes, etc.) as long as
    // the name starts with a capital letter and contains at least one space.
    // Also catches ROM and disc image formats which are unambiguously games.
    name: 'Games',
    patterns: [
      // Multi-word Title Case: "Dying Light.lnk", "It Takes Two.url"
      'regex:^[A-Z][^.]*[ ][^.]+\\.(exe|lnk|url)$',
      // CamelCase single-word: "MrPresident.lnk", "TLauncher.lnk"
      'regex:^[A-Z][a-z]*[A-Z][a-zA-Z0-9]*\\.(exe|lnk|url)$',
      '*.iso',
      '*.rom', '*.gba', '*.nds', '*.n64', '*.z64',
      '*.sfc', '*.nes', '*.gb', '*.gbc',
      '*.nsp', '*.xci',
    ],
    destination: 'Games',
  },
];

export interface RulesState {
  rules: Rule[];
  rulesLoading: boolean;
  setRules: (rules: Rule[]) => void;
  saveRules: (rules: Rule[]) => Promise<void>;
  organizeFolder: (path: string, destRoot?: string) => Promise<OrganizeResult>;
  previewOrganize: (path: string, destRoot?: string) => Promise<OrganizeResult>;
}

export function useRules(): RulesState {
  const [rules, setRulesState] = useState<Rule[]>(DEFAULT_RULES);
  const [rulesLoading, setRulesLoading] = useState(true);

  useEffect(() => {
    invoke<Rule[]>('load_rules')
      .then((loaded) => {
        if (loaded.length === 0) {
          setRulesState(DEFAULT_RULES);
          return;
        }
        // Merge: append any DEFAULT_RULES not present in loaded (by name),
        // preserving order so Applications stays before Games.
        const merged = [...loaded];
        for (const def of DEFAULT_RULES) {
          if (!merged.some((r) => r.name === def.name)) {
            merged.push(def);
          }
        }
        setRulesState(merged);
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
    async (path: string, destRoot?: string): Promise<OrganizeResult> => {
      return invoke<OrganizeResult>('organize_folder', { path, destRoot: destRoot ?? null, rules });
    },
    [rules],
  );

  // Preview: call organize_folder but on a dry-run basis via client-side simulation
  // We read the directory client-side and match patterns without actually moving
  const previewOrganize = useCallback(
    async (path: string, destRoot?: string): Promise<OrganizeResult> => {
      const { invoke: inv } = await import('@tauri-apps/api/core');
      const entries = await inv<import('../types').FileEntry[]>('get_dir_contents', { path });
      const moved: import('../types').MovedFile[] = [];
      const errors: string[] = [];
      const base = destRoot ?? path;

      for (const entry of entries) {
        if (entry.is_dir) continue;
        const name = entry.name.toLowerCase();
        const matched = rules.find((rule) =>
          rule.patterns.some((pat) => {
            if (pat.startsWith('regex:')) {
              // Handle (?i) inline flag (Rust syntax) — convert to JS RegExp 'i' flag
              try {
                let rawPat = pat.slice(6);
                let flags = '';
                if (rawPat.startsWith('(?i)')) {
                  flags = 'i';
                  rawPat = rawPat.slice(4);
                }
                return new RegExp(rawPat, flags).test(entry.name);
              } catch {
                return false;
              }
            }
            // Simple glob: only support * wildcard (case-insensitive)
            const regex = new RegExp(
              '^' + pat.toLowerCase().replace(/\./g, '\\.').replace(/\*/g, '.*') + '$',
            );
            return regex.test(name);
          }),
        );
        if (matched) {
          moved.push({
            from: entry.path,
            to: base.replace(/[\\/]+$/, '') + '/' + matched.destination + '/' + entry.name,
          });
        }
      }

      return { moved, errors };
    },
    [rules],
  );

  return { rules, rulesLoading, setRules, saveRules, organizeFolder, previewOrganize };
}
