import CubeDeskCore
import SwiftUI

struct TimerSessionMenu: View {
	let model: TimerModel

	var body: some View {
		let name = model.library.currentSession?.displayName ?? "Session"
		Menu {
			Picker("Session", selection: selection) {
				ForEach(model.library.sessions, id: \.id) { Text($0.displayName).tag(Optional($0.id)) }
			}
			Button("New session", systemImage: "plus") { model.isNamingSession = true }
		} label: {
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
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel("Session, \(name)")
		.accessibilityHint("Changes the session")
	}

	private var selection: Binding<String?> {
		Binding {
			model.library.currentSession?.id
		} set: { id in
			guard let id, id != model.library.currentSession?.id else { return }
			Haptics.shared.select()
			model.library.switchSession(to: id)
		}
	}
}
