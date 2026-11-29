'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowUpRight, FlaskConical } from 'lucide-react';
import type { Feature, Payment } from '@/features/subscriptions/types';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import CopyButton from '@/components/copy-button';
import { Money, RelativeDate, formatFullDate } from '@/components/formatters';
import { SheetCloseButton } from '../../shared';
import { StatusBadge, secondaryButtonClass } from '../shared';
import { communityAccessHref, durationText, featureTitles } from './helpers';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
	<section className='flex flex-col gap-2'>
		<h3 className='text-[11px] font-semibold uppercase tracking-wide text-subtle'>{title}</h3>
		<div className='rounded-2xl bg-white p-4 ring-1 ring-black/[0.06]'>{children}</div>
	</section>
);

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
	<div className='grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 border-b border-line/60 py-2 text-sm last:border-b-0'>
		<dt className='text-subtle'>{label}</dt>
		<dd className='min-w-0 break-words text-ink'>{children}</dd>
	</div>
);

const fullDate = (iso?: string | null) =>
	iso ? (
		<span>
			{formatFullDate(iso)} <span className='text-subtle'>(<RelativeDate value={iso} />)</span>
		</span>
	) : (
		<span className='text-subtle'>—</span>
	);

const PaymentDrawer = ({
	payment,
	features,
	featuresLoading,
	allForCommunityHref,
	onClose,
}: {
	payment: Payment | null;
	features: Feature[] | undefined;
	featuresLoading: boolean;
	/** This tab filtered to the payment's community. */
	allForCommunityHref: (payment: Payment) => string;
	onClose: () => void;
}) => (
	<Sheet open={!!payment} onOpenChange={(open) => !open && onClose()}>
		<SheetContent className='flex w-full flex-col gap-0 overflow-hidden bg-[#F7F7F7] p-0 sm:max-w-xl'>
			<SheetCloseButton />
			{payment && (
				<div className='flex-1 overflow-y-auto p-6'>
					<div className='flex flex-wrap items-center gap-2 pr-10'>
						<StatusBadge kind='payment' status={payment.status} />
						<span className='text-xs text-subtle'>{payment.processor === 'paystack' ? 'Paystack' : payment.processor}</span>
					</div>
					<SheetTitle className='mt-2 text-2xl font-bold tracking-tight text-ink'>
						<Money amount={payment.amount} />
					</SheetTitle>
					<SheetDescription className='text-sm text-subtle'>
						{payment.planTitle} · {durationText(payment.durationMonths)} for{' '}
						{payment.community?.name ?? 'an unnamed community'}
					</SheetDescription>

					<div className='mt-6 flex flex-col gap-6'>
						{payment.status === 'failed' && (
							<div role='note' className='flex gap-3 rounded-2xl bg-warning/15 p-4 text-sm text-[#8A5A00]'>
								<AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' aria-hidden />
								<div>
									<p className='font-semibold'>Payment failed</p>
									<p>{payment.failureReason ?? 'No reason was recorded.'}</p>
								</div>
							</div>
						)}

						<Section title='Payment'>
							<dl>
								<Row label='Reference'>
									<span className='inline-flex items-center gap-1'>
										<span className='font-mono text-xs'>{payment.paymentReference}</span>
										<CopyButton value={payment.paymentReference} label='Reference' />
									</span>
								</Row>
								<Row label='Status'>
									<StatusBadge kind='payment' status={payment.status} />
								</Row>
								<Row label='Amount'>
									<Money amount={payment.amount} className='font-semibold' />
								</Row>
								<Row label='Amount charged'>
									<Money amount={payment.amountCharged} />
									{payment.amountCharged !== payment.amount && (
										<p className='mt-1 inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 text-xs font-semibold text-sky-800'>
											<FlaskConical className='h-3 w-3' aria-hidden />
											Test environment charge
										</p>
									)}
								</Row>
								<Row label='Currency'>{payment.currency}</Row>
								<Row label='Checkout started'>{fullDate(payment.createdAt)}</Row>
								<Row label='Paid at'>{fullDate(payment.paidAt)}</Row>
								<Row label='Last updated'>{fullDate(payment.updatedAt)}</Row>
								<Row label='Payment ID'>
									<span className='font-mono text-xs'>{payment._id}</span>
								</Row>
							</dl>
						</Section>

						<Section title='Plan'>
							<dl>
								<Row label='Plan'>
									{payment.planTitle}
									<span className='block text-xs text-subtle'>Title at the time of purchase</span>
								</Row>
								<Row label='Duration'>{durationText(payment.durationMonths)}</Row>
								<Row label='Period'>
									{payment.periodStart && payment.periodEnd ? (
										<>
											{formatFullDate(payment.periodStart)} →<br />
											{formatFullDate(payment.periodEnd)}
										</>
									) : (
										<span className='text-subtle'>— (set once paid)</span>
									)}
								</Row>
								<Row label='Features'>
									{featuresLoading ? (
										<span className='flex flex-col gap-1.5' aria-busy>
											<Skeleton className='h-4 w-32' />
											<Skeleton className='h-4 w-24' />
										</span>
									) : payment.features.length === 0 ? (
										<span className='text-subtle'>None</span>
									) : (
										<ul className='flex flex-col gap-1'>
											{featureTitles(payment.features, features).map((title, i) => (
												<li key={payment.features[i]}>{title}</li>
											))}
										</ul>
									)}
								</Row>
							</dl>
						</Section>

						<Section title='Community and payer'>
							<dl>
								<Row label='Community'>
									{payment.community?.name ?? <span className='text-subtle'>Unnamed</span>}
									<span className='block font-mono text-xs text-subtle'>{payment.communityId}</span>
								</Row>
								<Row label='Paid by'>
									{payment.user ? (
										<>
											<span className='capitalize'>{payment.user.name}</span>
											{payment.user.email && <span className='block text-xs text-subtle'>{payment.user.email}</span>}
										</>
									) : (
										<span className='text-subtle'>Unknown user</span>
									)}
									<span className='block font-mono text-xs text-subtle'>{payment.userId}</span>
								</Row>
							</dl>
						</Section>

						<div className='flex flex-wrap gap-2'>
							<Link href={communityAccessHref(payment.community?.name)} className={secondaryButtonClass}>
								View community access
								<ArrowUpRight className='h-4 w-4' />
							</Link>
							<Link href={allForCommunityHref(payment)} onClick={onClose} className={secondaryButtonClass}>
								All payments for this community
								<ArrowUpRight className='h-4 w-4' />
							</Link>
						</div>
					</div>
				</div>
			)}
		</SheetContent>
	</Sheet>
);

export default PaymentDrawer;
