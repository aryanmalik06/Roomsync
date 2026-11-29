import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthView } from './components/AuthView.tsx';
import { ProfileSetup } from './components/ProfileSetup.tsx';
import { LifestyleQuestionnaire } from './components/LifestyleQuestionnaire.tsx';
import { DiscoverRoommates } from './components/DiscoverRoommates.tsx';
import { FlatsExplorer } from './components/FlatsExplorer.tsx';
import { MatchesChat } from './components/MatchesChat.tsx';
import { UserDashboard } from './components/UserDashboard.tsx';
import type { AppRoute } from './types/roomsync.ts';

function AppShell() {
  const { loading } = useAuth();
  const [route, setRoute] = useState<AppRoute>('landing');
  const [unreadCount, setUnreadCount] = useState(0);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Search filters passed from landing search bar
  const [searchCity, setSearchCity] = useState('');
  const [searchLocality, setSearchLocality] = useState('');
  const [searchBudget, setSearchBudget] = useState('');
  const [searchPropertyType, setSearchPropertyType] = useState('Any');

  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar
        activeRoute={route}
        onNavigate={navigate}
        unreadCount={unreadCount}
      />

      <main className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-slate-500">
            Loading RoomSync...
          </div>
        ) : (
          <>
            {route === 'landing' && (
              <LandingPage
                onNavigate={navigate}
                onSearchSubmit={({ city, locality, budget, propertyType, target }) => {
                  setSearchCity(city);
                  setSearchLocality(locality);
                  setSearchBudget(budget);
                  setSearchPropertyType(propertyType);
                  navigate(target);
                }}
              />
            )}

            {route === 'auth' && (
              <AuthView
                onSuccess={(next) => navigate(next)}
                onCancel={() => navigate('landing')}
              />
            )}

            {route === 'profile-edit' && (
              <ProfileSetup onSaved={() => navigate('questionnaire')} />
            )}

            {route === 'questionnaire' && (
              <LifestyleQuestionnaire onComplete={() => navigate('discover')} />
            )}

            {route === 'discover' && (
              <DiscoverRoommates
                initialCity={searchCity}
                initialLocality={searchLocality}
                initialBudget={searchBudget}
                onNavigate={navigate}
              />
            )}

            {route === 'flats' && (
              <FlatsExplorer
                initialCity={searchCity}
                initialLocality={searchLocality}
                initialMaxRent={searchBudget}
                initialPropertyType={searchPropertyType}
                onNavigate={navigate}
              />
            )}

            {route === 'matches' && (
              <MatchesChat
                onNavigate={navigate}
                onUnreadChange={setUnreadCount}
              />
            )}

            {route === 'dashboard' && <UserDashboard onNavigate={navigate} />}
          </>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
