import { useCallback, useEffect, useRef, useState } from 'react';
import {
  pumpFunService,
  type PumpFunListing,
} from '@/features/wallet/services';

interface UsePumpFunListingsOptions {
  fetchLimit?: number;
  displayLimit?: number;
  pollIntervalMs?: number;
}

interface UsePumpFunListingsResult {
  listings: PumpFunListing[];
  forYouListings: PumpFunListing[];
  runnerListings: PumpFunListing[];
  isLoading: boolean;
  error: string | null;
  serverError: string | null;
  lastUpdated: Date | null;
  refresh: () => Promise<void>;
}

export function usePumpFunListings(
  options: UsePumpFunListingsOptions = {}
): UsePumpFunListingsResult {
  const {
    fetchLimit = 6,
    displayLimit = 3,
    pollIntervalMs = 30_000,
  } = options;

  const [listings, setListings] = useState<PumpFunListing[]>([]);
  const [forYouListings, setForYouListings] = useState<PumpFunListing[]>([]);
  const [runnerListings, setRunnerListings] = useState<PumpFunListing[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  const loadListings = useCallback(
    async (showLoading = true) => {
      if (!isMountedRef.current) {
        return;
      }

      if (showLoading) {
        setIsLoading(true);
      }

      try {
        const response = await pumpFunService.fetchListings(fetchLimit);

        if (!isMountedRef.current) {
          return;
        }

        const forYouData = response.data.forYou;
        const runnersData = response.data.runners;

        setForYouListings(forYouData.listings);
        setRunnerListings(runnersData.listings);

        const runnerSlice = runnersData.listings.slice(0, displayLimit);
        setListings(runnerSlice);

        const runnerLastUpdated = runnersData.lastUpdated
          ? new Date(runnersData.lastUpdated)
          : null;
        setLastUpdated(
          runnerLastUpdated && !Number.isNaN(runnerLastUpdated.getTime())
            ? runnerLastUpdated
            : null
        );

        setServerError(runnersData.lastError ?? null);
        setError(null);
      } catch (err) {
        if (!isMountedRef.current) {
          return;
        }

        setServerError(null);
        const message =
          err instanceof Error ? err.message : 'Failed to load pump.fun data';
        setError(message);
      } finally {
        if (showLoading && isMountedRef.current) {
          setIsLoading(false);
        }
      }
    },
    [fetchLimit, displayLimit]
  );

  useEffect(() => {
    void loadListings(true);

    if (pollIntervalMs > 0) {
      intervalRef.current = setInterval(() => {
        void loadListings(false);
      }, pollIntervalMs);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [loadListings, pollIntervalMs]);

  const refresh = useCallback(async () => {
    await loadListings(true);
  }, [loadListings]);

  return {
    listings,
    forYouListings,
    runnerListings,
    isLoading,
    error,
    serverError,
    lastUpdated,
    refresh,
  };
}

