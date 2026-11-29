import type { CompatibilityResult } from '../shared/compatibility.ts';

export interface UserAccount {
  id: string;
  email: string;
  authProvider?: string;
  emailVerified: boolean;
  identityVerified: boolean;
  verificationStatus: string;
  privacyHideExactAddress?: boolean;
  privacyProfileVisible?: boolean;
  createdAt?: string;
}

export interface UserProfile {
  id: string;
  userId: string;
  fullName: string;
  dateOfBirth: string;
  photoUrl: string;
  gender: string;
  occupation: string;
  organization: string;
  city: string;
  preferredLocality: string;
  aboutMe: string;
  monthlyBudget: number;
  preferredPropertyType: string;
  preferredRoomType: string;
  moveInDate: string;
  furnishingPreference: string;
  preferredLocation: string;
  workStudyTiming: string;
}

export interface LifestylePrefs {
  id?: string;
  userId?: string;
  sleepingSchedule: string;
  wakeUpTime: string;
  smokingHabits: string;
  drinkingHabits: string;
  foodPreference: string;
  cleanliness: string;
  partyHabits: string;
  guestPreferences: string;
  personalSpace: string;
  noisePreference: string;
  strictNonSmokerOnly: boolean;
  strictFoodMatch: boolean;
  strictGenderMatch: boolean;
}

export interface DiscoverProfile {
  userId: string;
  isDemo: boolean;
  identityVerified: boolean;
  emailVerified: boolean;
  verificationStatus: string;
  fullName: string;
  age: number;
  photoUrl: string;
  gender: string;
  occupation: string;
  organization: string;
  city: string;
  preferredLocality: string;
  aboutMe: string;
  monthlyBudget: number;
  preferredPropertyType: string;
  preferredRoomType: string;
  moveInDate: string;
  furnishingPreference: string;
  workStudyTiming: string;
  lifestyle: LifestylePrefs | null;
  compatibility: CompatibilityResult | null;
  myDecision: 'like' | 'pass' | null;
  isMatched: boolean;
}

export interface ListingPhoto {
  id: string;
  listingId: string;
  photoUrl: string;
  caption: string;
  sortOrder: number;
}

export interface ListingItem {
  id: string;
  ownerId: string;
  title: string;
  propertyType: string;
  monthlyRent: number;
  securityDeposit: number;
  availableRooms: number;
  totalRooms: number;
  furnishing: string;
  city: string;
  locality: string;
  landmarkNote: string;
  latitude: number | null;
  longitude: number | null;
  availableFrom: string;
  description: string;
  amenities: string[];
  isOccupied: boolean;
  isDemo: boolean;
  createdAt: string;
  photos: ListingPhoto[];
  owner?: {
    id: string;
    fullName: string;
    occupation: string;
    photoUrl: string;
    identityVerified: boolean;
    isDemo: boolean;
  };
  isSaved?: boolean;
}

export interface MatchItem {
  matchId: string;
  compatibilityScore: number;
  createdAt: string;
  unreadCount: number;
  lastMessage: ChatMessage | null;
  partner: {
    userId: string;
    fullName: string;
    age: number;
    photoUrl: string;
    occupation: string;
    organization: string;
    city: string;
    preferredLocality: string;
    monthlyBudget: number;
    identityVerified: boolean;
    isDemo: boolean;
    lifestyle: LifestylePrefs | null;
  };
}

export interface ChatMessage {
  id: string;
  matchId: string;
  senderId: string;
  content: string;
  sharedListingId: string | null;
  sharedListing?: ListingItem | null;
  isRead: boolean;
  createdAt: string;
}

export type AppRoute =
  | 'landing'
  | 'discover'
  | 'flats'
  | 'matches'
  | 'dashboard'
  | 'auth'
  | 'questionnaire'
  | 'profile-edit';
