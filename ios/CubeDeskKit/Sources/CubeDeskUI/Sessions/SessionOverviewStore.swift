import CubeDeskCore
import CubeDeskData
import SwiftUI

@MainActor
@Observable
final class SessionOverviewStore {
	private(set) var overviews: [String: SessionOverview]?
	@ObservationIgnored private var revision: Int?

	func refresh(from library: Library) {
		let revision = library.revision(SolveFilter())
		if revision == self.revision { return }
		self.revision = revision
		let solves = library.solves()
		Task {
			let updated = await Self.overviews(solves)
			if revision == self.revision { overviews = updated }
		}
	}

	private nonisolated static func overviews(_ solves: [Solve]) async -> [String: SessionOverview] {
		await Task.detached(priority: .userInitiated) { SessionOverview.all(solvesNewestFirst: solves) }.value
	}
}
