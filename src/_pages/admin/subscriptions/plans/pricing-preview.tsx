'use client';

import { Check } from 'lucide-react';
import { useListPublicPlansQuery } from '@/features/subscriptions/subscriptionsApi';
import type { Plan } from '@/features/subscriptions/types';

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { QueryError, TableMessage } from '@/components/data-table';
import { formatMoney } from '@/components/formatters';
import { monthlyLabel, savingsLabel, savingsVsMonthly, sortPlans } from './helpers';

// globals.css hides lucide's X inside dialogs, so this close icon is inline SVG.
const CloseButton = () => (
	<DialogClose
		aria-label='Close preview'
		className='absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-white text-ink shadow-sm ring-1 ring-black/[0.06] transition-colors hover:bg-[#EFEFEF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30'>
		<svg width='16' height='16' viewBox='0 0 24 24' fill='none' aria-hidden>
			<path d='M18 6 6 18M6 6l12 12' stroke='currentColor' strokeWidth='2' strokeLinecap='round' />
		</svg>
	</DialogClose>
);

const PlanCard = ({ plan }: { plan: Plan }) => {
	const prices = [...plan.prices].sort((a, b) => a.durationMonths - b.durationMonths);
	return (
		<article className='flex flex-col gap-4 rounded-3xl bg-white p-5 ring-1 ring-black/[0.06]'>
			<header>
				<h3 className='text-lg font-bold text-ink'>{plan.title}</h3>
				{plan.description && <p className='mt-1 text-sm text-subtle'>{plan.description}</p>}
			</header>

			<ul className='flex flex-col gap-2' aria-label={`${plan.title} prices`}>
				{prices.map((price) => {
					const saving = savingsVsMonthly(price, prices);
					return (
						<li
							key={price.durationMonths}
							className='flex items-center justify-between gap-3 rounded-2xl bg-surface px-3.5 py-2.5'>
							<div>
								<p className='text-sm font-semibold text-ink'>
									{price.durationMonths} {price.durationMonths === 1 ? 'month' : 'months'}
								</p>
								{price.durationMonths > 1 && <p className='text-xs text-subtle'>{monthlyLabel(price)}</p>}
							</div>
							<div className='text-right'>
								<p className='text-sm font-bold tabular-nums text-ink'>{formatMoney(price.amount)}</p>
								{saving !== null && saving > 0 && (
									<p className='text-xs font-semibold text-success'>{savingsLabel(saving)}</p>
								)}
							</div>
						</li>
					);
				})}
			</ul>

			{plan.features.length > 0 && (
				<ul className='flex flex-col gap-2 border-t border-line pt-4' aria-label={`${plan.title} features`}>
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
		</article>
	);
};

/** The active plans as managers see them on the pricing page. */
const PricingPreview = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
	const { data, error, isLoading, refetch } = useListPublicPlansQuery(undefined, { skip: !open });
	const plans = data ? sortPlans(data) : undefined;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className='flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-5xl flex-col gap-0 overflow-hidden rounded-3xl bg-[#F7F7F7] p-0'>
				<CloseButton />
				<div className='border-b border-line bg-white px-6 py-5 pr-16'>
					<DialogTitle className='text-lg font-bold text-ink'>Pricing page preview</DialogTitle>
					<DialogDescription className='text-sm text-subtle'>
						What community managers see: active plans only, in sort order.
					</DialogDescription>
				</div>

				<div className='overflow-y-auto p-6'>
					{error ? (
						<QueryError error={error} onRetry={refetch} />
					) : isLoading || !plans ? (
						<div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3' aria-busy>
							{Array.from({ length: 3 }, (_, i) => (
								<div key={i} className='flex flex-col gap-3 rounded-3xl bg-white p-5 ring-1 ring-black/[0.06]'>
									<Skeleton className='h-6 w-32' />
									<Skeleton className='h-4 w-full' />
									<Skeleton className='h-12 w-full' />
									<Skeleton className='h-12 w-full' />
									<Skeleton className='h-4 w-3/4' />
									<Skeleton className='h-4 w-2/3' />
								</div>
							))}
						</div>
					) : plans.length === 0 ? (
						<TableMessage
							title='The pricing page is empty'
							info='No plan is active, so managers have nothing to buy. Enable a plan or create a new one.'
						/>
					) : (
						<div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
							{plans.map((plan) => (
								<PlanCard key={plan._id} plan={plan} />
							))}
						</div>
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
};

export default PricingPreview;
