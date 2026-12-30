import {Button} from '@/components/ui/button';
import {Checkbox} from '@/components/ui/checkbox';
import {Dialog, DialogContent, DialogHeader, DialogTrigger} from '@/components/ui/dialog';
import {Field, FieldLabel} from '@/components/ui/field';
import {Input} from '@/components/ui/input';
import {api} from '@/util/api';
import {toastError, toastSuccess} from '@/util/toast';
import {trpc} from '@/util/trpc';
import {Copy, Key} from 'phosphor-react';
import React, {useState} from 'react';

export default function ModerationAccess() {
	const access = api.moderationAccess.status.useQuery();
	const [open, setOpen] = useState(false);
	const [busy, setBusy] = useState(false);
	const [token, setToken] = useState('');
	const [allowWrites, setAllowWrites] = useState(false);
	if (!access.data) return null;
	const {expiresAt} = access.data;

	async function changeAccess(password?: string) {
		setBusy(true);
		setToken('');
		try {
			if (password !== undefined) {
				const result = await trpc.moderationAccess.issue.mutate({password, allowWrites});
				if (result) setToken(result.token);
			} else {
				await trpc.moderationAccess.revoke.mutate();
				toastSuccess('Moderation token revoked');
			}
			await access.refetch();
			setAllowWrites(false);
		} catch (error) {
			toastError(error);
		} finally {
			setBusy(false);
		}
	}

	return (
		<Dialog
			open={open}
			onOpenChange={(value) => {
				if (busy) return;
				setToken('');
				setAllowWrites(false);
				setOpen(value);
			}}
		>
			<DialogTrigger asChild>
				<Button variant="outline" className="ml-auto">
					<Key aria-hidden /> MCP access
				</Button>
			</DialogTrigger>
			<DialogContent width={460} hideCloseButton={busy} className="rounded-2xl">
				<DialogHeader
					title="Moderation MCP"
					description="Connect an MCP client over Streamable HTTP. Tokens expire after 30 days or when you change your password."
					className="[&_p]:text-text/65 mb-5 [&_p]:mt-2 [&_p]:mb-0 [&_p]:text-sm"
				/>
				<Field>
					<FieldLabel htmlFor="mcp-url">Server URL</FieldLabel>
					<Input
						id="mcp-url"
						readOnly
						value={window.location.origin + '/mcp/moderation'}
						onFocus={(event) => event.target.select()}
					/>
				</Field>
				{expiresAt && (
					<div className="border-tmo-module/10 my-4 flex items-center justify-between gap-3 rounded-lg border p-3 text-sm">
						<span>
							{access.data.allowWrites ? 'Read and write' : 'Read only'} · Expires{' '}
							{new Date(expiresAt).toLocaleDateString()}
						</span>
						<Button
							size="sm"
							variant="outline"
							disabled={busy}
							onClick={() => changeAccess()}
						>
							Revoke
						</Button>
					</div>
				)}
				{token ? (
					<div className="mt-5 space-y-3 text-sm">
						<p>
							Copy the bearer token now. You won’t be able to see it again after
							closing this dialog.
						</p>
						<Button
							className="w-full"
							onClick={async () => {
								try {
									await navigator.clipboard.writeText(token);
									toastSuccess('Bearer token copied');
								} catch {
									toastError('Allow clipboard access to copy the token.');
								}
							}}
						>
							<Copy aria-hidden /> Copy bearer token
						</Button>
					</div>
				) : (
					<form
						className="mt-5 space-y-5"
						onSubmit={(event) => {
							event.preventDefault();
							const form = event.currentTarget;
							const password = new FormData(form).get('password');
							if (typeof password !== 'string' || !password || busy) return;
							form.reset();
							void changeAccess(password);
						}}
					>
						<Field>
							<FieldLabel htmlFor="mcp-password">Current password</FieldLabel>
							<Input
								id="mcp-password"
								name="password"
								type="password"
								autoComplete="current-password"
								required
								disabled={busy}
							/>
						</Field>
						<label className="flex items-center gap-2 text-sm">
							<Checkbox
								checked={allowWrites}
								disabled={busy}
								onCheckedChange={(checked) => setAllowWrites(checked === true)}
							/>
							Allow warnings, bans, unbans and report resolution
						</label>
						<Button className="w-full" type="submit" disabled={busy}>
							{expiresAt ? 'Replace current token' : 'Create token'}
						</Button>
					</form>
				)}
			</DialogContent>
		</Dialog>
	);
}
