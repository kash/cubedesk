import SwiftUI

struct PhoneIllustration: View {
	private static let length: CGFloat = 188
	private static let breadth: CGFloat = 90
	private static let trace: [Double?] = [14.2, 13.1, 13.6, 12.9, 13.4, 13.2, 14.4, 13.3, 12.7, 13.9, 13.1, 12.3]

	let isLandscape: Bool
	let isSelected: Bool
	let time: String
	let font: TimerFont
	let background: Image?

	var body: some View {
		let shape = RoundedRectangle(cornerRadius: 20, style: .continuous)
		screen
			.frame(width: width, height: height)
			.background {
				ZStack {
					Color.black
					if let background {
						background
							.resizable()
							.scaledToFill()
							.frame(width: width, height: height)
							.opacity(0.45)
					}
				}
			}
			.clipShape(shape)
			.opacity(isSelected ? 1 : 0.55)
			.overlay { shape.strokeBorder(isSelected ? Palette.white : Palette.pressed, lineWidth: isSelected ? 2 : 1) }
			.dynamicTypeSize(.large)
			.accessibilityHidden(true)
	}

	private var width: CGFloat { isLandscape ? Self.length : Self.breadth }
	private var height: CGFloat { isLandscape ? Self.breadth : Self.length }

	@ViewBuilder
	private var screen: some View {
		if isLandscape { landscape } else { portrait }
	}

	private var portrait: some View {
		VStack(alignment: .leading, spacing: 0) {
			HStack {
				title
				Spacer(minLength: 0)
				Circle().fill(Palette.pressed).frame(width: 9, height: 9)
			}
			HStack {
				scramble
				Spacer(minLength: 0)
				cube(27)
			}
			.padding(.top, 9)
			Spacer(minLength: 0)
			digits(46).frame(maxWidth: .infinity)
			Spacer(minLength: 0)
			Trace(times: Self.trace, style: Trace.Style(lineWidth: 1, dotSize: 0, headSize: 3.5))
				.frame(height: 13)
			HStack {
				ForEach(0..<4, id: \.self) { index in
					if index > 0 { Spacer(minLength: 0) }
					bar(12, 4, 0.75)
				}
			}
			.padding(.top, 7)
			Capsule()
				.fill(Palette.raised)
				.frame(height: 13)
				.padding(.top, 9)
		}
		.padding(.horizontal, 9)
		.padding(.top, 14)
		.padding(.bottom, 9)
	}

	private var landscape: some View {
		HStack(spacing: 6) {
			VStack(alignment: .leading, spacing: 7) {
				title
				scramble
				cube(21)
			}
			digits(58).frame(maxWidth: .infinity)
			VStack(alignment: .trailing, spacing: 0) {
				Circle().fill(Palette.pressed).frame(width: 9, height: 9)
				Spacer(minLength: 0)
				VStack(spacing: 10) {
					ForEach(0..<3, id: \.self) { _ in bar(12, 4, 0.75) }
				}
			}
		}
		.padding(.horizontal, 14)
		.padding(.vertical, 9)
	}

	private var title: some View {
		VStack(alignment: .leading, spacing: 2.5) {
			bar(17, 5, 0.95)
			bar(24, 2.5, 0.4)
		}
	}

	private var scramble: some View {
		VStack(spacing: 3.5) {
			ForEach(0..<5, id: \.self) { _ in
				HStack(spacing: 4) {
					ForEach(0..<4, id: \.self) { _ in bar(5, 2.5, 0.6) }
				}
			}
		}
	}

	private func cube(_ size: CGFloat) -> some View {
		PuzzleIconView(id: "333", look: .scrambled).frame(width: size, height: size)
	}

	private func digits(_ size: CGFloat) -> some View {
		Text(time)
			.font(font.font(size: size * 0.62, weight: .medium))
			.foregroundStyle(Palette.text)
			.contentTransition(.numericText())
			.lineLimit(1)
			.minimumScaleFactor(0.4)
	}

	private func bar(_ width: CGFloat, _ height: CGFloat, _ opacity: Double) -> some View {
		Capsule().fill(Palette.white.opacity(opacity)).frame(width: width, height: height)
	}
}
