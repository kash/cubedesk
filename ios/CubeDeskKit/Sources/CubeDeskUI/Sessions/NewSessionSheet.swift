import CubeDeskCore
import SwiftUI

struct NewSessionSheet: View {
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var name = ""
	@State private var event = EventType.defaults[0]
	@State private var isPickingEvent = false
	@State private var height: CGFloat = 300
	@FocusState private var isFocused: Bool

	var body: some View {
		VStack(alignment: .leading, spacing: 0) {
			ScreenHeader("New session", trailing: { IconButton("Close", systemImage: "xmark") { dismiss() } })
			TextField("Session name", text: $name, prompt: Text("Name").foregroundStyle(Palette.tertiaryText))
				.font(.system(size: 28, weight: .semibold))
				.tracking(-0.4)
				.foregroundStyle(Palette.text)
				.focused($isFocused)
				.submitLabel(.done)
				.onSubmit(create)
				.frame(minHeight: 64)
			Rectangle().fill(Palette.line).frame(height: 1)
			Button { isPickingEvent = true } label: {
				HStack {
					Text("Event").foregroundStyle(Palette.text)
					Spacer(minLength: Spacing.l)
					Text(event.name).foregroundStyle(Palette.secondaryText).lineLimit(1)
				}
				.font(.system(.body, weight: .medium))
				.frame(minHeight: 60)
				.contentShape(.rect)
			}
			.buttonStyle(PressFadeStyle())
			Button("Create session", action: create)
				.buttonStyle(.primary)
				.disabled(trimmedName.isEmpty)
				.padding(.top, Spacing.m)
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.top, Spacing.xl)
		.padding(.bottom, Spacing.l)
		.onGeometryChange(for: CGFloat.self, of: \.size.height) { height = $0 }
		.frame(maxHeight: .infinity, alignment: .top)
		.presentationDetents([.height(height)])
		.presentationBackground(Palette.sheet)
		.onAppear {
			event = model.settings.currentEvent
			isFocused = true
		}
		.sheet(isPresented: $isPickingEvent) {
			EventPickerSheet(selection: event.id) { event = $0 }
		}
	}

	private var trimmedName: String {
		String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(200))
	}

	private func create() {
		if trimmedName.isEmpty { return }
		withAnimation(Motion.snappy) { _ = model.library.createSession(name: trimmedName, eventType: event.id) }
		dismiss()
	}
}
