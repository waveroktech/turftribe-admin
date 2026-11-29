'use client';

import { useId, useState } from 'react';
import { endOfMonth, format, startOfMonth, startOfYear, subDays, subMonths } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

/** Bare YYYY-MM-DD dates, both ends inclusive. */
export type DateRange = { from: string; to: string };

export type DateRangePreset = 'today' | 'last7' | 'last30' | 'thisMonth' | 'lastMonth' | 'thisYear';

const ymd = (date: Date) => format(date, 'yyyy-MM-dd');

// Dates are the admin's own calendar days, sent as picked. The backend reads
// each one as a full day in Lagos time, so nothing is converted here.
const PRESETS: { value: DateRangePreset; label: string; range: (today: Date) => DateRange }[] = [
	{ value: 'today', label: 'Today', range: (t) => ({ from: ymd(t), to: ymd(t) }) },
	{ value: 'last7', label: 'Last 7 days', range: (t) => ({ from: ymd(subDays(t, 6)), to: ymd(t) }) },
	{ value: 'last30', label: 'Last 30 days', range: (t) => ({ from: ymd(subDays(t, 29)), to: ymd(t) }) },
	{ value: 'thisMonth', label: 'This month', range: (t) => ({ from: ymd(startOfMonth(t)), to: ymd(t) }) },
	{
		value: 'lastMonth',
		label: 'Last month',
		range: (t) => {
			const last = subMonths(t, 1);
			return { from: ymd(startOfMonth(last)), to: ymd(endOfMonth(last)) };
		},
	},
	{ value: 'thisYear', label: 'This year', range: (t) => ({ from: ymd(startOfYear(t)), to: ymd(t) }) },
];

const CUSTOM = 'custom';

export const presetRange = (preset: DateRangePreset, today = new Date()) =>
	PRESETS.find((p) => p.value === preset)!.range(today);

/** The default range for every date filter: the last 30 days. */
export const defaultDateRange = () => presetRange('last30');

const matchPreset = (value: DateRange, today = new Date()) =>
	PRESETS.find((p) => {
		const range = p.range(today);
		return range.from === value.from && range.to === value.to;
	})?.value;

const dateInputClass =
	'h-11 rounded-full border border-line bg-white px-4 text-sm text-ink outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-ink/20';

/**
 * Preset ranges (Today … This year) plus Custom, which shows two date inputs.
 * Controlled: pass the current range and get the next one back.
 */
const DateRangePicker = ({
	value,
	onChange,
	label = 'Date range',
	className,
}: {
	value: DateRange;
	onChange: (range: DateRange) => void;
	label?: string;
	className?: string;
}) => {
	const id = useId();
	const matched = matchPreset(value);
	// Custom stays open after picking dates that happen to match a preset.
	const [customOpen, setCustomOpen] = useState(!matched);
	const selected = customOpen || !matched ? CUSTOM : matched;

	const choose = (next: string) => {
		if (next === CUSTOM) {
			setCustomOpen(true);
			return;
		}
		setCustomOpen(false);
		onChange(presetRange(next as DateRangePreset));
	};

	return (
		<div className={cn('flex flex-wrap items-center gap-2', className)}>
			<Select value={selected} onValueChange={choose}>
				<SelectTrigger
					aria-label={label}
					className='h-11 w-auto min-w-[9.5rem] rounded-full border-line bg-white px-4 text-sm'>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{PRESETS.map((preset) => (
						<SelectItem key={preset.value} value={preset.value}>
							{preset.label}
						</SelectItem>
					))}
					<SelectItem value={CUSTOM}>Custom</SelectItem>
				</SelectContent>
			</Select>

			{selected === CUSTOM && (
				<div className='flex items-center gap-2'>
					<label htmlFor={`${id}-from`} className='sr-only'>
						From date
					</label>
					<input
						id={`${id}-from`}
						type='date'
						value={value.from}
						max={value.to || undefined}
						onChange={(e) => e.target.value && onChange({ from: e.target.value, to: value.to })}
						className={dateInputClass}
					/>
					<span aria-hidden className='text-xs text-subtle'>
						to
					</span>
					<label htmlFor={`${id}-to`} className='sr-only'>
						To date
					</label>
					<input
						id={`${id}-to`}
						type='date'
						value={value.to}
						min={value.from || undefined}
						onChange={(e) => e.target.value && onChange({ from: value.from, to: e.target.value })}
						className={dateInputClass}
					/>
				</div>
			)}
		</div>
	);
};

export default DateRangePicker;
