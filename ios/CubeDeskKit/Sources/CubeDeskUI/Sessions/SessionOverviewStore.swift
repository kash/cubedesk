import CubeDeskCore
import CubeDeskData
import SwiftUI

@MainActor
@Observable
final class SessionOverviewStore {
	private(set) var overviews: [String: SessionOverview]?
	@ObservationIgnored private var revision: Int?

	func refresh(from library: Library) async {
		let revision = library.revision(SolveFilter())
		if revision == self.revision { return }
		let updated = await Self.overviews(library.solves())
		if Task.isCancelled { return }
		self.revision = revision
		overviews = updated
	}

	private nonisolated static func overviews(_ solves: [Solve]) async -> [String: SessionOverview] {
		await Task.detached(priority: .userInitiated) { SessionOverview.all(solvesNewestFirst: solves) }.value
	}
}
