import CubeDeskCore
import CubeDeskData
import SwiftUI

struct TrainerStudy: View {
	let id: String
	let practice: ([TrainerCase]) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var selectedID: String?
	@State private var isEditing = false
	@State private var confirmsDelete = false
	@State private var actions = TrainerActions()

	private var store: TrainerStore { model.environment.trainer }

	var body: some View {
		Group {
			if let item = store.caseByID(selectedID ?? id) {
				page(item)
			} else {
				ContentUnavailableView("Case unavailable", systemImage: "square.dashed")
			}
		}
		.background { Backdrop() }
		.navigationBarTitleDisplayMode(.inline)
		.trainerAlerts(actions)
	}

	private func page(_ item: TrainerCase) -> some View {
		GeometryReader { proxy in
			let wide = proxy.size.width >= 580 && !typeSize.isAccessibilitySize
			let layout = wide
				? AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.xl))
				: AnyLayout(VStackLayout(spacing: Spacing.l))
			ScrollView {
				VStack(spacing: Spacing.m) {
					navigation(item)
					layout {
						overview(item)
							.frame(maxWidth: wide ? proxy.size.width * 0.37 : .infinity)
						VStack(spacing: Spacing.l) {
							TrainerSolutions(algorithm: item, actions: actions)
							if let moves = item.setup { setup(moves) }
							AlgorithmStats(item: item)
						}
						.frame(maxWidth: .infinity)
					}
				}
				.padding(.horizontal, Spacing.margin)
				.padding(.bottom, Spacing.xl)
			}
			.id(item.id)
		}
		.navigationTitle(item.title)
		.toolbar {
			ToolbarItemGroup(placement: .topBarTrailing) {
				TrainerFavorite(algorithm: item, actions: actions)
				Menu {
					Button("Edit case", systemImage: "pencil") { isEditing = true }
					if !item.solution.isEmpty {
						Button("Copy solution", systemImage: "doc.on.doc") {
							UIPasteboard.general.string = item.solution
							Haptics.shared.succeed()
						}
					}
					if item.isCustom {
						Button("Delete case", systemImage: "trash", role: .destructive) { confirmsDelete = true }
					}
				} label: { Label("Case options", systemImage: "ellipsis") }
			}
		}
		.sheet(isPresented: $isEditing) {
			TrainerEditor(eventType: item.eventType, item: item)
		}
		.alert("Delete \(item.title)?", isPresented: $confirmsDelete) {
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive) {
				actions.perform {
					try await store.deleteCustom(item.id)
					dismiss()
				}
			}
		} message: {
			Text("This removes the case from your custom set. You can’t undo this.")
		}
	}

	private func navigation(_ item: TrainerCase) -> some View {
		let cases = store.groups(in: item.set).flatMap(\.cases)
		let group = [item.groupName, item.subgroupName].filter { !$0.isEmpty }.joined(separator: " · ")
		return HStack(spacing: Spacing.s) {
			Text(group.isEmpty ? item.set.title : group).font(.subheadline.weight(.medium))
			Spacer(minLength: 0)
			if cases.count > 1, let index = cases.firstIndex(where: { $0.id == item.id }) {
				IconButton("Previous case", systemImage: "chevron.left") {
					selectedID = cases[(index + cases.count - 1) % cases.count].id
				}
				Text("\(index + 1) of \(cases.count)").font(.footnote.monospacedDigit()).fixedSize()
				IconButton("Next case", systemImage: "chevron.right") {
					selectedID = cases[(index + 1) % cases.count].id
				}
			}
		}
		.foregroundStyle(Palette.secondaryText)
	}

	private func overview(_ item: TrainerCase) -> some View {
		VStack(spacing: Spacing.l) {
			TrainerDiagram(algorithm: item)
				.frame(width: 146, height: 146)
				.padding(.top, Spacing.s)
			if let slot = item.slot {
				Text("Insert the green and orange pair into the \(slot) slot.")
					.font(.subheadline).foregroundStyle(Palette.secondaryText)
			}
			if !item.description.isEmpty {
				Text(item.description).font(.callout).foregroundStyle(Palette.secondaryText)
			}
			let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout()) : AnyLayout(HStackLayout(spacing: Spacing.m))
			layout {
				LearningMenu(algorithm: item, actions: actions)
					.frame(maxWidth: .infinity)
				if item.setups.isEmpty {
					Button("Add scramble", systemImage: "plus") { isEditing = true }
						.buttonStyle(.secondary)
				} else {
					Button("Drill", systemImage: "play.fill") { practice([item]) }
						.buttonStyle(.primary)
				}
			}
		}
		.multilineTextAlignment(.center)
		.padding(Spacing.l)
		.panel()
	}

	private func setup(_ moves: String) -> some View {
		HStack(spacing: Spacing.m) {
			VStack(alignment: .leading, spacing: Spacing.s) {
				Text("Setup").font(.subheadline.weight(.medium)).foregroundStyle(Palette.secondaryText)
				Text(moves)
					.font(.system(.callout, design: .monospaced))
					.lineSpacing(4)
					.textSelection(.enabled)
			}
			Spacer(minLength: 0)
			IconButton("Copy setup", systemImage: "doc.on.doc") {
				UIPasteboard.general.string = moves
				Haptics.shared.succeed()
			}
		}
		.padding(Spacing.l)
		.panel()
	}
}
