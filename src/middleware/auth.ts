import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derived);
}

interface SessionPayload {
  userId: string;
  email: string;
  exp: number;
}

export function signSessionToken(userId: string, email: string): string {
  const payload: SessionPayload = {
    userId,
    email,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `rs_${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('rs_')) return null;
  const raw = token.slice(3);
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = raw.slice(0, dotIdx);
  const signature = raw.slice(dotIdx + 1);

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getOrCreateGoogleUser(
  uid: string,
  email: string
) {
  try {
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (existingByEmail.length > 0 && existingByEmail[0].uid !== uid) {
      const updated = await db
        .update(users)
        .set({
          uid,
          authProvider: 'google',
          emailVerified: true,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      return updated[0];
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email: email.toLowerCase(),
        authProvider: 'google',
        emailVerified: true,
        verificationStatus: 'email_verified',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email.toLowerCase(),
          emailVerified: true,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database error in getOrCreateGoogleUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export interface AuthUserContext {
  id: string;
  uid: string;
  email: string;
  emailVerified: boolean;
  identityVerified: boolean;
  verificationStatus: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthUserContext;
  firebaseDecoded?: {
    uid: string;
    email?: string;
    name?: string;
    picture?: string;
  };
}

export async function resolveUserFromToken(
  token: string
): Promise<{
  user: AuthUserContext;
  firebaseDecoded?: { uid: string; email?: string; name?: string; picture?: string };
} | null> {
  // 1. Check RoomSync HMAC session token
  if (token.startsWith('rs_')) {
    const payload = verifySessionToken(token);
    if (!payload) return null;
    try {
      const rows = await db
        .select()
        .from(users)
        .where(eq(users.id, payload.userId))
        .limit(1);
      if (rows.length === 0) return null;
      const u = rows[0];
      return {
        user: {
          id: u.id,
          uid: u.uid,
          email: u.email,
          emailVerified: u.emailVerified,
          identityVerified: u.identityVerified,
          verificationStatus: u.verificationStatus,
        },
      };
    } catch (error) {
      console.error('Database error resolving session token:', error);
      return null;
    }
  }

  // 2. Verify Firebase Auth ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@firebase.roomsync.local`;
    const dbUser = await getOrCreateGoogleUser(decoded.uid, email);
    return {
      user: {
        id: dbUser.id,
        uid: dbUser.uid,
        email: dbUser.email,
        emailVerified: dbUser.emailVerified,
        identityVerified: dbUser.identityVerified,
        verificationStatus: dbUser.verificationStatus,
      },
      firebaseDecoded: {
        uid: decoded.uid,
        email: decoded.email,
        name: decoded.name,
        picture: decoded.picture,
      },
    };
  } catch {
    return null;
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const resolved = await resolveUserFromToken(token);
  if (!resolved) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
  }
  req.authUser = resolved.user;
  req.firebaseDecoded = resolved.firebaseDecoded;
  next();
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    const resolved = await resolveUserFromToken(token);
    if (resolved) {
      req.authUser = resolved.user;
      req.firebaseDecoded = resolved.firebaseDecoded;
    }
  }
  next();
};
