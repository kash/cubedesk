import CubeDeskCore
import SwiftUI

struct NewSessionSheet: View {
	var onCreate: () -> Void = {}
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var name = ""
	@State private var chosenEvent: EventType?
	@State private var isPickingEvent = false
	@State private var height: CGFloat = 210
	@FocusState private var isFocused: Bool

	private var event: EventType { chosenEvent ?? model.settings.currentEvent }

	var body: some View {
		ScrollView { form }
			.scrollBounceBehavior(.basedOnSize)
			.presentationDetents([.height(height)])
			.presentationDragIndicator(.visible)
			.presentationBackground(Palette.sheet)
			.onAppear { isFocused = true }
			.sheet(isPresented: $isPickingEvent, onDismiss: { isFocused = true }) {
				EventPickerSheet(selection: event.id) { chosenEvent = $0 }
			}
	}

	private var form: some View {
		VStack(spacing: Spacing.l) {
			HStack {
				Button { dismiss() } label: {
					Image(systemName: "xmark")
						.foregroundStyle(Palette.text)
						.frame(width: 36, height: 36)
						.background(Palette.raised, in: .circle)
						.contentShape(.circle.inset(by: -4))
				}
				.accessibilityLabel("Cancel")
				Spacer()
				Text("New session")
					.font(.system(.headline))
					.foregroundStyle(Palette.text)
					.accessibilityAddTraits(.isHeader)
				Spacer()
				Button(action: create) {
					Image(systemName: "checkmark")
						.foregroundStyle(trimmedName.isEmpty ? Palette.tertiaryText : Palette.onAccent)
						.frame(width: 36, height: 36)
						.background(trimmedName.isEmpty ? Palette.raised : Palette.white, in: .circle)
						.contentShape(.circle.inset(by: -4))
				}
				.disabled(trimmedName.isEmpty)
				.accessibilityLabel("Create session")
			}
			.font(.system(size: 15, weight: .semibold))
			.buttonStyle(PressFadeStyle())
			VStack(spacing: 0) {
				TextField("Session name", text: $name)
					.focused($isFocused)
					.submitLabel(.done)
					.onSubmit(create)
					.tint(Palette.white)
					.frame(minHeight: 54)
				Hairline()
				Button { isPickingEvent = true } label: {
					HStack(spacing: Spacing.s) {
						Text("Event").foregroundStyle(Palette.secondaryText)
						Spacer(minLength: 0)
						EventIcon(event: event, size: 24, isLit: true)
						Text(event.name).fontWeight(.medium).lineLimit(1)
						Image(systemName: "chevron.down")
							.font(.system(size: 11, weight: .medium))
							.foregroundStyle(Palette.secondaryText)
					}
					.frame(minHeight: 54)
					.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
			}
			.font(.system(.callout))
			.foregroundStyle(Palette.text)
			.padding(.horizontal, Spacing.l)
			.background(Palette.surface, in: .rect(cornerRadius: Radius.card))
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.top, Spacing.xl)
		.padding(.bottom, Spacing.m)
		.onGeometryChange(for: CGFloat.self, of: \.size.height) { height = $0 }
	}

	private var trimmedName: String {
		String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(200))
	}

	private func create() {
		if trimmedName.isEmpty { return }
		withAnimation(Motion.snappy) { _ = model.library.createSession(name: trimmedName, eventType: event.id) }
		onCreate()
		dismiss()
	}
}
