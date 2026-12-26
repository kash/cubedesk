import CubeDeskCore
import SwiftUI

struct SessionDropdown: View {
	let session: Session?
	var manage: (() -> Void)?
	let create: () -> Void
	let select: (Session?) -> Void
	@Environment(AppModel.self) private var model

	var body: some View {
		let name = session?.displayName ?? (manage == nil ? "Session" : "All solves")
		Dropdown(sections: sections) {
			HStack(spacing: 5) {
				Text(name)
					.font(.system(.footnote, weight: .medium))
					.lineLimit(1)
				Image(systemName: "chevron.down")
					.font(.system(size: 9, weight: .semibold))
					.opacity(0.7)
			}
			.foregroundStyle(Palette.secondaryText)
			.padding(.horizontal, Spacing.s)
			.frame(minHeight: ControlHeight.small)
			.contentShape(.rect)
		}
		.accessibilityLabel("Session, \(name)")
		.accessibilityHint("Changes the session")
	}

	private func sections() -> [DropdownSection] {
		var sessions = model.library.sessions.map { option in
			DropdownItem(title: option.displayName, isSelected: option.id == session?.id) {
				guard option.id != session?.id else { return }
				Haptics.shared.select()
				select(option)
			}
		}
		var actions = [DropdownItem(title: "New session", systemImage: "plus", action: create)]
		if let manage {
			sessions.insert(DropdownItem(title: "All solves", isSelected: session == nil) {
				Haptics.shared.select()
				select(nil)
			}, at: 0)
			actions.append(DropdownItem(title: "Manage sessions", systemImage: "folder", action: manage))
		}
		return [DropdownSection(items: sessions), DropdownSection(items: actions)]
	}
}
