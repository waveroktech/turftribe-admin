'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, Download, Loader2, Wallet, X, XCircle } from 'lucide-react';
import {
	useGetPaymentSummaryQuery,
	useListFeaturesQuery,
	useListPaymentsQuery,
	useListPlansQuery,
} from '@/features/subscriptions/subscriptionsApi';
import type { Payment, PaymentStatus } from '@/features/subscriptions/types';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';

import DataTable, { QueryError, type Column } from '@/components/data-table';
import DateRangePicker, { defaultDateRange, presetRange } from '@/components/date-range-picker';
import { Money } from '@/components/formatters';
import StatCard from '@/components/stat-card';
import CopyButton from '@/components/copy-button';
import { SearchBox, useDebouncedUrlSearch } from '@/components/search-box';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { count, dateTime, shortDate } from '../../shared';
import { PAYMENT_STATUS_OPTIONS, StatusBadge, primaryButtonClass, secondaryButtonClass } from '../shared';
import { sortPlans } from '../plans/helpers';
import { PAYMENTS_HOME, durationText, isPaymentStatus, useExportPayments } from './helpers';
import PaymentDrawer from './payment-drawer';

type UrlFilters = {
	from: string;
	to: string;
	planId?: string;
	status?: string;
	search?: string;
	communityId?: string;
	/** Display only, for the community chip. Never sent to the API. */
	communityName?: string;
};

const ALL = 'all';

const selectTriggerClass = 'h-11 w-auto min-w-[9.5rem] max-w-[16rem] rounded-full border-line bg-white px-4 text-sm';

const SubscriptionPayments = () => {
	const searchParams = useSearchParams();
	const [defaults] = useState<UrlFilters>(() => defaultDateRange());
	const { filters, setFilters, page, setPage, limit, setLimit, reset, isFiltered } = useUrlFilters<UrlFilters>(defaults);

	const status: PaymentStatus | undefined = isPaymentStatus(filters.status) ? filters.status : undefined;
	const range = { from: filters.from, to: filters.to };
	const query = {
		from: filters.from,
		to: filters.to,
		planId: filters.planId,
		status,
		search: filters.search,
		communityId: filters.communityId,
	};

	const [searchInput, setSearchInput] = useDebouncedUrlSearch(filters.search, (search) => setFilters({ search }));

	const payments = useListPaymentsQuery({ ...query, page, limit });
	const summary = useGetPaymentSummaryQuery({ planId: filters.planId, from: filters.from, to: filters.to });
	const plans = useListPlansQuery();
	const features = useListFeaturesQuery();
	const exporter = useExportPayments();

	const [selected, setSelected] = useState<Payment | null>(null);

	const rows = payments.data?.data;
	const communityName =
		filters.communityName ??
		rows?.find((p) => p.communityId === filters.communityId)?.community?.name ??
		'Unknown community';
	const narrowsBeyondSummary = !!(status || filters.search || filters.communityId);

	const allForCommunityHref = (payment: Payment) => {
		const next = new URLSearchParams(searchParams.toString());
		for (const key of ['page', 'search', 'status', 'planId']) next.delete(key);
		next.set('communityId', payment.communityId);
		if (payment.community?.name) next.set('communityName', payment.community.name);
		else next.delete('communityName');
		return `${PAYMENTS_HOME}?${next}`;
	};

	const startExport = () =>
		exporter.start(
			query,
			features.data,
			`subscription-payments_${filters.from}_to_${filters.to}${status ? `_${status}` : ''}.csv`
		);

	const columns: Column<Payment>[] = [
		{ key: 'date', header: 'Date', cell: (p) => dateTime(p.createdAt) },
		{
			key: 'reference',
			header: 'Reference',
			cell: (p) => (
				<span className='inline-flex items-center gap-1'>
					<span className='font-mono text-xs'>{p.paymentReference}</span>
					<CopyButton value={p.paymentReference} label='Reference' />
				</span>
			),
		},
		{
			key: 'community',
			header: 'Community',
			cell: (p) => <span className='block max-w-[12rem] truncate'>{p.community?.name ?? '—'}</span>,
		},
		{
			key: 'payer',
			header: 'Payer',
			cell: (p) =>
				p.user ? (
					<div className='min-w-0'>
						<p className='max-w-[12rem] truncate capitalize'>{p.user.name}</p>
						{p.user.email && <p className='max-w-[12rem] truncate text-xs text-subtle'>{p.user.email}</p>}
					</div>
				) : (
					<span className='text-subtle'>—</span>
				),
		},
		{ key: 'plan', header: 'Plan', cell: (p) => <span className='block max-w-[10rem] truncate'>{p.planTitle}</span> },
		{ key: 'duration', header: 'Duration', cell: (p) => durationText(p.durationMonths) },
		{ key: 'amount', header: 'Amount', align: 'right', cell: (p) => <Money amount={p.amount} className='font-semibold' /> },
		{ key: 'status', header: 'Status', cell: (p) => <StatusBadge kind='payment' status={p.status} /> },
		{
			key: 'period',
			header: 'Period',
			cell: (p) =>
				p.periodStart && p.periodEnd ? (
					`${shortDate(p.periodStart)} → ${shortDate(p.periodEnd)}`
				) : (
					<span className='text-subtle'>—</span>
				),
		},
		{ key: 'paidAt', header: 'Paid at', cell: (p) => (p.paidAt ? dateTime(p.paidAt) : <span className='text-subtle'>—</span>) },
	];

	const sortedPlans = plans.data ? sortPlans(plans.data) : [];
	const unknownPlan = filters.planId && plans.data && !plans.data.some((p) => p._id === filters.planId);

	return (
		<div className='flex flex-col gap-4'>
			{/* Filters */}
			<div className='flex flex-wrap items-center gap-2 md:gap-3'>
				<DateRangePicker value={range} onChange={(next) => setFilters(next)} />

				<Select
					value={filters.planId ?? ALL}
					onValueChange={(value) => setFilters({ planId: value === ALL ? undefined : value })}
					disabled={plans.isLoading}>
					<SelectTrigger aria-label='Plan' className={selectTriggerClass}>
						<SelectValue placeholder={plans.isLoading ? 'Loading plans…' : 'All plans'} />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL}>All plans</SelectItem>
						{sortedPlans.map((plan) => (
							<SelectItem key={plan._id} value={plan._id}>
								{plan.title}
								{!plan.isActive && ' (disabled)'}
							</SelectItem>
						))}
						{unknownPlan && <SelectItem value={filters.planId!}>Unknown plan</SelectItem>}
					</SelectContent>
				</Select>

				<Select
					value={status ?? ALL}
					onValueChange={(value) => setFilters({ status: value === ALL ? undefined : value })}>
					<SelectTrigger aria-label='Status' className={selectTriggerClass}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL}>All statuses</SelectItem>
						{PAYMENT_STATUS_OPTIONS.map((option) => (
							<SelectItem key={option.value} value={option.value}>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				<SearchBox
					value={searchInput}
					onChange={setSearchInput}
					label='Search payments'
					placeholder='Reference, payer or community'
				/>

				{isFiltered && (
					<button
						type='button'
						onClick={() => {
							setSearchInput('');
							reset();
						}}
						className='h-11 px-2 text-sm font-medium text-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 rounded-full'>
						Clear filters
					</button>
				)}

				<div className='ml-auto flex items-center gap-2'>
					{exporter.progress && (
						<>
							<span className='text-xs text-subtle' role='status' aria-live='polite'>
								{exporter.progress.total
									? `Exporting ${count(exporter.progress.done)} of ${count(exporter.progress.total)}…`
									: 'Starting export…'}
							</span>
							<button type='button' onClick={exporter.cancel} className='text-xs font-semibold text-ink underline'>
								Cancel
							</button>
						</>
					)}
					<button
						type='button'
						onClick={startExport}
						disabled={exporter.exporting || payments.isLoading || !!payments.error}
						className={secondaryButtonClass}>
						{exporter.exporting ? (
							<Loader2 className='h-4 w-4 animate-spin' aria-hidden />
						) : (
							<Download className='h-4 w-4' aria-hidden />
						)}
						Export CSV
					</button>
				</div>
			</div>

			{filters.communityId && (
				<div className='flex flex-wrap items-center gap-2'>
					<span className='inline-flex items-center gap-1.5 rounded-full bg-ink py-1 pl-3.5 pr-1 text-sm font-semibold text-white'>
						Community: {communityName}
						<button
							type='button'
							onClick={() => setFilters({ communityId: undefined, communityName: undefined })}
							aria-label={`Remove community filter (${communityName})`}
							className='grid h-6 w-6 place-items-center rounded-full hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60'>
							<X className='h-3.5 w-3.5' />
						</button>
					</span>
				</div>
			)}

			{/* Summary */}
			{summary.error ? (
				<div className='rounded-[20px] bg-surface-raised ring-1 ring-black/[0.06]'>
					<QueryError error={summary.error} onRetry={summary.refetch} />
				</div>
			) : (
				<div>
					<div
						className={cn(
							'grid grid-cols-2 gap-3 lg:grid-cols-4 md:gap-4 transition-opacity',
							summary.isFetching && !summary.isLoading && 'opacity-60'
						)}>
						<StatCard
							label='Revenue'
							icon={<Wallet />}
							loading={summary.isLoading}
							value={<Money amount={summary.data?.revenue ?? 0} />}
							caption='From paid checkouts'
						/>
						<StatCard
							label='Paid'
							icon={<CheckCircle2 />}
							loading={summary.isLoading}
							value={count(summary.data?.paidCount ?? 0)}
							caption='Checkouts completed'
						/>
						<StatCard
							label='Pending'
							icon={<Clock />}
							loading={summary.isLoading}
							value={count(summary.data?.pendingCount ?? 0)}
							caption='Started, not yet paid'
						/>
						<StatCard
							label='Failed'
							icon={<XCircle />}
							loading={summary.isLoading}
							value={count(summary.data?.failedCount ?? 0)}
							caption='Declined or rejected'
						/>
					</div>
					{narrowsBeyondSummary && (
						<p className='mt-2 text-xs text-subtle'>
							Totals cover the selected dates and plan. Status, search and community filters apply to the table only.
						</p>
					)}
				</div>
			)}

			{/* Table */}
			<DataTable
				caption='Subscription payments, newest first'
				columns={columns}
				rows={rows}
				rowKey={(p) => p._id}
				isLoading={payments.isLoading}
				isFetching={payments.isFetching}
				error={payments.error}
				onRetry={payments.refetch}
				onRowClick={setSelected}
				pagination={payments.data?.pagination}
				pageSize={limit}
				onPageChange={setPage}
				onPageSizeChange={setLimit}
				empty={
					narrowsBeyondSummary || filters.planId
						? {
								title: 'No payments match these filters',
								info: 'Try a wider date range, another plan or status, or a different search.',
								action: (
									<button
										type='button'
										onClick={() => {
											setSearchInput('');
											reset();
										}}
										className={secondaryButtonClass}>
										Clear filters
									</button>
								),
							}
						: {
								title: 'No subscription payments in this period',
								info: 'Payments appear here when community managers start a checkout. Try a longer date range.',
								action: (
									<button
										type='button'
										onClick={() => setFilters(presetRange('thisYear'))}
										className={primaryButtonClass}>
										Show this year
									</button>
								),
							}
				}
			/>

			<PaymentDrawer
				payment={selected}
				features={features.data}
				featuresLoading={features.isLoading}
				allForCommunityHref={allForCommunityHref}
				onClose={() => setSelected(null)}
			/>
		</div>
	);
};

export default SubscriptionPayments;
