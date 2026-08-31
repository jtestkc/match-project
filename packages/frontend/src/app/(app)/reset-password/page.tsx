'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiFetch } from '../../../lib/api';
import RippleButton from '../../../components/RippleButton';

function Inner() {
  const params = useSearchParams();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setMessage('');
    if (password.length < 8) { setError('Password must be at least 8 characters'); return; }
    if (password !== confirm) { setError('Passwords do not match'); return; }
    if (!token) { setError('Missing reset token'); return; }
    try {
      await apiFetch('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) });
      setDone(true);
      setMessage('Password reset successful');
    } catch (err: any) {
      setError(err.message || 'Reset failed');
    }
  };

  if (!token) return <div className="reset-page"><p>Invalid or missing reset link.</p></div>;

  return (
    <div className="reset-page">
      <div className="reset-card">
        <h2>Reset Password</h2>
        {done ? (
          <>
            <p>{message}</p>
            <a href="/login" className="btn btn-primary">Go to Login</a>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>New Password</label>
              <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required />
            </div>
            <div className="field">
              <label>Confirm Password</label>
              <input className="input" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} minLength={8} required />
            </div>
            {error && <p className="field-error">{error}</p>}
            <RippleButton type="submit" block>Reset Password</RippleButton>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<div className="reset-page"><p>Loading...</p></div>}><Inner /></Suspense>;
}
