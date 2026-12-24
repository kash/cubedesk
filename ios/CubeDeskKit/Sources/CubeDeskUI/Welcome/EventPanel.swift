import CubeDeskCore
import SwiftUI

struct EventPanel: View {
	let director: WelcomeDirector
	@State private var showsOthers = false

	var body: some View {
		VStack(spacing: Spacing.xl) {
			Text("What do you solve?")
				.font(.largeTitle.weight(.semibold))
				.foregroundStyle(Palette.text)
				.multilineTextAlignment(.center)
				.accessibilityAddTraits(.isHeader)

			VStack(spacing: Spacing.s) {
				ZStack {
					if showsOthers {
						otherEvents.transition(.settle)
					} else {
						SizePicker(selection: director.event, choose: director.choose)
							.transition(.settle)
					}
				}
				Button(showsOthers ? "Back to cubes" : "Something else") {
					withAnimation(Motion.smooth) { showsOthers.toggle() }
					if !showsOthers, !WelcomeDirector.cubeEvents.contains(director.event) {
						director.choose(WelcomeDirector.cubeEvents[1])
					}
				}
				.buttonStyle(.quiet)
			}

			Button("Continue", action: director.confirmEvent)
				.buttonStyle(.primary)
		}
	}

	private var otherEvents: some View {
		CenteredFlow(spacing: Spacing.s) {
			ForEach(WelcomeDirector.otherEvents) { event in
				Button { director.choose(event) } label: {
					Pill(event.name, isSelected: event == director.event)
				}
				.buttonStyle(.plain)
				.accessibilityAddTraits(event == director.event ? .isSelected : [])
			}
		}
	}
}
