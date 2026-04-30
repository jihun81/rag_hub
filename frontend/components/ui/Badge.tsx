import { ProcessingStatus, SourceType, STATUS_LABELS, STATUS_STYLES, SOURCE_LABELS } from "@/lib/types";

interface StatusBadgeProps {
  status: ProcessingStatus;
}
export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-sm ${STATUS_STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

interface SourceBadgeProps {
  sourceType: SourceType;
}
export function SourceBadge({ sourceType }: SourceBadgeProps) {
  const colorMap: Record<SourceType, string> = {
    file:   "bg-accent/30 text-slate-700 dark:text-slate-300",
    notion: "bg-primary/20 text-primary",
    gmail:  "bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400",
    url:    "bg-purple-100 text-purple-700 dark:bg-purple-900/20 dark:text-purple-400",
  };
  return (
    <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-sm ${colorMap[sourceType]}`}>
      {SOURCE_LABELS[sourceType]}
    </span>
  );
}

interface TagBadgeProps {
  tag: string;
}
export function TagBadge({ tag }: TagBadgeProps) {
  return (
    <span className="bg-accent/40 dark:bg-accent/20 text-slate-700 dark:text-slate-300 text-[10px] px-2 py-1 rounded font-bold">
      #{tag.toUpperCase()}
    </span>
  );
}
