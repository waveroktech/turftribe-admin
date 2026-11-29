import { Metadata } from 'next';
import { NewPlan } from '@/_pages/admin/subscriptions/plans/plan-form';

export const metadata: Metadata = {
	title: 'New plan · Subscriptions · Backoffice',
};

const NewPlanPage = () => <NewPlan />;

export default NewPlanPage;
