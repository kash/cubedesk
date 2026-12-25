import SwiftUI

struct ConnectSheet<Content: View>: View {
	let title: String
	@ViewBuilder let content: Content
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		NavigationStack {
			ScrollView {
				VStack(spacing: Spacing.xl) { content }
					.padding(.horizontal, Spacing.xl)
					.padding(.bottom, Spacing.xl)
					.frame(maxWidth: 480)
					.frame(maxWidth: .infinity)
			}
			.scrollBounceBehavior(.basedOnSize)
			.navigationTitle(title)
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
			}
		}
		.presentationDetents([.fraction(0.72), .large])
		.presentationDragIndicator(.visible)
	}
}

struct ConnectMessage: View {
	let title: String
	var detail: String?
	var isBusy = false

	var body: some View {
		VStack(spacing: Spacing.s) {
			if isBusy { ProgressView().padding(.bottom, Spacing.s) }
			Text(title)
				.font(.title2.weight(.semibold))
				.foregroundStyle(Palette.text)
			if let detail {
				Text(detail)
					.font(.body)
					.foregroundStyle(Palette.secondaryText)
			}
		}
		.multilineTextAlignment(.center)
		.frame(maxWidth: .infinity)
		.accessibilityElement(children: .combine)
	}
}
