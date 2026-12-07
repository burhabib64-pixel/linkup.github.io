export type VideoCategory =
  | 'Tutorials'
  | 'Design'
  | 'Engineering'
  | 'Nature'
  | 'Audio'
  | 'Community';

export type AppCategory = 'Apps' | 'Games' | 'Tools' | 'Open Source';

export type HostProvider =
  | 'Terabox'
  | 'GitHub Releases'
  | 'Direct Mirror'
  | 'IPFS'
  | 'SourceForge';

export type ModerationStatus = 'approved' | 'under_review' | 'quarantined';

export type ViolationCategory =
  | 'illegal'
  | 'explicit'
  | 'violence'
  | 'copyright'
  | 'malware'
  | 'misleading';

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  creator: string;
  category: VideoCategory;
  duration: string;
  views: number;
  likes: number;
  thumbnailUrl: string;
  videoUrl: string;
  createdAt: string;
  moderationStatus: ModerationStatus;
  moderationEngine: string;
  moderationSummary: string;
  reportCount: number;
}

export interface AppListing {
  id: string;
  name: string;
  summary: string;
  description: string;
  developer: string;
  category: AppCategory;
  platform: string;
  version: string;
  hostProvider: HostProvider;
  externalUrl: string;
  teraboxShareId?: string;
  extractCode?: string;
  sha256?: string;
  fileSize: string;
  downloads: number;
  bannerUrl?: string;
  createdAt: string;
  moderationStatus: ModerationStatus;
  moderationEngine: string;
  moderationSummary: string;
  reportCount: number;
}

export interface ModerationReport {
  id: string;
  targetType: 'video' | 'app';
  targetId: string;
  targetTitle: string;
  category: ViolationCategory;
  details: string;
  severity: 'critical' | 'high' | 'medium';
  status: 'open' | 'quarantined' | 'dismissed';
  automatedAction: string;
  createdAt: string;
}

export interface ModerationLogEntry {
  id: string;
  action: 'approved' | 'blocked' | 'quarantined' | 'restored' | 'reported';
  targetType: 'video' | 'app' | 'report';
  targetTitle: string;
  reason: string;
  engine: string;
  timestamp: string;
}

export interface CatalogPayload {
  videos: VideoItem[];
  apps: AppListing[];
  reports: ModerationReport[];
  moderationLogs: ModerationLogEntry[];
}
