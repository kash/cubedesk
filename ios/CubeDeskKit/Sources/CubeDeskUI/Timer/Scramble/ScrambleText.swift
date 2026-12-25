import SwiftUI

struct ScrambleText: View {
	private static let sizes: [CGFloat] = [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.65, 0.6, 0.57, 0.54, 0.51, 0.48, 0.44]

	let model: TimerModel
	@ScaledMetric(relativeTo: .title2) private var baseSize: CGFloat = 25

	var body: some View {
		ZStack {
			if !model.scramble.text.isEmpty {
				ScrambleFit(sizes: Self.sizes.map { min(baseSize, 44) * $0 }) { size in
					Text(ScrambleFormat.display(model.scramble.text, typeID: model.scramble.typeID))
						.font(model.font.font(size: size))
						.lineSpacing(size * (size > 18 ? 0.28 : 0.18))
				}
				.id(model.scramble.text)
				.transition(.opacity)
			} else {
				Text(model.scramble.isGenerating ? "Scrambling" : "No scramble")
					.font(.body)
					.foregroundStyle(Palette.tertiaryText)
					.transition(.opacity)
			}
		}
		.multilineTextAlignment(.center)
		.foregroundStyle(Palette.text)
		.animation(Motion.fade, value: model.scramble.text)
		.accessibilityElement(children: .combine)
		.accessibilityLabel("Scramble, \(ScrambleFormat.speech(model.scramble.text))")
		.accessibilityIdentifier("scramble")
	}
}
