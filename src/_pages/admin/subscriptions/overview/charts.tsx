'use client';

import { useId } from 'react';
import { eachDayOfInterval, format, isValid, parseISO } from 'date-fns';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import * as RechartsPrimitive from 'recharts';
import type { PaymentSummary } from '@/features/subscriptions/types';
import { ChartConfig, ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { formatMoney } from '@/components/formatters';
import { compactNaira, count } from '../../shared';

// The admin dashboard's series green. One series per chart, so no legend:
// the block title names it. It sits at 2.8:1 on white, under the 3:1 target,
// so values also appear as text (bar labels, and a table under the line).
export const SERIES_COLOR = '#7FA81F';

export type DayPoint = { date: string; label: string; revenue: number; paidCount: number };

/**
 * One point per day from `from` to `to`, inclusive. byDay leaves out days
 * without sales; those become 0 so the line has no gaps. Dates are compared
 * as bare YYYY-MM-DD strings: both the range and byDay are Lagos calendar days.
 */
export const fillDays = (byDay: PaymentSummary['byDay'], from: string, to: string): DayPoint[] => {
	const start = parseISO(from);
	const end = parseISO(to);
	if (!isValid(start) || !isValid(end) || start > end) return [];
	const byDate = new Map(byDay.map((d) => [d.date, d]));
	return eachDayOfInterval({ start, end }).map((day) => {
		const date = format(day, 'yyyy-MM-dd');
		const hit = byDate.get(date);
		return { date, label: format(day, 'd MMM'), revenue: hit?.revenue ?? 0, paidCount: hit?.paidCount ?? 0 };
	});
};

const DayTooltip = ({ active, payload }: React.ComponentProps<typeof RechartsPrimitive.Tooltip>) => {
	if (!active || !payload?.length) return null;
	const point = payload[0].payload as DayPoint;
	return (
		<div className='min-w-[10rem] rounded-xl bg-ink px-3 py-2 shadow-lg'>
			<p className='text-[11px] font-medium text-white/60'>{format(parseISO(point.date), 'EEE d MMM yyyy')}</p>
			<p className='mt-1 flex justify-between gap-4 text-sm font-bold text-brand'>
				<span>Revenue</span>
				<span className='tabular-nums'>{formatMoney(point.revenue)}</span>
			</p>
			<p className='flex justify-between gap-4 text-xs text-white/70'>
				<span>Paid</span>
				<span className='tabular-nums'>{count(point.paidCount)}</span>
			</p>
		</div>
	);
};

export const RevenueOverTime = ({ points, byDay }: { points: DayPoint[]; byDay: PaymentSummary['byDay'] }) => {
	const gradientId = `sub-revenue-${useId().replace(/:/g, '')}`;
	const config = { revenue: { label: 'Revenue', color: SERIES_COLOR } } satisfies ChartConfig;

	return (
		<div className='flex flex-col gap-3'>
			<ChartContainer config={config} className='aspect-auto h-[14rem] w-full'>
				<AreaChart data={points} margin={{ left: 4, right: 12, top: 8, bottom: 0 }}>
					<defs>
						<linearGradient id={gradientId} x1='0' y1='0' x2='0' y2='1'>
							<stop offset='0%' stopColor={SERIES_COLOR} stopOpacity={0.22} />
							<stop offset='100%' stopColor={SERIES_COLOR} stopOpacity={0} />
						</linearGradient>
					</defs>
					<CartesianGrid vertical={false} strokeDasharray='4 4' />
					<XAxis
						dataKey='label'
						tickLine={false}
						axisLine={false}
						tickMargin={8}
						fontSize={11}
						minTickGap={24}
						interval='preserveStartEnd'
					/>
					<YAxis
						tickLine={false}
						axisLine={false}
						width={64}
						fontSize={11}
						tickFormatter={(value: number) => compactNaira.format(value)}
					/>
					<ChartTooltip cursor={{ stroke: '#0C0C0C', strokeDasharray: '4 4' }} content={<DayTooltip />} />
					<Area
						dataKey='revenue'
						type='linear'
						stroke={SERIES_COLOR}
						strokeWidth={2}
						fill={`url(#${gradientId})`}
						isAnimationActive={false}
						activeDot={{ r: 5, fill: SERIES_COLOR, stroke: '#fff', strokeWidth: 2 }}
					/>
				</AreaChart>
			</ChartContainer>

			<details className='text-sm'>
				<summary className='cursor-pointer text-xs font-semibold text-subtle hover:text-ink'>Show as table</summary>
				<div className='mt-2 max-h-64 overflow-auto rounded-xl ring-1 ring-line'>
					<table className='w-full text-sm'>
						<caption className='sr-only'>Revenue by day. Days without sales are left out.</caption>
						<thead>
							<tr className='border-b border-line bg-surface/60 text-[11px] uppercase tracking-wide text-subtle'>
								<th scope='col' className='px-3 py-2 text-left font-semibold'>
									Day
								</th>
								<th scope='col' className='px-3 py-2 text-right font-semibold'>
									Paid
								</th>
								<th scope='col' className='px-3 py-2 text-right font-semibold'>
									Revenue
								</th>
							</tr>
						</thead>
						<tbody>
							{byDay.map((day) => (
								<tr key={day.date} className='border-b border-line/60 last:border-b-0'>
									<td className='px-3 py-1.5'>{format(parseISO(day.date), 'EEE d MMM yyyy')}</td>
									<td className='px-3 py-1.5 text-right tabular-nums'>{count(day.paidCount)}</td>
									<td className='px-3 py-1.5 text-right tabular-nums'>{formatMoney(day.revenue)}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<p className='mt-1 text-xs text-subtle'>Days without sales are left out.</p>
			</details>
		</div>
	);
};

/**
 * Horizontal bars, highest revenue first (the server's order). Plain HTML so
 * every bar carries its plan, paid count and value as text.
 */
export const RevenueByPlan = ({ byPlan }: { byPlan: PaymentSummary['byPlan'] }) => {
	const max = Math.max(...byPlan.map((p) => p.revenue), 1);
	return (
		<ul className='flex flex-col gap-3' aria-label='Revenue by plan, highest first'>
			{byPlan.map((plan) => (
				<li key={plan.planId}>
					<div className='flex items-baseline justify-between gap-3 text-sm'>
						<span className='min-w-0 truncate text-ink'>
							<span className='font-semibold'>{plan.planTitle}</span>
							<span className='text-subtle'> · {count(plan.paidCount)} paid</span>
						</span>
						<span className='shrink-0 font-semibold tabular-nums text-ink'>{formatMoney(plan.revenue)}</span>
					</div>
					<div className='mt-1.5 h-2.5 w-full rounded-full bg-black/[0.04]' aria-hidden>
						<div
							className='h-full rounded-full'
							style={{
								width: `${Math.max((plan.revenue / max) * 100, plan.revenue > 0 ? 1.5 : 0)}%`,
								background: SERIES_COLOR,
							}}
						/>
					</div>
				</li>
			))}
		</ul>
	);
};
