import SwiftUI

struct FilterChip<Opener: View>: View {
	let title: String
	var isActive = true
	let clear: () -> Void
	@ViewBuilder let opener: (FilterChipLabel) -> Opener

	var body: some View {
		HStack(spacing: 0) {
			opener(FilterChipLabel(title: title, isActive: isActive))
			if isActive {
				Button(action: clear) {
					Image(systemName: "xmark")
						.font(.caption.weight(.bold))
						.padding(.trailing, Spacing.s)
						.frame(minWidth: 34, minHeight: ControlHeight.compact)
						.contentShape(.rect)
				}
				.accessibilityLabel("Clear \(title)")
			}
		}
		.buttonStyle(.plain)
		.foregroundStyle(isActive ? Palette.onAccent : Palette.text)
		.background {
			Capsule()
				.fill(isActive ? Palette.white : Palette.raised)
				.padding(.vertical, 4)
		}
		.fixedSize()
	}
}

extension FilterChip where Opener == FilterChipLabel {
	init(title: String, clear: @escaping () -> Void) {
		self.init(title: title, clear: clear) { $0 }
	}
}

struct FilterChipLabel: View {
	let title: String
	let isActive: Bool

	var body: some View {
		HStack(spacing: 6) {
			Text(title).frame(maxWidth: 220)
			if !isActive {
				Image(systemName: "chevron.down")
					.font(.caption2.weight(.bold))
					.foregroundStyle(Palette.secondaryText)
			}
		}
		.font(.subheadline.weight(.medium))
		.lineLimit(1)
		.padding(.leading, 14)
		.padding(.trailing, isActive ? 0 : 14)
		.padding(.vertical, 13)
		.frame(minHeight: ControlHeight.compact)
		.contentShape(.rect)
	}
}
