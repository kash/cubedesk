import CubeDeskCore
import SwiftUI

struct AveragesTable: View {
	let report: EventReport
	@Environment(\.dynamicTypeSize) private var typeSize
	@Environment(\.statsActions) private var actions

	var body: some View {
		StatsSection("Averages") {
			VStack(spacing: 0) {
				if !typeSize.isAccessibilitySize {
					HStack(spacing: Spacing.s) {
						Text("").frame(maxWidth: 64)
						ForEach(["Now", "Best", "Worst"], id: \.self) { title in
							Text(title).frame(maxWidth: .infinity, alignment: .trailing)
						}
					}
					.font(.caption)
					.foregroundStyle(Palette.tertiaryText)
					.padding(.bottom, Spacing.xs)
					.accessibilityHidden(true)
				}
				AveragesRow(
					label: "Single",
					spokenLabel: "Single",
					times: [report.newestTime, report.best?.time, report.worst?.time],
					onOpen: openSingle
				)
				ForEach(report.averages) { average in
					Hairline()
					AveragesRow(
						label: "ao\(average.count)",
						spokenLabel: "Average of \(average.count)",
						times: [average.current, average.best, average.worst]
					) { kind in actions.openAverage(kind, average.count) }
				}
			}
		}
	}

	private func openSingle(_ kind: AverageKind) {
		let solve =
			switch kind {
			case .current: report.newest
			case .best: report.best?.solve
			case .worst: report.worst?.solve
			}
		if let solve { actions.openSolve(solve.id) }
	}
}

private struct AveragesRow: View {
	private static let kinds: [(kind: AverageKind, name: String)] = [
		(.current, "Now"), (.best, "Best"), (.worst, "Worst"),
	]

	let label: String
	let spokenLabel: String
	let times: [Double?]
	let onOpen: (AverageKind) -> Void
	@Environment(\.dynamicTypeSize) private var typeSize
	@Environment(\.timerFont) private var timerFont

	var body: some View {
		if typeSize.isAccessibilitySize {
			VStack(alignment: .leading, spacing: 0) {
				Text(label)
					.font(.headline)
					.foregroundStyle(Palette.text)
					.accessibilityHidden(true)
				cells
			}
			.padding(.vertical, Spacing.m)
		} else {
			HStack(spacing: Spacing.s) {
				Text(label)
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
					.frame(maxWidth: 64, alignment: .leading)
					.accessibilityHidden(true)
				cells
			}
		}
	}

	private var cells: some View {
		ForEach(Array(zip(Self.kinds, times)), id: \.0.kind) { entry, time in
			Button {
				onOpen(entry.kind)
			} label: {
				HStack {
					if typeSize.isAccessibilitySize {
						Text(entry.name).foregroundStyle(Palette.secondaryText)
						Spacer(minLength: Spacing.s)
					}
					Text(TimeFormat.string(time))
						.font(timerFont.font(size: 16, weight: entry.kind == .best ? .medium : .regular, relativeTo: .callout))
						.foregroundStyle(entry.kind == .best ? Palette.text : Palette.secondaryText)
						.contentTransition(.numericText())
				}
				.lineLimit(1)
				.minimumScaleFactor(0.5)
				.frame(maxWidth: .infinity, minHeight: 46, alignment: .trailing)
				.contentShape(.rect)
			}
			.buttonStyle(PressableStyle())
			.disabled(time == nil)
			.accessibilityLabel("\(spokenLabel), \(entry.name.lowercased())")
			.accessibilityValue(TimeFormat.string(time))
		}
	}
}
