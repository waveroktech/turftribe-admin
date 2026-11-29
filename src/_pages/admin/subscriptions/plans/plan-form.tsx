'use client';

import { useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Info, Loader2, Plus, Trash2 } from 'lucide-react';
import {
	useCreatePlanMutation,
	useListFeaturesQuery,
	useListPlansQuery,
	useUpdatePlanMutation,
} from '@/features/subscriptions/subscriptionsApi';
import type { Feature, Plan } from '@/features/subscriptions/types';
import { apiErrorMessage, notify } from '@/lib/notify';
import { cn } from '@/lib/utils';

import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { QueryError, TableMessage } from '@/components/data-table';
import {
	CODE_MAX,
	DESCRIPTION_MAX,
	PLANS_HOME,
	TITLE_MAX,
	type PlanDraft,
	type PriceRow,
	blankDraft,
	draftFromPlan,
	duplicateDurations,
	hasErrors,
	monthlyLabel,
	newPriceRow,
	parsedPrice,
	planHref,
	savingsLabel,
	savingsVsMonthly,
	slugify,
	toCreatePayload,
	toUpdatePayload,
	validateDraft,
} from './helpers';
import { primaryButtonClass, secondaryButtonClass } from '../shared';

const inputClass =
	'h-11 w-full min-w-0 rounded-xl border border-[#E7EAEE] bg-white px-3.5 text-sm text-ink outline-none transition-colors focus:border-ink focus-visible:ring-2 focus-visible:ring-ink/10 disabled:bg-[#F6F6F6] disabled:text-subtle aria-[invalid=true]:border-danger';

const Card = ({
	title,
	hint,
	actions,
	children,
	className,
}: {
	title: string;
	hint?: React.ReactNode;
	actions?: React.ReactNode;
	children: React.ReactNode;
	className?: string;
}) => (
	<section className={cn('flex flex-col gap-4 rounded-3xl bg-white p-5 ring-1 ring-black/[0.06]', className)}>
		<div className='flex flex-wrap items-start justify-between gap-3'>
			<div>
				<h2 className='text-sm font-bold text-ink'>{title}</h2>
				{hint && <p className='mt-0.5 text-xs text-subtle'>{hint}</p>}
			</div>
			{actions}
		</div>
		{children}
	</section>
);

const FieldError = ({ id, message }: { id: string; message?: string }) =>
	message ? (
		<p id={id} className='mt-1 text-xs font-medium text-danger'>
			{message}
		</p>
	) : null;

const smallButtonClass =
	'inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:opacity-50';

// Price options

const PriceRowEditor = ({
	row,
	index,
	allRows,
	errors,
	showErrors,
	duplicate,
	canRemove,
	onChange,
	onRemove,
}: {
	row: PriceRow;
	index: number;
	allRows: PriceRow[];
	errors?: { durationMonths?: string; amount?: string };
	showErrors: boolean;
	duplicate: boolean;
	canRemove: boolean;
	onChange: (patch: Partial<PriceRow>) => void;
	onRemove: () => void;
}) => {
	const id = useId();
	const price = parsedPrice(row);
	const parsedAll = allRows.map(parsedPrice).filter((p): p is NonNullable<typeof p> => !!p);
	const saving = price ? savingsLabel(savingsVsMonthly(price, parsedAll)) : null;

	// Duplicates are flagged as soon as they happen; other problems after a save attempt.
	const durationError = duplicate ? errors?.durationMonths : showErrors ? errors?.durationMonths : undefined;
	const amountError = showErrors ? errors?.amount : undefined;

	return (
		<li className='grid gap-3 rounded-2xl bg-surface p-3 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_minmax(0,10rem)_auto] sm:items-start'>
			<div>
				<label htmlFor={`${id}-months`} className='text-xs font-medium text-subtle'>
					Duration (months)
				</label>
				<input
					id={`${id}-months`}
					type='number'
					inputMode='numeric'
					min={1}
					step={1}
					value={row.durationMonths}
					onChange={(e) => onChange({ durationMonths: e.target.value })}
					aria-invalid={!!durationError || undefined}
					aria-describedby={durationError ? `${id}-months-error` : undefined}
					className={cn(inputClass, 'mt-1')}
				/>
				<FieldError id={`${id}-months-error`} message={durationError} />
			</div>
			<div>
				<label htmlFor={`${id}-amount`} className='text-xs font-medium text-subtle'>
					Amount (₦)
				</label>
				<input
					id={`${id}-amount`}
					type='number'
					inputMode='numeric'
					min={0}
					step={1}
					value={row.amount}
					onChange={(e) => onChange({ amount: e.target.value })}
					aria-invalid={!!amountError || undefined}
					aria-describedby={amountError ? `${id}-amount-error` : `${id}-hint`}
					className={cn(inputClass, 'mt-1')}
				/>
				<FieldError id={`${id}-amount-error`} message={amountError} />
			</div>
			<div id={`${id}-hint`} className='text-xs sm:pt-7' aria-live='polite'>
				{price ? (
					<>
						<p className='font-semibold tabular-nums text-ink'>{monthlyLabel(price)}</p>
						{saving && (
							<p className={cn('font-medium', saving.startsWith('Save') ? 'text-success' : 'text-subtle')}>{saving}</p>
						)}
					</>
				) : (
					<p className='text-subtle'>—</p>
				)}
			</div>
			<button
				type='button'
				onClick={onRemove}
				disabled={!canRemove}
				aria-label={`Remove price option ${index + 1}`}
				title={canRemove ? undefined : 'A plan needs at least one price option'}
				className='grid h-11 w-11 place-items-center self-end rounded-xl text-subtle transition-colors hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-subtle sm:mt-5 sm:self-start'>
				<Trash2 className='h-4 w-4' />
			</button>
		</li>
	);
};

// Features

type FeatureOption = Feature & { retired?: boolean };

const FeatureChecklist = ({
	options,
	selected,
	onChange,
}: {
	options: FeatureOption[];
	selected: string[];
	onChange: (keys: string[]) => void;
}) => {
	const id = useId();
	const chosen = new Set(selected);
	const toggle = (key: string) =>
		onChange(chosen.has(key) ? selected.filter((k) => k !== key) : [...selected, key]);

	return (
		<fieldset>
			<legend className='sr-only'>Features included in this plan</legend>
			<ul className='flex flex-col divide-y divide-line/70 rounded-2xl ring-1 ring-line'>
				{options.map((feature) => (
					<li key={feature.key}>
						<label
							htmlFor={`${id}-${feature.key}`}
							className='flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-surface/60'>
							<input
								id={`${id}-${feature.key}`}
								type='checkbox'
								checked={chosen.has(feature.key)}
								onChange={() => toggle(feature.key)}
								className='mt-0.5 h-4 w-4 shrink-0 accent-ink'
							/>
							<span className='min-w-0'>
								<span className='block text-sm font-semibold text-ink'>
									{feature.title}
									{feature.retired && (
										<span className='ml-2 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-[#8A5A00]'>
											No longer offered
										</span>
									)}
								</span>
								<span className='block text-xs text-subtle'>{feature.description}</span>
							</span>
						</label>
					</li>
				))}
			</ul>
		</fieldset>
	);
};

// Form

const PlanForm = ({ plan, returnTo }: { plan?: Plan; returnTo: string }) => {
	const mode = plan ? 'edit' : 'create';
	const router = useRouter();
	const id = useId();
	const formRef = useRef<HTMLFormElement>(null);

	const [draft, setDraft] = useState<PlanDraft>(() => (plan ? draftFromPlan(plan) : blankDraft()));
	// A new plan's code follows its title until the admin types a code.
	const [codeTouched, setCodeTouched] = useState(false);
	const [submitted, setSubmitted] = useState(false);
	const [serverError, setServerError] = useState<string | null>(null);

	const features = useListFeaturesQuery();
	const [createPlan, { isLoading: creating }] = useCreatePlanMutation();
	const [updatePlan, { isLoading: updating }] = useUpdatePlanMutation();
	const saving = creating || updating;

	const errors = validateDraft(draft, mode);
	const invalid = hasErrors(errors);
	const duplicates = duplicateDurations(draft.prices);
	const changes = plan ? toUpdatePayload(draft, plan) : null;
	const unchanged = !!changes && Object.keys(changes).length === 0;

	// Keys on the plan that the backend no longer lists stay visible so they
	// can be unticked rather than silently dropped.
	const featureOptions = useMemo<FeatureOption[]>(() => {
		const list = features.data ?? [];
		const known = new Set(list.map((f) => f.key));
		const retired = (plan?.features ?? []).filter((f) => !known.has(f.key)).map((f) => ({ ...f, retired: true }));
		return [...list, ...retired];
	}, [features.data, plan]);

	const set = <K extends keyof PlanDraft>(field: K, value: PlanDraft[K]) => {
		setDraft((current) => ({ ...current, [field]: value }));
		setServerError(null);
	};

	const setTitle = (title: string) => {
		setDraft((current) => ({
			...current,
			title,
			...(mode === 'create' && !codeTouched && { code: slugify(title) }),
		}));
		setServerError(null);
	};

	const updateRow = (rowId: string, patch: Partial<PriceRow>) =>
		set(
			'prices',
			draft.prices.map((row) => (row.id === rowId ? { ...row, ...patch } : row))
		);

	const addRow = () => {
		const used = new Set(draft.prices.map((row) => Number(row.durationMonths)));
		// Suggest the next common duration that isn't taken yet.
		const next = [1, 3, 6, 12, 24].find((m) => !used.has(m));
		set('prices', [...draft.prices, newPriceRow(next ? String(next) : '')]);
	};

	const show = (message?: string) => (submitted ? message : undefined);

	const submit = async (event: React.FormEvent) => {
		event.preventDefault();
		if (saving) return;
		setSubmitted(true);
		setServerError(null);
		if (invalid) {
			// Move focus to the first field that needs fixing.
			requestAnimationFrame(() =>
				formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
			);
			return;
		}

		try {
			if (plan) {
				if (unchanged) return;
				await updatePlan({ id: plan._id, body: changes! }).unwrap();
				notify.success(`${draft.title.trim()} saved.`);
			} else {
				const created = await createPlan(toCreatePayload(draft)).unwrap();
				notify.success(`${created.title} created.`);
			}
			router.push(returnTo);
		} catch (err) {
			// e.g. A plan with code "x" already exists. Shown as sent.
			const message = apiErrorMessage(err, 'Couldn’t save the plan. Try again in a moment.');
			setServerError(message);
			notify.error(err, message);
		}
	};

	const featuresReady = !!features.data;
	const descriptionLength = draft.description.trim().length;

	return (
		<form ref={formRef} onSubmit={submit} noValidate className='flex flex-col gap-4'>
			<div className='flex flex-wrap items-center justify-between gap-3'>
				<div>
					<h2 className='text-lg font-bold text-ink'>{plan ? `Edit ${plan.title}` : 'New plan'}</h2>
					<p className='text-sm text-subtle'>
						{plan ? 'Update what this plan costs and unlocks.' : 'Set what managers pay and what it unlocks.'}
					</p>
				</div>
			</div>

			{plan && (
				<p className='flex items-start gap-2 rounded-2xl bg-sky-500/10 px-4 py-3 text-sm text-sky-800'>
					<Info className='mt-0.5 h-4 w-4 shrink-0' aria-hidden />
					Changes apply to new purchases only. Existing subscribers keep what they paid for.
				</p>
			)}

			{serverError && (
				<p role='alert' className='flex items-start gap-2 rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger'>
					<AlertTriangle className='mt-0.5 h-4 w-4 shrink-0' aria-hidden />
					{serverError}
				</p>
			)}

			{submitted && invalid && (
				<p role='alert' className='rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger'>
					Fix the highlighted fields to save this plan.
				</p>
			)}

			<div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start'>
				<div className='flex flex-col gap-4'>
					<Card title='Details'>
						<div>
							<label htmlFor={`${id}-title`} className='text-sm font-medium text-ink'>
								Title
							</label>
							<input
								id={`${id}-title`}
								value={draft.title}
								maxLength={TITLE_MAX}
								onChange={(e) => setTitle(e.target.value)}
								aria-invalid={!!show(errors.title) || undefined}
								aria-describedby={show(errors.title) ? `${id}-title-error` : undefined}
								className={cn(inputClass, 'mt-1.5')}
								placeholder='e.g. Pro'
							/>
							<FieldError id={`${id}-title-error`} message={show(errors.title)} />
						</div>

						<div>
							<label htmlFor={`${id}-code`} className='text-sm font-medium text-ink'>
								Code
							</label>
							<input
								id={`${id}-code`}
								value={draft.code}
								maxLength={CODE_MAX}
								readOnly={mode === 'edit'}
								disabled={mode === 'edit'}
								onChange={(e) => {
									setCodeTouched(true);
									set('code', e.target.value);
								}}
								aria-invalid={!!show(errors.code) || undefined}
								aria-describedby={`${id}-code-hint${show(errors.code) ? ` ${id}-code-error` : ''}`}
								className={cn(inputClass, 'mt-1.5 font-mono')}
								placeholder={mode === 'create' ? 'Generated from the title' : undefined}
								spellCheck={false}
								autoCapitalize='off'
							/>
							<p id={`${id}-code-hint`} className='mt-1 text-xs text-subtle'>
								{mode === 'edit'
									? 'Codes can’t be changed after a plan is created.'
									: 'Lowercase letters, numbers and hyphens. It can’t be changed later.'}
							</p>
							<FieldError id={`${id}-code-error`} message={show(errors.code)} />
						</div>

						<div>
							<div className='flex items-baseline justify-between gap-3'>
								<label htmlFor={`${id}-description`} className='text-sm font-medium text-ink'>
									Description <span className='font-normal text-subtle'>(optional)</span>
								</label>
								<span
									id={`${id}-description-count`}
									className={cn(
										'text-xs tabular-nums',
										descriptionLength > DESCRIPTION_MAX ? 'font-semibold text-danger' : 'text-subtle'
									)}>
									{descriptionLength}/{DESCRIPTION_MAX}
								</span>
							</div>
							<textarea
								id={`${id}-description`}
								value={draft.description}
								rows={3}
								onChange={(e) => set('description', e.target.value)}
								aria-invalid={!!errors.description || undefined}
								aria-describedby={`${id}-description-count${errors.description ? ` ${id}-description-error` : ''}`}
								className={cn(inputClass, 'mt-1.5 h-auto py-2.5')}
							/>
							<FieldError id={`${id}-description-error`} message={errors.description} />
						</div>

						<div className='grid gap-4 sm:grid-cols-2'>
							<div>
								<label htmlFor={`${id}-sort`} className='text-sm font-medium text-ink'>
									Sort order {mode === 'create' && <span className='font-normal text-subtle'>(optional)</span>}
								</label>
								<input
									id={`${id}-sort`}
									type='number'
									inputMode='numeric'
									step={1}
									value={draft.sortOrder}
									onChange={(e) => set('sortOrder', e.target.value)}
									aria-invalid={!!show(errors.sortOrder) || undefined}
									aria-describedby={`${id}-sort-hint${show(errors.sortOrder) ? ` ${id}-sort-error` : ''}`}
									className={cn(inputClass, 'mt-1.5')}
								/>
								<p id={`${id}-sort-hint`} className='mt-1 text-xs text-subtle'>
									Lower shows first.
								</p>
								<FieldError id={`${id}-sort-error`} message={show(errors.sortOrder)} />
							</div>
							<div>
								<span id={`${id}-active-label`} className='text-sm font-medium text-ink'>
									Active
								</span>
								<div className='mt-1.5 flex h-11 items-center gap-3'>
									<Switch
										checked={draft.isActive}
										onCheckedChange={(checked) => set('isActive', checked)}
										aria-labelledby={`${id}-active-label`}
										aria-describedby={`${id}-active-hint`}
									/>
									<span id={`${id}-active-hint`} className='text-xs text-subtle'>
										{draft.isActive ? 'On sale on the pricing page' : 'Hidden; no one can buy it'}
									</span>
								</div>
							</div>
						</div>
					</Card>

					<Card
						title='Price options'
						hint='One row per duration managers can buy. The monthly price and saving compare each option with the 1-month price.'
						actions={
							<button type='button' onClick={addRow} className={smallButtonClass}>
								<Plus className='h-3.5 w-3.5' />
								Add option
							</button>
						}>
						{draft.prices.length === 0 ? (
							<p className='rounded-xl border border-dashed border-danger/50 px-4 py-3 text-xs text-danger'>
								Add at least one price option.
							</p>
						) : (
							<ul className='flex flex-col gap-2'>
								{draft.prices.map((row, index) => (
									<PriceRowEditor
										key={row.id}
										row={row}
										index={index}
										allRows={draft.prices}
										errors={errors.rows[row.id]}
										showErrors={submitted}
										duplicate={duplicates.has(row.durationMonths.trim())}
										canRemove={draft.prices.length > 1}
										onChange={(patch) => updateRow(row.id, patch)}
										onRemove={() =>
											set(
												'prices',
												draft.prices.filter((r) => r.id !== row.id)
											)
										}
									/>
								))}
							</ul>
						)}
					</Card>
				</div>

				<Card
					title='Features'
					hint={
						featuresReady
							? `${draft.features.length} of ${featureOptions.length} selected. What this plan unlocks.`
							: 'What this plan unlocks.'
					}
					actions={
						featuresReady &&
						featureOptions.length > 0 && (
							<div className='flex gap-2'>
								<button
									type='button'
									onClick={() => set('features', featureOptions.map((f) => f.key))}
									className={smallButtonClass}>
									Select all
								</button>
								<button type='button' onClick={() => set('features', [])} className={smallButtonClass}>
									Clear
								</button>
							</div>
						)
					}>
					{features.error ? (
						<QueryError error={features.error} onRetry={features.refetch} />
					) : !featuresReady ? (
						<div className='flex flex-col gap-2' aria-busy>
							{Array.from({ length: 5 }, (_, i) => (
								<Skeleton key={i} className='h-14 w-full' />
							))}
						</div>
					) : featureOptions.length === 0 ? (
						<TableMessage
							title='No features to choose from'
							info='The backend doesn’t list any paid features yet. You can still save the plan and add features later.'
						/>
					) : (
						<FeatureChecklist
							options={featureOptions}
							selected={draft.features}
							onChange={(keys) => set('features', keys)}
						/>
					)}
				</Card>
			</div>

			<div className='sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-[#F7F7F7]/95 px-4 py-3 backdrop-blur'>
				{!featuresReady && !features.error && (
					<span className='mr-auto text-xs text-subtle'>Loading features…</span>
				)}
				{features.error && (
					<span className='mr-auto text-xs text-danger'>Features need to load before you can save.</span>
				)}
				{unchanged && <span className='mr-auto text-xs text-subtle'>No changes yet.</span>}
				<Link
					href={returnTo}
					aria-disabled={saving || undefined}
					className={cn(secondaryButtonClass, saving && 'pointer-events-none opacity-50')}>
					Cancel
				</Link>
				<button type='submit' disabled={saving || !featuresReady || unchanged} className={primaryButtonClass}>
					{saving && <Loader2 className='h-4 w-4 animate-spin' aria-hidden />}
					{saving ? 'Saving…' : plan ? 'Save changes' : 'Create plan'}
				</button>
			</div>
		</form>
	);
};

export default PlanForm;

// Route wrappers

export const NewPlan = () => <PlanForm returnTo={PLANS_HOME} />;

/** Loads the plan from the list (there's no single-plan endpoint) and edits it. */
export const EditPlan = ({ planId, from }: { planId: string; from?: string }) => {
	const { data, error, isLoading, refetch } = useListPlansQuery();
	const returnTo = from === 'detail' ? planHref(planId) : PLANS_HOME;

	if (error) {
		return (
			<div className='rounded-[20px] bg-surface-raised ring-1 ring-black/[0.06]'>
				<QueryError error={error} onRetry={refetch} />
			</div>
		);
	}

	if (isLoading || !data) {
		return (
			<div className='grid gap-4 lg:grid-cols-2' aria-busy>
				<Skeleton className='h-[28rem] w-full rounded-3xl' />
				<Skeleton className='h-[28rem] w-full rounded-3xl' />
			</div>
		);
	}

	const plan = data.find((p) => p._id === planId);
	if (!plan) {
		return (
			<div className='rounded-[20px] bg-surface-raised ring-1 ring-black/[0.06]'>
				<TableMessage
					title='Plan not found'
					info='It may have been created on another environment, or the link is wrong.'
					action={
						<Link href={PLANS_HOME} className={secondaryButtonClass}>
							Back to plans
						</Link>
					}
				/>
			</div>
		);
	}

	// Keyed so a refetch after saving elsewhere doesn't reset an open draft mid-edit.
	return <PlanForm key={plan._id} plan={plan} returnTo={returnTo} />;
};
