import {setSsrValue} from '@/actions/ssr';
import {RootState} from '@/reducers/reducers';
import {useDispatch, useSelector} from 'react-redux';

export function useSsr<T>(key: string): [T | null, (value: T) => void] {
	const dispatch = useDispatch();
	const value = useSelector((state: RootState) =>
		key && key in state.ssr ? (state.ssr[key] as T) : null,
	);

	function setSsr(value: T) {
		dispatch(setSsrValue(key, value));
	}

	return [value, setSsr];
}
