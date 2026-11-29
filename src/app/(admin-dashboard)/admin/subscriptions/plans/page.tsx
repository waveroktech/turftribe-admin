import { Metadata } from 'next';
import PlansList from '@/_pages/admin/subscriptions/plans';

export const metadata: Metadata = {
	title: 'Plans · Subscriptions · Backoffice',
};

const SubscriptionPlansPage = () => <PlansList />;

export default SubscriptionPlansPage;
