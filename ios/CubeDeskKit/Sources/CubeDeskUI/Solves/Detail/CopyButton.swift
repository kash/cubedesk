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
			Haptics.shared.succeed()
			copies += 1
		} label: {
			Image(systemName: hasCopied ? "checkmark" : "doc.on.doc")
				.font(.system(size: 16, weight: .semibold))
				.foregroundStyle(hasCopied ? Palette.text : Palette.secondaryText)
				.contentTransition(.symbolEffect(.replace))
				.frame(width: 24, height: 24, alignment: .trailing)
				.contentShape(.rect.inset(by: -10))
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel(hasCopied ? "Copied" : label)
		.task(id: copies) {
			if copies == 0 { return }
			hasCopied = true
			try? await Task.sleep(for: .seconds(1.6))
			if !Task.isCancelled { hasCopied = false }
		}
	}
}
