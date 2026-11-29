import { useCallback, useRef, useState } from 'react';
import { format } from 'date-fns';
import { subscriptionsApi } from '@/features/subscriptions/subscriptionsApi';
import type { Feature, FeatureKey, Payment, PaymentFilters, PaymentStatus } from '@/features/subscriptions/types';
import { useAppDispatch } from '@/lib/hooks';
import { downloadCsv, toCsv } from '@/lib/csv';
import { SUBSCRIPTIONS_HOME } from '@/lib/admin';
import { notify } from '@/lib/notify';
import { PAYMENT_STATUS } from '../shared';

export const PAYMENTS_HOME = `${SUBSCRIPTIONS_HOME}/payments`;
export const EXPIRING_HOME = `${SUBSCRIPTIONS_HOME}/expiring`;

export const PAYMENT_STATUSES = Object.keys(PAYMENT_STATUS) as PaymentStatus[];
export const isPaymentStatus = (value: unknown): value is PaymentStatus =>
	PAYMENT_STATUSES.includes(value as PaymentStatus);

/** "1 month", "12 months" */
export const durationText = (months: number) => `${months} ${months === 1 ? 'month' : 'months'}`;

/** Feature keys as titles. A key the backend no longer lists shows as the key. */
export const featureTitles = (keys: FeatureKey[], features: Feature[] | undefined) => {
	const byKey = new Map((features ?? []).map((f) => [f.key, f.title]));
	return keys.map((key) => byKey.get(key) ?? key);
};

/** This tab filtered to one community. The name only labels the filter chip. */
export const communityPaymentsHref = (communityId: string, communityName?: string | null) => {
	const params = new URLSearchParams({ communityId });
	if (communityName) params.set('communityName', communityName);
	return `${PAYMENTS_HOME}?${params}`;
};

/** The Expiring tab, searched by this community's name. */
export const communityAccessHref = (communityName: string | null | undefined) =>
	communityName ? `${EXPIRING_HOME}?${new URLSearchParams({ search: communityName })}` : EXPIRING_HOME;

// Export

export const EXPORT_PAGE_SIZE = 100;
export const EXPORT_MAX_ROWS = 5000;

const csvDate = (iso?: string | null) => (iso ? format(new Date(iso), 'yyyy-MM-dd HH:mm') : '');

const CSV_HEADER = [
	'Checkout started',
	'Reference',
	'Status',
	'Community',
	'Community ID',
	'Payer',
	'Payer email',
	'Plan',
	'Duration (months)',
	'Features',
	'Amount (NGN)',
	'Amount charged (NGN)',
	'Period start',
	'Period end',
	'Paid at',
	'Failure reason',
];

const csvRow = (payment: Payment, features: Feature[] | undefined) => [
	csvDate(payment.createdAt),
	payment.paymentReference,
	PAYMENT_STATUS[payment.status]?.label ?? payment.status,
	payment.community?.name ?? '',
	payment.communityId,
	payment.user?.name ?? '',
	payment.user?.email ?? '',
	payment.planTitle,
	payment.durationMonths,
	featureTitles(payment.features, features).join('; '),
	payment.amount,
	payment.amountCharged,
	csvDate(payment.periodStart),
	csvDate(payment.periodEnd),
	csvDate(payment.paidAt),
	payment.failureReason ?? '',
];

export type ExportProgress = { done: number; total: number };

/**
 * Pages through listPayments 100 rows at a time with the current filters and
 * downloads a CSV. Stops at 5,000 rows. Times in the CSV are the admin's
 * local time, matching the table.
 */
export const useExportPayments = () => {
	const dispatch = useAppDispatch();
	const [progress, setProgress] = useState<ExportProgress | null>(null);
	const cancelled = useRef(false);

	const cancel = useCallback(() => {
		cancelled.current = true;
	}, []);

	const start = useCallback(
		async (filters: Omit<PaymentFilters, 'page' | 'limit'>, features: Feature[] | undefined, filename: string) => {
			cancelled.current = false;
			setProgress({ done: 0, total: 0 });
			const rows: Payment[] = [];
			let total = 0;

			try {
				for (let page = 1; ; page++) {
					const result = await dispatch(
						subscriptionsApi.endpoints.listPayments.initiate(
							{ ...filters, page, limit: EXPORT_PAGE_SIZE },
							{ subscribe: false, forceRefetch: true }
						)
					).unwrap();
					if (cancelled.current) {
						notify.success('Export cancelled.');
						return;
					}
					total = result.pagination.total;
					rows.push(...result.data);
					setProgress({ done: Math.min(rows.length, EXPORT_MAX_ROWS), total: Math.min(total, EXPORT_MAX_ROWS) });

					const lastPage = result.data.length < EXPORT_PAGE_SIZE || page >= result.pagination.totalPages;
					if (lastPage || rows.length >= EXPORT_MAX_ROWS) break;
				}

				if (rows.length === 0) {
					notify.warning('No payments match these filters, so there’s nothing to export.');
					return;
				}

				const exported = rows.slice(0, EXPORT_MAX_ROWS);
				downloadCsv(filename, toCsv(CSV_HEADER, exported.map((p) => csvRow(p, features))));

				if (total > EXPORT_MAX_ROWS) {
					notify.warning(
						`Exported the first ${EXPORT_MAX_ROWS.toLocaleString('en-NG')} of ${total.toLocaleString('en-NG')} payments. Narrow the filters (dates, plan or status) to export the rest.`
					);
				} else {
					notify.success(`Exported ${exported.length.toLocaleString('en-NG')} payments.`);
				}
			} catch (err) {
				notify.error(err, 'The export stopped partway. Try again.');
			} finally {
				setProgress(null);
			}
		},
		[dispatch]
	);

	return { start, cancel, progress, exporting: progress !== null };
};
