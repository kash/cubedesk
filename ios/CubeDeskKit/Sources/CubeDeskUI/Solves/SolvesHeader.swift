import CubeDeskCore
import SwiftUI

struct SolvesHeader: ToolbarContent {
	let list: SolveListModel
	let session: Session?
	let openSessions: () -> Void
	let create: () -> Void
	@Environment(AppModel.self) private var model

	var body: some ToolbarContent {
		if list.isSelecting {
			ToolbarItem(placement: .topBarLeading) {
				Button(isEverythingSelected ? "Select none" : "Select all") {
					Haptics.shared.select()
					if isEverythingSelected { list.selection.clear() } else { list.selection.selectEverything() }
				}
			}
			ToolbarItem(placement: .topBarTrailing) {
				Button("Done") { withAnimation(Motion.snappy) { list.isSelecting = false } }
			}
		} else {
			ToolbarItem(placement: .topBarLeading) {
				LibraryFilters(
					eventID: list.query.eventType, eventIDs: list.contents?.events ?? [],
					session: session, manage: openSessions, create: create
				) { event in
					list.query.eventType = event
				} selectSession: { session in
					list.scope = session.map { .session($0.id) } ?? .everything
				}
			}
			ToolbarItemGroup(placement: .topBarTrailing) {
				SolveFilterMenu(list: list)
				moreMenu
			}
		}
	}

	private var moreMenu: some View {
		Menu {
			Group {
				Button("Select", systemImage: "checkmark.circle") {
					withAnimation(Motion.snappy) { list.isSelecting = true }
				}
				Button("View as text", systemImage: "text.alignleft") {
					list.sheet = .text(title: textTitle, solves: list.contents?.solves ?? [])
				}
			}
			.disabled(count == 0)
		} label: {
			Label("More", systemImage: "ellipsis")
		}
	}

	private var count: Int { list.contents?.solves.count ?? 0 }

	private var isEverythingSelected: Bool { count > 0 && list.selectedCount == count }

	private var textTitle: String {
		let count = CountText.solves(count)
		if let session { return "\(session.displayName), \(count)" }
		guard let username = model.account.account?.username, !username.isEmpty else { return count }
		return "\(count) by \(username)"
	}
}
