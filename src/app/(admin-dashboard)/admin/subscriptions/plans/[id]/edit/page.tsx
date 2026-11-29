import { Metadata } from 'next';
import { EditPlan } from '@/_pages/admin/subscriptions/plans/plan-form';

export const metadata: Metadata = {
	title: 'Edit plan · Subscriptions · Backoffice',
};

const EditPlanPage = async ({
	params,
	searchParams,
}: {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ from?: string }>;
}) => {
	const { id } = await params;
	const { from } = await searchParams;
	return <EditPlan planId={id} from={from} />;
};

export default EditPlanPage;
