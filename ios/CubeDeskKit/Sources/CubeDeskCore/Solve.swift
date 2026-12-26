import Foundation

public struct Solve: Identifiable, Hashable, Sendable {
	struct Fields: Hashable, Sendable {
		var id: String
		var time: Double
		var rawTime: Double
		var eventType: String
		var scramble: String
		var sessionID: String?
		var startedAt: Date?
		var endedAt: Date?
		var createdAt: Date?
		var dnf: Bool
		var plusTwo: Bool
		var fromTimer: Bool
		var bulk: Bool
		var isSmartCube: Bool
		var trainerName: String?
		var trainingSessionID: String?
		var notes: String?
		var inspectionTime: Double?
		var smartDeviceID: String?
		var smartTurnCount: Int?
		var smartTurns: String?
	}

	final class Storage: Sendable {
		let fields: Fields

		init(_ fields: Fields) {
			self.fields = fields
		}
	}

	private var storage: Storage

	public init(
		id: String = UUID().uuidString.lowercased(),
		rawTime: Double,
		eventType: String,
		scramble: String,
		sessionID: String?,
		startedAt: Date?,
		endedAt: Date?,
		createdAt: Date? = nil,
		dnf: Bool = false,
		plusTwo: Bool = false,
		fromTimer: Bool = true,
		bulk: Bool = false,
		isSmartCube: Bool = false,
		trainerName: String? = nil,
		trainingSessionID: String? = nil,
		notes: String? = nil,
		inspectionTime: Double? = nil,
		smartDeviceID: String? = nil,
		smartTurnCount: Int? = nil,
		smartTurns: String? = nil
	) {
		storage = Storage(
			Fields(
				id: id,
				time: Solve.time(rawTime: rawTime, dnf: dnf, plusTwo: plusTwo),
				rawTime: rawTime,
				eventType: eventType,
				scramble: scramble,
				sessionID: sessionID,
				startedAt: startedAt,
				endedAt: endedAt,
				createdAt: createdAt,
				dnf: dnf,
				plusTwo: plusTwo,
				fromTimer: fromTimer,
				bulk: bulk,
				isSmartCube: isSmartCube,
				trainerName: trainerName,
				trainingSessionID: trainingSessionID,
				notes: notes,
				inspectionTime: inspectionTime,
				smartDeviceID: smartDeviceID,
				smartTurnCount: smartTurnCount,
				smartTurns: smartTurns
			)
		)
	}

	public static func == (lhs: Solve, rhs: Solve) -> Bool {
		lhs.storage === rhs.storage || lhs.storage.fields == rhs.storage.fields
	}

	public func hash(into hasher: inout Hasher) {
		hasher.combine(storage.fields.id)
	}

	public func isIdentical(to other: Solve) -> Bool {
		storage === other.storage
	}

	private mutating func set<Value>(_ field: WritableKeyPath<Fields, Value>, _ value: Value) {
		var fields = storage.fields
		fields[keyPath: field] = value
		storage = Storage(fields)
	}
}

extension Solve {
	public var id: String {
		get { storage.fields.id }
		set { set(\.id, newValue) }
	}

	public var time: Double {
		get { storage.fields.time }
		set { set(\.time, newValue) }
	}

	public var rawTime: Double {
		get { storage.fields.rawTime }
		set { set(\.rawTime, newValue) }
	}

	public var eventType: String {
		get { storage.fields.eventType }
		set { set(\.eventType, newValue) }
	}

	public var scramble: String {
		get { storage.fields.scramble }
		set { set(\.scramble, newValue) }
	}

	public var sessionID: String? {
		get { storage.fields.sessionID }
		set { set(\.sessionID, newValue) }
	}

	public var startedAt: Date? {
		get { storage.fields.startedAt }
		set { set(\.startedAt, newValue) }
	}

	public var endedAt: Date? {
		get { storage.fields.endedAt }
		set { set(\.endedAt, newValue) }
	}

	public var createdAt: Date? {
		get { storage.fields.createdAt }
		set { set(\.createdAt, newValue) }
	}

	public var dnf: Bool {
		get { storage.fields.dnf }
		set { set(\.dnf, newValue) }
	}

	public var plusTwo: Bool {
		get { storage.fields.plusTwo }
		set { set(\.plusTwo, newValue) }
	}

	public var fromTimer: Bool {
		get { storage.fields.fromTimer }
		set { set(\.fromTimer, newValue) }
	}

	public var bulk: Bool {
		get { storage.fields.bulk }
		set { set(\.bulk, newValue) }
	}

	public var isSmartCube: Bool {
		get { storage.fields.isSmartCube }
		set { set(\.isSmartCube, newValue) }
	}

	public var trainerName: String? {
		get { storage.fields.trainerName }
		set { set(\.trainerName, newValue) }
	}

	public var trainingSessionID: String? {
		get { storage.fields.trainingSessionID }
		set { set(\.trainingSessionID, newValue) }
	}

	public var notes: String? {
		get { storage.fields.notes }
		set { set(\.notes, newValue) }
	}

	public var inspectionTime: Double? {
		get { storage.fields.inspectionTime }
		set { set(\.inspectionTime, newValue) }
	}

	public var smartDeviceID: String? {
		get { storage.fields.smartDeviceID }
		set { set(\.smartDeviceID, newValue) }
	}

	public var smartTurnCount: Int? {
		get { storage.fields.smartTurnCount }
		set { set(\.smartTurnCount, newValue) }
	}

	public var smartTurns: String? {
		get { storage.fields.smartTurns }
		set { set(\.smartTurns, newValue) }
	}
}

extension Solve {
	public enum Penalty: String, Hashable, Sendable, Codable {
		case none, plusTwo, dnf
	}

	public var penalty: Penalty {
		get { dnf ? .dnf : plusTwo ? .plusTwo : .none }
		set {
			setFlags(dnf: newValue == .dnf, plusTwo: newValue == .plusTwo)
		}
	}

	public mutating func setFlags(dnf: Bool, plusTwo: Bool) {
		var fields = storage.fields
		fields.dnf = dnf
		fields.plusTwo = plusTwo
		fields.time = Solve.time(rawTime: fields.rawTime, dnf: dnf, plusTwo: plusTwo)
		storage = Storage(fields)
	}

	public static func time(rawTime: Double, dnf: Bool, plusTwo: Bool) -> Double {
		if dnf { return -1 }
		return plusTwo ? rawTime + 2 : rawTime
	}

	public static func isNewer(_ lhs: Solve, _ rhs: Solve) -> Bool {
		if lhs.storage === rhs.storage { return false }
		let left = lhs.storage.fields.startedAt?.timeIntervalSinceReferenceDate ?? -.infinity
		let right = rhs.storage.fields.startedAt?.timeIntervalSinceReferenceDate ?? -.infinity
		if left != right { return left > right }
		return lhs.storage.fields.id > rhs.storage.fields.id
	}
}
