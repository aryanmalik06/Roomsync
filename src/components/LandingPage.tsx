import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  MapPin,
  Search,
  ShieldCheck,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import type { AppRoute, DiscoverProfile, ListingItem } from '../types/roomsync.ts';
import { ListingImage, ProfileAvatar } from './AvatarOrVisual.tsx';

interface SearchPayload {
  city: string;
  locality: string;
  budget: string;
  propertyType: string;
  target: 'discover' | 'flats';
}

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  onSearchSubmit: (payload: SearchPayload) => void;
}

const DEMO_TESTIMONIALS = [
  {
    name: 'Riya Sengupta',
    role: 'Product Analyst · Bengaluru (Demo Testimonial)',
    quote:
      'Before RoomSync, broker groups kept pushing mismatched flats. Seeing a 91% sleep and cleanliness compatibility breakdown helped me move into an Indiranagar 2BHK with zero kitchen friction.',
  },
  {
    name: 'Arjun Malhotra',
    role: 'M.Tech Student · Pune (Demo Testimonial)',
    quote:
      'Relocating for my final semester felt daunting until I matched with another early-riser in Koregaon Park. We split a furnished flat within four days without paying brokerage.',
  },
  {
    name: 'Neha Chawla',
    role: 'UX Designer · Mumbai (Demo Testimonial)',
    quote:
      'Only allowing chat after a mutual match made outreach calm and spam-free. Sharing flat listings directly inside the chat saved us dozens of messy WhatsApp threads.',
  },
];

const FAQS = [
  {
    q: 'How is the RoomSync compatibility percentage calculated?',
    a: 'Compatibility is calculated using weighted similarity across 8 lifestyle parameters: Sleeping Schedule (15%), Cleanliness (15%), Smoking Habits (15%), Budget Compatibility (15%), Food Preference (10%), Party Habits (10%), Personal Space (10%), and Work/Study Timing (10%). Undisclosed or missing answers are never treated as matching.',
  },
  {
    q: 'Does a high compatibility score guarantee a great roommate experience?',
    a: 'No algorithm can guarantee human compatibility. Scores highlight aligned daily habits so you can focus your conversations on the right matches before signing a lease.',
  },
  {
    q: 'Who can message me on RoomSync?',
    a: 'Messaging is strictly limited to mutual matches. Neither party can message the other until both profiles express interest, and you can block or report any user or listing at any time.',
  },
  {
    q: 'Are exact flat addresses or phone numbers shown publicly?',
    a: 'No. RoomSync only shows your preferred locality, city, and approximate area pins on maps. Your exact residential address and private contact details remain hidden.',
  },
];

type LegalDoc = 'about' | 'contact' | 'privacy' | 'terms' | null;

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  onSearchSubmit,
}) => {
  const [city, setCity] = useState('Bengaluru');
  const [locality, setLocality] = useState('');
  const [budget, setBudget] = useState('');
  const [propertyType, setPropertyType] = useState('2BHK');

  const [featuredRoommates, setFeaturedRoommates] = useState<DiscoverProfile[]>([]);
  const [featuredFlats, setFeaturedFlats] = useState<ListingItem[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalDoc, setLegalDoc] = useState<LegalDoc>(null);

  useEffect(() => {
    fetch('/api/discover')
      .then((r) => r.json())
      .then((d) => setFeaturedRoommates((d.profiles || []).slice(0, 3)))
      .catch(() => {});

    fetch('/api/listings')
      .then((r) => r.json())
      .then((d) => setFeaturedFlats((d.listings || []).slice(0, 3)))
      .catch(() => {});
  }, []);

  const handleSearch = (e: React.FormEvent, target: 'discover' | 'flats') => {
    e.preventDefault();
    onSearchSubmit({ city, locality, budget, propertyType, target });
  };

  return (
    <div className="bg-[#F8FAFC]">
      {/* 1. HERO SECTION */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-[#0D9488] mb-3">
                Find Your Space. Match Your Lifestyle.
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#0F1E36] tracking-tight leading-[1.1] text-balance">
                Find Your Perfect Flatmate, Not Just a Flat.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                RoomSync pairs students, working professionals, and independent renters across India by aligning sleep schedules, cleanliness habits, food preferences, and rent budgets before you ever tour a flat.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('discover')}
                  className="px-6 py-3.5 rounded-xl bg-[#0F1E36] hover:bg-[#172B4D] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Find My Roommate
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('flats')}
                  className="px-6 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0F1E36] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  Explore Flats
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_modern_apartment_1795960667257.jpg"
                  alt="Sunlit modern shared apartment living room in Bengaluru"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 5. SEARCH BAR ROW */}
          <form
            onSubmit={(e) => handleSearch(e, 'flats')}
            className="mt-10 p-4 sm:p-5 rounded-2xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                City
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">All Cities</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Delhi NCR">Delhi NCR</option>
                <option value="Pune">Pune</option>
                <option value="Hyderabad">Hyderabad</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Preferred Locality
              </label>
              <input
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="Indiranagar, Bandra..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Monthly Budget (INR)
              </label>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g. 20000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Property Type
              </label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="Any">Any Type</option>
                <option value="1BHK">1BHK</option>
                <option value="2BHK">2BHK</option>
                <option value="3BHK">3BHK</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Search Flats
            </button>
          </form>
        </div>
      </section>

      {/* 6. HOW IT WORKS */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] tracking-tight">
            How RoomSync Works
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2">
            Four structured steps designed to replace guesswork with transparent lifestyle alignment.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01. Create Your Profile',
              text: 'Add your city, locality preferences, monthly rent budget, and work or college schedule.',
            },
            {
              step: '02. Set Your Lifestyle',
              text: 'Answer 10 clear habit cards covering sleep hours, cleanliness, smoking, food, and guest comfort.',
            },
            {
              step: '03. Discover Compatible Roommates',
              text: 'Browse ranked roommate profiles with transparent 0–100% compatibility breakdowns and strict filters.',
            },
            {
              step: '04. Connect and Move In',
              text: 'Unlock private chat upon mutual match, share flat listings in-thread, and coordinate visits safely.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="bg-white border border-slate-200 rounded-2xl p-6"
            >
              <h3 className="font-display text-base font-bold text-[#0F1E36]">
                {item.step}
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. FEATURED ROOMMATE PROFILES */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] tracking-tight">
                Featured Roommate Profiles
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Sample demo profiles illustrating how lifestyle habits and budgets are displayed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="text-sm font-semibold text-[#0D9488] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Browse All Roommates
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredRoommates.map((p) => (
              <div
                key={p.userId}
                className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-3.5">
                    <ProfileAvatar
                      src={p.photoUrl}
                      name={p.fullName}
                      className="w-14 h-14 rounded-2xl text-base"
                    />
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0F1E36]">
                        {p.fullName}, {p.age}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {p.occupation} · {p.preferredLocality}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 text-xs text-slate-600 flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#0F1E36]">
                      ₹{p.monthlyBudget.toLocaleString('en-IN')}/mo
                    </span>
                    <span>·</span>
                    <span>{p.city}</span>
                    {p.isDemo && (
                      <>
                        <span>·</span>
                        <span>Demo Profile</span>
                      </>
                    )}
                  </div>
                  <p className="mt-3 text-sm text-slate-600 line-clamp-2">{p.aboutMe}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('discover')}
                  className="mt-5 w-full py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F1E36] cursor-pointer"
                >
                  Check Compatibility
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FEATURED FLAT LISTINGS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] tracking-tight">
              Featured Flat Listings
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Sample 1BHK, 2BHK, and 3BHK demo flatshares across major Indian cities.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('flats')}
            className="text-sm font-semibold text-[#0D9488] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            Explore All Flats
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredFlats.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <ListingImage
                  src={item.photos[0]?.photoUrl}
                  alt={item.title}
                  className="w-full h-48 object-cover"
                />
                <div className="p-5">
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <span className="font-semibold text-[#0D9488]">{item.propertyType}</span>
                    <span>·</span>
                    <span>{item.furnishing}</span>
                    {item.isDemo && (
                      <>
                        <span>·</span>
                        <span>Demo Listing</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-base font-bold text-[#0F1E36] mt-1.5 line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {item.locality}, {item.city}
                  </p>
                  <div className="mt-4 font-mono text-base font-bold tabular-nums text-[#0F1E36]">
                    ₹{item.monthlyRent.toLocaleString('en-IN')}/mo
                  </div>
                </div>
              </div>
              <div className="px-5 pb-5">
                <button
                  type="button"
                  onClick={() => onNavigate('flats')}
                  className="w-full py-2.5 rounded-xl bg-[#0F1E36] text-white text-xs font-semibold cursor-pointer"
                >
                  View Flat Details
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 9. BENEFITS OF ROOMSYNC */}
      <section className="bg-[#0F1E36] text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Built for Calm, Transparent Shared Living
            </h2>
            <p className="text-sm sm:text-base text-slate-300 mt-2">
              Every matching rule and privacy safeguard is engineered around real day-to-day flatmate compatibility.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-[#172B4D] border border-white/10">
              <Sliders className="w-6 h-6 text-[#14B8A6] mb-3" />
              <h3 className="font-display text-base font-bold">
                Weighted Lifestyle Scoring
              </h3>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                Full 8-factor compatibility breakdown with strict hard filters and zero false matches from missing answers.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-[#172B4D] border border-white/10">
              <Users className="w-6 h-6 text-[#14B8A6] mb-3" />
              <h3 className="font-display text-base font-bold">
                Mutual-Match Messaging
              </h3>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                Chat opens only after mutual interest, keeping outreach respectful and focused on compatible flatmates.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-[#172B4D] border border-white/10">
              <ShieldCheck className="w-6 h-6 text-[#14B8A6] mb-3" />
              <h3 className="font-display text-base font-bold">
                Privacy & Verification Controls
              </h3>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                Exact flat numbers and personal phone numbers stay hidden; block or report suspicious activity in one click.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 10. DEMO TESTIMONIALS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] tracking-tight">
            Shared Living Stories (Demo Content)
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Illustrative demo testimonials showing typical student and young-professional workflows on RoomSync.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {DEMO_TESTIMONIALS.map((t) => (
            <blockquote
              key={t.name}
              className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between"
            >
              <p className="text-sm text-slate-700 leading-relaxed">"{t.quote}"</p>
              <footer className="mt-5 pt-4 border-t border-slate-100">
                <div className="text-sm font-bold text-[#0F1E36]">{t.name}</div>
                <div className="text-xs text-slate-500 mt-0.5">{t.role}</div>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* 11. FAQ SECTION */}
      <section className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F1E36] tracking-tight text-center mb-8">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left font-display text-sm sm:text-base font-semibold text-[#0F1E36] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 12. FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="font-display text-lg font-bold text-[#0F1E36]">RoomSync</div>
            <p className="text-xs text-slate-500 mt-1">
              Find Your Space. Match Your Lifestyle.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setLegalDoc('about')}
              className="hover:text-[#0F1E36] cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('contact')}
              className="hover:text-[#0F1E36] cursor-pointer"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-[#0F1E36] cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-[#0F1E36] cursor-pointer"
            >
              Terms
            </button>
          </div>
        </div>
      </footer>

      {/* Footer Info Modal */}
      {legalDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F1E36] capitalize">
                {legalDoc === 'privacy'
                  ? 'Privacy Policy'
                  : legalDoc === 'terms'
                  ? 'Terms of Service'
                  : legalDoc}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDoc(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-sm text-slate-600 space-y-2.5 leading-relaxed">
              {legalDoc === 'about' && (
                <p>
                  RoomSync helps college students, working professionals, and independent renters across India discover compatible roommates and shared apartments using structured lifestyle compatibility.
                </p>
              )}
              {legalDoc === 'contact' && (
                <p>
                  For safety reports or platform support, use the in-app Report & Block tools on any profile or listing, or email support@roomsync.in.
                </p>
              )}
              {legalDoc === 'privacy' && (
                <>
                  <p>
                    RoomSync collects only the profile, lifestyle, and listing information you choose to provide. Exact street addresses and private contact details are never displayed publicly.
                  </p>
                  <p>
                    Mapping features integrate Google Maps Platform and are subject to the Google Privacy Policy.
                  </p>
                </>
              )}
              {legalDoc === 'terms' && (
                <>
                  <p>
                    RoomSync compatibility percentages provide informational lifestyle alignment and do not guarantee a successful roommate arrangement or tenancy. Always inspect properties in person before transferring deposits.
                  </p>
                  <p>
                    Interactive map features integrate Google Maps Platform and are subject to Google Maps/Google Earth Additional Terms of Service.
                  </p>
                </>
              )}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setLegalDoc(null)}
                className="px-4 py-2 rounded-xl bg-[#0F1E36] text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
