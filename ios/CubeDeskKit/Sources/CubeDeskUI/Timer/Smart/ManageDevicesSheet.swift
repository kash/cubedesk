import SwiftUI

struct ManageDevicesSheet: View {
	@Environment(\.dismiss) private var dismiss

	var body: some View {
		NavigationStack {
			DevicesScreen()
				.toolbar {
					ToolbarItem(placement: .cancellationAction) {
						Button("Close", systemImage: "xmark") { dismiss() }
					}
				}
		}
		.presentationDetents([.medium, .large])
	}
}
