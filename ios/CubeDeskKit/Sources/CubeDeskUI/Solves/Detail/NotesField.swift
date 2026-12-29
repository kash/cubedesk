import CubeDeskCore
import SwiftUI

struct NotesField: View {
	let solve: Solve
	let savedNotes: String?
	@Binding var text: String
	@Binding var isEditing: Bool
	@Environment(AppModel.self) private var model
	@Environment(\.scenePhase) private var scenePhase
	@State private var lastSaved = ""

	var body: some View {
		VStack(alignment: .leading, spacing: 0) {
			if !isEditing {
				NotesAction(text: text, isEditing: $isEditing)
				if !text.isEmpty {
					Button { isEditing = true } label: {
						Text(verbatim: text)
							.multilineTextAlignment(.leading)
							.frame(maxWidth: .infinity, alignment: .leading)
							.contentShape(.rect)
					}
					.buttonStyle(PressFadeStyle())
				}
			}
		}
		.font(.system(.callout))
		.foregroundStyle(Palette.text)
		.onChange(of: solve.notes ?? savedNotes ?? "", initial: true) { _, notes in
			if text == lastSaved { text = notes }
			lastSaved = notes
		}
		.task(id: text) {
			try? await Task.sleep(for: .seconds(0.6))
			if !Task.isCancelled { save() }
		}
		.onChange(of: isEditing) { if !isEditing { save() } }
		.onChange(of: scenePhase) { if scenePhase != .active { save() } }
		.onDisappear(perform: save)
	}

	private func save() {
		if text == lastSaved { return }
		lastSaved = text
		model.library.setNotes(text, forSolve: solve.id)
	}
}

struct NotesEditor: View {
	@Binding var text: String
	@Binding var isEditing: Bool
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@FocusState private var isFocused: Bool

	var body: some View {
		VStack(alignment: .leading, spacing: 0) {
			NotesAction(text: text, isEditing: $isEditing)
			TextField("Write a note", text: $text, axis: .vertical)
				.lineLimit(2...(verticalSizeClass == .compact ? 3 : 6))
				.focused($isFocused)
				.tint(Palette.chart)
				.padding(Spacing.m)
				.background(Palette.surface, in: .rect(cornerRadius: Radius.field))
				.accessibilityLabel("Notes")
				.onAppear { isFocused = true }
		}
		.font(.system(.callout))
		.foregroundStyle(Palette.text)
		.onChange(of: isFocused) { if !isFocused { isEditing = false } }
	}
}

private struct NotesAction: View {
	let text: String
	@Binding var isEditing: Bool

	var body: some View {
		Button { isEditing.toggle() } label: {
			HStack(spacing: Spacing.xs) {
				Text("Notes")
					.font(.system(.callout))
					.foregroundStyle(Palette.secondaryText)
				Spacer()
				if !isEditing && text.isEmpty {
					Image(systemName: "plus").font(.system(size: 12, weight: .semibold))
				}
				Text(isEditing ? "Done" : text.isEmpty ? "Add" : "Edit")
					.font(.system(.subheadline, weight: .medium))
			}
			.foregroundStyle(Palette.chart)
			.frame(minHeight: 50)
			.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel(isEditing ? "Done editing notes" : text.isEmpty ? "Add a note" : "Edit notes")
	}
}
