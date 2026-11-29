import AdminKycReview from '@/_pages/admin/kyc/review';

import { Metadata } from 'next';

export const metadata: Metadata = {
	title: 'KYC review · Backoffice',
};

const AdminKycReviewPage = async ({ params }: { params: Promise<{ communityId: string }> }) => {
	const { communityId } = await params;
	return <AdminKycReview communityId={communityId} />;
};

export default AdminKycReviewPage;
