import CubeDeskCore
import SwiftUI

struct ActivitySection: View {
	let years: [ActivityYear]
	@State private var selectedYear = 0
	@State private var scrubber = Scrubber()
	@Environment(\.usesTwoColumns) private var usesTwoColumns

	private var year: ActivityYear? {
		years.first { $0.id == selectedYear } ?? years.first
	}

	var body: some View {
		if let year {
			StatsSection(title: "Activity") {
				if years.count > 1 { picker(year) }
			} content: {
				VStack(alignment: .leading, spacing: Spacing.l) {
					ActivityCaption(year: year, scrubber: scrubber)
					ActivityWall(year: year, rows: usesTwoColumns ? 1 : 2, scrubber: scrubber)
				}
			}
		}
	}

	private func picker(_ year: ActivityYear) -> some View {
		Menu {
			Picker("Year", selection: $selectedYear) {
				ForEach(years) { Text($0.title).tag($0.id) }
			}
		} label: {
			HStack(spacing: Spacing.xs) {
				Text(year.title)
				Image(systemName: "chevron.up.chevron.down").imageScale(.small)
			}
			.font(.subheadline.weight(.medium))
			.foregroundStyle(Palette.secondaryText)
			.frame(minHeight: 44)
			.contentShape(.rect)
		}
		.onChange(of: selectedYear) { scrubber.clear() }
	}
}

private struct ActivityCaption: View {
	let year: ActivityYear
	let scrubber: Scrubber

	var body: some View {
		let days = year.activity.days
		let day = scrubber.index.flatMap { days.indices.contains($0) ? days[$0] : nil }
		VStack(alignment: .leading, spacing: 2) {
			Text(day.map { CountText.solves($0.count) } ?? year.activity.summary)
				.font(.body.weight(.medium))
				.foregroundStyle(Palette.text)
			Text(day.map { StatsDate.weekday($0.day) } ?? year.title)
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
