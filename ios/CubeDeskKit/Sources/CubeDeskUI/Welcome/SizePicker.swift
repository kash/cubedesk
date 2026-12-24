import CubeDeskCore
import SwiftUI

struct SizePicker: View {
	let selection: EventType
	let choose: (EventType) -> Void
	@Namespace private var highlight
	@State private var width: CGFloat = 0

	private var events: [EventType] { WelcomeDirector.cubeEvents }

	var body: some View {
		HStack(spacing: 0) {
			ForEach(events) { event in
				let isSelected = event == selection
				Text(event.name)
					.font(.body.weight(.semibold))
					.foregroundStyle(isSelected ? Palette.onAccent : Palette.secondaryText)
					.lineLimit(1)
					.minimumScaleFactor(0.5)
					.frame(maxWidth: .infinity, minHeight: 48)
					.background {
						if isSelected {
							Capsule().fill(Palette.white).matchedGeometryEffect(id: "selection", in: highlight)
						}
					}
					.contentShape(.rect)
					.accessibilityElement()
					.accessibilityLabel("\(event.name.replacing("x", with: " by "))")
					.accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
					.accessibilityAction { choose(event) }
			}
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.padding(4)
		.background(Palette.raised, in: .capsule)
		.onGeometryChange(for: CGFloat.self, of: \.size.width) { width = $0 }
		.gesture(DragGesture(minimumDistance: 0).onChanged { pick(at: $0.location.x) })
		.animation(Motion.snappy, value: selection)
	}

	private func pick(at x: CGFloat) {
		guard width > 8 else { return }
		let index = Int((x - 4) / (width - 8) * CGFloat(events.count))
		choose(events[min(max(index, 0), events.count - 1)])
	}
}
