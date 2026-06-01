import WorkflowsClient from '@/components/workflows/WorkflowsClient';

export const metadata = {
  title: 'Workflow Automation',
  description: 'Visual rule builder for trigger-based legal process automations.',
};

export default function WorkflowsPage() {
  return <WorkflowsClient />;
}
