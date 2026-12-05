import {MetricLogType} from '@/server/@types/enums';
import {getPrisma} from '@/server/database';
import {generateUUID} from '@/shared/code';
import {UserAccount} from '@/types/user';

export function createMetricLog(
	user: UserAccount,
	actionType: MetricLogType,
	metricValue: number | null = null,
	actionsDetails: string = ''
) {
	return getPrisma().metricLog.create({
		data: {
			id: generateUUID(),
			user_email: user.email,
			metric_type: actionType,
			metric_value: metricValue,
			metric_details: actionsDetails,
		},
	});
}
