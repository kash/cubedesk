import CubeDeskCore
import SwiftUI

struct LastSolveModule: View {
	let model: TimerModel

	var body: some View {
		let solve = model.library.solves(model.filter).first
		ModuleFrame(title: "Last solve", detail: solve?.startedAt.map { DateText.relative($0) }) {
			if let solve { details(solve) } else { ModulePlaceholder(model: model, text: "Your last solve will show up here") }
		}
	}

	private func details(_ solve: Solve) -> some View {
		Button { model.sheet = .solve(solve.id) } label: {
			HStack(spacing: Spacing.l) {
				VStack(alignment: .leading, spacing: Spacing.s) {
					HStack(alignment: .firstTextBaseline, spacing: Spacing.s) {
						Text(TimeFormat.string(solve.time, decimals: model.decimals))
							.font(model.font.font(size: 44, weight: .medium, relativeTo: .largeTitle))
							.foregroundStyle(solve.dnf ? Palette.red : Palette.text)
							.contentTransition(.numericText())
						if solve.plusTwo {
							Text("+2").font(.subheadline.weight(.semibold)).foregroundStyle(Palette.orange)
						}
					}
					.lineLimit(1)
					.minimumScaleFactor(0.5)
					Text(solve.scramble)
						.font(model.font.font(size: 13, relativeTo: .footnote))
						.foregroundStyle(Palette.secondaryText)
						.lineSpacing(3)
						.lineLimit(5)
				}
				.frame(maxWidth: .infinity, alignment: .leading)
				ScrambleDrawingView(
					scramble: solve.scramble, scrambleTypeID: model.settings.event(id: solve.eventType)?.scramble ?? "none",
					frontOnly: true
				)
				.frame(maxWidth: 92, maxHeight: 92)
			}
			.frame(maxHeight: .infinity)
			.contentShape(.rect)
		}
		.buttonStyle(.plain)
		.contextMenu { SolveMenu(model: model, solve: solve) }
		.animation(Motion.snappy, value: solve)
	}
}
