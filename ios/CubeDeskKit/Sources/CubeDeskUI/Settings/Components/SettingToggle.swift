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
			.toggleStyle(.switch)
			.tint(Palette.chart)
			.settingRow()
			.sensoryFeedback(.selection, trigger: isOn)
	}
}
