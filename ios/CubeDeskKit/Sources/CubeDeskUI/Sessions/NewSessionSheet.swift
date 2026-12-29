import CubeDeskCore
import SwiftUI

struct NewSessionSheet: View {
	var onCreate: () -> Void = {}
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var name = ""
	@State private var chosenEvent: EventType?
	@State private var isPickingEvent = false
	@State private var formHeight: CGFloat = 128
	@FocusState private var isFocused: Bool

	private var event: EventType { chosenEvent ?? model.settings.currentEvent }

	var body: some View {
		NavigationStack {
			ScrollView { form }
				.scrollBounceBehavior(.basedOnSize)
				.navigationTitle("New session")
				.navigationBarTitleDisplayMode(.inline)
				.toolbar {
					ToolbarItem(placement: .cancellationAction) {
						Button("Cancel", systemImage: "xmark") { dismiss() }
					}
					ToolbarItem(placement: .confirmationAction) {
						Button("Create session", systemImage: "checkmark", action: create)
							.disabled(trimmedName.isEmpty)
					}
				}
		}
		.presentationDetents([.height(formHeight + ControlHeight.compact + Spacing.xl)])
		.presentationDragIndicator(.visible)
		.onAppear { isFocused = true }
		.sheet(isPresented: $isPickingEvent, onDismiss: { isFocused = true }) {
			EventPickerSheet(selection: event.id) { chosenEvent = $0 }
		}
	}

	private var form: some View {
		let compact = verticalSizeClass == .compact && !typeSize.isAccessibilitySize
		let layout = compact ? AnyLayout(HStackLayout(spacing: Spacing.l)) : AnyLayout(VStackLayout(spacing: 0))
		return layout {
			TextField("Session name", text: $name)
				.focused($isFocused)
				.submitLabel(.done)
				.onSubmit(create)
				.tint(Palette.white)
				.frame(minHeight: 54)
			if compact {
				Rectangle().fill(Palette.line).frame(width: 1, height: 24)
			} else {
				Hairline()
			}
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
		.padding(.horizontal, Spacing.margin)
		.padding(.top, Spacing.s)
		.padding(.bottom, Spacing.m)
		.onGeometryChange(for: CGFloat.self, of: \.size.height) { formHeight = $0 }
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
