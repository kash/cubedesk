import CubeDeskCore
import SwiftUI

struct OverviewPage: View {
	let report: OverviewReport
	let scrubber: Scrubber
	let onSelect: (EventType) -> Void
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	var body: some View {
		StatsPageLayout {
			GrowthHero(report: report, scrubber: scrubber)
			if usesTwoColumns { events.dims(while: scrubber) }
		} trailing: {
			Group {
				if !usesTwoColumns { events }
				ActivitySection(years: report.years, habits: report.habits)
				TotalsSection(habits: report.habits)
			}
			.dims(while: scrubber)
		}
	}

	@ViewBuilder private var events: some View {
		if !report.events.entries.isEmpty {
			EventsSection(breakdown: report.events, onSelect: onSelect)
		}
	}
}
