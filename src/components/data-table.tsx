'use client';

import { useId } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw, ShieldOff } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Column } from '@/_pages/manager/payment-collection/record-table';
import { PAGE_SIZES, type PageSize } from '@/hooks/useUrlFilters';
import { apiErrorMessage, isForbidden } from '@/lib/notify';
import { cn } from '@/lib/utils';

export type { Column };

export type TablePagination = {
	total: number;
	currentPage: number;
	totalPages: number;
	perPage: number;
};

type DataTableProps<T> = {
	columns: Column<T>[];
	rows: T[] | undefined;
	rowKey: (row: T) => string;
	/** Read by screen readers; describe what the rows are. */
	caption: string;

	/** First load: shows skeleton rows. */
	isLoading?: boolean;
	/** Refetching with rows already on screen: dims them. */
	isFetching?: boolean;
	error?: unknown;
	onRetry?: () => void;

	/** Shown when there are no rows. Give a clear next step. */
	empty: { title: string; info: string; action?: React.ReactNode };

	/** Server-side pagination. Omit for unpaginated lists. */
	pagination?: TablePagination;
	pageSize?: PageSize;
	onPageChange?: (page: number) => void;
	onPageSizeChange?: (size: PageSize) => void;

	/** Makes each row open something (mouse, Enter or Space). */
	onRowClick?: (row: T) => void;
	/** Skeleton rows on first load. Defaults to the page size, capped at 10. */
	skeletonRows?: number;
};

const Shell = ({ children, className }: { children: React.ReactNode; className?: string }) => (
	<div className={cn('rounded-[20px] bg-surface-raised ring-1 ring-black/[0.06]', className)}>{children}</div>
);

export const TableMessage = ({
	icon,
	title,
	info,
	action,
}: {
	icon?: React.ReactNode;
	title: string;
	info: string;
	action?: React.ReactNode;
}) => (
	<div className='flex flex-col items-center justify-center gap-2 px-6 py-12 text-center'>
		{icon && (
			<span className='grid h-11 w-11 place-items-center rounded-2xl bg-brand-soft text-ink [&_svg]:h-5 [&_svg]:w-5'>
				{icon}
			</span>
		)}
		<p className='mt-1 text-sm font-bold text-ink'>{title}</p>
		<p className='max-w-sm text-xs text-subtle'>{info}</p>
		{action && <div className='mt-2'>{action}</div>}
	</div>
);

export const RetryButton = ({ onRetry }: { onRetry: () => void }) => (
	<button
		type='button'
		onClick={onRetry}
		className='inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 focus-visible:ring-offset-2'>
		<RefreshCw className='h-3.5 w-3.5' />
		Retry
	</button>
);

/** Error state for any list or chart: the backend's message and a Retry. */
export const QueryError = ({ error, onRetry }: { error: unknown; onRetry?: () => void }) =>
	isForbidden(error) ? (
		<TableMessage
			icon={<ShieldOff />}
			title='You don’t have access to this'
			info='Your account isn’t allowed to view this data.'
		/>
	) : (
		<TableMessage
			icon={<AlertTriangle />}
			title='Couldn’t load this'
			info={apiErrorMessage(error)}
			action={onRetry && <RetryButton onRetry={onRetry} />}
		/>
	);

const rowHandlers = <T,>(row: T, onRowClick?: (row: T) => void) =>
	onRowClick
		? {
				tabIndex: 0,
				onClick: () => onRowClick(row),
				onKeyDown: (event: React.KeyboardEvent) => {
					if (event.key === 'Enter' || event.key === ' ') {
						event.preventDefault();
						onRowClick(row);
					}
				},
			}
		: {};

const pagerButtonClass =
	'grid h-9 w-9 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30';

const Pager = ({
	pagination,
	pageSize,
	onPageChange,
	onPageSizeChange,
	disabled,
}: {
	pagination: TablePagination;
	pageSize?: PageSize;
	onPageChange?: (page: number) => void;
	onPageSizeChange?: (size: PageSize) => void;
	disabled?: boolean;
}) => {
	const id = useId();
	const { total, currentPage, totalPages, perPage } = pagination;
	const first = total === 0 ? 0 : (currentPage - 1) * perPage + 1;
	const last = Math.min(currentPage * perPage, total);

	return (
		<div className='flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-subtle'>
			<p aria-live='polite'>
				<span className='font-semibold text-ink'>
					{first.toLocaleString('en-NG')}–{last.toLocaleString('en-NG')}
				</span>{' '}
				of <span className='font-semibold text-ink'>{total.toLocaleString('en-NG')}</span>
			</p>

			<div className='flex items-center gap-3'>
				{onPageSizeChange && (
					<div className='flex items-center gap-2'>
						<label id={`${id}-size`} className='text-xs'>
							Rows per page
						</label>
						<Select
							value={String(pageSize ?? perPage)}
							onValueChange={(value) => onPageSizeChange(Number(value) as PageSize)}>
							<SelectTrigger
								aria-labelledby={`${id}-size`}
								className='h-9 w-[4.5rem] rounded-full border-line bg-white px-3 text-sm'>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{PAGE_SIZES.map((size) => (
									<SelectItem key={size} value={String(size)}>
										{size}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
				)}

				<div className='flex items-center gap-1.5'>
					<button
						type='button'
						aria-label='Previous page'
						className={pagerButtonClass}
						disabled={disabled || currentPage <= 1}
						onClick={() => onPageChange?.(currentPage - 1)}>
						<ChevronLeft className='h-4 w-4' />
					</button>
					<span className='min-w-[5.5rem] text-center text-xs'>
						Page {currentPage} of {Math.max(totalPages, 1)}
					</span>
					<button
						type='button'
						aria-label='Next page'
						className={pagerButtonClass}
						disabled={disabled || currentPage >= totalPages}
						onClick={() => onPageChange?.(currentPage + 1)}>
						<ChevronRight className='h-4 w-4' />
					</button>
				</div>
			</div>
		</div>
	);
};

/**
 * A table backed by a paginated endpoint: skeleton rows on first load, an
 * empty state, an error state with Retry, and a 25/50/100 page-size pager.
 * Scrolls sideways when the columns don't fit.
 */
function DataTable<T>({
	columns,
	rows,
	rowKey,
	caption,
	isLoading,
	isFetching,
	error,
	onRetry,
	empty,
	pagination,
	pageSize,
	onPageChange,
	onPageSizeChange,
	onRowClick,
	skeletonRows,
}: DataTableProps<T>) {
	if (error) {
		return (
			<Shell>
				<QueryError error={error} onRetry={onRetry} />
			</Shell>
		);
	}

	if (!isLoading && rows && rows.length === 0) {
		return (
			<Shell>
				<TableMessage title={empty.title} info={empty.info} action={empty.action} />
			</Shell>
		);
	}

	const skeletonCount = skeletonRows ?? Math.min(pageSize ?? 10, 10);

	return (
		<Shell className='overflow-hidden'>
			<div className='overflow-x-auto' tabIndex={0} role='region' aria-label={caption}>
				<table
					aria-busy={isLoading || isFetching || undefined}
					className={cn(
						'w-full min-w-[44rem] border-collapse text-sm transition-opacity',
						isFetching && !isLoading && 'opacity-60'
					)}>
					<caption className='sr-only'>{caption}</caption>
					<thead>
						<tr className='border-b border-line bg-surface/60'>
							{columns.map((column) => (
								<th
									key={column.key}
									scope='col'
									className={cn(
										'whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-subtle',
										column.align === 'right' ? 'text-right' : 'text-left'
									)}>
									{column.header}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{isLoading || !rows
							? Array.from({ length: skeletonCount }, (_, i) => (
									<tr key={i} className='border-b border-line/60 last:border-b-0'>
										{columns.map((column) => (
											<td key={column.key} className='px-4 py-3.5'>
												<Skeleton className={cn('h-4', column.align === 'right' ? 'ml-auto w-16' : 'w-24')} />
											</td>
										))}
									</tr>
								))
							: rows.map((row) => (
									<tr
										key={rowKey(row)}
										{...rowHandlers(row, onRowClick)}
										className={cn(
											'border-b border-line/60 transition-colors last:border-b-0 hover:bg-surface/60',
											onRowClick && 'cursor-pointer outline-none focus-visible:bg-surface/60'
										)}>
										{columns.map((column) => (
											<td
												key={column.key}
												className={cn(
													'whitespace-nowrap px-4 py-3 text-ink',
													column.align === 'right' && 'text-right tabular-nums',
													column.className
												)}>
												{column.cell(row)}
											</td>
										))}
									</tr>
								))}
					</tbody>
				</table>
			</div>

			{pagination && !isLoading && (
				<Pager
					pagination={pagination}
					pageSize={pageSize}
					onPageChange={onPageChange}
					onPageSizeChange={onPageSizeChange}
					disabled={isFetching}
				/>
			)}
		</Shell>
	);
}

export default DataTable;
