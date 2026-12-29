import CubeDeskCore
import CubeDeskData
import SwiftUI

struct TrainerStudy: View {
	let id: String
	let practice: ([TrainerCase]) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var isEditing = false
	@State private var confirmsDelete = false
	@State private var history = false
	@State private var actions = TrainerActions()

	private var store: TrainerStore { model.environment.trainer }

	var body: some View {
		Group {
			if let item = store.caseByID(id) {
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
		let filter = SolveFilter.trainer(caseID: id)
		return GeometryReader { proxy in
			let wide = proxy.size.width >= 580 && !typeSize.isAccessibilitySize
			let layout = wide
				? AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.xxl))
				: AnyLayout(VStackLayout(spacing: Spacing.xl))
			ScrollView {
				layout {
					overview(item, wide: wide)
						.frame(maxWidth: wide ? proxy.size.width * 0.37 : .infinity)
					VStack(spacing: Spacing.xl) {
						TrainerSolutions(algorithm: item, actions: actions)
						if item.setups.isEmpty {
							Button("Add a scramble", systemImage: "plus") { isEditing = true }
								.buttonStyle(.secondary)
						}
						if model.library.count(filter) > 0 {
							Button { history = true } label: {
								VStack(alignment: .leading, spacing: Spacing.l) {
									HStack {
										Text("Practice history").font(.headline)
										Spacer()
										Image(systemName: "chevron.right").font(.footnote)
									}
									PracticeFigures(filter: filter)
								}
								.padding(Spacing.l)
								.panel()
							}
							.buttonStyle(PressFadeStyle())
						}
					}
					.frame(maxWidth: .infinity)
				}
				.padding(.horizontal, Spacing.margin)
				.padding(.vertical, Spacing.l)
			}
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
		.safeAreaInset(edge: .bottom, spacing: 0) {
			PracticeButton(cases: [item], single: true, start: practice)
		}
		.sheet(isPresented: $isEditing) {
			TrainerEditor(eventType: item.eventType, item: item)
		}
		.sheet(isPresented: $history) {
			PracticeHistory(title: item.title, filter: filter)
		}
		.alert("Delete \(item.title)?", isPresented: $confirmsDelete) {
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive) {
				actions.perform {
					try await store.deleteCustom(id)
					dismiss()
				}
			}
		} message: {
			Text("This removes the case from your custom set. You can’t undo this.")
		}
	}

	private func overview(_ item: TrainerCase, wide: Bool) -> some View {
		let size: CGFloat = wide ? 126 : 150
		return VStack(spacing: Spacing.m) {
			TrainerDiagram(algorithm: item)
				.frame(width: size, height: size)
				.padding(.vertical, Spacing.s)
			if !item.groupName.isEmpty {
				Text(item.groupName).font(.headline)
			}
			if !item.description.isEmpty {
				Text(item.description).font(.callout).foregroundStyle(Palette.secondaryText)
			}
			LearningMenu(algorithm: item, actions: actions)
				.padding(.horizontal, Spacing.l)
				.background(Palette.surface, in: .capsule)
		}
		.multilineTextAlignment(.center)
	}
}
