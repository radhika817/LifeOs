import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BriefingCard,
  ChatPromptCard,
  GoalsCard,
  HabitCard,
  ProductivityCard,
  TaskListCard,
} from '../components/dashboard';
import {
  BRIEFING_INSIGHTS,
  GOALS_DATA,
  HABIT_DATA,
  INITIAL_TODAY_TASKS,
  INITIAL_TOMORROW_TASKS,
  PRODUCTIVITY_DATA,
  PROMPT_SUGGESTIONS,
  type TaskItem,
} from '../data/mock';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: 'easeOut' as const },
  },
};

export function DashboardPage() {
  const [todayTasks, setTodayTasks] = useState<TaskItem[]>(INITIAL_TODAY_TASKS);
  const [tomorrowTasks, setTomorrowTasks] = useState<TaskItem[]>(
    INITIAL_TOMORROW_TASKS
  );

  const toggleTask = (
    setter: React.Dispatch<React.SetStateAction<TaskItem[]>>,
    id: string
  ) => {
    setter((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task
      )
    );
  };

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  return (
    <motion.div
      className="mx-auto max-w-7xl space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Greeting Header */}
      <motion.div
        variants={itemVariants}
        className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end"
      >
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Good morning, Jessica 👋
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Here&apos;s your day at a glance
          </p>
        </div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {formattedDate}
        </p>
      </motion.div>

      {/* 3-Column Desktop Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left + Center (AI Hero + Tasks) */}
        <div className="space-y-6 xl:col-span-2">
          <motion.div variants={itemVariants}>
            <BriefingCard insights={BRIEFING_INSIGHTS} />
          </motion.div>

          <motion.div variants={itemVariants}>
            <ChatPromptCard suggestions={PROMPT_SUGGESTIONS} />
          </motion.div>

          <motion.div variants={itemVariants}>
            <TaskListCard
              title="Today"
              variant="today"
              tasks={todayTasks}
              onToggleTask={(id) => toggleTask(setTodayTasks, id)}
            />
          </motion.div>

          <motion.div variants={itemVariants}>
            <TaskListCard
              title="Tomorrow"
              variant="tomorrow"
              tasks={tomorrowTasks}
              onToggleTask={(id) => toggleTask(setTomorrowTasks, id)}
            />
          </motion.div>
        </div>

        {/* Right Column (Goals, Habit, Productivity) */}
        <div className="space-y-6">
          <motion.div variants={itemVariants}>
            <GoalsCard goals={GOALS_DATA} />
          </motion.div>

          <motion.div variants={itemVariants}>
            <HabitCard
              successRate={HABIT_DATA.successRate}
              streakDays={HABIT_DATA.streakDays}
              weekly={HABIT_DATA.weekly}
            />
          </motion.div>

          <motion.div variants={itemVariants}>
            <ProductivityCard
              score={PRODUCTIVITY_DATA.score}
              period={PRODUCTIVITY_DATA.period}
              stats={PRODUCTIVITY_DATA.stats}
            />
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

