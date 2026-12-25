import CubeDeskData
import SwiftUI

struct TimerAttention: View {
	private struct Notice {
		let symbol: String
		let title: String
		let message: String
		var color = Palette.tertiaryText
	}

	let model: TimerModel
	@State private var isExplaining = false

	var body: some View {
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
		} else if !model.library.isLoaded || model.app.sync.status == .downloading {
			ProgressView()
				.controlSize(.small)
				.frame(width: 36)
				.accessibilityLabel("Loading solves")
				.transition(.opacity)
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
		case .loginExpired:
			return Notice(
				symbol: "person.crop.circle.badge.exclamationmark", title: "You've been logged out",
				message: "Log in again in Settings to keep syncing your solves.", color: Palette.waiting
			)
		case .banned:
			return Notice(
				symbol: "person.crop.circle.badge.exclamationmark", title: "Your account is suspended",
				message: "Your solves are saved on this iPhone but won't sync.", color: Palette.waiting
			)
		case .failed(let message):
			return Notice(symbol: "exclamationmark.icloud", title: "Couldn't sync", message: message)
		default:
			return nil
		}
	}
}
