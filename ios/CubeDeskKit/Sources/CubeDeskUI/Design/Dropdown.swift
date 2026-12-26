import CubeDeskCore
import SwiftUI

struct DropdownItem {
	var title: String
	var systemImage: String?
	var event: EventType?
	var isSelected = false
	var isDisabled = false
	var action: () -> Void
}

struct DropdownSection {
	var title: String?
	var items: [DropdownItem]
}

@MainActor
@Observable
final class DropdownCenter {
	struct Menu: Identifiable {
		let id = UUID()
		let sections: [DropdownSection]
		let source: CGRect
		let leading: CGFloat?
	}

	private(set) var menu: Menu?

	func show(_ sections: [DropdownSection], from source: CGRect, leading: CGFloat?) {
		menu = Menu(sections: sections, source: source, leading: leading)
	}

	func dismiss() {
		if menu != nil { menu = nil }
	}
}

struct Dropdown<Label: View>: View {
	let sections: () -> [DropdownSection]
	var leading: CGFloat?
	@ViewBuilder let label: Label
	@Environment(DropdownCenter.self) private var center
	@State private var frame = CGRect.zero

	var body: some View {
		Button(action: open) { label }
			.buttonStyle(DropdownButtonStyle(onPress: open))
			.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { frame = $0 }
	}

	private func open() {
		if center.menu == nil { center.show(sections(), from: frame, leading: leading) }
	}
}

private struct DropdownButtonStyle: ButtonStyle {
	let onPress: () -> Void

	func makeBody(configuration: Configuration) -> some View {
		configuration.label
			.opacity(configuration.isPressed ? 0.5 : 1)
			.animation(configuration.isPressed ? nil : Motion.fade, value: configuration.isPressed)
			.onChange(of: configuration.isPressed) { if configuration.isPressed { onPress() } }
	}
}

extension View {
	func dropdownHost() -> some View {
		modifier(DropdownHost())
	}
}

private struct DropdownHost: ViewModifier {
	@State private var center = DropdownCenter()
	@Environment(\.scenePhase) private var scenePhase

	func body(content: Content) -> some View {
		content
			.environment(center)
			.overlay { DropdownLayer(center: center) }
			.onChange(of: scenePhase) { center.dismiss() }
			.onDisappear { center.dismiss() }
	}
}
