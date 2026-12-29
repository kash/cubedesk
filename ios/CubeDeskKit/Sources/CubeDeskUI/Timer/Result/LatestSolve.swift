import CubeDeskCore
import CubeDeskData
import SwiftUI

@MainActor
@Observable
final class LatestSolve {
	private struct Record {
		let kind: PersonalBest
		let time: Double
		let eventType: String
	}

	private(set) var confettiSolveID: String?
	var solveToDelete: String?

	private let app: AppModel
	private var saved: Solve?
	private var isSaved = false
	private var best: Record?

	init(app: AppModel) {
		self.app = app
	}

	private var library: Library { app.library }
	private var settings: SettingsStore { app.settings }

	var solve: Solve? {
		guard let saved else { return nil }
		return isSaved ? library.solve(id: saved.id) : saved
	}

	var record: PersonalBest? {
		guard let best, let solve, solve.time == best.time, solve.eventType == best.eventType else { return nil }
		return best.kind
	}

	func show(_ solve: Solve) {
		forget()
		if solve.trainerName != nil {
			saved = library.save(solve)
			isSaved = true
			announce(solve, nil)
			return
		}
		saved = solve
		Task {
			try? await Task.sleep(for: .milliseconds(24))
			save(solve)
		}
	}

	func dismissRecord() {
		best = nil
	}

	func forget() {
		saved = nil
		isSaved = false
		confettiSolveID = nil
		best = nil
	}

	private func save(_ solve: Solve) {
		let everything = library.statistics(SolveFilter(eventType: solve.eventType))
		let personalBest = library.isLoaded && everything.isUpToDate ? everything.value?.personalBest(with: solve) : nil
		let isLatest = saved?.id == solve.id
		let stored = library.save(solve)
		guard isLatest else { return }
		saved = stored
		isSaved = true
		announce(stored, personalBest)
		if let personalBest { celebrate(personalBest, stored) }
	}

	private func celebrate(_ personalBest: PersonalBest, _ solve: Solve) {
		withAnimation(Motion.smooth) { best = Record(kind: personalBest, time: solve.time, eventType: solve.eventType) }
		let id = solve.id
		Task { [weak self] in
			try? await Task.sleep(for: .seconds(3))
			guard let self, saved?.id == id else { return }
			withAnimation(Motion.fade) { dismissRecord() }
		}
		Haptics.shared.celebrate()
		if settings.pbConfetti { confettiSolveID = solve.id }
	}

	private func announce(_ solve: Solve, _ personalBest: PersonalBest?) {
		let time = TimeFormat.string(solve.time, decimals: settings.timerDecimalPoints)
		let message = personalBest.map { "\(time). \($0.title(eventName: settings.currentEvent.name))" } ?? time
		AccessibilityNotification.Announcement(message).post()
	}

	func toggle(_ penalty: Solve.Penalty, on solve: Solve) {
		setPenalty(solve.penalty == penalty ? .none : penalty, on: solve)
	}

	func setPenalty(_ penalty: Solve.Penalty, on solve: Solve) {
		if solve.id == saved?.id, !isSaved { return }
		Haptics.shared.select()
		withAnimation(Motion.snappy) {
			library.setPenalty(penalty, forSolve: solve.id)
		}
	}

	func requestDelete(_ solve: Solve, confirm: Bool = false) {
		if solve.id == saved?.id, !isSaved { return }
		if confirm || settings.confirmDeleteSolve { solveToDelete = solve.id } else { delete(solve.id) }
	}

	func delete(_ id: String) {
		app.undo.delete(id)
	}
}
