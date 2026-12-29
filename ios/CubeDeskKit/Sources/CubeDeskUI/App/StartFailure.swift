import SwiftUI

struct StartFailure: View {
	let message: String
	let retry: () async -> Void

	var body: some View {
		ContentUnavailableView {
			Label("Couldn't open your solves", systemImage: "externaldrive.badge.exclamationmark")
		} description: {
			Text(message)
		} actions: {
			Button("Try again") { Task { await retry() } }
				.buttonStyle(.secondary)
				.fixedSize()
		}
	}
}
