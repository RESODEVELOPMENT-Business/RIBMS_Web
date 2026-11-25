import OperationsHubView from '@/components/operations-hub/OperationsHubView';

export const metadata = {
  title: 'Trung tâm điều hành cửa hàng UNI AI (Hermes) | Store',
  description: 'Bản tin điều hành cửa hàng, kiểm kê thất thoát và hỗ trợ trợ lý AI Hermes',
};

export default function StoreOperationsHubPage() {
  return <OperationsHubView brandMode={false} />;
}
