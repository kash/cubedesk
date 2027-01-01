import CubeDeskCore
import CubeDeskData
import SwiftUI

struct PracticeFigures: View {
	let filter: SolveFilter
	@Environment(AppModel.self) private var model

	var body: some View {
		let stats = model.library.statistics(filter, averages: [5, 12]).value
		HStack(spacing: Spacing.s) {
			figure("Attempts", CountText.number(model.library.count(filter)))
			figure("Best", time(stats?.bestSingle?.time))
			figure("ao5", time(stats?.currentAverage(of: 5)?.time))
			figure("ao12", time(stats?.currentAverage(of: 12)?.time))
		}
	}

	private func time(_ value: Double?) -> String {
		TimeFormat.string(value, decimals: model.settings.timerDecimalPoints)
	}

	private func figure(_ title: String, _ value: String) -> some View {
		VStack(spacing: Spacing.xs) {
			Text(value)
				.numerals(18, relativeTo: .headline)
				.contentTransition(.numericText())
			Text(title).font(.footnote).foregroundStyle(Palette.secondaryText)
		}
		.lineLimit(1)
		.minimumScaleFactor(0.6)
		.frame(maxWidth: .infinity)
		.accessibilityElement(children: .combine)
	}
}

struct PracticeHistory: View {
	let title: String
	let filter: SolveFilter
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var expanded: String?
	@State private var removal: Solve?

	var body: some View {
		let solves = model.library.solves(filter)
		let best = model.library.statistics(filter, averages: [5, 12]).value?.bestSingle?.time
		NavigationStack {
			List {
				Section {
					PracticeFigures(filter: filter).padding(.vertical, Spacing.s)
				}
				Section("Attempts") {
					ForEach(solves) { solve in
						row(solve, best: best)
					}
				}
			}
			.overlay {
				if solves.isEmpty {
					ContentUnavailableView("No attempts yet", systemImage: "stopwatch",
						description: Text("Your practice times will appear here."))
				}
			}
			.navigationTitle(title)
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .confirmationAction) {
					Button("Done", systemImage: "checkmark") { dismiss() }
				}
			}
		}
		.alert("Delete this attempt?", isPresented: $removal.isPresent(), presenting: removal) { solve in
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive) { model.library.deleteSolve(solve.id) }
		}
	}

	private func row(_ solve: Solve, best: Double?) -> some View {
		let item = solve.trainerName.flatMap(model.environment.trainer.caseByID)
		let isExpanded = expanded == solve.id
		return VStack(alignment: .leading, spacing: Spacing.s) {
			Button {
				withAnimation(Motion.snappy) { expanded = isExpanded ? nil : solve.id }
			} label: {
				HStack(spacing: Spacing.m) {
					if let item { TrainerDiagram(algorithm: item).frame(width: 38, height: 38) }
					VStack(alignment: .leading, spacing: 2) {
						Text(item?.title ?? "Practice").font(.system(.body, weight: .medium))
						if let date = solve.startedAt {
							Text(date, format: .dateTime.month(.abbreviated).day().hour().minute())
								.font(.caption).foregroundStyle(Palette.secondaryText)
						}
					}
					Spacer()
					if solve.isSmartCube {
						Image(systemName: "cube").font(.footnote).foregroundStyle(Palette.blue)
							.accessibilityLabel("Smart cube")
					}
					if !solve.dnf && solve.time == best {
						Image(systemName: "trophy.fill").font(.footnote).foregroundStyle(Palette.yellow)
							.accessibilityLabel("Best time")
					}
					if solve.plusTwo { Text("+2").font(.footnote).foregroundStyle(Palette.orange) }
					Text(TimeFormat.string(solve.time, decimals: model.settings.timerDecimalPoints))
						.numerals(18, relativeTo: .body)
						.foregroundStyle(solve.dnf ? Palette.danger : Palette.text)
					Image(systemName: "chevron.down").font(.caption)
						.foregroundStyle(Palette.secondaryText)
						.rotationEffect(.degrees(isExpanded ? 180 : 0))
				}
				.frame(minHeight: ControlHeight.compact)
				.contentShape(.rect)
			}
			.buttonStyle(.plain)
			if isExpanded {
				Text(solve.scramble)
					.font(.system(.callout, design: .monospaced))
					.lineSpacing(3)
					.textSelection(.enabled)
				PenaltyPicker(penalty: solve.penalty) { model.library.setPenalty($0, forSolve: solve.id) }
				Button("Delete attempt", role: .destructive) { removal = solve }.buttonStyle(.borderless)
			}
		}
		.swipeActions {
			Button("Delete", systemImage: "trash", role: .destructive) { removal = solve }
		}
	}
}
