import SwiftUI

struct SettledChart<ID: Hashable, Value: Equatable, Content: View>: View {
	private struct Shown {
		let id: ID
		let value: Value
	}

	private struct Request: Equatable {
		let id: ID
		let value: Value
	}

	let id: ID
	let value: Value
	@ViewBuilder let content: (Value) -> Content
	@State private var shown: Shown?

	private var isSettled: Bool { shown?.id == id }

	var body: some View {
		ZStack {
			Color.clear
			if let shown {
				content(shown.value)
					.accessibilityHidden(true)
					.opacity(isSettled ? 1 : 0)
					.animation(isSettled ? .easeOut(duration: 0.3) : .easeOut(duration: 0.12), value: isSettled)
			}
		}
		.task(id: Request(id: id, value: value)) {
			if !isSettled {
				try? await Task.sleep(for: .milliseconds(300))
				if Task.isCancelled { return }
			}
			shown = Shown(id: id, value: value)
		}
	}
}
