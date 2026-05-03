use regex::Regex;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::time::UNIX_EPOCH;
use sysinfo::Disks;
use tauri::Manager;

// ── Shared structs ────────────────────────────────────────────────────────────

#[derive(Serialize, Clone)]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub modified: u64, // ms since epoch
    pub extension: String,
}

#[derive(Serialize)]
pub struct SpecialDirs {
    pub home: String,
    pub desktop: String,
    pub public_desktop: String,
    pub documents: String,
    pub downloads: String,
    pub pictures: String,
}

#[derive(Serialize)]
pub struct DiskInfo {
    pub total: u64,
    pub free: u64,
}

#[derive(Serialize, Deserialize, Clone)]
pub struct Rule {
    pub name: String,
    pub patterns: Vec<String>,
    pub destination: String,
}

#[derive(Serialize)]
pub struct MovedFile {
    pub from: String,
    pub to: String,
}

#[derive(Serialize)]
pub struct OrganizeResult {
    pub moved: Vec<MovedFile>,
    pub errors: Vec<String>,
}

// ── File Manager commands ─────────────────────────────────────────────────────

#[tauri::command]
pub fn get_dir_contents(path: String) -> Result<Vec<FileEntry>, String> {
    let entries = fs::read_dir(&path).map_err(|e| e.to_string())?;
    let mut result = Vec::new();

    for entry in entries.flatten() {
        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let name = entry.file_name().to_string_lossy().to_string();
        let full_path = entry.path().to_string_lossy().to_string();
        let is_dir = meta.is_dir();
        let size = if is_dir { 0 } else { meta.len() };
        let modified = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        let extension = if is_dir {
            String::new()
        } else {
            Path::new(&name)
                .extension()
                .map(|e| e.to_string_lossy().to_string())
                .unwrap_or_default()
        };

        result.push(FileEntry {
            name,
            path: full_path,
            is_dir,
            size,
            modified,
            extension,
        });
    }

    Ok(result)
}

#[tauri::command]
pub fn get_home_dir() -> String {
    dirs_home()
}

#[tauri::command]
pub fn get_special_dirs() -> SpecialDirs {
    let home = dirs_home();
    // Public desktop: on Windows %PUBLIC%\Desktop, fallback to C:\Users\Public\Desktop
    let public_desktop = std::env::var("PUBLIC")
        .map(|p| join(&p, "Desktop"))
        .unwrap_or_else(|_| "C:\\Users\\Public\\Desktop".to_string());
    SpecialDirs {
        desktop: join(&home, "Desktop"),
        public_desktop,
        documents: join(&home, "Documents"),
        downloads: join(&home, "Downloads"),
        pictures: join(&home, "Pictures"),
        home,
    }
}

#[tauri::command]
pub fn rename_item(old_path: String, new_path: String) -> Result<(), String> {
    fs::rename(&old_path, &new_path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_item(path: String) -> Result<(), String> {
    trash::delete(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_folder(path: String) -> Result<(), String> {
    fs::create_dir_all(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_disk_info(path: String) -> DiskInfo {
    let disks = Disks::new_with_refreshed_list();
    // Find the disk whose mount point is a prefix of the requested path
    let p = Path::new(&path);
    let best = disks
        .list()
        .iter()
        .filter(|d| p.starts_with(d.mount_point()))
        .max_by_key(|d| d.mount_point().as_os_str().len());

    match best {
        Some(d) => DiskInfo {
            total: d.total_space(),
            free: d.available_space(),
        },
        None => DiskInfo { total: 0, free: 0 },
    }
}

#[tauri::command]
pub fn copy_item(src: String, dest: String) -> Result<(), String> {
    let src_path = Path::new(&src);
    if src_path.is_dir() {
        copy_dir_recursive(src_path, Path::new(&dest))
    } else {
        // Ensure parent exists
        if let Some(parent) = Path::new(&dest).parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::copy(&src, &dest).map(|_| ()).map_err(|e| e.to_string())
    }
}

fn copy_dir_recursive(src: &Path, dest: &Path) -> Result<(), String> {
    fs::create_dir_all(dest).map_err(|e| e.to_string())?;
    for entry in fs::read_dir(src).map_err(|e| e.to_string())?.flatten() {
        let dest_child = dest.join(entry.file_name());
        if entry.path().is_dir() {
            copy_dir_recursive(&entry.path(), &dest_child)?;
        } else {
            fs::copy(entry.path(), &dest_child)
                .map(|_| ())
                .map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn move_item(src: String, dest: String) -> Result<(), String> {
    // Try atomic rename first; fall back to copy+delete across volumes
    if fs::rename(&src, &dest).is_ok() {
        return Ok(());
    }
    copy_item(src.clone(), dest)?;
    let src_path = Path::new(&src);
    if src_path.is_dir() {
        fs::remove_dir_all(&src).map_err(|e| e.to_string())
    } else {
        fs::remove_file(&src).map_err(|e| e.to_string())
    }
}

// ── Organizer commands ────────────────────────────────────────────────────────

fn rules_path(app: &tauri::AppHandle) -> std::path::PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| std::path::PathBuf::from("."))
        .join("rules.json")
}

fn default_rules() -> Vec<Rule> {
    vec![
        Rule {
            name: "Images".into(),
            patterns: vec!["*.jpg".into(), "*.jpeg".into(), "*.png".into(), "*.gif".into(), "*.webp".into(), "*.svg".into(), "*.bmp".into(), "*.ico".into(), "*.xcf".into()],
            destination: "Images".into(),
        },
        Rule {
            name: "Videos".into(),
            patterns: vec!["*.mp4".into(), "*.mov".into(), "*.avi".into(), "*.mkv".into(), "*.wmv".into(), "*.flv".into(), "*.webm".into()],
            destination: "Videos".into(),
        },
        Rule {
            name: "Audio".into(),
            patterns: vec!["*.mp3".into(), "*.wav".into(), "*.flac".into(), "*.m4a".into(), "*.aac".into(), "*.ogg".into()],
            destination: "Audio".into(),
        },
        Rule {
            name: "Documents".into(),
            patterns: vec!["*.pdf".into(), "*.doc".into(), "*.docx".into(), "*.xls".into(), "*.xlsx".into(), "*.ppt".into(), "*.pptx".into(), "*.txt".into(), "*.md".into(), "*.csv".into()],
            destination: "Documents".into(),
        },
        Rule {
            name: "Code".into(),
            patterns: vec!["*.js".into(), "*.ts".into(), "*.tsx".into(), "*.jsx".into(), "*.py".into(), "*.rs".into(), "*.go".into(), "*.java".into(), "*.cpp".into(), "*.c".into(), "*.h".into(), "*.cs".into(), "*.html".into(), "*.css".into(), "*.json".into(), "*.db".into(), "*.sql".into(), ".gitignore".into(), "*.env".into()],
            destination: "Code".into(),
        },
        Rule {
            name: "Archives".into(),
            patterns: vec!["*.zip".into(), "*.tar".into(), "*.gz".into(), "*.rar".into(), "*.7z".into(), "*.bz2".into()],
            destination: "Archives".into(),
        },
        Rule {
            // Catches common productivity/utility apps by keyword — runs BEFORE Games.
            name: "Applications".into(),
            patterns: vec![
                // Substring keywords
                "regex:(?i)^.*(Browser|Workplace|Updater|Messenger|Antivirus|Installer|Firewall|VPN|Reader|Suite|Office|Driver|Service|Client|Setup|Compass|Storm|Charm|Community|Database|Manager|Monitor|Dashboard|Workspace|Platform|Terminal|Editor|Viewer|Convert|Downloader|Recorder|Scanner|Cleaner|Backup|Sync|Player|Codec|Runtime|Framework|Toolbox|Design|Photo|Builder|Maker|Creator|Page|Optimizer|Shortcut).*\\.(exe|lnk|url)$".into(),
                // Short keywords needing word boundaries
                "regex:(?i)^.*\\b(IDE|SDK)\\b.*\\.(exe|lnk|url)$".into(),
                // Known single-word apps
                "regex:(?i)^(Safari|Firefox|Brave|Discord|Slack|Skype|Spotify|Telegram|Signal|Notion|Figma|Postman|Insomnia|Obsidian|Stickies|Grammarly|Canva|Loom)\\.(exe|lnk|url)$".into(),
                "regex:(?i)^Google Play.*\\.(exe|lnk|url)$".into(),
                "*.msi".into(),
            ],
            destination: "Applications".into(),
        },
        Rule {
            // Multi-word Title Case .exe/.lnk — starts with capital, has at least one space.
            // Also catches unambiguous game formats (ROMs, disc images).
            name: "Games".into(),
            patterns: vec![
                // Multi-word Title Case
                "regex:^[A-Z][^.]*[ ][^.]+\\.(exe|lnk|url)$".into(),
                // CamelCase single-word: MrPresident, TLauncher
                "regex:^[A-Z][a-z]*[A-Z][a-zA-Z0-9]*\\.(exe|lnk|url)$".into(),
                "*.iso".into(),
                "*.rom".into(), "*.gba".into(), "*.nds".into(), "*.n64".into(), "*.z64".into(),
                "*.sfc".into(), "*.nes".into(), "*.gb".into(), "*.gbc".into(),
                "*.nsp".into(), "*.xci".into(),
            ],
            destination: "Games".into(),
        },
    ]
}

#[tauri::command]
pub fn load_rules(app: tauri::AppHandle) -> Vec<Rule> {
    let path = rules_path(&app);
    let defaults = default_rules();
    if let Ok(data) = fs::read_to_string(&path) {
        if let Ok(mut rules) = serde_json::from_str::<Vec<Rule>>(&data) {
            // Append any default rules that don't exist yet (e.g. newly added Games rule)
            for default in &defaults {
                if !rules.iter().any(|r| r.name == default.name) {
                    rules.push(default.clone());
                }
            }
            return rules;
        }
    }
    defaults
}

#[tauri::command]
pub fn save_rules(app: tauri::AppHandle, rules: Vec<Rule>) -> Result<(), String> {
    let path = rules_path(&app);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(&rules).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn organize_folder(path: String, dest_root: Option<String>, rules: Vec<Rule>) -> OrganizeResult {
    let mut moved: Vec<MovedFile> = Vec::new();
    let mut errors: Vec<String> = Vec::new();

    // Use explicit dest_root if provided, otherwise create subfolders inside source dir
    let dest_base = dest_root.as_deref().unwrap_or(&path);

    let dir = match fs::read_dir(&path) {
        Ok(d) => d,
        Err(e) => {
            errors.push(e.to_string());
            return OrganizeResult { moved, errors };
        }
    };

    for entry in dir.flatten() {
        let entry_path = entry.path();
        if entry_path.is_dir() {
            continue; // only move files, not directories
        }

        let file_name = entry.file_name().to_string_lossy().to_string();

        // Find first matching rule
        let matched_dest = rules.iter().find_map(|rule| {
            for pattern in &rule.patterns {
                let matches = if let Some(re_str) = pattern.strip_prefix("regex:") {
                    // Case-sensitive regex match against the original filename
                    Regex::new(re_str).map(|re| re.is_match(&file_name)).unwrap_or(false)
                } else {
                    // Glob match (case-insensitive)
                    glob::Pattern::new(&pattern.to_lowercase())
                        .map(|g| g.matches(&file_name.to_lowercase()))
                        .unwrap_or(false)
                };
                if matches {
                    return Some(rule.destination.clone());
                }
            }
            None
        });

        if let Some(dest_folder) = matched_dest {
            let dest_dir = Path::new(dest_base).join(&dest_folder);
            if let Err(e) = fs::create_dir_all(&dest_dir) {
                errors.push(format!("Cannot create {}: {}", dest_folder, e));
                continue;
            }
            let dest_path = dest_dir.join(&file_name);
            if dest_path.exists() {
                errors.push(format!("{} already exists in {}", file_name, dest_folder));
                continue;
            }
            match fs::rename(&entry_path, &dest_path) {
                Ok(()) => moved.push(MovedFile {
                    from: entry_path.to_string_lossy().to_string(),
                    to: dest_path.to_string_lossy().to_string(),
                }),
                Err(e) => errors.push(format!("Failed to move {}: {}", file_name, e)),
            }
        }
    }

    OrganizeResult { moved, errors }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

fn dirs_home() -> String {
    // Use env vars — works on Windows, macOS, Linux without extra deps
    std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .unwrap_or_else(|_| ".".to_string())
}

fn join(base: &str, segment: &str) -> String {
    Path::new(base)
        .join(segment)
        .to_string_lossy()
        .to_string()
}
