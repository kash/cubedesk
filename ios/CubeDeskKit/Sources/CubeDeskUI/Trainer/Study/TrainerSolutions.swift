import CubeDeskData
import SwiftUI

struct TrainerSolutions: View {
	let algorithm: TrainerCase
	let actions: TrainerActions
	@Environment(AppModel.self) private var model
	@State private var isAdding = false
	@State private var removal: TrainerSolution?

	private var store: TrainerStore { model.environment.trainer }

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.s) {
			HStack {
				Text("Solutions").font(.headline)
				Text("\(algorithm.solutions.count)").font(.subheadline).foregroundStyle(Palette.secondaryText)
				Spacer()
				Button("Add solution", systemImage: "plus") { isAdding = true }
					.labelStyle(.iconOnly)
					.frame(width: ControlHeight.compact, height: ControlHeight.compact)
					.contentShape(.rect)
			}
			if algorithm.solutions.isEmpty {
				Button("Add a solution") { isAdding = true }.buttonStyle(.secondary)
			} else {
				VStack(spacing: 0) {
					ForEach(algorithm.solutions) { option in
						if option != algorithm.solutions.first { Hairline() }
						row(option)
					}
				}
				.padding(.horizontal, Spacing.l)
				.panel()
			}
		}
		.disabled(store.isSaving)
		.sheet(isPresented: $isAdding) { AddSolution(algorithm: algorithm) }
		.alert("Delete this solution?", isPresented: $removal.isPresent(), presenting: removal) { option in
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive) {
				actions.perform { try await store.deleteSolution(option, for: algorithm.id) }
			}
		} message: { option in Text(option.text) }
	}

	private func row(_ option: TrainerSolution) -> some View {
		let selected = algorithm.solution == option.text
		return HStack(spacing: Spacing.xs) {
			Button {
				if !selected { actions.perform { try await store.selectSolution(option.text, for: algorithm.id) } }
			} label: {
				HStack(spacing: Spacing.m) {
					Image(systemName: selected ? "checkmark.circle.fill" : "circle")
						.foregroundStyle(selected ? Palette.chart : Palette.tertiaryText)
					VStack(alignment: .leading, spacing: Spacing.s) {
						Text(source(option))
							.font(.system(.footnote, weight: .medium))
							.foregroundStyle(selected ? Palette.chart : Palette.secondaryText)
						Text(option.text)
							.font(TimerFont(family: model.settings.device.timerFont).font(size: 16, weight: .medium, relativeTo: .callout))
							.foregroundStyle(Palette.text)
							.lineSpacing(4)
					}
					.frame(maxWidth: .infinity, alignment: .leading)
				}
				.multilineTextAlignment(.leading)
				.padding(.vertical, Spacing.l)
				.contentShape(.rect)
			}
			.accessibilityHint("Use this solution in practice")
			.accessibilityAddTraits(selected ? .isSelected : [])
			Menu {
				Button("Copy", systemImage: "doc.on.doc") {
					UIPasteboard.general.string = option.text
					Haptics.shared.succeed()
				}
				if option.canDelete {
					Button("Delete", systemImage: "trash", role: .destructive) { removal = option }
				}
			} label: {
				IconButtonLabel(systemImage: "ellipsis")
			}
			.accessibilityLabel("Solution options")
		}
		.buttonStyle(PressFadeStyle())
	}

	private func source(_ option: TrainerSolution) -> String {
		switch option.source {
		case .standard: option == algorithm.solutions.first ? "Default" : "Alternative"
		case .popular: "Popular"
		case .personal: "Personal"
		}
	}
}

private struct AddSolution: View {
	let algorithm: TrainerCase
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@FocusState private var isFocused: Bool
	@State private var text = ""
	@State private var actions = TrainerActions()

	var body: some View {
		let store = model.environment.trainer
		NavigationStack {
			Form {
				Section {
					TextField("Solution", text: $text, axis: .vertical)
						.lineLimit(2...5)
						.trainerNotation()
						.focused($isFocused)
				} footer: {
					Text("This becomes the solution shown when you practice \(algorithm.title).")
				}
			}
			.navigationTitle("Add solution")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Cancel", systemImage: "xmark") { dismiss() }
				}
				ToolbarItem(placement: .confirmationAction) {
					Button("Save", systemImage: "checkmark") {
						actions.perform {
							try await store.addSolution(text.normalizedMoves, for: algorithm.id)
							dismiss()
						}
					}
					.disabled(store.isSaving || text.normalizedMoves.isEmpty)
				}
			}
		}
		.trainerAlerts(actions)
		.presentationDetents([.medium, .large])
		.onAppear { isFocused = true }
	}
}

extension View {
	func trainerNotation() -> some View {
		font(.system(.callout, design: .monospaced))
			.autocorrectionDisabled()
			.textInputAutocapitalization(.never)
			.keyboardType(.asciiCapable)
	}
}

extension String {
	var normalizedMoves: String {
		replacingOccurrences(of: "’", with: "'")
			.replacingOccurrences(of: "‘", with: "'")
			.split(whereSeparator: \.isWhitespace).joined(separator: " ")
	}

	var moveLines: [String] {
		split(whereSeparator: \.isNewline).map { String($0).normalizedMoves }.filter { !$0.isEmpty }
	}
}
