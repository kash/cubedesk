import {NotificationType} from '@/server/@types/enums';
import {NotificationData, NotificationInput} from '@/server/@types/interfaces/server.interface';
import {getPrisma} from '@/server/database';
import {getOrCreateNotificationPreferences} from '@/server/models/notification_preference';
import {sendEmailWithTemplate} from '@/server/services/ses';

export default abstract class Notification {
	input: NotificationInput;

	protected constructor(input: NotificationInput) {
		this.input = input;
	}

	abstract notificationType(): NotificationType;
	abstract subject(): string;
	abstract inAppMessage(): string;
	abstract message(): string;
	abstract icon(): string;
	abstract link(): string;
	abstract linkText(): string;
	abstract categoryName(): string;
	abstract customData(): object;

	data(): NotificationData {
		return {
			subject: this.subject(),
			inAppMessage: this.inAppMessage(),
			message: this.message(),
			icon: this.icon(),
			link: this.link(),
			categoryName: this.categoryName(),
			linkText: this.linkText(),
			data: this.customData(),
		};
	}

	async sendEmail() {
		if (this.input.sendEmail) {
			const prefs = await getOrCreateNotificationPreferences(this.input.user);

			if (prefs[this.notificationType()]) {
				await sendEmailWithTemplate(
					this.input.user,
					this.subject(),
					'notification',
					this.data(),
				);
			}
		}
	}

	record() {
		return {
			user_id: this.input.user.id,
			message: this.message(),
			in_app_message: this.inAppMessage(),
			triggering_user_id: this.input.triggeringUser.id,
			notification_type: this.notificationType(),
			notification_category_name: this.categoryName(),
			link: this.link(),
			link_text: this.linkText(),
			subject: this.subject(),
			icon: this.icon(),
		};
	}

	async send() {
		await this.sendEmail();
		return getPrisma().notification.create({data: this.record()});
	}
}
