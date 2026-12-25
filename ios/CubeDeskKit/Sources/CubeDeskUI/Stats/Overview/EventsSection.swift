import CubeDeskCore
import SwiftUI

struct EventsSection: View {
	let breakdown: EventBreakdown
	let onSelect: (EventType) -> Void

	var body: some View {
		StatsSection("Events") {
			VStack(spacing: 0) {
				ForEach(breakdown.entries) { entry in
					Button {
						onSelect(entry.event)
					} label: {
						EventRow(entry: entry, share: Double(entry.count) / Double(max(breakdown.total, 1)))
					}
					.buttonStyle(PressableStyle())
					.accessibilityHint("Shows this event's stats")
				}
			}
		}
	}
}

private struct EventRow: View {
	let entry: EventBreakdown.Entry
	let share: Double
	@Environment(\.dynamicTypeSize) private var typeSize
	@Environment(\.timerFont) private var timerFont

	var body: some View {
		let layout =
			typeSize.isAccessibilitySize
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.xs))
			: AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.m))
		VStack(alignment: .leading, spacing: Spacing.s) {
			layout {
				VStack(alignment: .leading, spacing: 2) {
					Text(entry.event.name)
						.font(.body.weight(.medium))
						.foregroundStyle(Palette.text)
						.lineLimit(typeSize.isAccessibilitySize ? 2 : 1)
					Text("\(CountText.solves(entry.count)), \(percent)")
						.font(.subheadline.monospacedDigit())
						.foregroundStyle(Palette.secondaryText)
						.contentTransition(.numericText())
				}
				.frame(maxWidth: .infinity, alignment: .leading)
				Text(TimeFormat.string(entry.best.time))
					.font(timerFont.font(size: 22, weight: .medium, relativeTo: .title2))
					.foregroundStyle(Palette.text)
					.contentTransition(.numericText())
					.lineLimit(1)
					.layoutPriority(1)
					.accessibilityLabel("Best single \(TimeFormat.string(entry.best.time))")
			}
			GeometryReader { geometry in
				Capsule()
					.fill(Palette.white.opacity(0.7))
					.frame(width: max(3, geometry.size.width * share))
			}
			.frame(height: 3)
		}
		.padding(.vertical, Spacing.m)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
	}

	private var percent: String {
		entry.percent == 0 ? "under 1%" : "\(entry.percent)%"
	}
}
