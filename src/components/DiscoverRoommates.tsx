import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Flag,
  Heart,
  Info,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AppRoute, DiscoverProfile } from '../types/roomsync.ts';
import { ProfileAvatar } from './AvatarOrVisual.tsx';

interface DiscoverRoommatesProps {
  initialCity?: string;
  initialLocality?: string;
  initialBudget?: string;
  onNavigate: (route: AppRoute) => void;
}

export const DiscoverRoommates: React.FC<DiscoverRoommatesProps> = ({
  initialCity = '',
  initialLocality = '',
  initialBudget = '',
  onNavigate,
}) => {
  const { user, apiFetch } = useAuth();
  const [profiles, setProfiles] = useState<DiscoverProfile[]>([]);
  const [hasCompletedQuestionnaire, setHasCompletedQuestionnaire] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [matchBanner, setMatchBanner] = useState<string | null>(null);

  // Filters
  const [city, setCity] = useState(initialCity);
  const [locality, setLocality] = useState(initialLocality);
  const [maxBudget, setMaxBudget] = useState(initialBudget);
  const [minAge, setMinAge] = useState('');
  const [maxAge, setMaxAge] = useState('');
  const [smoking, setSmoking] = useState('');
  const [food, setFood] = useState('');
  const [sleepingSchedule, setSleepingSchedule] = useState('');
  const [occupation, setOccupation] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Selected profile modal
  const [selected, setSelected] = useState<DiscoverProfile | null>(null);
  const [reportTarget, setReportTarget] = useState<DiscoverProfile | null>(null);
  const [reportReason, setReportReason] = useState('Suspicious or misleading profile');
  const [reportDetails, setReportDetails] = useState('');
  const [safetyMsg, setSafetyMsg] = useState<string | null>(null);

  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (city.trim()) params.set('city', city.trim());
      if (locality.trim()) params.set('locality', locality.trim());
      if (maxBudget.trim()) params.set('maxBudget', maxBudget.trim());
      if (minAge.trim()) params.set('minAge', minAge.trim());
      if (maxAge.trim()) params.set('maxAge', maxAge.trim());
      if (smoking) params.set('smoking', smoking);
      if (food) params.set('food', food);
      if (sleepingSchedule) params.set('sleepingSchedule', sleepingSchedule);
      if (occupation) params.set('occupation', occupation);

      const data = await apiFetch<{
        profiles: DiscoverProfile[];
        hasCompletedQuestionnaire: boolean;
      }>(`/api/discover?${params.toString()}`);

      setProfiles(data.profiles);
      setHasCompletedQuestionnaire(data.hasCompletedQuestionnaire);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load roommate recommendations.'
      );
    } finally {
      setLoading(false);
    }
  }, [
    apiFetch,
    city,
    locality,
    maxBudget,
    minAge,
    maxAge,
    smoking,
    food,
    sleepingSchedule,
    occupation,
  ]);

  useEffect(() => {
    fetchCandidates();
  }, [fetchCandidates]);

  const handleDecision = async (
    candidate: DiscoverProfile,
    decision: 'like' | 'pass'
  ) => {
    if (!user) {
      onNavigate('auth');
      return;
    }
    try {
      const res = await apiFetch<{
        matched: boolean;
        decision: 'like' | 'pass';
        compatibilityScore?: number;
      }>('/api/discover/decision', {
        method: 'POST',
        body: JSON.stringify({ toUserId: candidate.userId, decision }),
      });

      setProfiles((prev) =>
        prev.map((p) =>
          p.userId === candidate.userId
            ? { ...p, myDecision: decision, isMatched: res.matched || p.isMatched }
            : p
        )
      );

      if (selected?.userId === candidate.userId) {
        setSelected((prev) =>
          prev
            ? { ...prev, myDecision: decision, isMatched: res.matched || prev.isMatched }
            : null
        );
      }

      if (res.matched) {
        setMatchBanner(
          `Mutual Match with ${candidate.fullName} (${res.compatibilityScore ?? candidate.compatibility?.score ?? 0}% compatible). Chat is now unlocked.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save decision.');
    }
  };

  const handleBlock = async (candidate: DiscoverProfile) => {
    if (!user) return;
    try {
      await apiFetch('/api/safety/report-block', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: candidate.userId,
          actionType: 'block',
          reason: 'User blocked from discovery',
        }),
      });
      setProfiles((prev) => prev.filter((p) => p.userId !== candidate.userId));
      setSelected(null);
      setSafetyMsg(`${candidate.fullName} has been blocked and hidden.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to block user.');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      await apiFetch('/api/safety/report-block', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: reportTarget.userId,
          actionType: 'report',
          reason: reportReason,
          details: reportDetails,
        }),
      });
      setReportTarget(null);
      setReportDetails('');
      setSafetyMsg('Report submitted for safety review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] tracking-tight">
            Discover Compatible Roommates
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Ranked by weighted lifestyle habits, budget alignment, and daily routine compatibility.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-[#0F1E36] hover:bg-slate-50 self-start cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#0D9488]" />
          {showFilters ? 'Hide Filters' : 'Filter Roommates'}
        </button>
      </div>

      {/* Onboarding prompt if signed in without questionnaire */}
      {user && !hasCompletedQuestionnaire && (
        <div className="mb-6 p-4 rounded-2xl bg-teal-50/70 border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-sm text-[#0F1E36]">
            <strong>Complete your 10-step Lifestyle Questionnaire</strong> to unlock personalized compatibility percentages and strict filters.
          </div>
          <button
            type="button"
            onClick={() => onNavigate('questionnaire')}
            className="px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Set My Lifestyle
          </button>
        </div>
      )}

      {!user && (
        <div className="mb-6 p-4 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-sm text-slate-700">
            Sign in and complete your lifestyle questionnaire to see personalized match percentages and send mutual match requests.
          </div>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-4 py-2 rounded-xl bg-[#0F1E36] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In to Match
          </button>
        </div>
      )}

      {matchBanner && (
        <div className="mb-6 p-4 rounded-2xl bg-teal-50 border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-medium text-teal-950">
            <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0" />
            <span>{matchBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('matches')}
            className="px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Matches & Chat
          </button>
        </div>
      )}

      {safetyMsg && (
        <div className="mb-6 p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-800 flex items-center justify-between">
          <span>{safetyMsg}</span>
          <button type="button" onClick={() => setSafetyMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      {showFilters && (
        <div className="mb-8 bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Bengaluru, Mumbai..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Locality</label>
            <input
              type="text"
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              placeholder="Indiranagar, Bandra..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Max Budget (INR/mo)
            </label>
            <input
              type="number"
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              placeholder="25000"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Occupation</label>
            <select
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Any Occupation</option>
              <option value="Working Professional">Working Professional</option>
              <option value="Student">Student</option>
              <option value="Freelancer">Freelancer</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Smoking Preference
            </label>
            <select
              value={smoking}
              onChange={(e) => setSmoking(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Any</option>
              <option value="Non-Smoker">Non-Smoker</option>
              <option value="Occasionally">Occasionally</option>
              <option value="Regularly">Regularly</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Food Preference
            </label>
            <select
              value={food}
              onChange={(e) => setFood(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Any</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Non-Vegetarian">Non-Vegetarian</option>
              <option value="Both">Both</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Sleep Schedule
            </label>
            <select
              value={sleepingSchedule}
              onChange={(e) => setSleepingSchedule(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Any</option>
              <option value="Early Bird">Early Bird</option>
              <option value="Night Owl">Night Owl</option>
              <option value="Flexible">Flexible</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Min Age</label>
              <input
                type="number"
                value={minAge}
                onChange={(e) => setMinAge(e.target.value)}
                placeholder="18"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Max Age</label>
              <input
                type="number"
                value={maxAge}
                onChange={(e) => setMaxAge(e.target.value)}
                placeholder="35"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Loading skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-2xl p-6 animate-pulse space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-slate-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-slate-200 rounded w-2/3" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              </div>
              <div className="h-16 bg-slate-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : profiles.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-[#0F1E36]">
            No matching roommates found
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
            Try relaxing one of your location, budget, or strict lifestyle filters to see more people looking in your city.
          </p>
          <button
            type="button"
            onClick={() => {
              setCity('');
              setLocality('');
              setMaxBudget('');
              setMinAge('');
              setMaxAge('');
              setSmoking('');
              setFood('');
              setSleepingSchedule('');
              setOccupation('');
            }}
            className="mt-5 px-5 py-2.5 rounded-xl bg-[#0F1E36] text-white text-sm font-medium cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {profiles.map((p) => (
            <article
              key={p.userId}
              className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between hover:border-slate-300 transition-colors"
            >
              <div>
                {/* Card Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <ProfileAvatar
                      src={p.photoUrl}
                      name={p.fullName}
                      className="w-14 h-14 rounded-2xl text-base"
                    />
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-bold text-[#0F1E36] truncate">
                        {p.fullName}, <span className="tabular-nums font-normal">{p.age}</span>
                      </h2>
                      <p className="text-xs text-slate-600 truncate">
                        {p.occupation}
                        {p.organization ? ` · ${p.organization}` : ''}
                      </p>
                    </div>
                  </div>

                  {p.compatibility && (
                    <div className="text-right shrink-0">
                      <div className="font-mono text-lg font-bold tabular-nums text-[#0D9488]">
                        {p.compatibility.score}%
                      </div>
                      <div className="text-[11px] text-slate-500">Match</div>
                    </div>
                  )}
                </div>

                {/* Unboxed metadata line */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                  <span className="font-medium text-[#0F1E36]">
                    {p.preferredLocality}, {p.city}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-medium text-[#0F1E36]">
                    ₹{p.monthlyBudget.toLocaleString('en-IN')}/mo
                  </span>
                  {p.isDemo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500">Demo Profile</span>
                    </>
                  )}
                  {p.identityVerified && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#0D9488] font-medium">ID Verified</span>
                    </>
                  )}
                </div>

                <p className="mt-3 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                  {p.aboutMe || `Looking for a ${p.preferredRoomType.toLowerCase()} in ${p.preferredLocality}.`}
                </p>

                {/* Lifestyle Highlights as clean text rows */}
                {p.lifestyle && (
                  <div className="mt-4 text-xs text-slate-600 space-y-1">
                    <div>
                      <span className="text-slate-400">Routine:</span>{' '}
                      {p.lifestyle.sleepingSchedule} · {p.lifestyle.cleanliness}
                    </div>
                    <div>
                      <span className="text-slate-400">Habits:</span>{' '}
                      {p.lifestyle.foodPreference} · {p.lifestyle.smokingHabits}
                    </div>
                  </div>
                )}
              </div>

              {/* Card Actions */}
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDecision(p, 'pass')}
                  disabled={p.myDecision === 'pass'}
                  aria-label={`Pass on ${p.fullName}`}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    p.myDecision === 'pass'
                      ? 'border-slate-200 bg-slate-50 text-slate-400'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Pass
                </button>

                <button
                  type="button"
                  onClick={() => handleDecision(p, 'like')}
                  disabled={p.myDecision === 'like'}
                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    p.isMatched
                      ? 'bg-[#0D9488] text-white'
                      : p.myDecision === 'like'
                      ? 'bg-teal-50 text-[#0F766E] border border-teal-200'
                      : 'bg-[#0F1E36] hover:bg-[#172B4D] text-white'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" />
                  {p.isMatched ? 'Matched' : p.myDecision === 'like' ? 'Liked' : 'Like'}
                </button>

                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-medium text-[#0F1E36] hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  View Profile
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Full Profile + Compatibility Breakdown Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <ProfileAvatar
                  src={selected.photoUrl}
                  name={selected.fullName}
                  className="w-16 h-16 rounded-2xl text-lg"
                />
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F1E36]">
                    {selected.fullName}, {selected.age}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {selected.occupation}
                    {selected.organization ? ` · ${selected.organization}` : ''}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {selected.preferredLocality}, {selected.city} · Budget ₹
                    {selected.monthlyBudget.toLocaleString('en-IN')}/mo
                    {selected.isDemo ? ' · Demo Profile' : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close profile dialog"
                onClick={() => setSelected(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-5 space-y-6">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">About</h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {selected.aboutMe || 'No bio provided yet.'}
                </p>
                <div className="mt-3 text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                  <span>Preferred Flat: {selected.preferredPropertyType}</span>
                  <span>Room: {selected.preferredRoomType}</span>
                  <span>Furnishing: {selected.furnishingPreference}</span>
                  <span>Schedule: {selected.workStudyTiming}</span>
                </div>
              </div>

              {/* Compatibility Breakdown */}
              {selected.compatibility ? (
                <div className="border-t border-slate-100 pt-5">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0F1E36]">
                        Compatibility Breakdown
                      </h3>
                      <p className="text-xs text-slate-500">
                        Calculated as Sum(Parameter Weight × Similarity Score). Missing answers count as 0.
                      </p>
                    </div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-[#0D9488]">
                      {selected.compatibility.score}%
                    </div>
                  </div>

                  <div className="space-y-3">
                    {selected.compatibility.breakdown.map((factor) => (
                      <div
                        key={factor.key}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200/80"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-[#0F1E36]">
                          <span>
                            {factor.label} ({factor.weightPercent}% weight)
                          </span>
                          <span className="font-mono tabular-nums text-[#0D9488]">
                            +{factor.weightedPoints} / {factor.weightPercent} pts
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-600">
                          You: <strong>{factor.userValue}</strong> · {selected.fullName.split(' ')[0]}:{' '}
                          <strong>{factor.candidateValue}</strong>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {factor.explanation}
                        </p>
                      </div>
                    ))}
                  </div>

                  <p className="mt-4 text-[11px] text-slate-500 flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                    <span>{selected.compatibility.disclaimer}</span>
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                  Sign in and complete your Lifestyle Questionnaire to view your 8-factor compatibility breakdown with {selected.fullName}.
                </div>
              )}
            </div>

            <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              {user ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setReportTarget(selected)}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Report
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBlock(selected)}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Block User
                  </button>
                </div>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2.5">
                {selected.isMatched ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(null);
                      onNavigate('matches');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#0D9488] text-white text-sm font-semibold cursor-pointer"
                  >
                    Message {selected.fullName.split(' ')[0]}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDecision(selected, 'like')}
                    className="px-5 py-2.5 rounded-xl bg-[#0F1E36] text-white text-sm font-semibold cursor-pointer"
                  >
                    {selected.myDecision === 'like' ? 'Liked · Awaiting Match' : 'Send Like'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Report User Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-[#0F1E36]">
              Report {reportTarget.fullName}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Reason
              </label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="Suspicious or misleading profile">
                  Suspicious or misleading profile
                </option>
                <option value="Broker or commercial spam">
                  Broker or commercial spam
                </option>
                <option value="Harassment or inappropriate behavior">
                  Harassment or inappropriate behavior
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Additional Details
              </label>
              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Share helpful context for our safety team..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
