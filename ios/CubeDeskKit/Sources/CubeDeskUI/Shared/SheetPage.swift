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
		VStack(spacing: 0) {
			ScreenHeader(title, trailing: { HStack(spacing: Spacing.s) { actions } })
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.l)
				.padding(.bottom, Spacing.s)
			content
		}
		.overlay(alignment: .bottom) {
			if model.undo.isOffered {
				UndoBar(count: 1, undo: model.undo.undo, dismiss: model.undo.finish)
			}
		}
		.presentationDragIndicator(.visible)
		.presentationBackground(Palette.canvas)
	}
}
