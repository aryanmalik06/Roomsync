export interface LifestyleProfileInput {
  monthlyBudget?: number | null;
  workStudyTiming?: string | null;
  gender?: string | null;
  sleepingSchedule?: string | null;
  wakeUpTime?: string | null;
  smokingHabits?: string | null;
  drinkingHabits?: string | null;
  foodPreference?: string | null;
  cleanliness?: string | null;
  partyHabits?: string | null;
  guestPreferences?: string | null;
  personalSpace?: string | null;
  noisePreference?: string | null;
  strictNonSmokerOnly?: boolean;
  strictFoodMatch?: boolean;
  strictGenderMatch?: boolean;
}

export interface CompatibilityFactorBreakdown {
  key: string;
  label: string;
  weightPercent: number;
  similarityScore: number; // 0 to 1
  weightedPoints: number;
  userValue: string;
  candidateValue: string;
  explanation: string;
}

export interface CompatibilityResult {
  score: number; // 0 to 100
  passesStrictFilters: boolean;
  strictFilterFailureReason?: string;
  breakdown: CompatibilityFactorBreakdown[];
  highlights: string[];
  disclaimer: string;
}

const SLEEP_ORDINAL: Record<string, number> = {
  'Early Bird': 0,
  Flexible: 1,
  'Night Owl': 2,
};

const CLEANLINESS_ORDINAL: Record<string, number> = {
  'Very Clean': 2,
  Moderate: 1,
  Relaxed: 0,
};

const SMOKING_ORDINAL: Record<string, number> = {
  'Non-Smoker': 0,
  Occasionally: 1,
  Regularly: 2,
};

const PARTY_ORDINAL: Record<string, number> = {
  Never: 0,
  Occasionally: 1,
  Frequently: 2,
};

const SPACE_ORDINAL: Record<string, number> = {
  High: 0,
  Medium: 1,
  Social: 2,
};

const TIMING_SIMILARITY: Record<string, Record<string, number>> = {
  '9 AM - 6 PM': {
    '9 AM - 6 PM': 1,
    'College Hours': 0.85,
    'Flexible / Remote': 0.7,
    'Night Shift': 0.2,
  },
  'College Hours': {
    'College Hours': 1,
    '9 AM - 6 PM': 0.85,
    'Flexible / Remote': 0.75,
    'Night Shift': 0.25,
  },
  'Flexible / Remote': {
    'Flexible / Remote': 1,
    '9 AM - 6 PM': 0.7,
    'College Hours': 0.75,
    'Night Shift': 0.55,
  },
  'Night Shift': {
    'Night Shift': 1,
    'Flexible / Remote': 0.55,
    'College Hours': 0.25,
    '9 AM - 6 PM': 0.2,
  },
};

function scoreOrdinal(
  a: string | null | undefined,
  b: string | null | undefined,
  map: Record<string, number>
): number {
  if (!a || !b) return 0; // Never treat missing answers as matching
  if (!(a in map) || !(b in map)) return 0;
  const diff = Math.abs(map[a] - map[b]);
  if (diff === 0) return 1;
  if (diff === 1) return 0.55;
  return 0.1;
}

function scoreFood(a: string | null | undefined, b: string | null | undefined): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a === 'Both' || b === 'Both') return 0.75;
  return 0.2;
}

function scoreBudget(a?: number | null, b?: number | null): number {
  if (!a || !b || a <= 0 || b <= 0) return 0;
  const maxVal = Math.max(a, b);
  const diffRatio = Math.abs(a - b) / maxVal;
  if (diffRatio <= 0.1) return 1;
  if (diffRatio <= 0.25) return 0.8;
  if (diffRatio <= 0.4) return 0.55;
  if (diffRatio <= 0.6) return 0.3;
  return 0.1;
}

function formatINR(amount?: number | null): string {
  if (!amount || amount <= 0) return 'Not specified';
  return `₹${amount.toLocaleString('en-IN')}/mo`;
}

export function calculateCompatibility(
  user: LifestyleProfileInput,
  candidate: LifestyleProfileInput
): CompatibilityResult {
  // Hard strict filters requested by user
  if (user.strictNonSmokerOnly) {
    if (!candidate.smokingHabits || candidate.smokingHabits !== 'Non-Smoker') {
      return {
        score: 0,
        passesStrictFilters: false,
        strictFilterFailureReason: 'Requires strictly non-smoking flatmate',
        breakdown: [],
        highlights: [],
        disclaimer:
          'Compatibility scores reflect weighted lifestyle alignment and do not guarantee a successful roommate arrangement.',
      };
    }
  }

  if (user.strictFoodMatch && user.foodPreference) {
    const candidateFood = candidate.foodPreference;
    const matchesFood =
      candidateFood === user.foodPreference ||
      (user.foodPreference === 'Both' && Boolean(candidateFood));
    if (!matchesFood) {
      return {
        score: 0,
        passesStrictFilters: false,
        strictFilterFailureReason: `Strict food filter (${user.foodPreference})`,
        breakdown: [],
        highlights: [],
        disclaimer:
          'Compatibility scores reflect weighted lifestyle alignment and do not guarantee a successful roommate arrangement.',
      };
    }
  }

  if (user.strictGenderMatch && user.gender) {
    if (!candidate.gender || candidate.gender !== user.gender) {
      return {
        score: 0,
        passesStrictFilters: false,
        strictFilterFailureReason: `Strict same-gender preference (${user.gender})`,
        breakdown: [],
        highlights: [],
        disclaimer:
          'Compatibility scores reflect weighted lifestyle alignment and do not guarantee a successful roommate arrangement.',
      };
    }
  }

  // 1. Sleeping Schedule (15%)
  const sleepSim =
    !user.sleepingSchedule || !candidate.sleepingSchedule
      ? 0
      : user.sleepingSchedule === candidate.sleepingSchedule
      ? 1
      : user.sleepingSchedule === 'Flexible' || candidate.sleepingSchedule === 'Flexible'
      ? 0.75
      : 0.15;

  // 2. Cleanliness (15%)
  const cleanSim = scoreOrdinal(user.cleanliness, candidate.cleanliness, CLEANLINESS_ORDINAL);

  // 3. Smoking Habits (15%) — missing or "Prefer not to say" never counts as a match
  const smokeSim = scoreOrdinal(user.smokingHabits, candidate.smokingHabits, SMOKING_ORDINAL);

  // 4. Budget Compatibility (15%)
  const budgetSim = scoreBudget(user.monthlyBudget, candidate.monthlyBudget);

  // 5. Food Preference (10%)
  const foodSim = scoreFood(user.foodPreference, candidate.foodPreference);

  // 6. Party Habits (10%)
  const partySim = scoreOrdinal(user.partyHabits, candidate.partyHabits, PARTY_ORDINAL);

  // 7. Personal Space (10%)
  const spaceSim = scoreOrdinal(user.personalSpace, candidate.personalSpace, SPACE_ORDINAL);

  // 8. Work/Study Timing (10%)
  const timingSim =
    !user.workStudyTiming || !candidate.workStudyTiming
      ? 0
      : TIMING_SIMILARITY[user.workStudyTiming]?.[candidate.workStudyTiming] ??
        (user.workStudyTiming === candidate.workStudyTiming ? 1 : 0.4);

  const breakdown: CompatibilityFactorBreakdown[] = [
    {
      key: 'sleepingSchedule',
      label: 'Sleeping Schedule',
      weightPercent: 15,
      similarityScore: sleepSim,
      weightedPoints: Number((15 * sleepSim).toFixed(1)),
      userValue: user.sleepingSchedule || 'Not answered',
      candidateValue: candidate.sleepingSchedule || 'Not answered',
      explanation:
        sleepSim >= 0.9
          ? 'Identical sleep rhythm minimizes late-night disturbance.'
          : sleepSim >= 0.7
          ? 'Flexible schedule bridges minor bedtime differences.'
          : sleepSim === 0
          ? 'Missing sleep preference data — excluded from match boost.'
          : 'Opposite sleep schedules may require quiet-hour boundaries.',
    },
    {
      key: 'cleanliness',
      label: 'Cleanliness',
      weightPercent: 15,
      similarityScore: cleanSim,
      weightedPoints: Number((15 * cleanSim).toFixed(1)),
      userValue: user.cleanliness || 'Not answered',
      candidateValue: candidate.cleanliness || 'Not answered',
      explanation:
        cleanSim >= 0.9
          ? 'Shared expectations for kitchen and common-area upkeep.'
          : cleanSim >= 0.5
          ? 'Compatible upkeep standards with light chore alignment.'
          : cleanSim === 0
          ? 'Missing cleanliness preference — not counted as matching.'
          : 'Different tidiness thresholds; agree on cleaning cadence early.',
    },
    {
      key: 'smokingHabits',
      label: 'Smoking Habits',
      weightPercent: 15,
      similarityScore: smokeSim,
      weightedPoints: Number((15 * smokeSim).toFixed(1)),
      userValue: user.smokingHabits || 'Not answered',
      candidateValue: candidate.smokingHabits || 'Not answered',
      explanation:
        smokeSim >= 0.9
          ? 'Aligned smoke-free or smoking household preference.'
          : smokeSim === 0
          ? 'Undisclosed or missing smoking answer is treated as non-matching.'
          : 'Partial overlap — clarify balcony/outdoor rules upfront.',
    },
    {
      key: 'budget',
      label: 'Budget Compatibility',
      weightPercent: 15,
      similarityScore: budgetSim,
      weightedPoints: Number((15 * budgetSim).toFixed(1)),
      userValue: formatINR(user.monthlyBudget),
      candidateValue: formatINR(candidate.monthlyBudget),
      explanation:
        budgetSim >= 0.8
          ? 'Monthly rent targets align closely for shared flat hunting.'
          : budgetSim >= 0.5
          ? 'Moderate rent range overlap within shared locality tiers.'
          : budgetSim === 0
          ? 'Budget target missing — cannot verify affordability alignment.'
          : 'Significant budget gap for split-rent apartments.',
    },
    {
      key: 'foodPreference',
      label: 'Food Preference',
      weightPercent: 10,
      similarityScore: foodSim,
      weightedPoints: Number((10 * foodSim).toFixed(1)),
      userValue: user.foodPreference || 'Not answered',
      candidateValue: candidate.foodPreference || 'Not answered',
      explanation:
        foodSim >= 0.9
          ? 'Same kitchen and dietary setup with zero cookware friction.'
          : foodSim >= 0.7
          ? 'Flexible dietary comfort makes shared kitchen easy.'
          : foodSim === 0
          ? 'Missing dietary preference — excluded from score.'
          : 'Different dietary habits — align on kitchen sharing upfront.',
    },
    {
      key: 'partyHabits',
      label: 'Party Habits',
      weightPercent: 10,
      similarityScore: partySim,
      weightedPoints: Number((10 * partySim).toFixed(1)),
      userValue: user.partyHabits || 'Not answered',
      candidateValue: candidate.partyHabits || 'Not answered',
      explanation:
        partySim >= 0.9
          ? 'Matched weekend hosting and social gathering pace.'
          : partySim === 0
          ? 'Missing hosting preference — excluded from score.'
          : 'Discuss weekend visitor frequency for shared comfort.',
    },
    {
      key: 'personalSpace',
      label: 'Personal Space',
      weightPercent: 10,
      similarityScore: spaceSim,
      weightedPoints: Number((10 * spaceSim).toFixed(1)),
      userValue: user.personalSpace || 'Not answered',
      candidateValue: candidate.personalSpace || 'Not answered',
      explanation:
        spaceSim >= 0.9
          ? 'Aligned social energy and day-to-day privacy boundaries.'
          : spaceSim === 0
          ? 'Missing boundary preference — excluded from score.'
          : 'Balanced independence and shared common-area time.',
    },
    {
      key: 'workStudyTiming',
      label: 'Work / Study Timing',
      weightPercent: 10,
      similarityScore: timingSim,
      weightedPoints: Number((10 * timingSim).toFixed(1)),
      userValue: user.workStudyTiming || 'Not answered',
      candidateValue: candidate.workStudyTiming || 'Not answered',
      explanation:
        timingSim >= 0.8
          ? 'Daytime schedules align smoothly for quiet WFH or study blocks.'
          : timingSim === 0
          ? 'Missing schedule data — excluded from score.'
          : 'Complementary home-presence hours reduce bathroom/kitchen rush.',
    },
  ];

  const totalScore = Math.round(
    breakdown.reduce((acc, item) => acc + item.weightPercent * item.similarityScore, 0)
  );

  const highlights = breakdown
    .filter((b) => b.similarityScore >= 0.75)
    .sort((a, b) => b.weightedPoints - a.weightedPoints)
    .slice(0, 3)
    .map((b) => `${b.label}: ${b.candidateValue}`);

  return {
    score: Math.max(0, Math.min(100, totalScore)),
    passesStrictFilters: true,
    breakdown,
    highlights,
    disclaimer:
      'Compatibility scores are calculated from weighted lifestyle similarity and do not guarantee a successful roommate relationship.',
  };
}
