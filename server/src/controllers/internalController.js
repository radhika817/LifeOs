import { query } from '../db/pool.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { retrieveCombinedContext } from '../services/contextService.js';
import { getGoalDetail } from '../services/goalService.js';

export const getInternalContext = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const data = await retrieveCombinedContext(req.user.id, q);
  res.json(data);
});

export const getInternalGoalDetail = asyncHandler(async (req, res) => {
  const goal = await getGoalDetail(req.user.id, req.params.id);
  res.json({ goal });
});

export const getInternalTasksHistory = asyncHandler(async (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
  const { rows } = await query(
    `SELECT id, title, category,
            to_char(due_date, 'YYYY-MM-DD') AS due_date,
            priority, status, completed_at, created_at
     FROM tasks
     WHERE user_id = $1
       AND created_at >= NOW() - ($2::int * INTERVAL '1 day')
     ORDER BY created_at DESC
     LIMIT 100`,
    [req.user.id, days]
  );
  res.json({ tasks: rows });
});

