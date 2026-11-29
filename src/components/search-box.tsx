'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/utils';

/** A labelled search input. The label is visually hidden. */
export const SearchBox = ({
	value,
	onChange,
	label,
	placeholder,
	className,
}: {
	value: string;
	onChange: (value: string) => void;
	label: string;
	placeholder: string;
	className?: string;
}) => {
	const id = useId();
	return (
		<div
			className={cn(
				'flex h-11 w-full max-w-[20rem] items-center gap-2 rounded-full border border-line bg-white px-3.5 focus-within:border-ink',
				className
			)}>
			<Search className='h-4 w-4 shrink-0 text-subtle' aria-hidden />
			<label htmlFor={id} className='sr-only'>
				{label}
			</label>
			<input
				id={id}
				type='search'
				value={value}
				onChange={(e) => onChange(e.target.value)}
				placeholder={placeholder}
				className='h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-subtle'
			/>
		</div>
	);
};

/**
 * Ties a search box to a URL filter: the box updates as the admin types, the
 * URL (and so the request) after `delay` ms. When the URL changes from
 * elsewhere (Clear filters, the back button, a link) the box follows it,
 * without clobbering what the admin is mid-way through typing.
 */
export const useDebouncedUrlSearch = (
	urlValue: string | undefined,
	setUrlValue: (value: string) => void,
	delay = 300
) => {
	const [input, setInput] = useState(urlValue ?? '');
	const debounced = useDebounce(input.trim(), delay);
	const pushed = useRef(urlValue ?? '');

	useEffect(() => {
		if (debounced === (urlValue ?? '')) return;
		pushed.current = debounced;
		setUrlValue(debounced);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [debounced]);

	useEffect(() => {
		const fromUrl = urlValue ?? '';
		if (fromUrl !== pushed.current) {
			pushed.current = fromUrl;
			setInput(fromUrl);
		}
	}, [urlValue]);

	return [input, setInput] as const;
};
