import express, { Router } from "express";
import {
  authenticateUser,
  type AuthenticatedRequest,
} from "../middleware/auth.js";
import {
  getPumpFunListings,
  getPumpFunRunners,
  PUMP_FUN_FOR_YOU_SOURCE_URL,
  PUMP_FUN_RUNNERS_SOURCE_URL,
} from "../lib/pumpFun.js";

const router: Router = express.Router();

router.get(
  "/",
  authenticateUser,
  (req: AuthenticatedRequest, res: express.Response) => {
    const rawLimit = req.query.limit;
    const limit =
      typeof rawLimit === "string" ? parseInt(rawLimit, 10) : undefined;

    const {
      listings: forYouListings,
      lastUpdated: lastUpdatedForYou,
      lastError: lastErrorForYou,
    } = getPumpFunListings();
    const {
      listings: runnerListings,
      lastUpdated: lastUpdatedRunners,
      lastError: lastErrorRunners,
    } = getPumpFunRunners();

    const maxResults = Number.isFinite(limit) ? Math.max(0, limit!) : 6;

    res.json({
      success: true,
      data: {
        forYou: {
          listings: forYouListings.slice(0, maxResults),
          lastUpdated: lastUpdatedForYou?.toISOString() ?? null,
          lastError: lastErrorForYou ?? null,
          source: PUMP_FUN_FOR_YOU_SOURCE_URL,
          totalAvailable: forYouListings.length,
        },
        runners: {
          listings: runnerListings.slice(0, maxResults),
          lastUpdated: lastUpdatedRunners?.toISOString() ?? null,
          lastError: lastErrorRunners ?? null,
          source: PUMP_FUN_RUNNERS_SOURCE_URL,
          totalAvailable: runnerListings.length,
        },
      },
    });
  }
);

export { router as pumpFunRouter };

