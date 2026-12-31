import {Dialog, DialogContent, DialogHeader} from '@/components/ui/dialog';
import {Spinner} from '@/components/ui/spinner';
import React, {lazy, Suspense} from 'react';

const ManageSessions = lazy(() => import('./ManageSessions'));

interface Props {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export default function ManageSessionsDialog({open, onOpenChange}: Props) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				width={520}
				className="flex max-h-[calc(100dvh-6rem)] flex-col p-4 sm:p-6"
				onOpenAutoFocus={(event) => {
					event.preventDefault();
					if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
				}}
			>
				<DialogHeader title="Manage Sessions" className="mb-5" />
				<Suspense fallback={<Spinner className="mx-auto my-6" />}>
					<ManageSessions />
				</Suspense>
			</DialogContent>
		</Dialog>
	);
}
