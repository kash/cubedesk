import SwiftUI

struct EventPage: View {
	let report: EventReport
	let scrubber: Scrubber
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	var body: some View {
		StatsPageLayout {
			TrendHero(trends: report.trends, single: report.single, scrubber: scrubber)
			if usesTwoColumns { records.dims(while: scrubber) }
		} trailing: {
			Group {
				AveragesSection(report: report)
				if let histogram = report.histogram, histogram.total >= 10 {
					SpreadSection(histogram: histogram, average: report.steadyAverage)
				}
				if !usesTwoColumns { records }
				ActivitySection(years: report.years, habits: report.habits)
				TotalsSection(habits: report.habits)
			}
			.dims(while: scrubber)
		}
	}

	@ViewBuilder private var records: some View {
		if report.records.count > 1 {
			RecordsSection(records: report.records)
		}
	}
}
