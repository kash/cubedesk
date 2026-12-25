import CubeDeskData
import SwiftUI

@MainActor
@Observable
final class SolveUndo {
	private static let window = Duration.seconds(5)

	private let library: Library
	@ObservationIgnored private var timer: Task<Void, Never>?

	var isOffered: Bool { library.hasHiddenSolves }

	init(library: Library) {
		self.library = library
	}

	func delete(_ id: String) {
		finish()
		withAnimation(Motion.snappy) { library.hideSolve(id) }
		timer = Task { [weak self] in
			try? await Task.sleep(for: Self.window)
			if !Task.isCancelled { self?.finish() }
		}
	}

	func undo() {
		timer?.cancel()
		Haptics.shared.select()
		withAnimation(Motion.snappy) { library.showHiddenSolves() }
	}

	func finish() {
		timer?.cancel()
		guard isOffered else { return }
		withAnimation(Motion.snappy) { library.deleteHiddenSolves() }
	}
}
