import { Metadata } from 'next';
import SubscriptionPayments from '@/_pages/admin/subscriptions/payments';

export const metadata: Metadata = {
	title: 'Payments · Subscriptions · Backoffice',
};

const SubscriptionPaymentsPage = () => <SubscriptionPayments />;

export default SubscriptionPaymentsPage;
