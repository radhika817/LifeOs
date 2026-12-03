import { Card } from '../components/ui';

interface PlaceholderPageProps {
  title: string;
}

export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <div className="mx-auto max-w-6xl">
      <Card padding="lg">
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          This module will be built in an upcoming step.
        </p>
      </Card>
    </div>
  );
}

