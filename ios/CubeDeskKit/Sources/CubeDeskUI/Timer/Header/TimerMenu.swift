import CubeDeskCore
import SwiftUI

struct TimerMenu: View {
	let model: TimerModel

	var body: some View {
		Menu {
			Toggle(
				"Focus mode", systemImage: "viewfinder",
				isOn: Binding { model.settings.focusMode } set: { model.setFocusMode($0, after: .seconds(0.24)) }
			)
			Toggle("Inspection", systemImage: "eye", isOn: setting(\.inspection))
			Toggle("Manual entry", systemImage: "keyboard", isOn: setting(\.manualEntry))
				.disabled(model.input != .touch)
			Button("Previous scramble", systemImage: "arrow.uturn.backward", action: model.scramble.goBack)
				.disabled(!model.scramble.hasPrevious)
			Section("Timer input") {
				input("Touch", "hand.tap", .touch)
				input("Smart cube", "cube", .smartCube).disabled(!model.supportsSmartCube)
				input("Smart timer", "timer", .smartTimer)
			}
			if model.input == .smartCube, !model.app.environment.smartDevices.devices.isEmpty {
				Button("Manage smart cubes", systemImage: "slider.horizontal.3") { model.sheet = .manageCubes }
			}
		} label: {
			Image(systemName: "chevron.down")
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.frame(width: ControlHeight.small, height: ControlHeight.small)
				.contentShape(.rect.inset(by: -4))
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel("Timer options")
	}

	private func setting(_ path: WritableKeyPath<AppSettings, Bool>) -> Binding<Bool> {
		Binding {
			model.settings.values[keyPath: path]
		} set: { value in
			withAnimation(Motion.smooth) { model.settings.update { $0[keyPath: path] = value } }
		}
	}

	private func input(_ title: String, _ symbol: String, _ input: DeviceSettings.TimerInput) -> some View {
		Toggle(
			title, systemImage: symbol,
			isOn: Binding { model.input == input } set: { isOn in if isOn { model.select(input) } }
		)
	}
}
