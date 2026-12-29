enum FtoScrambler {
	private static let axes = [["U", "D"], ["F", "B"], ["L", "BR"], ["R", "BL"]]
	private static let faces = axes.enumerated().flatMap { axis, names in
		names.map { (axis: axis, name: $0) }
	}

	static func generate(using random: inout some RandomNumberGenerator) -> String {
		var moves: [String] = []
		var lastAxis: Int?
		var blocked: [String] = []
		while moves.count < 30 {
			let candidates = faces.filter { !blocked.contains($0.name) }
			let face = candidates[random.int(candidates.count)]
			if face.axis != lastAxis {
				lastAxis = face.axis
				blocked.removeAll(keepingCapacity: true)
			}
			blocked.append(face.name)
			moves.append(face.name + (random.int(2) == 0 ? "" : "'"))
		}
		return moves.joined(separator: " ")
	}
}
