import CubeDeskSmartCube
import Foundation

@MainActor
final class SmartTimerController {
	let manager: SmartTimerManager
	private let engine: TimerEngine
	private var isActive = false
	var acceptsEvents: () -> Bool = { true }
	var inspects: () -> Bool = { false }
	var isShowingTime: () -> Bool = { false }
	var clearTime: () -> Void = {}

	init(manager: SmartTimerManager, engine: TimerEngine) {
		self.manager = manager
		self.engine = engine
	}

	func activate() {
		guard !isActive else { return }
		isActive = true
		manager.onEvent = { [weak self] in self?.handle($0, at: $1) }
		manager.reconnectToLastTimer()
	}

	func deactivate() {
		guard isActive else { return }
		isActive = false
		manager.stopScanning()
		manager.disconnect(forget: false)
		manager.onEvent = nil
	}

	private func handle(_ event: SmartTimerEvent, at date: Date) {
		guard acceptsEvents() else { return }
		switch event {
		case .handsOn: engine.show(.holding)
		case .handsOff: engine.show(.released)
		case .ready: engine.show(.ready)
		case .running: engine.start(at: TimerMoment(date: date), stopsOnTouch: false)
		case .stopped(let milliseconds):
			engine.finish(at: TimerMoment(date: date), time: milliseconds > 0 ? Double(milliseconds) / 1000 : nil)
		case .reset: reset()
		case .disconnected: loseTimer()
		}
	}

	private func loseTimer() {
		if engine.isSolving { engine.stopsOnTouch = true } else { engine.cancel() }
	}

	private func reset() {
		if engine.isActive || engine.grip != .released {
			engine.cancel()
			clearTime()
		} else if isShowingTime() {
			clearTime()
		} else if inspects() {
			engine.startInspection()
		}
	}
}
