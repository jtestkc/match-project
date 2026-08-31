'use client';

export default function StatsCard({ label, value, icon, accent }: { label: string; value: string | number; icon: React.ReactNode; accent?: string }) {
  return (
    <div className="admin-stat-card">
      <div className="admin-stat-icon" style={{ color: accent || 'var(--accent)' }}>{icon}</div>
      <div className="admin-stat-body">
        <span className="admin-stat-value">{typeof value === 'number' ? value.toLocaleString() : value}</span>
        <span className="admin-stat-label">{label}</span>
      </div>
    </div>
  );
}
