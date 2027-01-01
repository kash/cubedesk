import CubeDeskData
import SwiftUI

struct TrainerGrid: View {
	let cases: [TrainerCase]
	let list: Bool
	let isSelecting: Bool
	@Binding var selection: Set<String>
	let actions: TrainerActions
	let open: (String) -> Void
	let practice: ([TrainerCase]) -> Void
	let select: (String) -> Void
	@ScaledMetric(relativeTo: .subheadline) private var minimum: CGFloat = 144

	var body: some View {
		LazyVGrid(columns: [GridItem(list ? .flexible() : .adaptive(minimum: minimum), spacing: Spacing.s)], spacing: Spacing.s) {
			ForEach(cases) { item in
				let chosen = selection.contains(item.id)
				Button {
					if isSelecting {
						if chosen { selection.remove(item.id) } else { selection.insert(item.id) }
						Haptics.shared.select()
					} else {
						open(item.id)
					}
				} label: {
					tile(item, chosen: chosen)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityLabel(item.title)
				.accessibilityValue(item.learningState.title + (item.isFavorite ? ", favorite" : ""))
				.accessibilityAddTraits(chosen ? .isSelected : [])
				.overlay(alignment: .topTrailing) {
					if isSelecting {
						Image(systemName: chosen ? "checkmark.circle.fill" : "circle")
							.font(.body)
							.foregroundStyle(chosen ? Palette.chart : Palette.secondaryText)
							.background(.black, in: .circle)
							.padding(6)
							.allowsHitTesting(false)
					} else {
						TrainerFavorite(algorithm: item, actions: actions)
							.labelStyle(.iconOnly)
							.font(.subheadline)
							.buttonStyle(FavoriteStyle())
					}
				}
				.contextMenu {
					if !isSelecting {
						Button("Drill", systemImage: "play.fill") { practice([item]) }.disabled(item.setups.isEmpty)
						TrainerFavorite(algorithm: item, actions: actions)
						LearningMenu(algorithm: item, actions: actions)
						Button("Select", systemImage: "checkmark.circle") { select(item.id) }
					}
				}
			}
		}
	}

	private func tile(_ item: TrainerCase, chosen: Bool) -> some View {
		let layout = list ? AnyLayout(HStackLayout(spacing: Spacing.l)) : AnyLayout(VStackLayout(spacing: Spacing.s))
		let size: CGFloat = list ? 58 : 78
		return layout {
			TrainerDiagram(algorithm: item)
				.frame(width: size, height: size)
			VStack(alignment: list ? .leading : .center, spacing: Spacing.xs) {
				HStack(spacing: Spacing.xs) {
					if item.learningState != .noData {
						Image(systemName: item.learningState.symbol)
							.foregroundStyle(item.learningState.color)
					}
					Text(item.title)
						.lineLimit(1)
						.minimumScaleFactor(0.72)
				}
				.font(.subheadline.weight(.semibold))
				if list {
					Text(item.solution).font(.system(.footnote, design: .monospaced))
						.multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true)
				}
				let count = item.solutions.count
				Text(count == 1 ? "1 solution" : "\(count) solutions")
					.font(.caption).foregroundStyle(Palette.secondaryText)
			}
			.frame(maxWidth: .infinity, alignment: list ? .leading : .center)
			.padding(.trailing, list ? Spacing.xl : 0)
		}
		.foregroundStyle(Palette.text)
		.padding(Spacing.m)
		.frame(maxWidth: .infinity)
		.panel(radius: Radius.tile)
		.overlay {
			if chosen {
				RoundedRectangle(cornerRadius: Radius.tile).fill(Palette.chart.opacity(0.08))
					.strokeBorder(Palette.chart, lineWidth: 2)
			}
		}
		.contentShape(.rect(cornerRadius: Radius.tile))
	}
}

private struct FavoriteStyle: ButtonStyle {
	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.frame(width: ControlHeight.compact, height: ControlHeight.compact)
			.contentShape(.rect)
			.opacity(configuration.isPressed ? 0.5 : 1)
	}
}
