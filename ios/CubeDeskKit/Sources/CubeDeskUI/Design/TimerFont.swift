import CoreText
import SwiftUI

public enum TimerFont: String, CaseIterable, Identifiable, Codable, Sendable {
	case robotoMono = "Roboto Mono"
	case firaSans = "Fira Sans"
	case firaMono = "Fira Mono"
	case kiwiMaru = "Kiwi Maru"
	case jetBrainsMono = "JetBrains Mono"
	case poppins = "Poppins"
	case montserrat = "Montserrat"
	case spaceMono = "Space Mono"
	case sanFrancisco = "San Francisco"

	public enum Weight: Sendable {
		case regular, medium
	}

	public init(family: String) {
		self = TimerFont(rawValue: family) ?? .robotoMono
	}

	public var id: String { rawValue }
	public var name: String { rawValue }

	public func font(size: CGFloat, weight: Weight = .regular, relativeTo style: Font.TextStyle? = nil) -> Font {
		Self.registerAll()
		guard let name = postScriptName(for: weight) else {
			let systemWeight: Font.Weight = weight == .medium ? .medium : .regular
			if style == nil { return .system(size: size, weight: systemWeight).monospacedDigit() }
			return .custom(".AppleSystemUIFont", size: size, relativeTo: style ?? .body)
				.weight(systemWeight)
				.monospacedDigit()
		}
		if let style { return .custom(name, size: size, relativeTo: style).monospacedDigit() }
		return .custom(name, fixedSize: size).monospacedDigit()
	}

	#if os(iOS)
	func uiFont(size: CGFloat, weight: Weight = .medium) -> UIFont {
		Self.registerAll()
		return postScriptName(for: weight).flatMap { UIFont(name: $0, size: size) }
			?? .monospacedDigitSystemFont(ofSize: size, weight: weight == .medium ? .medium : .regular)
	}
	#endif

	private func postScriptName(for weight: Weight) -> String? {
		switch self {
		case .sanFrancisco: nil
		case .spaceMono: "SpaceMono-Regular"
		default: rawValue.replacing(" ", with: "") + (weight == .medium ? "-Medium" : "-Regular")
		}
	}

	private static let registration: Void = {
		let names = allCases.flatMap { font in
			[font.postScriptName(for: .regular), font.postScriptName(for: .medium)].compactMap(\.self)
		}
		let urls = Set(names).compactMap { Bundle.module.url(forResource: $0, withExtension: "ttf") }
		CTFontManagerRegisterFontURLs(urls as CFArray, .process, true, nil)
	}()

	public static func registerAll() {
		registration
	}
}
