'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useGetAdminKycQueueQuery } from '@/features/admin/adminApi';
import { AdminKycRow, KycStatus } from '@/features/admin/types';
import { selectUser } from '@/features/auth/authSlice';
import { useAppSelector } from '@/lib/hooks';
import { hasPlatformPermission } from '@/lib/permissions';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/utils';

import NavWrapper from '@/shared/nav-wrapper';
import AppSearch from '@/components/ui/app-search';
import Pagination from '@/components/pagination';
import RecordTable, { Column } from '../../manager/payment-collection/record-table';
import { AdminQueryState, EmptyRows, PAGE_SIZE, RowsSkeleton, Toolbar, count } from '../shared';
import { FieldChips, KycStatusPill, submittedLabel } from './shared';

type Tab = KycStatus | 'all';

const TABS: { value: Tab; label: string; empty: string }[] = [
	{ value: 'pending', label: 'Pending', empty: 'Nothing waiting for review.' },
	{ value: 'approved', label: 'Approved', empty: 'No approved submissions yet.' },
	{ value: 'rejected', label: 'Rejected', empty: 'No rejected submissions.' },
	{ value: 'all', label: 'All', empty: 'No KYC submissions yet.' },
];

// Platform admins need platform:communities; without it the page shows the
// standard no-access state and never asks for the queue.
const NO_ACCESS = { status: 403 };

export const kycHref = (communityId: string) => `/admin/kyc/${communityId}`;

const AdminKycQueue = () => {
	const router = useRouter();
	const allowed = hasPlatformPermission(useAppSelector(selectUser), 'platform:communities');

	const [tab, setTab] = useState<Tab>('pending');
	const [search, setSearch] = useState('');
	const [page, setPage] = useState(1);
	const debouncedSearch = useDebounce(search.trim(), 400);

	// The backend orders rows: pending oldest first (a queue), the rest newest
	// first. Don't re-sort here.
	const { data, error, isLoading, isFetching, refetch } = useGetAdminKycQueueQuery(
		{ status: tab, q: debouncedSearch, page, limit: PAGE_SIZE },
		{ skip: !allowed }
	);
	const rows = data?.data ?? [];
	const open = (row: AdminKycRow) => router.push(kycHref(row.communityId));

	const columns: Column<AdminKycRow>[] = [
		{
			key: 'community',
			header: 'Community',
			cell: (row) => <p className='max-w-[14rem] truncate font-semibold capitalize'>{row.communityName}</p>,
		},
		{
			key: 'manager',
			header: 'Manager',
			cell: (row) =>
				row.manager ? (
					<div className='min-w-0'>
						<p className='max-w-[12rem] truncate capitalize'>{row.manager.name}</p>
						<p className='max-w-[12rem] truncate text-xs text-subtle'>{row.manager.email}</p>
					</div>
				) : (
					<span className='text-subtle'>—</span>
				),
		},
		{
			key: 'submitted',
			header: 'Submitted',
			cell: (row) => <span className={cn(!row.submittedAt && 'text-subtle')}>{submittedLabel(row.submittedAt)}</span>,
		},
		{ key: 'status', header: 'Status', cell: (row) => <KycStatusPill status={row.status} /> },
		{ key: 'fields', header: 'Fields', cell: (row) => <FieldChips fields={row.fields} /> },
	];

	if (!allowed) {
		return (
			<NavWrapper title='KYC'>
				<AdminQueryState error={NO_ACCESS} endpoint='GET /admin/kyc' className='mt-4' />
			</NavWrapper>
		);
	}

	const current = TABS.find((t) => t.value === tab)!;

	return (
		<NavWrapper title='KYC'>
			<div className='mt-2 flex flex-col gap-4 pb-10 md:mt-4'>
				<div
					role='tablist'
					aria-label='Submission status'
					className='flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-black/[0.06]'>
					{TABS.map((t) => (
						<button
							key={t.value}
							role='tab'
							aria-selected={tab === t.value}
							onClick={() => {
								setTab(t.value);
								setPage(1);
							}}
							className={cn(
								'shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors',
								tab === t.value ? 'bg-ink text-white' : 'text-subtle hover:text-ink'
							)}>
							{t.label}
						</button>
					))}
				</div>

				<Toolbar>
					<AppSearch
						value={search}
						onChange={(value) => {
							setSearch(value);
							setPage(1);
						}}
						placeholder='Search by community or manager'
					/>
					{data && (
						<p className='ml-auto text-xs text-subtle'>
							{count(data.pagination.total)} submission{data.pagination.total === 1 ? '' : 's'}
							{tab === 'pending' && ' · oldest first'}
						</p>
					)}
				</Toolbar>

				{error ? (
					<AdminQueryState error={error} endpoint='GET /admin/kyc' onRetry={refetch} />
				) : isLoading ? (
					<RowsSkeleton />
				) : rows.length === 0 ? (
					<EmptyRows
						title='No submissions found'
						info={debouncedSearch ? 'Try a different search.' : current.empty}
					/>
				) : (
					<div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
						<RecordTable
							rows={rows}
							columns={columns}
							rowKey={(row) => row.communityId}
							onRowClick={open}
							mobile={(row) => ({
								title: row.communityName,
								meta: [row.manager?.name, submittedLabel(row.submittedAt)].filter(Boolean).join(' · '),
								value: <KycStatusPill status={row.status} />,
								extra: <FieldChips fields={row.fields} />,
							})}
						/>
						{data && data.pagination.total > PAGE_SIZE && (
							<Pagination
								totalItems={data.pagination.total}
								itemsPerPage={PAGE_SIZE}
								currentPage={page}
								onPageChange={setPage}
							/>
						)}
					</div>
				)}
			</div>
		</NavWrapper>
	);
};

export default AdminKycQueue;
