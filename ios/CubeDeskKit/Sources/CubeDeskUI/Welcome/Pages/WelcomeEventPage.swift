import CubeDeskCore
import SwiftUI

struct WelcomeEventPage: View {
	let director: WelcomeDirector

	var body: some View {
		VStack(spacing: Spacing.xl) {
			WelcomeTitle(text: "What do you solve?")
			VStack(spacing: Spacing.s) {
				SegmentedControl(WelcomeDirector.cubeEvents, selection: selection, title: \.name)
				Menu {
					Picker("Puzzle", selection: selection) {
						ForEach(WelcomeDirector.otherEvents) { Text($0.name).tag($0) }
					}
				} label: {
					PickerLabel(isOther ? director.event.name : "Something else")
				}
				.buttonStyle(.quiet)
				.accessibilityLabel(isOther ? "Other puzzles, \(director.event.name)" : "Other puzzles")
			}
			Spacer(minLength: 0)
			Button("Continue", action: director.confirmEvent)
				.buttonStyle(.primary)
		}
	}

	private var isOther: Bool { WelcomeDirector.otherEvents.contains(director.event) }

	private var selection: Binding<EventType> {
		Binding { director.event } set: { director.choose($0) }
	}
}
