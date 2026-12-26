import CubeDeskCore
import SwiftUI

struct TimerMenu: View {
	let model: TimerModel

	var body: some View {
		Dropdown(sections: sections) {
			Image(systemName: "chevron.down")
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.frame(width: ControlHeight.small, height: ControlHeight.small)
				.contentShape(.rect.inset(by: -4))
		}
		.accessibilityLabel("Timer options")
	}

	private func sections() -> [DropdownSection] {
		let settings = model.settings
		var sections = [
			DropdownSection(items: [
				DropdownItem(title: "Focus mode", systemImage: "viewfinder", isSelected: settings.focusMode) {
					model.setFocusMode(!settings.focusMode)
				},
				toggle("Inspection", "eye", \.inspection),
				toggle("Manual entry", "keyboard", \.manualEntry, isDisabled: model.input != .touch),
				DropdownItem(
					title: "Previous scramble", systemImage: "arrow.uturn.backward",
					isDisabled: !model.scramble.hasPrevious, action: model.scramble.goBack
				),
			]),
			DropdownSection(title: "Timer input", items: [
				input("Touch", "hand.tap", .touch),
				input("Smart cube", "cube", .smartCube, isDisabled: !model.supportsSmartCube),
				input("Smart timer", "timer", .smartTimer),
			]),
		]
		if settings.inspection {
			sections[0].items.insert(DropdownItem(title: "Inspection options", systemImage: "slider.horizontal.3") {
				model.sheet = .inspection
			}, at: 2)
		}
		if model.input == .smartCube, !model.app.environment.smartDevices.devices.isEmpty {
			sections.append(DropdownSection(items: [
				DropdownItem(title: "Manage smart cubes", systemImage: "slider.horizontal.3") {
					model.sheet = .manageCubes
				},
			]))
		}
		return sections
	}

	private func toggle(
		_ title: String, _ symbol: String, _ path: WritableKeyPath<AppSettings, Bool>, isDisabled: Bool = false
	) -> DropdownItem {
		let isOn = model.settings.values[keyPath: path]
		return DropdownItem(title: title, systemImage: symbol, isSelected: isOn, isDisabled: isDisabled) {
			withAnimation(Motion.smooth) { model.settings.update { $0[keyPath: path] = !isOn } }
		}
	}

	private func input(
		_ title: String, _ symbol: String, _ input: DeviceSettings.TimerInput, isDisabled: Bool = false
	) -> DropdownItem {
		DropdownItem(title: title, systemImage: symbol, isSelected: model.input == input, isDisabled: isDisabled) {
			if model.input != input { model.select(input) }
		}
	}
}
