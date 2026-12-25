import CubeDeskSmartCube
import SwiftUI

struct SmartTimerPanel: View {
	let model: TimerModel

	private var manager: SmartTimerManager { model.smartTimer.manager }

	var body: some View {
		VStack(spacing: Spacing.m) {
			SmartTimerVisual(activity: manager.activity)
				.frame(maxWidth: 230, maxHeight: 54)
				.opacity(manager.phase == .connected ? 1 : 0.2)
				.animation(Motion.smooth, value: manager.phase)
				.overlay { if needsConnecting { connect.fadesWhileTiming(model) } }
			status
				.frame(minHeight: 32)
				.fadesWhileTiming(model)
		}
		.frame(maxHeight: .infinity)
	}

	@ViewBuilder
	private var status: some View {
		switch manager.phase {
		case .connected:
			Menu {
				Button("Disconnect", systemImage: "xmark.circle", role: .destructive) { manager.disconnect() }
			} label: {
				HStack(spacing: Spacing.s) {
					Text(manager.timerName ?? "Smart timer").lineLimit(1)
					Image(systemName: "ellipsis").foregroundStyle(Palette.tertiaryText)
				}
				.font(.footnote.weight(.medium))
				.foregroundStyle(Palette.secondaryText)
				.padding(.horizontal, Spacing.m)
				.frame(minHeight: 32)
				.contentShape(.rect.inset(by: -6))
			}
			.buttonStyle(.plain)
			.accessibilityHint("Smart timer options")
		case .connecting:
			ProgressView()
		case .reconnecting, .disconnected:
			Text(manager.phase == .reconnecting ? "Turn on your timer to reconnect" : "No smart timer connected")
				.font(.footnote)
				.foregroundStyle(Palette.secondaryText)
		}
	}

	private var needsConnecting: Bool { manager.phase == .reconnecting || manager.phase == .disconnected }

	private var connect: some View {
		Button("Connect") { model.sheet = .connectTimer }
			.buttonStyle(.secondary)
			.fixedSize()
	}
}
