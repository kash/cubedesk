import CubeDeskCore
import SwiftUI

struct TimerHeader: View {
	let model: TimerModel

	var body: some View {
		ZStack(alignment: .trailing) {
			if model.settings.focusMode {
				Button { model.setFocusMode(false) } label: {
					IconButtonLabel(systemImage: "arrow.down.right.and.arrow.up.left").opacity(0.4)
				}
				.buttonStyle(PressFadeStyle())
				.accessibilityLabel("Leave focus mode")
				.transition(.opacity)
			} else {
				HStack(spacing: 0) {
					EventDropdown(event: model.event) { event in
						if let event { model.settings.update { $0.eventType = event.id } }
					}
					SessionDropdown(
						session: model.library.currentSession, allowsAll: false,
						manage: { model.sheet = .sessions }, create: { model.sheet = .newSession }
					) { session in
						if let session { model.library.switchSession(to: session.id) }
					}
					Spacer(minLength: Spacing.s)
					TimerModes(model: model)
					TimerAttention(model: model)
					Button("1v1") { model.showsPlay = true }
						.font(.system(.footnote, weight: .semibold))
						.foregroundStyle(Palette.chart)
						.padding(.horizontal, 10)
						.frame(height: 28)
						.background(Palette.chart.opacity(0.13), in: .capsule)
						.frame(minHeight: ControlHeight.compact)
						.contentShape(.rect)
						.buttonStyle(PressFadeStyle())
						.accessibilityHint("Opens ranked 3×3 matches")
					TimerMenu(model: model)
				}
				.transition(.opacity)
			}
		}
		.frame(maxWidth: .infinity, alignment: .trailing)
		.frame(height: ControlHeight.compact)
		.dynamicTypeSize(...DynamicTypeSize.accessibility1)
		.fadesWhileTiming(model)
	}
}
