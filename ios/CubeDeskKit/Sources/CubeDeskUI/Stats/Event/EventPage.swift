import CubeDeskCore
import SwiftUI

struct EventPage: View {
	let event: EventType
	let report: EventReport
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	var body: some View {
		if usesTwoColumns {
			TwoColumns {
				records
				averages
				days
			} trailing: {
				trend
				distribution
				habits
			}
		} else {
			VStack(alignment: .leading, spacing: Spacing.xxl) {
				records
				trend
				averages
				distribution
				days
				habits
			}
		}
	}

	private var records: some View { RecordsSection(event: event, report: report) }

	private var trend: some View { TrendSection(eventID: event.id, trends: report.trends) }

	@ViewBuilder private var days: some View {
		if report.habits.streaks.activeDays > 1 { DailySection(activity: report.days) }
	}

	private var habits: some View { HabitsSection(habits: report.habits) }

	@ViewBuilder private var averages: some View {
		if report.averages.contains(where: { $0.best != nil }) { AveragesTable(report: report) }
	}

	@ViewBuilder private var distribution: some View {
		if report.histogram.total >= 10 { DistributionSection(eventID: event.id, histogram: report.histogram) }
	}
}
