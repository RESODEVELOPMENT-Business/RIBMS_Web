import OperationsHubView from '@/components/operations-hub/OperationsHubView';

export const metadata = {
  title: 'Trung tâm điều hành chuỗi UNI AI (Hermes) | Brand',
  description: 'Bản tin điều hành chuỗi, kiểm kê thất thoát và hỗ trợ trợ lý AI Hermes',
};

export default function BrandOperationsHubPage() {
  return <OperationsHubView brandMode={true} />;
}
