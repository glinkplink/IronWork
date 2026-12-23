import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { trackSpaPageview } from '../lib/analytics';

/** Sends Umami pageviews on SPA client-side navigations. */
export function useAnalyticsPageviews(): void {
  const location = useLocation();

  useEffect(() => {
    trackSpaPageview(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);
}