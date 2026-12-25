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
		NavigationStack {
			List {
				SettingsSection(footer: error) {
					TextField("Name, like 8x8 or Relay", text: $name)
						.focused($isNaming)
						.submitLabel(.done)
						.onSubmit(create)
				}
				SettingsSection(title: "Scrambles") {
					ForEach(Self.scrambleTypes) { type in
						ChoiceRow(title: type.id == "none" ? "No scrambles" : type.name, isSelected: type.id == scramble) {
							scramble = type.id
						}
					}
				}
			}
			.settingsList()
			.scrollDismissesKeyboard(.immediately)
			.inlineTitle("New event")
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Cancel") { dismiss() }
				}
				ToolbarItem(placement: .confirmationAction) {
					Button("Create", action: create).disabled(trimmedName.isEmpty)
				}
			}
		}
		.preferredColorScheme(.dark)
		.onAppear { isNaming = true }
		.onChange(of: name) { error = nil }
	}

	private static let scrambleTypes =
		ScrambleType.all.filter { $0.id == "none" } + ScrambleType.all.filter { $0.id != "none" }

	private var trimmedName: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }

	private func create() {
		if trimmedName.isEmpty { return }
		do {
			onCreate(try model.settings.createEventType(name: trimmedName, scramble: scramble))
			Haptics.shared.succeed()
			dismiss()
		} catch {
			self.error = "You already have an event called \(trimmedName)."
			Haptics.shared.fail()
		}
	}
}
