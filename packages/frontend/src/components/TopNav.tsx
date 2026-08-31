'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, Home, LogIn, Radio, Settings, Sparkles, Trophy } from 'lucide-react';

const ITEMS = [
  { href: '/', label: 'Home', Icon: Home, exact: true },
  { href: '/feed', label: 'Sessions', Icon: Activity, exact: false },
  { href: '/sparks', label: 'Sparks', Icon: Sparkles, exact: false },
  { href: '/join', label: 'Join', Icon: LogIn, exact: false },
  { href: '/host', label: 'Host', Icon: Radio, exact: false },
  // admin removed from nav — accessible via direct URL only
  { href: '/leaderboard', label: 'Leaderboard', Icon: Trophy, exact: false },
  { href: '/settings', label: 'Settings', Icon: Settings, exact: false },
] as const;

export default function TopNav() {
  const pathname = usePathname();

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="BEAT MATCH home">
        <span className="brand-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </span>
        <span className="brand-text">
          BEAT<span> MATCH</span>
        </span>
      </Link>

      <nav className="top-nav" aria-label="Primary">
        {ITEMS.map(({ href, label, Icon, exact }) => {
          const active = isActive(href, exact);
          return (
            <Link
              key={href}
              href={href}
              className="nav-link"
              data-active={active}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
