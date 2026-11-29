import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { LifestylePrefs } from '../types/roomsync.ts';

interface LifestyleQuestionnaireProps {
  onComplete: () => void;
}

interface QuestionStep {
  key: keyof Pick<
    LifestylePrefs,
    | 'sleepingSchedule'
    | 'wakeUpTime'
    | 'smokingHabits'
    | 'drinkingHabits'
    | 'foodPreference'
    | 'cleanliness'
    | 'partyHabits'
    | 'guestPreferences'
    | 'personalSpace'
    | 'noisePreference'
  >;
  title: string;
  subtitle: string;
  weightHint: string;
  options: { value: string; description: string }[];
}

const STEPS: QuestionStep[] = [
  {
    key: 'sleepingSchedule',
    title: 'What is your sleeping schedule?',
    subtitle: 'Alignment on sleep hours is one of the strongest predictors of peaceful flat-sharing.',
    weightHint: '15% Compatibility Weight',
    options: [
      { value: 'Early Bird', description: 'Lights out by 10:30 PM on most weekdays.' },
      { value: 'Night Owl', description: 'Most productive late at night, sleep past midnight.' },
      { value: 'Flexible', description: 'Adaptable depending on work or semester schedule.' },
    ],
  },
  {
    key: 'wakeUpTime',
    title: 'When do you usually wake up?',
    subtitle: 'Helps avoid morning bathroom and kitchen bottlenecks.',
    weightHint: 'Daily Routine Signal',
    options: [
      { value: 'Before 6 AM', description: 'Early workouts, runs, or morning commutes.' },
      { value: '6-8 AM', description: 'Standard morning routine before work or classes.' },
      { value: '8-10 AM', description: 'Relaxed mornings, remote or mid-day start.' },
      { value: 'After 10 AM', description: 'Late shifts or late-night study cycles.' },
    ],
  },
  {
    key: 'smokingHabits',
    title: 'What are your smoking habits?',
    subtitle: 'Undisclosed answers are never treated as matching answers in our engine.',
    weightHint: '15% Compatibility Weight',
    options: [
      { value: 'Non-Smoker', description: 'Strictly smoke-free home environment.' },
      { value: 'Occasionally', description: 'Social or infrequent smoking outside shared spaces.' },
      { value: 'Regularly', description: 'Regular smoker seeking a smoking-friendly balcony or flat.' },
      { value: 'Prefer not to say', description: 'Keep undisclosed (will not boost match score).' },
    ],
  },
  {
    key: 'drinkingHabits',
    title: 'What are your drinking habits?',
    subtitle: 'Sets shared expectations for weekends and refrigerator space.',
    weightHint: 'Household Comfort',
    options: [
      { value: 'Never', description: 'Alcohol-free household preferred.' },
      { value: 'Occasionally', description: 'Social drinks on weekends or dinners.' },
      { value: 'Frequently', description: 'Regular social evenings at home or out.' },
      { value: 'Prefer not to say', description: 'Keep undisclosed (will not boost match score).' },
    ],
  },
  {
    key: 'foodPreference',
    title: 'What is your food preference at home?',
    subtitle: 'Clarifies shared kitchen, cookware, and meal prep comfort.',
    weightHint: '10% Compatibility Weight',
    options: [
      { value: 'Vegetarian', description: 'Vegetarian cooking inside the home kitchen.' },
      { value: 'Non-Vegetarian', description: 'Comfortable cooking all cuisines at home.' },
      { value: 'Both', description: 'Flexible with vegetarian and non-vegetarian flatmates.' },
    ],
  },
  {
    key: 'cleanliness',
    title: 'How tidy do you keep shared spaces?',
    subtitle: 'Cleanliness mismatches are the #1 cause of flatmate friction.',
    weightHint: '15% Compatibility Weight',
    options: [
      { value: 'Very Clean', description: 'Dishes washed immediately, weekly deep cleaning.' },
      { value: 'Moderate', description: 'Neat common areas, weekend tidy-up routine.' },
      { value: 'Relaxed', description: 'Lived-in comfort without strict daily schedules.' },
    ],
  },
  {
    key: 'partyHabits',
    title: 'How often do you host or attend house parties?',
    subtitle: 'Aligns weekend energy across shared living rooms.',
    weightHint: '10% Compatibility Weight',
    options: [
      { value: 'Never', description: 'Prefer a calm home with no house parties.' },
      { value: 'Occasionally', description: 'Small dinners or game nights once or twice a month.' },
      { value: 'Frequently', description: 'Lively social home most weekends.' },
    ],
  },
  {
    key: 'guestPreferences',
    title: 'How comfortable are you with friends or family visiting?',
    subtitle: 'Helps establish clear guest etiquette early.',
    weightHint: 'Guest Etiquette',
    options: [
      { value: 'Rarely', description: 'Overnight guests only on rare pre-agreed occasions.' },
      { value: 'Occasionally', description: 'Friends visiting on weekends with a quick heads-up.' },
      { value: 'Frequently', description: 'Open-door household for friends and colleagues.' },
    ],
  },
  {
    key: 'personalSpace',
    title: 'How much personal space vs. social time do you prefer?',
    subtitle: 'Matches introverted independence with social energy.',
    weightHint: '10% Compatibility Weight',
    options: [
      { value: 'High', description: 'Friendly and respectful, mostly keep to my own room.' },
      { value: 'Medium', description: 'Balance between quiet solo time and shared dinners.' },
      { value: 'Social', description: 'Enjoy hanging out, cooking, or watching matches together.' },
    ],
  },
  {
    key: 'noisePreference',
    title: 'What is your daytime and evening noise preference?',
    subtitle: 'Crucial for work-from-home calls and exam prep.',
    weightHint: 'Acoustic Comfort',
    options: [
      { value: 'Quiet Environment', description: 'Library-quiet focus for WFH calls and studying.' },
      { value: 'Moderate', description: 'Normal conversation, music at polite volume.' },
      { value: 'Flexible', description: 'Not easily bothered by ambient music or TV.' },
    ],
  },
];

export const LifestyleQuestionnaire: React.FC<LifestyleQuestionnaireProps> = ({
  onComplete,
}) => {
  const { lifestyle, apiFetch, refreshMe } = useAuth();
  const [stepIdx, setStepIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<LifestylePrefs>({
    sleepingSchedule: lifestyle?.sleepingSchedule || '',
    wakeUpTime: lifestyle?.wakeUpTime || '',
    smokingHabits: lifestyle?.smokingHabits || '',
    drinkingHabits: lifestyle?.drinkingHabits || '',
    foodPreference: lifestyle?.foodPreference || '',
    cleanliness: lifestyle?.cleanliness || '',
    partyHabits: lifestyle?.partyHabits || '',
    guestPreferences: lifestyle?.guestPreferences || '',
    personalSpace: lifestyle?.personalSpace || '',
    noisePreference: lifestyle?.noisePreference || '',
    strictNonSmokerOnly: lifestyle?.strictNonSmokerOnly || false,
    strictFoodMatch: lifestyle?.strictFoodMatch || false,
    strictGenderMatch: lifestyle?.strictGenderMatch || false,
  });

  const isReviewStep = stepIdx === STEPS.length;
  const currentStep = STEPS[stepIdx];
  const progressPercent = Math.round(((stepIdx + 1) / (STEPS.length + 1)) * 100);

  const handleSelectOption = (value: string) => {
    setError(null);
    setForm((prev) => ({ ...prev, [currentStep.key]: value }));
  };

  const handleNext = () => {
    if (!isReviewStep && !form[currentStep.key]) {
      setError('Please pick one option to continue.');
      return;
    }
    setError(null);
    setStepIdx((i) => Math.min(STEPS.length, i + 1));
  };

  const handleSubmit = async () => {
    setError(null);
    setSaving(true);
    try {
      await apiFetch('/api/me/lifestyle', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      await refreshMe();
      onComplete();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save lifestyle preferences.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      {/* Progress Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
          <span>
            {isReviewStep
              ? 'Final Step · Strict Preferences'
              : `Step ${stepIdx + 1} of ${STEPS.length}`}
          </span>
          <span className="font-mono tabular-nums text-[#0F1E36]">
            {progressPercent}%
          </span>
        </div>
        <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0D9488] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        {!isReviewStep ? (
          <>
            <p className="text-xs font-medium text-[#0D9488] mb-2">
              {currentStep.weightHint}
            </p>
            <h1 className="font-display text-2xl font-bold text-[#0F1E36] tracking-tight">
              {currentStep.title}
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 mb-6">
              {currentStep.subtitle}
            </p>

            <div className="space-y-3">
              {currentStep.options.map((opt) => {
                const selected = form[currentStep.key] === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelectOption(opt.value)}
                    className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-4 ${
                      selected
                        ? 'border-[#0D9488] bg-teal-50/50 ring-1 ring-[#0D9488]'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#0F1E36]">
                        {opt.value}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {opt.description}
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                        selected
                          ? 'bg-[#0D9488] border-[#0D9488] text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs font-medium text-[#0D9488] mb-2">
              <Shield className="w-4 h-4" />
              Hard Dealbreaker Filters
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F1E36] tracking-tight">
              Set strict compatibility rules
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 mb-6">
              Profiles that fail your strict selections are filtered out automatically before ranking. You can edit any answer anytime.
            </p>

            <div className="space-y-3 mb-6">
              <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={form.strictNonSmokerOnly}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, strictNonSmokerOnly: e.target.checked }))
                  }
                  className="mt-0.5 w-4 h-4 accent-[#0D9488]"
                />
                <div>
                  <div className="text-sm font-semibold text-[#0F1E36]">
                    Strictly Non-Smoking Flatmates Only
                  </div>
                  <div className="text-xs text-slate-600">
                    Hide profiles who smoke occasionally, regularly, or leave smoking undisclosed.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={form.strictFoodMatch}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, strictFoodMatch: e.target.checked }))
                  }
                  className="mt-0.5 w-4 h-4 accent-[#0D9488]"
                />
                <div>
                  <div className="text-sm font-semibold text-[#0F1E36]">
                    Strict Food Preference Match ({form.foodPreference})
                  </div>
                  <div className="text-xs text-slate-600">
                    Only show flatmates whose home dietary preference matches yours.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={form.strictGenderMatch}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, strictGenderMatch: e.target.checked }))
                  }
                  className="mt-0.5 w-4 h-4 accent-[#0D9488]"
                />
                <div>
                  <div className="text-sm font-semibold text-[#0F1E36]">
                    Same-Gender Flatmate Only
                  </div>
                  <div className="text-xs text-slate-600">
                    Applies only if you specified your gender in your profile.
                  </div>
                </div>
              </label>
            </div>

            {/* Summary grid */}
            <div className="border-t border-slate-100 pt-5">
              <div className="text-xs font-semibold text-slate-500 mb-3">
                Your 10 Lifestyle Answers
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {STEPS.map((s, idx) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    className="text-left p-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <div className="text-slate-500 truncate">{s.title}</div>
                    <div className="font-semibold text-[#0F1E36] mt-0.5 truncate">
                      {form[s.key]}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Previous
          </button>

          {!isReviewStep ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0F1E36] hover:bg-[#172B4D] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Next Step
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Saving Preferences...' : 'Save & Discover Roommates'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
