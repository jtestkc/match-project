'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle, XCircle } from 'lucide-react';
import Link from 'next/link';
import { apiFetch } from '../../../lib/api';

function Inner() {
  const params = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = params.get('token');
    if (!token) { setStatus('error'); setMessage('Missing verification token'); return; }
    apiFetch('/api/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) })
      .then(() => { setStatus('success'); setMessage('Email verified successfully'); })
      .catch((err) => { setStatus('error'); setMessage(err.message || 'Verification failed'); });
  }, []);

  return (
    <div className="verify-page">
      <div className="verify-card">
        {status === 'loading' && <p>Verifying your email...</p>}
        {status === 'success' && <><CheckCircle size={40} style={{ color: 'var(--accent)' }} /><h2>Verified!</h2><p>{message}</p></>}
        {status === 'error' && <><XCircle size={40} style={{ color: 'var(--danger)' }} /><h2>Verification failed</h2><p>{message}</p></>}
        <Link href="/settings" className="btn btn-primary">Back to Settings</Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return <Suspense fallback={<div className="verify-page"><p>Loading...</p></div>}><Inner /></Suspense>;
}
