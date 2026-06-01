import KYCClient from '@/components/kyc/KYCClient';

export const metadata = {
  title: 'KYC & AML Verification',
  description: 'Global identity verification and sanctions screening.',
};

export default function KYCPage() {
  return <KYCClient />;
}
