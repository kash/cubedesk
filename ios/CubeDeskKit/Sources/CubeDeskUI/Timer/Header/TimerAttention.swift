import CubeDeskData
import SwiftUI

struct TimerAttention: View {
	private struct Notice {
		let symbol: String
		let title: String
		let message: String
		var color = Palette.tertiaryText
	}

	private static let patience = Duration.milliseconds(400)

	let model: TimerModel
	@State private var isExplaining = false
	@State private var showsLoading = false

	var body: some View {
		let isLoading = !model.library.isLoaded || model.app.sync.status == .downloading
		ZStack {
			if let notice {
				Button { isExplaining = true } label: {
					Image(systemName: notice.symbol)
						.font(.subheadline)
						.foregroundStyle(notice.color)
						.frame(width: 36, height: ControlHeight.compact)
						.contentShape(.rect)
				}
				.accessibilityLabel(notice.title)
				.alert(notice.title, isPresented: $isExplaining) {} message: { Text(notice.message) }
				.transition(.opacity)
			} else if isLoading, showsLoading {
				ProgressView()
					.controlSize(.small)
					.frame(width: 36)
					.accessibilityLabel("Loading solves")
					.transition(.opacity)
			}
		}
		.task(id: isLoading) {
			if isLoading { try? await Task.sleep(for: Self.patience) }
			if !Task.isCancelled { withAnimation(Motion.fade) { showsLoading = isLoading } }
		}
	}

	private var notice: Notice? {
		let sync = model.app.sync
		if model.library.isStorageFailing {
			return Notice(
				symbol: "externaldrive.badge.exclamationmark", title: "Solves aren't being saved",
				message: "Your iPhone may be out of storage. Free up some space to keep your new solves.",
				color: Palette.danger
			)
		}
		switch sync.status {
		case .offline where sync.pendingChanges > 0:
			return Notice(
				symbol: "icloud.slash", title: "You're offline",
				message: "Your solves are saved on this iPhone and will sync when you're back online."
			)
		case .banned:
			return Notice(
				symbol: "person.crop.circle.badge.exclamationmark", title: "This account is banned",
				message: "Your solves are saved on this iPhone but won't sync.", color: Palette.waiting
			)
		case .failed(let message):
			return Notice(symbol: "exclamationmark.icloud", title: "Couldn't sync", message: message)
		default:
			return nil
		}
	}
}
