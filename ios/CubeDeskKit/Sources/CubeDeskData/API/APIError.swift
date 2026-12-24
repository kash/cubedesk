import Foundation

public enum APIError: Error, Equatable, Sendable {
	case offline
	case interrupted
	case unavailable(status: Int)
	case unauthorized
	case banned
	case rejected(code: String, message: String)
	case serverFailure(message: String)

	public var isConnectionProblem: Bool {
		switch self {
		case .offline, .interrupted, .unavailable: true
		default: false
		}
	}
}

extension APIError: LocalizedError {
	public var errorDescription: String? {
		switch self {
		case .offline: "You're offline. Check your connection and try again."
		case .interrupted: "The connection was lost. Try again."
		case .unavailable: "CubeDesk can't be reached right now. Try again in a moment."
		case .unauthorized: "Your login has expired. Log in again."
		case .banned: "This account is banned."
		case .rejected(_, let message): message
		case .serverFailure: "Something went wrong on our side. Try again in a moment."
		}
	}
}

extension APIError {
	init(_ error: URLError) {
		switch error.code {
		case .notConnectedToInternet, .cannotFindHost, .cannotConnectToHost, .dnsLookupFailed,
			.dataNotAllowed, .internationalRoamingOff, .callIsActive, .secureConnectionFailed:
			self = .offline
		default:
			self = .interrupted
		}
	}

	init(status: Int, body: Data) {
		guard let failure = try? JSONDecoder().decode(FailureResponse.self, from: body) else {
			self = .unavailable(status: status)
			return
		}

		let code = failure.error.data.code
		let message = failure.error.readableMessage
		switch code {
		case "UNAUTHORIZED":
			self = .unauthorized
		case "FORBIDDEN" where message == "You are banned":
			self = .banned
		case "INTERNAL_SERVER_ERROR":
			self = .serverFailure(message: message)
		case "TIMEOUT", "TOO_MANY_REQUESTS", "CLIENT_CLOSED_REQUEST", "BAD_GATEWAY", "SERVICE_UNAVAILABLE",
			"GATEWAY_TIMEOUT":
			self = .unavailable(status: status)
		default:
			self = .rejected(code: code, message: message)
		}
	}
}

private struct FailureResponse: Decodable {
	struct Failure: Decodable {
		struct Details: Decodable {
			let code: String
		}

		struct ValidationIssue: Decodable {
			let message: String
		}

		let message: String
		let data: Details

		var readableMessage: String {
			let issues = try? JSONDecoder().decode([ValidationIssue].self, from: Data(message.utf8))
			return issues?.first?.message ?? message
		}
	}

	let error: Failure
}
