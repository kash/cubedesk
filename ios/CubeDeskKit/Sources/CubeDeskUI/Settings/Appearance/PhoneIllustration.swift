import SwiftUI

struct PhoneIllustration: View {
	static let length: CGFloat = 176
	private static let breadth: CGFloat = 84

	let isLandscape: Bool
	let time: String
	let font: TimerFont

	var body: some View {
		let shape = RoundedRectangle(cornerRadius: 17, style: .continuous)
		screen
			.padding(isLandscape ? 9 : 8)
			.frame(width: isLandscape ? Self.length : Self.breadth, height: isLandscape ? Self.breadth : Self.length)
			.clipShape(shape)
			.overlay { shape.strokeBorder(Palette.border, lineWidth: 1) }
			.dynamicTypeSize(.large)
			.accessibilityHidden(true)
	}

	private var screen: some View {
		let layout = isLandscape ? AnyLayout(HStackLayout(spacing: 9)) : AnyLayout(VStackLayout(spacing: 0))
		return VStack(spacing: 0) {
			HStack(spacing: 3) {
				control(22)
				control(14)
				Spacer(minLength: 0)
				control(8)
			}
			.padding(.top, isLandscape ? 0 : 7)
			layout {
				center
				modules
					.frame(width: isLandscape ? 50 : nil, height: isLandscape ? nil : 40)
					.padding(.top, isLandscape ? 5 : 0)
			}
			if !isLandscape {
				tabs.padding(.top, 6).transition(.opacity)
			}
		}
	}

	private var tabs: some View {
		HStack(spacing: 1) {
			ForEach(AppTab.allCases, id: \.self) { tab in
				tab.icon(selected: tab == .timer).resizable()
					.frame(width: 5, height: 5)
					.foregroundStyle(tab == .timer ? Color.white : BottomTabs.inactive)
					.frame(maxWidth: .infinity)
					.frame(height: 8)
					.background(tab == .timer ? BottomTabs.highlight : .clear, in: .capsule)
			}
		}
	}

	private var center: some View {
		VStack(spacing: 3) {
			Spacer(minLength: 0)
			bar(46, 0.6)
			bar(34, 0.6)
			Text(time)
				.font(font.font(size: 19))
				.foregroundStyle(Palette.text)
				.contentTransition(.numericText())
				.lineLimit(1)
				.minimumScaleFactor(0.4)
				.padding(.top, 1)
			Spacer(minLength: 0)
		}
		.frame(maxWidth: .infinity)
	}

	private var modules: some View {
		VStack(spacing: 0) {
			ForEach(0..<3, id: \.self) { _ in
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
