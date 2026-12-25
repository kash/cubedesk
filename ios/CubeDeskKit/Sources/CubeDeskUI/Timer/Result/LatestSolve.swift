import CubeDeskCore
import CubeDeskData
import SwiftUI

@MainActor
@Observable
final class LatestSolve {
	private static let undoWindow: Duration = .seconds(7)
	private static let celebrationTime: Duration = .seconds(2.4)

	private(set) var deleted: Solve?
	private(set) var record: PersonalBest?
	private(set) var celebration: PersonalBest?
	private(set) var confettiBursts = 0
	var solveToDelete: String?

	private let library: Library
	private let settings: SettingsStore
	private var saved: Solve?
	private var isSaved = false
	private var previousAverage: Double?
	@ObservationIgnored private var undoTimer: Task<Void, Never>?
	@ObservationIgnored private var celebrationTimer: Task<Void, Never>?

	init(library: Library, settings: SettingsStore) {
		self.library = library
		self.settings = settings
	}

	var solve: Solve? {
		guard let saved else { return nil }
		return isSaved ? library.solve(id: saved.id) : saved
	}

	var delta: Double? {
		guard let solve, !solve.dnf, let previousAverage, previousAverage > 0 else { return nil }
		return solve.time - previousAverage
	}

	func show(_ solve: Solve) {
		forget()
		saved = solve
		Task {
			try? await Task.sleep(for: .milliseconds(24))
			save(solve)
		}
	}

	func forget() {
		saved = nil
		isSaved = false
		record = nil
		endCelebration()
		previousAverage = nil
		dismissUndo()
	}

	private func save(_ solve: Solve) {
		let everything = library.statistics(SolveFilter(eventType: solve.eventType))
		let personalBest = library.isLoaded && everything.isUpToDate ? everything.value?.personalBest(with: solve) : nil
		let filter = SolveFilter(eventType: solve.eventType, sessionID: solve.sessionID)
		let average = library.statistics(filter).value?.currentAverage(of: 5)?.time
		let isLatest = saved?.id == solve.id
		let stored = library.save(solve)
		guard isLatest else { return }
		saved = stored
		isSaved = true
		previousAverage = average
		announce(stored, personalBest)
		if let personalBest { celebrate(personalBest) }
	}

	private func celebrate(_ personalBest: PersonalBest) {
		record = personalBest
		celebration = personalBest
		Haptics.shared.celebrate()
		if settings.pbConfetti { confettiBursts += 1 }
		celebrationTimer = Task {
			try? await Task.sleep(for: Self.celebrationTime)
			if !Task.isCancelled { endCelebration() }
		}
	}

	func endCelebration() {
		celebrationTimer?.cancel()
		if celebration != nil { celebration = nil }
	}

	private func announce(_ solve: Solve, _ personalBest: PersonalBest?) {
		let time = TimeFormat.string(solve.time, decimals: settings.timerDecimalPoints)
		let message = personalBest.map { "\(time). \($0.title)" } ?? time
		AccessibilityNotification.Announcement(message).post()
	}
}

extension LatestSolve {
	func toggle(_ penalty: Solve.Penalty, on solve: Solve) {
		let isLatest = solve.id == saved?.id
		if isLatest, !isSaved { return }
		Haptics.shared.select()
		withAnimation(Motion.snappy) {
			if isLatest { record = nil }
			library.setPenalty(solve.penalty == penalty ? .none : penalty, forSolve: solve.id)
		}
	}

	func requestDelete(_ solve: Solve) {
		if settings.confirmDeleteSolve { solveToDelete = solve.id } else { delete(solve.id) }
	}

	func delete(_ id: String) {
		guard id == saved?.id else { return library.deleteSolve(id) }
		guard var deleted = saved, isSaved, let solve else { return }
		deleted.setFlags(dnf: solve.dnf, plusTwo: solve.plusTwo)
		deleted.notes = solve.notes ?? deleted.notes
		library.deleteSolve(id)
		withAnimation(Motion.snappy) {
			forget()
			self.deleted = deleted
		}
		undoTimer = Task {
			try? await Task.sleep(for: Self.undoWindow)
			if !Task.isCancelled { withAnimation(Motion.smooth) { self.deleted = nil } }
		}
	}

	func undoDelete() {
		guard var solve = deleted else { return }
		solve.id = UUID().uuidString.lowercased()
		let restored = library.save(solve)
		withAnimation(Motion.snappy) {
			dismissUndo()
			saved = restored
			isSaved = true
		}
		Haptics.shared.select()
	}

	private func dismissUndo() {
		undoTimer?.cancel()
		undoTimer = nil
		deleted = nil
	}
}
