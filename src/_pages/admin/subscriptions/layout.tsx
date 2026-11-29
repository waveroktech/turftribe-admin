'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useListFeaturesQuery } from '@/features/subscriptions/subscriptionsApi';
import { selectUser } from '@/features/auth/authSlice';
import { useAppSelector } from '@/lib/hooks';
import { hasPlatformPermission } from '@/lib/permissions';
import { isForbidden } from '@/lib/notify';
import { cn } from '@/lib/utils';

import NavWrapper from '@/shared/nav-wrapper';
import { SUBSCRIPTIONS_HOME, SUBSCRIPTION_TABS, SubscriptionsNoAccess } from './shared';

/*
 * Shell for every /admin/subscriptions page: the title, the tabs and the
 * access gate. Without platform:subscriptions on the session nothing is
 * requested. Otherwise the features list (which Plans and Payments need
 * anyway) doubles as the access check: a 403 there replaces the whole
 * section with the no-access state.
 */
const SubscriptionsLayout = ({ children }: { children: React.ReactNode }) => {
	const pathname = usePathname();
	const allowed = hasPlatformPermission(useAppSelector(selectUser), 'platform:subscriptions');
	const { error } = useListFeaturesQuery(undefined, { skip: !allowed });
	const denied = !allowed || isForbidden(error);

	const isActive = (href: string) =>
		href === SUBSCRIPTIONS_HOME ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

	return (
		<NavWrapper title='Subscriptions'>
			{denied ? (
				<SubscriptionsNoAccess />
			) : (
				<div className='mt-2 flex flex-col gap-4 pb-10 md:mt-4'>
					<nav aria-label='Subscriptions sections'>
						<ul className='flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-black/[0.06]'>
							{SUBSCRIPTION_TABS.map((tab) => {
								const active = isActive(tab.href);
								return (
									<li key={tab.href} className='shrink-0'>
										<Link
											href={tab.href}
											aria-current={active ? 'page' : undefined}
											className={cn(
												'block rounded-full px-4 py-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink/30',
												active ? 'bg-ink text-white' : 'text-subtle hover:text-ink'
											)}>
											{tab.label}
										</Link>
									</li>
								);
							})}
						</ul>
					</nav>
					{children}
				</div>
			)}
		</NavWrapper>
	);
};

export default SubscriptionsLayout;
