import { Metadata } from 'next';
import ExpiringCommunities from '@/_pages/admin/subscriptions/expiring';

export const metadata: Metadata = {
	title: 'Expiring · Subscriptions · Backoffice',
};

const SubscriptionsExpiringPage = () => <ExpiringCommunities />;

export default SubscriptionsExpiringPage;
