import EloRefund, {RefundHistory} from '@/components/admin/manage-user/EloRefund';
import {Button} from '@/components/ui/button';
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogHeader,
	DialogTrigger,
} from '@/components/ui/dialog';
import {Field, FieldError, FieldLabel} from '@/components/ui/field';
import {Spinner} from '@/components/ui/spinner';
import {Textarea} from '@/components/ui/textarea';
import {generateUUID} from '@/shared/code';
import {AdminUser} from '@/types/admin';
import {Serialized} from '@/types/serialized';
import {api} from '@/util/api';
import {toastError, toastSuccess} from '@/util/toast';
import {Warning} from 'phosphor-react';
import React, {useId, useState} from 'react';

interface Props {
	user: Pick<AdminUser, 'id' | 'username' | 'email'>;
	updateUser: () => void;
}

export default function WarnUser({user, updateUser}: Props) {
	const fieldId = useId();
	const [warningId, setWarningId] = useState<string | null>(null);
	const [reason, setReason] = useState('');
	const [refundMatchIds, setRefundMatchIds] = useState<string[] | null>(null);
	const name = user.username || user.email;
	const warn = api.admin.warnUser.useMutation({
		onSuccess: ({email_status}) => {
			setWarningId(null);
			updateUser();
			if (email_status === 'FAILED') {
				toastError('In-app warning sent. Email failed. Retry it in Warning history.');
			} else if (email_status === 'PENDING') {
				toastSuccess('In-app warning sent. Email is pending.');
			} else {
				toastSuccess(`Warning sent to ${name} in CubeDesk and by email.`);
			}
		},
	});

	return (
		<Dialog
			open={!!warningId}
			onOpenChange={(open) => {
				if (warn.isPending) return;
				warn.reset();
				setReason('');
				setRefundMatchIds(null);
				setWarningId(open ? generateUUID() : null);
			}}
		>
			<DialogTrigger asChild>
				<Button variant="outline">
					<Warning weight="fill" className="text-warning" aria-hidden />
					Warn user
				</Button>
			</DialogTrigger>
			<DialogContent width={500} className="rounded-2xl" hideCloseButton={warn.isPending}>
				<DialogHeader
					title={`Warn ${name}`}
					description="We’ll send this message in CubeDesk and by email. A warning won’t change the user’s account status."
					className="[&_p]:text-text/65 mb-5 break-words [&_p]:mt-2 [&_p]:mb-0 [&_p]:text-sm"
				/>
				<Field>
					<div className="flex items-center justify-between">
						<FieldLabel htmlFor={fieldId}>Warning message</FieldLabel>
						<span className="text-text/50 text-xs tabular-nums">
							{reason.length}/1000
						</span>
					</div>
					<Textarea
						id={fieldId}
						value={reason}
						disabled={warn.isPending}
						maxLength={1000}
						rows={5}
						placeholder="Explain what happened and what the user needs to change."
						onChange={(event) => setReason(event.target.value)}
					/>
				</Field>
				<EloRefund
					userId={user.id}
					selected={refundMatchIds}
					onChange={setRefundMatchIds}
					disabled={warn.isPending}
				/>
				<FieldError>{warn.error?.message}</FieldError>
				<div className="mt-5 flex justify-end gap-2">
					<DialogClose asChild>
						<Button variant="ghost" disabled={warn.isPending}>
							Cancel
						</Button>
					</DialogClose>
					<Button
						disabled={!reason.trim() || warn.isPending || refundMatchIds?.length === 0}
						aria-busy={warn.isPending}
						onClick={() => {
							if (warningId)
								warn.mutate({
									userId: user.id,
									warningId,
									reason,
									refundMatchIds: refundMatchIds ?? [],
								});
						}}
					>
						{warn.isPending && <Spinner aria-hidden />}
						Send warning
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}

export function WarningDelivery({
	warning,
	updateUser,
}: {
	warning: Serialized<AdminUser>['warnings'][number];
	updateUser: () => void;
}) {
	const retry = api.admin.retryWarningEmail.useMutation({
		onSuccess: ({email_status}) => {
			if (email_status === 'SENT') toastSuccess('Warning email sent.');
			else toastError('Could not send the warning email. Please try again later.');
		},
		onError: toastError,
		onSettled: updateUser,
	});

	return (
		<>
			<RefundHistory ids={warning.refunded_match_ids} />
			{warning.created_by?.username && `By ${warning.created_by.username} · `}
			{warning.email_status === 'FAILED' ? (
				<>
					<span className="text-error">Email failed</span>
					<Button
						variant="link"
						size="xs"
						disabled={retry.isPending}
						onClick={() => retry.mutate({warningId: warning.id})}
					>
						{retry.isPending ? 'Sending…' : 'Retry email'}
					</Button>
				</>
			) : warning.email_status === 'SENT' ? (
				'Email sent'
			) : (
				'Email pending'
			)}
		</>
	);
}
