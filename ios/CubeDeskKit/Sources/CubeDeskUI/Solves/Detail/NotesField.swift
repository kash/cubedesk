import CubeDeskCore
import SwiftUI

struct NotesField: View {
	let solve: Solve
	let savedNotes: String?
	let reveal: () -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.scenePhase) private var scenePhase
	@State private var text = ""
	@State private var lastSaved = ""
	@FocusState private var isFocused: Bool

	var body: some View {
		HStack(spacing: Spacing.m) {
			Image(systemName: "square.and.pencil")
				.font(.system(.callout))
				.foregroundStyle(Palette.secondaryText)
				.accessibilityHidden(true)
			TextField("Add a note", text: $text, axis: .vertical)
				.font(.system(.callout))
				.foregroundStyle(Palette.text)
				.tint(Palette.white)
				.focused($isFocused)
				.accessibilityLabel("Notes")
			if isFocused {
				Button("Done") { isFocused = false }
					.font(.system(.callout, weight: .medium))
					.foregroundStyle(Palette.text)
					.buttonStyle(PressFadeStyle())
					.transition(.opacity)
			}
		}
		.padding(.vertical, Spacing.s)
		.frame(minHeight: ControlHeight.compact)
		.contentShape(.rect)
		.onTapGesture { isFocused = true }
		.animation(Motion.fade, value: isFocused)
		.onChange(of: solve.notes ?? savedNotes ?? "", initial: true) { _, notes in
			if text == lastSaved { text = notes }
			lastSaved = notes
		}
		.task(id: text) {
			try? await Task.sleep(for: .seconds(0.6))
			if !Task.isCancelled { save() }
		}
		.task(id: isFocused) {
			guard isFocused else { return }
			try? await Task.sleep(for: .seconds(0.4))
			if !Task.isCancelled { reveal() }
		}
		.onChange(of: isFocused) { if !isFocused { save() } }
		.onChange(of: scenePhase) { if scenePhase != .active { save() } }
		.onDisappear(perform: save)
	}

	private func save() {
		if text == lastSaved { return }
		lastSaved = text
		model.library.setNotes(text, forSolve: solve.id)
	}
}
