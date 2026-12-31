import {cleanAlgorithm} from '@/components/algorithms/util/clean';
import {Button, type ButtonProps} from '@/components/ui/button';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {toggleAlgorithmFavorite} from '@/db/algorithms/operations';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {useAlgorithmDb} from '@/util/hooks/useAlgorithmDb';
import {Star} from 'phosphor-react';
import React from 'react';

interface Props {
	algoExt: AlgorithmWithProgress;
	className?: string;
	variant?: ButtonProps['variant'];
	size?: ButtonProps['size'];
}

export default function AlgorithmFavButton(props: Props) {
	const {algoExt} = props;
	useAlgorithmDb();
	const algo = cleanAlgorithm(fetchAlgorithmById(algoExt.id) ?? algoExt);

	function favoriteAlgorithm() {
		toggleAlgorithmFavorite(algo);
	}

	return (
		<Button
			className={props.className}
			variant={props.variant ?? (algo.favorite ? 'default' : 'secondary')}
			onClick={favoriteAlgorithm}
			size={props.size ?? 'icon'}
			aria-label={algo.favorite ? 'Remove favorite' : 'Add favorite'}
			aria-pressed={algo.favorite}
		>
			<Star weight={algo.favorite ? 'fill' : 'regular'} />
		</Button>
	);
}
