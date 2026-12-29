import CubeDeskCore
import CubeDeskData
import CubeDeskPuzzles
import CubeDeskSmartCube
import SwiftUI

@MainActor @Observable
final class PracticeSession: Identifiable {
	private struct Prompt {
		let item: TrainerCase
		let setup: String
		let tokens: [ScrambleToken]
		let speech: String

		init(item: TrainerCase, setup: String) {
			self.item = item
			self.setup = setup
			tokens = ScrambleToken.tokens(setup)
			speech = ScrambleToken.speech(setup)
		}
	}

	let id = UUID().uuidString.lowercased()
	var scramble: String { current.setup }
	var tokens: [ScrambleToken] { current.tokens }
	var speech: String { current.speech }
	let touches: TouchRouter
	let latest: LatestSolve
	let set: TrainerSet
	var showsHistory = false
	var showsSolutions = false
	var revealed = false
	var manualEntry: Bool
	private let store: TrainerStore
	private let cases: [TrainerCase]
	private let smartCube: Bool
	private var remaining: [TrainerCase] = []
	private var previous: [Prompt] = []
	private var next: [Prompt] = []
	private var current: Prompt

	init?(cases: [TrainerCase], timer: TimerModel) {
		guard let first = cases.first else { return nil }
		let model = timer.app
		touches = timer.makeTouchRouter()
		manualEntry = model.settings.manualEntry
		set = first.set
		store = model.environment.trainer
		latest = LatestSolve(app: model)
		smartCube = model.settings.device.timerInput == .smartCube && set.event.supportsSmartCube
		self.cases = cases
		var shuffled = cases.shuffled()
		let item = shuffled.removeLast()
		guard let setup = Self.setup(item, smartCube: smartCube) else { return nil }
		current = Prompt(item: item, setup: setup)
		remaining = shuffled
	}

	var filter: SolveFilter { .training(sessionID: id) }
	var algorithm: TrainerCase { store.caseByID(current.item.id) ?? current.item }
	var hasPrevious: Bool { !previous.isEmpty }
	var isPresenting: Bool { showsHistory || showsSolutions }
	var tracksTurns: Bool { smartCube && CubeTurn.parse(current.setup) != nil }

	func record(_ attempt: Solve) {
		var solve = attempt
		solve.sessionID = nil
		solve.fromTimer = false
		solve.eventType = set.eventType
		solve.trainerName = current.item.id
		solve.trainingSessionID = id
		latest.show(solve)
		advance()
	}

	func advance() {
		if let prompt = next.popLast() {
			remember()
			show(prompt)
			return
		}
		if remaining.isEmpty {
			remaining = cases.shuffled()
			if remaining.count > 1, remaining.last?.id == current.item.id {
				remaining.swapAt(0, remaining.count - 1)
			}
		}
		let item = remaining.removeLast()
		guard let setup = Self.setup(item, smartCube: smartCube, avoiding: current.setup) else { return }
		remember()
		show(Prompt(item: item, setup: setup))
	}

	func goBack() {
		guard let prompt = previous.popLast() else { return }
		next.append(current)
		show(prompt)
	}

	private func remember() {
		previous.append(current)
		if previous.count > 20 { previous.removeFirst() }
	}

	private func show(_ prompt: Prompt) {
		revealed = false
		current = prompt
	}

	private static func setup(_ item: TrainerCase, smartCube: Bool, avoiding: String? = nil) -> String? {
		var choices = item.setups
		if smartCube {
			let supported = choices.compactMap { text -> String? in
				guard let moves = CubeTurn.parse(text) else { return nil }
				let turns = TurnSequence.simplify(moves)
				return turns.isEmpty ? nil : turns.map(\.notation).joined(separator: " ")
			}
			if !supported.isEmpty { choices = supported }
		}
		return choices.filter { $0 != avoiding }.randomElement() ?? choices.first
	}
}
