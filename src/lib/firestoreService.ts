import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  AccentColor,
  DownloadItem,
  FIELD_LIMITS,
  ForumCategory,
  ForumReply,
  ForumThread,
  ItemCategory,
  ItemComment,
  LicenseType,
  ThreadStatus,
  UserBookmark,
} from '../types';
import {
  computeSha256Hex,
  deleteUploadedServerFile,
  formatByteSizeLabel,
  formatExactByteSize,
  sanitizeFileName,
  sanitizeIdentifier,
  StoredFileRecord,
  UploadedBlobPackage,
  uploadPackageToServer,
} from './downloadHelper';
import { handleFirestoreError, OperationType } from './firestoreError';
import { STARTER_ITEMS, STARTER_THREADS } from './starterData';

function toMillis(ts: Timestamp | Date | undefined): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  return 0;
}

export async function fetchPublicItems(): Promise<DownloadItem[]> {
  const path = 'items';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(60)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as DownloadItem);
    list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPublicThreads(): Promise<ForumThread[]> {
  const path = 'threads';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(60)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as ForumThread);
    list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchItemComments(itemId: string): Promise<ItemComment[]> {
  const path = `items/${itemId}/comments`;
  try {
    const q = query(
      collection(db, path),
      where('itemId', '==', itemId),
      limit(50)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as ItemComment);
    list.sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchThreadReplies(threadId: string): Promise<ForumReply[]> {
  const path = `threads/${threadId}/replies`;
  try {
    const q = query(
      collection(db, path),
      where('threadId', '==', threadId),
      limit(50)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as ForumReply);
    list.sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchUserBookmarks(uid: string): Promise<UserBookmark[]> {
  const path = `users/${uid}/bookmarks`;
  try {
    const q = query(collection(db, path), limit(60));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<UserBookmark, 'id'>),
    }));
    list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function checkItemUpvoted(
  itemId: string,
  uid: string
): Promise<boolean> {
  const path = `items/${itemId}/upvotes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'items', itemId, 'upvotes', uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function checkThreadUpvoted(
  threadId: string,
  uid: string
): Promise<boolean> {
  const path = `threads/${threadId}/upvotes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'threads', threadId, 'upvotes', uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export interface CreateItemInput {
  title: string;
  summary: string;
  description: string;
  category: ItemCategory;
  version: string;
  fileName: string;
  license: LicenseType;
  packageContent: string;
  externalUrl: string;
  accentColor: AccentColor;
  authorId: string;
  authorName: string;
  uploadedPackage?: UploadedBlobPackage | null;
  idToken?: string;
  onUploadProgress?: (percent: number) => void;
}

export async function createDownloadItem(
  input: CreateItemInput
): Promise<DownloadItem> {
  const id = sanitizeIdentifier('item', input.title);
  const cleanTitle = input.title.trim().slice(0, FIELD_LIMITS.item.title.maxLength);
  const cleanSummary = input.summary
    .trim()
    .slice(0, FIELD_LIMITS.item.summary.maxLength);
  const cleanDescription = input.description
    .trim()
    .slice(0, FIELD_LIMITS.item.description.maxLength);
  const cleanVersion = input.version
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .slice(0, FIELD_LIMITS.item.version.maxLength);
  const rawFileName = input.uploadedPackage?.fileName || input.fileName;
  const cleanFileName = sanitizeFileName(rawFileName);

  const previewSource = input.uploadedPackage
    ? input.uploadedPackage.previewText
    : input.packageContent;

  const cleanPackage = previewSource
    .trim()
    .slice(0, FIELD_LIMITS.item.packageContent.maxLength);
  const cleanAuthor = input.authorName
    .trim()
    .slice(0, FIELD_LIMITS.displayName.maxLength);

  if (cleanTitle.length < FIELD_LIMITS.item.title.minLength) {
    throw new Error('Item title must be at least 3 characters.');
  }
  if (cleanSummary.length < FIELD_LIMITS.item.summary.minLength) {
    throw new Error('Summary must be at least 10 characters.');
  }
  if (cleanDescription.length < FIELD_LIMITS.item.description.minLength) {
    throw new Error('Description must be at least 10 characters.');
  }
  if (!FIELD_LIMITS.item.version.pattern.test(cleanVersion)) {
    throw new Error('Version must use letters, numbers, dots, or hyphens.');
  }
  if (!FIELD_LIMITS.item.fileName.pattern.test(cleanFileName)) {
    throw new Error('File name must use letters, numbers, dots, or hyphens.');
  }
  if (cleanPackage.length < 1) {
    throw new Error('Upload a file or folder, or enter package contents.');
  }

  let cleanExternalUrl = input.externalUrl.trim().startsWith('https://')
    ? input.externalUrl.trim().slice(0, FIELD_LIMITS.item.externalUrl.maxLength)
    : '';
  let checksum = await computeSha256Hex(cleanPackage);
  let fileSizeLabel = formatByteSizeLabel(cleanPackage);

  if (input.uploadedPackage) {
    if (!input.idToken) {
      throw new Error('Authentication token missing for file upload.');
    }
    const uploadRes = await uploadPackageToServer(
      {
        ...input.uploadedPackage,
        fileName: cleanFileName,
      },
      input.idToken,
      input.onUploadProgress
    );
    cleanExternalUrl = uploadRes.downloadUrl;
    checksum = uploadRes.checksum;
    fileSizeLabel = formatExactByteSize(uploadRes.byteSize);
  }

  const path = `items/${id}`;
  const payload = {
    id,
    title: cleanTitle,
    summary: cleanSummary,
    description: cleanDescription,
    category: input.category,
    version: cleanVersion,
    fileName: cleanFileName,
    fileSizeLabel,
    license: input.license,
    packageContent: cleanPackage,
    externalUrl: cleanExternalUrl,
    checksum,
    accentColor: input.accentColor,
    visibility: 'public' as const,
    authorId: input.authorId,
    authorName: cleanAuthor || 'Member',
    downloadCount: 0,
    upvoteCount: 0,
    commentCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'items', id), payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchItemFile(
  itemId: string
): Promise<StoredFileRecord | null> {
  const path = `itemFiles/${itemId}`;
  try {
    const snap = await getDoc(doc(db, 'itemFiles', itemId));
    if (!snap.exists()) return null;
    const data = snap.data() as StoredFileRecord;
    return {
      fileName: data.fileName,
      mimeType: data.mimeType,
      encoding: data.encoding,
      content: data.content,
    };
  } catch {
    return null;
  }
}

export async function recordItemDownload(itemId: string): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await updateDoc(doc(db, 'items', itemId), {
      downloadCount: increment(1),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleItemUpvote(
  itemId: string,
  uid: string
): Promise<boolean> {
  const upvoteRef = doc(db, 'items', itemId, 'upvotes', uid);
  const itemRef = doc(db, 'items', itemId);
  const path = `items/${itemId}/upvotes/${uid}`;

  try {
    const existing = await getDoc(upvoteRef);
    const batch = writeBatch(db);
    if (existing.exists()) {
      batch.delete(upvoteRef);
      batch.update(itemRef, { upvoteCount: increment(-1) });
      await batch.commit();
      return false;
    } else {
      batch.set(upvoteRef, {
        uid,
        createdAt: serverTimestamp(),
      });
      batch.update(itemRef, { upvoteCount: increment(1) });
      await batch.commit();
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function addItemComment(
  itemId: string,
  authorId: string,
  authorName: string,
  body: string
): Promise<ItemComment> {
  const cleanBody = body.trim().slice(0, FIELD_LIMITS.comment.body.maxLength);
  if (cleanBody.length < FIELD_LIMITS.comment.body.minLength) {
    throw new Error('Comment must be at least 2 characters.');
  }

  const commentId = sanitizeIdentifier('cmt', authorId.slice(0, 6));
  const commentRef = doc(db, 'items', itemId, 'comments', commentId);
  const itemRef = doc(db, 'items', itemId);
  const path = `items/${itemId}/comments/${commentId}`;

  const payload = {
    id: commentId,
    itemId,
    authorId,
    authorName: authorName.trim().slice(0, FIELD_LIMITS.displayName.maxLength) || 'Member',
    body: cleanBody,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(commentRef, payload);
    batch.update(itemRef, { commentCount: increment(1) });
    await batch.commit();
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteDownloadItem(
  itemId: string,
  externalUrl?: string,
  idToken?: string
): Promise<void> {
  const path = `items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'items', itemId));
    if (externalUrl && externalUrl.startsWith('/api/uploads/') && idToken) {
      await deleteUploadedServerFile(externalUrl, idToken);
    }
    try {
      await deleteDoc(doc(db, 'itemFiles', itemId));
    } catch {
      // Ignore if item had no separate itemFiles document
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface CreateThreadInput {
  title: string;
  body: string;
  category: ForumCategory;
  linkedItemId: string;
  linkedItemTitle: string;
  authorId: string;
  authorName: string;
}

export async function createForumThread(
  input: CreateThreadInput
): Promise<ForumThread> {
  const id = sanitizeIdentifier('thd', input.title);
  const cleanTitle = input.title.trim().slice(0, FIELD_LIMITS.thread.title.maxLength);
  const cleanBody = input.body.trim().slice(0, FIELD_LIMITS.thread.body.maxLength);
  const cleanAuthor = input.authorName
    .trim()
    .slice(0, FIELD_LIMITS.displayName.maxLength);

  if (cleanTitle.length < FIELD_LIMITS.thread.title.minLength) {
    throw new Error('Thread title must be at least 4 characters.');
  }
  if (cleanBody.length < FIELD_LIMITS.thread.body.minLength) {
    throw new Error('Thread body must be at least 10 characters.');
  }

  const payload = {
    id,
    title: cleanTitle,
    body: cleanBody,
    category: input.category,
    status: 'open' as const,
    visibility: 'public' as const,
    linkedItemId: input.linkedItemId.trim().slice(0, 128),
    linkedItemTitle: input.linkedItemTitle.trim().slice(0, 100),
    authorId: input.authorId,
    authorName: cleanAuthor || 'Member',
    upvoteCount: 0,
    replyCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `threads/${id}`;
  try {
    await setDoc(doc(db, 'threads', id), payload);
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateThreadStatus(
  threadId: string,
  status: ThreadStatus
): Promise<void> {
  const path = `threads/${threadId}`;
  try {
    await updateDoc(doc(db, 'threads', threadId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteForumThread(threadId: string): Promise<void> {
  const path = `threads/${threadId}`;
  try {
    await deleteDoc(doc(db, 'threads', threadId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function toggleThreadUpvote(
  threadId: string,
  uid: string
): Promise<boolean> {
  const upvoteRef = doc(db, 'threads', threadId, 'upvotes', uid);
  const threadRef = doc(db, 'threads', threadId);
  const path = `threads/${threadId}/upvotes/${uid}`;

  try {
    const existing = await getDoc(upvoteRef);
    const batch = writeBatch(db);
    if (existing.exists()) {
      batch.delete(upvoteRef);
      batch.update(threadRef, { upvoteCount: increment(-1) });
      await batch.commit();
      return false;
    } else {
      batch.set(upvoteRef, {
        uid,
        createdAt: serverTimestamp(),
      });
      batch.update(threadRef, { upvoteCount: increment(1) });
      await batch.commit();
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function addThreadReply(
  threadId: string,
  authorId: string,
  authorName: string,
  body: string
): Promise<ForumReply> {
  const cleanBody = body.trim().slice(0, FIELD_LIMITS.reply.body.maxLength);
  if (cleanBody.length < FIELD_LIMITS.reply.body.minLength) {
    throw new Error('Reply must be at least 2 characters.');
  }

  const replyId = sanitizeIdentifier('rep', authorId.slice(0, 6));
  const replyRef = doc(db, 'threads', threadId, 'replies', replyId);
  const threadRef = doc(db, 'threads', threadId);
  const path = `threads/${threadId}/replies/${replyId}`;

  const payload = {
    id: replyId,
    threadId,
    authorId,
    authorName: authorName.trim().slice(0, FIELD_LIMITS.displayName.maxLength) || 'Member',
    body: cleanBody,
    isAcceptedAnswer: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(replyRef, payload);
    batch.update(threadRef, { replyCount: increment(1) });
    await batch.commit();
    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleAcceptedReply(
  threadId: string,
  replyId: string,
  accepted: boolean
): Promise<void> {
  const path = `threads/${threadId}/replies/${replyId}`;
  try {
    await updateDoc(doc(db, 'threads', threadId, 'replies', replyId), {
      isAcceptedAnswer: accepted,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleBookmark(
  uid: string,
  targetType: 'item' | 'thread',
  targetId: string,
  targetTitle: string
): Promise<boolean> {
  const bookmarkId = `${targetType}_${targetId}`.slice(0, 128);
  const bookmarkRef = doc(db, 'users', uid, 'bookmarks', bookmarkId);
  const path = `users/${uid}/bookmarks/${bookmarkId}`;

  try {
    const existing = await getDoc(bookmarkRef);
    if (existing.exists()) {
      await deleteDoc(bookmarkRef);
      return false;
    } else {
      await setDoc(bookmarkRef, {
        uid,
        targetType,
        targetId,
        targetTitle: targetTitle.slice(0, 140),
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function checkStarterSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'starter_seed'));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Seeds starter items + threads once (<= 10 docs total) guarded by meta/starter_seed.
 */
export async function seedStarterCatalog(
  uid: string,
  authorName: string
): Promise<boolean> {
  const sentinelRef = doc(db, 'meta', 'starter_seed');
  try {
    const sentinel = await getDoc(sentinelRef);
    if (sentinel.exists()) {
      return false;
    }

    const batch = writeBatch(db);
    batch.set(sentinelRef, {
      seededBy: uid,
      seededAt: serverTimestamp(),
    });

    const seedItems = STARTER_ITEMS.slice(0, 6);
    for (const item of seedItems) {
      const { isStarterPreview: _, ...rest } = item;
      batch.set(doc(db, 'items', item.id), {
        ...rest,
        authorId: uid,
        authorName: authorName.trim().slice(0, FIELD_LIMITS.displayName.maxLength) || 'Huy Studio',
        downloadCount: 0,
        upvoteCount: 0,
        commentCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const seedThreads = STARTER_THREADS.slice(0, 3);
    for (const thread of seedThreads) {
      const { isStarterPreview: _, ...rest } = thread;
      batch.set(doc(db, 'threads', thread.id), {
        ...rest,
        authorId: uid,
        authorName: authorName.trim().slice(0, FIELD_LIMITS.displayName.maxLength) || 'Huy Studio',
        status: 'open',
        upvoteCount: 0,
        replyCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'meta/starter_seed');
  }
}
