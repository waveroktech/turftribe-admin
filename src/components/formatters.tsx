'use client';

import { format, formatDistanceToNowStrict } from 'date-fns';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { naira } from '@/_pages/manager/payment-collection/ledger';
import { cn } from '@/lib/utils';

/** Whole Naira, e.g. ₦15,000. */
export const formatMoney = naira;

export const Money = ({ amount, className }: { amount: number | null | undefined; className?: string }) => (
	<span className={cn('tabular-nums', className)}>{amount === null || amount === undefined ? '—' : naira(amount)}</span>
);

/** Full date and time in the admin's local time zone. */
export const formatFullDate = (iso: string) => format(new Date(iso), 'EEE d MMM yyyy, HH:mm');

/** "in 5 days" or "3 days ago", relative to now. */
export const formatRelative = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true });

/**
 * A relative date ("in 5 days", "3 days ago") with the full local date in a
 * tooltip. The trigger is focusable so keyboard users can read the tooltip.
 */
export const RelativeDate = ({ value, className }: { value: string | null | undefined; className?: string }) => {
	if (!value || Number.isNaN(new Date(value).getTime())) return <span className='text-subtle'>—</span>;

	const full = formatFullDate(value);
	return (
		<TooltipProvider delayDuration={200}>
			<Tooltip>
				<TooltipTrigger asChild>
					<time
						dateTime={value}
						tabIndex={0}
						aria-label={`${formatRelative(value)}, ${full}`}
						className={cn(
							'cursor-default whitespace-nowrap underline decoration-dotted decoration-subtle/50 underline-offset-4 outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-ink/30',
							className
						)}>
						{formatRelative(value)}
					</time>
				</TooltipTrigger>
				<TooltipContent className='bg-ink text-white'>{full}</TooltipContent>
			</Tooltip>
		</TooltipProvider>
	);
};
