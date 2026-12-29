struct SmartCubeOrientation: Equatable, Sendable {
	var x: Double
	var y: Double
	var z: Double
	var w: Double

	var normalized: SmartCubeOrientation {
		let length = (w * w + x * x + y * y + z * z).squareRoot()
		guard length > 0 else { return self }
		return SmartCubeOrientation(x: x / length, y: y / length, z: z / length, w: w / length)
	}
}
