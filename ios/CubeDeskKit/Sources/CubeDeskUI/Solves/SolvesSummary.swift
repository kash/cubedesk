import CubeDeskCore
import SwiftUI

struct SolvesSummary: View {
	let list: SolveListModel
	let contents: SolveListContents
	let showStats: () -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dynamicTypeSize) private var typeSize

	var body: some View {
		ViewThatFits(in: .horizontal) {
			HStack(alignment: .firstTextBaseline, spacing: Spacing.l) {
				description
				Spacer(minLength: 0)
				trailing
			}
			VStack(alignment: .leading, spacing: Spacing.xs) {
				description
				trailing
			}
			.frame(maxWidth: .infinity, alignment: .leading)
			.padding(.top, Spacing.xs)
		}
		.font(.system(.subheadline))
		.monospacedDigit()
		.lineLimit(1)
		.frame(minHeight: ControlHeight.compact)
	}

	private var description: some View {
		Text(text)
			.foregroundStyle(Palette.secondaryText)
			.contentTransition(.numericText())
	}

	@ViewBuilder private var trailing: some View {
		if !list.query.activeConditions.isEmpty {
			Button("Clear filters") { withAnimation(Motion.snappy) { list.query.clearConditions() } }
				.fontWeight(.medium)
				.foregroundStyle(Palette.text)
				.buttonStyle(PressFadeStyle())
		} else if contents.hasOneEvent, contents.solves.count > 1, let best = contents.best, let mean = contents.mean {
			Button(action: showStats) {
				let layout = typeSize.isAccessibilitySize
					? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.xs)) : AnyLayout(HStackLayout(spacing: Spacing.m))
				layout {
					figure("best", best)
					figure("average", mean)
				}
				.contentShape(.rect.inset(by: -10))
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityHint("Shows stats")
		}
	}

	private func figure(_ name: String, _ time: Double) -> some View {
		HStack(spacing: 5) {
			Text(name).foregroundStyle(Palette.secondaryText)
			Text(TimeFormat.string(time, decimals: model.settings.timerDecimalPoints)).foregroundStyle(Palette.text)
		}
		.accessibilityElement(children: .combine)
	}

	private var text: String {
		if !model.library.isLoaded { return "Loading solves" }
		let conditions = list.query.activeConditions.map { condition in
			let title = list.query.title(of: condition)
			return title.prefix(1).lowercased() + title.dropFirst()
		}
		return ([CountText.solves(contents.solves.count)] + conditions).joined(separator: ", ")
	}
}
