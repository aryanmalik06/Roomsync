import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  LogOut,
  Shield,
  Sliders,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AppRoute, ListingItem } from '../types/roomsync.ts';
import { ListingImage, ProfileAvatar } from './AvatarOrVisual.tsx';

interface UserDashboardProps {
  onNavigate: (route: AppRoute) => void;
}

type DashboardTab =
  | 'overview'
  | 'listings'
  | 'saved'
  | 'verification'
  | 'privacy';

interface BlockedRecord {
  id: string;
  targetUserId: string | null;
  reason: string;
  fullName: string | null;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({ onNavigate }) => {
  const { user, profile, lifestyle, apiFetch, refreshMe, logout } = useAuth();
  const [tab, setTab] = useState<DashboardTab>('overview');
  const [myListings, setMyListings] = useState<ListingItem[]>([]);
  const [savedListings, setSavedListings] = useState<ListingItem[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<BlockedRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Verification inputs
  const [emailCode, setEmailCode] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [idLast4, setIdLast4] = useState('');

  // Account delete confirmation
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadDashboardData = useCallback(async () => {
    if (!user) return;
    try {
      const [mine, saved, blocks] = await Promise.all([
        apiFetch<{ listings: ListingItem[] }>('/api/my/listings'),
        apiFetch<{ listings: ListingItem[] }>('/api/saved-listings'),
        apiFetch<{ blocks: BlockedRecord[] }>('/api/safety/blocks'),
      ]);
      setMyListings(mine.listings);
      setSavedListings(saved.listings);
      setBlockedUsers(blocks.blocks);
    } catch {
      // ignore partial failure
    }
  }, [apiFetch, user]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0F1E36]">
          Your RoomSync Dashboard
        </h1>
        <p className="text-sm text-slate-600 mt-2 mb-6">
          Sign in to manage your profile, lifestyle preferences, flat listings, and verification settings.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="px-6 py-3 rounded-xl bg-[#0F1E36] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  const handleRequestEmailCode = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ verificationCodePreview?: string; message: string }>(
        '/api/auth/resend-verification',
        { method: 'POST' }
      );
      if (res.verificationCodePreview) setPreviewCode(res.verificationCodePreview);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send code.');
    }
  };

  const handleVerifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ code: emailCode }),
      });
      await refreshMe();
      setNotice('Email verified successfully.');
      setEmailCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid code.');
    }
  };

  const handleIdentityVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/me/settings', {
        method: 'PUT',
        body: JSON.stringify({
          requestIdentityVerification: true,
          idDocumentLast4: idLast4,
        }),
      });
      await refreshMe();
      setNotice('Optional identity verification completed.');
      setIdLast4('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const handlePrivacyToggle = async (
    field: 'privacyHideExactAddress' | 'privacyProfileVisible',
    value: boolean
  ) => {
    try {
      await apiFetch('/api/me/settings', {
        method: 'PUT',
        body: JSON.stringify({ [field]: value }),
      });
      await refreshMe();
      setNotice('Privacy preference updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update setting.');
    }
  };

  const handleUnblock = async (blockId: string) => {
    try {
      await apiFetch(`/api/safety/blocks/${blockId}`, { method: 'DELETE' });
      setBlockedUsers((prev) => prev.filter((b) => b.id !== blockId));
      setNotice('User unblocked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unblock user.');
    }
  };

  const handleDeleteListing = async (id: string) => {
    try {
      await apiFetch(`/api/listings/${id}`, { method: 'DELETE' });
      setMyListings((prev) => prev.filter((l) => l.id !== id));
      setNotice('Listing removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete listing.');
    }
  };

  const handleUnsave = async (id: string) => {
    try {
      await apiFetch(`/api/saved-listings/${id}`, { method: 'DELETE' });
      setSavedListings((prev) => prev.filter((l) => l.id !== id));
    } catch {
      // ignore
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await apiFetch('/api/me', { method: 'DELETE' });
      await logout();
      onNavigate('landing');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete account.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header Summary */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-6">
        <div className="flex items-center gap-4">
          <ProfileAvatar
            src={profile?.photoUrl}
            name={profile?.fullName || user.email}
            className="w-16 h-16 rounded-2xl text-lg"
          />
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F1E36]">
              {profile?.fullName || 'Complete Your Profile'}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {user.email}
              {user.emailVerified ? ' · Email Verified' : ' · Email Unverified'}
              {user.identityVerified ? ' · ID Verified' : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('matches')}
            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer"
          >
            Matches & Chat
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              onNavigate('landing');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </div>

      {/* Segmented Dashboard Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto mb-6">
        {(
          [
            ['overview', 'Profile & Lifestyle'],
            ['listings', `My Listings (${myListings.length})`],
            ['saved', `Saved Flats (${savedListings.length})`],
            ['verification', 'Verification'],
            ['privacy', 'Privacy & Account'],
          ] as [DashboardTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === key
                ? 'bg-white text-[#0F1E36] shadow-xs font-semibold'
                : 'text-slate-600 hover:text-[#0F1E36]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="mb-5 p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-950">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F1E36]">
                My Profile
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('profile-edit')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Profile
              </button>
            </div>
            {profile ? (
              <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
                <div>
                  <dt className="text-slate-500">Occupation</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">{profile.occupation}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Organization</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">
                    {profile.organization || 'Not specified'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Target City</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">
                    {profile.preferredLocality}, {profile.city}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Monthly Budget</dt>
                  <dd className="font-mono font-semibold text-[#0F1E36] mt-0.5">
                    ₹{profile.monthlyBudget.toLocaleString('en-IN')}/mo
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Preferred Flat</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">
                    {profile.preferredPropertyType} · {profile.preferredRoomType}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Work / Study Timing</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">
                    {profile.workStudyTiming}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="text-sm text-slate-600">
                You haven't created your roommate profile yet.
                <button
                  type="button"
                  onClick={() => onNavigate('profile-edit')}
                  className="block mt-3 px-4 py-2 rounded-xl bg-[#0F1E36] text-white text-xs font-semibold cursor-pointer"
                >
                  Create Profile
                </button>
              </div>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F1E36]">
                My Lifestyle Preferences
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('questionnaire')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
                {lifestyle ? 'Edit Preferences' : 'Start Questionnaire'}
              </button>
            </div>
            {lifestyle ? (
              <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
                <div>
                  <dt className="text-slate-500">Sleep Schedule</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">
                    {lifestyle.sleepingSchedule} ({lifestyle.wakeUpTime})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Cleanliness</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">{lifestyle.cleanliness}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Smoking / Drinking</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">
                    {lifestyle.smokingHabits} · {lifestyle.drinkingHabits}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Food Preference</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">{lifestyle.foodPreference}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Parties & Guests</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">
                    Parties: {lifestyle.partyHabits} · Guests: {lifestyle.guestPreferences}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Space & Noise</dt>
                  <dd className="font-medium text-[#0F1E36] mt-0.5">
                    {lifestyle.personalSpace} · {lifestyle.noisePreference}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="text-sm text-slate-600">
                Complete the 10-step Lifestyle Questionnaire to unlock compatibility percentages.
                <button
                  type="button"
                  onClick={() => onNavigate('questionnaire')}
                  className="block mt-3 px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-semibold cursor-pointer"
                >
                  Complete Questionnaire
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB: MY LISTINGS */}
      {tab === 'listings' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-lg font-bold text-[#0F1E36]">My Flat Listings</h2>
            <button
              type="button"
              onClick={() => onNavigate('flats')}
              className="px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-semibold cursor-pointer"
            >
              Manage / Post Flat
            </button>
          </div>
          {myListings.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">
              You haven't posted any flat or room listings yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {myListings.map((item) => (
                <div
                  key={item.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <ListingImage
                      src={item.photos[0]?.photoUrl}
                      alt={item.title}
                      className="w-20 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div>
                      <div className="font-semibold text-sm text-[#0F1E36]">{item.title}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        {item.propertyType} · ₹{item.monthlyRent.toLocaleString('en-IN')}/mo ·{' '}
                        {item.isOccupied ? 'Occupied' : 'Available'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteListing(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-medium cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: SAVED FLATS */}
      {tab === 'saved' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-[#0F1E36] mb-4">
            Saved Flat Listings
          </h2>
          {savedListings.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">
              Bookmark flats while browsing to compare rent, locality, and commute options here.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {savedListings.map((item) => (
                <div
                  key={item.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <ListingImage
                      src={item.photos[0]?.photoUrl}
                      alt={item.title}
                      className="w-20 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div>
                      <div className="font-semibold text-sm text-[#0F1E36]">{item.title}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        {item.locality}, {item.city} · ₹{item.monthlyRent.toLocaleString('en-IN')}/mo
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('flats')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium cursor-pointer"
                    >
                      View in Flats
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUnsave(item.id)}
                      className="px-3 py-1.5 rounded-lg text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: VERIFICATION */}
      {tab === 'verification' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CheckCircle2
                className={`w-5 h-5 ${
                  user.emailVerified ? 'text-[#0D9488]' : 'text-slate-400'
                }`}
              />
              <h2 className="font-display text-base font-bold text-[#0F1E36]">
                Email Verification
              </h2>
            </div>
            {user.emailVerified ? (
              <p className="text-sm text-slate-600">
                Your email ({user.email}) is verified.
              </p>
            ) : (
              <form onSubmit={handleVerifyEmailCode} className="space-y-3">
                <p className="text-xs text-slate-600">
                  Verify your email to build trust with prospective flatmates.
                </p>
                {previewCode && (
                  <p className="text-xs font-mono bg-slate-50 p-2 rounded-lg border border-slate-200">
                    Preview code: <strong>{previewCode}</strong>
                  </p>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value)}
                    placeholder="6-digit code"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-semibold cursor-pointer"
                  >
                    Verify
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleRequestEmailCode}
                  className="text-xs text-[#0D9488] hover:underline cursor-pointer"
                >
                  Generate new verification code
                </button>
              </form>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <UserCheck
                className={`w-5 h-5 ${
                  user.identityVerified ? 'text-[#0D9488]' : 'text-slate-400'
                }`}
              />
              <h2 className="font-display text-base font-bold text-[#0F1E36]">
                Optional Identity Verification
              </h2>
            </div>
            {user.identityVerified ? (
              <p className="text-sm text-slate-600">
                Your profile displays an <strong>ID Verified</strong> indicator to matched users.
              </p>
            ) : (
              <form onSubmit={handleIdentityVerify} className="space-y-3">
                <p className="text-xs text-slate-600">
                  Optionally confirm the last 4 digits of a government ID to earn the verified profile indicator (never stored in plain text or shown publicly).
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    pattern="\d{4}"
                    required
                    value={idLast4}
                    onChange={(e) => setIdLast4(e.target.value)}
                    placeholder="Last 4 digits"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0F1E36] text-white text-xs font-semibold cursor-pointer"
                  >
                    Verify ID
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {/* TAB: PRIVACY & ACCOUNT */}
      {tab === 'privacy' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#0D9488]" />
              <h2 className="font-display text-lg font-bold text-[#0F1E36]">
                Privacy & Safety Controls
              </h2>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(user.privacyHideExactAddress ?? true)}
                onChange={(e) =>
                  handlePrivacyToggle('privacyHideExactAddress', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-[#0D9488]"
              />
              <div className="text-xs">
                <div className="font-semibold text-[#0F1E36]">
                  Hide exact flat address publicly
                </div>
                <div className="text-slate-600">
                  Only show locality and approximate area pins until you choose to share details in chat.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(user.privacyProfileVisible ?? true)}
                onChange={(e) =>
                  handlePrivacyToggle('privacyProfileVisible', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-[#0D9488]"
              />
              <div className="text-xs">
                <div className="font-semibold text-[#0F1E36]">
                  Visible in Roommate Discovery
                </div>
                <div className="text-slate-600">
                  Turn off temporarily once you have found your flatmate.
                </div>
              </div>
            </label>

            <div className="pt-3 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-600 mb-2">
                Blocked Users ({blockedUsers.length})
              </h3>
              {blockedUsers.length === 0 ? (
                <p className="text-xs text-slate-500">You have not blocked any users.</p>
              ) : (
                <div className="space-y-2">
                  {blockedUsers.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 text-xs"
                    >
                      <span>{b.fullName || 'Blocked Member'}</span>
                      <button
                        type="button"
                        onClick={() => handleUnblock(b.id)}
                        className="text-[#0D9488] font-medium hover:underline cursor-pointer"
                      >
                        Unblock
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="bg-white border border-red-200 rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-base font-bold text-red-900">
              Delete Account
            </h2>
            <p className="text-xs text-slate-600">
              Permanently remove your profile, lifestyle questionnaire, listings, matches, and messages from RoomSync.
            </p>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-4 py-2 rounded-xl border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
              >
                Delete My Account
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Permanent Deletion
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
