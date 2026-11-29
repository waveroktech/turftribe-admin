'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, Pencil, Wallet, XCircle } from 'lucide-react';
import {
	useGetPaymentSummaryQuery,
	useListCommunityAccessQuery,
	useListPaymentsQuery,
	useListPlansQuery,
} from '@/features/subscriptions/subscriptionsApi';
import type { CommunityAccess, Payment, PaymentStatus, Plan } from '@/features/subscriptions/types';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';

import DataTable, { QueryError, TableMessage, type Column } from '@/components/data-table';
import DateRangePicker, { defaultDateRange, presetRange } from '@/components/date-range-picker';
import { Money, RelativeDate, formatFullDate, formatMoney } from '@/components/formatters';
import StatCard from '@/components/stat-card';
import CopyButton from '@/components/copy-button';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { count, dateTime } from '../../shared';
import { StatusBadge, primaryButtonClass, secondaryButtonClass } from '../shared';
import { DaysRemaining } from '../expiring';
import { PAYMENTS_HOME, communityPaymentsHref, durationText } from '../payments/helpers';
import { RevenueOverTime, fillDays } from '../overview/charts';
import { PLANS_HOME, editPlanHref, monthlyLabel, savingsLabel, savingsVsMonthly } from './helpers';
import { usePlanToggle } from './use-plan-toggle';

const Card = ({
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

const DetailRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
	<div className='flex items-baseline justify-between gap-4 border-b border-line/60 py-2 text-sm last:border-b-0'>
		<dt className='text-subtle'>{label}</dt>
		<dd className='min-w-0 text-right text-ink'>{children}</dd>
	</div>
);

const linkClass =
	'inline-flex items-center gap-1 rounded text-xs font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30';

const CardLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
	<Link
		href={href}
		className='block rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-ink/40 focus-visible:ring-offset-2 [&>section]:h-full [&>section]:transition-colors [&>section]:hover:border-ink/30'>
		{children}
	</Link>
);

const BackLink = () => (
	<Link href={PLANS_HOME} className='inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-subtle hover:text-ink'>
		<ArrowLeft className='h-4 w-4' aria-hidden />
		All plans
	</Link>
);

// Plan

const PlanHeader = ({ plan }: { plan: Plan }) => {
	const toggle = usePlanToggle();
	return (
		<section className='flex flex-wrap items-start justify-between gap-4 rounded-3xl bg-surface-raised p-5 ring-1 ring-black/[0.06]'>
			<div className='min-w-0'>
				<div className='flex flex-wrap items-center gap-2'>
					<h2 className='text-xl font-bold tracking-tight text-ink'>{plan.title}</h2>
					<StatusBadge kind='plan' status={plan.isActive ? 'active' : 'disabled'} />
				</div>
				<p className='mt-1 inline-flex items-center gap-1 text-sm text-subtle'>
					<span className='font-mono text-xs'>{plan.code}</span>
					<CopyButton value={plan.code} label='Plan code' />
				</p>
				{plan.description && <p className='mt-2 max-w-2xl text-sm text-ink'>{plan.description}</p>}
			</div>

			<div className='flex flex-wrap items-center gap-3'>
				<label className='inline-flex items-center gap-2.5 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink'>
					<Switch
						checked={plan.isActive}
						disabled={toggle.isToggling(plan._id)}
						onCheckedChange={(checked) => toggle.request(plan, checked)}
						aria-label={`${plan.isActive ? 'Disable' : 'Enable'} ${plan.title}`}
					/>
					{plan.isActive ? 'On sale' : 'Disabled'}
				</label>
				<Link href={editPlanHref(plan._id, 'detail')} className={primaryButtonClass}>
					<Pencil className='h-4 w-4' aria-hidden />
					Edit plan
				</Link>
			</div>
			{toggle.dialog}
		</section>
	);
};

const PricesCard = ({ plan }: { plan: Plan }) => {
	const prices = [...plan.prices].sort((a, b) => a.durationMonths - b.durationMonths);
	return (
		<Card title='Price options' subtitle='What managers pay for each duration.'>
			{prices.length === 0 ? (
				<p className='text-sm text-subtle'>No price options. Edit the plan to add one.</p>
			) : (
				<ul className='flex flex-col gap-2'>
					{prices.map((price) => {
						const saving = savingsLabel(savingsVsMonthly(price, prices));
						return (
							<li
								key={price.durationMonths}
								className='flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3'>
								<div>
									<p className='text-sm font-semibold text-ink'>{durationText(price.durationMonths)}</p>
									<p className='text-xs text-subtle'>{monthlyLabel(price)}</p>
								</div>
								<div className='text-right'>
									<p className='text-sm font-bold tabular-nums text-ink'>{formatMoney(price.amount)}</p>
									{saving && (
										<p className={cn('text-xs font-medium', saving.startsWith('Save') ? 'text-success' : 'text-subtle')}>
											{saving}
										</p>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			)}
		</Card>
	);
};

const FeaturesCard = ({ plan }: { plan: Plan }) => (
	<Card
		title='Features'
		subtitle={`${plan.features.length} ${plan.features.length === 1 ? 'feature' : 'features'} unlocked by this plan.`}>
		{plan.features.length === 0 ? (
			<p className='text-sm text-subtle'>This plan doesn’t unlock any features yet. Edit the plan to choose some.</p>
		) : (
			<ul className='flex flex-col gap-3'>
				{plan.features.map((feature) => (
					<li key={feature.key} className='flex gap-2.5'>
						<Check className='mt-0.5 h-4 w-4 shrink-0 text-success' aria-hidden />
						<div>
							<p className='text-sm font-semibold text-ink'>{feature.title}</p>
							<p className='text-xs text-subtle'>{feature.description}</p>
						</div>
					</li>
				))}
			</ul>
		)}
	</Card>
);

const DetailsCard = ({ plan }: { plan: Plan }) => (
	<Card title='Details'>
		<dl>
			<DetailRow label='Sort order'>{plan.sortOrder}</DetailRow>
			<DetailRow label='Currency'>{plan.currency}</DetailRow>
			<DetailRow label='Created'>
				<span title={formatFullDate(plan.createdAt)}>{dateTime(plan.createdAt)}</span>
			</DetailRow>
			<DetailRow label='Last updated'>
				<RelativeDate value={plan.updatedAt} />
			</DetailRow>
			<DetailRow label='Plan ID'>
				<span className='font-mono text-xs'>{plan._id}</span>
			</DetailRow>
		</dl>
	</Card>
);

// Page

const PlanDetail = ({ planId }: { planId: string }) => {
	const [defaults] = useState(() => defaultDateRange());
	const { filters, setFilters, page, setPage, limit, setLimit } = useUrlFilters<{ from: string; to: string }>(defaults);
	const { from, to } = filters;

	const plans = useListPlansQuery();
	const plan = plans.data?.find((p) => p._id === planId);

	// Each block loads and fails on its own.
	const summary = useGetPaymentSummaryQuery({ planId, from, to });
	const recent = useListPaymentsQuery({ planId, from, to, limit: 5 });
	const subscribers = useListCommunityAccessQuery({ planId, page, limit });

	const days = useMemo(() => (summary.data ? fillDays(summary.data.byDay, from, to) : []), [summary.data, from, to]);
	const refetching = summary.isFetching && !summary.isLoading;

	const paymentsHref = (status?: PaymentStatus) =>
		`${PAYMENTS_HOME}?${new URLSearchParams({ planId, from, to, ...(status && { status }) })}`;

	if (plans.error) {
		return (
			<div className='flex flex-col gap-4'>
				<BackLink />
				<div className='rounded-[20px] bg-surface-raised ring-1 ring-black/[0.06]'>
					<QueryError error={plans.error} onRetry={plans.refetch} />
				</div>
			</div>
		);
	}

	if (plans.isLoading || !plans.data) {
		return (
			<div className='flex flex-col gap-4' aria-busy>
				<BackLink />
				<Skeleton className='h-32 w-full rounded-3xl' />
				<div className='grid gap-4 lg:grid-cols-3'>
					<Skeleton className='h-56 w-full rounded-3xl' />
					<Skeleton className='h-56 w-full rounded-3xl' />
					<Skeleton className='h-56 w-full rounded-3xl' />
				</div>
			</div>
		);
	}

	if (!plan) {
		return (
			<div className='flex flex-col gap-4'>
				<BackLink />
				<div className='rounded-[20px] bg-surface-raised ring-1 ring-black/[0.06]'>
					<TableMessage
						title='Plan not found'
						info='The link may be wrong, or the plan belongs to another environment.'
						action={
							<Link href={PLANS_HOME} className={secondaryButtonClass}>
								Back to plans
							</Link>
						}
					/>
				</div>
			</div>
		);
	}

	const subscriberColumns: Column<CommunityAccess>[] = [
		{
			key: 'community',
			header: 'Community',
			cell: (row) => (
				<span className='block max-w-[14rem] truncate font-semibold'>
					{row.communityName ?? <span className='font-normal text-subtle'>Unnamed community</span>}
				</span>
			),
		},
		{
			key: 'manager',
			header: 'Manager',
			cell: (row) =>
				row.manager ? (
					<div className='min-w-0'>
						<p className='max-w-[12rem] truncate capitalize'>{row.manager.name}</p>
						{row.manager.email && <p className='max-w-[12rem] truncate text-xs text-subtle'>{row.manager.email}</p>}
					</div>
				) : (
					<span className='text-subtle'>—</span>
				),
		},
		{ key: 'ends', header: 'Access ends', cell: (row) => <RelativeDate value={row.accessEndsAt} /> },
		{ key: 'days', header: 'Days left', align: 'right', cell: (row) => <DaysRemaining row={row} /> },
		{
			key: 'lastPayment',
			header: 'Last payment',
			cell: (row) =>
				row.lastPayment ? (
					<div>
						<Money amount={row.lastPayment.amount} className='font-semibold' />
						<p className='text-xs text-subtle'>{dateTime(row.lastPayment.paidAt)}</p>
					</div>
				) : (
					<span className='text-subtle'>Never paid</span>
				),
		},
		{
			key: 'payments',
			header: '',
			align: 'right',
			cell: (row) => (
				<Link
					href={communityPaymentsHref(row.communityId, row.communityName)}
					aria-label={`View payments for ${row.communityName ?? 'this community'}`}
					className={linkClass}>
					Payments
					<ArrowRight className='h-3.5 w-3.5' aria-hidden />
				</Link>
			),
		},
	];

	const paymentColumns: Column<Payment>[] = [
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
		{ key: 'duration', header: 'Duration', cell: (p) => durationText(p.durationMonths) },
		{ key: 'amount', header: 'Amount', align: 'right', cell: (p) => <Money amount={p.amount} className='font-semibold' /> },
		{ key: 'status', header: 'Status', cell: (p) => <StatusBadge kind='payment' status={p.status} /> },
	];

	const longerRange = (
		<button type='button' onClick={() => setFilters(presetRange('thisYear'))} className={secondaryButtonClass}>
			Show this year
		</button>
	);

	return (
		<div className='flex flex-col gap-4'>
			<BackLink />
			<PlanHeader plan={plan} />

			<div className='grid gap-4 lg:grid-cols-3 lg:items-start'>
				<PricesCard plan={plan} />
				<FeaturesCard plan={plan} />
				<DetailsCard plan={plan} />
			</div>

			{/* Sales for the selected range */}
			<div className='mt-2 flex flex-wrap items-center justify-between gap-3'>
				<div className='flex flex-wrap items-baseline gap-x-2'>
					<h2 className='text-xs font-semibold uppercase tracking-wide text-subtle'>Sales</h2>
					<span className='text-xs text-subtle'>For the selected dates</span>
				</div>
				<DateRangePicker value={{ from, to }} onChange={(range) => setFilters(range)} />
			</div>

			{summary.error ? (
				<div className='rounded-[20px] bg-surface-raised ring-1 ring-black/[0.06]'>
					<QueryError error={summary.error} onRetry={summary.refetch} />
				</div>
			) : (
				<>
					<div className={cn('grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4', refetching && 'opacity-60 transition-opacity')}>
						<CardLink href={paymentsHref('active')}>
							<StatCard
								label='Revenue'
								icon={<Wallet />}
								loading={summary.isLoading}
								value={<Money amount={summary.data?.revenue ?? 0} />}
								caption='From paid purchases'
							/>
						</CardLink>
						<CardLink href={paymentsHref('active')}>
							<StatCard
								label='Paid'
								icon={<CheckCircle2 />}
								loading={summary.isLoading}
								value={count(summary.data?.paidCount ?? 0)}
								caption='Purchases completed'
							/>
						</CardLink>
						<CardLink href={paymentsHref('pending')}>
							<StatCard
								label='Pending'
								icon={<Clock />}
								loading={summary.isLoading}
								value={count(summary.data?.pendingCount ?? 0)}
								caption='Started, not yet paid'
							/>
						</CardLink>
						<CardLink href={paymentsHref('failed')}>
							<StatCard
								label='Failed'
								icon={<XCircle />}
								loading={summary.isLoading}
								value={count(summary.data?.failedCount ?? 0)}
								caption='Declined or rejected'
							/>
						</CardLink>
					</div>

					<Card title='Revenue over time' subtitle='Paid purchases of this plan per day, Lagos time'>
						{summary.isLoading ? (
							<Skeleton className='h-[14rem] w-full' />
						) : !summary.data || summary.data.paidCount === 0 ? (
							<TableMessage
								title='No sales of this plan in this range'
								info={
									plan.isActive
										? 'Revenue shows here once managers buy this plan. Try a longer range.'
										: 'This plan is disabled, so no one can buy it. Try a longer range to see past sales.'
								}
								action={longerRange}
							/>
						) : (
							<div className={cn(refetching && 'opacity-60 transition-opacity')}>
								<RevenueOverTime points={days} byDay={summary.data.byDay} />
							</div>
						)}
					</Card>
				</>
			)}

			<Card
				title='Recent payments'
				subtitle='The latest 5 for the selected dates.'
				action={
					<Link href={paymentsHref()} className={linkClass}>
						All payments for this plan
						<ArrowRight className='h-3.5 w-3.5' aria-hidden />
					</Link>
				}>
				<DataTable
					caption={`Latest payments for ${plan.title}`}
					columns={paymentColumns}
					rows={recent.data?.data}
					rowKey={(p) => p._id}
					isLoading={recent.isLoading}
					isFetching={recent.isFetching}
					error={recent.error}
					onRetry={recent.refetch}
					skeletonRows={5}
					empty={{
						title: 'No payments for this plan in this range',
						info: 'Checkouts for this plan show here. Try a longer range.',
						action: longerRange,
					}}
				/>
			</Card>

			<Card
				title='Current subscribers'
				subtitle='Communities active on this plan right now, soonest to end first. Not limited to the dates above.'>
				<DataTable
					caption={`Communities currently active on ${plan.title}`}
					columns={subscriberColumns}
					rows={subscribers.data?.data}
					rowKey={(row) => row.communityId}
					isLoading={subscribers.isLoading}
					isFetching={subscribers.isFetching}
					error={subscribers.error}
					onRetry={subscribers.refetch}
					pagination={subscribers.data?.pagination}
					pageSize={limit}
					onPageChange={setPage}
					onPageSizeChange={setLimit}
					empty={{
						title: 'No communities are on this plan right now',
						info: plan.isActive
							? 'Communities appear here once they buy this plan and while their period lasts.'
							: 'This plan is disabled. Enable it so managers can buy it again.',
					}}
				/>
			</Card>
		</div>
	);
};

export default PlanDetail;
