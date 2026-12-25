import SwiftUI

struct SettingToggle: View {
	let title: String
	var detail: String?
	@Binding var isOn: Bool

	init(_ title: String, detail: String? = nil, isOn: Binding<Bool>) {
		self.title = title
		self.detail = detail
		_isOn = isOn
	}

	var body: some View {
		Toggle(isOn: $isOn) { SettingLabel(title, detail: detail) }
			.toggleStyle(SwitchStyle())
			.settingRow()
			.sensoryFeedback(.selection, trigger: isOn)
	}
}

struct SwitchStyle: ToggleStyle {
	func makeBody(configuration: Configuration) -> some View {
		Button { configuration.isOn.toggle() } label: {
			HStack(spacing: Spacing.m) {
				configuration.label.frame(maxWidth: .infinity, alignment: .leading)
				Capsule()
					.fill(configuration.isOn ? Palette.white : Palette.white.opacity(0.16))
					.frame(width: 38, height: 22)
					.overlay(alignment: configuration.isOn ? .trailing : .leading) {
						Circle()
							.fill(configuration.isOn ? Palette.onAccent : Palette.white)
							.padding(3)
					}
					.animation(Motion.snappy, value: configuration.isOn)
			}
			.contentShape(.rect)
		}
		.buttonStyle(.plain)
		.accessibilityRepresentation { Toggle(isOn: configuration.$isOn) { configuration.label } }
	}
}
