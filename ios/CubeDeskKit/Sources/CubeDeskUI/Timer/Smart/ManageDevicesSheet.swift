import SwiftUI

struct ManageDevicesSheet: View {
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		NavigationStack {
			DevicesScreen()
				.toolbar {
					ToolbarItem(placement: .confirmationAction) {
						Button("Close", systemImage: "xmark") { dismiss() }
					}
				}
		}
	}
}
