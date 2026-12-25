import CubeDeskCore
import SwiftUI

struct EventsSection: View {
	let breakdown: EventBreakdown
	let onSelect: (EventType) -> Void

	var body: some View {
		StatsSection("Events") {
			VStack(spacing: 0) {
				ForEach(breakdown.entries) { entry in
					Button { onSelect(entry.event) } label: {
						EventRow(entry: entry, share: Double(entry.count) / Double(max(breakdown.total, 1)))
					}
					.buttonStyle(PressFadeStyle())
					.accessibilityHint("Shows this event's stats")
				}
			}
		}
	}
}

private struct EventRow: View {
	let entry: EventBreakdown.Entry
	let share: Double

	var body: some View {
		HStack(spacing: Spacing.l) {
			VStack(alignment: .leading, spacing: 9) {
				HStack(alignment: .firstTextBaseline, spacing: Spacing.s) {
					Text(entry.event.name)
						.font(.system(.body, weight: .semibold))
						.foregroundStyle(Palette.text)
					Spacer(minLength: 0)
					Text(percent)
						.font(.system(.subheadline, weight: .medium).monospacedDigit())
						.foregroundStyle(Palette.secondaryText)
						.contentTransition(.numericText())
				}
				GeometryReader { geometry in
					Capsule()
						.fill(Palette.white.opacity(0.75))
						.frame(width: max(5, geometry.size.width * share))
				}
				.frame(height: 5)
			}
			Text(TimeFormat.string(entry.best.time))
				.numerals(30)
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText())
				.frame(minWidth: 84, alignment: .trailing)
				.accessibilityLabel("Best single \(TimeFormat.string(entry.best.time))")
		}
		.lineLimit(1)
		.minimumScaleFactor(0.7)
		.frame(minHeight: 64)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private var percent: String {
		entry.percent == 0 ? "under 1%" : "\(entry.percent)%"
	}
}
