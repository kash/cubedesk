import CubeDeskCore
import SwiftUI

struct NotesField: View {
	let solve: Solve
	let savedNotes: String?
	@Environment(AppModel.self) private var model
	@Environment(\.scenePhase) private var scenePhase
	@State private var text = ""
	@State private var lastSaved = ""
	@FocusState private var isFocused: Bool

	var body: some View {
		TextField("Add a note", text: $text, axis: .vertical)
			.font(.system(.body, weight: .medium))
			.foregroundStyle(Palette.text)
			.focused($isFocused)
			.padding(.horizontal, Spacing.l)
			.padding(.vertical, Spacing.m + 2)
			.frame(minHeight: ControlHeight.regular)
			.background(Palette.surface, in: .rect(cornerRadius: Radius.field, style: .continuous))
			.contentShape(.rect)
			.onTapGesture { isFocused = true }
			.accessibilityLabel("Notes")
			.onChange(of: solve.notes ?? savedNotes ?? "", initial: true) { _, notes in
				if text == lastSaved { text = notes }
				lastSaved = notes
			}
			.task(id: text) {
				try? await Task.sleep(for: .seconds(0.6))
				if !Task.isCancelled { save() }
			}
			.onChange(of: isFocused) { if !isFocused { save() } }
			.onChange(of: scenePhase) { if scenePhase != .active { save() } }
			.onDisappear(perform: save)
			.toolbar {
				if isFocused {
					ToolbarItemGroup(placement: .keyboard) {
						Spacer()
						Button("Done") { isFocused = false }
					}
				}
			}
	}

	private func save() {
		if text == lastSaved { return }
		lastSaved = text
		model.library.setNotes(text, forSolve: solve.id)
	}
}
