'use client';

import { Clock } from 'lucide-react';

interface Activity {
  type: string;
  timestamp: number;
  details?: Record<string, any>;
}

const LABELS: Record<string, string> = {
  track_play: 'Track played',
  golden_hour_pass: 'Golden Hour completed',
  golden_hour_fail: 'Golden Hour missed',
  spark_match: 'Spark match',
  song_drop_claimed: 'Song drop claimed',
  invite_claimed: 'Invite claimed',
};

export default function ActivityFeed({ events }: { events: Activity[] }) {
  if (!events || events.length === 0) {
    return <p className="admin-empty">No recent activity</p>;
  }

  return (
    <div className="admin-activity">
      {events.map((e, i) => (
        <div key={i} className="admin-activity-item">
          <span className="admin-activity-type">{LABELS[e.type] || e.type}</span>
          <span className="admin-activity-time">
            <Clock size={11} />
            {formatTime(e.timestamp)}
          </span>
        </div>
      ))}
    </div>
  );
}

function formatTime(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}
