import {Button} from '@/components/ui/button';
import {DialogClose, DialogHeader} from '@/components/ui/dialog';
import {Field, FieldError, FieldLabel} from '@/components/ui/field';
import {Spinner} from '@/components/ui/spinner';
import {Textarea} from '@/components/ui/textarea';
import {PublicUserAccount} from '@/types/user';
import {api} from '@/util/api';
import {toastSuccess} from '@/util/toast';
import React, {useId, useState} from 'react';

interface Props {
	onComplete?: () => void;
	user: Pick<PublicUserAccount, 'id' | 'username'>;
	matchId?: string;
}

export default function ReportUser({user, matchId, onComplete}: Props) {
	const fieldId = useId();
	const [reason, setReason] = useState('');
	const report = api.report.reportProfile.useMutation({
		onSuccess: () => {
			toastSuccess(`Your report about ${user.username} was sent for review.`);
			onComplete?.();
		},
	});

	return (
		<div>
			<DialogHeader
				title={`Report ${user.username}`}
				description={
					matchId
						? 'Tell us what happened. We’ll include this 1v1 match with your report.'
						: 'Tell us why you’re reporting this user. We’ll review your report and take action if needed.'
				}
				className="[&_p]:text-text/65 mb-5 [&_p]:mt-2 [&_p]:mb-0 [&_p]:text-sm"
			/>
			<Field>
				<FieldLabel htmlFor={fieldId}>Reason</FieldLabel>
				<Textarea
					id={fieldId}
					name="reason"
					value={reason}
					maxLength={1000}
					placeholder={
						matchId ? 'Mention any relevant rounds or chat messages' : undefined
					}
					onChange={(event) => setReason(event.target.value)}
				/>
				<FieldError>{report.error?.message}</FieldError>
			</Field>
			<div className="mt-5 flex justify-end gap-2">
				<DialogClose asChild>
					<Button variant="ghost">Cancel</Button>
				</DialogClose>
				<Button
					variant="destructive"
					onClick={() => report.mutate({userId: user.id, reason, matchId})}
					disabled={!reason.trim() || report.isPending}
					aria-busy={report.isPending}
				>
					{report.isPending && <Spinner aria-hidden="true" />}
					{matchId ? 'Send report' : 'Report profile'}
				</Button>
			</div>
		</div>
	);
}
