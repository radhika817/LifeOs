import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AiHeroCard,
  CalendarCard,
  GoalsCard,
  HabitCard,
  IntegrationsCard,
  ProductivityCard,
  TaskListCard,
} from '../components/dashboard';
import {
  CALENDAR_DAYS,
  CALENDAR_TIMELINE,
  GOAL_STAT_TILES,
  GOALS_DATA,
  HABIT_DATA,
  INITIAL_TODAY_TASKS,
  INITIAL_TOMORROW_TASKS,
  INTEGRATIONS_DATA,
  PRODUCTIVITY_DATA,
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

  return (
    <motion.div
      className="mx-auto max-w-7xl"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* 3-Column Desktop Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left + Center (AI Hero, Tasks, Goals) */}
        <div className="space-y-6 xl:col-span-2">
          <motion.div variants={itemVariants}>
            <AiHeroCard />
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            <TaskListCard
              title="Today"
              variant="today"
              tasks={todayTasks}
              onToggleTask={(id) => toggleTask(setTodayTasks, id)}
            />
            <TaskListCard
              title="Tomorrow"
              variant="tomorrow"
              tasks={tomorrowTasks}
              onToggleTask={(id) => toggleTask(setTomorrowTasks, id)}
            />
          </motion.div>

          <motion.div variants={itemVariants}>
            <GoalsCard stats={GOAL_STAT_TILES} goals={GOALS_DATA} />
          </motion.div>
        </div>

        {/* Right Column (Integrations, Calendar, Habit, Productivity) */}
        <div className="space-y-6">
          <motion.div variants={itemVariants}>
            <IntegrationsCard integrations={INTEGRATIONS_DATA} />
          </motion.div>

          <motion.div variants={itemVariants}>
            <CalendarCard days={CALENDAR_DAYS} timeline={CALENDAR_TIMELINE} />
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
