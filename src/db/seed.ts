import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  lifestylePreferences,
  listingPhotos,
  listings,
  profiles,
  users,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

interface DemoProfileSeed {
  uid: string;
  email: string;
  profile: {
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
  };
  lifestyle: {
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
  };
}

const DEMO_USERS: DemoProfileSeed[] = [
  {
    uid: 'demo-ananya-sharma',
    email: 'ananya.demo@roomsync.in',
    profile: {
      fullName: 'Ananya Sharma',
      dateOfBirth: '1999-04-14',
      photoUrl: '/src/assets/images/avatar_indian_woman_1795960667214.jpg',
      gender: 'Female',
      occupation: 'Working Professional',
      organization: 'Razorpay · Product Designer',
      city: 'Bengaluru',
      preferredLocality: 'Indiranagar',
      aboutMe:
        'Product designer working hybrid in Indiranagar. Love morning filter coffee, indoor plants, and keeping the kitchen spotless after cooking.',
      monthlyBudget: 18500,
      preferredPropertyType: '2BHK',
      preferredRoomType: 'Private Room',
      moveInDate: '2026-12-15',
      furnishingPreference: 'Fully Furnished',
      preferredLocation: '100 Feet Road / Indiranagar Metro',
      workStudyTiming: '9 AM - 6 PM',
    },
    lifestyle: {
      sleepingSchedule: 'Early Bird',
      wakeUpTime: '6-8 AM',
      smokingHabits: 'Non-Smoker',
      drinkingHabits: 'Occasionally',
      foodPreference: 'Vegetarian',
      cleanliness: 'Very Clean',
      partyHabits: 'Never',
      guestPreferences: 'Occasionally',
      personalSpace: 'Medium',
      noisePreference: 'Quiet Environment',
    },
  },
  {
    uid: 'demo-rohan-kulkarni',
    email: 'rohan.demo@roomsync.in',
    profile: {
      fullName: 'Rohan Kulkarni',
      dateOfBirth: '1998-09-22',
      photoUrl: '/src/assets/images/avatar_indian_man_1795960666767.jpg',
      gender: 'Male',
      occupation: 'Working Professional',
      organization: 'Swiggy · Backend Engineer',
      city: 'Bengaluru',
      preferredLocality: 'Koramangala',
      aboutMe:
        'Software engineer who runs around Cubbon Park on weekends, cooks North/South Indian meals twice a week, and prefers a relaxed, tidy flat.',
      monthlyBudget: 17000,
      preferredPropertyType: '3BHK',
      preferredRoomType: 'Private Room',
      moveInDate: '2026-12-10',
      furnishingPreference: 'Semi-Furnished',
      preferredLocation: 'Koramangala 4th Block / Sony Signal',
      workStudyTiming: '9 AM - 6 PM',
    },
    lifestyle: {
      sleepingSchedule: 'Flexible',
      wakeUpTime: '6-8 AM',
      smokingHabits: 'Non-Smoker',
      drinkingHabits: 'Occasionally',
      foodPreference: 'Both',
      cleanliness: 'Very Clean',
      partyHabits: 'Occasionally',
      guestPreferences: 'Occasionally',
      personalSpace: 'Medium',
      noisePreference: 'Moderate',
    },
  },
  {
    uid: 'demo-meera-nair',
    email: 'meera.demo@roomsync.in',
    profile: {
      fullName: 'Meera Nair',
      dateOfBirth: '2001-11-05',
      photoUrl: '',
      gender: 'Female',
      occupation: 'Student',
      organization: 'NMIMS Mumbai · MBA Candidate',
      city: 'Mumbai',
      preferredLocality: 'Bandra West',
      aboutMe:
        'Final-year MBA student juggling case competitions and internships. Neat, respectful of quiet study hours, and easygoing on weekends.',
      monthlyBudget: 24000,
      preferredPropertyType: '2BHK',
      preferredRoomType: 'Private Room',
      moveInDate: '2026-12-20',
      furnishingPreference: 'Fully Furnished',
      preferredLocation: 'Pali Hill / Carter Road side',
      workStudyTiming: 'College Hours',
    },
    lifestyle: {
      sleepingSchedule: 'Night Owl',
      wakeUpTime: '8-10 AM',
      smokingHabits: 'Non-Smoker',
      drinkingHabits: 'Occasionally',
      foodPreference: 'Non-Vegetarian',
      cleanliness: 'Moderate',
      partyHabits: 'Occasionally',
      guestPreferences: 'Occasionally',
      personalSpace: 'Social',
      noisePreference: 'Moderate',
    },
  },
  {
    uid: 'demo-kabir-verma',
    email: 'kabir.demo@roomsync.in',
    profile: {
      fullName: 'Kabir Verma',
      dateOfBirth: '1997-02-18',
      photoUrl: '',
      gender: 'Male',
      occupation: 'Working Professional',
      organization: 'Zomato · Growth Lead',
      city: 'Delhi NCR',
      preferredLocality: 'Hauz Khas',
      aboutMe:
        'Growth strategist working in Gurugram, looking for a flat near Hauz Khas Metro. Cyclist, coffee geek, and non-smoker.',
      monthlyBudget: 20000,
      preferredPropertyType: '2BHK',
      preferredRoomType: 'Private Room',
      moveInDate: '2026-12-05',
      furnishingPreference: 'Fully Furnished',
      preferredLocation: 'Hauz Khas / Green Park',
      workStudyTiming: '9 AM - 6 PM',
    },
    lifestyle: {
      sleepingSchedule: 'Early Bird',
      wakeUpTime: '6-8 AM',
      smokingHabits: 'Non-Smoker',
      drinkingHabits: 'Never',
      foodPreference: 'Vegetarian',
      cleanliness: 'Very Clean',
      partyHabits: 'Never',
      guestPreferences: 'Rarely',
      personalSpace: 'High',
      noisePreference: 'Quiet Environment',
    },
  },
  {
    uid: 'demo-siddharth-rao',
    email: 'siddharth.demo@roomsync.in',
    profile: {
      fullName: 'Siddharth Rao',
      dateOfBirth: '2000-07-30',
      photoUrl: '',
      gender: 'Male',
      occupation: 'Student',
      organization: 'IIIT Hyderabad · MS Research',
      city: 'Hyderabad',
      preferredLocality: 'Gachibowli',
      aboutMe:
        'Grad researcher who keeps late lab hours sometimes, loves board games on Fridays, and always keeps shared spaces clean.',
      monthlyBudget: 13500,
      preferredPropertyType: '3BHK',
      preferredRoomType: 'Private Room',
      moveInDate: '2027-01-01',
      furnishingPreference: 'Semi-Furnished',
      preferredLocation: 'Gachibowli / Financial District',
      workStudyTiming: 'Flexible / Remote',
    },
    lifestyle: {
      sleepingSchedule: 'Night Owl',
      wakeUpTime: 'After 10 AM',
      smokingHabits: 'Non-Smoker',
      drinkingHabits: 'Never',
      foodPreference: 'Both',
      cleanliness: 'Moderate',
      partyHabits: 'Occasionally',
      guestPreferences: 'Occasionally',
      personalSpace: 'Medium',
      noisePreference: 'Flexible',
    },
  },
  {
    uid: 'demo-priya-deshmukh',
    email: 'priya.demo@roomsync.in',
    profile: {
      fullName: 'Priya Deshmukh',
      dateOfBirth: '1999-12-09',
      photoUrl: '',
      gender: 'Female',
      occupation: 'Working Professional',
      organization: 'Persistent Systems · UX Researcher',
      city: 'Pune',
      preferredLocality: 'Koregaon Park',
      aboutMe:
        'UX researcher in Pune. Enjoy yoga mornings, quiet weekday evenings, and hosting occasional Sunday brunches.',
      monthlyBudget: 15500,
      preferredPropertyType: '2BHK',
      preferredRoomType: 'Private Room',
      moveInDate: '2026-12-12',
      furnishingPreference: 'Fully Furnished',
      preferredLocation: 'Lane 5 / Koregaon Park',
      workStudyTiming: 'Flexible / Remote',
    },
    lifestyle: {
      sleepingSchedule: 'Early Bird',
      wakeUpTime: '6-8 AM',
      smokingHabits: 'Non-Smoker',
      drinkingHabits: 'Occasionally',
      foodPreference: 'Vegetarian',
      cleanliness: 'Very Clean',
      partyHabits: 'Never',
      guestPreferences: 'Occasionally',
      personalSpace: 'High',
      noisePreference: 'Quiet Environment',
    },
  },
];

async function runSeed() {
  try {
    const existingDemo = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.isDemo, true))
      .limit(1);

    if (existingDemo.length > 0) return;

    const insertedUserIds: Record<string, string> = {};

    for (const item of DEMO_USERS) {
      const insertedUsers = await db
        .insert(users)
        .values({
          uid: item.uid,
          email: item.email,
          authProvider: 'demo',
          emailVerified: false,
          identityVerified: false,
          verificationStatus: 'unverified',
          isDemo: true,
        })
        .onConflictDoNothing({ target: users.uid })
        .returning({ id: users.id });

      let userId = insertedUsers[0]?.id;
      if (!userId) {
        const found = await db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.uid, item.uid))
          .limit(1);
        userId = found[0]?.id;
      }
      if (!userId) continue;
      insertedUserIds[item.uid] = userId;

      await db
        .insert(profiles)
        .values({
          userId,
          ...item.profile,
        })
        .onConflictDoNothing({ target: profiles.userId });

      await db
        .insert(lifestylePreferences)
        .values({
          userId,
          ...item.lifestyle,
          strictNonSmokerOnly: false,
          strictFoodMatch: false,
          strictGenderMatch: false,
        })
        .onConflictDoNothing({ target: lifestylePreferences.userId });
    }

    const demoListings = [
      {
        ownerUid: 'demo-ananya-sharma',
        title: 'Sunlit 2BHK with Balcony Garden in Indiranagar',
        propertyType: '2BHK',
        monthlyRent: 18500,
        securityDeposit: 55000,
        availableRooms: 1,
        totalRooms: 2,
        furnishing: 'Fully Furnished',
        city: 'Bengaluru',
        locality: 'Indiranagar',
        landmarkNote: '~450 m walk to Indiranagar Metro Station (demo estimate)',
        latitude: 12.9784,
        longitude: 77.6408,
        availableFrom: '2026-12-15',
        description:
          'Spacious east-facing bedroom with attached washroom in a calm residential lane off 100 Feet Road. Shared modular kitchen, high-speed fiber Wi-Fi, washing machine, and shaded balcony.',
        amenities: ['Attached Washroom', 'Balcony', 'Fiber Wi-Fi', 'Washing Machine', 'Modular Kitchen', '24x7 Power Backup'],
        photos: [
          '/src/assets/images/flat_indiranagar_living_1795960667769.jpg',
          '/src/assets/images/hero_modern_apartment_1795960667257.jpg',
        ],
      },
      {
        ownerUid: 'demo-rohan-kulkarni',
        title: 'Modern 3BHK Flatshare near Sony Signal, Koramangala',
        propertyType: '3BHK',
        monthlyRent: 16800,
        securityDeposit: 50000,
        availableRooms: 1,
        totalRooms: 3,
        furnishing: 'Semi-Furnished',
        city: 'Bengaluru',
        locality: 'Koramangala',
        landmarkNote: '~600 m from Koramangala 4th Block BDA Complex (demo estimate)',
        latitude: 12.9352,
        longitude: 77.6245,
        availableFrom: '2026-12-10',
        description:
          'Bright corner room available in a 3BHK shared by two product engineers. Open island kitchen, dining space, covered two-wheeler parking, and zero brokerage.',
        amenities: ['Open Kitchen', 'Covered Parking', 'RO Purifier', 'Lift', 'Gated Security'],
        photos: [
          '/src/assets/images/flat_koramangala_studio_1795960667351.jpg',
          '/src/assets/images/flat_indiranagar_living_1795960667769.jpg',
        ],
      },
      {
        ownerUid: 'demo-meera-nair',
        title: 'Sea-Breeze Private Room in 2BHK Bandra West Flat',
        propertyType: '2BHK',
        monthlyRent: 26500,
        securityDeposit: 75000,
        availableRooms: 1,
        totalRooms: 2,
        furnishing: 'Fully Furnished',
        city: 'Mumbai',
        locality: 'Bandra West',
        landmarkNote: '~500 m from Carter Road Promenade (demo estimate)',
        latitude: 19.0607,
        longitude: 72.8295,
        availableFrom: '2026-12-20',
        description:
          'Well-lit private bedroom with oak study desk, wardrobe, AC, and peaceful leafy views. Ideal for students or working professionals seeking a quiet Bandra home.',
        amenities: ['AC', 'Study Desk', 'Cook Available', 'Wi-Fi', '24x7 Security'],
        photos: [
          '/src/assets/images/flat_bandra_bedroom_1795960667628.jpg',
          '/src/assets/images/hero_modern_apartment_1795960667257.jpg',
        ],
      },
      {
        ownerUid: 'demo-kabir-verma',
        title: 'Quiet 2BHK Apartment Steps from Hauz Khas Metro',
        propertyType: '2BHK',
        monthlyRent: 19500,
        securityDeposit: 39000,
        availableRooms: 1,
        totalRooms: 2,
        furnishing: 'Fully Furnished',
        city: 'Delhi NCR',
        locality: 'Hauz Khas',
        landmarkNote: '~350 m from Hauz Khas Metro Gate 2 (demo estimate)',
        latitude: 28.5494,
        longitude: 77.2001,
        availableFrom: '2026-12-05',
        description:
          'Independent second-floor 2BHK with warm wood interiors, sunlit lounge, and easy Yellow/Magenta line metro access for Gurugram or Central Delhi commutes.',
        amenities: ['Metro Adjacent', 'AC & Heater', 'Balcony', 'Fridge & Microwave', 'Intercom'],
        photos: [
          '/src/assets/images/hero_modern_apartment_1795960667257.jpg',
          '/src/assets/images/flat_bandra_bedroom_1795960667628.jpg',
        ],
      },
      {
        ownerUid: 'demo-priya-deshmukh',
        title: 'Green Canopy 2BHK Shared Apartment in Koregaon Park',
        propertyType: '2BHK',
        monthlyRent: 15500,
        securityDeposit: 40000,
        availableRooms: 1,
        totalRooms: 2,
        furnishing: 'Fully Furnished',
        city: 'Pune',
        locality: 'Koregaon Park',
        landmarkNote: '~400 m from Osho Teerth Park, Lane 5 (demo estimate)',
        latitude: 18.5362,
        longitude: 73.8939,
        availableFrom: '2026-12-12',
        description:
          'Serene 2BHK tucked inside tree-lined Koregaon Park. Dedicated WFH setup, calm neighborhood, and spotless shared kitchen.',
        amenities: ['WFH Desk', 'Balcony', 'Washing Machine', 'Wi-Fi', 'Two-Wheeler Parking'],
        photos: [
          '/src/assets/images/flat_indiranagar_living_1795960667769.jpg',
          '/src/assets/images/flat_koramangala_studio_1795960667351.jpg',
        ],
      },
      {
        ownerUid: 'demo-siddharth-rao',
        title: 'Bright 1BHK Independent Studio-Style Flat in Gachibowli',
        propertyType: '1BHK',
        monthlyRent: 14500,
        securityDeposit: 29000,
        availableRooms: 1,
        totalRooms: 1,
        furnishing: 'Semi-Furnished',
        city: 'Hyderabad',
        locality: 'Gachibowli',
        landmarkNote: '~1.2 km from DLF Cyber City, Gachibowli (demo estimate)',
        latitude: 17.4401,
        longitude: 78.3489,
        availableFrom: '2027-01-01',
        description:
          'Clean 1BHK suitable for solo living or paired flat-sharing near tech parks and IIIT Hyderabad. Lift, power backup, and peaceful top-floor ventilation.',
        amenities: ['Power Backup', 'Lift', 'Geyser', 'Covered Parking', 'Security'],
        photos: [
          '/src/assets/images/flat_bandra_bedroom_1795960667628.jpg',
        ],
      },
    ];

    for (const item of demoListings) {
      const ownerId = insertedUserIds[item.ownerUid];
      if (!ownerId) continue;

      const created = await db
        .insert(listings)
        .values({
          ownerId,
          title: item.title,
          propertyType: item.propertyType,
          monthlyRent: item.monthlyRent,
          securityDeposit: item.securityDeposit,
          availableRooms: item.availableRooms,
          totalRooms: item.totalRooms,
          furnishing: item.furnishing,
          city: item.city,
          locality: item.locality,
          landmarkNote: item.landmarkNote,
          latitude: item.latitude,
          longitude: item.longitude,
          availableFrom: item.availableFrom,
          description: item.description,
          amenities: item.amenities,
          isOccupied: false,
          isDemo: true,
        })
        .returning({ id: listings.id });

      const listingId = created[0]?.id;
      if (!listingId) continue;

      for (let i = 0; i < item.photos.length; i++) {
        await db.insert(listingPhotos).values({
          listingId,
          photoUrl: item.photos[i],
          caption: i === 0 ? 'Primary view' : 'Interior view',
          sortOrder: i,
        });
      }
    }
  } catch (error) {
    console.error('Error seeding demo data:', error);
  }
}

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().finally(() => {
      seedPromise = null;
    });
  }
  await seedPromise;
}
