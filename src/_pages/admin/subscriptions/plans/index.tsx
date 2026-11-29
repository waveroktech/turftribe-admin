'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as Popover from '@radix-ui/react-popover';
import { Eye, MoreHorizontal, Pencil, Plus } from 'lucide-react';
import { useListPlansQuery } from '@/features/subscriptions/subscriptionsApi';
import type { Plan } from '@/features/subscriptions/types';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { cn } from '@/lib/utils';

import DataTable, { type Column } from '@/components/data-table';
import { RelativeDate } from '@/components/formatters';
import { Switch } from '@/components/ui/switch';
import { StatusBadge, primaryButtonClass, secondaryButtonClass } from '../shared';
import { NEW_PLAN_HREF, editPlanHref, planHref, priceOptionsLabel, sortPlans } from './helpers';
import PricingPreview from './pricing-preview';
import { usePlanToggle } from './use-plan-toggle';

type StatusFilter = 'all' | 'active' | 'disabled';

const FILTERS: { value: StatusFilter; label: string }[] = [
	{ value: 'all', label: 'All' },
	{ value: 'active', label: 'Active' },
	{ value: 'disabled', label: 'Disabled' },
];

// Keeps clicks and Enter/Space on a control inside a row from opening the row.
const StopRow = ({ children }: { children: React.ReactNode }) => (
	<div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className='inline-flex items-center'>
		{children}
	</div>
);

const menuItemClass =
	'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink outline-none transition-colors hover:bg-surface focus-visible:bg-surface';

const PlanMenu = ({ plan }: { plan: Plan }) => (
	<Popover.Root>
		<Popover.Trigger
			aria-label={`Actions for ${plan.title}`}
			className='grid h-9 w-9 place-items-center rounded-full text-subtle transition-colors hover:bg-black/[0.05] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30'>
			<MoreHorizontal className='h-4 w-4' />
		</Popover.Trigger>
		<Popover.Portal>
			<Popover.Content
				align='end'
				sideOffset={4}
				className='z-50 min-w-[10rem] rounded-xl bg-white p-1 shadow-lg ring-1 ring-black/[0.08]'>
				<nav aria-label={`${plan.title} actions`} className='flex flex-col'>
					<Link href={planHref(plan._id)} className={menuItemClass}>
						<Eye className='h-4 w-4' />
						View details
					</Link>
					<Link href={editPlanHref(plan._id)} className={menuItemClass}>
						<Pencil className='h-4 w-4' />
						Edit
					</Link>
				</nav>
			</Popover.Content>
		</Popover.Portal>
	</Popover.Root>
);

const PlansList = () => {
	const router = useRouter();
	const { filters, setFilters } = useUrlFilters<{ status: StatusFilter }>({ status: 'all' });
	const status: StatusFilter = FILTERS.some((f) => f.value === filters.status) ? filters.status : 'all';

	const { data, error, isLoading, isFetching, refetch } = useListPlansQuery();
	const toggle = usePlanToggle();
	const [previewOpen, setPreviewOpen] = useState(false);

	const plans = data ? sortPlans(data) : undefined;
	const counts = {
		all: plans?.length ?? 0,
		active: plans?.filter((p) => p.isActive).length ?? 0,
		disabled: plans?.filter((p) => !p.isActive).length ?? 0,
	};
	const rows = plans?.filter((p) => (status === 'all' ? true : status === 'active' ? p.isActive : !p.isActive));

	const columns: Column<Plan>[] = [
		{
			key: 'plan',
			header: 'Plan',
			cell: (plan) => (
				<div className='min-w-0'>
					<p className='max-w-[16rem] truncate font-semibold'>{plan.title}</p>
					<p className='font-mono text-xs text-subtle'>{plan.code}</p>
				</div>
			),
		},
		{
			key: 'status',
			header: 'Status',
			cell: (plan) => <StatusBadge kind='plan' status={plan.isActive ? 'active' : 'disabled'} />,
		},
		{
			key: 'prices',
			header: 'Price options',
			cell: (plan) => <span className='text-sm tabular-nums'>{priceOptionsLabel(plan.prices)}</span>,
		},
		{
			key: 'features',
			header: 'Features',
			align: 'right',
			cell: (plan) => plan.features.length,
		},
		{ key: 'sort', header: 'Sort', align: 'right', cell: (plan) => plan.sortOrder },
		{ key: 'updated', header: 'Updated', cell: (plan) => <RelativeDate value={plan.updatedAt} /> },
		{
			key: 'active',
			header: 'Enabled',
			cell: (plan) => (
				<StopRow>
					<Switch
						checked={plan.isActive}
						disabled={toggle.isToggling(plan._id)}
						onCheckedChange={(checked) => toggle.request(plan, checked)}
						aria-label={`${plan.isActive ? 'Disable' : 'Enable'} ${plan.title}`}
					/>
				</StopRow>
			),
		},
		{
			key: 'menu',
			header: '',
			align: 'right',
			cell: (plan) => (
				<StopRow>
					<PlanMenu plan={plan} />
				</StopRow>
			),
		},
	];

	const noPlansAtAll = !!plans && plans.length === 0;

	return (
		<div className='flex flex-col gap-4'>
			<div className='flex flex-wrap items-center gap-3'>
				<div role='group' aria-label='Filter plans by status' className='flex flex-wrap gap-2'>
					{FILTERS.map((filter) => (
						<button
							key={filter.value}
							type='button'
							aria-pressed={status === filter.value}
							onClick={() => setFilters({ status: filter.value })}
							className={cn(
								'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30',
								status === filter.value
									? 'border-ink bg-ink text-white'
									: 'border-line bg-white text-ink hover:border-ink'
							)}>
							{filter.label}
							{plans && (
								<span className={cn('text-xs', status === filter.value ? 'text-white/70' : 'text-subtle')}>
									{counts[filter.value]}
								</span>
							)}
						</button>
					))}
				</div>

				<div className='ml-auto flex flex-wrap gap-2'>
					<button type='button' onClick={() => setPreviewOpen(true)} className={secondaryButtonClass}>
						<Eye className='h-4 w-4' />
						Preview pricing page
					</button>
					<Link href={NEW_PLAN_HREF} className={primaryButtonClass}>
						<Plus className='h-4 w-4' />
						New plan
					</Link>
				</div>
			</div>

			<DataTable
				caption='Subscription plans, sorted by sort order'
				columns={columns}
				rows={rows}
				rowKey={(plan) => plan._id}
				isLoading={isLoading}
				isFetching={isFetching}
				error={error}
				onRetry={refetch}
				onRowClick={(plan) => router.push(planHref(plan._id))}
				empty={
					noPlansAtAll
						? {
								title: 'No plans yet',
								info: 'Create a plan so community managers have something to buy.',
								action: (
									<Link href={NEW_PLAN_HREF} className={primaryButtonClass}>
										<Plus className='h-4 w-4' />
										New plan
									</Link>
								),
							}
						: {
								title: `No ${status} plans`,
								info:
									status === 'active'
										? 'No plan is on sale right now. Enable a plan to show it on the pricing page.'
										: 'Every plan is enabled.',
								action: (
									<button type='button' onClick={() => setFilters({ status: 'all' })} className={secondaryButtonClass}>
										Show all plans
									</button>
								),
							}
				}
			/>

			{toggle.dialog}

			<PricingPreview open={previewOpen} onOpenChange={setPreviewOpen} />
		</div>
	);
};

export default PlansList;
