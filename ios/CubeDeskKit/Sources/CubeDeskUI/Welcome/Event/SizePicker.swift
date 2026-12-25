import CubeDeskCore
import SwiftUI

struct SizePicker: View {
	let selection: EventType
	let choose: (EventType) -> Void
	@State private var width: CGFloat = 0

	private var events: [EventType] { WelcomeDirector.cubeEvents }

	var body: some View {
		HStack(spacing: 0) {
			ForEach(events) { event in
				let isSelected = event == selection
				Text(event.name)
					.font(Numerals.font(size: 50, weight: .semibold))
					.foregroundStyle(isSelected ? Palette.text : Palette.tertiaryText)
					.scaleEffect(isSelected ? 1 : 0.76)
					.fixedSize()
					.frame(maxWidth: .infinity, minHeight: 60)
					.contentShape(.rect)
					.accessibilityElement()
					.accessibilityLabel("\(event.name.replacing("x", with: " by "))")
					.accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
					.accessibilityAction { choose(event) }
			}
		}
		.padding(.horizontal, -Spacing.s)
		.dynamicTypeSize(.large)
		.onGeometryChange(for: CGFloat.self, of: \.size.width) { width = $0 }
		.contentShape(.rect)
		.gesture(DragGesture(minimumDistance: 0).onChanged { pick(at: $0.location.x) })
	}

	private func pick(at x: CGFloat) {
		guard width > 0 else { return }
		let index = Int(x / width * CGFloat(events.count))
		choose(events[min(max(index, 0), events.count - 1)])
	}
}
