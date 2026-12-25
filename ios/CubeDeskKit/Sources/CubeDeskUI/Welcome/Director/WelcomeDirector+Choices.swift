import CubeDeskCore
import CubeDeskPuzzles
import SwiftUI

extension WelcomeDirector {
	static let cubeEvents = ["222", "333", "444", "555", "666", "777"].compactMap(EventType.builtIn(id:))
	static let otherEvents = ["333oh", "333bl", "pyram", "minx", "skewb", "sq1", "clock", "222oh", "333mirror", "other"]
		.compactMap(EventType.builtIn(id:))

	static func cubeSize(for event: EventType) -> Int? {
		guard let digit = event.scramble.first?.wholeNumberValue, (2...7).contains(digit) else { return nil }
		return digit
	}

	var showsCube: Bool { Self.cubeSize(for: event) != nil }

	func askForEvent() {
		guard beat == .solved else { return }
		script?.cancel()
		show(.choosing)
		stage.aim(.resting)
		if !reduceMotion {
			script = Task {
				guard await pause(GoldFlood.gatherTime) else { return }
				stage.bump(2.4)
			}
		}
	}

	func choose(_ event: EventType) {
		guard event != self.event else { return }
		withAnimation(Motion.snappy) { self.event = event }
		haptics.select()
		guard let size = Self.cubeSize(for: event), size != stage.size else { return }
		changeCube { [self] in stage.setSize(size, animated: !reduceMotion) }
		sounds.turn(volume: 0.35, pitch: 1.12 - 0.05 * Float(size - 2))
	}

	func confirmEvent() {
		accountReturn = .account(.options)
		show(.account(.options))
		stage.aim(CubeAngle(yawDegrees: -45, pitchDegrees: 24), extraTurns: reduceMotion ? 0 : 1, response: 1.4)
	}
}
