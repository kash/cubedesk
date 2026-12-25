import CubeDeskCore
import SwiftUI

struct AverageDetailSheet: View {
	private struct Summary: Sendable {
		let time: Double
		let breakdown: AverageBreakdown
	}

	private enum Sheet: Identifiable {
		case solve(String), text

		var id: String {
			switch self {
			case .solve(let id): id
			case .text: "text"
			}
		}
	}

	private static let refreshLimit = 10_000

	let title: String
	let time: Double
	let solves: [Solve]
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var summary: Summary?
	@State private var sheet: Sheet?

	var body: some View {
		NavigationStack {
			ScrollView {
				LazyVStack(alignment: .leading, spacing: 0) {
					heading
					let shown = summary?.breakdown.solves ?? solves
					ForEach(shown.indices, id: \.self) { index in
						Button {
							sheet = .solve(shown[index].id)
						} label: {
							row(shown[index], number: shown.count - index)
						}
						.buttonStyle(.plain)
						Divider().overlay(Palette.line)
					}
				}
				.padding(.horizontal, Spacing.xl)
				.padding(.bottom, Spacing.xxl)
			}
			.background(Palette.canvas)
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
				ToolbarItem(placement: .primaryAction) {
					Button("Share as text", systemImage: "square.and.arrow.up") { sheet = .text }
				}
			}
			.sheet(item: $sheet) { sheet in
				switch sheet {
				case .solve(let id): SolveDetailSheet(solveID: id)
				case .text:
					SolveTextSheet(
						title: title, time: currentTime, solves: summary?.breakdown.solves ?? solves,
						droppedIDs: droppedIDs
					)
				}
			}
		}
		.presentationDragIndicator(.visible)
		.task(id: model.library.revision) {
			let current = solves.count > Self.refreshLimit
				? solves : solves.map { model.library.solve(id: $0.id) ?? $0 }
			let updated = await Self.summary(current, original: solves, time: time)
			if !Task.isCancelled { withAnimation(Motion.snappy) { summary = updated } }
		}
	}

	private var heading: some View {
		VStack(spacing: Spacing.xs) {
			Text(title)
				.font(.headline)
				.foregroundStyle(Palette.secondaryText)
				.multilineTextAlignment(.center)
			Text(TimeFormat.string(currentTime, decimals: decimals))
				.font(font.font(size: 64, relativeTo: .largeTitle))
				.lineLimit(1)
				.minimumScaleFactor(0.3)
				.foregroundStyle(currentTime < 0 ? Palette.danger : Palette.text)
				.contentTransition(.numericText())
			if let date = solves.first?.startedAt {
				Text(DateText.full(date))
					.font(.subheadline)
					.foregroundStyle(Palette.secondaryText)
			}
		}
		.frame(maxWidth: .infinity)
		.padding(.top, Spacing.s)
		.padding(.bottom, Spacing.xl)
	}

	private func row(_ solve: Solve, number: Int) -> some View {
		let isDropped = droppedIDs.contains(solve.id)
		let time = TimeFormat.string(solve.time, decimals: decimals) + (solve.penalty == .plusTwo ? "+" : "")
		return VStack(alignment: .leading, spacing: Spacing.xs) {
			HStack(alignment: .firstTextBaseline, spacing: Spacing.s) {
				Text(isDropped ? "(\(time))" : time)
					.font(font.font(size: 21, weight: .medium, relativeTo: .title3))
					.foregroundStyle(isDropped ? Palette.tertiaryText : solve.dnf ? Palette.danger : Palette.text)
				Spacer()
				Text(CountText.number(number))
					.font(.footnote.monospacedDigit())
					.foregroundStyle(Palette.tertiaryText)
					.accessibilityHidden(true)
			}
			if !solve.scramble.isEmpty {
				Text(solve.scramble)
					.font(.footnote.monospaced())
					.foregroundStyle(Palette.secondaryText)
					.multilineTextAlignment(.leading)
			}
		}
		.frame(maxWidth: .infinity, alignment: .leading)
		.padding(.vertical, Spacing.m)
		.contentShape(.rect)
		.accessibilityElement(children: .combine)
		.accessibilityHint(isDropped ? "Not counted in the average" : "")
	}

	private var currentTime: Double { summary?.time ?? time }

	private var droppedIDs: Set<String> {
		guard let breakdown = summary?.breakdown else { return [] }
		return breakdown.droppedBestIDs.union(breakdown.droppedWorstIDs)
	}

	private var decimals: Int { model.settings.timerDecimalPoints }

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }

	private nonisolated static func summary(_ solves: [Solve], original: [Solve], time: Double) async -> Summary {
		await Task.detached(priority: .userInitiated) {
			let hasChanged = zip(solves, original).contains { $0.time != $1.time }
			let filter = SolveFilter(fromTimerOnly: false)
			let average = hasChanged
				? SolveStatistics(solvesNewestFirst: solves, filter: filter).overallAverage?.time : nil
			return Summary(time: average ?? time, breakdown: AverageBreakdown(solves: solves))
		}.value
	}
}
