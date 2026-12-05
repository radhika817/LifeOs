import { asyncHandler } from '../utils/asyncHandler.js';
import { getAnalytics } from '../services/analyticsService.js';

export const getAnalyticsSummary = asyncHandler(async (req, res) => {
  const range = req.query.range === 'month' ? 'month' : 'week';
  const data = await getAnalytics(req.user.id, range);
  res.json(data);
});

