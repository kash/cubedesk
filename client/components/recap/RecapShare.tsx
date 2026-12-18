import CopyText from '@/components/common/CopyText';
import {Button} from '@/components/ui/button';
import {X} from 'phosphor-react';
import React from 'react';

interface Props {
	year: number;
	code: string | null;
	busy: boolean;
	failed: boolean;
	onCreate: () => void;
	onRemove: () => void;
	onClose: () => void;
}

export default function RecapShare({year, code, busy, failed, onCreate, onRemove, onClose}: Props) {
	const link = code ? `${window.location.origin}/recap/${code}` : '';

	return (
		<div className="recap-share" onClick={onClose}>
			<div
				className="recap-share-card"
				role="group"
				aria-label="Share recap"
				onClick={(event) => event.stopPropagation()}
			>
				<Button
					variant="ghost"
					size="icon-sm"
					className="recap-icon recap-share-close rounded-full"
					aria-label="Close sharing"
					onClick={onClose}
				>
					<X weight="bold" />
				</Button>
				<h3>Share your {year} recap</h3>
				{code ? (
					<>
						<p>
							Anyone with this link can watch your recap. It updates each time you
							open your recap.
						</p>
						<div className="recap-share-link">
							<input
								readOnly
								value={link}
								aria-label="Recap link"
								onFocus={(event) => event.target.select()}
							/>
							<CopyText
								text={link}
								buttonProps={{
									variant: 'default',
									className: 'recap-pill recap-pill-active rounded-full',
									children: 'Copy',
								}}
							/>
						</div>
						<Button
							variant="ghost"
							size="sm"
							className="recap-share-remove rounded-full"
							disabled={busy}
							onClick={onRemove}
						>
							Stop sharing
						</Button>
					</>
				) : (
					<>
						<p>
							Create a public link to your recap. Anyone with the link can watch it,
							with your username and the stats you see here.
						</p>
						<Button
							className="recap-pill recap-pill-active rounded-full"
							disabled={busy}
							onClick={onCreate}
						>
							{busy ? 'Creating link' : 'Create link'}
						</Button>
					</>
				)}
				{failed && (
					<p className="recap-share-error" role="alert">
						Something went wrong. Please try again.
					</p>
				)}
			</div>
		</div>
	);
}
