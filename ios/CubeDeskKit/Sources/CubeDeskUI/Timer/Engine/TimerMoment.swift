import Foundation

struct TimerMoment: Hashable, Sendable {
	let instant: ContinuousClock.Instant
	let date: Date

	static var now: TimerMoment { TimerMoment(instant: .now, date: .now) }

	init(instant: ContinuousClock.Instant, date: Date) {
		self.instant = instant
		self.date = date
	}

	init(uptime: TimeInterval) {
		self = .now.advanced(by: min(uptime - ProcessInfo.processInfo.systemUptime, 0))
	}

	init(date: Date) {
		self = .now.advanced(by: min(date.timeIntervalSinceNow, 0))
	}

	func advanced(by seconds: Double) -> TimerMoment {
		TimerMoment(instant: instant.advanced(by: .seconds(seconds)), date: date.addingTimeInterval(seconds))
	}

	func seconds(since earlier: TimerMoment) -> Double {
		let duration = earlier.instant.duration(to: instant).components
		return Double(duration.seconds) + Double(duration.attoseconds) / 1e18
	}
}
