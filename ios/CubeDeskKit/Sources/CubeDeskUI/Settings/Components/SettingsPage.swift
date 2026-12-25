import SwiftUI

struct SettingsPage<Content: View>: View {
	private static var readableWidth: CGFloat { 620 }

	private let title: String
	private let subtitle: String?
	private let content: Content
	@State private var showsBarTitle = false
	@ScaledMetric(relativeTo: .title) private var titleSize: CGFloat = 30

	init(_ title: String, subtitle: String? = nil, @ViewBuilder content: () -> Content) {
		self.title = title
		self.subtitle = subtitle
		self.content = content()
	}

	var body: some View {
		ScrollView {
			VStack(alignment: .leading, spacing: Spacing.xl) {
				heading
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
		.onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 44 } action: { _, isPast in
			withAnimation(Motion.fade) { showsBarTitle = isPast }
		}
		.background { Backdrop() }
		.barTitle(title, isShown: showsBarTitle)
	}

	private var heading: some View {
		VStack(alignment: .leading, spacing: Spacing.xs) {
			Text(title)
				.font(.system(size: titleSize, weight: .bold))
				.tracking(-0.6)
				.foregroundStyle(Palette.text)
				.accessibilityAddTraits(.isHeader)
			if let subtitle {
				Text(subtitle)
					.font(.body)
					.foregroundStyle(Palette.secondaryText)
			}
		}
		.fixedSize(horizontal: false, vertical: true)
	}
}

extension View {
	func barTitle(_ title: String, isShown: Bool) -> some View {
		navigationTitle(title)
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .principal) {
					Text(title)
						.font(.system(.headline, weight: .bold))
						.foregroundStyle(Palette.text)
						.opacity(isShown ? 1 : 0)
						.accessibilityHidden(true)
				}
			}
	}
}
