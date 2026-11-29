// Mirrors the backend's Permission enum (turftribe-backend
// src/constants/permissions.ts). Each one unlocks a single manager page.
export type Permission =
	| 'dashboard'
	| 'games'
	| 'members'
	| 'payments'
	| 'subscription'
	| 'settings'
	| 'profile';

// Mirrors the backend's PlatformPermission enum (same file). Login returns
// the ones the user's platform role grants as `platformPermissions`; the
// backend enforces them on every request, so these only shape the UI.
export const PLATFORM_PERMISSIONS = [
	'platform:overview',
	'platform:communities',
	'platform:users',
	'platform:payments',
	'platform:payouts',
	'platform:subscriptions',
	'platform:sports',
	'platform:merch',
] as const;

export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];

// Shapes the UI only. Most pages show to everyone and let a refused request
// show "no access"; the few that hide (KYC) ask this. Superadmins hold every
// permission on the backend, so an older session without the list still counts.
export const hasPlatformPermission = (
	user: { role?: string | null; platformPermissions?: PlatformPermission[] } | null | undefined,
	permission: PlatformPermission
) => user?.role === 'superadmin' || Boolean(user?.platformPermissions?.includes(permission));
