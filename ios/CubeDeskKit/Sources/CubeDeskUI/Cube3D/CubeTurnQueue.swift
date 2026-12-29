import simd

@MainActor
final class CubeTurnQueue {
	private struct Waiting {
		let turn: LayerTurn
		var duration: Float?
	}

	private struct Active {
		let turn: LayerTurn
		var duration: Float?
		let cubelets: [Cubelet]
		var windup: Float = 0
		var progress: Float = 0
		var hasLanded = false
	}

	@MainActor
	private struct Grip {
		let turn: LayerTurn
		let cubelets: [Cubelet]
		var tension = SpringValue(0, response: 0.34, damping: 0.8)

		var angle: Float { tension.value * CubeTurnQueue.windup * (turn.quarterTurns < 0 ? -1 : 1) }

		func pose(at angle: Float) {
			let rotation = simd_quatf(angle: angle, axis: turn.axis.vector)
			for cubelet in cubelets { cubelet.place(rotatedBy: rotation) }
		}
	}

	private static let liveDuration: Float = 0.13
	private static let backlogLimit = 14
	private static let windup: Float = 0.2

	private var waiting: [Waiting] = []
	private var active: [Active] = []
	private var grip: Grip?
	private var completion: (() -> Void)?

	var onTurnLanded: ((LayerTurn) -> Void)?

	var isBusy: Bool {
		!active.isEmpty || !waiting.isEmpty
	}

	var isMoving: Bool {
		isBusy || grip?.tension.isSettled == false
	}

	func brace(for turn: LayerTurn, on lattice: CubeLattice) {
		letGo()
		var grip = Grip(turn: turn, cubelets: lattice.cubelets(in: turn))
		grip.tension.target = 1
		self.grip = grip
	}

	func relax() {
		grip?.tension.target = 0
	}

	func rush(within time: Float) {
		let ongoing = active.map { (1 - $0.progress) * ($0.duration ?? Self.liveDuration) }.max() ?? 0
		let total = waiting.reduce(ongoing) { $0 + ($1.duration ?? Self.liveDuration) }
		guard total > time else { return }
		let pace = time / total
		for index in active.indices { active[index].duration = (active[index].duration ?? Self.liveDuration) * pace }
		for index in waiting.indices { waiting[index].duration = (waiting[index].duration ?? Self.liveDuration) * pace }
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
		for item in waiting { lattice.turn(item.turn) }
		if !waiting.isEmpty { lattice.cubelets.forEach { $0.place() } }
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
		advanceGrip(by: time)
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
			let windup = grip?.turn == next.turn ? grip?.angle ?? 0 : 0
			letGo()
			active.append(Active(
				turn: next.turn, duration: next.duration, cubelets: lattice.cubelets(in: next.turn), windup: windup
			))
			waiting.removeFirst()
		}
	}

	private func advanceGrip(by time: Float) {
		guard !isBusy, var grip, !grip.tension.isSettled else { return }
		grip.tension.advance(by: time)
		grip.pose(at: grip.angle)
		self.grip = grip.tension.target == 0 && grip.tension.isSettled ? nil : grip
	}

	private func letGo() {
		grip?.pose(at: 0)
		grip = nil
	}

	private func pose(_ item: Active) {
		let progress = item.progress
		let gentle = progress * progress * (3 - 2 * progress)
		let quick = 1 - (1 - progress) * (1 - progress)
		let calm = simd_clamp(((item.duration ?? 0) - 0.12) / 0.2, 0, 1)
		let eased = quick + (gentle - quick) * calm
		let angle = Float(item.turn.quarterTurns) * .pi / 2 * eased + item.windup * (1 - eased)
		let rotation = simd_quatf(angle: angle, axis: item.turn.axis.vector)
		for cubelet in item.cubelets { cubelet.place(rotatedBy: rotation) }
	}

	private func commitActive() {
		letGo()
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
