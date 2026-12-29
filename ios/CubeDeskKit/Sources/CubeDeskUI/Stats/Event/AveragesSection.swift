import CubeDeskCore
import SwiftUI

struct AveragesSection: View {
	private static let rowHeight: CGFloat = 46

	let report: EventReport
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		StatsSection("Averages") {
			VStack(spacing: 0) {
				if typeSize.isAccessibilitySize { stacked } else { table }
				if let count = report.nextAverageCount {
					Hairline()
					HStack {
						Text(StatRecord.Kind.average(count).label)
						Spacer()
						Text("\(CountText.solves(count - report.solveCount)) to go").contentTransition(.numericText())
					}
					.font(.system(.subheadline))
					.foregroundStyle(Palette.secondaryText)
					.lineLimit(1)
					.minimumScaleFactor(0.6)
					.frame(minHeight: Self.rowHeight)
					.accessibilityElement(children: .combine)
				}
			}
			.padding(.bottom, -Spacing.s)
		}
	}

	private var records: [StatRecord] { [report.single] + report.averages }

	private var table: some View {
		VStack(spacing: 0) {
			HStack(spacing: Spacing.s) {
				Color.clear.frame(maxWidth: .infinity, maxHeight: 1)
				ForEach(StatRecord.Moment.allCases, id: \.self) { moment in
					Text(moment.title).frame(maxWidth: .infinity, alignment: .trailing)
				}
			}
			.font(.system(.footnote))
			.foregroundStyle(Palette.secondaryText)
			.padding(.bottom, Spacing.xs)
			.accessibilityHidden(true)
			ForEach(records) { record in
				Hairline()
				HStack(spacing: Spacing.s) {
					Text(record.kind.label)
						.font(.system(.subheadline))
						.foregroundStyle(Palette.secondaryText)
						.lineLimit(1)
						.frame(maxWidth: .infinity, alignment: .leading)
						.accessibilityHidden(true)
					ForEach(StatRecord.Moment.allCases, id: \.self) { moment in
						AverageTime(record: record, moment: moment)
							.frame(maxWidth: .infinity, minHeight: Self.rowHeight, alignment: .trailing)
					}
				}
			}
		}
	}

	private var stacked: some View {
		ForEach(records) { record in
			if record.id != records.first?.id { Hairline() }
			VStack(alignment: .leading, spacing: 0) {
				Text(record.kind.label)
					.font(.system(.body, weight: .medium))
					.foregroundStyle(Palette.text)
					.accessibilityHidden(true)
				ForEach(StatRecord.Moment.allCases, id: \.self) { moment in
					HStack {
						Text(moment.title).foregroundStyle(Palette.secondaryText).accessibilityHidden(true)
						Spacer()
						AverageTime(record: record, moment: moment).frame(minHeight: Self.rowHeight)
					}
				}
			}
			.padding(.vertical, Spacing.s)
		}
	}
}

private struct AverageTime: View {
	let record: StatRecord
	let moment: StatRecord.Moment
	@Environment(\.statsActions) private var actions

	var body: some View {
		let time = record.time(moment)
		Button { actions.openRecord(moment, record.kind) } label: {
			Text(TimeFormat.string(time))
				.font(.system(.callout, weight: moment == .best ? .semibold : .regular))
				.monospacedDigit()
				.foregroundStyle(color(time))
				.contentTransition(.numericText())
				.lineLimit(1)
				.minimumScaleFactor(0.6)
				.contentShape(.rect.inset(by: -12))
		}
		.buttonStyle(PressFadeStyle())
		.disabled(time == nil)
		.accessibilityLabel("\(moment.title) \(record.kind.spokenLabel)")
		.accessibilityValue(TimeFormat.string(time))
	}

	private func color(_ time: Double?) -> Color {
		switch moment {
		case .best: Palette.text
		case .now: time != nil && time == record.best ? Palette.best : Palette.text
		case .worst: Palette.secondaryText
		}
	}
}
