import SwiftUI

struct DownloadAgainRow: View {
	@Environment(AppModel.self) private var model
	@State private var isDownloading = false
	@State private var error: String?

	var body: some View {
		Button(action: download) {
			HStack {
				SettingLabel(
					"Download everything again",
					detail: error ?? "If something looks wrong here, get a fresh copy of your solves from cubedesk.io."
				)
				Spacer()
				if isDownloading { ProgressView() }
			}
		}
		.disabled(isDownloading || model.sync.status == .loginExpired || model.sync.status == .banned)
	}

	private func download() {
		isDownloading = true
		error = nil
		Task {
			await model.sync.downloadEverythingAgain()
			isDownloading = false
			if model.sync.status == .idle {
				Haptics.shared.succeed()
			} else {
				error = "That didn't work. Check your connection and try again."
				Haptics.shared.fail()
			}
		}
	}
}
