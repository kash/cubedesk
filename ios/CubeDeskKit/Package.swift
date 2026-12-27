// swift-tools-version: 6.0
import PackageDescription

let package = Package(
	name: "CubeDeskKit",
	platforms: [.iOS(.v18)],
	products: [
		.library(name: "CubeDeskUI", targets: ["CubeDeskUI"]),
	],
	targets: [
		.target(name: "CubeDeskCore"),
		.target(
			name: "CubeDeskPuzzles",
			dependencies: ["CubeDeskCore"],
			swiftSettings: [.unsafeFlags(["-O"], .when(configuration: .debug))]
		),
		.target(name: "CubeDeskSmartCube", dependencies: ["CubeDeskCore", "CubeDeskPuzzles"]),
		.target(name: "CubeDeskData", dependencies: ["CubeDeskCore"]),
		.target(
			name: "CubeDeskUI",
			dependencies: ["CubeDeskCore", "CubeDeskPuzzles", "CubeDeskSmartCube", "CubeDeskData"],
			resources: [.process("Resources")]
		),
		.testTarget(
			name: "PuzzleTests",
			dependencies: ["CubeDeskCore", "CubeDeskPuzzles"],
			resources: [.process("Fixtures")]
		),
		.testTarget(
			name: "SmartCubeTests",
			dependencies: ["CubeDeskSmartCube", "CubeDeskPuzzles"],
			resources: [.process("Fixtures")]
		),
		.testTarget(
			name: "DataTests",
			dependencies: ["CubeDeskCore", "CubeDeskData"],
			resources: [.process("Fixtures")]
		),
	]
)
