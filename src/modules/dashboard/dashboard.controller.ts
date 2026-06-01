import { createHandler } from '../../utils/handler';
import { ResponseHelpers } from '../../utils/api-response';
import { dashboardQuerySchema } from './dashboard.schema';
import * as DashboardService from './dashboard.service';

/**
 * GET /api/v1/dashboard?month=6&year=2026
 * Returns the monthly collection summary for the owner.
 * Defaults to current month/year if not provided.
 */
export const getDashboard = createHandler(
  { query: dashboardQuerySchema },
  async (req, res) => {
    const data = await DashboardService.getDashboard(req.owner!.id, req.query);
    ResponseHelpers.ok(res, 'Dashboard data fetched.', data);
  },
);

/**
 * GET /api/v1/dashboard/this-month
 * Returns all active students with their current month fee status.
 * Auto-generates PENDING records for any student missing one.
 */
export const getThisMonth = createHandler(async (req, res) => {
  const data = await DashboardService.getThisMonth(req.owner!.id);
  ResponseHelpers.ok(res, 'This month data fetched.', data);
});
