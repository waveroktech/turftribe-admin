import { toast } from 'sonner';

type QueryError = { status?: number | string; data?: { message?: string } } | undefined;

/**
 * The human-readable message from a failed request. Backend messages are
 * written for people, so they're shown exactly as sent.
 */
export const apiErrorMessage = (error: unknown, fallback = 'Something went wrong. Try again in a moment.') => {
	const message = (error as QueryError)?.data?.message;
	return typeof message === 'string' && message.trim() ? message : fallback;
};

export const errorStatus = (error: unknown) => (error as QueryError)?.status;

export const isForbidden = (error: unknown) => errorStatus(error) === 403;

/** Success, warning and error toasts. */
export const notify = {
	success: (message: string) => toast.success(message),
	warning: (message: string) => toast.warning(message),
	error: (error: unknown, fallback?: string) => toast.error(apiErrorMessage(error, fallback)),
};
