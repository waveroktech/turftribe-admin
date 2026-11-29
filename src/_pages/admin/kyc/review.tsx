'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, Check, ExternalLink, FileText, RotateCcw, Sparkles, X } from 'lucide-react';
import {
	useApproveKycMutation,
	useGetAdminKycQuery,
	useRejectKycMutation,
	useReviewKycMutation,
} from '@/features/admin/adminApi';
import {
	AdminKycDetail,
	KycFieldKey,
	KycFieldView,
	KycIdType,
	KycReviewBody,
} from '@/features/admin/types';
import { selectUser } from '@/features/auth/authSlice';
import { useAppSelector } from '@/lib/hooks';
import { hasPlatformPermission } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

import NavWrapper from '@/shared/nav-wrapper';
import LoadingButton from '@/components/ui/loading-button';
import { AdminQueryState, cancelButtonClass, errorMessage, shortDate } from '../shared';
import {
	ID_TYPE_LABEL,
	KYC_FIELDS,
	KYC_STATUS_EXPLAINER,
	KycStatusPill,
	SensitiveValue,
	formatDob,
	reasonError,
	submittedLabel,
	textareaClass,
} from './shared';

const QUEUE_HREF = '/admin/kyc';

type Draft = { status: 'approved' | 'rejected'; reason: string };
type Drafts = Partial<Record<KycFieldKey, Draft>>;

type QueryError = { status?: number | string } | undefined;
const statusOf = (error: unknown) => (error as QueryError)?.status;

const LEAVE_WARNING = 'You have unsaved KYC decisions. Leave without saving them?';

/*
 * Warn before unsaved decisions are lost: on reload/close (beforeunload) and on
 * in-app link clicks such as the sidebar (a capture listener runs before Next's
 * Link handler, which skips navigation once the event is default-prevented).
 * The browser's own back button isn't interceptable in the app router.
 */
const useUnsavedWarning = (dirty: boolean) => {
	useEffect(() => {
		if (!dirty) return;
		const onBeforeUnload = (event: BeforeUnloadEvent) => {
			event.preventDefault();
			event.returnValue = '';
		};
		const onClick = (event: MouseEvent) => {
			const anchor = (event.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
			if (!anchor || anchor.target === '_blank' || event.metaKey || event.ctrlKey) return;
			if (!window.confirm(LEAVE_WARNING)) {
				event.preventDefault();
				event.stopPropagation();
			}
		};
		window.addEventListener('beforeunload', onBeforeUnload);
		document.addEventListener('click', onClick, true);
		return () => {
			window.removeEventListener('beforeunload', onBeforeUnload);
			document.removeEventListener('click', onClick, true);
		};
	}, [dirty]);
};

// Only http(s) file links are rendered, so a malformed value can't become a
// javascript: URL.
const safeUrl = (value: string) => {
	try {
		const url = new URL(value);
		return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
	} catch {
		return null;
	}
};

const DocumentPreview = ({ value }: { value: string }) => {
	const [zoomed, setZoomed] = useState(false);
	const [broken, setBroken] = useState(false);
	const url = safeUrl(value);
	if (!url) return <p className='text-sm text-danger'>The document link is invalid.</p>;

	const isPdf = /\.pdf$/i.test(url.pathname);
	const openLink = (
		<a
			href={url.href}
			target='_blank'
			rel='noopener noreferrer'
			className='inline-flex items-center gap-1.5 text-xs font-semibold text-ink underline-offset-2 hover:underline'>
			<ExternalLink className='h-3.5 w-3.5' />
			Open in new tab
		</a>
	);

	if (isPdf || broken) {
		return (
			<div className='flex items-center gap-3 rounded-2xl border border-line bg-surface/60 p-3'>
				<span className='grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-ink ring-1 ring-black/[0.06]'>
					<FileText className='h-5 w-5' />
				</span>
				<div className='min-w-0'>
					<p className='text-sm font-semibold text-ink'>{isPdf ? 'PDF document' : 'Preview unavailable'}</p>
					{openLink}
				</div>
			</div>
		);
	}

	return (
		<div className='flex flex-col gap-2'>
			<button
				type='button'
				onClick={() => setZoomed(true)}
				aria-label='Enlarge ID document'
				className='group relative h-44 w-full overflow-hidden rounded-2xl bg-surface ring-1 ring-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink'>
				{/* eslint-disable-next-line @next/next/no-img-element -- uploads host varies by environment */}
				<img
					src={url.href}
					alt='Submitted ID document'
					onError={() => setBroken(true)}
					className='h-full w-full object-contain transition-transform group-hover:scale-[1.02]'
				/>
				<span className='absolute bottom-2 right-2 rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-semibold text-white'>
					Click to zoom
				</span>
			</button>
			{openLink}

			<Dialog open={zoomed} onOpenChange={setZoomed}>
				<DialogContent className='max-h-[95vh] max-w-4xl overflow-auto rounded-3xl p-4'>
					<DialogTitle className='sr-only'>ID document</DialogTitle>
					<DialogDescription className='sr-only'>The manager&apos;s submitted ID document at full size.</DialogDescription>
					{/* eslint-disable-next-line @next/next/no-img-element -- uploads host varies by environment */}
					<img src={url.href} alt='Submitted ID document, enlarged' className='h-auto w-full rounded-2xl' />
					<div className='flex justify-between'>
						{openLink}
						<button type='button' onClick={() => setZoomed(false)} className='text-xs font-semibold text-subtle hover:text-ink'>
							Close
						</button>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
};

const FieldValue = ({ fieldKey, view, label }: { fieldKey: KycFieldKey; view: KycFieldView; label: string }) => {
	switch (fieldKey) {
		case 'bvn':
		case 'identificationNumber':
			// Keyed by value so a new submission starts masked again.
			return <SensitiveValue key={view.value} value={view.value} label={label} className='text-sm text-ink' />;
		case 'dob':
			return <p className='text-sm font-semibold text-ink'>{formatDob(view.value)}</p>;
		case 'identificationDocument':
			return <DocumentPreview key={view.value} value={view.value} />;
	}
};

const toggleClass = (active: boolean, tone: 'approve' | 'reject') =>
	cn(
		'inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
		active
			? tone === 'approve'
				? 'border-success bg-success text-white'
				: 'border-danger bg-danger text-white'
			: 'border-line bg-white text-ink hover:border-ink'
	);

const FieldCard = ({
	fieldKey,
	label,
	view,
	idType,
	draft,
	onDraft,
	disabled,
}: {
	fieldKey: KycFieldKey;
	label: string;
	view: KycFieldView | null;
	idType: KycIdType | null;
	draft: Draft | undefined;
	onDraft: (draft: Draft | undefined) => void;
	disabled: boolean;
}) => {
	const missing = !view;
	const reasonProblem = draft?.status === 'rejected' ? reasonError(draft.reason) : null;

	// Clicking the active choice again clears it.
	const choose = (status: Draft['status']) =>
		onDraft(draft?.status === status ? undefined : { status, reason: draft?.reason ?? view?.reason ?? '' });

	return (
		<section
			className={cn(
				'flex flex-col gap-4 rounded-3xl border bg-surface-raised p-4 shadow-card',
				draft ? 'border-ink' : 'border-black/[0.06]'
			)}>
			<header className='flex items-start justify-between gap-3'>
				<div className='min-w-0'>
					<h3 className='text-sm font-bold text-ink'>{label}</h3>
					{fieldKey === 'identificationNumber' && (
						<p className='mt-0.5 text-xs text-subtle'>
							{idType ? ID_TYPE_LABEL[idType] : 'Type not recorded'}
						</p>
					)}
				</div>
				{view ? (
					<KycStatusPill status={view.status} />
				) : (
					<span className='rounded-full border border-dashed border-black/20 px-2.5 py-0.5 text-xs font-semibold text-subtle'>
						Not submitted
					</span>
				)}
			</header>

			{view ? (
				<FieldValue fieldKey={fieldKey} view={view} label={label} />
			) : (
				<p className='text-sm text-subtle'>The manager didn&apos;t submit this. It can&apos;t be reviewed.</p>
			)}

			{view && (view.reason || view.reviewedAt) && (
				<div className='rounded-2xl bg-surface/70 px-3 py-2.5 text-xs'>
					{view.status === 'rejected' && view.reason && (
						<p className='text-ink'>
							<span className='font-semibold'>Reason: </span>
							{view.reason}
						</p>
					)}
					{view.reviewedAt && <p className='mt-0.5 text-subtle'>Reviewed {shortDate(view.reviewedAt)}</p>}
				</div>
			)}

			<div className='mt-auto flex flex-col gap-2'>
				<div className='flex gap-2' role='group' aria-label={`Decision for ${label}`}>
					<button
						type='button'
						disabled={missing || disabled}
						aria-pressed={draft?.status === 'approved'}
						onClick={() => choose('approved')}
						className={toggleClass(draft?.status === 'approved', 'approve')}>
						<Check className='h-3.5 w-3.5' />
						Approve
					</button>
					<button
						type='button'
						disabled={missing || disabled}
						aria-pressed={draft?.status === 'rejected'}
						onClick={() => choose('rejected')}
						className={toggleClass(draft?.status === 'rejected', 'reject')}>
						<X className='h-3.5 w-3.5' />
						Reject
					</button>
				</div>

				{draft?.status === 'rejected' && (
					<label className='text-xs font-semibold text-ink'>
						Reason for rejecting (sent to the manager)
						<textarea
							rows={3}
							maxLength={500}
							value={draft.reason}
							disabled={disabled}
							onChange={(e) => onDraft({ status: 'rejected', reason: e.target.value })}
							placeholder='e.g. Does not match the ID'
							aria-invalid={Boolean(reasonProblem)}
							className={cn(textareaClass, reasonProblem && draft.reason && 'border-danger')}
						/>
						<span className='mt-1 flex justify-between font-normal'>
							<span className={reasonProblem ? 'text-danger' : 'text-subtle'}>{reasonProblem ?? ' '}</span>
							<span className='tabular-nums text-subtle'>{draft.reason.trim().length}/500</span>
						</span>
					</label>
				)}
			</div>
		</section>
	);
};

const ApproveAllDialog = ({
	name,
	loading,
	onConfirm,
	onClose,
}: {
	name: string;
	loading: boolean;
	onConfirm: () => void;
	onClose: () => void;
}) => (
	<Dialog open onOpenChange={(open) => !open && !loading && onClose()}>
		<DialogContent className='max-w-md rounded-3xl p-6'>
			<DialogTitle className='text-lg font-semibold text-primary-black'>Approve all fields?</DialogTitle>
			<DialogDescription className='text-sm text-neutral-500'>
				This verifies <span className='font-semibold capitalize text-primary-black'>{name}</span> and emails the
				manager.
			</DialogDescription>
			<div className='mt-2 flex gap-3'>
				<button type='button' onClick={onClose} disabled={loading} className={cancelButtonClass}>
					Cancel
				</button>
				<LoadingButton variant='secondary' loading={loading} onClick={onConfirm} className='flex-1'>
					Approve all
				</LoadingButton>
			</div>
		</DialogContent>
	</Dialog>
);

const RejectAllDialog = ({
	name,
	loading,
	onConfirm,
	onClose,
}: {
	name: string;
	loading: boolean;
	onConfirm: (reason: string) => void;
	onClose: () => void;
}) => {
	const [reason, setReason] = useState('');
	const problem = reasonError(reason);
	return (
		<Dialog open onOpenChange={(open) => !open && !loading && onClose()}>
			<DialogContent className='max-w-md rounded-3xl p-6'>
				<DialogTitle className='text-lg font-semibold text-primary-black'>Reject all fields?</DialogTitle>
				<DialogDescription className='text-sm text-neutral-500'>
					The reason is applied to every submitted field of{' '}
					<span className='font-semibold capitalize text-primary-black'>{name}</span> and emailed to the manager,
					who will need to resubmit.
				</DialogDescription>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						if (!problem) onConfirm(reason.trim());
					}}>
					<label className='text-xs font-semibold text-ink'>
						Reason
						<textarea
							rows={4}
							maxLength={500}
							autoFocus
							value={reason}
							disabled={loading}
							onChange={(e) => setReason(e.target.value)}
							placeholder='e.g. Document is blurry'
							className={textareaClass}
						/>
					</label>
					<p className='mt-1 flex justify-between text-xs'>
						<span className={reason && problem ? 'text-danger' : 'text-subtle'}>{reason ? problem ?? ' ' : '3 to 500 characters.'}</span>
						<span className='tabular-nums text-subtle'>{reason.trim().length}/500</span>
					</p>
					<div className='mt-4 flex gap-3'>
						<button type='button' onClick={onClose} disabled={loading} className={cancelButtonClass}>
							Cancel
						</button>
						<LoadingButton variant='destructive' type='submit' loading={loading} disabled={Boolean(problem)} className='flex-1'>
							Reject all
						</LoadingButton>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
};

const NoSubmission = () => (
	<div className='flex flex-col items-center gap-2 rounded-[20px] bg-surface-raised px-6 py-10 text-center ring-1 ring-black/[0.06]'>
		<p className='text-sm font-bold text-ink'>No KYC submission</p>
		<p className='max-w-sm text-xs text-subtle'>
			This community doesn&apos;t exist, or its manager hasn&apos;t submitted KYC yet.
		</p>
		<Link
			href={QUEUE_HREF}
			className='mt-2 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-ink/90'>
			<ArrowLeft className='h-3.5 w-3.5' />
			Back to the queue
		</Link>
	</div>
);

const DetailSkeleton = () => (
	<div className='flex flex-col gap-4'>
		<Skeleton className='h-36 w-full rounded-3xl' />
		<div className='grid gap-4 md:grid-cols-2'>
			{KYC_FIELDS.map(({ key }) => (
				<Skeleton key={key} className='h-56 w-full rounded-3xl' />
			))}
		</div>
	</div>
);

const AdminKycReview = ({ communityId }: { communityId: string }) => {
	const allowed = hasPlatformPermission(useAppSelector(selectUser), 'platform:communities');
	const { data: detail, error, isLoading, isFetching, refetch } = useGetAdminKycQuery(communityId, {
		skip: !allowed,
	});

	const [reviewKyc, reviewState] = useReviewKycMutation();
	const [approveKyc, approveState] = useApproveKycMutation();
	const [rejectKyc, rejectState] = useRejectKycMutation();
	// One request at a time, so a decision can't be double-submitted.
	const busy = reviewState.isLoading || approveState.isLoading || rejectState.isLoading || isFetching;

	const [drafts, setDrafts] = useState<Drafts>({});
	const [dialog, setDialog] = useState<'approve' | 'reject' | null>(null);
	const [resubmitted, setResubmitted] = useState(false);

	const draftKeys = Object.keys(drafts) as KycFieldKey[];
	const dirty = draftKeys.length > 0;
	const draftsValid = draftKeys.every((key) => drafts[key]!.status === 'approved' || !reasonError(drafts[key]!.reason));
	useUnsavedWarning(dirty);

	const setDraft = (key: KycFieldKey, draft: Draft | undefined) =>
		setDrafts((current) => {
			const next = { ...current };
			if (draft) next[key] = draft;
			else delete next[key];
			return next;
		});

	const onSaved = (result: AdminKycDetail) => {
		setDrafts({});
		setDialog(null);
		setResubmitted(false);
		// The backend emails the manager when a decision completes the review.
		toast.success(result.status === 'pending' ? 'Saved' : 'Saved. The manager has been emailed.');
	};

	const onFailed = (failure: unknown, fallback: string) => {
		const message = errorMessage(failure, fallback);
		const status = statusOf(failure);
		if (status === 409) {
			// The manager resubmitted mid-review: what's on screen is stale.
			toast.error(message);
			setDrafts({});
			setDialog(null);
			setResubmitted(true);
			refetch();
			return;
		}
		toast.error(message);
		if (status === 404) refetch();
	};

	const saveReview = async () => {
		if (!dirty || !draftsValid || busy) return;
		const body: KycReviewBody = {};
		for (const key of draftKeys) {
			const draft = drafts[key]!;
			body[key] = draft.status === 'approved' ? { status: 'approved' } : { status: 'rejected', reason: draft.reason.trim() };
		}
		try {
			onSaved(await reviewKyc({ communityId, body }).unwrap());
		} catch (failure) {
			onFailed(failure, 'Couldn’t save the review.');
		}
	};

	const approveAll = async () => {
		try {
			onSaved(await approveKyc(communityId).unwrap());
		} catch (failure) {
			// A 400 here means a field is missing; the message says to reject instead.
			setDialog(null);
			onFailed(failure, 'Couldn’t approve this submission.');
		}
	};

	const rejectAll = async (reason: string) => {
		try {
			onSaved(await rejectKyc({ communityId, reason }).unwrap());
		} catch (failure) {
			onFailed(failure, 'Couldn’t reject this submission.');
		}
	};

	const back = (
		<Link href={QUEUE_HREF} className='inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-subtle hover:text-ink'>
			<ArrowLeft className='h-4 w-4' />
			KYC queue
		</Link>
	);

	let body: React.ReactNode;
	if (!allowed) {
		body = <AdminQueryState error={{ status: 403 }} endpoint='GET /admin/kyc/:communityId' />;
	} else if (statusOf(error) === 404) {
		body = <NoSubmission />;
	} else if (error) {
		body = <AdminQueryState error={error} endpoint='GET /admin/kyc/:communityId' onRetry={refetch} />;
	} else if (isLoading || !detail) {
		body = <DetailSkeleton />;
	} else {
		const manager = detail.manager;
		body = (
			<>
				{resubmitted && (
					<div
						role='status'
						className='flex items-start gap-3 rounded-3xl border-2 border-brand bg-brand-soft p-4 text-ink'>
						<Sparkles className='mt-0.5 h-5 w-5 shrink-0' />
						<div className='min-w-0 flex-1'>
							<p className='text-sm font-bold'>New submission</p>
							<p className='mt-0.5 text-xs'>
								The manager resubmitted their KYC while you were reviewing. Your unsaved decisions were discarded.
								Review the details below again.
							</p>
						</div>
						<button
							type='button'
							onClick={() => setResubmitted(false)}
							className='shrink-0 text-xs font-semibold underline-offset-2 hover:underline'>
							Dismiss
						</button>
					</div>
				)}

				<section className='flex flex-col gap-4 rounded-3xl border border-black/[0.06] bg-surface-raised p-5 shadow-card md:flex-row md:items-start md:justify-between'>
					<div className='min-w-0'>
						<div className='flex flex-wrap items-center gap-2'>
							<h2 className='truncate text-xl font-bold capitalize text-ink'>{detail.communityName}</h2>
							<KycStatusPill status={detail.status} />
						</div>
						<p className='mt-1 text-xs text-subtle'>{KYC_STATUS_EXPLAINER[detail.status]}</p>
						<dl className='mt-4 grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-3'>
							<div className='min-w-0'>
								<dt className='text-xs text-subtle'>Manager</dt>
								<dd className='truncate font-semibold capitalize text-ink'>{manager?.name ?? '—'}</dd>
								{manager?.email && <dd className='truncate text-xs text-subtle'>{manager.email}</dd>}
							</div>
							<div>
								<dt className='text-xs text-subtle'>Submitted</dt>
								<dd className='font-semibold text-ink'>{submittedLabel(detail.submittedAt)}</dd>
							</div>
							<div>
								<dt className='text-xs text-subtle'>Last reviewed</dt>
								<dd className='font-semibold text-ink'>{shortDate(detail.reviewedAt)}</dd>
							</div>
						</dl>
					</div>
					<div className='flex shrink-0 gap-2'>
						<button
							type='button'
							disabled={busy}
							onClick={() => setDialog('reject')}
							className='inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FEEDED] px-4 text-xs font-semibold text-[#E00000] transition-colors hover:bg-[#FEE3E3] disabled:cursor-not-allowed disabled:opacity-50'>
							<X className='h-4 w-4' />
							Reject all
						</button>
						<button
							type='button'
							disabled={busy}
							onClick={() => setDialog('approve')}
							className='inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-white transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-50'>
							<Check className='h-4 w-4' />
							Approve all
						</button>
					</div>
				</section>

				<div className='grid gap-4 md:grid-cols-2'>
					{KYC_FIELDS.map(({ key, label }) => (
						<FieldCard
							key={key}
							fieldKey={key}
							label={label}
							view={detail.fields?.[key] ?? null}
							idType={detail.meansOfIdentification}
							draft={drafts[key]}
							onDraft={(draft) => setDraft(key, draft)}
							disabled={busy}
						/>
					))}
				</div>

				{dirty && (
					<div className='sticky bottom-4 z-10 flex flex-col gap-3 rounded-3xl bg-ink p-3 pl-5 text-white shadow-lg sm:flex-row sm:items-center'>
						<p className='flex-1 text-sm'>
							{draftKeys.length} unsaved decision{draftKeys.length === 1 ? '' : 's'}
							{!draftsValid && <span className='text-white/60'> · every rejection needs a reason</span>}
						</p>
						<div className='flex gap-2'>
							<button
								type='button'
								disabled={busy}
								onClick={() => setDrafts({})}
								className='inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white/80 hover:bg-white/10 disabled:opacity-50'>
								<RotateCcw className='h-3.5 w-3.5' />
								Discard
							</button>
							<LoadingButton
								variant='primary'
								loading={reviewState.isLoading}
								disabled={!draftsValid || busy}
								onClick={saveReview}
								className='!h-10 px-5'>
								Save review ({draftKeys.length})
							</LoadingButton>
						</div>
					</div>
				)}

				{dialog === 'approve' && (
					<ApproveAllDialog
						name={detail.communityName}
						loading={approveState.isLoading}
						onConfirm={approveAll}
						onClose={() => setDialog(null)}
					/>
				)}
				{dialog === 'reject' && (
					<RejectAllDialog
						name={detail.communityName}
						loading={rejectState.isLoading}
						onConfirm={rejectAll}
						onClose={() => setDialog(null)}
					/>
				)}
			</>
		);
	}

	return (
		<NavWrapper title='KYC review'>
			<div className='mt-2 flex flex-col gap-4 pb-10 md:mt-4'>
				{back}
				{body}
			</div>
		</NavWrapper>
	);
};

export default AdminKycReview;
