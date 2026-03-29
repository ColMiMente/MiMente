import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@views/auth";

interface NavLink {
  href: string;
  label: string;
  icon: string;
  show: boolean;
  mobileOnly?: boolean;
  desktopOnly?: boolean;
}

interface NavigationProps {
  showDashboardLink: boolean;
  currentPath: string;
}

export function Navigation({ showDashboardLink, currentPath: initialPath }: NavigationProps) {
  const { user, isAuthenticated, signOut } = useAuth();
  const [currentPath, setCurrentPath] = useState(initialPath);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    setHasHydrated(true);

    if (typeof window !== "undefined") {
      setCurrentPath(window.location.pathname);

      const handlePopState = () => setCurrentPath(window.location.pathname);
      window.addEventListener("popstate", handlePopState);

      const handlePageLoad = () => {
        setCurrentPath(window.location.pathname);
        setIsMobileMenuOpen(false);
      };
      document.addEventListener('astro:page-load', handlePageLoad);

      return () => {
        window.removeEventListener("popstate", handlePopState);
        document.removeEventListener('astro:page-load', handlePageLoad);
      };
    }
  }, []);

  const navLinks: NavLink[] = [
    { href: '/dashboard', label: 'Dashboard', icon: '📥', show: showDashboardLink },
    { href: '/chat', label: 'Chat', icon: '💬', show: true },
    { href: '/jobs', label: 'Cola', icon: '📋', show: true },
    { href: '/indexing', label: 'Indexación', icon: '🔮', show: true },
    { href: '/categories', label: 'Categorías', icon: '📂', show: true },
    { href: '/settings', label: 'Config', icon: '⚙️', show: true },
    { href: '/profile', label: 'Profile', icon: '👤', show: true },
  ];

  const visibleLinks = (isAuthenticated && user) ? navLinks.filter(link => link.show) : [];

  // Primary links for mobile bottom bar
  const bottomBarLinks = visibleLinks.slice(0, 4);

  const isActive = (href: string) => {
    const normalizedCurrent = currentPath.replace(/\/$/, '') || '/';
    const normalizedLink = href.replace(/\/$/, '') || '/';

    if (normalizedCurrent === normalizedLink) return true;
    if (normalizedCurrent.startsWith(normalizedLink + '/')) return true;

    return false;
  };

  const desktopActiveClass = "bg-dark-800 text-white shadow-lg shadow-dark-950/50";
  const desktopInactiveClass = "text-dark-400 hover:text-dark-200 hover:bg-dark-800/50";

  if (!hasHydrated) {
    return (
      <>
        <div className="hidden lg:block h-11 w-[520px]" aria-hidden="true" />
        <div className="hidden md:block lg:hidden h-10 w-[260px]" aria-hidden="true" />
        <div className="md:hidden h-16" aria-hidden="true" />
      </>
    );
  }

  const MobileDrawer = () => {
    if (!hasHydrated || !isAuthenticated || typeof document === "undefined") return null;

    return createPortal(
      <div
        className={`fixed inset-0 z-[10000] lg:hidden transition-all duration-300 ${isMobileMenuOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        {/* Backdrop - Glass effect */}
        <div
          className="absolute inset-0 bg-dark-950/60 backdrop-blur-[6px] transition-opacity duration-300"
          onClick={() => setIsMobileMenuOpen(false)}
        />

        {/* Drawer Content - Optimized for height */}
        <div
          className={`absolute top-0 left-0 bottom-0 w-[280px] bg-dark-900/95 backdrop-blur-2xl border-r border-dark-800/80 shadow-[0_0_50px_rgba(0,0,0,0.5)] transition-transform duration-500 cubic-bezier(0.16, 1, 0.3, 1) flex flex-col ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          {/* Drawer Header - More compact */}
          <div className="pt-8 pb-4 px-5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-lg shadow-lg shadow-primary-500/20">
                🧠
              </div>
              <span className="text-base font-bold text-dark-100 tracking-tight">Cerebro</span>
            </div>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-1.5 rounded-lg bg-dark-800/80 text-dark-400 hover:text-white hover:bg-dark-700 transition-all border border-dark-700/50"
              aria-label="Cerrar menú"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="h-[1px] mx-5 bg-gradient-to-r from-transparent via-dark-700 to-transparent opacity-50"></div>

          {/* Links List - Compressed to avoid scroll */}
          <div className="flex-1 overflow-y-hidden py-4 px-3 space-y-1">
            {visibleLinks.map(link => {
              const active = isActive(link.href);
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  data-astro-prefetch
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 group relative ${active ? 'bg-primary-500/15 text-primary-400 border border-primary-500/20 shadow-md shadow-primary-500/5' : 'text-dark-400 hover:bg-dark-800/80 hover:text-dark-100 border border-transparent'}`}
                >
                  <span className={`text-xl transition-transform duration-300 ${active ? 'scale-110' : 'group-hover:scale-110'}`}>
                    {link.icon}
                  </span>
                  <span className="font-semibold text-[0.9375rem] tracking-tight">{link.label}</span>
                  {active && (
                    <div className="ml-auto flex items-center">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary-500 shadow-[0_0_8px_rgba(59,130,246,0.6)]"></div>
                    </div>
                  )}
                </a>
              );
            })}
          </div>

          <div className="h-[1px] mx-5 bg-gradient-to-r from-transparent via-dark-700 to-transparent opacity-50"></div>

          {/* Drawer Footer - Compact User Profile */}
          <div className="p-5 bg-dark-950/20">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 via-primary-600 to-accent-pink flex items-center justify-center text-sm font-black text-white shadow-lg shadow-primary-500/20">
                {(user?.user_metadata?.full_name || user?.email || 'User')
                  .split(" ")
                  .map((part) => part[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-dark-100 truncate leading-tight">{user?.user_metadata?.full_name || user?.email || 'User'}</p>
                <p className="text-[0.7rem] text-dark-500 truncate mt-0.5">{user?.email}</p>
              </div>
            </div>

            <button
              onClick={signOut}
              className="w-full h-11 rounded-xl border border-red-500/20 bg-red-500/5 text-red-500 font-bold text-xs flex items-center justify-center gap-2 hover:bg-red-500/10 active:scale-[0.98] transition-all"
            >
              <span className="text-sm">🚪</span>
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  };

  return (
    <>
      {/* 1. Desktop Navigation (Top Bar) */}
      {isAuthenticated && (
        <nav className="hidden lg:flex items-center">
          <div className="flex items-center gap-1 bg-dark-900/50 rounded-2xl p-1.5 border border-dark-800/50">
            {visibleLinks.map(link => {
              const active = isActive(link.href);
              return (
                <a
                  key={link.href}
                  href={link.href}
                  data-astro-prefetch
                  className={`relative px-4 py-2 rounded-xl transition-all duration-300 font-medium text-sm flex items-center gap-2 ${active ? desktopActiveClass : desktopInactiveClass}`}
                >
                  <span className={`transition-transform duration-300 ${active ? 'scale-110' : ''}`}>
                    {link.icon}
                  </span>
                  <span>{link.label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-gradient-to-r from-primary-500 to-accent-cyan rounded-full"></span>
                  )}
                </a>
              );
            })}
          </div>
        </nav>
      )}

      {/* 2. Tablet Navigation (Top Bar - Icons only) */}
      {isAuthenticated && (
        <nav className="hidden md:flex lg:hidden items-center gap-1">
          {visibleLinks.slice(0, 5).map(link => {
            const active = isActive(link.href);
            return (
              <a
                key={link.href}
                href={link.href}
                data-astro-prefetch
                className={`p-2.5 rounded-xl transition-all duration-200 ${active ? desktopActiveClass : desktopInactiveClass}`}
                title={link.label}
              >
                <span className="text-lg">{link.icon}</span>
              </a>
            );
          })}
        </nav>
      )}

      {/* 3. Mobile Bottom Navigation Bar */}
      {isAuthenticated && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-[50] bg-dark-950/90 backdrop-blur-xl border-t border-dark-800/50 safe-area-pb shadow-[0_-10px_30px_rgba(0,0,0,0.5)]">
          <div className="flex justify-around items-center h-16">
            {bottomBarLinks.map(link => {
              const active = isActive(link.href);
              return (
                <a
                  key={link.href}
                  href={link.href}
                  data-astro-prefetch
                  className={`flex flex-col items-center justify-center flex-1 min-h-14 transition-colors ${active ? 'text-primary-400' : 'text-dark-400'}`}
                >
                  <span className={`text-xl mb-1 transition-transform ${active ? 'scale-110' : ''}`}>
                    {link.icon}
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-wide">
                    {link.label}
                  </span>
                </a>
              );
            })}

            {/* More / Menu Trigger */}
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center flex-1 min-h-14 text-dark-400"
              aria-label="Más opciones"
            >
              <div className="w-6 h-6 flex flex-col justify-center gap-1 mb-1">
                <span className="w-6 h-0.5 bg-current rounded-full"></span>
                <span className="w-6 h-0.5 bg-current rounded-full"></span>
                <span className="w-4 h-0.5 bg-current rounded-full"></span>
              </div>
              <span className="text-[11px] font-medium uppercase tracking-wide">Más</span>
            </button>
          </div>
        </nav>
      )}

      {/* 4. Mobile Drawer / Overlay Menu (Rendered via Portal) */}
      <MobileDrawer />
    </>
  );
}
