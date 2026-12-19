import { pool, query } from '../db/pool.js';

export async function getUserSettings(userId) {
  await query(
    `INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );

  const { rows } = await query(
    `SELECT id, user_id, timezone, working_hours_start, working_hours_end,
            briefing_enabled, briefing_time, weekly_review_enabled,
            weekly_review_day, weekly_review_time, reminders_enabled,
            reminder_lead_minutes, carry_over_enabled,
            quiet_hours_start, quiet_hours_end, ai_use_notes_context, theme,
            mcp_enabled, created_at, updated_at
     FROM user_settings
     WHERE user_id = $1`,
    [userId]
  );

  return rows[0];
}

export async function updateUserSettings(userId, data) {
  await getUserSettings(userId);

  const allowed = [
    'timezone',
    'working_hours_start',
    'working_hours_end',
    'briefing_enabled',
    'briefing_time',
    'weekly_review_enabled',
    'weekly_review_day',
    'weekly_review_time',
    'reminders_enabled',
    'reminder_lead_minutes',
    'carry_over_enabled',
    'quiet_hours_start',
    'quiet_hours_end',
    'ai_use_notes_context',
    'theme',
    'mcp_enabled',
  ];

  const fields = [];
  const params = [];
  let idx = 1;

  for (const key of allowed) {
    if (key in data && data[key] !== undefined) {
      fields.push(`${key} = $${idx++}`);
      params.push(data[key]);
    }
  }

  fields.push('updated_at = NOW()');
  params.push(userId);

  const { rows } = await query(
    `UPDATE user_settings
     SET ${fields.join(', ')}
     WHERE user_id = $${idx}
     RETURNING id, user_id, timezone, working_hours_start, working_hours_end,
               briefing_enabled, briefing_time, weekly_review_enabled,
               weekly_review_day, weekly_review_time, reminders_enabled,
               reminder_lead_minutes, carry_over_enabled,
               quiet_hours_start, quiet_hours_end, ai_use_notes_context, theme,
               mcp_enabled, created_at, updated_at`,
    params
  );

  return rows[0];
}

export async function deleteAllAgentHistory(userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM chat_messages WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM agent_actions WHERE user_id = $1', [userId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

