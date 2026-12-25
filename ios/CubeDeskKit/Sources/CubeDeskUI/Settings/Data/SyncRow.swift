import SwiftUI

struct SyncRow: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		TimelineView(.periodic(from: .now, by: 20)) { context in
			let summary = SyncSummary(model.sync, now: context.date)
			SettingRow(summary.title, detail: summary.detail) {
				if summary.isWorking {
					ProgressView().frame(height: ControlHeight.compact)
				} else if canSync {
					Button { model.sync.requestSync() } label: { Pill("Sync now") }
						.buttonStyle(PressFadeStyle())
				}
			}
			.animation(Motion.fade, value: summary)
		}
	}

	private var canSync: Bool { model.sync.status != .loginExpired && model.sync.status != .banned }
}
