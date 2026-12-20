/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { SubPageBar } from './components/SubPageBar';
import { useAuth } from './context/AuthContext';
import { AdmissionPage } from './pages/AdmissionPage';
import { GalleryPage } from './pages/GalleryPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NoticesPage } from './pages/NoticesPage';
import { ResultsPage } from './pages/ResultsPage';
import { RoutinesPage } from './pages/RoutinesPage';
import { TeachersPage } from './pages/TeachersPage';
import type { Language, RouteId } from './types/portal';

const VALID_ROUTES: RouteId[] = [
  'home',
  'notices',
  'routines',
  'teachers',
  'results',
  'admission',
  'gallery',
  'login',
];

function parseHashRoute(): RouteId {
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return VALID_ROUTES.includes(cleaned as RouteId) ? (cleaned as RouteId) : 'home';
}

const LANGUAGE_STORAGE_KEY = 'mka_portal_language';

function getInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

const LAST_ROUTE_KEY = 'mka_last_route';

export default function App() {
  const { authReady, accessStatus } = useAuth();
  const [activeRoute, setActiveRoute] = useState<RouteId>(() => parseHashRoute());
  const [visitedRoutes, setVisitedRoutes] = useState<RouteId[]>(() => [parseHashRoute()]);
  const [language, setLanguage] = useState<Language>(() => getInitialLanguage());
  const [restoredSessionRoute, setRestoredSessionRoute] = useState(false);
  const scrollPositionsRef = useRef<Partial<Record<RouteId, number>>>({});
  const activeRouteRef = useRef<RouteId>(activeRoute);

  useEffect(() => {
    activeRouteRef.current = activeRoute;
  }, [activeRoute]);

  const markVisited = useCallback((route: RouteId) => {
    setVisitedRoutes((prev) => (prev.includes(route) ? prev : [...prev, route]));
  }, []);

  const restoreScroll = useCallback((route: RouteId) => {
    const targetY = scrollPositionsRef.current[route] ?? 0;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, behavior: 'auto' });
    });
  }, []);

  const handleLanguageChange = useCallback((nextLang: Language) => {
    setLanguage(nextLang);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage failures in restricted browsing contexts
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const prevRoute = activeRouteRef.current;
      scrollPositionsRef.current[prevRoute] = window.scrollY;
      const next = parseHashRoute();
      markVisited(next);
      setActiveRoute(next);
      restoreScroll(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [markVisited, restoreScroll]);

  // Restore last visited dashboard route only when reopening root with an active session.
  useEffect(() => {
    if (!authReady || restoredSessionRoute) return;
    setRestoredSessionRoute(true);
    if (accessStatus === 'authorized' && !window.location.hash) {
      try {
        const lastRoute = window.localStorage.getItem(LAST_ROUTE_KEY);
        if (lastRoute === 'login') {
          window.location.hash = '#/login';
          markVisited('login');
          setActiveRoute('login');
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [authReady, accessStatus, restoredSessionRoute, markVisited]);

  useEffect(() => {
    document.documentElement.lang = language === 'bn' ? 'bn' : 'en';
    document.title =
      language === 'bn'
        ? 'MKA Official Portal — মিছিরা খাতুন একাডেমী'
        : 'MKA Official Portal — Mishira Khatun Academy';
  }, [language]);

  const handleNavigate = useCallback(
    (route: RouteId) => {
      scrollPositionsRef.current[activeRouteRef.current] = window.scrollY;
      const nextHash = route === 'home' ? '#/' : `#/${route}`;
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      }
      markVisited(route);
      setActiveRoute(route);
      try {
        window.localStorage.setItem(LAST_ROUTE_KEY, route);
      } catch {
        // Ignore storage errors
      }
      restoreScroll(route);
    },
    [markVisited, restoreScroll],
  );

  const renderVisitedRoute = (route: RouteId) => {
    switch (route) {
      case 'notices':
        return <NoticesPage language={language} />;
      case 'routines':
        return <RoutinesPage language={language} />;
      case 'teachers':
        return <TeachersPage language={language} />;
      case 'results':
        return <ResultsPage language={language} />;
      case 'admission':
        return <AdmissionPage language={language} onNavigateHome={() => handleNavigate('home')} />;
      case 'gallery':
        return <GalleryPage language={language} />;
      case 'login':
        return <LoginPage language={language} />;
      case 'home':
      default:
        return (
          <HomePage
            language={language}
            onLanguageChange={handleLanguageChange}
            onNavigate={handleNavigate}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F9F7] text-[#11221A]">
      <Header
        activeRoute={activeRoute}
        language={language}
        onLanguageChange={handleLanguageChange}
        onNavigate={handleNavigate}
      />
      {activeRoute !== 'home' && (
        <SubPageBar
          activeRoute={activeRoute}
          language={language}
          onLanguageChange={handleLanguageChange}
          onNavigateHome={() => handleNavigate('home')}
        />
      )}
      <main className="flex-1">
        {visitedRoutes.map((route) => (
          <div key={route} className={route === activeRoute ? '' : 'hidden'}>
            {renderVisitedRoute(route)}
          </div>
        ))}
      </main>
      <Footer
        language={language}
        onLanguageChange={handleLanguageChange}
        onNavigate={handleNavigate}
      />
    </div>
  );
}
