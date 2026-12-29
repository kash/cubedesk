import {Button, type ButtonProps} from '@/components/ui/button';
import {DialogClose} from '@/components/ui/dialog';
import React from 'react';

export default function GameExitButton(props: Pick<ButtonProps, 'size' | 'className'>) {
	return (
		<DialogClose asChild>
			<Button variant="outline" {...props}>
				Exit
			</Button>
		</DialogClose>
	);
}
