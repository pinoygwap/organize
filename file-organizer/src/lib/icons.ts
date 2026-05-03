const EXT_ICONS: Record<string, string> = {
  // Images
  png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', webp: '🖼️',
  svg: '🖼️', bmp: '🖼️', ico: '🖼️', tiff: '🖼️', heic: '🖼️',
  // Video
  mp4: '🎬', mov: '🎬', avi: '🎬', mkv: '🎬', wmv: '🎬',
  flv: '🎬', webm: '🎬', m4v: '🎬',
  // Audio
  mp3: '🎵', wav: '🎵', flac: '🎵', m4a: '🎵', aac: '🎵',
  ogg: '🎵', wma: '🎵',
  // Documents
  pdf: '📄', doc: '📝', docx: '📝', txt: '📄', md: '📄',
  xls: '📊', xlsx: '📊', csv: '📊', ppt: '📊', pptx: '📊',
  // Code
  js: '💻', ts: '💻', tsx: '💻', jsx: '💻', py: '💻',
  rs: '💻', go: '💻', java: '💻', cpp: '💻', c: '💻',
  h: '💻', cs: '💻', rb: '💻', php: '💻', sh: '💻',
  // Archives
  zip: '🗜️', tar: '🗜️', gz: '🗜️', rar: '🗜️',
  '7z': '🗜️', bz2: '🗜️',
  // Executables
  exe: '⚙️', msi: '⚙️', dmg: '⚙️', app: '⚙️', deb: '⚙️',
  // Shortcuts
  lnk: '🔗', url: '🔗',
};

export function iconForFile(ext: string): string {
  return EXT_ICONS[ext.toLowerCase()] ?? '📄';
}

export function iconForEntry(is_dir: boolean, ext: string): string {
  return is_dir ? '📁' : iconForFile(ext);
}

export function formatSize(bytes: number): string {
  if (bytes === 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const val = bytes / Math.pow(1024, i);
  return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(ms: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/** Split a path into breadcrumb segments [{label, path}] */
export function breadcrumbs(path: string): { label: string; path: string }[] {
  // Normalise separators
  const normalised = path.replace(/\\/g, '/');
  const parts = normalised.split('/').filter(Boolean);
  const crumbs: { label: string; path: string }[] = [];

  // Detect Windows drive e.g. "C:" — reconstruct path with backslash
  const isWindows = /^[A-Za-z]:/.test(path);

  let accumulated = '';
  for (let i = 0; i < parts.length; i++) {
    if (i === 0 && isWindows) {
      accumulated = parts[0] + '\\';
      crumbs.push({ label: parts[0], path: accumulated });
    } else {
      accumulated = accumulated
        ? (isWindows ? accumulated + parts[i] + '\\' : accumulated + '/' + parts[i])
        : '/' + parts[i];
      crumbs.push({ label: parts[i], path: accumulated });
    }
  }
  return crumbs;
}

export function parentPath(path: string): string {
  const normalised = path.replace(/\\/g, '/').replace(/\/$/, '');
  const idx = normalised.lastIndexOf('/');
  if (idx <= 0) return '/';
  const parent = normalised.slice(0, idx);
  // Re-add trailing slash for Windows drive roots like "C:"
  if (/^[A-Za-z]:$/.test(parent)) return parent + '\\';
  return parent;
}
