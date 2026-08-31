'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ChevronDown, Mail, MessageCircle, Music } from 'lucide-react';
import RippleButton from '../../../components/RippleButton';

interface FaqItem {
  q: string;
  a: string;
}

const FAQS: FaqItem[] = [
  {
    q: 'What is BEAT-Match?',
    a: 'BEAT-Match is a synchronized music listening platform. You can create or join listening Spaces where everyone hears the same track at the same moment. It also includes Sparks, a music-based matching system to find people who share your taste.',
  },
  {
    q: 'How do I create a listening Space?',
    a: 'Go to the Host page, enter a YouTube URL or search for a track, and you will get a 4-character session code. Share that code with anyone — they join instantly, no sign-up required.',
  },
  {
    q: 'How does Sparks matching work?',
    a: 'Take the 10-question cognitive quiz to map your music personality across 5 axes (Lyrical/Melodic, Curator/Shuffle, Nostalgic/Futuristic, HiFi/LoFi, Energy/Ambient). We find users with similar profiles and suggest matches.',
  },
  {
    q: 'Is my data safe?',
    a: 'Yes. Your personal data is never shared with third parties. You control your visibility, can block users, and delete your account at any time. All matching data is anonymous until you choose to engage.',
  },
  {
    q: 'How do I delete my account?',
    a: 'Go to Settings → Privacy → Delete Account. This permanently removes your data and cognitive profile. This action cannot be undone.',
  },
  {
    q: 'How do I report a user?',
    a: 'On any profile or chat message, click the Report button. Select the reason and submit. Our moderation team reviews all reports.',
  },
];

export default function HelpPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [feedback, setFeedback] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !pageRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-gsap]', { y: 18, opacity: 0, duration: 0.5, ease: 'power3.out', stagger: 0.06 });
    }, pageRef);
    return () => ctx.revert();
  }, []);

  const sendFeedback = () => {
    if (!feedback.trim()) return;
    setSent(true);
    window.setTimeout(() => { setSent(false); setFeedback(''); }, 3000);
  };

  return (
    <div className="settings-page" ref={pageRef}>
      <header className="settings-head" data-gsap>
        <h1>Help center</h1>
        <p>Answers to common questions and ways to get in touch.</p>
      </header>

      <div className="settings-grid">
        <section className="settings-card span-2" data-gsap>
          <div className="card-title">
            <span className="ct-icon"><MessageCircle size={17} /></span>
            FAQ
          </div>
          <div className="faq-list">
            {FAQS.map((item, i) => (
              <div key={i} className={`faq-item ${openIdx === i ? 'open' : ''}`}>
                <button
                  type="button"
                  className="faq-question"
                  onClick={() => setOpenIdx(openIdx === i ? null : i)}
                >
                  <span>{item.q}</span>
                  <ChevronDown size={16} className={`faq-chevron ${openIdx === i ? 'rotated' : ''}`} />
                </button>
                {openIdx === i && (
                  <div className="faq-answer">
                    <p>{item.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="settings-card" data-gsap>
          <div className="card-title">
            <span className="ct-icon"><Mail size={17} /></span>
            Contact
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6, marginBottom: 16 }}>
            Need help with something else? Send us an email and we will get back to you.
          </p>
          <a href="mailto:support@beatmatch.app" className="btn btn-primary btn-block" style={{ textDecoration: 'none', textAlign: 'center' }}>
            <Mail size={16} />
            support@beatmatch.app
          </a>
        </section>

        <section className="settings-card" data-gsap>
          <div className="card-title">
            <span className="ct-icon"><Music size={17} /></span>
            Feedback
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6, marginBottom: 16 }}>
            Have a suggestion? Let us know what would make BEAT-Match better.
          </p>
          <div className="field" style={{ marginBottom: 12 }}>
            <textarea
              className="input"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value.slice(0, 500))}
              placeholder="Your feedback..."
              rows={4}
              style={{ resize: 'vertical', fontFamily: 'var(--font-body)' }}
            />
          </div>
          <RippleButton onClick={sendFeedback} disabled={!feedback.trim() || sent}>
            {sent ? 'Sent!' : 'Send feedback'}
          </RippleButton>
        </section>
      </div>
    </div>
  );
}
