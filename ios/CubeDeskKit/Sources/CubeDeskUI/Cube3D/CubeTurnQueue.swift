import simd

@MainActor
final class CubeTurnQueue {
	private struct Waiting {
		let turn: LayerTurn
		let duration: Float?
	}

	private struct Active {
		let turn: LayerTurn
		let duration: Float?
		let cubelets: [Cubelet]
		var progress: Float = 0
		var hasLanded = false
	}

	private static let liveDuration: Float = 0.13
	private static let backlogLimit = 14

	private var waiting: [Waiting] = []
	private var active: [Active] = []
	private var completion: (() -> Void)?

	var onTurnLanded: ((LayerTurn) -> Void)?

	var isBusy: Bool {
		!active.isEmpty || !waiting.isEmpty
	}

	func add(_ turns: [LayerTurn], to lattice: CubeLattice) {
		waiting.append(contentsOf: turns.map { Waiting(turn: $0, duration: nil) })
		let excess = waiting.count - Self.backlogLimit
		if excess > 0, waiting.allSatisfy({ $0.duration == nil }) {
			commitActive()
			for item in waiting.prefix(excess) { commit(item.turn, on: lattice) }
			waiting.removeFirst(excess)
		}
	}

	func add(_ turns: [LayerTurn], durations: [Float], completion: (() -> Void)?) {
		waiting.append(contentsOf: zip(turns, durations).map { Waiting(turn: $0, duration: $1) })
		self.completion = completion
	}

	func finish(on lattice: CubeLattice) {
		commitActive()
		for item in waiting { commit(item.turn, on: lattice) }
		waiting.removeAll()
		complete()
	}

	func dropWaiting() -> Int {
		defer { waiting.removeAll() }
		completion = nil
		return waiting.count
	}

	func cancel() {
		commitActive()
		waiting.removeAll()
		completion = nil
	}

	func advance(by time: Float, on lattice: CubeLattice) {
		var remaining = time
		while remaining > 0, isBusy {
			startReadyTurns(on: lattice)
			let pace = 1 + 0.55 * Float(waiting.count)
			let speeds = active.map { 1 / ($0.duration ?? Self.liveDuration / pace) }
			let nextFinish = zip(active, speeds).map { (1 - $0.progress) / $1 }.min() ?? 0
			let step = min(remaining, max(nextFinish, 0.00001))
			for index in active.indices {
				active[index].progress += step * speeds[index]
				if active[index].progress > 0.72, !active[index].hasLanded {
					active[index].hasLanded = true
					onTurnLanded?(active[index].turn)
				}
			}
			remaining -= step
			for item in active where item.progress >= 0.9999 {
				for cubelet in item.cubelets { cubelet.commit(item.turn) }
			}
			active.removeAll { $0.progress >= 0.9999 }
		}
		for item in active { pose(item) }
		if !isBusy { complete() }
	}

	private func startReadyTurns(on lattice: CubeLattice) {
		while let next = waiting.first {
			guard active.allSatisfy({ $0.turn.canRunAlongside(next.turn) }) else { return }
			active.append(Active(turn: next.turn, duration: next.duration, cubelets: lattice.cubelets(in: next.turn)))
			waiting.removeFirst()
		}
	}

	private func pose(_ item: Active) {
		let progress = item.progress
		let gentle = progress * progress * (3 - 2 * progress)
		let quick = 1 - (1 - progress) * (1 - progress)
		let calm = simd_clamp(((item.duration ?? 0) - 0.12) / 0.2, 0, 1)
		let eased = quick + (gentle - quick) * calm
		let angle = Float(item.turn.quarterTurns) * .pi / 2 * eased
		let rotation = simd_quatf(angle: angle, axis: item.turn.axis.vector)
		for cubelet in item.cubelets { cubelet.place(rotatedBy: rotation) }
	}

	private func commitActive() {
		for item in active {
			for cubelet in item.cubelets { cubelet.commit(item.turn) }
		}
		active.removeAll()
	}

	private func commit(_ turn: LayerTurn, on lattice: CubeLattice) {
		for cubelet in lattice.cubelets(in: turn) { cubelet.commit(turn) }
	}

	private func complete() {
		let finished = completion
		completion = nil
		finished?()
	}
}
