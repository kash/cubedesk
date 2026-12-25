import CubeDeskCore
import SwiftUI

struct SolveListView<Header: View, MenuItems: View>: View {
	@Bindable var list: SolveListModel
	let title: String
	let textTitle: String
	@ViewBuilder let header: Header
	@ViewBuilder let menuItems: MenuItems
	@Environment(AppModel.self) private var model
	@Environment(\.scenePhase) private var scenePhase

	var body: some View {
		SolveTable(
			contents: list.contents,
			style: SolveRowStyle(
				library: model.library, settings: model.settings, query: list.query, records: list.records
			),
			isSelecting: list.isSelecting,
			selection: $list.selection,
			actions: actions
		) {
			VStack(spacing: 0) {
				header
				if let contents = list.contents, contents.solves.isEmpty { emptyMessage }
			}
		}
		.ignoresSafeArea()
		.navigationTitle(list.isSelecting ? selectionTitle : title)
		.overlay(alignment: .bottom) {
			if let deletion = list.deletion {
				UndoBar(count: deletion.ids.count) { list.undoDelete() }
			}
		}
		.sensoryFeedback(.impact(weight: .light), trigger: list.deletion?.ids.count) { _, count in count != nil }
		.task(id: list.refreshKey(for: model.library)) {
			await list.refresh(from: model.library, settings: model.settings)
		}
		.onDisappear { list.finishDeletion(in: model.library) }
		.onChange(of: scenePhase) {
			if scenePhase == .background { list.finishDeletion(in: model.library) }
		}
		.toolbar { toolbar }
		.toolbar(list.isSelecting ? .hidden : .automatic, for: .tabBar)
		.navigationBarBackButtonHidden(list.isSelecting)
		.sheet(item: $list.sheet, content: sheet)
		.alert("Delete this solve?", isPresented: confirmsDelete, presenting: list.solveToDelete) { id in
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive) { list.delete([id], in: model.library) }
		}
		.alert("Delete \(CountText.solves(list.selectedCount))?", isPresented: $list.confirmsBulkDelete) {
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive) { list.deleteSelection(in: model.library) }
		}
	}

	private var selectionTitle: String {
		list.selectedCount == 0 ? "Select solves" : "\(CountText.number(list.selectedCount)) selected"
	}

	private var emptyMessage: some View {
		VStack(spacing: Spacing.l) {
			Text(list.isFiltering ? "No solves match" : "No solves here yet")
				.foregroundStyle(Palette.secondaryText)
			if list.isFiltering {
				Button("Clear filters") { withAnimation(Motion.snappy) { list.clearFilters() } }
					.buttonStyle(.secondary)
					.fixedSize()
			} else {
				Button("Start timing") {
					if let id = list.startingQuery.sessionID, model.library.currentSession?.id != id {
						model.library.switchSession(to: id)
					}
					model.tab = .timer
				}
				.buttonStyle(.primary)
				.fixedSize()
			}
		}
		.frame(maxWidth: .infinity)
		.padding(.vertical, Spacing.xxl)
	}

	private var confirmsDelete: Binding<Bool> {
		Binding { list.solveToDelete != nil } set: { if !$0 { list.solveToDelete = nil } }
	}

	private var actions: SolveTableActions {
		SolveTableActions(
			open: { list.sheet = .solve(id: $0.id) },
			setPenalty: { list.setPenalty($1, for: .solve($0.id), in: model.library) },
			move: { list.sheet = .session(.solve($0.id)) },
			changeEvent: { list.sheet = .event(.solve($0.id)) },
			delete: { list.requestDelete($0.id, settings: model.settings, library: model.library) },
			select: { solve in
				withAnimation(Motion.snappy) { list.isSelecting = true }
				list.selection.set(solve.id, isSelected: true)
			}
		)
	}

	@ToolbarContentBuilder private var toolbar: some ToolbarContent {
		if list.isSelecting {
			ToolbarItem(placement: .topBarLeading) {
				let isEverySelected = list.selectedCount == list.contents?.solves.count
				Button(isEverySelected ? "Select none" : "Select all") {
					if isEverySelected { list.selection.clear() } else { list.selection.selectEverything() }
				}
			}
			ToolbarItem(placement: .confirmationAction) {
				Button("Done") { withAnimation(Motion.snappy) { list.isSelecting = false } }
			}
			SolveBulkActions(list: list, model: model)
		} else {
			ToolbarItem(placement: .primaryAction) {
				SolveFilterMenu(query: $list.query)
			}
			ToolbarItem(placement: .primaryAction) {
				Menu("More", systemImage: "ellipsis") {
					Group {
						Button("Select", systemImage: "checkmark.circle") {
							withAnimation(Motion.snappy) { list.isSelecting = true }
						}
						Button("View as text", systemImage: "text.alignleft") {
							list.sheet = .text(title: textTitle, solves: list.contents?.solves ?? [])
						}
					}
					.disabled(list.contents?.solves.isEmpty != false)
					menuItems
				}
			}
		}
	}

	@ViewBuilder private func sheet(_ sheet: SolveListModel.Sheet) -> some View {
		switch sheet {
		case .solve(let id):
			SolveDetailSheet(solveID: id) { list.delete([$0], in: model.library) }
		case .session(let target):
			SessionPickerSheet(selection: session(of: target), makesNewCurrent: false, title: "Move to session") { session in
				list.move(target, to: session, in: model.library)
			}
		case .event(let target):
			EventPickerSheet(selection: event(of: target)) { event in
				list.changeEvent(of: target, to: event, in: model.library)
			}
		case .text(let title, let solves):
			SolveTextSheet(title: title, solves: solves)
		}
	}

	private func session(of target: SolveListModel.Target) -> String? {
		guard case .solve(let id) = target else { return nil }
		return model.library.solve(id: id)?.sessionID
	}

	private func event(of target: SolveListModel.Target) -> String? {
		guard case .solve(let id) = target else { return nil }
		return model.library.solve(id: id)?.eventType
	}
}
