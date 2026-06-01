type ClassValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ClassValue[]
  | { [key: string]: boolean | undefined | null | string | number };

export function cn(...inputs: ClassValue[]): string {
  const classes: string[] = [];

  for (const input of inputs) {
    if (!input && input !== 0) continue;

    if (typeof input === 'string') {
      classes.push(input);
    } else if (typeof input === 'number') {
      classes.push(String(input));
    } else if (Array.isArray(input)) {
      const nested = cn(...input);
      if (nested) classes.push(nested);
    } else if (typeof input === 'object' && input !== null) {
      for (const [key, value] of Object.entries(input)) {
        if (value) {
          classes.push(key);
        }
      }
    }
  }

  return classes.join(' ');
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(date: string | Date, options?: Intl.DateTimeFormatOptions): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...options,
  }).format(d);
}

export function formatDateShort(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function formatRelativeDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

  if (days < 0) {
    const absDays = Math.abs(days);
    if (absDays === 1) return 'Yesterday';
    if (absDays < 7) return `${absDays} days ago`;
    return formatDateShort(d);
  }

  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 7) return `In ${days} days`;
  if (days < 14) return 'Next week';
  return formatDateShort(d);
}

export function getDaysUntil(date: string | Date): number {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function getPriorityColor(priority: string): string {
  switch (priority.toUpperCase()) {
    case 'HIGH':
      return 'text-red-700 bg-red-50 border-red-200';
    case 'MEDIUM':
      return 'text-amber-700 bg-amber-50 border-amber-200';
    case 'LOW':
      return 'text-green-700 bg-green-50 border-green-200';
    default:
      return 'text-gray-700 bg-gray-50 border-gray-200';
  }
}

export function getStatusColor(status: string): string {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
    case 'IN_PROGRESS':
      return 'text-blue-700 bg-blue-50 border-blue-200';
    case 'OPEN':
      return 'text-green-700 bg-green-50 border-green-200';
    case 'PENDING':
      return 'text-amber-700 bg-amber-50 border-amber-200';
    case 'CLOSED':
    case 'COMPLETED':
      return 'text-gray-700 bg-gray-50 border-gray-200';
    case 'OVERDUE':
      return 'text-red-700 bg-red-50 border-red-200';
    default:
      return 'text-gray-700 bg-gray-50 border-gray-200';
  }
}

export function getRiskColor(score: number): { text: string; bg: string; border: string; label: string } {
  if (score <= 30) {
    return { text: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200', label: 'Low Risk' };
  }
  if (score <= 60) {
    return { text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', label: 'Moderate Risk' };
  }
  return { text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', label: 'High Risk' };
}

export function getMatterTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    LITIGATION: 'Litigation',
    CORPORATE: 'Corporate',
    EMPLOYMENT: 'Employment',
    REAL_ESTATE: 'Real Estate',
    MERGERS_ACQUISITIONS: 'M&A',
    INTELLECTUAL_PROPERTY: 'IP',
    FAMILY_LAW: 'Family Law',
    CRIMINAL: 'Criminal',
    IMMIGRATION: 'Immigration',
    TAX: 'Tax',
    BANKRUPTCY: 'Bankruptcy',
    ENVIRONMENTAL: 'Environmental',
    CONVEYANCING: 'Conveyancing',
    PROBATE: 'Probate & Wills',
    PERSONAL_INJURY: 'Personal Injury',
    CLINICAL_NEGLIGENCE: 'Clinical Negligence',
    REGULATORY: 'Regulatory',
    COMPETITION: 'Competition',
    DATA_PRIVACY: 'Data Privacy',
    LEGAL_AID: 'Legal Aid',
    OTHER: 'Other',
  };
  return labels[type] || type;
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
