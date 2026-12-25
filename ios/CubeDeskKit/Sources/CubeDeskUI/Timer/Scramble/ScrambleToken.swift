import SwiftUI

struct ScrambleToken: Hashable {
	enum Emphasis: Hashable {
		case normal, done, half, wrong
	}

	let text: String
	var emphasis = Emphasis.normal

	var color: Color {
		switch emphasis {
		case .normal: Palette.text
		case .done: Palette.green
		case .half: Palette.orange
		case .wrong: Palette.red
		}
	}

	static func tokens(_ scramble: String) -> [ScrambleToken] {
		scramble.split(separator: " ").map { ScrambleToken(text: String($0)) }
	}

	static func speech(_ scramble: String) -> String {
		scramble.split(separator: " ")
			.map { $0.replacing("'", with: " prime").replacing("2", with: " 2") }
			.joined(separator: ", ")
	}
}
