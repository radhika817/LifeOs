import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, BookOpen, Inbox, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  AiHeroCard,
  BriefingCard,
  CalendarCard,
  GoalsCard,
  HabitCard,
  IntegrationsCard,
  ProductivityCard,
  TaskListCard,
} from '../components/dashboard';
import type { ScheduledTaskItem } from '../components/dashboard/CalendarCard';
import { Button, Card } from '../components/ui';
import {
  INTEGRATIONS_DATA,
  type GoalItem,
  type GoalStatTile,
  type HabitDay,
  type ProductivityStat,
  type TaskCategory,
  type TaskItem,
} from '../data/mock';
import { apiFetch } from '../lib/api';

interface ApiTask {
  id: string;
  title: string;
  category: string;
  status: 'todo' | 'in_progress' | 'done';
}

interface ApiGoal {
  id: string;
  title: string;
  due_date: string | null;
  progress: number;
}

interface DashboardResponse {
  todayTasks: ApiTask[];
  tomorrowTasks: ApiTask[];
  scheduledTasks: ScheduledTaskItem[];
  notesCount: number;
  pendingActionsCount: number;
  goals: ApiGoal[];
  goalStats: GoalStatTile[];
  habitSummary: {
    successRate: number;
    streakDays: number;
    weekly: HabitDay[];
  };
  productivity: {
    score: number;
    period: string;
    stats: ProductivityStat[];
  };
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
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

function formatCategory(cat: string): TaskCategory {
  const normalized = cat.charAt(0).toUpperCase() + cat.slice(1).toLowerCase();
  if (normalized === 'Work' || normalized === 'Health' || normalized === 'Study') {
    return normalized;
  }
  return 'Work';
}

function mapApiTask(task: ApiTask): TaskItem {
  return {
    id: task.id,
    title: task.title,
    completed: task.status === 'done',
    category: formatCategory(task.category),
  };
}

function mapApiGoal(goal: ApiGoal): GoalItem {
  return {
    id: goal.id,
    title: goal.title,
    dueDate: goal.due_date ? `Due ${goal.due_date}` : 'No due date',
    progress: goal.progress,
  };
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="h-[420px] rounded-2xl border border-border-subtle bg-surface" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="h-72 rounded-2xl border border-border-subtle bg-surface" />
            <div className="h-72 rounded-2xl border border-border-subtle bg-surface" />
          </div>
          <div className="h-64 rounded-2xl border border-border-subtle bg-surface" />
        </div>
        <div className="space-y-6">
          <div className="h-44 rounded-2xl border border-border-subtle bg-surface" />
          <div className="h-80 rounded-2xl border border-border-subtle bg-surface" />
          <div className="h-52 rounded-2xl border border-border-subtle bg-surface" />
          <div className="h-48 rounded-2xl border border-border-subtle bg-surface" />
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiFetch<DashboardResponse>('/api/dashboard'),
  });

  const toggleMutation = useMutation({
    mutationFn: (taskId: string) =>
      apiFetch<{ task: ApiTask }>(`/api/tasks/${taskId}/toggle`, {
        method: 'PATCH',
      }),
    onMutate: async (taskId: string) => {
      await queryClient.cancelQueries({ queryKey: ['dashboard'] });
      const previous = queryClient.getQueryData<DashboardResponse>(['dashboard']);

      if (previous) {
        const flip = (list: ApiTask[]) =>
          list.map((t) =>
            t.id === taskId
              ? { ...t, status: (t.status === 'done' ? 'todo' : 'done') as ApiTask['status'] }
              : t
          );
        queryClient.setQueryData<DashboardResponse>(['dashboard'], {
          ...previous,
          todayTasks: flip(previous.todayTasks),
          tomorrowTasks: flip(previous.tomorrowTasks),
        });
      }

      return { previous };
    },
    onError: (_err, _taskId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['dashboard'], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Card padding="lg" className="border-accent-coral/35 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-accent-coral" />
          <h2 className="mt-3 font-display text-lg font-semibold text-ink">
            Failed to load dashboard
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            {error instanceof Error ? error.message : 'Something went wrong.'}
          </p>
          <Button
            variant="primary"
            size="md"
            onClick={() => refetch()}
            className="mt-5"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const todayTasks = data.todayTasks.map(mapApiTask);
  const tomorrowTasks = data.tomorrowTasks.map(mapApiTask);
  const goals = data.goals.map(mapApiGoal);

  return (
    <motion.div
      className="mx-auto max-w-7xl"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* 3-Column Desktop Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left + Center (AI Hero, Briefing, Tasks, Goals) */}
        <div className="space-y-6 xl:col-span-2">
          <motion.div variants={itemVariants}>
            <AiHeroCard />
          </motion.div>

          <motion.div variants={itemVariants}>
            <BriefingCard />
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            <TaskListCard
              title="Today"
              variant="today"
              tasks={todayTasks}
              onToggleTask={(id) => toggleMutation.mutate(id)}
            />
            <TaskListCard
              title="Tomorrow"
              variant="tomorrow"
              tasks={tomorrowTasks}
              onToggleTask={(id) => toggleMutation.mutate(id)}
            />
          </motion.div>

          <motion.div variants={itemVariants}>
            <GoalsCard stats={data.goalStats} goals={goals} />
          </motion.div>
        </div>

        {/* Right Column (Shortcut Tiles, Integrations, Calendar, Habit, Productivity) */}
        <div className="space-y-6">
          <motion.div variants={itemVariants} className="grid grid-cols-2 gap-3">
            <Link
              to="/second-brain"
              className="group flex flex-col justify-between rounded-2xl bg-[#9FE2BF] p-4 text-[#0F2419] transition-transform hover:scale-[1.01]"
            >
              <div className="flex items-center justify-between">
                <BookOpen className="h-4 w-4" />
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4">
                <p className="font-display text-sm font-bold">My Notes</p>
                <p className="text-xs font-medium opacity-80">{data.notesCount} notes</p>
              </div>
            </Link>

            <Link
              to="/ai-assistant"
              className="group flex flex-col justify-between rounded-2xl bg-[#B8D4F5] p-4 text-[#0F1E36] transition-transform hover:scale-[1.01]"
            >
              <div className="flex items-center justify-between">
                <Inbox className="h-4 w-4" />
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4">
                <p className="font-display text-sm font-bold">
                  {data.pendingActionsCount} Requests
                </p>
                <p className="text-xs font-medium opacity-80">Review pending</p>
              </div>
            </Link>
          </motion.div>

          <motion.div variants={itemVariants}>
            <IntegrationsCard integrations={INTEGRATIONS_DATA} />
          </motion.div>

          <motion.div variants={itemVariants}>
            <CalendarCard scheduledTasks={data.scheduledTasks ?? []} />
          </motion.div>

          <motion.div variants={itemVariants}>
            <HabitCard
              successRate={data.habitSummary.successRate}
              streakDays={data.habitSummary.streakDays}
              weekly={data.habitSummary.weekly}
            />
          </motion.div>

          <motion.div variants={itemVariants}>
            <ProductivityCard
              score={data.productivity.score}
              period={data.productivity.period}
              stats={data.productivity.stats}
            />
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
