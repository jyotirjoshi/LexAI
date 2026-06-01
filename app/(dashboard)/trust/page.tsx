import TrustClient from '@/components/trust/TrustClient';

export const metadata = {
  title: 'Trust Accounting',
  description: 'Manage client funds, retainers, and three-way reconciliations.',
};

export default function TrustPage() {
  return <TrustClient />;
}
