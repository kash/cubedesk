import CubeDeskCore
import SwiftUI

struct StatsHeader: View {
	let filter: SolveFilter
	let onEvent: (String?) -> Void
	let onSession: (String?) -> Void
	@Environment(AppModel.self) private var model
	@State private var isCreating = false
	@State private var isManaging = false

	var body: some View {
		HStack(spacing: 0) {
			EventDropdown(event: filter.eventType.flatMap { model.settings.event(id: $0) }, filterIDs: eventIDs) {
				onEvent($0?.id)
			}
			SessionDropdown(
				session: filter.sessionID.flatMap { model.library.session(id: $0) },
				manage: { isManaging = true }, create: { isCreating = true }
			) { onSession($0?.id) }
			Spacer(minLength: 0)
		}
		.frame(height: ControlHeight.compact)
		.padding(.top, Spacing.xs)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.navigationDestination(isPresented: $isManaging) {
			SessionsScreen {
				onSession($0?.id)
				isManaging = false
			}
		}
		.sheet(isPresented: $isCreating) {
			NewSessionSheet { onSession(model.library.currentSession?.id) }
		}
	}

	private func eventIDs() -> [String] {
		if let id = filter.sessionID { return model.library.eventTypes(inSession: id) }
		return model.library.eventsSolved.map(\.eventType)
	}
}
