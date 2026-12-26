import SwiftUI

struct TimePlace: Equatable {
	let frame: CGRect
	let size: CGFloat
	let font: TimerFont
	let text: String
}

struct TimePlaceKey: PreferenceKey {
	static let defaultValue: TimePlace? = nil

	static func reduce(value: inout TimePlace?, nextValue: () -> TimePlace?) {
		value = value ?? nextValue()
	}
}

extension EnvironmentValues {
	@Entry var isTimerCovered = false
}
