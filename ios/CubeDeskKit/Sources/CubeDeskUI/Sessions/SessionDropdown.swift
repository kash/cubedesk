import CubeDeskCore
import SwiftUI

struct SessionDropdown: View {
	let session: Session?
	var allowsAll = true
	var isInHeader = true
	var maxTitleWidth: CGFloat?
	var manage: (() -> Void)?
	let create: () -> Void
	let select: (Session?) -> Void
	@Environment(AppModel.self) private var model

	var body: some View {
		let name = session?.displayName ?? (allowsAll ? "All solves" : "None")
		Menu {
			Section {
				Button("New session", systemImage: "plus", action: create)
				if let manage {
					Button("Manage sessions", systemImage: "folder", action: manage)
				}
			}
			Picker("Session", selection: Binding(get: { session?.id }, set: { id in
				guard id != session?.id else { return }
				Haptics.shared.select()
				select(id.flatMap { model.library.session(id: $0) })
			})) {
				if allowsAll { Text("All solves").tag(nil as String?) }
				ForEach(model.library.sessions) { option in
					Text(option.displayName).tag(Optional(option.id))
				}
			}
			.pickerStyle(.inline)
		} label: {
			if isInHeader {
				HStack(spacing: 5) {
					Text(name)
						.font(.system(.footnote, weight: .medium))
						.lineLimit(1)
						.frame(maxWidth: maxTitleWidth)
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
		.menuOrder(.fixed)
		.accessibilityLabel(isInHeader ? "Session, \(name)" : name)
		.accessibilityHint("Changes the session")
	}
}
