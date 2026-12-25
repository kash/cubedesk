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
		ScrollView { form }
			.scrollBounceBehavior(.basedOnSize)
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

	private var form: some View {
		VStack(alignment: .leading, spacing: 0) {
			ScreenHeader("New session", trailing: { IconButton("Close", systemImage: "xmark") { dismiss() } })
			FormField("Session name", text: $name)
				.focused($isFocused)
				.submitLabel(.done)
				.onSubmit(create)
				.padding(.top, Spacing.s)
			Button { isPickingEvent = true } label: {
				HStack {
					Text("Event").foregroundStyle(Palette.secondaryText)
					Spacer(minLength: Spacing.l)
					PickerLabel(event.name).foregroundStyle(Palette.text)
				}
				.font(.system(.body))
				.padding(.horizontal, Spacing.l)
				.frame(minHeight: ControlHeight.regular)
				.outlined(radius: Radius.field)
			}
			.buttonStyle(PressFadeStyle())
			.padding(.top, Spacing.m)
			Button("Create session", action: create)
				.buttonStyle(.primary)
				.disabled(trimmedName.isEmpty)
				.padding(.top, Spacing.xl)
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.top, Spacing.xl)
		.padding(.bottom, Spacing.l)
		.onGeometryChange(for: CGFloat.self, of: \.size.height) { height = $0 }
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
