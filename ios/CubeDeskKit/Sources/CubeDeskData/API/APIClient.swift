import Foundation

public struct APIClient: Sendable {
	public typealias Transport = @Sendable (URLRequest) async throws -> (Data, HTTPURLResponse)

	public static let productionURL = URL(string: "https://www.cubedesk.io")!

	public static var defaultURL: URL {
		#if DEBUG
			if let override = ProcessInfo.processInfo.environment["CUBEDESK_API_URL"],
				let url = URL(string: override)
			{
				return url
			}
		#endif
		return productionURL
	}

	let baseURL: URL
	let token: String?
	private let transport: Transport

	public init(
		baseURL: URL = APIClient.defaultURL,
		token: String? = nil,
		transport: @escaping Transport = APIClient.liveTransport
	) {
		self.baseURL = baseURL
		self.token = token
		self.transport = transport
	}

	func authorized(with token: String?) -> APIClient {
		APIClient(baseURL: baseURL, token: token, transport: transport)
	}

	func query<Output: Decodable>(_ path: String, as type: Output.Type = Output.self) async throws -> Output {
		try decode(try await queryData(path))
	}

	func query<Output: Decodable>(
		_ path: String,
		_ input: some Encodable & Sendable,
		as type: Output.Type = Output.self
	) async throws -> Output {
		let json = String(decoding: try JSONEncoder().encode(input), as: UTF8.self)
		return try decode(try await queryData(path, input: json))
	}

	func queryData(_ path: String, input: String? = nil, timeout: TimeInterval = 60) async throws -> Data {
		var url = endpoint(path)
		if let input {
			var allowed = CharacterSet.alphanumerics
			allowed.insert(charactersIn: "-._~")
			let encoded = input.addingPercentEncoding(withAllowedCharacters: allowed) ?? ""
			url.append(percentEncodedQuery: "input=\(encoded)")
		}
		var request = URLRequest(url: url)
		request.timeoutInterval = timeout
		return try await send(request).0
	}

	func mutate<Output: Decodable>(
		_ path: String,
		_ input: some Encodable & Sendable,
		as type: Output.Type = Output.self
	) async throws -> Output {
		try decode(try await sendMutation(path, input).0)
	}

	func mutate(_ path: String, _ input: some Encodable & Sendable) async throws {
		_ = try await sendMutation(path, input)
	}

	func mutate(_ path: String) async throws {
		_ = try await sendMutation(path, [String: String]())
	}

	func authenticate(_ path: String, _ input: some Encodable & Sendable) async throws -> Authentication {
		let (data, response) = try await sendMutation(path, input)
		let user: RemoteID = try decode(data)
		let headers = response.allHeaderFields.reduce(into: [String: String]()) { headers, field in
			if let name = field.key as? String, let value = field.value as? String {
				headers[name] = value
			}
		}
		let cookies = HTTPCookie.cookies(withResponseHeaderFields: headers, for: baseURL)
		guard let token = cookies.first(where: { $0.name == "session" })?.value, !token.isEmpty else {
			throw APIError.unavailable(status: response.statusCode)
		}
		return Authentication(userID: user.id, token: token)
	}

	func download(_ url: URL) async throws -> Data {
		let (data, response) = try await perform(URLRequest(url: url))
		guard response.statusCode == 200 else { throw APIError.unavailable(status: response.statusCode) }
		return data
	}

	private func endpoint(_ path: String) -> URL {
		baseURL.appending(path: "trpc").appending(path: path)
	}

	private func sendMutation(
		_ path: String,
		_ input: some Encodable & Sendable
	) async throws -> (Data, HTTPURLResponse) {
		var request = URLRequest(url: endpoint(path))
		request.httpMethod = "POST"
		request.httpBody = try JSONEncoder().encode(input)
		request.setValue("application/json", forHTTPHeaderField: "Content-Type")
		return try await send(request)
	}

	private func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
		var request = request
		if let token {
			request.setValue("session=\(token)", forHTTPHeaderField: "Cookie")
		}
		let (data, response) = try await perform(request)
		guard response.statusCode == 200 else {
			throw APIError(status: response.statusCode, body: data)
		}
		return (data, response)
	}

	private func perform(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
		do {
			return try await transport(request)
		} catch let error as URLError {
			if error.code == .cancelled { throw CancellationError() }
			throw APIError(error)
		}
	}

	private func decode<Output: Decodable>(_ data: Data) throws -> Output {
		do {
			return try JSONDecoder().decode(SuccessResponse<Output>.self, from: data).result.data
		} catch {
			throw APIError.unavailable(status: 200)
		}
	}
}

extension APIClient {
	private static let session: URLSession = {
		let configuration = URLSessionConfiguration.ephemeral
		configuration.httpShouldSetCookies = false
		configuration.httpCookieAcceptPolicy = .never
		configuration.httpCookieStorage = nil
		configuration.urlCache = nil
		configuration.httpAdditionalHeaders = ["User-Agent": userAgent]
		return URLSession(configuration: configuration, delegate: RedirectRefusal(), delegateQueue: nil)
	}()

	private static var userAgent: String {
		let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
		return "CubeDesk-iOS/\(version ?? "1.0")"
	}

	public static let liveTransport: Transport = { request in
		let (data, response) = try await session.data(for: request)
		guard let response = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
		return (data, response)
	}
}

private final class RedirectRefusal: NSObject, URLSessionTaskDelegate {
	func urlSession(
		_ session: URLSession,
		task: URLSessionTask,
		willPerformHTTPRedirection response: HTTPURLResponse,
		newRequest request: URLRequest
	) async -> URLRequest? {
		nil
	}
}

struct Authentication: Sendable {
	let userID: String
	let token: String
}

struct SuccessResponse<Output: Decodable>: Decodable {
	struct Result: Decodable {
		let data: Output
	}

	let result: Result
}

extension URL {
	fileprivate mutating func append(percentEncodedQuery query: String) {
		var components = URLComponents(url: self, resolvingAgainstBaseURL: false)
		components?.percentEncodedQuery = query
		if let url = components?.url { self = url }
	}
}
