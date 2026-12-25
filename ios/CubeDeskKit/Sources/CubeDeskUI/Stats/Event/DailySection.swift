import Charts
import CubeDeskCore
import SwiftUI

struct DailySection: View {
	let activity: DailyActivity
	@State private var scrubber = Scrubber()

	var body: some View {
		StatsSection("Solves per day") {
			VStack(alignment: .leading, spacing: Spacing.m) {
				DailyCaption(activity: activity, scrubber: scrubber)
				if activity.solveCount > 0 {
					VStack(spacing: Spacing.xs) {
						DailyPlot(activity: activity, scrubber: scrubber)
							.frame(height: 110)
							.accessibilityElement(children: .ignore)
							.accessibilityLabel("Solves per day")
							.accessibilityChartDescriptor(
								BarsDescriptor(
									title: "Solves per day",
									axisTitle: "Day",
									bars: activity.days.map { (StatsDate.day($0.day), $0.count) }
								)
							)
						dates
					}
				}
			}
		}
	}

	@ViewBuilder private var dates: some View {
		if let start = activity.days.first?.day {
			HStack {
				Text(start.formatted(.dateTime.day().month(.abbreviated)))
				Spacer()
				Text("Today")
			}
			.font(.caption2)
			.foregroundStyle(Palette.tertiaryText)
			.accessibilityHidden(true)
		}
	}
}

private struct DailyCaption: View {
	let activity: DailyActivity
	let scrubber: Scrubber

	var body: some View {
		let day = scrubber.index.flatMap { activity.days.indices.contains($0) ? activity.days[$0] : nil }
		VStack(alignment: .leading, spacing: 2) {
			Text(day.map { CountText.solves($0.count) } ?? activity.summary)
				.font(.body.weight(.medium))
				.foregroundStyle(Palette.text)
			Text(day.map { StatsDate.weekday($0.day) } ?? "Last \(activity.days.count) days")
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
		}
		.monospacedDigit()
		.lineLimit(1)
		.minimumScaleFactor(0.6)
		.fixedSize(horizontal: false, vertical: true)
		.accessibilityElement(children: .combine)
	}
}

private struct DailyPlot: View {
	let activity: DailyActivity
	let scrubber: Scrubber

	var body: some View {
		GeometryReader { geometry in
			Canvas { context, size in draw(in: &context, size: size) }
				.scrubs(scrubber) { location in
					let position = location.x / max(geometry.size.width, 1) * Double(activity.days.count)
					return min(max(Int(position), 0), activity.days.count - 1)
				}
		}
	}

	private func draw(in context: inout GraphicsContext, size: CGSize) {
		let slot = size.width / Double(max(activity.days.count, 1))
		let corner = min(2, slot * 0.3)
		for (index, day) in activity.days.enumerated() {
			let height = max(1, Double(day.count) / Double(max(activity.busiest, 1)) * size.height)
			let bar = CGRect(
				x: (Double(index) + 0.14) * slot, y: size.height - height, width: slot * 0.72, height: height
			)
			let isActive = scrubber.index == nil || scrubber.index == index
			let opacity = isActive ? (day.count == 0 ? 0.2 : 0.85) : 0.3
			context.fill(
				UnevenRoundedRectangle(topLeadingRadius: corner, topTrailingRadius: corner).path(in: bar),
				with: .color(Palette.white.opacity(opacity))
			)
		}
	}
}
