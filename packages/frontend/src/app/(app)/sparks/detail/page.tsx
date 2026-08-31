'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Flag,
  Heart,
  Shield,
  ThumbsDown,
  ThumbsUp,
  Users,
  Sparkles,
  X,
  MessageCircle,
} from 'lucide-react';
import RippleButton from '../../../../components/RippleButton';
import { apiFetch, isAuthenticated } from '../../../../lib/api';

interface SparkState {
  id: string;
  phase: string;
  clip?: { videoId: string; title?: string };
  other?: { id: string; username: string };
  you: { id: string; username: string };
}

function SparkDetailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const userId = searchParams.get('id') || '';
  const compatFromQuery = parseFloat(searchParams.get('match') || '0');

  const [spark, setSpark] = useState<SparkState | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [reporting, setReporting] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState('');

  useEffect(() => {
    if (!isAuthenticated()) router.replace('/login');
  }, [router]);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }
    // try to treat userId as a sparkId
    apiFetch<{ spark: SparkState }>(`/api/sparks/${userId}`)
      .then((data) => {
        setSpark(data.spark);
        setLoading(false);
      })
      .catch(() => {
        // not a sparkId, just show user profile
        setLoading(false);
      });
  }, [userId]);

  const createSpark = async () => {
    if (!userId) return;
    setCreating(true);
    setError('');
    try {
      const data = await apiFetch<{ spark: SparkState }>('/api/sparks/create', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: userId }),
      });
      setSpark(data.spark);
    } catch (err: any) {
      setError(err.message || 'Failed to create spark');
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    if (!creating && spark && spark.id !== userId) {
      router.replace(`/sparks/detail?id=${spark.id}&match=${compatFromQuery}`);
    }
  }, [spark, creating, userId, router, compatFromQuery]);

  const sendVibe = async (emoji: string) => {
    if (!spark) return;
    try {
      await apiFetch(`/api/sparks/${spark.id}/vibe`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
    } catch (err: any) {
      setError(err.message || 'Failed to send vibe');
    }
  };

  const decide = async (decision: 'extend' | 'reject') => {
    if (!spark) return;
    try {
      await apiFetch(`/api/sparks/${spark.id}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      router.push('/sparks');
    } catch (err: any) {
      setError(err.message || 'Failed to record decision');
    }
  };

  const handleReport = async () => {
    if (!reportReason.trim() || reportReason.length < 10) {
      setError('Reason must be at least 10 characters');
      return;
    }
    setReporting(true);
    try {
      await apiFetch('/api/moderation/report', {
        method: 'POST',
        body: JSON.stringify({ targetId: spark?.other?.id || userId, type: 'user', reason: reportReason }),
      });
      setShowReportForm(false);
      setReportReason('');
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to submit report');
    } finally {
      setReporting(false);
    }
  };

  const handleBlock = async () => {
    setBlocking(true);
    try {
      await apiFetch('/api/moderation/block', {
        method: 'POST',
        body: JSON.stringify({ targetId: spark?.other?.id || userId }),
      });
      router.push('/sparks');
    } catch (err: any) {
      setError(err.message || 'Failed to block user');
    } finally {
      setBlocking(false);
    }
  };

  if (loading) {
    return (
      <div className="spark-detail-page">
        <div className="sparks-loading">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="spark-detail-page">
        <div className="auth-card-wrapper">
          <div className="auth-card">
            <p>No user specified</p>
            <RippleButton block onClick={() => router.push('/sparks')}>
              <ArrowLeft size={16} /> Back to matches
            </RippleButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="spark-detail-page">
      <div className="spark-detail-header">
        <button type="button" className="btn-icon" onClick={() => router.push('/sparks')} aria-label="Back">
          <ArrowLeft size={18} />
        </button>
      </div>

      {error && <div className="toast toast-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="spark-detail-card">
        <div className="spark-detail-avatar">
          <Users size={36} />
        </div>

        <h1 className="spark-detail-name">
          {spark?.other?.username || 'Match'}
        </h1>

        <div className="spark-detail-compat">
          <div
            className="compat-ring"
            style={{
              background: `conic-gradient(var(--accent) 0% ${compatFromQuery * 100}%, var(--border) ${compatFromQuery * 100}% 100%)`,
            }}
          >
            <span>{Math.round(compatFromQuery * 100)}%</span>
          </div>
          <p>Compatibility</p>
        </div>

        {spark ? (
          <>
            <div className="spark-phase-badge">
              <Sparkles size={14} />
              <span>Phase: {spark.phase}</span>
            </div>

            <div className="spark-detail-actions">
              <RippleButton onClick={() => sendVibe('fire')} variant="outline">
                <Heart size={16} /> Fire
              </RippleButton>
              <RippleButton onClick={() => sendVibe('heart')} variant="outline">
                <ThumbsUp size={16} /> Heart
              </RippleButton>
              <RippleButton onClick={() => sendVibe('skull')} variant="outline">
                <ThumbsDown size={16} /> Skull
              </RippleButton>
            </div>

            <div className="spark-detail-decide">
              <RippleButton onClick={() => decide('reject')} variant="ghost">
                <X size={16} /> Pass
              </RippleButton>
              <RippleButton onClick={() => decide('extend')}>
                <MessageCircle size={16} /> Extend
              </RippleButton>
            </div>

            <div className="spark-mod-actions">
              <button type="button" className="mod-btn" onClick={() => setShowReportForm(true)}>
                <Flag size={14} /> Report
              </button>
              <button type="button" className="mod-btn danger" onClick={handleBlock} disabled={blocking}>
                <Shield size={14} /> {blocking ? 'Blocking...' : 'Block'}
              </button>
            </div>

            {showReportForm && (
              <div className="report-form">
                <textarea
                  className="input"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value.slice(0, 500))}
                  placeholder="Why are you reporting this user? (10-500 characters)"
                  rows={3}
                  style={{ marginBottom: 10, resize: 'vertical' }}
                />
                <div className="report-form-actions">
                  <button type="button" className="text-link" onClick={() => { setShowReportForm(false); setReportReason(''); }}>
                    Cancel
                  </button>
                  <RippleButton onClick={handleReport} loading={reporting} disabled={reportReason.length < 10}>
                    <Flag size={14} /> Submit report
                  </RippleButton>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="spark-detail-create">
            <RippleButton block onClick={createSpark} loading={creating}>
              <Sparkles size={16} />
              {creating ? 'Creating spark...' : 'Create spark'}
            </RippleButton>
            <button type="button" className="text-link" onClick={() => router.push('/sparks')}>
              Back to matches
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SparkDetailPage() {
  return (
    <Suspense fallback={<div className="spinner" />}>
      <SparkDetailContent />
    </Suspense>
  );
}
