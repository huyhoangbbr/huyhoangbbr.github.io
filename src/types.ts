import { Timestamp } from 'firebase/firestore';

export type ItemCategory =
  | 'Games'
  | 'Tools & CLI'
  | 'UI Kits'
  | 'Templates'
  | 'Scripts'
  | 'Audio & Assets';

export type ForumCategory =
  | 'Help & Support'
  | 'Show & Tell'
  | 'Requests'
  | 'Releases';

export type LicenseType =
  | 'MIT'
  | 'Apache-2.0'
  | 'CC-BY-4.0'
  | 'Freeware'
  | 'Custom';

export type AccentColor = 'teal' | 'gold' | 'slate' | 'indigo' | 'emerald';

export type ThreadStatus = 'open' | 'resolved' | 'locked';

export const ITEM_CATEGORIES: ItemCategory[] = [
  'Games',
  'Tools & CLI',
  'UI Kits',
  'Templates',
  'Scripts',
  'Audio & Assets',
];

export const FORUM_CATEGORIES: ForumCategory[] = [
  'Help & Support',
  'Show & Tell',
  'Requests',
  'Releases',
];

export const LICENSE_TYPES: LicenseType[] = [
  'MIT',
  'Apache-2.0',
  'CC-BY-4.0',
  'Freeware',
  'Custom',
];

export const ACCENT_COLORS: AccentColor[] = [
  'teal',
  'gold',
  'slate',
  'indigo',
  'emerald',
];

/**
 * Exact field validation constants mirrored verbatim from firebase-blueprint.json.
 */
export const FIELD_LIMITS = {
  id: { minLength: 1, maxLength: 128, pattern: /^[a-zA-Z0-9_-]+$/ },
  displayName: { minLength: 1, maxLength: 80 },
  bio: { maxLength: 280 },
  item: {
    title: { minLength: 3, maxLength: 100 },
    summary: { minLength: 10, maxLength: 240 },
    description: { minLength: 10, maxLength: 4000 },
    version: { minLength: 1, maxLength: 24, pattern: /^[a-zA-Z0-9._-]+$/ },
    fileName: { minLength: 1, maxLength: 120, pattern: /^[a-zA-Z0-9._-]+$/ },
    fileSizeLabel: { minLength: 2, maxLength: 24 },
    packageContent: { minLength: 1, maxLength: 20000 },
    externalUrl: { maxLength: 500, pattern: /^https:\/\/.*/ },
    checksum: { minLength: 8, maxLength: 64, pattern: /^[a-fA-F0-9]+$/ },
  },
  comment: {
    body: { minLength: 2, maxLength: 1500 },
  },
  thread: {
    title: { minLength: 4, maxLength: 140 },
    body: { minLength: 10, maxLength: 8000 },
  },
  reply: {
    body: { minLength: 2, maxLength: 4000 },
  },
} as const;

export interface DownloadItem {
  id: string;
  title: string;
  summary: string;
  description: string;
  category: ItemCategory;
  version: string;
  fileName: string;
  fileSizeLabel: string;
  license: LicenseType;
  packageContent: string;
  externalUrl: string;
  checksum: string;
  accentColor: AccentColor;
  visibility: 'public';
  authorId: string;
  authorName: string;
  downloadCount: number;
  upvoteCount: number;
  commentCount: number;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
  isStarterPreview?: boolean;
}

export interface ItemComment {
  id: string;
  itemId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
}

export interface ForumThread {
  id: string;
  title: string;
  body: string;
  category: ForumCategory;
  status: ThreadStatus;
  visibility: 'public';
  linkedItemId: string;
  linkedItemTitle: string;
  authorId: string;
  authorName: string;
  upvoteCount: number;
  replyCount: number;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
  isStarterPreview?: boolean;
}

export interface ForumReply {
  id: string;
  threadId: string;
  authorId: string;
  authorName: string;
  body: string;
  isAcceptedAnswer: boolean;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
}

export interface UserBookmark {
  id: string;
  uid: string;
  targetType: 'item' | 'thread';
  targetId: string;
  targetTitle: string;
  createdAt: Timestamp | Date;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  bio: string;
  role: 'member' | 'admin';
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
}
