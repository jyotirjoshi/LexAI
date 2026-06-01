import ConflictsClient from '@/components/conflicts/ConflictsClient';

export const metadata = {
  title: 'Conflict Check',
  description: 'Run global conflict of interest checks across matters and entities.',
};

export default function ConflictsPage() {
  return <ConflictsClient />;
}
