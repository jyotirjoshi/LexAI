export type UserRole = 'ADMIN' | 'ATTORNEY' | 'PARALEGAL' | 'VIEWER';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  firmId?: string;
  firm?: Firm;
  createdAt: string;
}

export interface Firm {
  id: string;
  name: string;
  address?: string;
  voiceProfile?: string;
  createdAt: string;
}

export type MatterStatus = 'OPEN' | 'ACTIVE' | 'IN_PROGRESS' | 'CLOSED' | 'ON_HOLD';
export type MatterType =
  | 'LITIGATION'
  | 'CORPORATE'
  | 'EMPLOYMENT'
  | 'REAL_ESTATE'
  | 'MERGERS_ACQUISITIONS'
  | 'INTELLECTUAL_PROPERTY'
  | 'FAMILY_LAW'
  | 'CRIMINAL'
  | 'IMMIGRATION'
  | 'TAX'
  | 'BANKRUPTCY'
  | 'ENVIRONMENTAL'
  | 'CONVEYANCING'
  | 'PROBATE'
  | 'PERSONAL_INJURY'
  | 'CLINICAL_NEGLIGENCE'
  | 'REGULATORY'
  | 'COMPETITION'
  | 'DATA_PRIVACY'
  | 'LEGAL_AID'
  | 'OTHER';

export interface Matter {
  id: string;
  title: string;
  type: MatterType;
  status: MatterStatus;
  clientName: string;
  jurisdiction?: string;
  description?: string;
  firmId: string;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
  documents?: Document[];
  deadlines?: Deadline[];
  timeEntries?: TimeEntry[];
  drafts?: Draft[];
  _count?: {
    documents: number;
    deadlines: number;
    timeEntries: number;
  };
}

export interface Document {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  content?: string;
  summary?: string;
  riskScore?: number;
  riskFactors?: string;
  keyTerms?: string;
  parties?: string;
  matterId?: string;
  matter?: Matter;
  uploadedBy: string;
  uploader?: User;
  createdAt: string;
  chunks?: DocumentChunk[];
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  content: string;
  chunkIndex: number;
  embedding?: string;
}

export type DeadlineStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE' | 'CANCELLED';
export type DeadlinePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface Deadline {
  id: string;
  title: string;
  description?: string;
  dueDate: string;
  status: DeadlineStatus;
  priority: DeadlinePriority;
  matterId: string;
  matter?: Matter;
  dependsOn?: string;
  reminders?: string;
  createdAt: string;
}

export interface TimeEntry {
  id: string;
  description: string;
  hours: number;
  billableHours?: number;
  rate?: number;
  narrative?: string;
  matterId: string;
  matter?: Matter;
  userId: string;
  user?: User;
  date: string;
  billable: boolean;
  billed: boolean;
  createdAt: string;
}

export interface ResearchQuery {
  id: string;
  question: string;
  answer?: string;
  citations?: string;
  jurisdiction?: string;
  userId: string;
  user?: User;
  createdAt: string;
}

export interface Draft {
  id: string;
  title: string;
  type: string;
  content: string;
  matterId?: string;
  matter?: Matter;
  userId: string;
  user?: User;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  activeMatters: number;
  pendingDeadlines: number;
  hoursThisMonth: number;
  documentsProcessed: number;
  upcomingDeadlines: Deadline[];
  recentActivity: ActivityItem[];
}

export interface ActivityItem {
  id: string;
  type: 'document' | 'deadline' | 'time_entry' | 'research' | 'draft' | 'matter';
  title: string;
  description: string;
  timestamp: string;
  matterId?: string;
  matterTitle?: string;
}

export interface DocumentAnalysisResult {
  summary: string;
  riskScore: number;
  riskFactors: string[];
  keyTerms: string[];
  parties: string[];
}

export interface ResearchResult {
  answer: string;
  citations: Array<{
    case: string;
    citation: string;
    relevance: string;
  }>;
  weaknesses: string[];
}

export interface ApiResponse<T = unknown> {
  data?: T;
  error?: string;
  message?: string;
}

export type DraftType =
  | 'NDA'
  | 'Contract'
  | 'Brief'
  | 'Petition'
  | 'Memo'
  | 'Demand Letter'
  | 'Motion'
  | 'Settlement Agreement'
  | 'Employment Agreement'
  | 'Non-Disclosure Agreement';

export const DRAFT_TYPES: DraftType[] = [
  'NDA',
  'Contract',
  'Brief',
  'Petition',
  'Memo',
  'Demand Letter',
  'Motion',
  'Settlement Agreement',
  'Employment Agreement',
  'Non-Disclosure Agreement',
];

export const MATTER_TYPES: Array<{ value: MatterType; label: string }> = [
  { value: 'LITIGATION', label: 'Litigation' },
  { value: 'CORPORATE', label: 'Corporate' },
  { value: 'EMPLOYMENT', label: 'Employment' },
  { value: 'REAL_ESTATE', label: 'Real Estate' },
  { value: 'MERGERS_ACQUISITIONS', label: 'Mergers & Acquisitions' },
  { value: 'INTELLECTUAL_PROPERTY', label: 'Intellectual Property' },
  { value: 'FAMILY_LAW', label: 'Family Law' },
  { value: 'CRIMINAL', label: 'Criminal' },
  { value: 'IMMIGRATION', label: 'Immigration' },
  { value: 'TAX', label: 'Tax' },
  { value: 'BANKRUPTCY', label: 'Bankruptcy' },
  { value: 'ENVIRONMENTAL', label: 'Environmental' },
  { value: 'CONVEYANCING', label: 'Conveyancing (UK)' },
  { value: 'PROBATE', label: 'Probate & Wills' },
  { value: 'PERSONAL_INJURY', label: 'Personal Injury' },
  { value: 'CLINICAL_NEGLIGENCE', label: 'Clinical Negligence' },
  { value: 'REGULATORY', label: 'Regulatory' },
  { value: 'COMPETITION', label: 'Competition Law' },
  { value: 'DATA_PRIVACY', label: 'Data Privacy / GDPR' },
  { value: 'LEGAL_AID', label: 'Legal Aid (CLA)' },
  { value: 'OTHER', label: 'Other' },
];

export const JURISDICTIONS = [
  // UK — England & Wales
  'England & Wales — Supreme Court',
  'England & Wales — Court of Appeal',
  'England & Wales — High Court (Chancery Division)',
  'England & Wales — High Court (King\'s Bench Division)',
  'England & Wales — High Court (Family Division)',
  'England & Wales — Crown Court',
  'England & Wales — County Court',
  'England & Wales — Employment Tribunal',
  'England & Wales — Employment Appeal Tribunal',
  'England & Wales — First-tier Tribunal',
  'England & Wales — Upper Tribunal',
  'England & Wales — Competition Appeal Tribunal',
  'England & Wales — Intellectual Property Enterprise Court',
  // UK — Scotland
  'Scotland — Court of Session',
  'Scotland — Sheriff Court',
  'Scotland — Sheriff Appeal Court',
  'Scotland — Scottish Land Court',
  // UK — Northern Ireland
  'Northern Ireland — Court of Appeal',
  'Northern Ireland — High Court',
  // UK — Regulators
  'Solicitors Regulation Authority (SRA)',
  'Financial Conduct Authority (FCA)',
  'Competition and Markets Authority (CMA)',
  'Information Commissioner\'s Office (ICO)',
  // EU & International
  'Court of Justice of the European Union (CJEU)',
  'European Court of Human Rights (ECHR)',
  'European General Court',
  'EU — Germany',
  'EU — France',
  'EU — Netherlands',
  'EU — Ireland',
  'EU — Spain',
  'EU — Italy',
  'EU — Belgium',
  'EU — Sweden',
  'EU — Poland',
  // International
  'International Court of Justice (ICJ)',
  'International Criminal Court (ICC)',
  'World Trade Organization (WTO)',
  'ICSID — International Centre for Settlement of Investment Disputes',
  'London Court of International Arbitration (LCIA)',
  'ICC International Court of Arbitration',
  'Singapore International Arbitration Centre (SIAC)',
  // India — Supreme Court & High Courts
  'Supreme Court of India',
  'Delhi High Court',
  'Bombay High Court',
  'Calcutta High Court',
  'Madras High Court',
  'Allahabad High Court',
  'Karnataka High Court',
  'Gujarat High Court',
  'Rajasthan High Court',
  'Punjab & Haryana High Court',
  'Telangana High Court',
  'Andhra Pradesh High Court',
  'Kerala High Court',
  'Orissa High Court',
  'Gauhati High Court',
  'Himachal Pradesh High Court',
  'Jharkhand High Court',
  'Chhattisgarh High Court',
  'Uttarakhand High Court',
  // India — Tribunals & Regulators
  'District Courts (India)',
  'NCLT — National Company Law Tribunal',
  'NCLAT — National Company Law Appellate Tribunal',
  'Competition Commission of India (CCI)',
  'Securities and Exchange Board of India (SEBI)',
  'Reserve Bank of India (RBI)',
  'Debt Recovery Tribunal (DRT)',
  'Income Tax Appellate Tribunal (ITAT)',
  'National Consumer Disputes Redressal Commission (NCDRC)',
  'Central Administrative Tribunal (CAT)',
  'Armed Forces Tribunal',
  // US — Federal & States
  'Federal',
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California',
  'Colorado', 'Connecticut', 'Delaware', 'Florida', 'Georgia',
  'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa',
  'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland',
  'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri',
  'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
  'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
  'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont',
  'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
  'District of Columbia',
];
