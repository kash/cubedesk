import SwiftUI

struct ModuleFrame<Accessory: View, Content: View>: View {
	let title: String
	var detail: String?
	@ViewBuilder let accessory: Accessory
	@ViewBuilder let content: Content

	var body: some View {
		VStack(spacing: Spacing.xs) {
			HStack(spacing: Spacing.s) {
				Text(title)
					.font(.subheadline.weight(.semibold))
					.foregroundStyle(Palette.secondaryText)
				if let detail {
					Text(detail)
						.font(.subheadline)
						.foregroundStyle(Palette.tertiaryText)
						.contentTransition(.numericText())
				}
				Spacer(minLength: 0)
				accessory
			}
			.lineLimit(1)
			.minimumScaleFactor(0.7)
			.frame(height: 32)
			content.frame(maxWidth: .infinity, maxHeight: .infinity)
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}
}

extension ModuleFrame where Accessory == EmptyView {
	init(title: String, detail: String? = nil, @ViewBuilder content: () -> Content) {
		self.init(title: title, detail: detail, accessory: { EmptyView() }, content: content)
	}
}

struct ModuleButton: View {
	let title: String
	let systemImage: String
	let action: () -> Void

	var body: some View {
		Button(action: action) { ModuleSymbol(systemImage: systemImage) }
			.buttonStyle(.plain)
			.accessibilityLabel(title)
	}
}

struct ModuleSymbol: View {
	let systemImage: String

	var body: some View {
		Image(systemName: systemImage)
			.font(.subheadline.weight(.medium))
			.foregroundStyle(Palette.secondaryText)
			.frame(width: ControlHeight.compact, height: 32, alignment: .trailing)
			.contentShape(.rect.inset(by: -6))
	}
}

struct ModulePlaceholder: View {
	let model: TimerModel
	let text: String

	var body: some View {
		ZStack {
			if model.library.isLoaded {
				Text(text)
					.font(.subheadline)
					.foregroundStyle(Palette.tertiaryText)
					.multilineTextAlignment(.center)
			} else {
				ProgressView()
			}
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
	}
}
