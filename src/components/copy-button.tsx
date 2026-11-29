'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { notify } from '@/lib/notify';
import { cn } from '@/lib/utils';

/** Copies a value to the clipboard. Doesn't open the row it sits in. */
const CopyButton = ({ value, label, className }: { value: string; label: string; className?: string }) => {
	const [copied, setCopied] = useState(false);

	const copy = async (event: React.MouseEvent) => {
		event.stopPropagation();
		try {
			await navigator.clipboard.writeText(value);
			setCopied(true);
			notify.success(`${label} copied.`);
			setTimeout(() => setCopied(false), 1500);
		} catch {
			notify.error(undefined, `Couldn’t copy the ${label.toLowerCase()}. Select it and copy it instead.`);
		}
	};

	return (
		<button
			type='button'
			onClick={copy}
			onKeyDown={(e) => e.stopPropagation()}
			aria-label={`Copy ${label.toLowerCase()} ${value}`}
			className={cn(
				'grid h-7 w-7 shrink-0 place-items-center rounded-md text-subtle transition-colors hover:bg-black/[0.05] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30',
				className
			)}>
			{copied ? <Check className='h-3.5 w-3.5 text-success' /> : <Copy className='h-3.5 w-3.5' />}
		</button>
	);
};

export default CopyButton;
