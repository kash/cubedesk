import CubeDeskCore
import SwiftUI

struct TimerSessionMenu: View {
	let model: TimerModel

	var body: some View {
		let name = model.library.currentSession?.displayName ?? "Session"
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
		let current = model.library.currentSession?.id
		let sessions = model.library.sessions.map { session in
			DropdownItem(title: session.displayName, isSelected: session.id == current) {
				guard session.id != current else { return }
				Haptics.shared.select()
				model.library.switchSession(to: session.id)
			}
		}
		let add = DropdownItem(title: "New session", systemImage: "plus") { model.isNamingSession = true }
		return [DropdownSection(items: sessions), DropdownSection(items: [add])]
	}
}
