import { useEffect, useState } from 'react';

export function Greeting(): React.JSX.Element {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const hour = now.getHours();

  return (
    <div className="flex items-center gap-2 sm:gap-5">
      <svg aria-hidden="true" viewBox="0 0 120 100" className="w-14 shrink-0 sm:w-28">
        <g className="dark:hidden" stroke="#eda549" strokeWidth="4" strokeLinecap="round">
          <path d="M58 6v6M25 19l5 5M13 51h7M91 19l-5 5M96 51h8"/>
          <circle cx="58" cy="51" r="30" fill="#ffda79" stroke="#ffbf61"/>
        </g>
        <g className="hidden dark:block" fill="#ffe5a6">
          <circle cx="58" cy="51" r="32"/>
          <circle cx="44" cy="32" r="5" fill="#f5ca83"/>
          <circle cx="55" cy="28" r="3" fill="#f5ca83"/>
          <path d="m96 8 3 8 7 3-7 3-3 8-3-8-7-3 7-3ZM19 26l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>
        </g>
        <g fill="#604133">
          <ellipse cx="46" cy="48" rx="2.6" ry="4"/>
          <ellipse cx="70" cy="48" rx="2.6" ry="4"/>
          <path d="M54 52q4 6 8 0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
        </g>
        <g fill="#ff9e7b">
          <ellipse cx="40" cy="55" rx="5" ry="3"/>
          <ellipse cx="76" cy="55" rx="5" ry="3"/>
        </g>
        <path fill="#accff6" d="M15 82a11 11 0 0 1 0-22 17 17 0 0 1 32 5 9 9 0 1 1 4 17Z"/>
        <path fill="#fffdf6" d="M45 91a12 12 0 0 1 3-24 16 16 0 0 1 23-3 21 21 0 0 1 39 7 10 10 0 0 1-2 20Z"/>
      </svg>
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-4xl">
          Good {hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}
        </h1>
        <p className="mt-1 text-xs font-medium text-muted-foreground sm:text-base">
          {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>
    </div>
  );
}
