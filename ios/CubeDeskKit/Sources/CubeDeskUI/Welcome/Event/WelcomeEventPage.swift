import CubeDeskCore
import SwiftUI

struct WelcomeEventPage: View {
	let director: WelcomeDirector
	@State private var showsOthers = false

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.xl) {
			WelcomeTitle(text: "What do you solve?")
				.transition(.rise)
			ZStack(alignment: .leading) {
				if showsOthers {
					OtherEvents(selection: director.event, choose: director.choose).transition(.arrive)
				} else {
					SizePicker(selection: director.event, choose: director.choose).transition(.arrive)
				}
			}
			HStack(spacing: Spacing.m) {
				Button(showsOthers ? "Cubes" : "Other puzzles") { toggle() }
					.buttonStyle(.secondary)
					.contentTransition(.opacity)
				Button("Continue", action: director.confirmEvent)
					.buttonStyle(.primary)
			}
			.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		}
	}

	private func toggle() {
		haptics()
		withAnimation(Motion.smooth) { showsOthers.toggle() }
		if !showsOthers, !WelcomeDirector.cubeEvents.contains(director.event) {
			director.choose(WelcomeDirector.cubeEvents[1])
		}
	}

	private func haptics() { Haptics.shared.select() }
}
