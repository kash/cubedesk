import SwiftUI
import UIKit

struct CopyButton: View {
	let text: String
	let label: String
	@State private var copies = 0
	@State private var hasCopied = false

	var body: some View {
		Button {
			UIPasteboard.general.string = text
			copies += 1
		} label: {
			Image(systemName: hasCopied ? "checkmark" : "doc.on.doc")
				.font(.subheadline.weight(.medium))
				.foregroundStyle(hasCopied ? Palette.text : Palette.secondaryText)
				.contentTransition(.symbolEffect(.replace))
				.frame(width: ControlHeight.compact, height: ControlHeight.compact, alignment: .trailing)
				.contentShape(.rect)
		}
		.buttonStyle(.plain)
		.accessibilityLabel(hasCopied ? "Copied" : label)
		.sensoryFeedback(.success, trigger: copies)
		.task(id: copies) {
			if copies == 0 { return }
			hasCopied = true
			try? await Task.sleep(for: .seconds(1.6))
			if !Task.isCancelled { hasCopied = false }
		}
	}
}
