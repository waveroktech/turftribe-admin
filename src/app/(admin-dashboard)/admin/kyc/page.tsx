import AdminKycQueue from '@/_pages/admin/kyc';

import { Metadata } from 'next';

export const metadata: Metadata = {
	title: 'KYC · Backoffice',
};

const AdminKycPage = () => {
	return <AdminKycQueue />;
};

export default AdminKycPage;
