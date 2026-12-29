import CubeDeskCore
import SwiftUI

struct WelcomePhone: View {
	let event: EventType
	let scramble: ScrambleModel
	let landscape: Bool
	let input: DeviceSettings.TimerInput
	let length: CGFloat
	let practice: WelcomePractice?
	@Environment(AppModel.self) private var model
	@Environment(\.automaticTimerLayout) private var automaticLayout
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }
	private var breadth: CGFloat { length * (automaticLayout == nil ? 0.49 : 0.7) }
	private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: 25, style: .continuous) }

	var body: some View {
		ZStack {
			display
				.frame(width: landscape ? length : breadth, height: landscape ? breadth : length)
				.rotationEffect(.degrees(landscape ? 90 : 0))
				.id(landscape)
				.transition(reduceMotion ? .identity : .welcomeSwap(y: 0))
		}
		.frame(width: breadth, height: length)
		.background(Color(hex: 0x050506), in: shape)
		.clipShape(shape)
		.overlay { if automaticLayout == nil { island } }
		.overlay {
			shape.strokeBorder(
				.linearGradient(
					colors: [Color(white: 0.68), Color(white: 0.23), Color(white: 0.42), Color(white: 0.19)],
					startPoint: .topLeading, endPoint: .bottomTrailing
				),
				lineWidth: 2
			)
		}
		.background { shape.fill(Palette.blue.opacity(0.14)).blur(radius: 32) }
		.dynamicTypeSize(.large)
		.allowsHitTesting(false)
		.overlay {
			if let practice {
				TouchSurface(router: practice.touches, listensToKeyboard: false)
			}
		}
		.rotationEffect(.degrees(landscape ? -90 : 0))
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("Timer preview, \(event.name), \(landscape ? "landscape" : "portrait")")
		.accessibilityValue(previewValue)
		.accessibilityAddTraits(practice == nil ? [] : .isButton)
		.accessibilityHint(practice == nil ? "" : "Double tap to start or stop a practice time.")
		.accessibilityAction {
			guard let practice else { return }
			if practice.engine.isSolving { practice.engine.finish() } else { practice.engine.start() }
		}
	}

	private var display: some View {
		VStack(spacing: 0) {
			header
			HStack(spacing: 6) {
				center
				if landscape {
					module
						.frame(width: length * 0.32)
						.padding(.vertical, 3)
				}
			}
			if automaticLayout == nil { tabs }
		}
		.padding(.horizontal, landscape ? 17 : 11)
		.padding(.top, landscape ? 8 : 20)
		.padding(.bottom, landscape ? 7 : 10)
		.padding(.trailing, automaticLayout == nil ? 0 : 12)
		.overlay(alignment: .bottomTrailing) {
			if automaticLayout != nil {
				tabs.padding(.trailing, 6).padding(.bottom, 12)
			}
		}
	}

	private var previewValue: String {
		if let practice {
			if practice.engine.isSolving { return "Timing" }
			if let time = practice.time { return TimeFormat.string(time, decimals: model.settings.timerDecimalPoints) }
		}
		return ""
	}

	private var island: some View {
		Capsule()
			.fill(Color(white: 0.1))
			.frame(width: 28, height: 7)
			.offset(y: 11 - length / 2)
	}

	private var header: some View {
		HStack(spacing: 4) {
			EventIcon(event: event, size: 12, isLit: true)
			Text(event.name)
				.lineLimit(1)
				.foregroundStyle(Palette.secondaryText)
			Spacer(minLength: 1)
			Image(systemName: "chevron.down")
		}
		.font(.system(size: 7, weight: .medium))
	}

	private var center: some View {
		VStack(spacing: 5) {
			if !scramble.text.isEmpty {
				Text(scramble.text)
					.font(font.font(size: 7, weight: .medium))
					.minimumScaleFactor(0.55)
					.frame(maxHeight: landscape ? 27 : 50)
					.fixedSize(horizontal: false, vertical: true)
					.opacity(practice?.engine.showsChrome == false ? 0 : 1)
			} else if scramble.isGenerating {
				ProgressView().controlSize(.mini)
			}
			if input != .touch {
				device
					.id(input)
					.transition(.welcomeSwap(y: 5, scale: 0.8))
			}
			TimeStrip(
				content: practice?.content(decimals: model.settings.timerDecimalPoints)
					?? .text(TimeFormat.string(0, decimals: model.settings.timerDecimalPoints)),
				font: font, color: practice?.color ?? Palette.text, maximumSize: 30
			)
			.frame(height: landscape ? length * 0.09 : 26)
		}
		.frame(maxWidth: .infinity, maxHeight: .infinity)
	}

	@ViewBuilder
	private var device: some View {
		if input == .smartCube {
			EventIcon(event: event, size: landscape ? 16 : 34, isLit: true)
		} else {
			TimerIllustration()
				.frame(width: 62, height: 24)
				.scaleEffect(landscape ? 0.65 : 1)
				.frame(height: landscape ? 16 : 24)
		}
	}

	private var module: some View {
		ZStack {
			if ScramblePuzzle.supports(event.scramble), !scramble.text.isEmpty {
				ScramblePuzzle(scramble: scramble.text, typeID: event.scramble)
					.allowsHitTesting(false)
					.accessibilityHidden(true)
			} else {
				EventIcon(event: event, size: 36, isLit: true)
			}
		}
		.padding(9)
		.frame(maxWidth: .infinity, maxHeight: .infinity)
		.panel(radius: 9)
	}

	private var tabs: some View {
		let vertical = automaticLayout != nil
		let layout = vertical ? AnyLayout(VStackLayout(spacing: 0)) : AnyLayout(HStackLayout(spacing: 0))
		return layout {
			ForEach(AppTab.allCases, id: \.self) { tab in
				let selected = tab == .timer
				tab.icon(selected: selected).resizable()
					.frame(width: 8, height: 8)
					.foregroundStyle(selected ? Color.white : BottomTabs.inactive)
					.frame(maxWidth: vertical ? 14 : landscape ? 22 : .infinity)
					.frame(height: 13)
					.background(selected ? (vertical ? Palette.card : BottomTabs.highlight) : .clear, in: .capsule)
			}
		}
		.padding(1)
		.background(vertical ? Palette.raised : .clear, in: .capsule)
	}
}
