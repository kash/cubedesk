import CubeDeskCore
import SwiftUI

struct SessionDropdown: View {
	let session: Session?
	var allowsAll = true
	var isInHeader = true
	var manage: (() -> Void)?
	let create: () -> Void
	let select: (Session?) -> Void
	@Environment(AppModel.self) private var model

	var body: some View {
		let name = session?.displayName ?? (allowsAll ? "All solves" : "None")
		Dropdown(sections: sections) {
			if isInHeader {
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
			} else {
				PickerLabel(name)
					.frame(minHeight: ControlHeight.compact)
					.contentShape(.rect)
			}
		}
		.accessibilityLabel(isInHeader ? "Session, \(name)" : name)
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
			actions.append(DropdownItem(title: "Manage sessions", systemImage: "folder", action: manage))
		}
		if allowsAll {
			sessions.insert(DropdownItem(title: "All solves", isSelected: session == nil) {
				Haptics.shared.select()
				select(nil)
			}, at: 0)
		}
		return [DropdownSection(items: sessions), DropdownSection(items: actions)]
	}
}
