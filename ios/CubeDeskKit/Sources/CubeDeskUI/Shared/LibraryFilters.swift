import CubeDeskCore
import SwiftUI

struct LibraryFilters: View {
	let eventID: String?
	let eventIDs: [String]
	let session: Session?
	let manage: () -> Void
	let create: () -> Void
	let selectEvent: (String?) -> Void
	let selectSession: (Session?) -> Void
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var height

	var body: some View {
		HStack(spacing: 0) {
			EventDropdown(event: eventID.flatMap { model.settings.event(id: $0) }, filterIDs: eventIDs) {
				selectEvent($0?.id)
			}
			SessionDropdown(
				session: session, maxTitleWidth: height == .compact ? 300 : 115,
				manage: manage, create: create, select: selectSession
			)
		}
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
	}
}
