import type { FeatureKey, Plan, PlanPayload, PlanPrice, PlanUpdate } from '@/features/subscriptions/types';
import { formatMoney } from '@/components/formatters';
import { SUBSCRIPTIONS_HOME } from '@/lib/admin';

export const PLANS_HOME = `${SUBSCRIPTIONS_HOME}/plans`;
export const NEW_PLAN_HREF = `${PLANS_HOME}/new`;
export const planHref = (id: string) => `${PLANS_HOME}/${id}`;
/** from=detail sends the admin back to the plan's detail page after saving. */
export const editPlanHref = (id: string, from?: 'detail') =>
	`${PLANS_HOME}/${id}/edit${from ? `?from=${from}` : ''}`;

// Limits from PlanPayload; the backend enforces the same.
export const TITLE_MAX = 100;
export const CODE_MAX = 50;
export const DESCRIPTION_MAX = 500;
export const CODE_PATTERN = /^[a-z0-9-]+$/;

export const durationLabel = (months: number) => `${months} mo`;

/** "1 mo · ₦15,000 / 12 mo · ₦150,000" */
export const priceOptionsLabel = (prices: PlanPrice[]) =>
	prices.length === 0
		? '—'
		: [...prices]
				.sort((a, b) => a.durationMonths - b.durationMonths)
				.map((price) => `${durationLabel(price.durationMonths)} · ${formatMoney(price.amount)}`)
				.join(' / ');

export const monthlyPrice = (price: PlanPrice) => price.amount / price.durationMonths;

/** "₦12,500/mo" */
export const monthlyLabel = (price: PlanPrice) => `${formatMoney(monthlyPrice(price))}/mo`;

/**
 * How much cheaper per month this option is than the 1-month option, as a
 * whole percentage. Negative when it costs more. null when there's nothing to
 * compare against (no 1-month option, a free 1-month option, or this is it).
 */
export const savingsVsMonthly = (price: PlanPrice, prices: PlanPrice[]) => {
	const oneMonth = prices.find((p) => p.durationMonths === 1);
	if (!oneMonth || oneMonth.amount <= 0 || price.durationMonths === 1) return null;
	return Math.round((1 - monthlyPrice(price) / oneMonth.amount) * 100);
};

export const savingsLabel = (pct: number | null) =>
	pct === null ? null : pct > 0 ? `Save ${pct}%` : pct < 0 ? `${-pct}% more per month` : 'Same as monthly';

/** Lowercase letters, numbers and hyphens, at most 50 characters. */
export const slugify = (value: string) =>
	value
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, CODE_MAX)
		.replace(/-+$/g, '');

export const sortPlans = (plans: Plan[]) =>
	[...plans].sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));

// Form state

export type PriceRow = { id: string; durationMonths: string; amount: string };

export type PlanDraft = {
	title: string;
	code: string;
	description: string;
	sortOrder: string;
	isActive: boolean;
	prices: PriceRow[];
	features: FeatureKey[];
};

let rowSeq = 0;
export const newPriceRow = (durationMonths = '', amount = ''): PriceRow => ({
	id: `price-${++rowSeq}`,
	durationMonths,
	amount,
});

export const blankDraft = (): PlanDraft => ({
	title: '',
	code: '',
	description: '',
	sortOrder: '',
	isActive: true,
	prices: [newPriceRow('1')],
	features: [],
});

export const draftFromPlan = (plan: Plan): PlanDraft => ({
	title: plan.title,
	code: plan.code,
	description: plan.description ?? '',
	sortOrder: String(plan.sortOrder),
	isActive: plan.isActive,
	prices: plan.prices.map((p) => newPriceRow(String(p.durationMonths), String(p.amount))),
	features: plan.features.map((f) => f.key),
});

const isWholeNumber = (value: string) => /^-?\d+$/.test(value.trim());

/** Rows that parse cleanly, for the live monthly/savings hints. */
export const parsedPrice = (row: PriceRow): PlanPrice | null => {
	const durationMonths = Number(row.durationMonths);
	const amount = Number(row.amount);
	if (!isWholeNumber(row.durationMonths) || durationMonths < 1) return null;
	if (row.amount.trim() === '' || !Number.isFinite(amount) || amount < 0) return null;
	return { durationMonths, amount };
};

/** Durations used by more than one row. Flagged inline as the admin types. */
export const duplicateDurations = (rows: PriceRow[]) => {
	const seen = new Map<string, number>();
	for (const row of rows) {
		const key = row.durationMonths.trim();
		if (key) seen.set(key, (seen.get(key) ?? 0) + 1);
	}
	return new Set([...seen].filter(([, n]) => n > 1).map(([key]) => key));
};

export type DraftErrors = {
	title?: string;
	code?: string;
	description?: string;
	sortOrder?: string;
	prices?: string;
	rows: Record<string, { durationMonths?: string; amount?: string }>;
};

export const hasErrors = (errors: DraftErrors) =>
	!!(errors.title || errors.code || errors.description || errors.sortOrder || errors.prices) ||
	Object.values(errors.rows).some((row) => row.durationMonths || row.amount);

// The rules from PlanPayload.
export const validateDraft = (draft: PlanDraft, mode: 'create' | 'edit'): DraftErrors => {
	const errors: DraftErrors = { rows: {} };
	const title = draft.title.trim();
	const code = draft.code.trim();

	if (!title) errors.title = 'Give the plan a title.';
	else if (title.length > TITLE_MAX) errors.title = `Keep the title to ${TITLE_MAX} characters or fewer.`;

	if (mode === 'create' && code) {
		if (code.length > CODE_MAX) errors.code = `Keep the code to ${CODE_MAX} characters or fewer.`;
		else if (!CODE_PATTERN.test(code)) errors.code = 'Use only lowercase letters, numbers and hyphens.';
	}

	if (draft.description.trim().length > DESCRIPTION_MAX)
		errors.description = `Keep the description to ${DESCRIPTION_MAX} characters or fewer.`;

	// Optional on create (the backend picks one); an existing plan always has one.
	if (draft.sortOrder.trim() === '') {
		if (mode === 'edit') errors.sortOrder = 'Enter a whole number.';
	} else if (!isWholeNumber(draft.sortOrder)) errors.sortOrder = 'Enter a whole number.';

	if (draft.prices.length === 0) errors.prices = 'Add at least one price option.';
	const duplicates = duplicateDurations(draft.prices);
	for (const row of draft.prices) {
		const rowErrors: DraftErrors['rows'][string] = {};
		const months = row.durationMonths.trim();
		if (!months) rowErrors.durationMonths = 'Enter a duration.';
		else if (!isWholeNumber(months) || Number(months) < 1) rowErrors.durationMonths = 'Use a whole number of months, 1 or more.';
		else if (duplicates.has(months)) rowErrors.durationMonths = `Another option is already ${months} ${months === '1' ? 'month' : 'months'}.`;

		const amount = row.amount.trim();
		if (!amount) rowErrors.amount = 'Enter an amount.';
		else if (!Number.isFinite(Number(amount)) || Number(amount) < 0) rowErrors.amount = 'Enter ₦0 or more.';
		else if (!Number.isInteger(Number(amount))) rowErrors.amount = 'Use whole Naira.';

		if (rowErrors.durationMonths || rowErrors.amount) errors.rows[row.id] = rowErrors;
	}

	return errors;
};

const pricesFromDraft = (draft: PlanDraft): PlanPrice[] =>
	draft.prices
		.map((row) => ({ durationMonths: Number(row.durationMonths), amount: Number(row.amount) }))
		.sort((a, b) => a.durationMonths - b.durationMonths);

/** The create payload. Call only once validateDraft passes. */
export const toCreatePayload = (draft: PlanDraft): PlanPayload => {
	const description = draft.description.trim();
	const code = draft.code.trim();
	return {
		title: draft.title.trim(),
		...(code && { code }),
		...(description && { description }),
		prices: pricesFromDraft(draft),
		features: [...new Set(draft.features)],
		...(draft.sortOrder.trim() !== '' && { sortOrder: Number(draft.sortOrder) }),
		isActive: draft.isActive,
	};
};

const samePrices = (a: PlanPrice[], b: PlanPrice[]) => {
	const sort = (list: PlanPrice[]) => [...list].sort((x, y) => x.durationMonths - y.durationMonths);
	const [x, y] = [sort(a), sort(b)];
	return x.length === y.length && x.every((p, i) => p.durationMonths === y[i].durationMonths && p.amount === y[i].amount);
};

const sameKeys = (a: FeatureKey[], b: FeatureKey[]) => {
	const x = new Set(a);
	return x.size === new Set(b).size && b.every((key) => x.has(key));
};

/**
 * Only the fields that changed. prices and features replace what's stored,
 * so when either changes the whole list is sent.
 */
export const toUpdatePayload = (draft: PlanDraft, plan: Plan): PlanUpdate => {
	const update: PlanUpdate = {};
	const title = draft.title.trim();
	const description = draft.description.trim();
	const sortOrder = Number(draft.sortOrder);
	const prices = pricesFromDraft(draft);
	const features = [...new Set(draft.features)];

	if (title !== plan.title) update.title = title;
	if (description !== (plan.description ?? '')) update.description = description;
	if (sortOrder !== plan.sortOrder) update.sortOrder = sortOrder;
	if (draft.isActive !== plan.isActive) update.isActive = draft.isActive;
	if (!samePrices(prices, plan.prices)) update.prices = prices;
	if (!sameKeys(features, plan.features.map((f) => f.key))) update.features = features;
	return update;
};
