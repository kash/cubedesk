import SwiftUI

struct DeviceStatus: View {
	let text: String
	var actionTitle: String?
	var action: () -> Void = {}

	var body: some View {
		HStack(spacing: Spacing.m) {
			Text(text)
				.font(.subheadline)
				.foregroundStyle(Palette.secondaryText)
				.lineLimit(2)
				.minimumScaleFactor(0.8)
			if let actionTitle { Button(actionTitle, action: action).buttonStyle(.outline).fixedSize() }
		}
		.padding(.horizontal, Spacing.m)
	}
}

struct DeviceMenuLabel<Detail: View>: View {
	let name: String
	@ViewBuilder let detail: Detail

	var body: some View {
		HStack(spacing: Spacing.s) {
			Text(name).foregroundStyle(Palette.secondaryText).lineLimit(1)
			detail
			Image(systemName: "ellipsis").foregroundStyle(Palette.tertiaryText)
		}
		.font(.subheadline)
		.padding(.horizontal, Spacing.m)
		.frame(minHeight: ControlHeight.small)
		.contentShape(.rect.inset(by: -4))
		.accessibilityElement(children: .combine)
	}
}
