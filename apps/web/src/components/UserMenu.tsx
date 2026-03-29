import { useState, useRef, useEffect } from "react";
import { useAuth } from "@views/auth";
import { Button } from "./ui/Button";

/**
 * UserMenu Component - Refactored to use useAuth hook
 * Follows AGENTS.md guidelines (Hooks > Stores > Services)
 */
export function UserMenu() {
  const {
    user,
    isLoading,
    isAuthenticated,
    displayName,
    signOut
  } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Cerrar al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error("Error in handleSignOut:", error);
    } finally {
      setIsOpen(false);
    }
  };

  // Ancho fijo para evitar layout shift
  const containerClass = "w-40 flex items-center justify-end relative";

  // Mientras carga o hidrata, mostramos un skeleton
  if (!isMounted || isLoading) {
    return (
      <div className={containerClass}>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-full bg-dark-700 animate-pulse" />
          <div className="hidden sm:block w-16 h-4 bg-dark-700 rounded animate-pulse" />
          <div className="w-4 h-4 bg-dark-700 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  // Si no está autenticado, botón de login claro
  if (!isAuthenticated || !user) {
    return (
      <div className={containerClass}>
        <Button asChild size="sm" className="shadow-lg shadow-primary-500/20">
          <a href="/login" id="login-nav-button">Iniciar Sesión</a>
        </Button>
      </div>
    );
  }

  const initials = displayName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className={containerClass} ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 p-1 rounded-full hover:bg-dark-700/50 transition-colors ${isOpen ? 'bg-dark-700/50' : ''}`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-500 to-accent-pink flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-lg shadow-primary-500/20">
          {initials}
        </div>
        <span className="hidden sm:block text-dark-200 font-medium text-sm w-16 truncate text-left">
          {displayName}
        </span>
        <svg
          className={`w-4 h-4 text-dark-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-56 py-2 rounded-xl bg-dark-800 border border-dark-700 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="px-4 py-3 border-b border-dark-700">
            <p className="text-sm font-medium text-dark-100 truncate">{displayName}</p>
            <p className="text-xs text-dark-500 truncate">{user.email}</p>
          </div>

          <div className="py-1">
            <a
              href="/dashboard"
              className="flex items-center gap-3 px-4 py-2 text-dark-300 hover:bg-dark-700 hover:text-white transition-colors"
            >
              <span className="text-lg">📥</span>
              <span className="text-sm">Dashboard</span>
            </a>
            <a
              href="/chat"
              className="flex items-center gap-3 px-4 py-2 text-dark-300 hover:bg-dark-700 hover:text-white transition-colors"
            >
              <span className="text-lg">🧠</span>
              <span className="text-sm">Chat AI</span>
            </a>
            <a
              href="/categories"
              className="flex items-center gap-3 px-4 py-2 text-dark-300 hover:bg-dark-700 hover:text-white transition-colors"
            >
              <span className="text-lg">📂</span>
              <span className="text-sm">Categorías</span>
            </a>
          </div>

          <div className="border-t border-dark-700 pt-1 mt-1">
            <button
              onClick={handleSignOut}
              className="w-full flex items-center gap-3 px-4 py-2 text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors text-left"
            >
              <span className="text-lg">🚪</span>
              <span className="text-sm">Cerrar sesión</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
