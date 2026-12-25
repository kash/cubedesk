import SwiftUI

struct PhoneIllustration: View {
	static let length: CGFloat = 132
	private static let breadth: CGFloat = 64

	let isLandscape: Bool
	let isSelected: Bool
	let time: String
	let font: TimerFont
	let background: Image?

	var body: some View {
		let shape = RoundedRectangle(cornerRadius: 14, style: .continuous)
		ZStack {
			Palette.canvas
			if let background {
				background
					.resizable()
					.scaledToFill()
					.frame(width: width, height: height)
					.opacity(0.6)
			}
			screen
		}
		.frame(width: width, height: height)
		.clipShape(shape)
		.overlay { shape.strokeBorder(isSelected ? Palette.white : Palette.pressed, lineWidth: isSelected ? 2 : 1.5) }
		.accessibilityHidden(true)
	}

	private var width: CGFloat { isLandscape ? Self.length : Self.breadth }
	private var height: CGFloat { isLandscape ? Self.breadth : Self.length }

	private var screen: some View {
		VStack(spacing: 4) {
			line(width: isLandscape ? 70 : 38)
			if !isLandscape { line(width: 28) }
			Spacer(minLength: 0)
			Text(time)
				.font(font.font(size: isLandscape ? 24 : 17, weight: .medium))
				.foregroundStyle(isSelected ? Palette.text : Palette.secondaryText)
				.contentTransition(.numericText())
				.lineLimit(1)
				.minimumScaleFactor(0.5)
			Spacer(minLength: 0)
			HStack(spacing: isLandscape ? 9 : 5) {
				ForEach(0..<5, id: \.self) { index in
					Circle()
						.fill(index == 0 ? Palette.text : Palette.pressed)
						.frame(width: 4, height: 4)
				}
			}
		}
		.padding(.vertical, isLandscape ? 8 : 12)
		.padding(.horizontal, 6)
	}

	private func line(width: CGFloat) -> some View {
		Capsule().fill(Palette.pressed).frame(width: width, height: 3)
	}
}
