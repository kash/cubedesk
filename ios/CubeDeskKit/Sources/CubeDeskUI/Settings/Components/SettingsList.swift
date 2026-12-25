import SwiftUI

extension View {
	func settingsList() -> some View {
		modifier(SettingsListModifier())
	}

	func inlineTitle(_ title: String) -> some View {
		navigationTitle(title)
			#if os(iOS)
			.navigationBarTitleDisplayMode(.inline)
			#endif
	}
}

private struct SettingsListModifier: ViewModifier {
	private static let readableWidth: CGFloat = 640
	@State private var width: CGFloat = 0

	func body(content: Content) -> some View {
		content
			#if os(iOS)
			.listStyle(.insetGrouped)
			#endif
			.scrollContentBackground(.hidden)
			.safeAreaPadding(.horizontal, max(0, (width - Self.readableWidth) / 2))
			.background(Palette.canvas)
			.onGeometryChange(for: CGFloat.self, of: \.size.width) { width = $0 }
	}
}
