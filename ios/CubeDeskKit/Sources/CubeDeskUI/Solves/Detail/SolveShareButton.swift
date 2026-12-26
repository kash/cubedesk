import CubeDeskCore
import CubeDeskData
import SwiftUI

struct SolveShareButton: View {
	let solve: Solve
	let notes: String
	@Environment(AppModel.self) private var model
	@State private var isSharing = false
	@State private var shareError: String?
	@State private var copied: String?

	var body: some View {
		Dropdown(sections: options) {
			if isSharing {
				ProgressView().frame(width: ControlHeight.small, height: ControlHeight.small)
			} else {
				IconButtonLabel(systemImage: copied == nil ? "square.and.arrow.up" : "checkmark")
			}
		}
		.disabled(isSharing)
		.accessibilityLabel(copied ?? "Share")
		.accessibilityHint(model.library.hasRemoteDetails ? "Copy a public link or text" : "Copy text. Log in to share a link.")
		.task(id: isSharing) {
			guard isSharing else { return }
			defer { isSharing = false }
			do {
				let url = try await model.library.shareURL(for: solve.id)
				if !Task.isCancelled { copy(url.absoluteString, message: "Link copied") }
			} catch APIError.rejected(code: "NOT_FOUND", message: _) {
				shareError = "Sync this solve before sharing a link."
			} catch {
				if !Task.isCancelled { shareError = error.localizedDescription }
			}
		}
		.task(id: copied) {
			guard copied != nil else { return }
			try? await Task.sleep(for: .seconds(1.6))
			if !Task.isCancelled { copied = nil }
		}
		.alert("Couldn’t share this solve", isPresented: $shareError.isPresent(), presenting: shareError) { _ in
			Button("OK", role: .cancel) {}
		} message: { message in
			Text(message)
		}
	}

	private func options() -> [DropdownSection] {
		[DropdownSection(items: [
			DropdownItem(title: "Link", systemImage: "link", isDisabled: !model.library.hasRemoteDetails) {
				isSharing = true
			},
			DropdownItem(title: "Text", systemImage: "text.alignleft", action: copyText),
		])]
	}

	private func copyText() {
		var current = solve
		current.notes = notes
		let event = model.settings.event(id: current.eventType)
		let source = SolveText(
			title: "Solve", solves: [current], decimals: model.settings.timerDecimalPoints,
			eventNames: [current.eventType: event?.name ?? current.eventType]
		)
		copy(source.text(.init(scramble: true, event: true, date: true, notes: true)), message: "Text copied")
	}

	private func copy(_ text: String, message: String) {
		UIPasteboard.general.string = text
		Haptics.shared.succeed()
		copied = message
		AccessibilityNotification.Announcement(message).post()
	}
}
