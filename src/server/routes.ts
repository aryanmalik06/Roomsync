import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import { and, desc, eq, inArray, ne, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  lifestylePreferences,
  likes,
  listingPhotos,
  listings,
  matches,
  messages,
  profiles,
  reportsBlocks,
  savedListings,
  users,
} from '../db/schema.ts';
import { ensureSeedData } from '../db/seed.ts';
import {
  type AuthRequest,
  hashPassword,
  optionalAuth,
  requireAuth,
  signSessionToken,
  verifyPassword,
} from '../middleware/auth.ts';
import { calculateCompatibility } from '../shared/compatibility.ts';

export type WsBroadcaster = (userIds: string[], payload: unknown) => void;

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

function computeAge(dob: string): number {
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return 24;
  const diffMs = Date.now() - parsed.getTime();
  const ageDate = new Date(diffMs);
  return Math.max(18, Math.abs(ageDate.getUTCFullYear() - 1970));
}

function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  'delhi ncr': { lat: 28.6139, lng: 77.209 },
  delhi: { lat: 28.6139, lng: 77.209 },
  pune: { lat: 18.5204, lng: 73.8567 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
};

export function createApiRouter(broadcast: WsBroadcaster): Router {
  const router = Router();

  // Health check
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // AUTHENTICATION ROUTES
  // ---------------------------------------------------------------------------
  router.post('/auth/signup', async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const fullName = String(req.body?.fullName || '').trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (password.length < 8) {
        return res
          .status(400)
          .json({ error: 'Password must be at least 8 characters long.' });
      }

      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existing.length > 0) {
        return res
          .status(409)
          .json({ error: 'An account with this email already exists.' });
      }

      const verificationCode = String(crypto.randomInt(100000, 999999));
      const uid = `email:${crypto.randomUUID()}`;
      const passwordHash = hashPassword(password);

      const inserted = await db
        .insert(users)
        .values({
          uid,
          email,
          passwordHash,
          authProvider: 'email',
          emailVerified: false,
          verificationCode,
          verificationStatus: 'pending_email',
        })
        .returning();

      const newUser = inserted[0];

      if (fullName) {
        await db.insert(profiles).values({
          userId: newUser.id,
          fullName: fullName.slice(0, 80),
          dateOfBirth: '1999-01-01',
          occupation: 'Working Professional',
          city: 'Bengaluru',
          preferredLocality: 'Indiranagar',
          monthlyBudget: 16000,
        });
      }

      const token = signSessionToken(newUser.id, newUser.email);
      res.status(201).json({
        token,
        user: {
          id: newUser.id,
          email: newUser.email,
          emailVerified: newUser.emailVerified,
          identityVerified: newUser.identityVerified,
          verificationStatus: newUser.verificationStatus,
        },
        // In-app preview verification helper since external SMTP is not configured
        verificationCodePreview: verificationCode,
      });
    } catch (error) {
      console.error('Signup error:', error);
      res.status(500).json({ error: 'Could not create account. Please try again.' });
    }
  });

  router.post('/auth/login', async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const rows = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      const user = rows[0];
      if (!user || !user.passwordHash) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      if (!verifyPassword(password, user.passwordHash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = signSessionToken(user.id, user.email);
      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          emailVerified: user.emailVerified,
          identityVerified: user.identityVerified,
          verificationStatus: user.verificationStatus,
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Failed to sign in.' });
    }
  });

  router.post('/auth/verify-email', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const code = String(req.body?.code || '').trim();
      if (!code) {
        return res.status(400).json({ error: 'Verification code is required.' });
      }
      const rows = await db
        .select()
        .from(users)
        .where(eq(users.id, req.authUser!.id))
        .limit(1);
      if (rows.length === 0) {
        return res.status(404).json({ error: 'User not found.' });
      }
      const user = rows[0];
      if (user.emailVerified) {
        return res.json({ emailVerified: true });
      }
      if (user.verificationCode !== code) {
        return res.status(400).json({ error: 'Invalid verification code.' });
      }
      await db
        .update(users)
        .set({
          emailVerified: true,
          verificationCode: null,
          verificationStatus:
            user.identityVerified ? 'verified' : 'email_verified',
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));

      res.json({ emailVerified: true });
    } catch (error) {
      console.error('Verify email error:', error);
      res.status(500).json({ error: 'Failed to verify email.' });
    }
  });

  router.post(
    '/auth/resend-verification',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const verificationCode = String(crypto.randomInt(100000, 999999));
        await db
          .update(users)
          .set({ verificationCode, updatedAt: new Date() })
          .where(eq(users.id, req.authUser!.id));
        res.json({
          message: 'New verification code generated.',
          verificationCodePreview: verificationCode,
        });
      } catch (error) {
        console.error('Resend verification error:', error);
        res.status(500).json({ error: 'Failed to generate code.' });
      }
    }
  );

  router.post('/auth/forgot-password', async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ error: 'Email is required.' });
      }
      const rows = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (rows.length === 0 || rows[0].authProvider === 'google') {
        return res.json({
          message:
            'If an email-authenticated account exists, a recovery code has been prepared.',
        });
      }

      const resetToken = crypto.randomBytes(4).toString('hex').toUpperCase();
      const expiresAt = new Date(Date.now() + 1000 * 60 * 30);

      await db
        .update(users)
        .set({
          resetToken,
          resetTokenExpiresAt: expiresAt,
          updatedAt: new Date(),
        })
        .where(eq(users.id, rows[0].id));

      res.json({
        message: 'Recovery code generated. Enter it below with your new password.',
        resetTokenPreview: resetToken,
      });
    } catch (error) {
      console.error('Forgot password error:', error);
      res.status(500).json({ error: 'Failed to start password recovery.' });
    }
  });

  router.post('/auth/reset-password', async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const token = String(req.body?.token || '').trim().toUpperCase();
      const newPassword = String(req.body?.newPassword || '');

      if (!email || !token || newPassword.length < 8) {
        return res.status(400).json({
          error: 'Email, recovery code, and a password of 8+ characters are required.',
        });
      }

      const rows = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (rows.length === 0) {
        return res.status(400).json({ error: 'Invalid recovery code or email.' });
      }
      const user = rows[0];
      if (
        !user.resetToken ||
        user.resetToken !== token ||
        !user.resetTokenExpiresAt ||
        user.resetTokenExpiresAt.getTime() < Date.now()
      ) {
        return res.status(400).json({ error: 'Invalid or expired recovery code.' });
      }

      await db
        .update(users)
        .set({
          passwordHash: hashPassword(newPassword),
          resetToken: null,
          resetTokenExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));

      res.json({ message: 'Password updated successfully. You can now sign in.' });
    } catch (error) {
      console.error('Reset password error:', error);
      res.status(500).json({ error: 'Failed to reset password.' });
    }
  });

  router.post('/auth/google-sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.authUser!.id;
      const existingProfile = await db
        .select()
        .from(profiles)
        .where(eq(profiles.userId, userId))
        .limit(1);

      if (existingProfile.length === 0 && req.firebaseDecoded?.name) {
        await db.insert(profiles).values({
          userId,
          fullName: req.firebaseDecoded.name.slice(0, 80),
          dateOfBirth: '1999-01-01',
          photoUrl: sanitizeUrl(req.firebaseDecoded.picture || ''),
          occupation: 'Working Professional',
          city: 'Bengaluru',
          preferredLocality: 'Indiranagar',
          monthlyBudget: 16000,
        });
      }

      res.json({ ok: true, user: req.authUser });
    } catch (error) {
      console.error('Google sync error:', error);
      res.status(500).json({ error: 'Failed to sync Google account.' });
    }
  });

  // ---------------------------------------------------------------------------
  // CURRENT USER PROFILE, LIFESTYLE & SETTINGS
  // ---------------------------------------------------------------------------
  router.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userRows = await db
        .select()
        .from(users)
        .where(eq(users.id, req.authUser!.id))
        .limit(1);

      if (userRows.length === 0) {
        return res.status(404).json({ error: 'Account not found.' });
      }
      const user = userRows[0];

      const [profileRows, lifestyleRows] = await Promise.all([
        db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1),
        db
          .select()
          .from(lifestylePreferences)
          .where(eq(lifestylePreferences.userId, user.id))
          .limit(1),
      ]);

      res.json({
        user: {
          id: user.id,
          email: user.email,
          authProvider: user.authProvider,
          emailVerified: user.emailVerified,
          identityVerified: user.identityVerified,
          verificationStatus: user.verificationStatus,
          privacyHideExactAddress: user.privacyHideExactAddress,
          privacyProfileVisible: user.privacyProfileVisible,
          createdAt: user.createdAt,
        },
        profile: profileRows[0] || null,
        lifestyle: lifestyleRows[0] || null,
      });
    } catch (error) {
      console.error('GET /api/me error:', error);
      res.status(500).json({ error: 'Failed to load account profile.' });
    }
  });

  router.put('/me/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const fullName = String(b.fullName || '').trim();
      const dateOfBirth = String(b.dateOfBirth || '').trim();
      const occupation = String(b.occupation || '').trim();
      const city = String(b.city || '').trim();
      const preferredLocality = String(b.preferredLocality || '').trim();
      const monthlyBudget = Number(b.monthlyBudget || 0);

      if (
        !fullName ||
        !dateOfBirth ||
        !occupation ||
        !city ||
        !preferredLocality ||
        !Number.isFinite(monthlyBudget) ||
        monthlyBudget < 2000
      ) {
        return res.status(400).json({
          error:
            'Please fill in full name, date of birth, occupation, city, preferred locality, and a valid monthly budget.',
        });
      }

      const payload = {
        userId: req.authUser!.id,
        fullName: fullName.slice(0, 100),
        dateOfBirth: dateOfBirth.slice(0, 20),
        photoUrl: sanitizeUrl(String(b.photoUrl || '')),
        gender: String(b.gender || '').slice(0, 40),
        occupation: occupation.slice(0, 60),
        organization: String(b.organization || '').slice(0, 120),
        city: city.slice(0, 60),
        preferredLocality: preferredLocality.slice(0, 100),
        aboutMe: String(b.aboutMe || '').slice(0, 1000),
        monthlyBudget: Math.round(monthlyBudget),
        preferredPropertyType: String(b.preferredPropertyType || '2BHK').slice(0, 30),
        preferredRoomType: String(b.preferredRoomType || 'Private Room').slice(0, 40),
        moveInDate: String(b.moveInDate || '').slice(0, 20),
        furnishingPreference: String(b.furnishingPreference || 'Semi-Furnished').slice(0, 40),
        preferredLocation: String(b.preferredLocation || '').slice(0, 140),
        workStudyTiming: String(b.workStudyTiming || '9 AM - 6 PM').slice(0, 40),
        updatedAt: new Date(),
      };

      const saved = await db
        .insert(profiles)
        .values(payload)
        .onConflictDoUpdate({
          target: profiles.userId,
          set: payload,
        })
        .returning();

      res.json({ profile: saved[0] });
    } catch (error) {
      console.error('PUT /api/me/profile error:', error);
      res.status(500).json({ error: 'Failed to save profile details.' });
    }
  });

  router.put('/me/lifestyle', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const requiredFields = [
        'sleepingSchedule',
        'wakeUpTime',
        'smokingHabits',
        'drinkingHabits',
        'foodPreference',
        'cleanliness',
        'partyHabits',
        'guestPreferences',
        'personalSpace',
        'noisePreference',
      ] as const;

      for (const field of requiredFields) {
        if (!String(b[field] || '').trim()) {
          return res.status(400).json({
            error: `Please complete all 10 lifestyle steps (missing ${field}).`,
          });
        }
      }

      const payload = {
        userId: req.authUser!.id,
        sleepingSchedule: String(b.sleepingSchedule).trim(),
        wakeUpTime: String(b.wakeUpTime).trim(),
        smokingHabits: String(b.smokingHabits).trim(),
        drinkingHabits: String(b.drinkingHabits).trim(),
        foodPreference: String(b.foodPreference).trim(),
        cleanliness: String(b.cleanliness).trim(),
        partyHabits: String(b.partyHabits).trim(),
        guestPreferences: String(b.guestPreferences).trim(),
        personalSpace: String(b.personalSpace).trim(),
        noisePreference: String(b.noisePreference).trim(),
        strictNonSmokerOnly: Boolean(b.strictNonSmokerOnly),
        strictFoodMatch: Boolean(b.strictFoodMatch),
        strictGenderMatch: Boolean(b.strictGenderMatch),
        updatedAt: new Date(),
      };

      const saved = await db
        .insert(lifestylePreferences)
        .values(payload)
        .onConflictDoUpdate({
          target: lifestylePreferences.userId,
          set: payload,
        })
        .returning();

      res.json({ lifestyle: saved[0] });
    } catch (error) {
      console.error('PUT /api/me/lifestyle error:', error);
      res.status(500).json({ error: 'Failed to save lifestyle preferences.' });
    }
  });

  router.put('/me/settings', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const updates: Record<string, unknown> = { updatedAt: new Date() };

      if (typeof b.privacyHideExactAddress === 'boolean') {
        updates.privacyHideExactAddress = b.privacyHideExactAddress;
      }
      if (typeof b.privacyProfileVisible === 'boolean') {
        updates.privacyProfileVisible = b.privacyProfileVisible;
      }
      if (b.requestIdentityVerification === true) {
        const docLast4 = String(b.idDocumentLast4 || '').trim();
        if (!/^\d{4}$/.test(docLast4)) {
          return res.status(400).json({
            error: 'Please enter the last 4 digits of a valid government ID.',
          });
        }
        updates.identityVerified = true;
        updates.verificationStatus = 'verified';
      }

      const updated = await db
        .update(users)
        .set(updates)
        .where(eq(users.id, req.authUser!.id))
        .returning({
          id: users.id,
          email: users.email,
          emailVerified: users.emailVerified,
          identityVerified: users.identityVerified,
          verificationStatus: users.verificationStatus,
          privacyHideExactAddress: users.privacyHideExactAddress,
          privacyProfileVisible: users.privacyProfileVisible,
        });

      res.json({ user: updated[0] });
    } catch (error) {
      console.error('PUT /api/me/settings error:', error);
      res.status(500).json({ error: 'Failed to update settings.' });
    }
  });

  router.delete('/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await db.delete(users).where(eq(users.id, req.authUser!.id));
      res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE /api/me error:', error);
      res.status(500).json({ error: 'Failed to delete account.' });
    }
  });

  // ---------------------------------------------------------------------------
  // IMAGE UPLOAD ENDPOINT (Local server storage with path confinement)
  // ---------------------------------------------------------------------------
  router.post('/uploads', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '');
      const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
        dataUrl
      );
      if (!match) {
        return res.status(400).json({
          error: 'Only PNG, JPEG, or WebP images are supported.',
        });
      }

      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.byteLength > 2.5 * 1024 * 1024) {
        return res.status(400).json({
          error: 'Image must be smaller than 2.5 MB.',
        });
      }

      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }

      const filename = `${crypto.randomUUID()}.${ext}`;
      const resolvedPath = path.resolve(UPLOADS_DIR, filename);
      if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
        return res.status(400).json({ error: 'Invalid upload destination.' });
      }

      fs.writeFileSync(resolvedPath, buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Failed to store uploaded image.' });
    }
  });

  // ---------------------------------------------------------------------------
  // DISCOVER ROOMMATES & COMPATIBILITY MATCHING ENGINE
  // ---------------------------------------------------------------------------
  router.get('/discover', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedData();
      const currentUserId = req.authUser?.id || null;

      // Load current user's profile & lifestyle if logged in
      let myProfile: typeof profiles.$inferSelect | null = null;
      let myLifestyle: typeof lifestylePreferences.$inferSelect | null = null;
      const blockedIds = new Set<string>();
      const decisionMap: Record<string, string> = {};
      const matchedPartnerIds = new Set<string>();

      if (currentUserId) {
        const [pRows, lRows, bRows, likeRows, matchRows] = await Promise.all([
          db.select().from(profiles).where(eq(profiles.userId, currentUserId)).limit(1),
          db
            .select()
            .from(lifestylePreferences)
            .where(eq(lifestylePreferences.userId, currentUserId))
            .limit(1),
          db
            .select()
            .from(reportsBlocks)
            .where(
              and(
                eq(reportsBlocks.actionType, 'block'),
                or(
                  eq(reportsBlocks.reporterId, currentUserId),
                  eq(reportsBlocks.targetUserId, currentUserId)
                )
              )
            ),
          db.select().from(likes).where(eq(likes.fromUserId, currentUserId)),
          db
            .select()
            .from(matches)
            .where(
              or(
                eq(matches.userOneId, currentUserId),
                eq(matches.userTwoId, currentUserId)
              )
            ),
        ]);

        myProfile = pRows[0] || null;
        myLifestyle = lRows[0] || null;

        for (const b of bRows) {
          if (b.reporterId === currentUserId && b.targetUserId) {
            blockedIds.add(b.targetUserId);
          } else if (b.targetUserId === currentUserId) {
            blockedIds.add(b.reporterId);
          }
        }
        for (const l of likeRows) {
          decisionMap[l.toUserId] = l.decision;
        }
        for (const m of matchRows) {
          matchedPartnerIds.add(
            m.userOneId === currentUserId ? m.userTwoId : m.userOneId
          );
        }
      }

      const candidateRows = await db
        .select({
          user: {
            id: users.id,
            identityVerified: users.identityVerified,
            emailVerified: users.emailVerified,
            verificationStatus: users.verificationStatus,
            isDemo: users.isDemo,
            privacyProfileVisible: users.privacyProfileVisible,
          },
          profile: profiles,
          lifestyle: lifestylePreferences,
        })
        .from(users)
        .innerJoin(profiles, eq(profiles.userId, users.id))
        .leftJoin(lifestylePreferences, eq(lifestylePreferences.userId, users.id))
        .where(
          currentUserId
            ? and(ne(users.id, currentUserId), eq(users.privacyProfileVisible, true))
            : eq(users.privacyProfileVisible, true)
        );

      // Query filters
      const qCity = String(req.query.city || '').trim().toLowerCase();
      const qLocality = String(req.query.locality || '').trim().toLowerCase();
      const qMinBudget = Number(req.query.minBudget || 0);
      const qMaxBudget = Number(req.query.maxBudget || 0);
      const qMinAge = Number(req.query.minAge || 0);
      const qMaxAge = Number(req.query.maxAge || 0);
      const qSmoking = String(req.query.smoking || '').trim();
      const qFood = String(req.query.food || '').trim();
      const qSleep = String(req.query.sleepingSchedule || '').trim();
      const qOccupation = String(req.query.occupation || '').trim();

      const results = [];

      for (const row of candidateRows) {
        if (blockedIds.has(row.user.id)) continue;

        const age = computeAge(row.profile.dateOfBirth);

        if (qCity && !row.profile.city.toLowerCase().includes(qCity)) continue;
        if (
          qLocality &&
          !row.profile.preferredLocality.toLowerCase().includes(qLocality)
        ) {
          continue;
        }
        if (qMinBudget > 0 && row.profile.monthlyBudget < qMinBudget) continue;
        if (qMaxBudget > 0 && row.profile.monthlyBudget > qMaxBudget) continue;
        if (qMinAge > 0 && age < qMinAge) continue;
        if (qMaxAge > 0 && age > qMaxAge) continue;
        if (qOccupation && row.profile.occupation !== qOccupation) continue;
        if (qSmoking && row.lifestyle?.smokingHabits !== qSmoking) continue;
        if (qFood && row.lifestyle?.foodPreference !== qFood) continue;
        if (qSleep && row.lifestyle?.sleepingSchedule !== qSleep) continue;

        const compatibility =
          myProfile || myLifestyle
            ? calculateCompatibility(
                {
                  monthlyBudget: myProfile?.monthlyBudget,
                  workStudyTiming: myProfile?.workStudyTiming,
                  gender: myProfile?.gender,
                  sleepingSchedule: myLifestyle?.sleepingSchedule,
                  wakeUpTime: myLifestyle?.wakeUpTime,
                  smokingHabits: myLifestyle?.smokingHabits,
                  drinkingHabits: myLifestyle?.drinkingHabits,
                  foodPreference: myLifestyle?.foodPreference,
                  cleanliness: myLifestyle?.cleanliness,
                  partyHabits: myLifestyle?.partyHabits,
                  guestPreferences: myLifestyle?.guestPreferences,
                  personalSpace: myLifestyle?.personalSpace,
                  noisePreference: myLifestyle?.noisePreference,
                  strictNonSmokerOnly: myLifestyle?.strictNonSmokerOnly,
                  strictFoodMatch: myLifestyle?.strictFoodMatch,
                  strictGenderMatch: myLifestyle?.strictGenderMatch,
                },
                {
                  monthlyBudget: row.profile.monthlyBudget,
                  workStudyTiming: row.profile.workStudyTiming,
                  gender: row.profile.gender,
                  sleepingSchedule: row.lifestyle?.sleepingSchedule,
                  wakeUpTime: row.lifestyle?.wakeUpTime,
                  smokingHabits: row.lifestyle?.smokingHabits,
                  drinkingHabits: row.lifestyle?.drinkingHabits,
                  foodPreference: row.lifestyle?.foodPreference,
                  cleanliness: row.lifestyle?.cleanliness,
                  partyHabits: row.lifestyle?.partyHabits,
                  guestPreferences: row.lifestyle?.guestPreferences,
                  personalSpace: row.lifestyle?.personalSpace,
                  noisePreference: row.lifestyle?.noisePreference,
                }
              )
            : null;

        if (compatibility && !compatibility.passesStrictFilters) {
          continue;
        }

        results.push({
          userId: row.user.id,
          isDemo: row.user.isDemo,
          identityVerified: row.user.identityVerified,
          emailVerified: row.user.emailVerified,
          verificationStatus: row.user.verificationStatus,
          fullName: row.profile.fullName,
          age,
          photoUrl: row.profile.photoUrl,
          gender: row.profile.gender,
          occupation: row.profile.occupation,
          organization: row.profile.organization,
          city: row.profile.city,
          preferredLocality: row.profile.preferredLocality,
          aboutMe: row.profile.aboutMe,
          monthlyBudget: row.profile.monthlyBudget,
          preferredPropertyType: row.profile.preferredPropertyType,
          preferredRoomType: row.profile.preferredRoomType,
          moveInDate: row.profile.moveInDate,
          furnishingPreference: row.profile.furnishingPreference,
          workStudyTiming: row.profile.workStudyTiming,
          lifestyle: row.lifestyle || null,
          compatibility,
          myDecision: decisionMap[row.user.id] || null,
          isMatched: matchedPartnerIds.has(row.user.id),
        });
      }

      results.sort((a, b) => {
        const sa = a.compatibility?.score ?? 0;
        const sb = b.compatibility?.score ?? 0;
        return sb - sa;
      });

      res.json({
        profiles: results,
        hasCompletedQuestionnaire: Boolean(myLifestyle),
      });
    } catch (error) {
      console.error('GET /api/discover error:', error);
      res.status(500).json({ error: 'Failed to load roommate recommendations.' });
    }
  });

  router.post(
    '/discover/decision',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const fromUserId = req.authUser!.id;
        const toUserId = String(req.body?.toUserId || '').trim();
        const decision = String(req.body?.decision || '').trim();

        if (!toUserId || !['like', 'pass'].includes(decision)) {
          return res.status(400).json({ error: 'Invalid roommate decision.' });
        }
        if (fromUserId === toUserId) {
          return res.status(400).json({ error: 'Cannot match with yourself.' });
        }

        const targetRows = await db
          .select()
          .from(users)
          .where(eq(users.id, toUserId))
          .limit(1);
        if (targetRows.length === 0) {
          return res.status(404).json({ error: 'Roommate profile not found.' });
        }
        const targetUser = targetRows[0];

        await db
          .insert(likes)
          .values({
            fromUserId,
            toUserId,
            decision,
          })
          .onConflictDoUpdate({
            target: [likes.fromUserId, likes.toUserId],
            set: { decision, createdAt: new Date() },
          });

        if (decision === 'pass') {
          return res.json({ matched: false, decision: 'pass' });
        }

        // Check if target user already liked current user
        let mutualLike = await db
          .select()
          .from(likes)
          .where(
            and(
              eq(likes.fromUserId, toUserId),
              eq(likes.toUserId, fromUserId),
              eq(likes.decision, 'like')
            )
          )
          .limit(1);

        // Compute compatibility score
        const [p1, l1, p2, l2] = await Promise.all([
          db.select().from(profiles).where(eq(profiles.userId, fromUserId)).limit(1),
          db
            .select()
            .from(lifestylePreferences)
            .where(eq(lifestylePreferences.userId, fromUserId))
            .limit(1),
          db.select().from(profiles).where(eq(profiles.userId, toUserId)).limit(1),
          db
            .select()
            .from(lifestylePreferences)
            .where(eq(lifestylePreferences.userId, toUserId))
            .limit(1),
        ]);

        const comp = calculateCompatibility(
          {
            monthlyBudget: p1[0]?.monthlyBudget,
            workStudyTiming: p1[0]?.workStudyTiming,
            gender: p1[0]?.gender,
            sleepingSchedule: l1[0]?.sleepingSchedule,
            smokingHabits: l1[0]?.smokingHabits,
            foodPreference: l1[0]?.foodPreference,
            cleanliness: l1[0]?.cleanliness,
            partyHabits: l1[0]?.partyHabits,
            personalSpace: l1[0]?.personalSpace,
          },
          {
            monthlyBudget: p2[0]?.monthlyBudget,
            workStudyTiming: p2[0]?.workStudyTiming,
            gender: p2[0]?.gender,
            sleepingSchedule: l2[0]?.sleepingSchedule,
            smokingHabits: l2[0]?.smokingHabits,
            foodPreference: l2[0]?.foodPreference,
            cleanliness: l2[0]?.cleanliness,
            partyHabits: l2[0]?.partyHabits,
            personalSpace: l2[0]?.personalSpace,
          }
        );

        // For demo profiles only: allow instant reciprocal match when compatibility >= 55%
        // so solo users can evaluate real-time matching and chat while clearly marked as Demo.
        if (mutualLike.length === 0 && targetUser.isDemo && comp.score >= 50) {
          await db
            .insert(likes)
            .values({
              fromUserId: toUserId,
              toUserId: fromUserId,
              decision: 'like',
            })
            .onConflictDoUpdate({
              target: [likes.fromUserId, likes.toUserId],
              set: { decision: 'like' },
            });
          mutualLike = [{ id: 'demo-reciprocated' } as typeof likes.$inferSelect];
        }

        if (mutualLike.length === 0) {
          return res.json({ matched: false, decision: 'like' });
        }

        const [userOneId, userTwoId] =
          fromUserId < toUserId ? [fromUserId, toUserId] : [toUserId, fromUserId];

        const insertedMatch = await db
          .insert(matches)
          .values({
            userOneId,
            userTwoId,
            compatibilityScore: comp.score,
          })
          .onConflictDoUpdate({
            target: [matches.userOneId, matches.userTwoId],
            set: { compatibilityScore: comp.score },
          })
          .returning();

        const matchRow = insertedMatch[0];

        broadcast([fromUserId, toUserId], {
          type: 'match:created',
          matchId: matchRow.id,
          compatibilityScore: comp.score,
        });

        res.json({
          matched: true,
          decision: 'like',
          match: matchRow,
          compatibilityScore: comp.score,
        });
      } catch (error) {
        console.error('POST /api/discover/decision error:', error);
        res.status(500).json({ error: 'Failed to record roommate decision.' });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // PROPERTY LISTINGS CRUD & DISCOVERY
  // ---------------------------------------------------------------------------
  router.get('/listings', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedData();
      const currentUserId = req.authUser?.id || null;

      const qCity = String(req.query.city || '').trim().toLowerCase();
      const qLocality = String(req.query.locality || '').trim().toLowerCase();
      const qPropertyType = String(req.query.propertyType || '').trim();
      const qFurnishing = String(req.query.furnishing || '').trim();
      const qMaxRent = Number(req.query.maxRent || 0);
      const qOnlyAvailable = req.query.onlyAvailable !== 'false';

      const rows = await db
        .select({
          listing: listings,
          owner: {
            id: users.id,
            identityVerified: users.identityVerified,
            verificationStatus: users.verificationStatus,
            isDemo: users.isDemo,
          },
          ownerProfile: {
            fullName: profiles.fullName,
            occupation: profiles.occupation,
            photoUrl: profiles.photoUrl,
          },
        })
        .from(listings)
        .innerJoin(users, eq(listings.ownerId, users.id))
        .leftJoin(profiles, eq(profiles.userId, users.id))
        .orderBy(desc(listings.createdAt));

      const listingIds = rows.map((r) => r.listing.id);
      const photoRows =
        listingIds.length > 0
          ? await db
              .select()
              .from(listingPhotos)
              .where(inArray(listingPhotos.listingId, listingIds))
              .orderBy(listingPhotos.sortOrder)
          : [];

      const photosByListing: Record<string, (typeof photoRows)[number][]> = {};
      for (const p of photoRows) {
        if (!photosByListing[p.listingId]) photosByListing[p.listingId] = [];
        photosByListing[p.listingId].push(p);
      }

      const savedIds = new Set<string>();
      if (currentUserId) {
        const savedRows = await db
          .select({ listingId: savedListings.listingId })
          .from(savedListings)
          .where(eq(savedListings.userId, currentUserId));
        for (const s of savedRows) savedIds.add(s.listingId);
      }

      const filtered = rows
        .filter((r) => {
          if (qOnlyAvailable && (r.listing.isOccupied || r.listing.availableRooms <= 0)) {
            return false;
          }
          if (qCity && !r.listing.city.toLowerCase().includes(qCity)) return false;
          if (qLocality && !r.listing.locality.toLowerCase().includes(qLocality)) {
            return false;
          }
          if (qPropertyType && qPropertyType !== 'Any' && r.listing.propertyType !== qPropertyType) {
            return false;
          }
          if (qFurnishing && qFurnishing !== 'Any' && r.listing.furnishing !== qFurnishing) {
            return false;
          }
          if (qMaxRent > 0 && r.listing.monthlyRent > qMaxRent) return false;
          return true;
        })
        .map((r) => ({
          ...r.listing,
          photos: photosByListing[r.listing.id] || [],
          owner: {
            id: r.owner.id,
            fullName: r.ownerProfile?.fullName || 'RoomSync Resident',
            occupation: r.ownerProfile?.occupation || 'Resident',
            photoUrl: r.ownerProfile?.photoUrl || '',
            identityVerified: r.owner.identityVerified,
            isDemo: r.owner.isDemo,
          },
          isSaved: savedIds.has(r.listing.id),
        }));

      res.json({ listings: filtered });
    } catch (error) {
      console.error('GET /api/listings error:', error);
      res.status(500).json({ error: 'Failed to load flat listings.' });
    }
  });

  router.get('/my/listings', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(listings)
        .where(eq(listings.ownerId, req.authUser!.id))
        .orderBy(desc(listings.createdAt));

      const ids = rows.map((r) => r.id);
      const photos =
        ids.length > 0
          ? await db
              .select()
              .from(listingPhotos)
              .where(inArray(listingPhotos.listingId, ids))
              .orderBy(listingPhotos.sortOrder)
          : [];

      const byId: Record<string, typeof photos> = {};
      for (const p of photos) {
        if (!byId[p.listingId]) byId[p.listingId] = [];
        byId[p.listingId].push(p);
      }

      res.json({
        listings: rows.map((l) => ({ ...l, photos: byId[l.id] || [] })),
      });
    } catch (error) {
      console.error('GET /api/my/listings error:', error);
      res.status(500).json({ error: 'Failed to load your listings.' });
    }
  });

  router.post('/listings', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const title = String(b.title || '').trim();
      const propertyType = String(b.propertyType || '').trim();
      const monthlyRent = Number(b.monthlyRent || 0);
      const securityDeposit = Number(b.securityDeposit || 0);
      const availableRooms = Number(b.availableRooms || 1);
      const totalRooms = Number(b.totalRooms || 2);
      const furnishing = String(b.furnishing || '').trim();
      const city = String(b.city || '').trim();
      const locality = String(b.locality || '').trim();
      const availableFrom = String(b.availableFrom || '').trim();
      const description = String(b.description || '').trim();

      if (
        !title ||
        !propertyType ||
        !furnishing ||
        !city ||
        !locality ||
        !availableFrom ||
        !description ||
        monthlyRent < 1000
      ) {
        return res.status(400).json({
          error: 'Please complete all required property listing details.',
        });
      }

      const cityCenter =
        CITY_COORDINATES[city.toLowerCase()] || CITY_COORDINATES.bengaluru;
      const lat =
        typeof b.latitude === 'number' && Number.isFinite(b.latitude)
          ? b.latitude
          : cityCenter.lat;
      const lng =
        typeof b.longitude === 'number' && Number.isFinite(b.longitude)
          ? b.longitude
          : cityCenter.lng;

      const amenities = Array.isArray(b.amenities)
        ? b.amenities.map((a: unknown) => String(a).trim()).filter(Boolean).slice(0, 12)
        : [];

      const created = await db
        .insert(listings)
        .values({
          ownerId: req.authUser!.id,
          title: title.slice(0, 140),
          propertyType,
          monthlyRent: Math.round(monthlyRent),
          securityDeposit: Math.max(0, Math.round(securityDeposit)),
          availableRooms: Math.max(1, Math.round(availableRooms)),
          totalRooms: Math.max(1, Math.round(totalRooms)),
          furnishing,
          city: city.slice(0, 60),
          locality: locality.slice(0, 100),
          landmarkNote: String(b.landmarkNote || '').slice(0, 160),
          latitude: lat,
          longitude: lng,
          availableFrom: availableFrom.slice(0, 20),
          description: description.slice(0, 2000),
          amenities,
          isOccupied: false,
          isDemo: false,
        })
        .returning();

      const listing = created[0];
      const rawPhotos: string[] = Array.isArray(b.photos) ? b.photos : [];
      const cleanPhotos = rawPhotos.map(sanitizeUrl).filter(Boolean).slice(0, 6);

      const savedPhotos = [];
      for (let i = 0; i < cleanPhotos.length; i++) {
        const p = await db
          .insert(listingPhotos)
          .values({
            listingId: listing.id,
            photoUrl: cleanPhotos[i],
            sortOrder: i,
          })
          .returning();
        savedPhotos.push(p[0]);
      }

      res.status(201).json({ listing: { ...listing, photos: savedPhotos } });
    } catch (error) {
      console.error('POST /api/listings error:', error);
      res.status(500).json({ error: 'Failed to create listing.' });
    }
  });

  router.put('/listings/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const listingId = req.params.id;
      const existing = await db
        .select()
        .from(listings)
        .where(eq(listings.id, listingId))
        .limit(1);

      if (existing.length === 0) {
        return res.status(404).json({ error: 'Listing not found.' });
      }
      if (existing[0].ownerId !== req.authUser!.id) {
        return res.status(403).json({ error: 'You can only edit your own listings.' });
      }

      const b = req.body || {};
      const updates: Record<string, unknown> = { updatedAt: new Date() };

      if (typeof b.title === 'string' && b.title.trim()) {
        updates.title = b.title.trim().slice(0, 140);
      }
      if (typeof b.propertyType === 'string' && b.propertyType.trim()) {
        updates.propertyType = b.propertyType.trim();
      }
      if (typeof b.monthlyRent === 'number' && b.monthlyRent >= 1000) {
        updates.monthlyRent = Math.round(b.monthlyRent);
      }
      if (typeof b.securityDeposit === 'number' && b.securityDeposit >= 0) {
        updates.securityDeposit = Math.round(b.securityDeposit);
      }
      if (typeof b.availableRooms === 'number' && b.availableRooms >= 0) {
        updates.availableRooms = Math.round(b.availableRooms);
      }
      if (typeof b.furnishing === 'string' && b.furnishing.trim()) {
        updates.furnishing = b.furnishing.trim();
      }
      if (typeof b.city === 'string' && b.city.trim()) {
        updates.city = b.city.trim().slice(0, 60);
      }
      if (typeof b.locality === 'string' && b.locality.trim()) {
        updates.locality = b.locality.trim().slice(0, 100);
      }
      if (typeof b.landmarkNote === 'string') {
        updates.landmarkNote = b.landmarkNote.trim().slice(0, 160);
      }
      if (typeof b.availableFrom === 'string' && b.availableFrom.trim()) {
        updates.availableFrom = b.availableFrom.trim().slice(0, 20);
      }
      if (typeof b.description === 'string' && b.description.trim()) {
        updates.description = b.description.trim().slice(0, 2000);
      }
      if (Array.isArray(b.amenities)) {
        updates.amenities = b.amenities
          .map((a: unknown) => String(a).trim())
          .filter(Boolean)
          .slice(0, 12);
      }
      if (typeof b.isOccupied === 'boolean') {
        updates.isOccupied = b.isOccupied;
      }

      const updated = await db
        .update(listings)
        .set(updates)
        .where(eq(listings.id, listingId))
        .returning();

      if (Array.isArray(b.photos)) {
        await db.delete(listingPhotos).where(eq(listingPhotos.listingId, listingId));
        const cleanPhotos = b.photos
          .map((u: unknown) => sanitizeUrl(String(u)))
          .filter(Boolean)
          .slice(0, 6);
        for (let i = 0; i < cleanPhotos.length; i++) {
          await db.insert(listingPhotos).values({
            listingId,
            photoUrl: cleanPhotos[i],
            sortOrder: i,
          });
        }
      }

      const photos = await db
        .select()
        .from(listingPhotos)
        .where(eq(listingPhotos.listingId, listingId))
        .orderBy(listingPhotos.sortOrder);

      res.json({ listing: { ...updated[0], photos } });
    } catch (error) {
      console.error('PUT /api/listings/:id error:', error);
      res.status(500).json({ error: 'Failed to update listing.' });
    }
  });

  router.delete('/listings/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const listingId = req.params.id;
      const existing = await db
        .select()
        .from(listings)
        .where(eq(listings.id, listingId))
        .limit(1);

      if (existing.length === 0) {
        return res.status(404).json({ error: 'Listing not found.' });
      }
      if (existing[0].ownerId !== req.authUser!.id) {
        return res.status(403).json({ error: 'You can only delete your own listings.' });
      }

      await db.delete(listings).where(eq(listings.id, listingId));
      res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE /api/listings/:id error:', error);
      res.status(500).json({ error: 'Failed to delete listing.' });
    }
  });

  // Express interest on a listing -> records a like to the listing owner
  router.post(
    '/listings/:id/interest',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const listingId = req.params.id;
        const rows = await db
          .select()
          .from(listings)
          .where(eq(listings.id, listingId))
          .limit(1);
        if (rows.length === 0) {
          return res.status(404).json({ error: 'Listing not found.' });
        }
        const listing = rows[0];
        if (listing.ownerId === req.authUser!.id) {
          return res.status(400).json({ error: 'This is your own listing.' });
        }

        await db
          .insert(likes)
          .values({
            fromUserId: req.authUser!.id,
            toUserId: listing.ownerId,
            decision: 'like',
          })
          .onConflictDoUpdate({
            target: [likes.fromUserId, likes.toUserId],
            set: { decision: 'like', createdAt: new Date() },
          });

        const ownerRows = await db
          .select()
          .from(users)
          .where(eq(users.id, listing.ownerId))
          .limit(1);

        let matched = false;
        if (ownerRows[0]?.isDemo) {
          const [userOneId, userTwoId] =
            req.authUser!.id < listing.ownerId
              ? [req.authUser!.id, listing.ownerId]
              : [listing.ownerId, req.authUser!.id];
          await db
            .insert(matches)
            .values({ userOneId, userTwoId, compatibilityScore: 82 })
            .onConflictDoNothing();
          matched = true;
        } else {
          const mutual = await db
            .select()
            .from(likes)
            .where(
              and(
                eq(likes.fromUserId, listing.ownerId),
                eq(likes.toUserId, req.authUser!.id),
                eq(likes.decision, 'like')
              )
            )
            .limit(1);
          if (mutual.length > 0) {
            const [userOneId, userTwoId] =
              req.authUser!.id < listing.ownerId
                ? [req.authUser!.id, listing.ownerId]
                : [listing.ownerId, req.authUser!.id];
            await db
              .insert(matches)
              .values({ userOneId, userTwoId, compatibilityScore: 80 })
              .onConflictDoNothing();
            matched = true;
          }
        }

        res.json({
          expressed: true,
          matched,
          message: matched
            ? 'Interest noted — you matched with the host! Open Matches & Chat to connect.'
            : 'Interest sent! Chat unlocks automatically once the host likes your profile back.',
        });
      } catch (error) {
        console.error('Express interest error:', error);
        res.status(500).json({ error: 'Failed to express interest.' });
      }
    }
  );

  // Saved Listings
  router.get('/saved-listings', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const saved = await db
        .select({
          savedId: savedListings.id,
          listing: listings,
        })
        .from(savedListings)
        .innerJoin(listings, eq(savedListings.listingId, listings.id))
        .where(eq(savedListings.userId, req.authUser!.id))
        .orderBy(desc(savedListings.createdAt));

      const ids = saved.map((s) => s.listing.id);
      const photos =
        ids.length > 0
          ? await db
              .select()
              .from(listingPhotos)
              .where(inArray(listingPhotos.listingId, ids))
              .orderBy(listingPhotos.sortOrder)
          : [];

      const byId: Record<string, typeof photos> = {};
      for (const p of photos) {
        if (!byId[p.listingId]) byId[p.listingId] = [];
        byId[p.listingId].push(p);
      }

      res.json({
        listings: saved.map((s) => ({
          ...s.listing,
          photos: byId[s.listing.id] || [],
          isSaved: true,
        })),
      });
    } catch (error) {
      console.error('GET /api/saved-listings error:', error);
      res.status(500).json({ error: 'Failed to load saved listings.' });
    }
  });

  router.post(
    '/saved-listings/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        await db
          .insert(savedListings)
          .values({
            userId: req.authUser!.id,
            listingId: req.params.id,
          })
          .onConflictDoNothing();
        res.json({ saved: true });
      } catch (error) {
        console.error('Save listing error:', error);
        res.status(500).json({ error: 'Failed to save listing.' });
      }
    }
  );

  router.delete(
    '/saved-listings/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        await db
          .delete(savedListings)
          .where(
            and(
              eq(savedListings.userId, req.authUser!.id),
              eq(savedListings.listingId, req.params.id)
            )
          );
        res.json({ saved: false });
      } catch (error) {
        console.error('Unsave listing error:', error);
        res.status(500).json({ error: 'Failed to remove saved listing.' });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // MATCHES & REAL-TIME MESSAGING
  // ---------------------------------------------------------------------------
  router.get('/matches', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.authUser!.id;
      const [matchRows, blockRows] = await Promise.all([
        db
          .select()
          .from(matches)
          .where(or(eq(matches.userOneId, userId), eq(matches.userTwoId, userId)))
          .orderBy(desc(matches.createdAt)),
        db
          .select()
          .from(reportsBlocks)
          .where(
            and(
              eq(reportsBlocks.actionType, 'block'),
              or(
                eq(reportsBlocks.reporterId, userId),
                eq(reportsBlocks.targetUserId, userId)
              )
            )
          ),
      ]);

      const blockedSet = new Set<string>();
      for (const b of blockRows) {
        if (b.reporterId === userId && b.targetUserId) blockedSet.add(b.targetUserId);
        if (b.targetUserId === userId) blockedSet.add(b.reporterId);
      }

      const partnerIds = matchRows
        .map((m) => (m.userOneId === userId ? m.userTwoId : m.userOneId))
        .filter((pid) => !blockedSet.has(pid));

      if (partnerIds.length === 0) {
        return res.json({ matches: [] });
      }

      const [partnerUsers, partnerProfiles, partnerLifestyles, matchMessages] =
        await Promise.all([
          db.select().from(users).where(inArray(users.id, partnerIds)),
          db.select().from(profiles).where(inArray(profiles.userId, partnerIds)),
          db
            .select()
            .from(lifestylePreferences)
            .where(inArray(lifestylePreferences.userId, partnerIds)),
          db
            .select()
            .from(messages)
            .where(
              inArray(
                messages.matchId,
                matchRows.map((m) => m.id)
              )
            )
            .orderBy(desc(messages.createdAt)),
        ]);

      const userById = Object.fromEntries(partnerUsers.map((u) => [u.id, u]));
      const profileById = Object.fromEntries(partnerProfiles.map((p) => [p.userId, p]));
      const lifestyleById = Object.fromEntries(
        partnerLifestyles.map((l) => [l.userId, l])
      );

      const lastMsgByMatch: Record<string, (typeof matchMessages)[number]> = {};
      const unreadByMatch: Record<string, number> = {};
      for (const msg of matchMessages) {
        if (!lastMsgByMatch[msg.matchId]) lastMsgByMatch[msg.matchId] = msg;
        if (msg.senderId !== userId && !msg.isRead) {
          unreadByMatch[msg.matchId] = (unreadByMatch[msg.matchId] || 0) + 1;
        }
      }

      const enriched = matchRows
        .filter((m) => {
          const pid = m.userOneId === userId ? m.userTwoId : m.userOneId;
          return !blockedSet.has(pid);
        })
        .map((m) => {
          const pid = m.userOneId === userId ? m.userTwoId : m.userOneId;
          const u = userById[pid];
          const p = profileById[pid];
          const l = lifestyleById[pid];
          return {
            matchId: m.id,
            compatibilityScore: m.compatibilityScore,
            createdAt: m.createdAt,
            unreadCount: unreadByMatch[m.id] || 0,
            lastMessage: lastMsgByMatch[m.id] || null,
            partner: {
              userId: pid,
              fullName: p?.fullName || 'RoomSync Member',
              age: p?.dateOfBirth ? computeAge(p.dateOfBirth) : 24,
              photoUrl: p?.photoUrl || '',
              occupation: p?.occupation || '',
              organization: p?.organization || '',
              city: p?.city || '',
              preferredLocality: p?.preferredLocality || '',
              monthlyBudget: p?.monthlyBudget || 0,
              identityVerified: Boolean(u?.identityVerified),
              isDemo: Boolean(u?.isDemo),
              lifestyle: l || null,
            },
          };
        });

      res.json({ matches: enriched });
    } catch (error) {
      console.error('GET /api/matches error:', error);
      res.status(500).json({ error: 'Failed to load matches.' });
    }
  });

  router.get(
    '/matches/:matchId/messages',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const userId = req.authUser!.id;
        const matchId = req.params.matchId;

        const matchRows = await db
          .select()
          .from(matches)
          .where(eq(matches.id, matchId))
          .limit(1);

        if (matchRows.length === 0) {
          return res.status(404).json({ error: 'Match not found.' });
        }
        const match = matchRows[0];
        if (match.userOneId !== userId && match.userTwoId !== userId) {
          return res.status(403).json({ error: 'Access denied to this conversation.' });
        }

        // Mark incoming unread messages as read
        await db
          .update(messages)
          .set({ isRead: true })
          .where(
            and(
              eq(messages.matchId, matchId),
              ne(messages.senderId, userId),
              eq(messages.isRead, false)
            )
          );

        const partnerId =
          match.userOneId === userId ? match.userTwoId : match.userOneId;
        broadcast([partnerId], {
          type: 'messages:read',
          matchId,
          readerId: userId,
        });

        const msgRows = await db
          .select()
          .from(messages)
          .where(eq(messages.matchId, matchId))
          .orderBy(messages.createdAt);

        const sharedIds = msgRows
          .map((m) => m.sharedListingId)
          .filter((id): id is string => Boolean(id));

        const sharedListings =
          sharedIds.length > 0
            ? await db
                .select()
                .from(listings)
                .where(inArray(listings.id, sharedIds))
            : [];
        const listingById = Object.fromEntries(sharedListings.map((l) => [l.id, l]));

        res.json({
          messages: msgRows.map((m) => ({
            ...m,
            sharedListing: m.sharedListingId
              ? listingById[m.sharedListingId] || null
              : null,
          })),
        });
      } catch (error) {
        console.error('GET /api/matches/:matchId/messages error:', error);
        res.status(500).json({ error: 'Failed to load chat history.' });
      }
    }
  );

  router.post(
    '/matches/:matchId/messages',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const userId = req.authUser!.id;
        const matchId = req.params.matchId;
        const content = String(req.body?.content || '').trim();
        const sharedListingId = req.body?.sharedListingId
          ? String(req.body.sharedListingId).trim()
          : null;

        if (!content && !sharedListingId) {
          return res.status(400).json({ error: 'Message content cannot be empty.' });
        }

        const matchRows = await db
          .select()
          .from(matches)
          .where(eq(matches.id, matchId))
          .limit(1);
        if (matchRows.length === 0) {
          return res.status(404).json({ error: 'Match not found.' });
        }
        const match = matchRows[0];
        if (match.userOneId !== userId && match.userTwoId !== userId) {
          return res.status(403).json({ error: 'Access denied to this conversation.' });
        }

        const partnerId =
          match.userOneId === userId ? match.userTwoId : match.userOneId;

        const blockCheck = await db
          .select()
          .from(reportsBlocks)
          .where(
            and(
              eq(reportsBlocks.actionType, 'block'),
              or(
                and(
                  eq(reportsBlocks.reporterId, userId),
                  eq(reportsBlocks.targetUserId, partnerId)
                ),
                and(
                  eq(reportsBlocks.reporterId, partnerId),
                  eq(reportsBlocks.targetUserId, userId)
                )
              )
            )
          )
          .limit(1);

        if (blockCheck.length > 0) {
          return res.status(403).json({ error: 'Messaging is disabled for blocked users.' });
        }

        let sharedListingObj = null;
        if (sharedListingId) {
          const lRows = await db
            .select()
            .from(listings)
            .where(eq(listings.id, sharedListingId))
            .limit(1);
          if (lRows.length > 0) {
            sharedListingObj = lRows[0];
          }
        }

        const inserted = await db
          .insert(messages)
          .values({
            matchId,
            senderId: userId,
            content: content.slice(0, 2000) || 'Shared a flat listing',
            sharedListingId: sharedListingObj ? sharedListingObj.id : null,
            isRead: false,
          })
          .returning();

        const msgPayload = {
          ...inserted[0],
          sharedListing: sharedListingObj,
        };

        broadcast([userId, partnerId], {
          type: 'message:new',
          matchId,
          message: msgPayload,
        });

        res.status(201).json({ message: msgPayload });
      } catch (error) {
        console.error('POST /api/matches/:matchId/messages error:', error);
        res.status(500).json({ error: 'Failed to send message.' });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // SAFETY: BLOCK & REPORT
  // ---------------------------------------------------------------------------
  router.post(
    '/safety/report-block',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const reporterId = req.authUser!.id;
        const actionType = String(req.body?.actionType || '').trim();
        const reason = String(req.body?.reason || '').trim();
        const details = String(req.body?.details || '').trim();
        const targetUserId = req.body?.targetUserId
          ? String(req.body.targetUserId).trim()
          : null;
        const targetListingId = req.body?.targetListingId
          ? String(req.body.targetListingId).trim()
          : null;

        if (!['block', 'report'].includes(actionType) || !reason) {
          return res.status(400).json({ error: 'Action type and reason are required.' });
        }
        if (!targetUserId && !targetListingId) {
          return res.status(400).json({ error: 'Target user or listing is required.' });
        }

        const created = await db
          .insert(reportsBlocks)
          .values({
            reporterId,
            targetUserId,
            targetListingId,
            actionType,
            reason: reason.slice(0, 120),
            details: details.slice(0, 1000),
          })
          .returning();

        res.status(201).json({ record: created[0] });
      } catch (error) {
        console.error('Safety report/block error:', error);
        res.status(500).json({ error: 'Failed to submit safety report.' });
      }
    }
  );

  router.get('/safety/blocks', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          id: reportsBlocks.id,
          targetUserId: reportsBlocks.targetUserId,
          reason: reportsBlocks.reason,
          createdAt: reportsBlocks.createdAt,
          fullName: profiles.fullName,
        })
        .from(reportsBlocks)
        .leftJoin(profiles, eq(profiles.userId, reportsBlocks.targetUserId))
        .where(
          and(
            eq(reportsBlocks.reporterId, req.authUser!.id),
            eq(reportsBlocks.actionType, 'block')
          )
        );
      res.json({ blocks: rows });
    } catch (error) {
      console.error('GET /api/safety/blocks error:', error);
      res.status(500).json({ error: 'Failed to load blocked users.' });
    }
  });

  router.delete(
    '/safety/blocks/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        await db
          .delete(reportsBlocks)
          .where(
            and(
              eq(reportsBlocks.id, req.params.id),
              eq(reportsBlocks.reporterId, req.authUser!.id)
            )
          );
        res.json({ unblocked: true });
      } catch (error) {
        console.error('Unblock error:', error);
        res.status(500).json({ error: 'Failed to unblock user.' });
      }
    }
  );

  return router;
}
