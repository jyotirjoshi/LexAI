import ComplianceClient from '@/components/compliance/ComplianceClient';

export const metadata = {
  title: 'Compliance & Risk Management',
  description: 'SRA compliance, GDPR DSAR requests, and data retention alerts.',
};

export default function CompliancePage() {
  return <ComplianceClient />;
}