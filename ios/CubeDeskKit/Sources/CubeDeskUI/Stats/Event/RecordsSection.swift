import CubeDeskCore
import SwiftUI

struct RecordsSection: View {
	private static let shownRecords = 5

	let records: [PersonalRecord]
	@Environment(\.statsActions) private var actions

	var body: some View {
		StatsSection(title: "Personal bests") {
			if records.count > Self.shownRecords {
				Button("Show all \(CountText.number(records.count))") { actions.showRecords(records) }
					.font(.system(.subheadline, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
					.buttonStyle(PressFadeStyle())
			}
		} content: {
			VStack(spacing: 0) {
				ForEach(records.prefix(Self.shownRecords)) { record in
					if record.id != records.first?.id { Hairline() }
					RecordRow(record: record, isStanding: record.id == records.first?.id, open: actions.openSolve)
				}
			}
		}
	}
}

struct RecordRow: View {
	let record: PersonalRecord
	let isStanding: Bool
	let open: (String) -> Void

	var body: some View {
		Button { open(record.solveID) } label: {
			HStack(alignment: .firstTextBaseline, spacing: Spacing.l) {
				Text(TimeFormat.string(record.time))
					.numerals(30)
					.foregroundStyle(isStanding ? Palette.best : Palette.text)
					.frame(minWidth: 64, alignment: .leading)
				if let date = record.date {
					Text(StatsDate.day(date)).foregroundStyle(Palette.secondaryText)
				}
				Spacer(minLength: 0)
				if let improvement = record.improvement {
					Text("\(TimeFormat.string(improvement)) faster").foregroundStyle(Palette.secondaryText)
				}
			}
			.font(.system(.subheadline, weight: .medium).monospacedDigit())
			.lineLimit(1)
			.minimumScaleFactor(0.7)
			.frame(minHeight: 54)
			.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityHint("Opens the solve")
	}
}
