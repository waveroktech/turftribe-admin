'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Clock, Hourglass, Sparkles, Timer, UserX, Wallet, XCircle } from 'lucide-react';
import {
	useGetCommunityAccessSummaryQuery,
	useGetPaymentSummaryQuery,
	useListCommunityAccessQuery,
} from '@/features/subscriptions/subscriptionsApi';
import type { CommunityAccess, PaymentStatus } from '@/features/subscriptions/types';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';

import DataTable, { QueryError, TableMessage, type Column } from '@/components/data-table';
import DateRangePicker, { defaultDateRange, presetRange } from '@/components/date-range-picker';
import { Money, RelativeDate } from '@/components/formatters';
import StatCard from '@/components/stat-card';
import { Skeleton } from '@/components/ui/skeleton';
import { count } from '../../shared';
import { StatusBadge, secondaryButtonClass } from '../shared';
import { DaysRemaining } from '../expiring';
import { EXPIRING_HOME, PAYMENTS_HOME } from '../payments/helpers';
import { RevenueByPlan, RevenueOverTime, fillDays } from './charts';

const EXPIRING_DAYS = 7;

const Block = ({
	title,
	subtitle,
	action,
	children,
	className,
}: {
	title: string;
	subtitle?: string;
	action?: React.ReactNode;
	children: React.ReactNode;
	className?: string;
}) => (
	<section className={cn('flex min-w-0 flex-col gap-4 rounded-3xl bg-surface-raised p-5 ring-1 ring-black/[0.06]', className)}>
		<div className='flex flex-wrap items-start justify-between gap-3'>
			<div>
				<h2 className='text-sm font-bold text-ink'>{title}</h2>
				{subtitle && <p className='mt-0.5 text-xs text-subtle'>{subtitle}</p>}
			</div>
			{action}
		</div>
		{children}
	</section>
);

const SectionHeading = ({ children, note }: { children: React.ReactNode; note: string }) => (
	<div className='flex flex-wrap items-baseline gap-x-2'>
		<h2 className='text-xs font-semibold uppercase tracking-wide text-subtle'>{children}</h2>
		<span className='text-xs text-subtle'>{note}</span>
	</div>
);

// A stat card that opens a filtered list.
const CardLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
	<Link
		href={href}
		className='group block rounded-3xl outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ink/40 focus-visible:ring-offset-2 [&>section]:h-full [&>section]:transition-colors [&>section]:hover:border-ink/30'>
		{children}
	</Link>
);

const paymentsHref = (from: string, to: string, status: PaymentStatus) =>
	`${PAYMENTS_HOME}?${new URLSearchParams({ from, to, status })}`;

const viewAllClass =
	'inline-flex items-center gap-1 text-xs font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 rounded';

const ChartSkeleton = ({ height = 'h-[14rem]' }: { height?: string }) => (
	<div aria-busy className={cn('flex items-end gap-1.5', height)}>
		{Array.from({ length: 14 }, (_, i) => (
			<Skeleton key={i} className='flex-1' style={{ height: `${30 + ((i * 37) % 60)}%` }} />
		))}
	</div>
);

const SubscriptionsOverview = () => {
	const [defaults] = useState(() => defaultDateRange());
	const { filters, setFilters } = useUrlFilters<{ from: string; to: string }>(defaults);
	const { from, to } = filters;

	// Each block reads its own query, so one failure never blanks the page.
	const payments = useGetPaymentSummaryQuery({ from, to });
	const access = useGetCommunityAccessSummaryQuery({ expiringWithinDays: EXPIRING_DAYS });
	const expiring = useListCommunityAccessQuery({ expiringWithinDays: EXPIRING_DAYS, limit: 5 });

	const days = useMemo(
		() => (payments.data ? fillDays(payments.data.byDay, from, to) : []),
		[payments.data, from, to]
	);
	const hasSales = !!payments.data && payments.data.paidCount > 0;
	const refetching = payments.isFetching && !payments.isLoading;

	const longerRange = (
		<button type='button' onClick={() => setFilters(presetRange('thisYear'))} className={secondaryButtonClass}>
			Show this year
		</button>
	);

	const expiringColumns: Column<CommunityAccess>[] = [
		{
			key: 'community',
			header: 'Community',
			cell: (row) => (
				<span className='block max-w-[14rem] truncate font-semibold'>
					{row.communityName ?? <span className='font-normal text-subtle'>Unnamed community</span>}
				</span>
			),
		},
		{ key: 'status', header: 'Status', cell: (row) => <StatusBadge kind='access' status={row.status} /> },
		{ key: 'plan', header: 'Plan', cell: (row) => row.plan ?? <span className='text-subtle'>—</span> },
		{ key: 'ends', header: 'Access ends', cell: (row) => <RelativeDate value={row.accessEndsAt} /> },
		{ key: 'days', header: 'Days left', align: 'right', cell: (row) => <DaysRemaining row={row} /> },
		{
			key: 'lastPayment',
			header: 'Last payment',
			cell: (row) =>
				row.lastPayment ? <Money amount={row.lastPayment.amount} /> : <span className='text-subtle'>Never paid</span>,
		},
	];

	return (
		<div className='flex flex-col gap-6'>
			<div className='flex flex-wrap items-center justify-between gap-3'>
				<DateRangePicker value={{ from, to }} onChange={(range) => setFilters(range)} />
			</div>

			{/* Revenue, for the selected range */}
			<div className='flex flex-col gap-3'>
				<SectionHeading note='For the selected dates'>Payments</SectionHeading>
				{payments.error ? (
					<div className='rounded-[20px] bg-surface-raised ring-1 ring-black/[0.06]'>
						<QueryError error={payments.error} onRetry={payments.refetch} />
					</div>
				) : (
					<div className={cn('grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4', refetching && 'opacity-60 transition-opacity')}>
						<CardLink href={paymentsHref(from, to, 'active')}>
							<StatCard
								label='Revenue'
								icon={<Wallet />}
								loading={payments.isLoading}
								value={<Money amount={payments.data?.revenue ?? 0} />}
								caption='From paid subscriptions'
							/>
						</CardLink>
						<CardLink href={paymentsHref(from, to, 'active')}>
							<StatCard
								label='Paid subscriptions'
								icon={<CheckCircle2 />}
								loading={payments.isLoading}
								value={count(payments.data?.paidCount ?? 0)}
								caption='Checkouts completed'
							/>
						</CardLink>
						<CardLink href={paymentsHref(from, to, 'pending')}>
							<StatCard
								label='Pending checkouts'
								icon={<Clock />}
								loading={payments.isLoading}
								value={count(payments.data?.pendingCount ?? 0)}
								caption='Started, not yet paid'
							/>
						</CardLink>
						<CardLink href={paymentsHref(from, to, 'failed')}>
							<StatCard
								label='Failed payments'
								icon={<XCircle />}
								loading={payments.isLoading}
								value={count(payments.data?.failedCount ?? 0)}
								caption='Declined or rejected'
							/>
						</CardLink>
					</div>
				)}
			</div>

			{/* Access, all time */}
			<div className='flex flex-col gap-3'>
				<SectionHeading note='Right now, not limited to the dates above'>Community access</SectionHeading>
				{access.error ? (
					<div className='rounded-[20px] bg-surface-raised ring-1 ring-black/[0.06]'>
						<QueryError error={access.error} onRetry={access.refetch} />
					</div>
				) : (
					<div className='grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4'>
						<CardLink href={`${EXPIRING_HOME}?status=active&window=any`}>
							<StatCard
								label='Active communities'
								icon={<Sparkles />}
								loading={access.isLoading}
								value={count(access.data?.active ?? 0)}
								caption='Right now'
							/>
						</CardLink>
						<CardLink href={`${EXPIRING_HOME}?status=trial&window=any`}>
							<StatCard
								label='On trial'
								icon={<Hourglass />}
								loading={access.isLoading}
								value={count(access.data?.trial ?? 0)}
								caption='Right now'
							/>
						</CardLink>
						<CardLink href={`${EXPIRING_HOME}?status=expired`}>
							<StatCard
								label='Expired'
								icon={<UserX />}
								loading={access.isLoading}
								value={count(access.data?.expired ?? 0)}
								caption='Right now'
							/>
						</CardLink>
						<CardLink href={`${EXPIRING_HOME}?window=${EXPIRING_DAYS}`}>
							<StatCard
								label={`Expiring in ${access.data?.expiringWithinDays ?? EXPIRING_DAYS} days`}
								icon={<Timer />}
								loading={access.isLoading}
								value={count(access.data?.expiringSoon ?? 0)}
								caption='Right now · trial or paid'
							/>
						</CardLink>
					</div>
				)}
			</div>

			{/* Charts */}
			<div className='grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
				<Block title='Revenue over time' subtitle='Paid subscriptions per day, Lagos time'>
					{payments.error ? (
						<QueryError error={payments.error} onRetry={payments.refetch} />
					) : payments.isLoading ? (
						<ChartSkeleton />
					) : !hasSales ? (
						<TableMessage
							title='No paid subscriptions in this range'
							info='Revenue shows here once managers pay. Try a longer range.'
							action={longerRange}
						/>
					) : (
						<div className={cn(refetching && 'opacity-60 transition-opacity')}>
							<RevenueOverTime points={days} byDay={payments.data!.byDay} />
						</div>
					)}
				</Block>

				<Block title='Revenue by plan' subtitle='Highest first, for the selected dates'>
					{payments.error ? (
						<QueryError error={payments.error} onRetry={payments.refetch} />
					) : payments.isLoading ? (
						<div className='flex flex-col gap-4' aria-busy>
							{Array.from({ length: 4 }, (_, i) => (
								<div key={i} className='flex flex-col gap-1.5'>
									<Skeleton className='h-4 w-2/3' />
									<Skeleton className='h-2.5 w-full' />
								</div>
							))}
						</div>
					) : !payments.data?.byPlan.length ? (
						<TableMessage
							title='No plan revenue in this range'
							info='Each plan’s share appears once it sells. Try a longer range.'
							action={longerRange}
						/>
					) : (
						<div className={cn(refetching && 'opacity-60 transition-opacity')}>
							<RevenueByPlan byPlan={payments.data.byPlan} />
						</div>
					)}
				</Block>
			</div>

			{/* Expiring soon */}
			<Block
				title={`Expiring in the next ${EXPIRING_DAYS} days`}
				subtitle='Soonest first. Follow up before they lose access.'
				action={
					<Link href={`${EXPIRING_HOME}?window=${EXPIRING_DAYS}`} className={viewAllClass}>
						View all
						<ArrowRight className='h-3.5 w-3.5' aria-hidden />
					</Link>
				}>
				<DataTable
					caption={`Communities whose access ends in the next ${EXPIRING_DAYS} days, soonest first`}
					columns={expiringColumns}
					rows={expiring.data?.data}
					rowKey={(row) => row.communityId}
					isLoading={expiring.isLoading}
					isFetching={expiring.isFetching}
					error={expiring.error}
					onRetry={expiring.refetch}
					skeletonRows={5}
					empty={{
						title: `No communities expire in the next ${EXPIRING_DAYS} days.`,
						info: 'Nothing to follow up on right now. Look further ahead on the Expiring tab.',
						action: (
							<Link href={`${EXPIRING_HOME}?window=30`} className={secondaryButtonClass}>
								Check the next 30 days
							</Link>
						),
					}}
				/>
				{expiring.data && expiring.data.pagination.total > 5 && (
					<p className='text-xs text-subtle'>
						Showing 5 of {count(expiring.data.pagination.total)}.{' '}
						<Link href={`${EXPIRING_HOME}?window=${EXPIRING_DAYS}`} className='font-semibold text-ink underline-offset-4 hover:underline'>
							View all
						</Link>
					</p>
				)}
			</Block>
		</div>
	);
};

export default SubscriptionsOverview;
