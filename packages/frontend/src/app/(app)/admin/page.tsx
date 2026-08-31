'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { gsap } from 'gsap';
import { Activity, Flag, Shield, Sparkles, Users, UserCheck, RefreshCw } from 'lucide-react';
import { apiFetch, getMe, isAuthenticated } from '../../../lib/api';
import StatsCard from '../../../components/admin/StatsCard';
import ActivityFeed from '../../../components/admin/ActivityFeed';

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  totalSpaces: number;
  activeSpaces: number;
  totalSparks: number;
  totalReports: number;
  totalBlocks: number;
}

export default function AdminPage() {
  const router = useRouter();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [activity, setActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdate, setLastUpdate] = useState('');
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAuthenticated()) { router.replace('/login'); return; }
    getMe().then(res => {
      if (!res.user || (res.user as any).admin !== true) {
        setError('Access denied. Admin only.');
        setLoading(false);
      } else {
        fetchStats();
      }
    }).catch(() => {
      setError('Access denied.');
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!pageRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-gsap]', { y: 18, opacity: 0, duration: 0.5, ease: 'power3.out', stagger: 0.07 });
    }, pageRef);
    return () => ctx.revert();
  }, [stats]);

  const fetchStats = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ stats: AdminStats; recentActivity: any[] }>('/api/admin/stats');
      setStats(res.stats);
      setActivity(res.recentActivity || []);
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (err: any) {
      setError(err.message || 'Failed to load stats');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="admin-page"><p className="admin-loading">Loading dashboard...</p></div>;
  }

  return (
    <div className="admin-page" ref={pageRef}>
      <header className="admin-head" data-gsap>
        <h1>Admin Dashboard</h1>
        <p>System overview and moderation</p>
        <div className="admin-head-actions">
          {lastUpdate && <span className="admin-updated">Updated {lastUpdate}</span>}
          <button type="button" className="admin-refresh" onClick={fetchStats} aria-label="Refresh">
            <RefreshCw size={14} />
          </button>
        </div>
      </header>

      {error && <div className="admin-error">{error}</div>}

      {stats && (
        <>
          <div className="admin-stats-grid" data-gsap>
            <StatsCard label="Total Users" value={stats.totalUsers} icon={<Users size={20} />} accent="var(--accent)" />
            <StatsCard label="Active Now" value={stats.activeUsers} icon={<UserCheck size={20} />} accent="var(--amber)" />
            <StatsCard label="Spaces" value={stats.totalSpaces} icon={<Activity size={20} />} accent="var(--accent)" />
            <StatsCard label="Sparks" value={stats.totalSparks} icon={<Sparkles size={20} />} accent="#ff6b9d" />
            <StatsCard label="Reports" value={stats.totalReports} icon={<Flag size={20} />} accent="var(--danger)" />
            <StatsCard label="Blocks" value={stats.totalBlocks} icon={<Shield size={20} />} accent="var(--violet)" />
          </div>

          <section className="admin-section" data-gsap>
            <h2><Activity size={16} /> Recent Activity</h2>
            <ActivityFeed events={activity} />
          </section>
        </>
      )}
    </div>
  );
}
