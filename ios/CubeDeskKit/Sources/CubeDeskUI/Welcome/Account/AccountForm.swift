import SwiftUI

struct AccountForm<Fields: View, Footer: View>: View {
	let title: String
	var message: String?
	let submitTitle: String
	let isReady: Bool
	let isBusy: Bool
	let error: String?
	let submit: () -> Void
	@ViewBuilder let fields: Fields
	@ViewBuilder let footer: Footer

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.l) {
			AccountFormHeader(title: title, message: message)
			VStack(alignment: .leading, spacing: 0) {
				fields
				if let error {
					Text(error)
						.font(.system(.subheadline, weight: .medium))
						.foregroundStyle(Palette.danger)
						.padding(.top, Spacing.m)
						.transition(.opacity)
				}
			}
			Button(action: submit) {
				Text(submitTitle).opacity(isBusy ? 0.5 : 1)
			}
			.buttonStyle(.primary)
			.disabled(!isReady)
			.allowsHitTesting(!isBusy)
			.accessibilityValue(isBusy ? "Working" : "")
			.padding(.top, Spacing.s)
			footer
		}
		.animation(Motion.snappy, value: error)
	}
}

private struct AccountFormHeader: View {
	let title: String
	let message: String?
	@Environment(\.cubeSlotOwner) private var cubeSlotOwner

	var body: some View {
		HStack(alignment: .top, spacing: Spacing.m) {
			VStack(alignment: .leading, spacing: Spacing.s) {
				WelcomeTitle(text: title)
				if let message { WelcomeDetail(text: message) }
			}
			.padding(.top, cubeSlotOwner == nil ? 0 : 56)
			.frame(maxWidth: .infinity, alignment: .leading)
			if let cubeSlotOwner {
				Color.clear
					.frame(width: 136, height: 136)
					.allowsHitTesting(false)
					.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { cubeSlotOwner.layout(.corner, in: $0) }
			}
		}
	}
}
