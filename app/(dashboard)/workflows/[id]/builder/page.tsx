import WorkflowBuilderClient from '@/components/workflows/WorkflowBuilderClient';

export const metadata = {
  title: 'Workflow Visual Builder',
  description: 'Drag-and-drop visual builder for legal workflow automations.',
};

export default function WorkflowBuilderPage() {
  return <WorkflowBuilderClient />;
}