import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// 1. users
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'),
    authProvider: text('auth_provider').notNull().default('email'),
    emailVerified: boolean('email_verified').notNull().default(false),
    verificationCode: text('verification_code'),
    resetToken: text('reset_token'),
    resetTokenExpiresAt: timestamp('reset_token_expires_at'),
    identityVerified: boolean('identity_verified').notNull().default(false),
    verificationStatus: text('verification_status').notNull().default('unverified'),
    isDemo: boolean('is_demo').notNull().default(false),
    privacyHideExactAddress: boolean('privacy_hide_exact_address').notNull().default(true),
    privacyProfileVisible: boolean('privacy_profile_visible').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('users_email_idx').on(table.email),
    index('users_uid_idx').on(table.uid),
  ]
);

// 2. profiles
export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    fullName: text('full_name').notNull(),
    dateOfBirth: text('date_of_birth').notNull(),
    photoUrl: text('photo_url').notNull().default(''),
    gender: text('gender').notNull().default(''),
    occupation: text('occupation').notNull(),
    organization: text('organization').notNull().default(''),
    city: text('city').notNull(),
    preferredLocality: text('preferred_locality').notNull(),
    aboutMe: text('about_me').notNull().default(''),
    monthlyBudget: integer('monthly_budget').notNull(),
    preferredPropertyType: text('preferred_property_type').notNull().default('2BHK'),
    preferredRoomType: text('preferred_room_type').notNull().default('Private Room'),
    moveInDate: text('move_in_date').notNull().default(''),
    furnishingPreference: text('furnishing_preference').notNull().default('Semi-Furnished'),
    preferredLocation: text('preferred_location').notNull().default(''),
    workStudyTiming: text('work_study_timing').notNull().default('9 AM - 6 PM'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('profiles_city_idx').on(table.city),
    index('profiles_budget_idx').on(table.monthlyBudget),
  ]
);

// 3. lifestyle_preferences
export const lifestylePreferences = pgTable('lifestyle_preferences', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  sleepingSchedule: text('sleeping_schedule').notNull(),
  wakeUpTime: text('wake_up_time').notNull(),
  smokingHabits: text('smoking_habits').notNull(),
  drinkingHabits: text('drinking_habits').notNull(),
  foodPreference: text('food_preference').notNull(),
  cleanliness: text('cleanliness').notNull(),
  partyHabits: text('party_habits').notNull(),
  guestPreferences: text('guest_preferences').notNull(),
  personalSpace: text('personal_space').notNull(),
  noisePreference: text('noise_preference').notNull(),
  strictNonSmokerOnly: boolean('strict_non_smoker_only').notNull().default(false),
  strictFoodMatch: boolean('strict_food_match').notNull().default(false),
  strictGenderMatch: boolean('strict_gender_match').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 4. listings
export const listings = pgTable(
  'listings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    propertyType: text('property_type').notNull(),
    monthlyRent: integer('monthly_rent').notNull(),
    securityDeposit: integer('security_deposit').notNull(),
    availableRooms: integer('available_rooms').notNull().default(1),
    totalRooms: integer('total_rooms').notNull().default(2),
    furnishing: text('furnishing').notNull(),
    city: text('city').notNull(),
    locality: text('locality').notNull(),
    landmarkNote: text('landmark_note').notNull().default(''),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    availableFrom: text('available_from').notNull(),
    description: text('description').notNull(),
    amenities: jsonb('amenities').$type<string[]>().notNull().default([]),
    isOccupied: boolean('is_occupied').notNull().default(false),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('listings_city_idx').on(table.city),
    index('listings_rent_idx').on(table.monthlyRent),
    index('listings_owner_idx').on(table.ownerId),
  ]
);

// 5. listing_photos
export const listingPhotos = pgTable(
  'listing_photos',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    photoUrl: text('photo_url').notNull(),
    caption: text('caption').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('listing_photos_listing_idx').on(table.listingId)]
);

// 6. likes
export const likes = pgTable(
  'likes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fromUserId: uuid('from_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    toUserId: uuid('to_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    decision: text('decision').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('likes_from_to_unique_idx').on(table.fromUserId, table.toUserId),
    index('likes_to_user_idx').on(table.toUserId),
  ]
);

// 7. matches
export const matches = pgTable(
  'matches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userOneId: uuid('user_one_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    userTwoId: uuid('user_two_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    compatibilityScore: integer('compatibility_score').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('matches_pair_unique_idx').on(table.userOneId, table.userTwoId),
    index('matches_user_one_idx').on(table.userOneId),
    index('matches_user_two_idx').on(table.userTwoId),
  ]
);

// 8. messages
export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    sharedListingId: uuid('shared_listing_id').references(() => listings.id, {
      onDelete: 'set null',
    }),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('messages_match_idx').on(table.matchId, table.createdAt)]
);

// 9. saved_listings
export const savedListings = pgTable(
  'saved_listings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('saved_listings_unique_idx').on(table.userId, table.listingId)]
);

// 10. reports_blocks
export const reportsBlocks = pgTable(
  'reports_blocks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    targetUserId: uuid('target_user_id').references(() => users.id, {
      onDelete: 'cascade',
    }),
    targetListingId: uuid('target_listing_id').references(() => listings.id, {
      onDelete: 'cascade',
    }),
    actionType: text('action_type').notNull(),
    reason: text('reason').notNull(),
    details: text('details').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('reports_blocks_reporter_idx').on(table.reporterId)]
);

// Drizzle Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(profiles, {
    fields: [users.id],
    references: [profiles.userId],
  }),
  lifestylePreferences: one(lifestylePreferences, {
    fields: [users.id],
    references: [lifestylePreferences.userId],
  }),
  listings: many(listings),
  savedListings: many(savedListings),
}));

export const profilesRelations = relations(profiles, ({ one }) => ({
  user: one(users, {
    fields: [profiles.userId],
    references: [users.id],
  }),
}));

export const lifestylePreferencesRelations = relations(
  lifestylePreferences,
  ({ one }) => ({
    user: one(users, {
      fields: [lifestylePreferences.userId],
      references: [users.id],
    }),
  })
);

export const listingsRelations = relations(listings, ({ one, many }) => ({
  owner: one(users, {
    fields: [listings.ownerId],
    references: [users.id],
  }),
  photos: many(listingPhotos),
}));

export const listingPhotosRelations = relations(listingPhotos, ({ one }) => ({
  listing: one(listings, {
    fields: [listingPhotos.listingId],
    references: [listings.id],
  }),
}));

export const matchesRelations = relations(matches, ({ one, many }) => ({
  userOne: one(users, {
    fields: [matches.userOneId],
    references: [users.id],
  }),
  userTwo: one(users, {
    fields: [matches.userTwoId],
    references: [users.id],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  match: one(matches, {
    fields: [messages.matchId],
    references: [matches.id],
  }),
  sender: one(users, {
    fields: [messages.senderId],
    references: [users.id],
  }),
  sharedListing: one(listings, {
    fields: [messages.sharedListingId],
    references: [listings.id],
  }),
}));
