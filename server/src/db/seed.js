import bcrypt from 'bcrypt';
import { pool } from './pool.js';

function formatDateOffset(daysOffset) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed script is disabled in production (NODE_ENV=production).');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Reset demo user cleanly (cascades to all user-owned tables)
    await client.query('DELETE FROM users WHERE email = $1', [
      'demo@lifeos.dev',
    ]);

    const passwordHash = await bcrypt.hash('demo1234', 10);
    const {
      rows: [user],
    } = await client.query(
      `INSERT INTO users (email, password_hash, name, plan)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, name`,
      ['demo@lifeos.dev', passwordHash, 'Jessica Smith', 'Premium Plan']
    );

    const userId = user.id;

    // 3 Goals
    const goalsInput = [
      {
        title: 'Learn Computer Networks',
        description: 'Master TCP/IP, routing, DNS, and distributed systems networking.',
        category: 'study',
        dueDate: formatDateOffset(14),
        status: 'active',
        priority: 'high',
        progress: 64,
      },
      {
        title: 'Build LifeOS Project',
        description: 'Ship full-stack personal AI operating system with pgvector.',
        category: 'work',
        dueDate: formatDateOffset(26),
        status: 'active',
        priority: 'critical',
        progress: 33,
      },
      {
        title: 'Fitness',
        description: 'Run 20km/week and complete 3 strength sessions per week.',
        category: 'health',
        dueDate: formatDateOffset(36),
        status: 'active',
        priority: 'medium',
        progress: 88,
      },
    ];

    const goalIds = [];
    for (const g of goalsInput) {
      const {
        rows: [goal],
      } = await client.query(
        `INSERT INTO goals (user_id, title, description, category, due_date, status, priority, progress)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          userId,
          g.title,
          g.description,
          g.category,
          g.dueDate,
          g.status,
          g.priority,
          g.progress,
        ]
      );
      goalIds.push(goal.id);
    }

    // Milestones for the goals
    const milestonesInput = [
      { goalIdx: 0, title: 'Finish TCP congestion control module', offset: 3, completed: true },
      { goalIdx: 0, title: 'Complete subnetting & BGP lab', offset: 10, completed: false },
      { goalIdx: 1, title: 'Set up PostgreSQL + pgvector schema', offset: 0, completed: true },
      { goalIdx: 1, title: 'Build REST API for tasks & goals', offset: 7, completed: false },
      { goalIdx: 2, title: 'Hit 14-day movement streak', offset: 0, completed: true },
      { goalIdx: 2, title: 'Run sub-24m 5km tempo', offset: 21, completed: false },
    ];

    for (const m of milestonesInput) {
      await client.query(
        `INSERT INTO milestones (user_id, goal_id, title, due_date, completed)
         VALUES ($1, $2, $3, $4, $5)`,
        [userId, goalIds[m.goalIdx], m.title, formatDateOffset(m.offset), m.completed]
      );
    }

    // 10 Tasks across Today (6) and Tomorrow (4)
    const today = formatDateOffset(0);
    const tomorrow = formatDateOffset(1);

    const tasksInput = [
      { title: 'Finalize Q4 product roadmap slides', category: 'work', due: today, priority: 'high', status: 'done', goalIdx: 1 },
      { title: 'Morning 5km tempo run', category: 'health', due: today, priority: 'medium', status: 'done', goalIdx: 2 },
      { title: 'Review TCP/IP congestion control notes', category: 'study', due: today, priority: 'high', status: 'todo', goalIdx: 0 },
      { title: 'Ship Dashboard UI components for LifeOS', category: 'work', due: today, priority: 'critical', status: 'in_progress', goalIdx: 1 },
      { title: 'Prepare design critique feedback', category: 'work', due: today, priority: 'medium', status: 'todo', goalIdx: null },
      { title: 'Call parents for weekend dinner plans', category: 'family', due: today, priority: 'low', status: 'todo', goalIdx: null },
      { title: 'Weekly sync with engineering leads', category: 'work', due: tomorrow, priority: 'high', status: 'todo', goalIdx: 1 },
      { title: 'Complete subnetting practice set', category: 'study', due: tomorrow, priority: 'medium', status: 'todo', goalIdx: 0 },
      { title: 'Strength training — upper body', category: 'health', due: tomorrow, priority: 'medium', status: 'todo', goalIdx: 2 },
      { title: 'Draft API schema for LifeOS tasks', category: 'work', due: tomorrow, priority: 'high', status: 'todo', goalIdx: 1 },
    ];

    for (const t of tasksInput) {
      await client.query(
        `INSERT INTO tasks (user_id, title, category, due_date, priority, status, goal_id, completed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          userId,
          t.title,
          t.category,
          t.due,
          t.priority,
          t.status,
          t.goalIdx !== null ? goalIds[t.goalIdx] : null,
          t.status === 'done' ? new Date() : null,
        ]
      );
    }

    // 5 Habits with 14 days of logs each
    const habitsInput = [
      { name: 'Morning Deep Work (90m)', icon: 'brain', frequency: 'daily', target: 7 },
      { name: '5km Run or Mobility', icon: 'flame', frequency: 'daily', target: 5 },
      { name: 'Read 25 Pages', icon: 'book', frequency: 'daily', target: 7 },
      { name: 'Zero Inbox Before 6pm', icon: 'mail', frequency: 'weekdays', target: 5 },
      { name: 'Evening Journal & Plan Tomorrow', icon: 'pen', frequency: 'daily', target: 7 },
    ];

    for (let hIdx = 0; hIdx < habitsInput.length; hIdx++) {
      const h = habitsInput[hIdx];
      const {
        rows: [habit],
      } = await client.query(
        `INSERT INTO habits (user_id, name, icon, frequency, target_per_week)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [userId, h.name, h.icon, h.frequency, h.target]
      );

      for (let dayOffset = -13; dayOffset <= 0; dayOffset++) {
        // ~80% completion pattern
        const completed = (Math.abs(dayOffset) + hIdx) % 5 !== 0;
        await client.query(
          `INSERT INTO habit_logs (user_id, habit_id, log_date, completed)
           VALUES ($1, $2, $3, $4)`,
          [userId, habit.id, formatDateOffset(dayOffset), completed]
        );
      }
    }

    // 5 Notes (Second Brain, no embeddings yet)
    const notesInput = [
      {
        title: 'TCP Congestion Control Notes',
        content: 'AIMD (Additive Increase Multiplicative Decrease), slow start, fast retransmit, and BBR pacing.',
        sourceUrl: null,
        tags: ['networking', 'study'],
      },
      {
        title: 'LifeOS Architecture Decisions',
        content: 'PostgreSQL 16 with pgvector for semantic search over notes and AI memories; Express REST API.',
        sourceUrl: null,
        tags: ['lifeos', 'architecture'],
      },
      {
        title: 'Designing Data-Intensive Applications — Ch. 5',
        content: 'Leader-based vs multi-leader vs leaderless replication trade-offs and read-after-write consistency.',
        sourceUrl: 'https://dataintensive.net',
        tags: ['books', 'distributed-systems'],
      },
      {
        title: 'Q4 Product Roadmap Priorities',
        content: 'Focus on onboarding speed, AI daily briefing accuracy, and mobile responsiveness.',
        sourceUrl: null,
        tags: ['work', 'roadmap'],
      },
      {
        title: 'Half Marathon Training Block',
        content: '3 easy runs, 1 tempo run, 1 long run per week. Keep heart rate in Zone 2 for base miles.',
        sourceUrl: null,
        tags: ['health', 'running'],
      },
    ];

    for (const n of notesInput) {
      await client.query(
        `INSERT INTO notes (user_id, title, content, source_url, tags)
         VALUES ($1, $2, $3, $4, $5)`,
        [userId, n.title, n.content, n.sourceUrl, n.tags]
      );
    }

    await client.query('COMMIT');
    console.log(
      `Seeded demo user ${user.email} (${user.name}) with 3 goals, 6 milestones, 10 tasks, 5 habits (70 logs), and 5 notes.`
    );
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

