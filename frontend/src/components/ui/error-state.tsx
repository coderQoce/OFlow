import { AlertTriangle } from "lucide-react";

type ErrorStateProps = { title: string; description: string };

export function ErrorState({ title, description }: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-4 flex size-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <AlertTriangle size={20} aria-hidden="true" />
      </span>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}
