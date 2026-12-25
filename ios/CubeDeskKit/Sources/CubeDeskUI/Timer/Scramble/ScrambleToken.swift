import SwiftUI

struct ScrambleToken: Hashable {
	enum Emphasis: Hashable {
		case normal, done, next, half, wrong
	}

	let text: String
	var emphasis = Emphasis.normal

	var color: Color {
		switch emphasis {
		case .normal: Palette.text
		case .next: Palette.green
		case .done: Palette.white.opacity(0.2)
		case .half: Palette.orange
		case .wrong: Palette.red
		}
	}

	static func tokens(_ scramble: String) -> [ScrambleToken] {
		scramble.split(separator: " ").map { ScrambleToken(text: display($0)) }
	}

	static func display(_ move: some StringProtocol) -> String {
		String(move).replacing("'", with: "\u{2019}")
	}

	static func speech(_ scramble: String) -> String {
		scramble.split(separator: " ")
			.map { $0.replacing("'", with: " prime").replacing("2", with: " 2") }
			.joined(separator: ", ")
	}
}
