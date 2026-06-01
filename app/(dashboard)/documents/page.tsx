import DocumentsClient from '@/components/documents/DocumentsClient';

export const metadata = {
  title: 'AI Document Intelligence',
  description: 'Upload documents for AI extraction and risk assessment.',
};

export default function DocumentsPage() {
  return <DocumentsClient />;
}
