'use client';

import { cn } from '@/lib/utils';

/**
 * A row of toggle buttons where exactly one is on. Each is a native button
 * with aria-pressed, so Tab and Enter/Space work without extra wiring.
 */
function ChoiceChips<T extends string>({
	label,
	value,
	options,
	onChange,
	className,
}: {
	/** Names the group for screen readers. */
	label: string;
	value: T;
	options: { value: T; label: string }[];
	onChange: (value: T) => void;
	className?: string;
}) {
	return (
		<div role='group' aria-label={label} className={cn('flex flex-wrap gap-1.5', className)}>
			{options.map((option) => {
				const active = option.value === value;
				return (
					<button
						key={option.value}
						type='button'
						aria-pressed={active}
						onClick={() => !active && onChange(option.value)}
						className={cn(
							'inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30',
							active ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-ink'
						)}>
						{option.label}
					</button>
				);
			})}
		</div>
	);
}

export default ChoiceChips;
