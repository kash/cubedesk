import CubeDeskPuzzles
import SwiftUI
import simd

struct ScrambleCube: View {
	let scramble: String
	let size: Int
	let orbit: CubeOrbit

	var body: some View {
		CubeFaces(colors: colors, size: size, orbit: orbit)
			.aspectRatio(1, contentMode: .fit)
			.contentShape(Circle().scale(0.9))
			.modifier(CubeGrip(orbit: orbit))
			.accessibilityElement()
			.accessibilityLabel("Scrambled cube")
	}

	private var colors: [CubeFace] {
		let turns = LayerTurn.sequence(scramble, size: size).map { ($0, $0.rotation) }
		var result = Array(repeating: CubeFace.up, count: 6 * size * size)
		for face in CubeFace.allCases {
			for row in 0..<size {
				for column in 0..<size {
					var position = size &* face.normal &+ (2 * column - size + 1) &* face.columnDirection
						&+ (2 * row - size + 1) &* face.rowDirection
					for (turn, rotation) in turns {
						let layer = (position[turn.axis.rawValue] + size - 1) / 2
						if turn.layers.contains(layer) {
							let moved = rotation.act(SIMD3<Float>(position)).rounded(.toNearestOrAwayFromZero)
							position = SIMD3<Int>(moved)
						}
					}
					guard let side = CubeFace.allCases.first(where: {
						(position &* $0.normal).wrappedSum() == size
					}) else { continue }
					let y = ((position &* side.rowDirection).wrappedSum() + size - 1) / 2
					let x = ((position &* side.columnDirection).wrappedSum() + size - 1) / 2
					result[(side.rawValue * size + y) * size + x] = face
				}
			}
		}
		return result
	}
}

struct CubeFaces: View {
	let colors: [CubeFace]
	let size: Int
	let orbit: CubeOrbit
	@State private var clock: FrameClock?

	var body: some View {
		let angle = CubeAngle.resting
		let pose = orbit.rotation * CubeAngle.rotation(yaw: angle.yaw, pitch: angle.pitch)
		Canvas(rendersAsynchronously: true) { context, bounds in
			guard colors.count == 6 * size * size else { return }
			let scale = Float(min(bounds.width, bounds.height) / CubeStage.extentPerEdge)
			context.translateBy(x: bounds.width / 2, y: bounds.height / 2)
			for side in CubeFace.allCases {
				let normal = pose.act(SIMD3<Float>(side.normal))
				guard normal.z * CubeStage.cameraDistance > 1.5 else { continue }
				let right = pose.act(SIMD3<Float>(side.columnDirection))
				let down = pose.act(SIMD3<Float>(side.rowDirection))
				func project(_ x: Float, _ y: Float) -> CGPoint {
					let position = normal * 0.5 + right * (x / Float(size) - 0.5) + down * (y / Float(size) - 0.5)
					let factor = scale / (1 - position.z * 3 / CubeStage.cameraDistance)
					return CGPoint(x: CGFloat(position.x * factor), y: CGFloat(-position.y * factor))
				}
				let edge = Float(size)
				var body = Path()
				body.addLines([project(0, 0), project(edge, 0), project(edge, edge), project(0, edge)])
				body.closeSubpath()
				context.fill(body, with: .color(Color(white: Double(0.09 + 0.08 * normal.y))))
				let light = 0.88 + 0.16 * normal.y - 0.02 * normal.x
				for row in 0..<size {
					for column in 0..<size {
						let face = colors[(side.rawValue * size + row) * size + column]
						let color = CubePalette.components(CubePalette.standard[face]) * light + max(0, light - 0.91)
						let shade = Color(red: Double(color.x), green: Double(color.y), blue: Double(color.z))
						let inset = (1 - CubeletMesh.stickerSize) / 2
						let x = Float(column) + inset, y = Float(row) + inset
						let farX = x + CubeletMesh.stickerSize, farY = y + CubeletMesh.stickerSize
						let r = CubeletMesh.stickerRadius
						var sticker = Path()
						sticker.move(to: project(x + r, y))
						sticker.addLine(to: project(farX - r, y))
						sticker.addQuadCurve(to: project(farX, y + r), control: project(farX, y))
						sticker.addLine(to: project(farX, farY - r))
						sticker.addQuadCurve(to: project(farX - r, farY), control: project(farX, farY))
						sticker.addLine(to: project(x + r, farY))
						sticker.addQuadCurve(to: project(x, farY - r), control: project(x, farY))
						sticker.addLine(to: project(x, y + r))
						sticker.addQuadCurve(to: project(x + r, y), control: project(x, y))
						context.fill(sticker, with: .color(shade))
					}
				}
			}
		}
		.onChange(of: orbit.isMoving, initial: true) { _, moving in
			if moving {
				let clock = clock ?? FrameClock { [orbit] in orbit.advance(by: Float($0)) }
				self.clock = clock
				clock.start()
			} else {
				clock?.stop()
			}
		}
		.onDisappear { clock?.stop() }
	}
}
