import CubeDeskCore
import SwiftUI

struct RecordsSection: View {
	private static let shownRecords = 4

	let records: [PersonalRecord]
	@Environment(\.statsActions) private var actions

	var body: some View {
		StatsSection(title: "Personal bests") {
			if records.count > Self.shownRecords {
				Button { actions.showRecords(records) } label: {
					Text("Show all \(CountText.number(records.count))").contentShape(.rect.inset(by: -14))
				}
				.font(.system(.subheadline))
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
			.padding(.bottom, -Spacing.s)
		}
	}
}

struct RecordRow: View {
	let record: PersonalRecord
	let isStanding: Bool
	let open: (String) -> Void
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let layout = typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
			: AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.m))
		Button { open(record.solveID) } label: {
			layout {
				Text(TimeFormat.string(record.time))
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(isStanding ? Palette.best : Palette.text)
				if let improvement = record.improvement {
					Text("\(TimeFormat.string(improvement, decimals: improvement < 0.01 ? 3 : 2)) faster")
				}
				if !typeSize.isAccessibilitySize { Spacer(minLength: 0) }
				if let date = record.date { Text(StatsDate.day(date)) }
			}
			.font(.system(.subheadline))
			.monospacedDigit()
			.foregroundStyle(Palette.secondaryText)
			.lineLimit(1)
			.minimumScaleFactor(0.7)
			.padding(.vertical, Spacing.s)
			.frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
			.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityHint("Opens the solve")
	}
}
