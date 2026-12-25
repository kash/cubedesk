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
	@ScaledMetric(relativeTo: .body) private var tileWidth: CGFloat = 78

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
				VStack(alignment: .leading, spacing: Spacing.m) {
					Text("Scrambles")
						.font(.system(.title3, weight: .bold))
						.foregroundStyle(Palette.text)
						.accessibilityAddTraits(.isHeader)
					LazyVGrid(columns: [GridItem(.adaptive(minimum: tileWidth), spacing: 0)], spacing: 0) {
						ForEach(Self.scrambleTypes) { tile($0) }
					}
					.padding(.horizontal, -Spacing.s)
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
				.padding(.bottom, Spacing.m)
		}
		.preferredColorScheme(.dark)
		.onAppear { isNaming = true }
		.onChange(of: name) { error = nil }
	}

	private func tile(_ type: ScrambleType) -> some View {
		let event = EventType(id: type.id, name: type.id == "none" ? "None" : type.name, scramble: type.id)
		return Button { choose(type) } label: { EventTile(event: event, isSelected: type.id == scramble) }
			.buttonStyle(EventTileStyle())
	}

	private static let scrambleTypes =
		ScrambleType.all.filter { $0.id == "none" } + ScrambleType.all.filter { $0.id != "none" }

	private var trimmedName: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }

	private func choose(_ type: ScrambleType) {
		Haptics.shared.select()
		withAnimation(Motion.snappy) { scramble = type.id }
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
