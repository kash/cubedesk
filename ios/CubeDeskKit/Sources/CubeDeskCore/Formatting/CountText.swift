import Foundation

public enum CountText {
	public static func number(_ count: Int) -> String {
		count.formatted()
	}

	public static func solves(_ count: Int) -> String {
		"\(number(count)) \(count == 1 ? "solve" : "solves")"
	}

	public static func days(_ count: Int) -> String {
		"\(number(count)) \(count == 1 ? "day" : "days")"
	}
}
