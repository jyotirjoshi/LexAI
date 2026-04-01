import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'navy';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'text-gray-700 bg-gray-100 border-gray-200',
  success: 'text-green-700 bg-green-50 border-green-200',
  warning: 'text-amber-700 bg-amber-50 border-amber-200',
  danger: 'text-red-700 bg-red-50 border-red-200',
  info: 'text-blue-700 bg-blue-50 border-blue-200',
  navy: 'text-navy-700 bg-navy-50 border-navy-200',
};

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function RiskBadge({ score }: { score: number }) {
  const variant = score > 60 ? 'danger' : score > 30 ? 'warning' : 'success';
  const label = score > 60 ? 'High Risk' : score > 30 ? 'Moderate' : 'Low Risk';

  return (
    <Badge variant={variant}>
      {label} ({score}/100)
    </Badge>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const variantMap: Record<string, BadgeVariant> = {
    OPEN: 'success',
    ACTIVE: 'info',
    IN_PROGRESS: 'info',
    PENDING: 'warning',
    COMPLETED: 'success',
    CLOSED: 'default',
    OVERDUE: 'danger',
    CANCELLED: 'default',
  };

  return (
    <Badge variant={variantMap[status.toUpperCase()] || 'default'}>
      {status.replace('_', ' ')}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const variantMap: Record<string, BadgeVariant> = {
    LOW: 'success',
    MEDIUM: 'warning',
    HIGH: 'danger',
    CRITICAL: 'danger',
  };

  return (
    <Badge variant={variantMap[priority.toUpperCase()] || 'default'}>
      {priority}
    </Badge>
  );
}
