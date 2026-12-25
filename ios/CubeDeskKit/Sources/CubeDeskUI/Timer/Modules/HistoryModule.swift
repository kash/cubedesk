import CubeDeskCore
import SwiftUI

struct HistoryModule: View {
	private static let shownCount = 60

	let model: TimerModel

	var body: some View {
		let all = model.library.solves(model.filter)
		let solves = Array(all.prefix(Self.shownCount))
		let total = all.count
		ModuleFrame(title: "Solves", detail: total > 0 ? CountText.number(total) : nil) {
			if total > 0 {
				ModuleButton(title: "See all solves", systemImage: "arrow.up.right") { model.app.tab = .solves }
			}
		} content: {
			if solves.isEmpty {
				ModulePlaceholder(model: model, text: "Your solves will show up here")
			} else {
				ScrollView {
					LazyVGrid(columns: columns, spacing: 0) {
						ForEach(Array(solves.enumerated()), id: \.element.id) { index, solve in
							HistoryCell(model: model, solve: solve, number: total - index)
						}
					}
				}
				.scrollIndicators(.hidden)
				.scrollEdgeFade()
			}
		}
	}

	private var columns: [GridItem] {
		[GridItem(.adaptive(minimum: 104), spacing: Spacing.s, alignment: .leading)]
	}
}

private struct HistoryCell: View {
	let model: TimerModel
	let solve: Solve
	let number: Int

	var body: some View {
		Button { model.sheet = .solve(solve.id) } label: {
			VStack(alignment: .leading, spacing: 1) {
				Text(TimeFormat.string(solve.time, decimals: model.decimals))
					.font(model.font.font(size: 19, weight: .medium, relativeTo: .title3))
					.foregroundStyle(solve.dnf ? Palette.red : solve.plusTwo ? Palette.orange : Palette.text)
					.minimumScaleFactor(0.6)
				Text(CountText.number(number))
					.font(.caption2)
					.foregroundStyle(Palette.tertiaryText)
			}
			.lineLimit(1)
			.frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
			.contentShape(.rect)
		}
		.buttonStyle(.plain)
		.contextMenu { SolveMenu(model: model, solve: solve) }
		.accessibilityLabel("Solve \(number), \(TimeFormat.string(solve.time, decimals: model.decimals))")
	}
}
