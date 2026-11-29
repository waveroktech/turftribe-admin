import { apiSlice } from '@/features/api/apiSlice';
import {
	AdminCommunitiesParams,
	AdminCommunity,
	AdminKycDetail,
	AdminKycParams,
	AdminKycRow,
	AdminOverview,
	AdminPage,
	AdminPaymentsPage,
	AdminPaymentsParams,
	AdminSport,
	AdminUser,
	AdminUserDetail,
	AdminUsersParams,
	CommunityCommission,
	CommunityStatus,
	KycReviewBody,
	SportImageUpload,
	SportInput,
} from './types';

// Drop empty filters so the backend never sees q= or status=.
const clean = (params: object) =>
	Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== ''));

// Communities, users and payments reuse the community app's endpoints;
// view=platform switches them to the platform-wide backoffice view.
const platform = (params: object = {}) => ({ ...clean(params), view: 'platform' });

// Every KYC decision returns the updated submission. Write it straight into the
// detail cache (the page renders from there) instead of refetching, and let
// the queue refetch since the row may have changed tabs.
const replaceKycDetail = async (
	communityId: string,
	{ dispatch, queryFulfilled }: { dispatch: (action: any) => any; queryFulfilled: Promise<{ data: AdminKycDetail }> }
) => {
	try {
		const { data } = await queryFulfilled;
		dispatch(adminApi.util.upsertQueryData('getAdminKyc', communityId, data));
	} catch {
		// The page handles the error from the mutation itself.
	}
};

export const adminApi = apiSlice.injectEndpoints({
	endpoints: (builder) => ({
		getAdminOverview: builder.query<AdminOverview, void>({
			query: () => '/admin/overview',
			transformResponse: (res: { data: AdminOverview }) => res.data,
			providesTags: ['admin'],
		}),

		getAdminCommunities: builder.query<AdminPage<AdminCommunity>, AdminCommunitiesParams>({
			query: (params) => ({ url: '/communities', params: platform(params) }),
			providesTags: ['admin'],
		}),
		updateCommunityStatus: builder.mutation<void, { id: string; status: CommunityStatus }>({
			query: ({ id, status }) => ({
				url: `/communities/${id}/status`,
				method: 'PATCH',
				body: { status },
			}),
			invalidatesTags: ['admin'],
		}),
		// The existing commissions endpoint. Legacy communities have no
		// commission row yet, so their first save creates one.
		updateCommunityCommission: builder.mutation<
			void,
			{ id: string; commission: CommunityCommission; exists: boolean }
		>({
			query: ({ id, commission, exists }) => ({
				url: '/commissions',
				method: 'PUT',
				body: {
					communityId: id,
					feeType: 'flat',
					platformFee: commission.platformFee,
					actionType: exists ? 'update' : 'create',
				},
			}),
			invalidatesTags: ['admin'],
		}),

		getAdminUsers: builder.query<AdminPage<AdminUser>, AdminUsersParams>({
			query: (params) => ({ url: '/users', params: platform(params) }),
			providesTags: ['admin'],
		}),
		getAdminUser: builder.query<AdminUserDetail, string>({
			query: (id) => ({ url: `/users/${id}`, params: platform() }),
			transformResponse: (res: { data: AdminUserDetail }) => res.data,
			providesTags: ['admin'],
		}),

		getAdminPayments: builder.query<AdminPaymentsPage, AdminPaymentsParams>({
			query: (params) => ({ url: '/payments/history', params: platform(params) }),
			providesTags: ['admin'],
		}),

		getAdminSports: builder.query<AdminSport[], void>({
			query: () => '/sports',
			transformResponse: (res: { data: AdminSport[] }) => res.data,
			providesTags: ['admin'],
		}),
		createSport: builder.mutation<AdminSport, SportInput>({
			query: (body) => ({ url: '/sports', method: 'POST', body }),
			invalidatesTags: ['admin'],
		}),
		updateSport: builder.mutation<AdminSport, { id: string; body: SportInput }>({
			query: ({ id, body }) => ({ url: `/sports/${id}`, method: 'PUT', body }),
			invalidatesTags: ['admin'],
		}),
		// Step 1 of a background image upload; the client then PUTs the file to S3.
		getSportImageUploadUrl: builder.mutation<SportImageUpload, { fileName: string; contentType: string }>({
			query: (body) => ({ url: '/sports/upload-url', method: 'POST', body }),
			transformResponse: (res: { data: SportImageUpload }) => res.data,
		}),

		getAdminKycQueue: builder.query<AdminPage<AdminKycRow>, AdminKycParams>({
			query: (params) => ({ url: '/admin/kyc', params: clean(params) }),
			providesTags: ['kyc'],
		}),
		// Holds BVN and ID numbers, so drop it from memory as soon as the page
		// unmounts rather than keeping it for the default 60 seconds.
		getAdminKyc: builder.query<AdminKycDetail, string>({
			query: (communityId) => `/admin/kyc/${communityId}`,
			transformResponse: (res: { data: AdminKycDetail }) => res.data,
			keepUnusedDataFor: 0,
		}),
		reviewKyc: builder.mutation<AdminKycDetail, { communityId: string; body: KycReviewBody }>({
			query: ({ communityId, body }) => ({ url: `/admin/kyc/${communityId}/review`, method: 'PATCH', body }),
			transformResponse: (res: { data: AdminKycDetail }) => res.data,
			onQueryStarted: ({ communityId }, api) => replaceKycDetail(communityId, api),
			invalidatesTags: (_result, error) => (error ? [] : ['kyc']),
		}),
		approveKyc: builder.mutation<AdminKycDetail, string>({
			query: (communityId) => ({ url: `/admin/kyc/${communityId}/approve`, method: 'PATCH' }),
			transformResponse: (res: { data: AdminKycDetail }) => res.data,
			onQueryStarted: (communityId, api) => replaceKycDetail(communityId, api),
			invalidatesTags: (_result, error) => (error ? [] : ['kyc']),
		}),
		rejectKyc: builder.mutation<AdminKycDetail, { communityId: string; reason: string }>({
			query: ({ communityId, reason }) => ({
				url: `/admin/kyc/${communityId}/reject`,
				method: 'PATCH',
				body: { reason },
			}),
			transformResponse: (res: { data: AdminKycDetail }) => res.data,
			onQueryStarted: ({ communityId }, api) => replaceKycDetail(communityId, api),
			invalidatesTags: (_result, error) => (error ? [] : ['kyc']),
		}),
	}),
});

export const {
	useGetAdminOverviewQuery,
	useGetAdminCommunitiesQuery,
	useUpdateCommunityStatusMutation,
	useUpdateCommunityCommissionMutation,
	useGetAdminUsersQuery,
	useGetAdminUserQuery,
	useGetAdminPaymentsQuery,
	useGetAdminSportsQuery,
	useCreateSportMutation,
	useUpdateSportMutation,
	useGetSportImageUploadUrlMutation,
	useGetAdminKycQueueQuery,
	useGetAdminKycQuery,
	useReviewKycMutation,
	useApproveKycMutation,
	useRejectKycMutation,
} = adminApi;
