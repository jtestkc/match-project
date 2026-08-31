'use client';

interface Genre { genre: string; count: number }

export default function GenreBar({ data }: { data: Genre[] }) {
  if (!data || data.length === 0) return <p className="admin-empty">No genre data yet</p>;

  const max = Math.max(...data.map(g => g.count), 1);

  return (
    <div className="admin-genres">
      {data.map(g => (
        <div key={g.genre} className="admin-genre-row">
          <span className="admin-genre-label">{g.genre}</span>
          <div className="admin-genre-track">
            <div className="admin-genre-fill" style={{ width: `${(g.count / max) * 100}%` }} />
          </div>
          <span className="admin-genre-count">{g.count}</span>
        </div>
      ))}
    </div>
  );
}
