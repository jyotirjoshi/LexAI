'use client';

import { formatDate, getDaysUntil, getPriorityColor, getStatusColor } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface Deadline {
  id: string;
  title: string;
  description?: string;
  dueDate: string;
  status: string;
  priority: string;
  dependsOn?: string;
}

interface DeadlineTimelineProps {
  deadlines: Deadline[];
  onAddDeadline?: () => void;
}

export function DeadlineTimeline({ deadlines, onAddDeadline }: DeadlineTimelineProps) {
  const sorted = [...deadlines].sort(
    (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
  );

  if (sorted.length === 0) {
    return (
      <div className="text-center py-10 text-gray-400">
        <svg className="w-12 h-12 mx-auto mb-3 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <p className="text-sm font-medium">No deadlines yet</p>
        {onAddDeadline && (
          <button
            onClick={onAddDeadline}
            className="text-navy-600 text-sm hover:underline mt-1"
          >
            Add the first deadline
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {sorted.map((deadline, index) => {
        const daysLeft = getDaysUntil(deadline.dueDate);
        const deps = JSON.parse(deadline.dependsOn || '[]') as string[];
        const isCompleted = deadline.status === 'COMPLETED';
        const isOverdue = daysLeft < 0 && !isCompleted;
        const isUrgent = daysLeft >= 0 && daysLeft <= 3 && !isCompleted;
        const hasDependencies = deps.length > 0;

        return (
          <div key={deadline.id} className="relative flex gap-4">
            {/* Timeline line */}
            {index < sorted.length - 1 && (
              <div className="absolute left-5 top-10 bottom-0 w-0.5 bg-gray-200 z-0" />
            )}

            {/* Timeline dot */}
            <div className={cn(
              'relative z-10 w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold text-sm border-2',
              isCompleted ? 'bg-green-100 border-green-300 text-green-700' :
              isOverdue ? 'bg-red-100 border-red-300 text-red-700' :
              isUrgent ? 'bg-orange-100 border-orange-300 text-orange-700' :
              'bg-white border-gray-300 text-gray-600'
            )}>
              {isCompleted ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              ) : isOverdue ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01" />
                </svg>
              ) : (
                <span className="text-xs">{daysLeft}d</span>
              )}
            </div>

            {/* Content */}
            <div className={cn(
              'flex-1 pb-6',
              index === sorted.length - 1 ? 'pb-0' : ''
            )}>
              <div className={cn(
                'p-4 rounded-xl border',
                isCompleted ? 'bg-green-50 border-green-100' :
                isOverdue ? 'bg-red-50 border-red-100' :
                isUrgent ? 'bg-orange-50 border-orange-100' :
                'bg-white border-gray-100'
              )}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h4 className={cn(
                    'font-semibold text-sm',
                    isCompleted ? 'text-green-800 line-through' :
                    isOverdue ? 'text-red-800' :
                    'text-navy-800'
                  )}>
                    {deadline.title}
                  </h4>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`badge border text-xs ${getPriorityColor(deadline.priority)}`}>
                      {deadline.priority}
                    </span>
                    <span className={`badge border text-xs ${getStatusColor(deadline.status)}`}>
                      {deadline.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                {deadline.description && (
                  <p className="text-xs text-gray-600 mb-2">{deadline.description}</p>
                )}

                <div className="flex items-center gap-3">
                  <span className={cn(
                    'text-xs font-medium',
                    isOverdue ? 'text-red-600' : isUrgent ? 'text-orange-600' : 'text-gray-500'
                  )}>
                    {isOverdue ? `${Math.abs(daysLeft)} days overdue` :
                     daysLeft === 0 ? 'Due today' :
                     daysLeft === 1 ? 'Due tomorrow' :
                     `Due in ${daysLeft} days`}
                  </span>
                  <span className="text-gray-300">·</span>
                  <span className="text-xs text-gray-400">{formatDate(deadline.dueDate, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                </div>

                {hasDependencies && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-navy-600">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                    Depends on {deps.length} prior deadline{deps.length > 1 ? 's' : ''}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
