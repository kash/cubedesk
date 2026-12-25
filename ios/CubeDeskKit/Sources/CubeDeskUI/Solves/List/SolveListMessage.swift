import SwiftUI

struct SolveListMessage: View {
	let title: String
	let action: String
	let isPrimary: Bool
	let onAction: () -> Void

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			Text(title)
				.font(.system(size: 20, weight: .bold))
				.foregroundStyle(Palette.text)
			Group {
				if isPrimary {
					Button(action, action: onAction).buttonStyle(.primary)
				} else {
					Button(action, action: onAction).buttonStyle(.secondary)
				}
			}
			.fixedSize()
		}
		.frame(maxWidth: .infinity, alignment: .leading)
	}
}
