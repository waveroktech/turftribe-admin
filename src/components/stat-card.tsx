import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/** A single figure with a label. Shows a skeleton in place of the value while loading. */
const StatCard = ({
	label,
	value,
	caption,
	icon,
	loading,
	className,
}: {
	label: string;
	value: React.ReactNode;
	caption?: React.ReactNode;
	icon?: React.ReactNode;
	loading?: boolean;
	className?: string;
}) => (
	<section
		aria-busy={loading || undefined}
		className={cn(
			'flex min-w-0 flex-col gap-3 rounded-3xl border border-black/[0.06] bg-surface-raised p-4 shadow-card',
			className
		)}>
		<div className='flex items-center gap-2.5'>
			{icon && (
				<span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-ink [&_svg]:h-4 [&_svg]:w-4'>
					{icon}
				</span>
			)}
			<h2 className='truncate text-sm font-semibold text-subtle'>{label}</h2>
		</div>
		{loading ? (
			<Skeleton className='h-7 w-28' />
		) : (
			<p className='truncate text-2xl font-bold leading-none tracking-tight tabular-nums text-ink'>{value}</p>
		)}
		{caption !== undefined && <p className='text-xs text-subtle'>{loading ? ' ' : caption}</p>}
	</section>
);

export default StatCard;
