import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import express from 'express';
import type { Request, Response } from 'express';

interface FirebaseAppletConfig {
  apiKey?: string;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface UploadMeta {
  fileId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  checksum: string;
  authorId: string;
  createdAt: string;
}

interface UploadSession {
  fileId: string;
  fileName: string;
  mimeType: string;
  authorId: string;
  bytesReceived: number;
  createdAt: string;
}

const PORT = 3000;
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const BOOTSTRAP_ADMIN_EMAIL = 'jroaimail@gmail.com';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_FILENAME_RE = /^[a-zA-Z0-9._-]{1,120}$/;

function loadFirebaseApiKey(): string {
  try {
    const raw = fs.readFileSync(
      path.resolve(ROOT_DIR, 'firebase-applet-config.json'),
      'utf8'
    );
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    return parsed.apiKey || '';
  } catch {
    return '';
  }
}

const FIREBASE_API_KEY = loadFirebaseApiKey();

async function verifyFirebaseBearerToken(
  authHeader: string | undefined
): Promise<VerifiedUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || !FIREBASE_API_KEY) {
    return null;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        FIREBASE_API_KEY
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) {
      return null;
    }
    const data = (await resp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      return null;
    }
    return {
      uid: user.localId,
      email: user.email || '',
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

function safeDecodeHeader(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return cleaned || 'upload.bin';
}

function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function computeFileSha256(filePath: string): Promise<{ checksum: string; byteSize: number }> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    let byteSize = 0;
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      byteSize += buf.length;
      hash.update(buf);
    });
    stream.on('end', () => {
      resolve({ checksum: hash.digest('hex'), byteSize });
    });
    stream.on('error', reject);
  });
}

async function startServer(): Promise<void> {
  ensureUploadsDir();
  const app = express();
  const jsonParser = express.json({ limit: '32kb' });

  // Chunked upload step 1: initialize upload session (supports unlimited file sizes behind HTTP proxies)
  app.post('/api/uploads/init', jsonParser, async (req: Request, res: Response) => {
    const user = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'Authentication with a verified account is required.' });
      return;
    }

    const body = (req.body || {}) as { fileName?: unknown; mimeType?: unknown };
    const rawName = typeof body.fileName === 'string' ? body.fileName : 'upload.bin';
    const fileName = sanitizeFileName(rawName);
    if (!VALID_FILENAME_RE.test(fileName)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }

    const mimeType =
      typeof body.mimeType === 'string' && body.mimeType.trim().length > 0
        ? body.mimeType.trim().slice(0, 120)
        : 'application/octet-stream';

    const fileId = `upl_${Date.now().toString(36)}_${crypto
      .randomBytes(5)
      .toString('hex')}`;
    const itemDir = path.resolve(UPLOADS_DIR, fileId);
    const targetPath = path.resolve(itemDir, fileName);

    if (
      !itemDir.startsWith(UPLOADS_DIR + path.sep) ||
      !targetPath.startsWith(itemDir + path.sep)
    ) {
      res.status(400).json({ error: 'Invalid storage path.' });
      return;
    }

    fs.mkdirSync(itemDir, { recursive: true });
    fs.writeFileSync(targetPath, Buffer.alloc(0));

    const session: UploadSession = {
      fileId,
      fileName,
      mimeType,
      authorId: user.uid,
      bytesReceived: 0,
      createdAt: new Date().toISOString(),
    };
    fs.writeFileSync(
      path.resolve(itemDir, 'session.json'),
      JSON.stringify(session, null, 2),
      'utf8'
    );

    res.status(201).json({ fileId, fileName, mimeType });
  });

  // Chunked upload step 2: append binary chunk directly to disk
  app.put('/api/uploads/:fileId/chunk', async (req: Request, res: Response) => {
    req.pause();
    const user = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'Authentication with a verified account is required.' });
      return;
    }

    const fileId = String(req.params.fileId || '');
    if (!VALID_ID_RE.test(fileId)) {
      res.status(400).json({ error: 'Invalid upload session ID.' });
      return;
    }

    const itemDir = path.resolve(UPLOADS_DIR, fileId);
    const sessionPath = path.resolve(itemDir, 'session.json');
    if (!itemDir.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(sessionPath)) {
      res.status(404).json({ error: 'Upload session not found.' });
      return;
    }

    let session: UploadSession;
    try {
      session = JSON.parse(fs.readFileSync(sessionPath, 'utf8')) as UploadSession;
    } catch {
      res.status(500).json({ error: 'Corrupt upload session.' });
      return;
    }

    if (session.authorId !== user.uid) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }

    const targetPath = path.resolve(itemDir, session.fileName);
    if (!targetPath.startsWith(itemDir + path.sep)) {
      res.status(400).json({ error: 'Invalid storage path.' });
      return;
    }

    let chunkBytes = 0;
    const appendStream = fs.createWriteStream(targetPath, { flags: 'a' });
    req.on('data', (chunk: Buffer) => {
      chunkBytes += chunk.length;
    });

    try {
      req.resume();
      await pipeline(req, appendStream);
      session.bytesReceived += chunkBytes;
      fs.writeFileSync(sessionPath, JSON.stringify(session, null, 2), 'utf8');
      res.status(200).json({ bytesReceived: session.bytesReceived });
    } catch (err) {
      console.error('Chunk upload failed:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Chunk upload failed.' });
      }
    }
  });

  // Chunked upload step 3: finalize upload and compute SHA-256 checksum
  app.post('/api/uploads/:fileId/complete', async (req: Request, res: Response) => {
    const user = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'Authentication with a verified account is required.' });
      return;
    }

    const fileId = String(req.params.fileId || '');
    if (!VALID_ID_RE.test(fileId)) {
      res.status(400).json({ error: 'Invalid upload session ID.' });
      return;
    }

    const itemDir = path.resolve(UPLOADS_DIR, fileId);
    const sessionPath = path.resolve(itemDir, 'session.json');
    if (!itemDir.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(sessionPath)) {
      res.status(404).json({ error: 'Upload session not found.' });
      return;
    }

    let session: UploadSession;
    try {
      session = JSON.parse(fs.readFileSync(sessionPath, 'utf8')) as UploadSession;
    } catch {
      res.status(500).json({ error: 'Corrupt upload session.' });
      return;
    }

    if (session.authorId !== user.uid) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }

    const targetPath = path.resolve(itemDir, session.fileName);
    if (!targetPath.startsWith(itemDir + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Uploaded file not found.' });
      return;
    }

    try {
      const { checksum, byteSize } = await computeFileSha256(targetPath);
      if (byteSize <= 0) {
        fs.rmSync(itemDir, { recursive: true, force: true });
        res.status(400).json({ error: 'Uploaded file is empty.' });
        return;
      }

      const meta: UploadMeta = {
        fileId: session.fileId,
        fileName: session.fileName,
        mimeType: session.mimeType,
        byteSize,
        checksum,
        authorId: session.authorId,
        createdAt: new Date().toISOString(),
      };

      fs.writeFileSync(
        path.resolve(itemDir, 'meta.json'),
        JSON.stringify(meta, null, 2),
        'utf8'
      );
      fs.rmSync(sessionPath, { force: true });

      res.status(201).json({
        fileId: meta.fileId,
        fileName: meta.fileName,
        mimeType: meta.mimeType,
        byteSize: meta.byteSize,
        checksum: meta.checksum,
        downloadUrl: `/api/uploads/${meta.fileId}/${meta.fileName}`,
      });
    } catch (err) {
      fs.rmSync(itemDir, { recursive: true, force: true });
      console.error('Complete upload failed:', err);
      res.status(500).json({ error: 'Unable to finalize upload.' });
    }
  });

  // Single-request streaming upload for small/medium files
  app.post('/api/uploads', async (req: Request, res: Response) => {
    req.pause();
    const user = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'Authentication with a verified account is required.' });
      return;
    }

    const rawHeaderName = safeDecodeHeader(
      typeof req.headers['x-file-name'] === 'string'
        ? req.headers['x-file-name']
        : undefined,
      'upload.bin'
    );
    const fileName = sanitizeFileName(rawHeaderName);
    if (!VALID_FILENAME_RE.test(fileName)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }

    const mimeType =
      typeof req.headers['x-mime-type'] === 'string' &&
      req.headers['x-mime-type'].trim().length > 0
        ? req.headers['x-mime-type'].trim().slice(0, 120)
        : 'application/octet-stream';

    const fileId = `upl_${Date.now().toString(36)}_${crypto
      .randomBytes(5)
      .toString('hex')}`;
    const itemDir = path.resolve(UPLOADS_DIR, fileId);
    const targetPath = path.resolve(itemDir, fileName);

    if (
      !itemDir.startsWith(UPLOADS_DIR + path.sep) ||
      !targetPath.startsWith(itemDir + path.sep)
    ) {
      res.status(400).json({ error: 'Invalid storage path.' });
      return;
    }

    fs.mkdirSync(itemDir, { recursive: true });
    const hash = crypto.createHash('sha256');
    let byteSize = 0;

    const writeStream = fs.createWriteStream(targetPath);
    req.on('data', (chunk: Buffer) => {
      byteSize += chunk.length;
      hash.update(chunk);
    });

    try {
      req.resume();
      await pipeline(req, writeStream);

      if (byteSize <= 0) {
        fs.rmSync(itemDir, { recursive: true, force: true });
        res.status(400).json({ error: 'Uploaded file is empty.' });
        return;
      }

      const checksum = hash.digest('hex');
      const meta: UploadMeta = {
        fileId,
        fileName,
        mimeType,
        byteSize,
        checksum,
        authorId: user.uid,
        createdAt: new Date().toISOString(),
      };

      fs.writeFileSync(
        path.resolve(itemDir, 'meta.json'),
        JSON.stringify(meta, null, 2),
        'utf8'
      );

      res.status(201).json({
        fileId,
        fileName,
        mimeType,
        byteSize,
        checksum,
        downloadUrl: `/api/uploads/${fileId}/${fileName}`,
      });
    } catch (err) {
      fs.rmSync(itemDir, { recursive: true, force: true });
      console.error('Upload stream failed:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'File upload failed.' });
      }
    }
  });

  app.get('/api/uploads/:fileId/:fileName', (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '');
    const fileName = String(req.params.fileName || '');

    if (!VALID_ID_RE.test(fileId) || !VALID_FILENAME_RE.test(fileName)) {
      res.status(400).json({ error: 'Invalid file reference.' });
      return;
    }

    const itemDir = path.resolve(UPLOADS_DIR, fileId);
    const targetPath = path.resolve(itemDir, fileName);
    const metaPath = path.resolve(itemDir, 'meta.json');

    if (
      !itemDir.startsWith(UPLOADS_DIR + path.sep) ||
      !targetPath.startsWith(itemDir + path.sep) ||
      !fs.existsSync(targetPath)
    ) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    let mimeType = 'application/octet-stream';
    let byteSize: number | undefined;
    try {
      if (fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as UploadMeta;
        mimeType = meta.mimeType || mimeType;
        byteSize = meta.byteSize;
      }
    } catch {
      // Fallback to default binary stream headers
    }

    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileName.replace(/"/g, '')}"`
    );
    if (typeof byteSize === 'number' && byteSize > 0) {
      res.setHeader('Content-Length', String(byteSize));
    }

    const readStream = fs.createReadStream(targetPath);
    readStream.on('error', (err) => {
      console.error('Read stream failed:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Unable to read file.' });
      }
    });
    readStream.pipe(res);
  });

  app.delete('/api/uploads/:fileId', async (req: Request, res: Response) => {
    const user = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const fileId = String(req.params.fileId || '');
    if (!VALID_ID_RE.test(fileId)) {
      res.status(400).json({ error: 'Invalid file ID.' });
      return;
    }

    const itemDir = path.resolve(UPLOADS_DIR, fileId);
    const metaPath = path.resolve(itemDir, 'meta.json');
    if (
      !itemDir.startsWith(UPLOADS_DIR + path.sep) ||
      !fs.existsSync(itemDir)
    ) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    try {
      if (fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as UploadMeta;
        const isOwner = meta.authorId === user.uid;
        const isAdmin =
          user.emailVerified && user.email === BOOTSTRAP_ADMIN_EMAIL;
        if (!isOwner && !isAdmin) {
          res.status(403).json({ error: 'Permission denied.' });
          return;
        }
      }
      fs.rmSync(itemDir, { recursive: true, force: true });
      res.status(200).json({ deleted: true });
    } catch (err) {
      console.error('Delete upload failed:', err);
      res.status(500).json({ error: 'Unable to delete file.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`huything.com server listening on port ${PORT}`);
  });
  server.requestTimeout = 0;
  server.headersTimeout = 0;
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
