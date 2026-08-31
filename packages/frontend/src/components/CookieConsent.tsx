'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const STORAGE_KEY = 'beat_match_cookie_consent';

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consented = localStorage.getItem(STORAGE_KEY);
    if (!consented) setVisible(true);
  }, []);

  const accept = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="cookie-consent" role="alert">
      <div className="cookie-consent-body">
        <p>
          This site uses essential cookies for session persistence and authentication.
          By continuing, you accept our{' '}
          <a href="/privacy" target="_blank" rel="noopener noreferrer">
            Privacy Policy
          </a>.
        </p>
        <div className="cookie-consent-actions">
          <button type="button" className="btn btn-sm" onClick={accept}>
            Accept
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={accept}
            aria-label="Dismiss cookie notice"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
