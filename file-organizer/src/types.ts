export interface FileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
  modified: number; // ms since epoch
  extension: string;
}

export interface SpecialDirs {
  home: string;
  desktop: string;
  public_desktop: string;
  documents: string;
  downloads: string;
  pictures: string;
}

export interface DiskInfo {
  total: number;
  free: number;
}

export interface Rule {
  name: string;
  patterns: string[]; // glob patterns e.g. ["*.jpg", "*.png"]
  destination: string; // subfolder name
}

export interface MovedFile {
  from: string;
  to: string;
}

export interface OrganizeResult {
  moved: MovedFile[];
  errors: string[];
}

export type ViewMode = 'grid' | 'list';
export type SortBy = 'name' | 'size' | 'modified' | 'kind';
export type SortDir = 'asc' | 'desc';
