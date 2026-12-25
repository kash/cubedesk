import CubeDeskCore
import SwiftUI

struct OtherEvents: View {
	let selection: EventType
	let choose: (EventType) -> Void

	var body: some View {
		LeadingFlow(spacing: CGSize(width: 18, height: 0)) {
			ForEach(WelcomeDirector.otherEvents) { event in
				let isSelected = event == selection
				Button { choose(event) } label: {
					Text(event.name)
						.font(.system(.title2, weight: .semibold))
						.tracking(-0.4)
						.foregroundStyle(isSelected ? Palette.text : Palette.tertiaryText)
						.frame(minHeight: ControlHeight.compact)
						.contentShape(.rect)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityAddTraits(isSelected ? .isSelected : [])
			}
		}
		.dynamicTypeSize(...DynamicTypeSize.xxxLarge)
	}
}
