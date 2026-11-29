'use client';

import { useState } from 'react';
import { useUpdatePlanMutation } from '@/features/subscriptions/subscriptionsApi';
import type { Plan } from '@/features/subscriptions/types';
import { notify } from '@/lib/notify';
import ConfirmDialog from '@/components/confirm-dialog';

/**
 * The enable/disable switch's behaviour, shared by the plans list and plan
 * detail. Enabling saves at once; disabling asks first. The cached plan list
 * flips immediately and rolls back if the request fails (see updatePlan).
 *
 *   const toggle = usePlanToggle();
 *   <Switch checked={plan.isActive} disabled={toggle.isToggling(plan._id)}
 *     onCheckedChange={(on) => toggle.request(plan, on)} />
 *   {toggle.dialog}
 */
export const usePlanToggle = () => {
	const [updatePlan] = useUpdatePlanMutation();
	const [toggling, setToggling] = useState<Set<string>>(new Set());
	const [confirmDisable, setConfirmDisable] = useState<Plan | null>(null);

	const setActive = async (plan: Plan, isActive: boolean) => {
		setToggling((current) => new Set(current).add(plan._id));
		try {
			await updatePlan({ id: plan._id, body: { isActive } }).unwrap();
			notify.success(isActive ? `${plan.title} is live on the pricing page.` : `${plan.title} is disabled.`);
		} catch (err) {
			notify.error(err, `Couldn’t ${isActive ? 'enable' : 'disable'} ${plan.title}.`);
		} finally {
			setToggling((current) => {
				const next = new Set(current);
				next.delete(plan._id);
				return next;
			});
		}
	};

	const request = (plan: Plan, isActive: boolean) => (isActive ? setActive(plan, true) : setConfirmDisable(plan));

	const dialog = (
		<ConfirmDialog
			open={!!confirmDisable}
			destructive
			confirmLabel='Disable plan'
			title={
				<>
					Disable <em className='font-bold'>{confirmDisable?.title}</em>?
				</>
			}
			description='It will be hidden from the pricing page and no one can buy it. Communities already on this plan keep access until their period ends.'
			onCancel={() => setConfirmDisable(null)}
			onConfirm={() => {
				const plan = confirmDisable;
				setConfirmDisable(null);
				if (plan) setActive(plan, false);
			}}
		/>
	);

	return { request, isToggling: (id: string) => toggling.has(id), dialog };
};
