import SwiftUI

struct DeviceRow: View {
	let name: String
	let detail: String
	let isConnected: Bool
	let rename: (() -> Void)?
	let remove: () -> Void

	var body: some View {
		HStack(spacing: Spacing.m) {
			SettingLabel(name, detail: detail)
			Spacer(minLength: 0)
			if isConnected {
				Text("Connected")
					.font(.system(.subheadline, weight: .medium))
					.foregroundStyle(Palette.green)
			}
			RowMenu(title: "Options for \(name)") { actions }
		}
		.settingRow()
		.contextMenu { actions }
	}

	@ViewBuilder
	private var actions: some View {
		if let rename { Button("Rename", systemImage: "pencil", action: rename) }
		Button("Remove", systemImage: "trash", role: .destructive, action: remove)
	}
}
