import SwiftUI

struct SettingsPage<Content: View>: View {
	private static var readableWidth: CGFloat { 620 }

	private let title: String
	private let subtitle: String?
	private let content: Content

	init(_ title: String, subtitle: String? = nil, @ViewBuilder content: () -> Content) {
		self.title = title
		self.subtitle = subtitle
		self.content = content()
	}

	var body: some View {
		ScrollView {
			VStack(alignment: .leading, spacing: Spacing.xl) {
				if let subtitle {
					Text(subtitle)
						.font(.callout)
						.foregroundStyle(Palette.secondaryText)
						.fixedSize(horizontal: false, vertical: true)
				}
				content
			}
			.frame(maxWidth: Self.readableWidth, alignment: .leading)
			.frame(maxWidth: .infinity)
			.padding(.horizontal, Spacing.margin)
			.padding(.top, Spacing.s)
			.padding(.bottom, Spacing.xxl)
		}
		.scrollBounceBehavior(.basedOnSize)
		.scrollDismissesKeyboard(.interactively)
		.background { Backdrop() }
		.navigationTitle(title)
		.navigationBarTitleDisplayMode(.large)
	}
}
