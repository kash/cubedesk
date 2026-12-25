import SwiftUI

struct PhoneIllustration: View {
	private static let length: CGFloat = 176
	private static let breadth: CGFloat = 84

	let isLandscape: Bool
	let isSelected: Bool
	let time: String
	let font: TimerFont
	let background: Image?

	var body: some View {
		let shape = RoundedRectangle(cornerRadius: 17, style: .continuous)
		screen
			.padding(isLandscape ? 9 : 8)
			.frame(width: width, height: height)
			.background { background?.resizable().scaledToFill().opacity(0.4) }
			.clipShape(shape)
			.opacity(isSelected ? 1 : 0.6)
			.overlay { shape.strokeBorder(isSelected ? Palette.text : Palette.border, lineWidth: isSelected ? 1.5 : 1) }
			.dynamicTypeSize(.large)
			.accessibilityHidden(true)
	}

	private var width: CGFloat { isLandscape ? Self.length : Self.breadth }
	private var height: CGFloat { isLandscape ? Self.breadth : Self.length }

	private var screen: some View {
		VStack(spacing: 0) {
			HStack(spacing: 3) {
				control(22)
				control(14)
				Spacer(minLength: 0)
				control(8)
			}
			.padding(.top, isLandscape ? 0 : 7)
			if isLandscape {
				HStack(spacing: 9) {
					center
					modules.frame(width: 50).padding(.top, 5)
				}
			} else {
				center
				modules.frame(height: 48)
				tabs.padding(.top, 5)
			}
		}
	}

	private var tabs: some View {
		HStack(spacing: 0) {
			ForEach(0..<4, id: \.self) { index in
				RoundedRectangle(cornerRadius: 3, style: .continuous)
					.fill(index == 0 ? Palette.pressed : .clear)
					.overlay { Circle().fill(Palette.white.opacity(index == 0 ? 0.9 : 0.4)).frame(width: 2.5, height: 2.5) }
			}
		}
		.padding(1.5)
		.frame(height: 12)
		.panel(radius: 4.5)
	}

	private var center: some View {
		VStack(spacing: 3) {
			Spacer(minLength: 0)
			bar(46, 0.6)
			bar(34, 0.6)
			Text(time)
				.font(font.font(size: 19, weight: .medium))
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText())
				.lineLimit(1)
				.minimumScaleFactor(0.4)
				.padding(.top, 1)
			bar(26, 0.25)
			Spacer(minLength: 0)
		}
		.frame(maxWidth: .infinity)
	}

	private var modules: some View {
		VStack(spacing: 0) {
			ForEach(0..<4, id: \.self) { _ in
				HStack {
					bar(12, 0.5)
					Spacer(minLength: 0)
					bar(8, 0.2)
				}
				.frame(maxHeight: .infinity)
			}
		}
		.padding(.horizontal, 5)
		.padding(.vertical, 3)
		.panel(radius: 5)
	}

	private func control(_ width: CGFloat) -> some View {
		RoundedRectangle(cornerRadius: 2.5, style: .continuous)
			.strokeBorder(Palette.white.opacity(0.3), lineWidth: 0.75)
			.frame(width: width, height: 8)
	}

	private func bar(_ width: CGFloat, _ opacity: Double) -> some View {
		Capsule().fill(Palette.white.opacity(opacity)).frame(width: width, height: 2)
	}
}
