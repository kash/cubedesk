import ConfirmDialog from '@/components/common/ConfirmDialog';
import {Button} from '@/components/ui/button';
import {api} from '@/util/api';
import {endSession} from '@/util/auth/session';
import {useMe} from '@/util/hooks/useMe';

export default function DeleteAccountButton() {
	const me = useMe();
	const deleteAccountMutation = api.user.deleteAccount.useMutation();

	async function deleteAccount() {
		await deleteAccountMutation.mutateAsync();
		await endSession('deleted');
	}

	return (
		<ConfirmDialog
			title="Delete account"
			description={`Permanently delete the account for ${me.email}, including all solves, sessions and stats? This cannot be undone.`}
			triggerAction={deleteAccount}
			buttonText="Delete account and all data"
		>
			<Button variant="destructive" size="lg">
				Delete Account
			</Button>
		</ConfirmDialog>
	);
}
