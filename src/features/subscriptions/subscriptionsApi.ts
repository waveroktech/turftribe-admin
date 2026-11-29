import { apiSlice } from '@/features/api/apiSlice';
import type {
	ApiSuccess,
	CommunityAccess,
	CommunityAccessFilters,
	CommunityAccessSummary,
	CommunityAccessSummaryFilters,
	Feature,
	Paginated,
	Payment,
	PaymentFilters,
	PaymentSummary,
	PaymentSummaryFilters,
	Plan,
	PlanPayload,
	PlanUpdate,
} from './types';

// Drop empty filters so the backend never sees search= or status=.
const clean = (params: object) =>
	Object.fromEntries(
		Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
	);

const unwrap = <T>(res: ApiSuccess<T>) => res.data;

const unwrapPage = <T>(res: ApiSuccess<T[]>): Paginated<T> => ({
	data: res.data,
	// Every paginated endpoint sends this; the fallback only guards a bad deploy.
	pagination: res.pagination ?? {
		total: res.data.length,
		currentPage: 1,
		totalPages: 1,
		perPage: res.data.length,
		nextPage: null,
		prevPage: null,
		offset: 0,
	},
});

// Cache entries are keyed by endpoint + args, so every distinct set of
// filters is its own entry. Plan changes refetch both plan lists.
const PLANS = { type: 'subscriptions', id: 'plans' } as const;
const PAYMENTS = { type: 'subscriptions', id: 'payments' } as const;
const ACCESS = { type: 'subscriptions', id: 'access' } as const;

// Every endpoint needs the platform:subscriptions permission. A 401 signs the
// admin out (see apiSlice); a 403 shows the section's no-access state.
export const subscriptionsApi = apiSlice.injectEndpoints({
	endpoints: (builder) => ({
		listFeatures: builder.query<Feature[], void>({
			query: () => '/subscriptions/features',
			transformResponse: unwrap<Feature[]>,
		}),

		/** All plans, active and disabled. */
		listPlans: builder.query<Plan[], void>({
			query: () => '/subscriptions/admin/plans',
			transformResponse: unwrap<Plan[]>,
			providesTags: [PLANS],
		}),
		/** Active plans only, as managers see them. For the pricing preview. */
		listPublicPlans: builder.query<Plan[], void>({
			query: () => '/subscriptions/plans',
			transformResponse: unwrap<Plan[]>,
			providesTags: [PLANS],
		}),
		createPlan: builder.mutation<Plan, PlanPayload>({
			query: (body) => ({ url: '/subscriptions/admin/plans', method: 'POST', body }),
			transformResponse: unwrap<Plan>,
			invalidatesTags: [PLANS],
		}),
		updatePlan: builder.mutation<Plan, { id: string; body: PlanUpdate }>({
			query: ({ id, body }) => ({ url: `/subscriptions/admin/plans/${id}`, method: 'PATCH', body }),
			transformResponse: unwrap<Plan>,
			invalidatesTags: [PLANS],
			// Flip isActive in the cached list straight away so the switch moves
			// on click, and put it back if the request fails. Other fields wait
			// for the refetch, since the server normalises them (e.g. sorts prices).
			async onQueryStarted({ id, body }, { dispatch, queryFulfilled }) {
				if (body.isActive === undefined) return;
				const patch = dispatch(
					subscriptionsApi.util.updateQueryData('listPlans', undefined, (plans) => {
						const plan = plans.find((p) => p._id === id);
						if (plan) plan.isActive = body.isActive!;
					})
				);
				try {
					await queryFulfilled;
				} catch {
					patch.undo();
				}
			},
		}),

		listPayments: builder.query<Paginated<Payment>, PaymentFilters>({
			query: (filters) => ({ url: '/subscriptions/admin/payments', params: clean(filters) }),
			transformResponse: unwrapPage<Payment>,
			providesTags: [PAYMENTS],
		}),
		getPaymentSummary: builder.query<PaymentSummary, PaymentSummaryFilters>({
			query: (filters) => ({ url: '/subscriptions/admin/payments/summary', params: clean(filters) }),
			transformResponse: unwrap<PaymentSummary>,
			providesTags: [PAYMENTS],
		}),

		listCommunityAccess: builder.query<Paginated<CommunityAccess>, CommunityAccessFilters>({
			query: (filters) => ({ url: '/subscriptions/admin/communities', params: clean(filters) }),
			transformResponse: unwrapPage<CommunityAccess>,
			providesTags: [ACCESS],
		}),
		getCommunityAccessSummary: builder.query<CommunityAccessSummary, CommunityAccessSummaryFilters>({
			query: (filters) => ({ url: '/subscriptions/admin/communities/summary', params: clean(filters) }),
			transformResponse: unwrap<CommunityAccessSummary>,
			providesTags: [ACCESS],
		}),
	}),
});

export const {
	useListFeaturesQuery,
	useListPlansQuery,
	useListPublicPlansQuery,
	useCreatePlanMutation,
	useUpdatePlanMutation,
	useListPaymentsQuery,
	useGetPaymentSummaryQuery,
	useListCommunityAccessQuery,
	useGetCommunityAccessSummaryQuery,
} = subscriptionsApi;
