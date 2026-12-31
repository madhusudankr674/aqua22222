import { useState } from 'react';
import { Droplets, Globe, Menu, Moon, Sun, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const { t, language, toggleLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { firebaseUser } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { to: '/', label: t.nav.home },
    { to: '/report', label: t.nav.report },
    { to: '/track', label: t.nav.track },
    { to: '/engineer', label: t.nav.engineer },
    { to: '/awareness', label: t.nav.awareness },
  ];

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            <Droplets className="h-5 w-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />
            <span>{t.brandName}</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive(item.to)
                    ? 'border-sky-700 text-sky-800 dark:border-sky-400 dark:text-sky-300'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? t.theme.light : t.theme.dark}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              aria-label="Toggle language between English and Kannada"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'en' ? 'ಕನ್ನಡ' : 'EN'}</span>
            </button>

            <Link
              to="/login"
              className="hidden sm:inline-flex h-10 items-center justify-center rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
            >
              {firebaseUser ? t.nav.account : t.nav.login}
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden cursor-pointer shrink-0"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950 lg:hidden">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                    isActive(item.to)
                      ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/about"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                {t.nav.about}
              </Link>
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="mt-1 rounded-lg bg-sky-700 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-sky-800"
              >
                {firebaseUser ? t.nav.account : t.nav.login}
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-slate-900 text-slate-300 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 font-display text-base font-bold text-white">
                <Droplets className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span>{t.brandName}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">{t.tagline}</p>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display text-sm font-semibold text-white">Portal Links</h3>
              <ul className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    {t.nav.home}
                  </Link>
                </li>
                <li>
                  <Link to="/report" className="hover:text-white transition-colors">
                    {t.nav.report}
                  </Link>
                </li>
                <li>
                  <Link to="/track" className="hover:text-white transition-colors">
                    {t.nav.track}
                  </Link>
                </li>
                <li>
                  <Link to="/engineer" className="hover:text-white transition-colors">
                    {t.nav.engineer}
                  </Link>
                </li>
                <li>
                  <Link to="/awareness" className="hover:text-white transition-colors">
                    {t.nav.awareness}
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-white transition-colors">
                    {t.nav.about}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display text-sm font-semibold text-white">
                Community Water Scope
              </h3>
              <p className="text-xs leading-relaxed text-slate-400">
                Citizen water observations support timely municipal and Grama Panchayat maintenance
                and formal lab referrals.
              </p>
            </div>
          </div>
          <div className="mt-8 border-t border-slate-800 pt-5 text-xs text-slate-500">
            © {new Date().getFullYear()} Aqua Connect. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
