import { useState } from 'react';
import { format, isValid, parseISO } from 'date-fns';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { KycFieldKey, KycIdType, KycStatus } from '@/features/admin/types';
import { Pill, shortDate } from '../shared';

export const KYC_FIELDS: { key: KycFieldKey; label: string; short: string; sensitive: boolean }[] = [
	{ key: 'bvn', label: 'BVN', short: 'BVN', sensitive: true },
	{ key: 'dob', label: 'Date of birth', short: 'DOB', sensitive: false },
	{ key: 'identificationNumber', label: 'ID number', short: 'ID', sensitive: true },
	{ key: 'identificationDocument', label: 'ID document', short: 'Doc', sensitive: false },
];

export const KYC_STATUS_LABEL: Record<KycStatus, string> = {
	pending: 'Pending',
	approved: 'Approved',
	rejected: 'Rejected',
};

const STATUS_TONE = { pending: 'warning', approved: 'success', rejected: 'danger' } as const;

export const KycStatusPill = ({ status }: { status: KycStatus }) => (
	<Pill tone={STATUS_TONE[status]}>{KYC_STATUS_LABEL[status]}</Pill>
);

// The backend computes the overall status; this only explains it.
export const KYC_STATUS_EXPLAINER: Record<KycStatus, string> = {
	pending: 'At least one field is still waiting for review.',
	rejected: 'Nothing is pending and at least one field was rejected. The manager has to resubmit.',
	approved: 'All four fields are approved. The community is verified.',
};

export const ID_TYPE_LABEL: Record<KycIdType, string> = { nin: 'NIN', passport: 'Passport' };

// Submissions from before submission dates were recorded have submittedAt null.
export const submittedLabel = (value: string | null) => (value ? shortDate(value) : 'Before Nov 2026');

// DOB arrives as YYYY-MM-DD; parseISO keeps it on the local calendar day.
export const formatDob = (value: string) => {
	const date = parseISO(value);
	return isValid(date) ? format(date, 'd MMM yyyy') : value;
};

// •••••••8901: keeps the last four characters.
export const maskValue = (value: string) => {
	const visible = value.length > 4 ? value.slice(-4) : '';
	return `${'•'.repeat(Math.max(value.length - visible.length, 4))}${visible}`;
};

/*
 * A government identifier, masked until the viewer asks to see it. The
 * revealed state lives only in this component, so it resets whenever the
 * value is re-rendered from a new submission (callers key it by value).
 */
export const SensitiveValue = ({ value, label, className }: { value: string; label: string; className?: string }) => {
	const [shown, setShown] = useState(false);
	return (
		<span className={cn('inline-flex items-center gap-2', className)}>
			<span className='font-mono tabular-nums tracking-wide' aria-label={shown ? undefined : `${label}, hidden`}>
				{shown ? value : maskValue(value)}
			</span>
			<button
				type='button'
				onClick={() => setShown((v) => !v)}
				aria-pressed={shown}
				className='inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-ink'>
				{shown ? <EyeOff className='h-3.5 w-3.5' /> : <Eye className='h-3.5 w-3.5' />}
				{shown ? 'Hide' : 'Show'}
			</button>
		</span>
	);
};

const CHIP_TONE: Record<KycStatus | 'missing', string> = {
	approved: 'bg-success/10 text-success ring-success/30',
	rejected: 'bg-danger/10 text-danger ring-danger/30',
	pending: 'bg-warning/15 text-[#8A5A00] ring-warning/40',
	missing: 'bg-transparent text-subtle',
};

// Four small chips, one per field, coloured by that field's status.
export const FieldChips = ({ fields }: { fields: Record<KycFieldKey, KycStatus | null> }) => (
	<ul className='flex items-center gap-1' aria-label='Field statuses'>
		{KYC_FIELDS.map(({ key, label, short }) => {
			const status = fields?.[key] ?? null;
			const text = `${label}: ${status ? KYC_STATUS_LABEL[status].toLowerCase() : 'not submitted'}`;
			return (
				<li
					key={key}
					title={text}
					className={cn(
						'rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1',
						CHIP_TONE[status ?? 'missing'],
						!status && 'border border-dashed border-black/20 ring-0'
					)}>
					<span aria-hidden>{short}</span>
					<span className='sr-only'>{text}</span>
				</li>
			);
		})}
	</ul>
);

export const reasonError = (reason: string) => {
	const length = reason.trim().length;
	if (length < 3) return 'Give a reason of at least 3 characters.';
	if (length > 500) return 'Keep the reason to 500 characters or fewer.';
	return null;
};

export const textareaClass =
	'mt-1.5 w-full resize-y rounded-xl border border-[#E7EAEE] bg-white px-4 py-3 text-sm text-primary-black outline-none focus:border-primary-black disabled:bg-[#F6F6F6]';
