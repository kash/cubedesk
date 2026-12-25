import SwiftUI

struct SheetPage<Content: View, Actions: View>: View {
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
			content.screenHeader {
				ScreenHeader(title, trailing: { HStack(spacing: Spacing.s) { actions } })
					.padding(.top, Spacing.m)
			}
		}
		.presentationBackground(Palette.canvas)
	}
}
