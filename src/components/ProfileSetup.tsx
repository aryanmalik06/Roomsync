import React, { useState } from 'react';
import { Camera, Check, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ProfileAvatar } from './AvatarOrVisual.tsx';

interface ProfileSetupProps {
  onSaved: () => void;
}

const INDIAN_CITIES = [
  'Bengaluru',
  'Mumbai',
  'Delhi NCR',
  'Pune',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Ahmedabad',
];

export const ProfileSetup: React.FC<ProfileSetupProps> = ({ onSaved }) => {
  const { profile, apiFetch, refreshMe } = useAuth();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [dateOfBirth, setDateOfBirth] = useState(profile?.dateOfBirth || '1999-05-15');
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl || '');
  const [gender, setGender] = useState(profile?.gender || '');
  const [occupation, setOccupation] = useState(profile?.occupation || 'Working Professional');
  const [organization, setOrganization] = useState(profile?.organization || '');
  const [city, setCity] = useState(profile?.city || 'Bengaluru');
  const [preferredLocality, setPreferredLocality] = useState(
    profile?.preferredLocality || 'Indiranagar'
  );
  const [aboutMe, setAboutMe] = useState(profile?.aboutMe || '');
  const [monthlyBudget, setMonthlyBudget] = useState(
    profile?.monthlyBudget ? String(profile.monthlyBudget) : '18000'
  );
  const [preferredPropertyType, setPreferredPropertyType] = useState(
    profile?.preferredPropertyType || '2BHK'
  );
  const [preferredRoomType, setPreferredRoomType] = useState(
    profile?.preferredRoomType || 'Private Room'
  );
  const [moveInDate, setMoveInDate] = useState(profile?.moveInDate || '2026-12-15');
  const [furnishingPreference, setFurnishingPreference] = useState(
    profile?.furnishingPreference || 'Fully Furnished'
  );
  const [preferredLocation, setPreferredLocation] = useState(
    profile?.preferredLocation || ''
  );
  const [workStudyTiming, setWorkStudyTiming] = useState(
    profile?.workStudyTiming || '9 AM - 6 PM'
  );

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Profile photo must be smaller than 2 MB.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{ url: string }>('/api/uploads', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setPhotoUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiFetch('/api/me/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          dateOfBirth,
          photoUrl,
          gender,
          occupation,
          organization,
          city,
          preferredLocality,
          aboutMe,
          monthlyBudget: Number(monthlyBudget),
          preferredPropertyType,
          preferredRoomType,
          moveInDate,
          furnishingPreference,
          preferredLocation,
          workStudyTiming,
        }),
      });
      await refreshMe();
      setSavedNotice(true);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] tracking-tight">
          Personal & Housing Profile
        </h1>
        <p className="text-sm text-slate-600 mt-1.5">
          Share your background, budget, and preferred neighbourhoods so compatible flatmates can discover you.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {savedNotice && (
        <div className="mb-6 p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900 flex items-center gap-2">
          <Check className="w-4 h-4 text-[#0D9488]" />
          Profile saved successfully.
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-8"
      >
        {/* Photo + Name row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-100">
          <ProfileAvatar
            src={photoUrl}
            name={fullName || 'RoomSync'}
            className="w-20 h-20 rounded-2xl text-xl"
          />
          <div>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer">
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4 text-[#0D9488]" />
              )}
              <span>{uploading ? 'Uploading...' : 'Upload Profile Photo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={handlePhotoUpload}
              />
            </label>
            <p className="text-xs text-slate-500 mt-1.5">
              Clear headshot recommended · PNG, JPG, or WebP up to 2 MB.
            </p>
          </div>
        </div>

        {/* Section 1: Personal Details */}
        <div className="space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#0F1E36]">
            01. Personal Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Ananya Sharma"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Date of Birth *
              </label>
              <input
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Gender (Optional)
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Prefer not to specify</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-Binary">Non-Binary</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Occupation *
              </label>
              <select
                required
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="Working Professional">Working Professional</option>
                <option value="Student">College Student</option>
                <option value="Freelancer">Freelancer / Remote</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                College or Company
              </label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="e.g. Christ University or Flipkart"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Work / Study Timing
              </label>
              <select
                value={workStudyTiming}
                onChange={(e) => setWorkStudyTiming(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="9 AM - 6 PM">9 AM - 6 PM</option>
                <option value="College Hours">College Hours</option>
                <option value="Flexible / Remote">Flexible / Remote</option>
                <option value="Night Shift">Night Shift</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              About Me
            </label>
            <textarea
              rows={3}
              value={aboutMe}
              onChange={(e) => setAboutMe(e.target.value)}
              placeholder="Share your daily routine, hobbies, and what makes a flat feel like home..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        {/* Section 2: Housing Preferences */}
        <div className="space-y-5 pt-6 border-t border-slate-100">
          <h2 className="font-display text-lg font-semibold text-[#0F1E36]">
            02. Housing Preferences
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                City *
              </label>
              <select
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {INDIAN_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Preferred Locality *
              </label>
              <input
                type="text"
                required
                value={preferredLocality}
                onChange={(e) => setPreferredLocality(e.target.value)}
                placeholder="e.g. Indiranagar, Bandra West"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Monthly Budget (INR) *
              </label>
              <input
                type="number"
                required
                min={3000}
                step={500}
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Preferred Property Type
              </label>
              <select
                value={preferredPropertyType}
                onChange={(e) => setPreferredPropertyType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="1BHK">1BHK</option>
                <option value="2BHK">2BHK</option>
                <option value="3BHK">3BHK</option>
                <option value="Any">Any</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Preferred Room Type
              </label>
              <select
                value={preferredRoomType}
                onChange={(e) => setPreferredRoomType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="Private Room">Private Room</option>
                <option value="Shared Room">Shared Room</option>
                <option value="Entire Flat">Entire Flat</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Furnishing Preference
              </label>
              <select
                value={furnishingPreference}
                onChange={(e) => setFurnishingPreference(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="Fully Furnished">Fully Furnished</option>
                <option value="Semi-Furnished">Semi-Furnished</option>
                <option value="Unfurnished">Unfurnished</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Target Move-in Date
              </label>
              <input
                type="date"
                value={moveInDate}
                onChange={(e) => setMoveInDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Preferred Landmark / Commute Hub
              </label>
              <input
                type="text"
                value={preferredLocation}
                onChange={(e) => setPreferredLocation(e.target.value)}
                placeholder="e.g. Near Indiranagar Metro"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving Profile...' : 'Save & Continue to Lifestyle'}
          </button>
        </div>
      </form>
    </div>
  );
};
