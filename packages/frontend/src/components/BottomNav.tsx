'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, Home, Radio, Sparkles } from 'lucide-react';

const ITEMS = [
  { href: '/', label: 'Home', Icon: Home },
  { href: '/sparks', label: 'Sparks', Icon: Sparkles },
  // admin removed from nav — direct URL only
  { href: '/join', label: 'Listen', Icon: Radio },
  { href: '/profile', label: 'Profile', Icon: Heart },
] as const;

export default function BottomNav() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <nav className="bottom-nav" aria-label="Bottom navigation">
      {ITEMS.map(({ href, label, Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            className={`bottom-nav-item ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={20} aria-hidden="true" />
            <span className="bottom-nav-label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
