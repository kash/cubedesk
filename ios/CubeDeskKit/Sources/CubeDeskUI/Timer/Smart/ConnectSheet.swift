import SwiftUI

struct ConnectSheet<Hero: View, Content: View>: View {
	@ViewBuilder let hero: Hero
	@ViewBuilder let content: Content
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@State private var height: CGFloat = 440

	var body: some View {
		let layout = verticalSizeClass == .compact
			? AnyLayout(HStackLayout(spacing: Spacing.xxl)) : AnyLayout(VStackLayout(spacing: Spacing.xl))
		ScrollView {
			layout {
				hero.frame(maxWidth: .infinity).accessibilityHidden(true)
				VStack(spacing: Spacing.xl) { content }.frame(maxWidth: 420)
			}
			.padding(.horizontal, Spacing.margin)
			.padding(.top, Spacing.xxl)
			.padding(.bottom, Spacing.l)
			.onGeometryChange(for: CGFloat.self, of: \.size.height) { height = $0 }
		}
		.defaultScrollAnchor(verticalSizeClass == .compact ? .center : .top, for: .alignment)
		.scrollBounceBehavior(.basedOnSize)
		.scrollDismissesKeyboard(.interactively)
		.overlay(alignment: .topTrailing) {
			IconButton("Close", systemImage: "xmark") { dismiss() }
				.padding(.top, Spacing.xl)
				.padding(.trailing, Spacing.margin)
		}
		.presentationDetents([.height(height)])
		.presentationDragIndicator(.visible)
		.presentationBackground(Palette.sheet)
	}
}

struct ConnectMessage: View {
	let title: String
	var detail: String?

	var body: some View {
		VStack(spacing: Spacing.s) {
			Text(title)
				.font(.system(.title3, weight: .semibold))
				.foregroundStyle(Palette.text)
			if let detail {
				Text(detail)
					.font(.callout)
					.foregroundStyle(Palette.secondaryText)
			}
		}
		.multilineTextAlignment(.center)
		.fixedSize(horizontal: false, vertical: true)
		.frame(maxWidth: 320)
		.contentTransition(.opacity)
		.accessibilityElement(children: .combine)
	}
}
