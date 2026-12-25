import SwiftUI

struct DeviceRow: View {
	let name: String
	let detail: String
	let isConnected: Bool
	let rename: (() -> Void)?
	let remove: () -> Void

	var body: some View {
		HStack {
			SettingLabel(name, detail: isConnected ? "Connected" : detail)
			Spacer()
			Menu {
				actions
			} label: {
				Image(systemName: "ellipsis")
					.foregroundStyle(Palette.secondaryText)
					.frame(width: ControlHeight.compact, height: ControlHeight.compact)
					.contentShape(.rect)
			}
			.accessibilityLabel("Options for \(name)")
		}
		.swipeActions { Button("Remove", systemImage: "trash", action: remove).tint(Palette.danger) }
	}

	@ViewBuilder
	private var actions: some View {
		if let rename { Button("Rename", systemImage: "pencil", action: rename) }
		Button("Remove", systemImage: "trash", role: .destructive, action: remove)
	}
}
