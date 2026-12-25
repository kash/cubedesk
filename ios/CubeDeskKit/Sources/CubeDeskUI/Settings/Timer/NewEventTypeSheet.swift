import CubeDeskCore
import SwiftUI

struct NewEventTypeSheet: View {
	var onCreate: (EventType) -> Void = { _ in }
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var name = ""
	@State private var scramble = "none"
	@State private var error: String?
	@FocusState private var isNaming: Bool

	var body: some View {
		ScrollView {
			VStack(alignment: .leading, spacing: Spacing.xxl) {
				VStack(alignment: .leading, spacing: Spacing.s) {
					FormField("Name, like 8x8 or Relay", text: $name, hasError: error != nil)
						.focused($isNaming)
						.submitLabel(.done)
						.onSubmit(create)
					if let error {
						Text(error).font(.subheadline).foregroundStyle(Palette.danger).transition(.opacity)
					}
				}
				VStack(alignment: .leading, spacing: Spacing.s) {
					Text("Scrambles")
						.font(.system(.body, weight: .semibold))
						.foregroundStyle(Palette.text)
						.accessibilityAddTraits(.isHeader)
					EventGrid(events: Self.scrambles, selection: scramble, choose: choose)
						.padding(.horizontal, -EventCell<EmptyView>.outset)
				}
			}
			.frame(maxWidth: 620)
			.frame(maxWidth: .infinity)
			.padding(.horizontal, Spacing.margin)
			.padding(.vertical, Spacing.s)
			.animation(Motion.snappy, value: error)
		}
		.scrollDismissesKeyboard(.immediately)
		.screenHeader { ScreenHeader("New event", trailing: { IconButton("Close", systemImage: "xmark") { dismiss() } }) }
		.safeAreaInset(edge: .bottom) {
			Button("Create event", action: create)
				.buttonStyle(.primary)
				.disabled(trimmedName.isEmpty)
				.frame(maxWidth: 620)
				.padding(.horizontal, Spacing.margin)
				.padding(.vertical, Spacing.m)
				.frame(maxWidth: .infinity)
				.background { Backdrop() }
		}
		.preferredColorScheme(.dark)
		.onAppear { isNaming = true }
		.onChange(of: name) { error = nil }
	}

	private static let scrambles =
		[EventType(id: "none", name: "No scrambles", scramble: "none")]
			+ ScrambleType.all.filter { $0.id != "none" }.map { EventType(id: $0.id, name: $0.name, scramble: $0.id) }

	private var trimmedName: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }

	private func choose(_ type: EventType) {
		Haptics.shared.select()
		withAnimation(Motion.fade) { scramble = type.id }
	}

	private func create() {
		if trimmedName.isEmpty { return }
		do {
			let event = try model.settings.createEventType(name: trimmedName, scramble: scramble)
			Haptics.shared.succeed()
			dismiss()
			onCreate(event)
		} catch {
			self.error = "You already have an event called \(trimmedName)."
			Haptics.shared.fail()
		}
	}
}
