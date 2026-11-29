// Platform subscriptions: what community managers pay TurfTribe to unlock paid
// features. Not the same thing as /v1/plans and /v1/plan-subscriptions (the
// manager-account plan system), which this section never touches.
// Money is whole Naira; dates are ISO strings in UTC.

// Envelopes every /subscriptions response is wrapped in.
export type SubscriptionsPagination = {
	total: number;
	currentPage: number;
	totalPages: number;
	perPage: number;
	nextPage: number | null;
	prevPage: number | null;
	offset: number;
};

export type ApiSuccess<T> = {
	status: 'success';
	message: string;
	code: string;
	data: T;
	pagination?: SubscriptionsPagination;
};

/** What a paginated query resolves to once the envelope is unwrapped. */
export type Paginated<T> = {
	data: T[];
	pagination: SubscriptionsPagination;
};

export type ApiError = {
	status: 'error';
	/** Written for people; show it as is. */
	message: string;
	errorCode: string;
};

export type PageParams = {
	/** From 1. */
	page?: number;
	/** At most 100; the backend defaults to 25. */
	limit?: number;
};

// Features

/** Comes from listFeatures. Never hard-code the list. */
export type FeatureKey = string;

export type Feature = {
	key: FeatureKey;
	title: string;
	description: string;
};

// Plans

export type PlanPrice = {
	durationMonths: number;
	amount: number;
};

export type Plan = {
	_id: string;
	/** Unique slug. Can't be changed after create. */
	code: string;
	title: string;
	description?: string;
	/** Sorted by durationMonths. */
	prices: PlanPrice[];
	features: Feature[];
	currency: 'NGN';
	isActive: boolean;
	/** Lower shows first. */
	sortOrder: number;
	createdAt: string;
	updatedAt: string;
};

export type PlanPayload = {
	/** Required on create, max 100. */
	title: string;
	/** Create only: lowercase letters, numbers, hyphens; max 50. Generated from title if omitted. */
	code?: string;
	/** Max 500. */
	description?: string;
	/** At least 1. durationMonths is a whole number >= 1 and unique; amount >= 0. */
	prices: PlanPrice[];
	/** Feature keys, no duplicates. May be empty. */
	features: FeatureKey[];
	/** Integer, lower shows first. */
	sortOrder?: number;
	/** Defaults to true. */
	isActive?: boolean;
};

/** PATCH takes any subset of the fields; code can't be changed. */
export type PlanUpdate = Partial<Omit<PlanPayload, 'code'>>;

// Payments

/** 'active' means paid. */
export type PaymentStatus = 'pending' | 'active' | 'failed';

export type Payment = {
	_id: string;
	paymentReference: string;
	status: PaymentStatus;
	planId: string;
	/** The plan's title at the time of purchase. */
	planTitle: string;
	durationMonths: number;
	/** Keys; turn into titles with listFeatures. */
	features: FeatureKey[];
	/** The plan price. */
	amount: number;
	/** What was sent to Paystack. Lower than amount on test environments. */
	amountCharged: number;
	currency: 'NGN';
	processor: 'paystack';
	communityId: string;
	community: { _id: string; name: string | null } | null;
	userId: string;
	/** Who paid. */
	user: { _id: string; name: string; email: string | null } | null;
	/** Set once paid. */
	periodStart?: string;
	periodEnd?: string;
	paidAt?: string;
	/** For example "Amount mismatch". */
	failureReason: string | null;
	/** When the checkout started. */
	createdAt: string;
	updatedAt: string;
};

export type PaymentFilters = PageParams & {
	planId?: string;
	communityId?: string;
	status?: PaymentStatus;
	/** YYYY-MM-DD, inclusive, read as a full day in Lagos time. */
	from?: string;
	/** YYYY-MM-DD, inclusive, read as a full day in Lagos time. */
	to?: string;
	/** Reference, payer name or email, community name. */
	search?: string;
};

export type PaymentSummaryFilters = Pick<PaymentFilters, 'planId' | 'from' | 'to'>;

export type PaymentSummary = {
	/** Sum of amount over paid rows. */
	revenue: number;
	paidCount: number;
	pendingCount: number;
	failedCount: number;
	/** Highest revenue first. */
	byPlan: { planId: string; planTitle: string; revenue: number; paidCount: number }[];
	/** date is YYYY-MM-DD (Lagos). Days without sales are left out. */
	byDay: { date: string; revenue: number; paidCount: number }[];
};

// Community access
// Communities whose manager has never used a paid feature haven't started
// their trial, so they don't appear in these endpoints.

export type AccessStatus = 'trial' | 'active' | 'expired';

export type CommunityAccess = {
	communityId: string;
	communityName: string | null;
	manager: { _id: string; name: string; email: string | null } | null;
	status: AccessStatus;
	/** Only set while active. */
	plan: string | null;
	planId: string | null;
	trialEndsAt: string;
	/** null if the community has never paid. */
	subscriptionExpiresAt: string | null;
	/** The later of trial end and subscription end. */
	accessEndsAt: string;
	/** 0 once expired. */
	daysRemaining: number;
	lastPayment: { paymentReference: string; planTitle: string; amount: number; paidAt: string } | null;
};

/** Sorted soonest to end first; with status=expired, most recently lapsed first. */
export type CommunityAccessFilters = PageParams & {
	status?: AccessStatus;
	/** 1–365. Trial or active access ending within N days. Not allowed with status=expired. */
	expiringWithinDays?: number;
	/** Communities currently active on this plan. */
	planId?: string;
	/** Community name. */
	search?: string;
};

export type CommunityAccessSummaryFilters = {
	/** Defaults to 7 on the backend. */
	expiringWithinDays?: number;
};

export type CommunityAccessSummary = {
	trial: number;
	active: number;
	expired: number;
	expiringSoon: number;
	/** The window expiringSoon was counted over. */
	expiringWithinDays: number;
};
