import { useEffect, useRef, useState } from 'react';

/**
 * Subscribes to the backend Server-Sent Events stream for real-time notice updates.
 * Automatically triggers `onNoticeChange` whenever a notice is created, updated, or deleted.
 */
export function useRealtimeNotices(onNoticeChange, enabled = true) {
  const [isLive, setIsLive] = useState(false);
  const [lastEventAt, setLastEventAt] = useState(null);
  const callbackRef = useRef(onNoticeChange);

  useEffect(() => {
    callbackRef.current = onNoticeChange;
  }, [onNoticeChange]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }

    const eventSource = new EventSource('/api/public/notices/stream');

    const handleConnected = () => {
      setIsLive(true);
    };

    const handleNoticeUpdate = (event) => {
      setLastEventAt(new Date().toISOString());
      let parsed = null;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        // ignore parse errors
      }
      if (typeof callbackRef.current === 'function') {
        callbackRef.current(parsed);
      }
    };

    const handleError = () => {
      setIsLive(false);
    };

    eventSource.addEventListener('connected', handleConnected);
    eventSource.addEventListener('notice_update', handleNoticeUpdate);
    eventSource.onerror = handleError;
    eventSource.onopen = () => setIsLive(true);

    return () => {
      eventSource.removeEventListener('connected', handleConnected);
      eventSource.removeEventListener('notice_update', handleNoticeUpdate);
      eventSource.close();
      setIsLive(false);
    };
  }, [enabled]);

  return { isLive, lastEventAt };
}

export default useRealtimeNotices;
