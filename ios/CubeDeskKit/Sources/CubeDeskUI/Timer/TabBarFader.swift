import SwiftUI

struct TabBarFader: View {
	let isHidden: Bool
	@Environment(AppModel.self) private var model

	var body: some View {
		Color.clear
			.onChange(of: isHidden, initial: true) { model.fadesTabBar = isHidden }
			.onDisappear { if isHidden { model.fadesTabBar = false } }
	}
}
