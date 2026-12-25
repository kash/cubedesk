import CubeDeskCore
import SwiftUI

struct NewSessionSheet: View {
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var name = ""
	@State private var event = EventType.defaults[0]
	@State private var isPickingEvent = false
	@FocusState private var isFocused: Bool

	var body: some View {
		NavigationStack {
			ScrollView {
				VStack(spacing: Spacing.l) {
					TextField("Session name", text: $name)
						.font(.title3)
						.focused($isFocused)
						.submitLabel(.done)
						.onSubmit(create)
						.padding(.horizontal, Spacing.l)
						.frame(minHeight: ControlHeight.regular)
						.background(Palette.raised, in: .rect(cornerRadius: Radius.field, style: .continuous))
					DetailRow(label: "Event", value: event.name) { isPickingEvent = true }
					Button("Create session", action: create)
						.buttonStyle(.primary)
						.disabled(trimmedName.isEmpty)
						.padding(.top, Spacing.s)
				}
				.padding(.horizontal, Spacing.xl)
				.padding(.top, Spacing.s)
			}
			.navigationTitle("New session")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
			}
		}
		.presentationDetents([.height(320), .large])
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
		withAnimation { _ = model.library.createSession(name: trimmedName, eventType: event.id) }
		dismiss()
	}
}
