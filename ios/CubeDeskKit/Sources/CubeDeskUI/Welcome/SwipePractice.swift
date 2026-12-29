import CubeDeskCore
import SwiftUI

struct SwipePractice: View {
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var heightClass
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@State private var penalty = Solve.Penalty.none
	@State private var lastSwipe: TimerSwipe?
	@State private var scrambleIndex = 1
	@GestureState private var drag = CGSize.zero

	private static let scrambles = ["R2 D F' U L2", "F U2 R' B L2", "B2 R D L' U2"]
	private var highlighted: TimerSwipe? { TimerSwipe(drag) ?? lastSwipe }
	private var animation: Animation? { reduceMotion ? nil : Motion.snappy }

	var body: some View {
		VStack(spacing: heightClass == .compact ? Spacing.m : Spacing.xl) {
			HStack(alignment: .bottom, spacing: 0) {
				direction(.dnf)
				direction(.plusTwo)
				direction(.clear)
			}
			HStack(spacing: 0) {
				direction(.previous).frame(width: 80)
				sample
					.frame(maxWidth: .infinity)
				direction(.next).frame(width: 80)
			}
			direction(.delete)
		}
		.frame(maxWidth: 358)
		.padding(.vertical, Spacing.s)
		.contentShape(.rect)
		.gesture(swipe)
		.dynamicTypeSize(...DynamicTypeSize.xLarge)
		.multilineTextAlignment(.center)
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("""
			Swipe up for plus two, up left for DNF, up right to clear a penalty, down to delete, \
			left for the previous scramble or right for the next scramble.
			""")
		.accessibilityValue(lastSwipe?.title ?? "")
		.accessibilityActions {
			ForEach(TimerSwipe.allCases, id: \.self) { action in
				Button(action.title) { practice(action) }
			}
		}
		.task(id: lastSwipe) {
			guard lastSwipe != nil else { return }
			do { try await Task.sleep(for: .seconds(1.5)) } catch { return }
			withAnimation(animation) { lastSwipe = nil }
		}
	}

	private func direction(_ action: TimerSwipe) -> some View {
		VStack(spacing: Spacing.s) {
			if action.penalty == nil { arrow(action) }
			Text(action.title)
				.font(.subheadline.weight(.medium))
				.foregroundStyle(highlighted == action ? Palette.white : Palette.secondaryText)
				.lineLimit(2)
				.minimumScaleFactor(0.8)
				.fixedSize(horizontal: false, vertical: true)
			if action.penalty != nil { arrow(action) }
		}
		.frame(maxWidth: .infinity)
	}

	private func arrow(_ action: TimerSwipe) -> some View {
		let active = highlighted == action
		return Image(systemName: action.arrow)
			.font(.system(size: 21, weight: .medium))
			.frame(height: 24)
			.foregroundStyle(active ? (action == .delete ? Palette.danger : Palette.chart) : Palette.text)
			.scaleEffect(active && !reduceMotion ? 1.22 : 1)
			.animation(animation, value: active)
	}

	private var sample: some View {
		let font = TimerFont(family: model.settings.device.timerFont)
		return VStack(spacing: Spacing.s) {
			Text(Self.scrambles[scrambleIndex])
				.font(font.font(size: 13, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.lineLimit(1)
				.minimumScaleFactor(0.6)
				.id(scrambleIndex)
				.transition(.drift(x: lastSwipe == .previous ? 12 : -12))
			TimeStrip(content: .text(sampleTime), font: font, color: sampleColor, maximumSize: 46)
				.frame(height: 48)
			Text(lastSwipe?.feedback(rawTime: "12.34") ?? " ")
				.font(.footnote.weight(.medium))
				.foregroundStyle(lastSwipe == .delete ? Palette.danger : Palette.chart)
				.lineLimit(1)
				.minimumScaleFactor(0.7)
		}
		.background {
			Circle().fill(Palette.blue.opacity(0.16)).frame(width: 128, height: 128).blur(radius: 36)
		}
		.offset(x: offset(drag.width), y: offset(drag.height))
	}

	private func offset(_ distance: CGFloat) -> CGFloat {
		reduceMotion ? 0 : min(12, max(-12, distance * 0.12))
	}

	private var sampleTime: String {
		if lastSwipe == .delete { return "0.00" }
		switch penalty {
		case .none: return "12.34"
		case .plusTwo: return "14.34"
		case .dnf: return "DNF"
		}
	}

	private var sampleColor: Color {
		switch penalty {
		case .none: Palette.text
		case .plusTwo: Palette.orange
		case .dnf: Palette.danger
		}
	}

	private var swipe: some Gesture {
		DragGesture(minimumDistance: TimerSwipe.tolerance)
			.updating($drag) { value, state, _ in state = value.translation }
			.onEnded { value in
				if let action = TimerSwipe(value.translation) { practice(action) }
			}
	}

	private func practice(_ action: TimerSwipe) {
		Haptics.shared.select()
		withAnimation(animation) {
			lastSwipe = action
			if let penalty = action.penalty { self.penalty = penalty }
			switch action {
			case .previous: scrambleIndex = (scrambleIndex + Self.scrambles.count - 1) % Self.scrambles.count
			case .next: scrambleIndex = (scrambleIndex + 1) % Self.scrambles.count
			case .delete: penalty = .none
			default: break
			}
		}
	}
}
