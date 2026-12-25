import CubeDeskCore
import SwiftUI

struct OverviewPage: View {
	let report: OverviewReport
	let onSelect: (EventType) -> Void
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	var body: some View {
		if usesTwoColumns {
			VStack(alignment: .leading, spacing: Spacing.xxl) {
				TwoColumns {
					totals
				} trailing: {
					streaks
				}
				activity
				TwoColumns {
					events
				} trailing: {
					habits
				}
			}
		} else {
			VStack(alignment: .leading, spacing: Spacing.xxl) {
				VStack(alignment: .leading, spacing: Spacing.xl) {
					totals
					streaks
				}
				activity
				events
				habits
			}
		}
	}

	private var totals: some View {
		BigNumber(
			label: "Solves",
			value: CountText.number(report.habits.solveCount),
			detail: "\(CountText.number(report.today)) today",
			size: 76
		)
	}

	private var streaks: some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			BigNumber(label: "Time spent cubing", value: TimeFormat.duration(report.habits.totalTime), size: 40)
			AdaptivePair {
				BigNumber(label: "Current streak", value: CountText.days(report.habits.streaks.current.days))
			} second: {
				BigNumber(label: "Longest streak", value: CountText.days(report.habits.streaks.longest.days))
			}
		}
	}

	private var activity: some View { ActivitySection(years: report.years) }

	@ViewBuilder private var events: some View {
		if !report.events.entries.isEmpty { EventsSection(breakdown: report.events, onSelect: onSelect) }
	}

	private var habits: some View { HabitsSection(habits: report.habits, eventCount: report.events.entries.count) }
}
