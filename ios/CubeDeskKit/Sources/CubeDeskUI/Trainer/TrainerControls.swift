import CubeDeskData
import SwiftUI

@MainActor @Observable
final class TrainerActions {
	var error: String?

	func perform(_ update: @escaping @MainActor () async throws -> Void) {
		Task {
			do {
				try await update()
				Haptics.shared.select()
			} catch is CancellationError {
			} catch {
				self.error = error.localizedDescription
				Haptics.shared.fail()
			}
		}
	}
}

extension View {
	func trainerAlerts(_ actions: TrainerActions) -> some View {
		alert("Couldn’t save changes", isPresented: Binding(
			get: { actions.error != nil }, set: { if !$0 { actions.error = nil } }
		)) {
			Button("OK", role: .cancel) {}
		} message: {
			Text(actions.error ?? "")
		}
	}
}

struct TrainerFavorite: View {
	let algorithm: TrainerCase
	let actions: TrainerActions
	@Environment(AppModel.self) private var model

	var body: some View {
		let store = model.environment.trainer
		Button {
			actions.perform { try await store.setFavorite(!algorithm.isFavorite, for: algorithm.id) }
		} label: {
			Label(algorithm.isFavorite ? "Remove from favorites" : "Add to favorites",
				systemImage: algorithm.isFavorite ? "star.fill" : "star")
				.foregroundStyle(algorithm.isFavorite ? Palette.yellow : Palette.text)
				.contentTransition(.symbolEffect(.replace))
		}
		.disabled(store.isSaving)
	}
}

struct LearningMenu: View {
	let algorithm: TrainerCase
	let actions: TrainerActions
	@Environment(AppModel.self) private var model

	var body: some View {
		let store = model.environment.trainer
		let state = algorithm.learningState
		Menu {
			Picker("Progress", selection: Binding(get: { state }, set: { choice in
				actions.perform { try await store.setLearningState(choice, for: algorithm.id) }
			})) {
				ForEach([TrainerLearningState.notStarted, .learning, .learned], id: \.self) { choice in
					Label(choice.title, systemImage: choice.symbol).tag(choice)
				}
			}
			.pickerStyle(.inline)
		} label: {
			Label {
				PickerLabel(state.title)
			} icon: {
				Image(systemName: state.symbol).foregroundStyle(state.color)
			}
			.font(.system(.subheadline, weight: .medium))
			.frame(minHeight: ControlHeight.compact)
			.contentShape(.rect)
		}
		.menuOrder(.fixed)
		.accessibilityLabel("Progress, \(state.title)")
		.disabled(store.isSaving)
	}
}

struct PracticeButton: View {
	let cases: [TrainerCase]
	var single = false
	let start: ([TrainerCase]) -> Void

	var body: some View {
		let ready = cases.filter { !$0.setups.isEmpty }
		Button { start(ready) } label: {
			Label(title(ready.count), systemImage: "play.fill")
				.lineLimit(1)
				.minimumScaleFactor(0.7)
		}
		.buttonStyle(.primary)
		.disabled(ready.isEmpty)
		.padding(.horizontal, Spacing.margin)
		.padding(.vertical, Spacing.s)
		.frame(maxWidth: 520)
		.frame(maxWidth: .infinity)
		.background {
			LinearGradient(colors: [.black.opacity(0), .black, .black], startPoint: .top, endPoint: .bottom)
				.ignoresSafeArea(edges: .bottom)
				.padding(.top, -Spacing.xl)
				.allowsHitTesting(false)
		}
	}

	private func title(_ count: Int) -> String {
		if single { return count == 0 ? "No scramble" : "Practice this case" }
		if count == 0 { return cases.isEmpty ? "Select cases" : "No scrambles" }
		return count == 1 ? "Practice 1 case" : "Practice \(count) cases"
	}
}
