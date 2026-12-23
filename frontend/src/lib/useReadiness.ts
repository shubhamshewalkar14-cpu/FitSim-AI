import { useEffect, useState } from 'react';
import type { Readiness } from '@/engine/program';
import { localDay } from './deviceData';

// Share today's check-in across the planner and coach in this tab, not across accounts or days.
export function useReadiness(owner?: string) {
  const [date, setDate] = useState(localDay());
  useEffect(() => {
    const update = () => setDate(localDay());
    const timer = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);
  const key = 'fitsim-readiness:' + owner;
  const [choice, setChoice] = useState<{ key: string; date: string; value: Readiness }>();
  let readiness: Readiness = 'normal';
  if (choice?.key === key && choice.date === date) readiness = choice.value;
  else {
    try {
      const stored = sessionStorage.getItem(key);
      if (stored === date + ':reduced') readiness = 'reduced';
      if (stored === date + ':rest') readiness = 'rest';
    } catch {
      /* Browser storage is optional. */
    }
  }
  function setReadiness(value: Readiness) {
    const today = localDay();
    setDate(today);
    setChoice({ key, date: today, value });
    try {
      sessionStorage.setItem(key, today + ':' + value);
    } catch {
      /* In-memory selection remains usable. */
    }
  }
  return { readiness, setReadiness, date };
}
