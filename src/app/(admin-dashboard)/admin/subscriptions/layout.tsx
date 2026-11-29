import { Suspense } from 'react';
import SubscriptionsLayout from '@/_pages/admin/subscriptions/layout';

// Suspense lets the pages read filters from the query string (useUrlFilters).
const Layout = ({ children }: { children: React.ReactNode }) => (
	<SubscriptionsLayout>
		<Suspense>{children}</Suspense>
	</SubscriptionsLayout>
);

export default Layout;
