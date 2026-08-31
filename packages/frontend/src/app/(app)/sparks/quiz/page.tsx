'use client';

import { Suspense, useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { gsap } from 'gsap';
import {
  ArrowLeft,
  Check,
  Music,
  Users,
  Zap,
  MessageCircle,
  Compass,
} from 'lucide-react';
import { apiFetch, isAuthenticated } from '../../../../lib/api';

const AXES = ['lyrical_melodic', 'curator_shuffle', 'nostalgic_futuristic', 'hifi_lofi', 'energy_ambient'] as const;

interface Question {
  id: string;
  axis: (typeof AXES)[number];
  text: string;
  options: { value: number; label: string }[];
}

const QUESTIONS: Question[] = [
  {
    id: 'q1', axis: 'lyrical_melodic',
    text: 'What draws you into a song first?',
    options: [
      { value: 5, label: 'The lyrics — words hit me deep' },
      { value: 4, label: 'The melody — I hum it for days' },
      { value: 3, label: 'The beat — I need a groove' },
      { value: 2, label: 'The vibe — production and texture' },
      { value: 1, label: 'The energy — loud and electric' },
    ],
  },
  {
    id: 'q2', axis: 'curator_shuffle',
    text: 'How do you listen to music?',
    options: [
      { value: 5, label: 'Full albums, start to finish' },
      { value: 4, label: 'Curated playlists I make myself' },
      { value: 3, label: 'Algorithm playlists, shuffled' },
      { value: 2, label: 'Same few songs on repeat' },
      { value: 1, label: 'Radio or whatever is playing' },
    ],
  },
  {
    id: 'q3', axis: 'nostalgic_futuristic',
    text: 'Which era of music speaks to you?',
    options: [
      { value: 5, label: 'Classics — 60s–90s gold' },
      { value: 4, label: '2000s — early 2010s nostalgia' },
      { value: 3, label: 'Current hits — whatever is trending' },
      { value: 2, label: 'Underground and emerging artists' },
      { value: 1, label: 'Experimental and forward-facing' },
    ],
  },
  {
    id: 'q4', axis: 'hifi_lofi',
    text: 'What is your listening setup?',
    options: [
      { value: 5, label: 'Vinyl or lossless — I hear every detail' },
      { value: 4, label: 'Good headphones, high quality' },
      { value: 3, label: 'AirPods or standard earbuds' },
      { value: 2, label: 'Laptop speakers' },
      { value: 1, label: 'Whatever is handy' },
    ],
  },
  {
    id: 'q5', axis: 'energy_ambient',
    text: 'What is your go-to mood for music?',
    options: [
      { value: 5, label: 'High energy — workout, party, road trip' },
      { value: 4, label: 'Upbeat — good vibes, feel-good' },
      { value: 3, label: 'Chill — background while I work' },
      { value: 2, label: 'Mellow — winding down, late night' },
      { value: 1, label: 'Ambient or instrumental' },
    ],
  },
  {
    id: 'q6', axis: 'lyrical_melodic',
    text: 'What do you notice first in a new song?',
    options: [
      { value: 1, label: 'The vocal delivery and emotion' },
      { value: 2, label: 'The instrumental arrangement' },
      { value: 3, label: 'The bassline and rhythm' },
      { value: 4, label: 'The production quality' },
      { value: 5, label: 'The overall atmosphere' },
    ],
  },
  {
    id: 'q7', axis: 'curator_shuffle',
    text: 'Your music library is:',
    options: [
      { value: 1, label: 'Meticulously organised by mood' },
      { value: 2, label: 'Lots of playlists for different vibes' },
      { value: 3, label: 'One giant liked-songs list' },
      { value: 4, label: 'Whatever I saved recently' },
      { value: 5, label: 'I just search what I want' },
    ],
  },
  {
    id: 'q8', axis: 'nostalgic_futuristic',
    text: 'When recommending music you say:',
    options: [
      { value: 1, label: '"You have to hear this classic"' },
      { value: 2, label: '"This reminds me of high school"' },
      { value: 3, label: '"This is so good right now"' },
      { value: 4, label: '"Check out this underground gem"' },
      { value: 5, label: '"This is next-level, trust me"' },
    ],
  },
  {
    id: 'q9', axis: 'hifi_lofi',
    text: 'How important is audio quality to you?',
    options: [
      { value: 1, label: 'Top priority — I chase high fidelity' },
      { value: 2, label: 'Important when I sit and listen' },
      { value: 3, label: 'Nice to have, not essential' },
      { value: 4, label: 'Content matters more than quality' },
      { value: 5, label: 'I barely notice the difference' },
    ],
  },
  {
    id: 'q10', axis: 'energy_ambient',
    text: 'Pick a Saturday activity:',
    options: [
      { value: 1, label: 'Concert or club all night' },
      { value: 2, label: 'Road trip with a killer playlist' },
      { value: 3, label: 'Coffee shop with lo-fi playing' },
      { value: 4, label: 'Reading by the window, quiet' },
      { value: 5, label: 'Nature walk, no headphones' },
    ],
  },
];

const AXIS_ICONS: Record<string, React.ReactNode> = {
  lyrical_melodic: <Music size={15} />,
  curator_shuffle: <Users size={15} />,
  nostalgic_futuristic: <Compass size={15} />,
  hifi_lofi: <Zap size={15} />,
  energy_ambient: <MessageCircle size={15} />,
};

function computeScores(answers: Record<string, number>): Record<string, number> {
  const sums: Record<string, number[]> = {};
  for (const q of QUESTIONS) {
    if (!sums[q.axis]) sums[q.axis] = [];
    const v = answers[q.id];
    if (v !== undefined) sums[q.axis].push(v);
  }
  const scores: Record<string, number> = {};
  for (const axis of AXES) {
    const vals = sums[axis] || [];
    if (vals.length === 0) {
      scores[axis] = 0;
    } else {
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      scores[axis] = Math.round(((avg - 3) / 2) * 10) / 10;
    }
  }
  return scores;
}

function QuizContent() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const cardRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAuthenticated()) router.replace('/login');
  }, [router]);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !cardRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(cardRef.current, { y: 20, opacity: 0, duration: 0.4, ease: 'power2.out' });
    }, cardRef);
    return () => ctx.revert();
  }, [step]);

  const totalSteps = QUESTIONS.length;
  const current = QUESTIONS[step];
  const progress = ((step + 1) / totalSteps) * 100;

  useEffect(() => {
    if (progressRef.current) {
      gsap.to(progressRef.current, {
        width: `${progress}%`,
        duration: 0.4,
        ease: 'power2.out',
      });
    }
  }, [step, progress]);

  const select = (value: number) => {
    const next = { ...answers, [current.id]: value };
    setAnswers(next);
    if (step < totalSteps - 1) {
      setStep((s) => s + 1);
    } else {
      submitQuiz(next);
    }
  };

  const goBack = () => {
    if (step > 0) setStep((s) => s - 1);
  };

  const submitQuiz = useCallback(async (finalAnswers: Record<string, number>) => {
    setSubmitting(true);
    setError('');
    try {
      const scores = computeScores(finalAnswers);
      await apiFetch('/api/sparks/quiz', {
        method: 'PUT',
        body: JSON.stringify({ scores }),
      });
      router.push('/sparks');
    } catch (err: any) {
      setError(err.message || 'Failed to save quiz');
      setSubmitting(false);
    }
  }, [router]);

  if (!current) return null;

  return (
    <div className="quiz-page">
      <div className="quiz-header">
        <button type="button" className="btn-icon" onClick={goBack} disabled={step === 0} aria-label="Back">
          <ArrowLeft size={18} />
        </button>
        <div className="quiz-progress-track">
          <div className="quiz-progress-fill" ref={progressRef} style={{ width: `${progress}%` }} />
        </div>
        <span className="quiz-step-indicator">{step + 1}/{totalSteps}</span>
      </div>

      {error && <div className="toast toast-error" style={{ marginBottom: 16, position: 'static' }}>{error}</div>}

      <div className="quiz-card" ref={cardRef}>
        {submitting ? (
          <div className="quiz-submitting">
            <div className="spinner" />
            <h3>Building your sonic profile...</h3>
          </div>
        ) : (
          <>
            <div className="quiz-axis-badge">
              {AXIS_ICONS[current.axis]}
              <span>{current.axis.replace('_', ' / ')}</span>
            </div>

            <h2 className="quiz-question">{current.text}</h2>

            <div className="quiz-options">
              {current.options.map((opt) => {
                const selected = answers[current.id] === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`quiz-option ${selected ? 'selected' : ''}`}
                    onClick={() => select(opt.value)}
                  >
                    <span className="quiz-option-label">{opt.label}</span>
                    {selected && <Check size={16} className="quiz-option-check" />}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function QuizPage() {
  return (
    <Suspense fallback={<div className="spinner" />}>
      <QuizContent />
    </Suspense>
  );
}
