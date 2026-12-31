import { put } from '@vercel/blob';
import type { IncomingMessage, ServerResponse } from 'node:http';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const COMPLAINT_ID_RE = /^[a-zA-Z0-9_-]{6,64}$/;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB decoded (keeps JSON body under Vercel 4.5 MB limit)
const MAX_BODY_CHARS = 6 * 1024 * 1024;

interface ApiRequest extends IncomingMessage {
  body?: unknown;
}

interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (payload: unknown) => ApiResponse;
}

function sendJson(res: ApiResponse, statusCode: number, payload: Record<string, unknown>) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>;
  }

  return await new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk: Buffer | string) => {
      raw += chunk.toString();
      if (raw.length > MAX_BODY_CHARS) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function matchesMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function sanitizeFilename(name: unknown, mime: string): string {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const base =
    typeof name === 'string'
      ? name
          .replace(/\.[^.]+$/, '')
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 40)
      : 'photo';
  return `${base || 'photo'}_${Date.now()}.${ext}`;
}

async function verifyFirebaseBearerToken(authHeader: string | undefined): Promise<{ uid: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  const apiKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY;
  if (!apiKey) {
    // Reject if server cannot verify token against Firebase Auth.
    throw new Error('AUTH_NOT_CONFIGURED');
  }

  const verifyRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!verifyRes.ok) return null;
  const data = (await verifyRes.json()) as {
    users?: Array<{ localId?: string; emailVerified?: boolean }>;
  };
  const user = data.users?.[0];
  if (!user?.localId || user.emailVerified !== true) return null;
  return { uid: user.localId };
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, OPTIONS');
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, {
      error: `Method ${req.method || 'UNKNOWN'} not allowed. Use POST /api/uploads.`,
      code: 'METHOD_NOT_ALLOWED',
    });
    return;
  }

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!blobToken) {
    sendJson(res, 503, {
      error:
        'Permanent server image storage is not configured. Connect a Vercel Blob store (BLOB_READ_WRITE_TOKEN) in Vercel Project Settings → Storage, or enable Firebase Storage in the Firebase Console.',
      code: 'STORAGE_NOT_CONFIGURED',
    });
    return;
  }

  let verifiedUser: { uid: string } | null = null;
  try {
    verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_NOT_CONFIGURED') {
      sendJson(res, 503, {
        error:
          'Server authentication verification is missing FIREBASE_API_KEY (or VITE_FIREBASE_API_KEY) in environment variables.',
        code: 'AUTH_NOT_CONFIGURED',
      });
      return;
    }
    sendJson(res, 401, {
      error: 'Unable to verify your sign-in session. Please sign in again and retry.',
      code: 'AUTH_VERIFICATION_FAILED',
    });
    return;
  }

  if (!verifiedUser) {
    sendJson(res, 401, {
      error: 'Please sign in with a verified Google account before uploading photographs.',
      code: 'UNAUTHORIZED',
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, {
        error: 'Image payload exceeds the 4 MB server upload limit. Please compress or pick a smaller photo.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }
    sendJson(res, 400, { error: 'Invalid JSON upload request body.', code: 'INVALID_JSON' });
    return;
  }

  const complaintId = typeof body.complaintId === 'string' ? body.complaintId.trim() : '';
  const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';

  if (!COMPLAINT_ID_RE.test(complaintId)) {
    sendJson(res, 400, { error: 'Invalid complaintId format.', code: 'INVALID_COMPLAINT_ID' });
    return;
  }

  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    sendJson(res, 400, {
      error: 'Unsupported image format. Only JPG, JPEG, PNG, and WebP images are accepted.',
      code: 'INVALID_IMAGE_FORMAT',
    });
    return;
  }

  const rawMime = match[1].toLowerCase();
  const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  if (!ALLOWED_MIME_TYPES.has(rawMime)) {
    sendJson(res, 400, {
      error: 'Unsupported MIME type. Please upload a JPG, JPEG, PNG, or WebP photograph.',
      code: 'UNSUPPORTED_MIME',
    });
    return;
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    sendJson(res, 413, {
      error: `Decoded image size (${(buffer.length / (1024 * 1024)).toFixed(2)} MB) must be under 4 MB.`,
      code: 'FILE_TOO_LARGE',
    });
    return;
  }

  if (!matchesMagicBytes(buffer, rawMime)) {
    sendJson(res, 400, {
      error: 'The uploaded file content does not match a valid JPG, PNG, or WebP image.',
      code: 'INVALID_IMAGE_SIGNATURE',
    });
    return;
  }

  const fileName = sanitizeFilename(body.filename, normalizedMime);
  const objectPath = `complaints/${verifiedUser.uid}/${complaintId}/${fileName}`;

  try {
    const blob = await put(objectPath, buffer, {
      access: 'public',
      contentType: normalizedMime,
      token: blobToken,
      addRandomSuffix: true,
    });

    sendJson(res, 200, {
      url: blob.url,
      pathname: blob.pathname,
      contentType: normalizedMime,
      size: buffer.length,
      provider: 'vercel-blob',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Storage provider rejected upload.';
    sendJson(res, 502, {
      error: `Permanent upload to Vercel Blob failed: ${message}`,
      code: 'BLOB_UPLOAD_FAILED',
    });
  }
}
