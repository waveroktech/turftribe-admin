'use client';

import Link from 'next/link';
import { Receipt } from 'lucide-react';
import {
	useGetCommunityAccessSummaryQuery,
	useListCommunityAccessQuery,
	useListPlansQuery,
} from '@/features/subscriptions/subscriptionsApi';
import type { AccessStatus, CommunityAccess } from '@/features/subscriptions/types';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';

import DataTable, { RetryButton, type Column } from '@/components/data-table';
import ChoiceChips from '@/components/choice-chips';
import CopyButton from '@/components/copy-button';
import { Money, RelativeDate } from '@/components/formatters';
import { SearchBox, useDebouncedUrlSearch } from '@/components/search-box';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { apiErrorMessage } from '@/lib/notify';
import { count, shortDate } from '../../shared';
import { ACCESS_STATUS, StatusBadge, primaryButtonClass, secondaryButtonClass } from '../shared';
import { sortPlans } from '../plans/helpers';
import { communityPaymentsHref } from '../payments/helpers';

type Window = '3' | '7' | '14' | '30' | 'any';
type StatusChoice = AccessStatus | 'all';

const WINDOWS: { value: Window; label: string }[] = [
	{ value: '3', label: '3 days' },
	{ value: '7', label: '7 days' },
	{ value: '14', label: '14 days' },
	{ value: '30', label: '30 days' },
	{ value: 'any', label: 'Any time' },
];

const STATUSES: { value: StatusChoice; label: string }[] = [
	{ value: 'all', label: 'All' },
	{ value: 'trial', label: ACCESS_STATUS.trial.label },
	{ value: 'active', label: ACCESS_STATUS.active.label },
	{ value: 'expired', label: ACCESS_STATUS.expired.label },
];

type UrlFilters = { window: string; status?: string; planId?: string; search?: string };
const DEFAULTS: UrlFilters = { window: '7' };
const ALL_PLANS = 'all';

const isWindow = (value: unknown): value is Window => WINDOWS.some((w) => w.value === value);
const isStatus = (value: unknown): value is AccessStatus => value === 'trial' || value === 'active' || value === 'expired';

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

// Red under 3 days, amber under 8. The number is always shown as text too.
export const DaysRemaining = ({ row }: { row: CommunityAccess }) => {
	if (row.status === 'expired' && row.daysRemaining === 0)
		return <span className='font-semibold text-danger'>Expired</span>;
	const tone =
		row.daysRemaining < 3 ? 'font-semibold text-danger' : row.daysRemaining < 8 ? 'font-semibold text-[#8A5A00]' : 'text-ink';
	return <span className={tone}>{row.daysRemaining === 0 ? 'Ends today' : days(row.daysRemaining)}</span>;
};

const CountChip = ({ label, value, loading }: { label: string; value?: number; loading: boolean }) => (
	<li className='inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm ring-1 ring-black/[0.06]'>
		<span className='text-subtle'>{label}</span>
		{loading ? (
			<Skeleton className='h-4 w-6' />
		) : (
			<span className='font-bold tabular-nums text-ink'>{count(value ?? 0)}</span>
		)}
	</li>
);

const actionLinkClass =
	'inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30';

const ExpiringCommunities = () => {
	const { filters, setFilters, page, setPage, limit, setLimit, reset } = useUrlFilters<UrlFilters>(DEFAULTS);

	const status: AccessStatus | undefined = isStatus(filters.status) ? filters.status : undefined;
	// The API rejects a window with status=expired, so expired always means any time.
	const windowChoice: Window = status === 'expired' ? 'any' : isWindow(filters.window) ? filters.window : '7';
	const windowDays = windowChoice === 'any' ? undefined : Number(windowChoice);

	const [searchInput, setSearchInput] = useDebouncedUrlSearch(filters.search, (search) => setFilters({ search }));

	const access = useListCommunityAccessQuery({
		status,
		expiringWithinDays: windowDays,
		planId: filters.planId,
		search: filters.search,
		page,
		limit,
	});
	// Any time counts "expiring soon" over the backend's default window (7 days).
	const summary = useGetCommunityAccessSummaryQuery({ expiringWithinDays: windowDays });
	const plans = useListPlansQuery();

	const chooseWindow = (next: Window) =>
		setFilters({ window: next, ...(status === 'expired' && next !== 'any' && { status: undefined }) });

	const chooseStatus = (next: StatusChoice) =>
		setFilters({
			status: next === 'all' ? undefined : next,
			...(next === 'expired' && { window: 'any' }),
		});

	const clearAll = () => {
		setSearchInput('');
		reset();
	};

	const columns: Column<CommunityAccess>[] = [
		{
			key: 'community',
			header: 'Community',
			cell: (row) => (
				<p className='max-w-[14rem] truncate font-semibold'>
					{row.communityName ?? <span className='font-normal text-subtle'>Unnamed community</span>}
				</p>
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
		{ key: 'status', header: 'Status', cell: (row) => <StatusBadge kind='access' status={row.status} /> },
		{ key: 'plan', header: 'Plan', cell: (row) => row.plan ?? <span className='text-subtle'>—</span> },
		{
			key: 'ends',
			header: 'Access ends',
			cell: (row) => (
				<div>
					<p>{shortDate(row.accessEndsAt)}</p>
					<p className='text-xs text-subtle'>
						<RelativeDate value={row.accessEndsAt} />
					</p>
				</div>
			),
		},
		{ key: 'days', header: 'Days left', align: 'right', cell: (row) => <DaysRemaining row={row} /> },
		{
			key: 'lastPayment',
			header: 'Last payment',
			cell: (row) =>
				row.lastPayment ? (
					<div>
						<Money amount={row.lastPayment.amount} className='font-semibold' />
						<p className='max-w-[14rem] truncate text-xs text-subtle'>
							{row.lastPayment.planTitle} · {shortDate(row.lastPayment.paidAt)}
						</p>
					</div>
				) : (
					<span className='text-subtle'>Never paid</span>
				),
		},
		{
			key: 'actions',
			header: 'Actions',
			cell: (row) => (
				<div className='flex items-center gap-1.5'>
					{row.manager?.email && <CopyButton value={row.manager.email} label='Manager email' />}
					<Link
						href={communityPaymentsHref(row.communityId, row.communityName)}
						className={actionLinkClass}
						aria-label={`View payments for ${row.communityName ?? 'this community'}`}>
						<Receipt className='h-3.5 w-3.5' aria-hidden />
						View payments
					</Link>
				</div>
			),
		},
	];

	const empty = (() => {
		if (filters.search || filters.planId)
			return {
				title: 'No communities match these filters',
				info: 'Try another name or plan, or a longer window.',
				action: (
					<button type='button' onClick={clearAll} className={secondaryButtonClass}>
						Clear filters
					</button>
				),
			};
		if (status === 'expired')
			return {
				title: 'No communities have lost access',
				info: 'Communities show here once their trial or subscription runs out.',
			};
		if (windowDays)
			return {
				title: `No communities expire in the next ${days(windowDays)}.`,
				info: status ? `No ${ACCESS_STATUS[status].label.toLowerCase()} access ends in this window.` : 'Nothing to follow up on right now.',
				action:
					windowDays < 30 ? (
						<button type='button' onClick={() => chooseWindow('30')} className={primaryButtonClass}>
							Check the next 30 days
						</button>
					) : (
						<button type='button' onClick={() => chooseWindow('any')} className={secondaryButtonClass}>
							Show any time
						</button>
					),
			};
		return {
			title: status ? `No communities on ${ACCESS_STATUS[status].label.toLowerCase()}` : 'No communities have started a trial yet',
			info: 'A community’s trial starts the first time its manager uses a paid feature.',
		};
	})();

	const sortedPlans = plans.data ? sortPlans(plans.data) : [];

	return (
		<div className='flex flex-col gap-4'>
			{/* Quick filters */}
			<div className='flex flex-col gap-3 rounded-3xl bg-white p-4 ring-1 ring-black/[0.06]'>
				<div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
					<span className='w-24 text-xs font-semibold uppercase tracking-wide text-subtle'>Expiring in</span>
					<ChoiceChips label='Expiring within' value={windowChoice} options={WINDOWS} onChange={chooseWindow} />
				</div>
				<div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
					<span className='w-24 text-xs font-semibold uppercase tracking-wide text-subtle'>Status</span>
					<ChoiceChips label='Access status' value={status ?? 'all'} options={STATUSES} onChange={chooseStatus} />
				</div>
				{status === 'expired' && (
					<p className='text-xs text-subtle'>Expired communities aren’t limited to a window. They’re listed most recently lapsed first.</p>
				)}
				<div className='flex flex-wrap items-center gap-2 md:gap-3'>
					<Select
						value={filters.planId ?? ALL_PLANS}
						onValueChange={(value) => setFilters({ planId: value === ALL_PLANS ? undefined : value })}
						disabled={plans.isLoading}>
						<SelectTrigger
							aria-label='Plan'
							className='h-11 w-auto min-w-[9.5rem] max-w-[16rem] rounded-full border-line bg-white px-4 text-sm'>
							<SelectValue placeholder={plans.isLoading ? 'Loading plans…' : 'All plans'} />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL_PLANS}>All plans</SelectItem>
							{sortedPlans.map((plan) => (
								<SelectItem key={plan._id} value={plan._id}>
									Active on {plan.title}
									{!plan.isActive && ' (disabled)'}
								</SelectItem>
							))}
							{filters.planId && plans.data && !plans.data.some((p) => p._id === filters.planId) && (
								<SelectItem value={filters.planId}>Unknown plan</SelectItem>
							)}
						</SelectContent>
					</Select>
					<SearchBox
						value={searchInput}
						onChange={setSearchInput}
						label='Search communities'
						placeholder='Community name'
					/>
				</div>
			</div>

			{/* Counts */}
			{summary.error ? (
				<div className='flex flex-wrap items-center gap-3 rounded-2xl bg-danger/10 px-4 py-2.5 text-sm text-danger'>
					<span>Couldn’t load the counts. {apiErrorMessage(summary.error)}</span>
					<RetryButton onRetry={summary.refetch} />
				</div>
			) : (
				<ul
					aria-label='Community access counts'
					aria-busy={summary.isLoading || undefined}
					className={cn('flex flex-wrap gap-2 transition-opacity', summary.isFetching && !summary.isLoading && 'opacity-60')}>
					<CountChip label='On trial' value={summary.data?.trial} loading={summary.isLoading} />
					<CountChip label='Active' value={summary.data?.active} loading={summary.isLoading} />
					<CountChip label='Expired' value={summary.data?.expired} loading={summary.isLoading} />
					<CountChip
						label={`Expiring in ${days(summary.data?.expiringWithinDays ?? windowDays ?? 7)}`}
						value={summary.data?.expiringSoon}
						loading={summary.isLoading}
					/>
				</ul>
			)}

			{/* Table; order comes from the server */}
			<DataTable
				caption={
					status === 'expired'
						? 'Communities whose access has expired, most recently lapsed first'
						: 'Community access, soonest to end first'
				}
				columns={columns}
				rows={access.data?.data}
				rowKey={(row) => row.communityId}
				isLoading={access.isLoading}
				isFetching={access.isFetching}
				error={access.error}
				onRetry={access.refetch}
				pagination={access.data?.pagination}
				pageSize={limit}
				onPageChange={setPage}
				onPageSizeChange={setLimit}
				empty={empty}
			/>

			<p className='text-xs text-subtle'>
				Communities whose manager hasn’t used a paid feature yet haven’t started a trial, so they aren’t listed.
			</p>
		</div>
	);
};

export default ExpiringCommunities;
