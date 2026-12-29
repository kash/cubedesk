import CubeDeskCore
import CubeDeskData
import CubeDeskPuzzles
import SwiftUI

struct TrainerEditor: View {
	let item: TrainerCase?
	let onSave: (String) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@State private var eventType: String
	@State private var name: String
	@State private var group: String
	@State private var notes: String
	@State private var solution: String
	@State private var alternatives: String
	@State private var scrambles: String
	@State private var rotation: Int
	@State private var colors: [String]
	@State private var threeD: Bool
	@State private var painting = false
	@State private var confirmsReset = false
	@State private var actions = TrainerActions()

	init(eventType: String, item: TrainerCase? = nil, onSave: @escaping (String) -> Void = { _ in }) {
		self.item = item
		self.onSave = onSave
		_eventType = State(initialValue: eventType)
		let custom = item?.isCustom == true
		_name = State(initialValue: (custom ? item?.baseName : item?.name) ?? "")
		_group = State(initialValue: item?.groupName ?? "")
		_notes = State(initialValue: item?.description ?? "")
		_solution = State(initialValue: item?.baseSolution ?? "")
		_alternatives = State(initialValue: item?.alternateSolutions.joined(separator: "\n") ?? "")
		let setups = (custom ? item?.baseScrambles : item?.scrambles) ?? []
		let automatic = custom && TrainerMoves.cubeSize(for: eventType) != nil
			&& setups == ([item?.baseSolution ?? ""] + (item?.alternateSolutions ?? [])).compactMap(TrainerMoves.inverse)
		_scrambles = State(initialValue: automatic ? "" : setups.joined(separator: "\n"))
		_rotation = State(initialValue: item?.rotate ?? 0)
		let automaticColors = TrainerPosition.colors(eventType: eventType, solution: item?.baseSolution ?? "", threeD: item?.threeD ?? false)
		_colors = State(initialValue: item?.colors == automaticColors ? [] : item?.colors ?? [])
		_threeD = State(initialValue: item?.threeD ?? false)
	}

	private var store: TrainerStore { model.environment.trainer }
	private var isCustom: Bool { item?.isCustom ?? true }
	private var cube: Bool { TrainerMoves.cubeSize(for: eventType) != nil }

	private var setups: [String] {
		let lines = scrambles.moveLines
		if !lines.isEmpty || !isCustom || !cube { return lines }
		return ([solution.normalizedMoves] + alternatives.moveLines).compactMap(TrainerMoves.inverse)
	}

	private var canSave: Bool {
		!store.isSaving && (!isCustom || (!name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
			&& !solution.normalizedMoves.isEmpty && !setups.isEmpty))
	}

	var body: some View {
		NavigationStack {
			Form {
				Section {
					TextField("Case name", text: $name)
					if isCustom {
						Picker("Event", selection: $eventType) {
							ForEach(EventType.defaults) { event in Text(event.name).tag(event.id) }
						}
						.disabled(item != nil)
						.onChange(of: eventType) { colors = [] }
						TextField("Group (optional)", text: $group)
					}
				} footer: {
					if model.account.isGuest { Text("Guest cases and preferences stay on this device.") }
				}

				if isCustom {
					Section("Solution") {
						TextField("Enter moves", text: $solution, axis: .vertical).trainerNotation()
						TextField("Alternatives, one per line", text: $alternatives, axis: .vertical).trainerNotation()
					}
				}
				if cube { diagram }
				Section {
					TextField("Scrambles, one per line", text: $scrambles, axis: .vertical)
						.lineLimit(2...10)
						.trainerNotation()
				} header: {
					Text("Scrambles")
				} footer: {
					if !isCustom {
						Text("Leave blank to use the original scrambles.")
					} else if cube && !setups.isEmpty && scrambles.moveLines.isEmpty {
						Text("Generated from the solutions\n" + setups.joined(separator: "\n"))
					} else if scrambles.moveLines.isEmpty {
						Text(cube && solution.isEmpty ? "Enter a solution to generate a scramble." : "Add a scramble to practice this case.")
					}
				}
				if isCustom {
					Section("Notes") {
						TextField("Description (optional)", text: $notes, axis: .vertical)
					}
				}
				if let item, item.hasOverrides {
					Section {
						Button("Reset overrides", role: .destructive) { confirmsReset = true }
							.disabled(store.isSaving)
					} footer: {
						Text("Restore the original name, scrambles and rotation. Your preferred solution will stay selected.")
					}
				}
			}
			.scrollDismissesKeyboard(.interactively)
			.navigationTitle(item == nil ? "New case" : "Edit case")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Cancel", systemImage: "xmark") { dismiss() }.disabled(store.isSaving)
				}
				ToolbarItem(placement: .confirmationAction) {
					if store.isSaving { ProgressView() } else {
						Button("Save", systemImage: "checkmark", action: save).disabled(!canSave)
					}
				}
			}
		}
		.interactiveDismissDisabled(store.isSaving)
		.trainerAlerts(actions)
		.alert("Reset case overrides?", isPresented: $confirmsReset) {
			Button("Cancel", role: .cancel) {}
			Button("Reset", role: .destructive) {
				guard let item else { return }
				actions.perform {
					try await store.resetCase(item.id)
					dismiss()
				}
			}
		}
		.sheet(isPresented: $painting) {
			TrainerPaintSheet(eventType: eventType, solution: solution, colors: colors, threeD: threeD) {
				colors = $0
				threeD = $1
			}
		}
	}

	private var diagram: some View {
		Section {
			HStack(spacing: Spacing.xl) {
				Group {
					if let item, !isCustom {
						TrainerDiagram(algorithm: item, rotate: rotation)
					} else {
						TrainerDiagram(eventType: eventType, colors: colors, threeD: threeD, rotate: rotation, solution: solution)
					}
				}
					.frame(width: 92, height: 92)
					.padding(.vertical, Spacing.s)
				if isCustom {
					Button("Edit stickers", systemImage: "paintpalette") { painting = true }
				} else {
					Button("Rotate \(rotation)°", systemImage: "rotate.right") {
						withAnimation(Motion.snappy) { rotation = (rotation + 90) % 360 }
					}
				}
			}
		}
	}

	private func save() {
		actions.perform {
			if let item, !isCustom {
				try await store.editCase(item.id, name: name, rotate: rotation, scrambles: setups)
				dismiss()
			} else {
				let stickers = colors.isEmpty
					? TrainerPosition.colors(eventType: eventType, solution: solution, threeD: threeD) : colors
				let id = try await store.saveCustom(
					id: item?.id, name: name, eventType: eventType, groupName: group,
					solution: solution.normalizedMoves, scrambles: setups, colors: stickers, threeD: threeD,
					description: notes, alternateSolutions: alternatives.moveLines
				)
				dismiss()
				onSave(id)
			}
		}
	}
}

private struct TrainerPaintSheet: View {
	let eventType: String
	let solution: String
	@State var colors: [String]
	@State var threeD: Bool
	let save: ([String], Bool) -> Void
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		NavigationStack {
			ScrollView {
				TrainerStickerEditor(eventType: eventType, solution: solution, colors: $colors, threeD: $threeD)
			}
			.navigationTitle("Edit stickers")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Cancel", systemImage: "xmark") { dismiss() }
				}
				ToolbarItem(placement: .confirmationAction) {
					Button("Done", systemImage: "checkmark") {
						save(colors, threeD)
						dismiss()
					}
				}
			}
		}
	}
}
