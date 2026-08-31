'use client';

import { useCallback, useRef, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'ghost' | 'danger' | 'outline';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: Variant;
  loading?: boolean;
  block?: boolean;
}

const VARIANT_CLASS: Record<Variant, string> = {
  primary: 'btn-primary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  outline: 'btn-outline',
};

export default function RippleButton({
  children,
  variant = 'primary',
  loading = false,
  block = false,
  className = '',
  onClick,
  disabled,
  ...rest
}: Props) {
  const btnRef = useRef<HTMLButtonElement>(null);

  const handleClick = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      const btn = btnRef.current;
      if (btn) {
        const rect = btn.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const ripple = document.createElement('span');
        ripple.className = 'ripple-effect';
        ripple.style.width = ripple.style.height = `${size}px`;
        ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
        ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
        btn.appendChild(ripple);
        ripple.addEventListener('animationend', () => ripple.remove());
      }
      onClick?.(e);
    },
    [onClick],
  );

  return (
    <button
      ref={btnRef}
      className={`btn ${VARIANT_CLASS[variant]} ${block ? 'btn-block' : ''} ${className}`.trim()}
      onClick={handleClick}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="btn-spinner" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
