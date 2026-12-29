import SwiftUI

struct SheetPage<Content: View, Actions: View>: View {
	@Environment(AppModel.self) private var model
	private let title: String
	private let content: Content
	private let actions: Actions

	init(_ title: String, @ViewBuilder content: () -> Content, @ViewBuilder actions: () -> Actions) {
		self.title = title
		self.content = content()
		self.actions = actions()
	}

	var body: some View {
		NavigationStack {
			content
				.navigationTitle(title)
				.navigationBarTitleDisplayMode(.inline)
				.toolbar {
					CloseSheetButton()
					ToolbarItemGroup(placement: .topBarTrailing) { actions }
				}
		}
		.overlay(alignment: .bottom) {
			if model.undo.isOffered {
				UndoBar(count: 1, undo: model.undo.undo, dismiss: model.undo.finish)
			}
		}
		.presentationDragIndicator(.visible)
	}
}

struct CloseSheetButton: ToolbarContent {
	@Environment(\.dismiss) private var dismiss

	var body: some ToolbarContent {
		ToolbarItem(placement: .cancellationAction) {
			Button("Close", systemImage: "xmark") { dismiss() }
		}
	}
}
