import { useEffect, useRef } from 'react';
import { trackActivity } from '../services/activityService';
import { useAuth } from './useAuth';

function createEventId(action) {
  return `${action}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Safely records a standardized customer page/feature view once per mount.
 * Guarded with a ref so React Strict Mode double-effects never send duplicate events.
 */
export function useActivityTracking(action, metadata = null) {
  const { isAuthenticated, user } = useAuth();
  const sentRef = useRef(false);
  const metadataRef = useRef(metadata);

  useEffect(() => {
    metadataRef.current = metadata;
  }, [metadata]);

  useEffect(() => {
    if (!action || !isAuthenticated || user?.role !== 'customer') {
      return;
    }
    if (sentRef.current) {
      return;
    }
    sentRef.current = true;

    const eventId = createEventId(action);
    trackActivity({
      action,
      metadata: metadataRef.current || {},
      eventId,
    }).catch(() => {
      // Activity tracking must never interrupt user navigation.
    });
  }, [action, isAuthenticated, user?.role]);
}

