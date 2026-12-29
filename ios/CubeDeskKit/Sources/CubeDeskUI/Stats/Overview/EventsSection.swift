import CubeDeskCore
import SwiftUI

struct EventsSection: View {
	let breakdown: EventBreakdown
	let onSelect: (EventType) -> Void

	var body: some View {
		StatsSection("Events") {
			VStack(spacing: Spacing.s) {
				if breakdown.entries.count > 1 {
					ShareBar(shares: breakdown.entries.map { Double($0.count) / Double(max(breakdown.total, 1)) })
						.frame(height: 8)
						.padding(.vertical, Spacing.xs)
				}
				VStack(spacing: 0) {
					ForEach(Array(breakdown.entries.enumerated()), id: \.element.id) { index, entry in
						if index > 0 { Hairline() }
						Button { onSelect(entry.event) } label: { EventRow(entry: entry, color: ShareBar.color(index)) }
							.buttonStyle(PressFadeStyle())
							.accessibilityHint("Shows this event's stats")
					}
				}
			}
			.padding(.bottom, -Spacing.s)
		}
	}
}

private struct ShareBar: View {
	let shares: [Double]

	var body: some View {
		Canvas { context, size in
			var x = 0.0
			for (index, share) in shares.enumerated() {
				let width = share * size.width
				let segment = CGRect(x: x, y: 0, width: max(width - 2, 1), height: size.height)
				context.fill(Path(roundedRect: segment, cornerRadius: min(2, segment.width / 2)), with: .color(Self.color(index)))
				x += width
			}
		}
		.clipShape(.rect(cornerRadius: 4, style: .continuous))
		.accessibilityHidden(true)
	}

	static func color(_ index: Int) -> Color {
		Palette.series.indices.contains(index) ? Palette.series[index] : Palette.tertiaryText
	}
}

private struct EventRow: View {
	let entry: EventBreakdown.Entry
	let color: Color
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		let layout = typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
			: AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.m))
		HStack(alignment: .firstTextBaseline, spacing: 10) {
			RoundedRectangle(cornerRadius: 2.5)
				.fill(color)
				.frame(width: 8, height: 8)
				.alignmentGuide(.firstTextBaseline) { $0[.bottom] + 1 }
			layout {
				Text(entry.event.name)
					.font(.system(.body, weight: .medium))
					.foregroundStyle(Palette.text)
				if !typeSize.isAccessibilitySize { Spacer(minLength: 0) }
				Text(percent)
					.font(.system(.subheadline))
					.foregroundStyle(Palette.secondaryText)
					.contentTransition(.numericText())
				Text(TimeFormat.string(entry.best.time))
					.font(.system(.body, weight: .semibold))
					.foregroundStyle(Palette.text)
					.contentTransition(.numericText())
					.frame(minWidth: 72, alignment: typeSize.isAccessibilitySize ? .leading : .trailing)
					.accessibilityLabel("Best single \(TimeFormat.string(entry.best.time))")
			}
			.frame(maxWidth: .infinity, alignment: .leading)
		}
		.monospacedDigit()
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.padding(.vertical, Spacing.s)
		.frame(minHeight: 50)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private var percent: String {
		entry.percent == 0 ? "under 1%" : "\(entry.percent)%"
	}
}
