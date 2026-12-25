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

	func figureWidth(size: CGFloat, decimals: Int) -> CGFloat {
		let font = Numerals.uiFont(size: size)
		let widths = (overviews ?? [:]).values.compactMap(\.figure).map { time in
			(TimeFormat.string(time, decimals: decimals) as NSString).size(withAttributes: [.font: font]).width
		}
		return widths.max()?.rounded(.up) ?? 0
	}

	private nonisolated static func overviews(_ solves: [Solve]) async -> [String: SessionOverview] {
		await Task.detached(priority: .userInitiated) { SessionOverview.all(solvesNewestFirst: solves) }.value
	}
}
