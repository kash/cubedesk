import {Alert, AlertDescription} from '@/components/ui/alert';
import {Button} from '@/components/ui/button';
import {Card, CardContent} from '@/components/ui/card';
import {Skeleton} from '@/components/ui/skeleton';
import React from 'react';

interface Props {
	error: string;
	onRetry: () => void;
}

export default function AlgorithmLoadState({error, onRetry}: Props) {
	if (error) {
		return (
			<Alert variant="destructive">
				<AlertDescription>{error}</AlertDescription>
				<Button onClick={onRetry}>Retry</Button>
			</Alert>
		);
	}

	return (
		<div role="status" aria-label="Loading algorithms" className="grid gap-4">
			{[0, 1, 2].map((key) => (
				<Card key={key} aria-hidden>
					<CardContent className="space-y-4">
						<Skeleton className="h-5 w-40" />
						<Skeleton className="h-4 w-2/3" />
						<Skeleton className="h-9 w-32" />
					</CardContent>
				</Card>
			))}
		</div>
	);
}
