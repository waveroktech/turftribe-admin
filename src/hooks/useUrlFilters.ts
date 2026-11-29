'use client';

import { useCallback, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export const PAGE_SIZES = [25, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 25;

type FilterValue = string | number | undefined;

type Options<F> = {
	/** Keys read back as numbers. Keys whose default is a number already are. */
	numbers?: (keyof F)[];
};

/**
 * Keeps a view's filters, page and page size in the query string, so the view
 * can be shared and survives a refresh.
 *
 * Values equal to their default are left out of the URL. Changing any filter
 * goes back to page 1. Pages that use this must render inside <Suspense>
 * (the subscriptions layout already does).
 *
 *   const { filters, setFilters, page, setPage, limit, setLimit } =
 *     useUrlFilters<{ status?: PaymentStatus; search?: string }>({});
 */
export function useUrlFilters<F extends Record<string, FilterValue>>(defaults: F, options: Options<F> = {}) {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	// Callers usually pass an object literal; key on its contents, not identity.
	const defaultsKey = JSON.stringify(defaults);
	const numbersKey = (options.numbers ?? []).join(',');

	const filters = useMemo(() => {
		const parsed: Record<string, FilterValue> = { ...defaults };
		const numeric = new Set<string>((options.numbers ?? []).map(String));
		searchParams.forEach((raw, key) => {
			if (key === 'page' || key === 'limit' || raw === '') return;
			if (numeric.has(key) || typeof defaults[key] === 'number') {
				const n = Number(raw);
				if (Number.isFinite(n)) parsed[key] = n;
			} else {
				parsed[key] = raw;
			}
		});
		return parsed as F;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [searchParams, defaultsKey, numbersKey]);

	const pageParam = Number(searchParams.get('page'));
	const page = Number.isInteger(pageParam) && pageParam >= 1 ? pageParam : 1;

	const limitParam = Number(searchParams.get('limit'));
	const limit: PageSize = (PAGE_SIZES as readonly number[]).includes(limitParam)
		? (limitParam as PageSize)
		: DEFAULT_PAGE_SIZE;

	const write = useCallback(
		(next: URLSearchParams) => {
			const qs = next.toString();
			router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
		},
		[router, pathname]
	);

	/** Merge a patch into the filters and go back to page 1. undefined or '' clears a key. */
	const setFilters = useCallback(
		(patch: Partial<F>) => {
			const next = new URLSearchParams(searchParams.toString());
			for (const [key, value] of Object.entries(patch)) {
				if (value === undefined || value === '' || value === defaults[key]) next.delete(key);
				else next.set(key, String(value));
			}
			next.delete('page');
			write(next);
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[searchParams, write, defaultsKey]
	);

	const setPage = useCallback(
		(nextPage: number) => {
			const next = new URLSearchParams(searchParams.toString());
			if (nextPage <= 1) next.delete('page');
			else next.set('page', String(nextPage));
			write(next);
		},
		[searchParams, write]
	);

	/** Change the page size and go back to page 1. */
	const setLimit = useCallback(
		(nextLimit: PageSize) => {
			const next = new URLSearchParams(searchParams.toString());
			if (nextLimit === DEFAULT_PAGE_SIZE) next.delete('limit');
			else next.set('limit', String(nextLimit));
			next.delete('page');
			write(next);
		},
		[searchParams, write]
	);

	/** Clear every filter and the page; keep the page size. */
	const reset = useCallback(() => {
		const next = new URLSearchParams();
		const keptLimit = searchParams.get('limit');
		if (keptLimit) next.set('limit', keptLimit);
		write(next);
	}, [searchParams, write]);

	const isFiltered = useMemo(
		() => Object.keys(filters).some((key) => filters[key] !== defaults[key]),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[filters, defaultsKey]
	);

	return { filters, setFilters, page, setPage, limit, setLimit, reset, isFiltered };
}
