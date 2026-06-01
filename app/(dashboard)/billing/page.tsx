import BillingClient from '@/components/billing/BillingClient';

export const metadata = {
  title: 'Billing & Invoicing',
  description: 'Log time, analyze write-off risk, and generate invoices with VAT and discounts.',
};

export default function BillingPage() {
  return <BillingClient />;
}
