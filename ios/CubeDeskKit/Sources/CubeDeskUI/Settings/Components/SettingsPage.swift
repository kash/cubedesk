import SwiftUI

struct SettingsPage<Content: View>: View {
	private static var readableWidth: CGFloat { 620 }

	private let title: String
	private let subtitle: String?
	private let content: Content
	@State private var showsBarTitle = false
	@ScaledMetric(relativeTo: .title) private var titleSize: CGFloat = 28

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
		.modifier(SolidTopEdge())
		.background { Backdrop() }
		.barTitle(title, isShown: showsBarTitle)
	}

	private var heading: some View {
		VStack(alignment: .leading, spacing: Spacing.xs) {
			Text(title)
				.font(.system(size: titleSize, weight: .semibold))
				.tracking(-0.5)
				.foregroundStyle(Palette.text)
				.accessibilityAddTraits(.isHeader)
			if let subtitle {
				Text(subtitle)
					.font(.callout)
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
						.font(.system(.body, weight: .semibold))
						.foregroundStyle(Palette.text)
						.opacity(isShown ? 1 : 0)
						.accessibilityHidden(true)
				}
			}
	}
}

private struct SolidTopEdge: ViewModifier {
	func body(content: Content) -> some View {
		plain(content).overlay(alignment: .top) {
			Color.clear
				.frame(height: Spacing.m)
				.background {
					LinearGradient(
						stops: [
							.init(color: Palette.canvas, location: 0), .init(color: Palette.canvas, location: 0.86),
							.init(color: Palette.canvas.opacity(0), location: 1),
						],
						startPoint: .top, endPoint: .bottom
					)
					.ignoresSafeArea()
				}
				.allowsHitTesting(false)
		}
	}

	@ViewBuilder
	private func plain(_ content: Content) -> some View {
		if #available(iOS 26, *) { content.scrollEdgeEffectHidden(true, for: .top) } else { content }
	}
}
