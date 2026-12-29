import SwiftUI

struct ManageDevicesSheet: View {
	var body: some View {
		NavigationStack { DevicesScreen() }
			.presentationDragIndicator(.visible)
	}
}
