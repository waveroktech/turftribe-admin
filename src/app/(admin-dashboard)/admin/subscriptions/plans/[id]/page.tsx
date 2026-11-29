import { Metadata } from 'next';
import PlanDetail from '@/_pages/admin/subscriptions/plans/plan-detail';

export const metadata: Metadata = {
	title: 'Plan · Subscriptions · Backoffice',
};

const PlanDetailPage = async ({ params }: { params: Promise<{ id: string }> }) => {
	const { id } = await params;
	return <PlanDetail planId={id} />;
};

export default PlanDetailPage;
