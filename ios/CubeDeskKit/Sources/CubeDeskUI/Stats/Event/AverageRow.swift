import CubeDeskCore
import SwiftUI

struct AverageRow: View {
	static let height: CGFloat = 48

	let record: StatRecord
	let compared: StatRecord.Moment
	let scale: AverageScale?

	var body: some View {
		AverageLabel(kind: record.kind)
		AverageTime(record: record, moment: .best, color: Palette.text)
		if let scale {
			AverageBar(record: record, compared: compared, scale: scale)
				.frame(maxWidth: .infinity)
				.frame(height: Self.height)
				.accessibilityHidden(true)
		}
		AverageTime(record: record, moment: compared, color: Palette.secondaryText)
	}
}

struct AverageLabel: View {
	let kind: StatRecord.Kind

	var body: some View {
		Text(kind.label)
			.font(.system(.callout, weight: .medium))
			.foregroundStyle(Palette.secondaryText)
			.frame(minWidth: 50, alignment: .leading)
			.lineLimit(1)
			.accessibilityHidden(true)
	}
}

private struct AverageTime: View {
	let record: StatRecord
	let moment: StatRecord.Moment
	let color: Color
	@Environment(\.statsActions) private var actions

	var body: some View {
		let time = record.time(moment)
		Button { actions.openRecord(moment, record.kind) } label: {
			Text(TimeFormat.string(time))
				.numerals(30)
				.foregroundStyle(color)
				.contentTransition(.numericText())
				.lineLimit(1)
				.fixedSize()
				.frame(height: AverageRow.height)
				.contentShape(.rect.inset(by: -8))
		}
		.buttonStyle(PressFadeStyle())
		.disabled(time == nil)
		.dynamicTypeSize(...DynamicTypeSize.accessibility2)
		.accessibilityLabel("\(moment.title) \(record.kind.spokenLabel)")
		.accessibilityValue(TimeFormat.string(time))
	}
}

private struct AverageBar: View {
	private static let thickness: CGFloat = 5

	let record: StatRecord
	let compared: StatRecord.Moment
	let scale: AverageScale

	var body: some View {
		GeometryReader { geometry in
			if let best = record.best {
				let time = record.time(compared) ?? -1
				let track = geometry.size.width - Self.thickness
				let start = scale.position(of: best) * track
				let end = time > 0 ? scale.position(of: time) * track : start
				let isAtBest = compared == .now && time == best
				Capsule()
					.fill(LinearGradient(
						colors: isAtBest ? [Palette.best] : [Palette.white, Palette.white.opacity(0.3)],
						startPoint: .leading, endPoint: .trailing
					))
					.frame(width: end - start + Self.thickness, height: Self.thickness)
					.offset(x: start)
					.frame(maxHeight: .infinity)
			}
		}
	}
}
