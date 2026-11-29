import { Metadata } from 'next';
import SubscriptionsOverview from '@/_pages/admin/subscriptions/overview';

export const metadata: Metadata = {
	title: 'Overview · Subscriptions · Backoffice',
};

const SubscriptionsOverviewPage = () => <SubscriptionsOverview />;

export default SubscriptionsOverviewPage;
