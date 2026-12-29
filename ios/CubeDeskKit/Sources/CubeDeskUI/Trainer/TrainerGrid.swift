import CubeDeskData
import SwiftUI

struct TrainerGrid: View {
	let cases: [TrainerCase]
	let isSelecting: Bool
	@Binding var selection: Set<String>
	let actions: TrainerActions
	let open: (String) -> Void
	let practice: ([TrainerCase]) -> Void
	let select: (String) -> Void
	@ScaledMetric(relativeTo: .subheadline) private var minimum: CGFloat = 98

	var body: some View {
		LazyVGrid(columns: [GridItem(.adaptive(minimum: minimum), spacing: Spacing.s)], spacing: Spacing.s) {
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
				.contextMenu {
					if !isSelecting {
						Button("Practice", systemImage: "play.fill") { practice([item]) }.disabled(item.setups.isEmpty)
						TrainerFavorite(algorithm: item, actions: actions)
						LearningMenu(algorithm: item, actions: actions)
						Button("Select", systemImage: "checkmark.circle") { select(item.id) }
					}
				}
			}
		}
	}

	private func tile(_ item: TrainerCase, chosen: Bool) -> some View {
		VStack(spacing: Spacing.m) {
			TrainerDiagram(algorithm: item)
				.aspectRatio(1, contentMode: .fit)
				.frame(maxWidth: 78)
				.padding(.horizontal, Spacing.l)
			HStack(spacing: Spacing.xs) {
				if item.learningState != .notStarted {
					Image(systemName: item.learningState.symbol)
						.foregroundStyle(item.learningState.color)
				}
				Text(item.title)
					.lineLimit(1)
					.minimumScaleFactor(0.72)
			}
			.font(.system(.subheadline, weight: .medium))
			.foregroundStyle(Palette.text)
			.padding(.horizontal, Spacing.s)
		}
		.padding(.top, Spacing.margin)
		.padding(.bottom, Spacing.m)
		.frame(maxWidth: .infinity)
		.panel(radius: Radius.tile)
		.overlay {
			if chosen {
				RoundedRectangle(cornerRadius: Radius.tile).fill(Palette.chart.opacity(0.08))
					.strokeBorder(Palette.chart, lineWidth: 2)
			}
		}
		.overlay(alignment: .topTrailing) {
			if isSelecting {
				Image(systemName: chosen ? "checkmark.circle.fill" : "circle")
					.font(.body)
					.foregroundStyle(chosen ? Palette.chart : Palette.secondaryText)
					.background(.black, in: .circle)
					.padding(6)
			} else if item.isFavorite {
				Image(systemName: "star.fill").font(.caption2).foregroundStyle(Palette.yellow).padding(7)
			}
		}
		.contentShape(.rect(cornerRadius: Radius.tile))
	}
}
