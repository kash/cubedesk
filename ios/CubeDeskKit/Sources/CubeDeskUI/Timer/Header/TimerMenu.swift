import CubeDeskCore
import SwiftUI

struct TimerMenu: View {
	let model: TimerModel

	var body: some View {
		Menu {
			Section {
				Toggle("Focus mode", systemImage: "viewfinder", isOn: Binding(
					get: { model.settings.focusMode }, set: { model.setFocusMode($0) }
				))
				Toggle("Inspection", systemImage: "eye", isOn: setting(\.inspection))
				if model.settings.inspection {
					Button("Inspection options", systemImage: "slider.horizontal.3") { model.sheet = .inspection }
				}
				Toggle("Manual entry", systemImage: "keyboard", isOn: setting(\.manualEntry))
					.disabled(model.input != .touch)
				Button("Previous scramble", systemImage: "arrow.uturn.backward", action: model.scramble.goBack)
					.disabled(!model.scramble.hasPrevious)
				Button("Swipe shortcuts", systemImage: "hand.draw") { model.sheet = .shortcuts }
			}
			Section("Timer input") {
				input("Touch", "hand.tap", .touch)
				input("Smart cube", "cube", .smartCube).disabled(!model.supportsSmartCube)
				input("Smart timer", "timer", .smartTimer)
			}
			if model.input == .smartCube, !model.app.environment.smartDevices.devices.isEmpty {
				Section {
					Button("Manage smart cubes", systemImage: "slider.horizontal.3") { model.sheet = .manageCubes }
				}
			}
		} label: {
			Image(systemName: "chevron.down")
				.font(.system(.footnote, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.frame(width: ControlHeight.small, height: ControlHeight.small)
				.contentShape(.rect.inset(by: -4))
		}
		.menuOrder(.fixed)
		.accessibilityLabel("Timer options")
	}

	private func input(_ title: String, _ symbol: String, _ input: DeviceSettings.TimerInput) -> some View {
		Toggle(title, systemImage: symbol, isOn: Binding(
			get: { model.input == input },
			set: { if $0 { model.select(input) } }
		))
	}

	private func setting(_ path: WritableKeyPath<AppSettings, Bool>) -> Binding<Bool> {
		Binding {
			model.settings.values[keyPath: path]
		} set: { value in
			withAnimation(Motion.smooth) { model.settings.update { $0[keyPath: path] = value } }
		}
	}
}
