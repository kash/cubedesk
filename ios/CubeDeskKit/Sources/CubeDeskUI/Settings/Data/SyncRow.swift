import SwiftUI

struct SyncRow: View {
	@Environment(AppModel.self) private var model

	var body: some View {
		TimelineView(.periodic(from: .now, by: 20)) { context in
			let summary = SyncSummary(model.sync, now: context.date)
			AdaptiveRow {
				SettingLabel(summary.title, detail: summary.detail)
			} trailing: {
				if summary.isWorking {
					ProgressView()
				} else if model.sync.status != .loginExpired, model.sync.status != .banned {
					Button("Sync now") { model.sync.requestSync() }
						.buttonStyle(.borderless)
						.foregroundStyle(Palette.text)
				}
			}
			.frame(minHeight: ControlHeight.compact)
			.animation(Motion.fade, value: summary)
		}
	}
}
