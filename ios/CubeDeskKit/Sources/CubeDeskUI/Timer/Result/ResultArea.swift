import CubeDeskCore
import SwiftUI

struct ResultArea: View {
	let model: TimerModel

	var body: some View {
		VStack(spacing: 0) {
			TimerCaption(model: model)
				.frame(minHeight: 10)
			ZStack {
				if model.showsChrome, let swipe = model.swipePreview {
					Label(swipe.title, systemImage: swipe.arrow)
						.foregroundStyle(swipe == .delete ? Palette.danger : Palette.text)
				} else if model.showsChrome, let message = model.swipeMessage {
					Text(message)
						.foregroundStyle(Palette.secondaryText)
						.transition(.drift(y: 4))
				} else if model.showsChrome, !model.usesKeypad, model.latest.solve?.plusTwo == true {
					Text("+2").foregroundStyle(Palette.orange)
				} else if showsStartHint {
					StartHint(grip: model.engine.grip, inspection: model.settings.inspection)
				}
			}
			.font(.subheadline.weight(.medium))
			.monospacedDigit()
			.lineLimit(1)
			.minimumScaleFactor(0.75)
			.frame(height: ControlHeight.compact, alignment: .top)
			.padding(.top, Spacing.xs)
			.allowsHitTesting(false)
			.animation(.easeOut(duration: 0.14), value: model.swipeMessage)
		}
		.animation(model.showsChrome ? Motion.smooth : .easeOut(duration: 0.16), value: model.showsChrome)
	}

	private var showsStartHint: Bool {
		model.input == .touch && !model.usesKeypad && !model.engine.isActive && model.latest.solve == nil
			&& model.library.isLoaded && model.library.count(SolveFilter(fromTimerOnly: false)) == 0
	}
}
