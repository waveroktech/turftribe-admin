import { ShieldOff } from 'lucide-react';
import type { AccessStatus, PaymentStatus } from '@/features/subscriptions/types';
import { SUBSCRIPTIONS_HOME } from '@/lib/admin';
import { cn } from '@/lib/utils';

export { SUBSCRIPTIONS_HOME };

export const SUBSCRIPTION_TABS = [
	{ label: 'Overview', href: SUBSCRIPTIONS_HOME },
	{ label: 'Plans', href: `${SUBSCRIPTIONS_HOME}/plans` },
	{ label: 'Payments', href: `${SUBSCRIPTIONS_HOME}/payments` },
	{ label: 'Expiring', href: `${SUBSCRIPTIONS_HOME}/expiring` },
] as const;

export const primaryButtonClass =
	'inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 focus-visible:ring-offset-2 disabled:opacity-50';

export const secondaryButtonClass =
	'inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:opacity-50';

// Statuses

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_CLASS: Record<Tone, { badge: string; dot: string }> = {
	neutral: { badge: 'bg-black/[0.05] text-subtle', dot: 'bg-subtle' },
	success: { badge: 'bg-success/10 text-success', dot: 'bg-success' },
	warning: { badge: 'bg-warning/15 text-[#8A5A00]', dot: 'bg-warning' },
	danger: { badge: 'bg-danger/10 text-danger', dot: 'bg-danger' },
	info: { badge: 'bg-sky-500/10 text-sky-700', dot: 'bg-sky-500' },
};

// The backend calls a paid payment 'active'; admins read it as "Paid".
export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: Tone }> = {
	active: { label: 'Paid', tone: 'success' },
	pending: { label: 'Pending', tone: 'warning' },
	failed: { label: 'Failed', tone: 'danger' },
};

export const ACCESS_STATUS: Record<AccessStatus, { label: string; tone: Tone }> = {
	trial: { label: 'Trial', tone: 'info' },
	active: { label: 'Active', tone: 'success' },
	expired: { label: 'Expired', tone: 'danger' },
};

export type PlanStatus = 'active' | 'disabled';

export const PLAN_STATUS: Record<PlanStatus, { label: string; tone: Tone }> = {
	active: { label: 'Active', tone: 'success' },
	disabled: { label: 'Disabled', tone: 'neutral' },
};

export const PAYMENT_STATUS_OPTIONS = (Object.keys(PAYMENT_STATUS) as PaymentStatus[]).map((value) => ({
	value,
	label: PAYMENT_STATUS[value].label,
}));

export const ACCESS_STATUS_OPTIONS = (Object.keys(ACCESS_STATUS) as AccessStatus[]).map((value) => ({
	value,
	label: ACCESS_STATUS[value].label,
}));

/** A status as text and colour, never colour alone. */
export const StatusBadge = (
	props: (
		| { kind: 'payment'; status: PaymentStatus }
		| { kind: 'access'; status: AccessStatus }
		| { kind: 'plan'; status: PlanStatus }
	) & {
		className?: string;
	}
) => {
	const meta =
		props.kind === 'payment'
			? PAYMENT_STATUS[props.status]
			: props.kind === 'access'
				? ACCESS_STATUS[props.status]
				: PLAN_STATUS[props.status];
	// Fall back to the raw value if the backend sends a status this build doesn't know.
	const { label, tone } = meta ?? { label: props.status, tone: 'info' as Tone };
	const classes = TONE_CLASS[tone];
	return (
		<span
			className={cn(
				'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
				classes.badge,
				props.className
			)}>
			<span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', classes.dot)} />
			{label}
		</span>
	);
};

// Access

export const SubscriptionsNoAccess = () => (
	<div className='flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center' role='alert'>
		<span className='grid h-14 w-14 place-items-center rounded-3xl bg-brand-soft text-ink'>
			<ShieldOff className='h-6 w-6' />
		</span>
		<h2 className='text-lg font-bold text-ink'>You don’t have access to subscriptions</h2>
		<p className='max-w-md text-sm text-subtle'>
			Your platform role doesn’t include the subscriptions permission. Ask a superadmin to grant it if you need
			this section.
		</p>
	</div>
);
