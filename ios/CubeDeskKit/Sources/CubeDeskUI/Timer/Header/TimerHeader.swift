import CubeDeskCore
import SwiftUI

struct TimerHeader: View {
	let model: TimerModel

	var body: some View {
		HStack(alignment: .top, spacing: Spacing.m) {
			TimerTitles(model: model)
				.opacity(model.settings.focusMode ? 0 : 1)
				.allowsHitTesting(!model.settings.focusMode)
			TimerHeaderButtons(model: model)
		}
		.frame(height: ControlHeight.header, alignment: .top)
		.fadesWhileTiming(model)
	}
}

struct TimerTitles: View {
	let model: TimerModel

	var body: some View {
		ScreenHeader(
			model.event.name, subtitle: model.library.currentSession?.name ?? "Session",
			titleHint: "Changes the event",
			onTitle: { model.sheet = .events }, onSubtitle: { model.sheet = .sessions }
		)
	}
}

struct TimerHeaderButtons: View {
	let model: TimerModel

	var body: some View {
		HStack(spacing: Spacing.xs) {
			TimerAttention(model: model)
			if model.settings.focusMode {
				IconButton("Leave focus mode", systemImage: "arrow.down.right.and.arrow.up.left") {
					withAnimation(Motion.smooth) { model.settings.update { $0.focusMode = false } }
				}
			} else {
				TimerMenu(model: model)
			}
		}
	}
}
