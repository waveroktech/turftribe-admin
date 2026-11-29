'use client';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import LoadingButton from '@/components/ui/loading-button';

/**
 * A yes/no question before a consequential change. Radix handles focus
 * trapping, Escape and returning focus to the trigger.
 */
const ConfirmDialog = ({
	open,
	title,
	description,
	confirmLabel,
	destructive,
	loading,
	onConfirm,
	onCancel,
}: {
	open: boolean;
	title: React.ReactNode;
	description: React.ReactNode;
	confirmLabel: string;
	destructive?: boolean;
	loading?: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => (
	<Dialog open={open} onOpenChange={(next) => !next && !loading && onCancel()}>
		<DialogContent className='max-w-md rounded-3xl p-6'>
			<DialogTitle className='text-lg font-semibold leading-snug text-primary-black'>{title}</DialogTitle>
			<DialogDescription className='text-sm text-neutral-500'>{description}</DialogDescription>
			<div className='mt-2 flex gap-3'>
				<button
					type='button'
					onClick={onCancel}
					disabled={loading}
					className='h-12 flex-1 rounded-full bg-[#F6F6F6] text-sm font-medium text-primary-black hover:bg-[#EFEFEF] disabled:opacity-50'>
					Cancel
				</button>
				<LoadingButton
					variant={destructive ? 'destructive' : 'secondary'}
					loading={!!loading}
					onClick={onConfirm}
					className='h-12 flex-1 rounded-full'>
					{confirmLabel}
				</LoadingButton>
			</div>
		</DialogContent>
	</Dialog>
);

export default ConfirmDialog;
