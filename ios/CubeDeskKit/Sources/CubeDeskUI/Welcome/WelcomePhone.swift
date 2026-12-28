import CubeDeskCore
import SwiftUI

struct WelcomePhone: View {
	let event: EventType
	let scramble: ScrambleModel
	let landscape: Bool
	let input: DeviceSettings.TimerInput
	let compact: Bool
	let practice: WelcomePractice?
	@Environment(AppModel.self) private var model

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }
	private var length: CGFloat { compact ? 222 : 292 }
	private var breadth: CGFloat { length * 0.49 }
	private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: 25, style: .continuous) }

	var body: some View {
		VStack(spacing: 0) {
			header
			HStack(spacing: 6) {
				center
				if landscape {
					module
						.frame(width: length * 0.32)
						.padding(.vertical, 3)
						.transition(.opacity)
				}
			}
			tabs
		}
		.padding(.horizontal, landscape ? 17 : 11)
		.padding(.top, landscape ? 8 : 20)
		.padding(.bottom, landscape ? 7 : 10)
		.frame(width: landscape ? length : breadth, height: landscape ? breadth : length)
		.background(Color(hex: 0x050506), in: shape)
		.clipShape(shape)
		.overlay { island }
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
			.rotationEffect(.degrees(landscape ? -90 : 0))
			.offset(x: landscape ? 11 - length / 2 : 0, y: landscape ? 0 : 11 - length / 2)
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
					.transaction { $0.animation = nil }
			} else if scramble.isGenerating {
				ProgressView().controlSize(.mini)
			}
			if input != .touch {
				device.transition(.opacity)
			}
			TimeStrip(
				content: practice?.content(decimals: model.settings.timerDecimalPoints)
					?? .text(TimeFormat.string(0, decimals: model.settings.timerDecimalPoints)),
				font: font, color: practice?.color ?? Palette.text, maximumSize: 30
			)
			.frame(height: compact && landscape ? 19 : 26)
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
		HStack(spacing: 0) {
			ForEach(AppTab.allCases, id: \.self) { tab in
				tab.icon.resizable()
					.frame(width: 8, height: 8)
					.frame(width: 21, height: 15)
					.opacity(tab == .timer ? 1 : 0.5)
					.background(tab == .timer ? Palette.raised : .clear, in: .capsule)
			}
		}
		.padding(1)
		.background(Palette.surface, in: .capsule)
	}
}
