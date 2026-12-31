import account from '@/reducers/account';
import general from '@/reducers/general';
import help from '@/reducers/help';
import ssr from '@/reducers/ssr';
import stats from '@/reducers/stats';
import timer from '@/reducers/timer';
import {combineReducers} from 'redux';

const rootReducer = combineReducers({
	timer,
	stats,
	help,
	ssr,
	general,
	account,
});

export type RootState = ReturnType<typeof rootReducer>;

export default rootReducer;
