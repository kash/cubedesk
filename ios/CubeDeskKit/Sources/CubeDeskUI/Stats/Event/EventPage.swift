import SwiftUI

struct EventPage: View {
	let report: EventReport
	let scrubber: Scrubber
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	var body: some View {
		StatsPageLayout {
			TrendHero(trends: report.trends, single: report.single, scrubber: scrubber)
			if usesTwoColumns { details.dims(while: scrubber) }
		} trailing: {
			Group {
				AveragesSection(report: report)
				if !usesTwoColumns { details }
				ActivitySection(years: report.years, habits: report.habits)
				TotalsSection(habits: report.habits)
			}
			.dims(while: scrubber)
		}
	}

	@ViewBuilder private var details: some View {
		if let histogram = report.histogram, histogram.total >= 10 {
			SpreadSection(histogram: histogram, average: report.steadyAverage)
		}
		if report.records.count > 1 { RecordsSection(records: report.records) }
	}
}
