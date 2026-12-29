import CubeDeskCore
import SwiftUI

struct LastSolveModule: View {
	let model: TimerModel
	@Environment(\.verticalSizeClass) private var heightClass

	var body: some View {
		if let solve = model.library.solves(model.filter).first {
			details(solve)
				.padding(.horizontal, ModuleBox.inset)
				.padding(.vertical, Spacing.s)
				.animation(Motion.snappy, value: solve)
		} else {
			ModulePlaceholder(model: model, text: "Your last solve will show up here")
		}
	}

	private func details(_ solve: Solve) -> some View {
		GeometryReader { proxy in
			let compact = heightClass == .compact
			let short = proxy.size.height < 130
			if compact || proxy.size.height > proxy.size.width {
				VStack(spacing: Spacing.xs) {
					time(solve)
						.frame(maxWidth: .infinity, alignment: compact ? .leading : .center)
						.padding(.trailing, compact ? proxy.size.width / 2 : 0)
					puzzle(solve)
					moves(solve)
						.multilineTextAlignment(.center)
						.lineLimit(3)
					actions(solve)
				}
				.frame(maxWidth: .infinity, maxHeight: .infinity)
			} else {
				HStack(spacing: Spacing.m) {
					VStack(alignment: .leading, spacing: short ? 0 : Spacing.xs) {
						time(solve, short: short)
						moves(solve, short: short)
							.lineLimit(4)
						actions(solve)
					}
					.frame(maxWidth: .infinity, alignment: .leading)
					puzzle(solve).frame(maxWidth: short ? 112 : 138)
				}
				.frame(maxWidth: .infinity, maxHeight: .infinity)
			}
		}
	}

	@ViewBuilder
	private func puzzle(_ solve: Solve) -> some View {
		if !solve.scramble.isEmpty, let typeID = model.settings.event(id: solve.eventType)?.scramble,
			ScramblePuzzle.supports(typeID) {
			ScramblePuzzle(scramble: solve.scramble, typeID: typeID)
		}
	}

	@ViewBuilder
	private func moves(_ solve: Solve, short: Bool = false) -> some View {
		if !solve.scramble.isEmpty {
			Text(verbatim: solve.scramble)
				.font(model.font.font(size: short ? 12 : 13, relativeTo: .footnote))
				.foregroundStyle(Palette.secondaryText)
				.lineSpacing(short ? 1 : 2)
				.minimumScaleFactor(0.8)
		}
	}

	private func time(_ solve: Solve, short: Bool = false) -> some View {
		Text(TimeFormat.string(solve.time, decimals: model.decimals))
			.font(Numerals.font(size: short ? 26 : 32))
			.foregroundStyle(solve.dnf ? Palette.red : Palette.text)
			.lineLimit(1)
			.minimumScaleFactor(0.5)
			.contentTransition(.numericText())
			.moduleValue { model.sheet = .solve(solve.id) }
			.contextMenu { SolveMenu(model: model, solve: solve) }
	}

	private func actions(_ solve: Solve) -> some View {
		HStack(spacing: Spacing.s) {
			PenaltyButtons(penalty: solve.penalty) { model.latest.setPenalty($0, on: solve) }
			Button("Delete solve", systemImage: "xmark", role: .destructive) {
				model.latest.requestDelete(solve)
			}
			.labelStyle(.iconOnly)
			.buttonStyle(.quiet)
		}
	}
}
