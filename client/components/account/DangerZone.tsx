import DeleteAccountButton from '@/components/account/DeleteAccountButton';

export default function DangerZone() {
	return (
		<div>
			<p>Deleting your account permanently removes your solves, sessions and stats.</p>
			<DeleteAccountButton />
		</div>
	);
}
