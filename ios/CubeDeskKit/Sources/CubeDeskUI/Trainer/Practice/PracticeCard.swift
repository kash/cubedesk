import CubeDeskData
import SwiftUI

enum PracticeHint: String, CaseIterable {
	case hidden = "Hide case"
	case diagram = "Show diagram"
	case solution = "Show solution"

	var symbol: String {
		switch self {
		case .hidden: "eye.slash"
		case .diagram: "square.grid.3x3"
		case .solution: "text.alignleft"
		}
	}
}

struct PracticeCard: View {
	let session: PracticeSession
	let actions: TrainerActions
	let hint: PracticeHint
	let compact: Bool
	@Environment(AppModel.self) private var model

	private var item: TrainerCase { session.algorithm }
	private var hidden: Bool { hint == .hidden && !session.revealed }
	private var showMoves: Bool { hint == .solution || session.revealed }

	var body: some View {
		VStack(spacing: 0) {
			Button {
				if showMoves || (!hidden && item.solution.isEmpty) {
					session.showsSolutions = true
				} else {
					withAnimation(Motion.snappy) { session.revealed = true }
				}
			} label: {
				if hidden {
					Label("Reveal case", systemImage: "eye")
						.font(.headline)
						.frame(maxWidth: .infinity, maxHeight: .infinity)
						.contentShape(.rect)
				} else {
					prompt
				}
			}
			.buttonStyle(PressFadeStyle())
			if !hidden {
				Hairline()
				HStack(spacing: Spacing.s) {
					LearningMenu(algorithm: item, actions: actions)
					Spacer()
					TrainerFavorite(algorithm: item, actions: actions)
						.labelStyle(.iconOnly)
						.buttonStyle(AttemptButtonStyle())
					IconButton("Solutions", systemImage: "square.stack") { session.showsSolutions = true }
				}
				.padding(.vertical, Spacing.xs)
			}
		}
		.padding(.horizontal, Spacing.l)
		.panel()
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
	}

	private var prompt: some View {
		let size: CGFloat = compact ? 72 : 88
		return HStack(spacing: Spacing.l) {
			TrainerDiagram(algorithm: item)
				.frame(maxWidth: size, maxHeight: size)
				.aspectRatio(1, contentMode: .fit)
			VStack(alignment: .leading, spacing: Spacing.s) {
				Text(item.title)
					.font(.headline)
					.lineLimit(1)
				if showMoves && !item.solution.isEmpty {
					Text(item.solution)
						.font(TimerFont(family: model.settings.device.timerFont).font(size: 16, weight: .medium, relativeTo: .body))
						.lineSpacing(3)
						.minimumScaleFactor(0.72)
				} else {
					Label(item.solution.isEmpty ? "Add solution" : "Show solution", systemImage: "eye")
						.foregroundStyle(Palette.chart)
						.font(.subheadline)
				}
			}
			.frame(maxWidth: .infinity, alignment: .leading)
			.multilineTextAlignment(.leading)
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.padding(.vertical, Spacing.m)
		.contentShape(.rect)
	}
}

struct PracticeSolutions: View {
	let session: PracticeSession
	@State private var actions = TrainerActions()
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		let item = session.algorithm
		NavigationStack {
			ScrollView {
				TrainerDiagram(algorithm: item)
					.frame(width: 114, height: 114)
					.padding(.top, Spacing.l)
				TrainerSolutions(algorithm: item, actions: actions)
					.padding(Spacing.margin)
			}
			.navigationTitle(item.title)
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .confirmationAction) {
					Button("Done", systemImage: "checkmark") { dismiss() }
				}
			}
		}
		.trainerAlerts(actions)
	}
}
