import CubeDeskPuzzles
import SwiftUI

struct TrainerStickerEditor: View {
	let eventType: String
	let solution: String
	@Binding var colors: [String]
	@Binding var threeD: Bool
	@State private var otherColors: [String] = []
	@State private var paint = "#FFFF49"

	private static let swatches = [
		("#FFFF49", "Yellow"), ("#FF8A06", "Orange"), ("#FF4343", "Red"), ("#43FF43", "Green"),
		("#246BFD", "Blue"), ("#FFFFFF", "White"), (TrainerDrawing.blank, "Gray"),
	]

	var body: some View {
		if let size = TrainerMoves.cubeSize(for: eventType) {
			let drawing = TrainerDrawing(size: size, colors: colors, threeD: threeD, solution: solution)
			VStack(spacing: Spacing.xl) {
				Picker("View", selection: viewMode) {
					Text("Top").tag(false)
					Text("3D").tag(true)
				}
				.pickerStyle(.segmented)
				canvas(drawing)
				VStack(spacing: Spacing.s) {
					swatches
					Text("Choose a color, then tap or drag across stickers.")
						.font(.footnote)
						.foregroundStyle(Palette.secondaryText)
						.multilineTextAlignment(.center)
				}
				HStack(spacing: Spacing.xl) {
					Button("Use solution", systemImage: "arrow.counterclockwise") { colors = [] }
						.disabled(colors.isEmpty || TrainerPosition(size: size, solution: solution) == nil)
					Button("Clear", systemImage: "eraser") {
						colors = Array(repeating: TrainerDrawing.blank, count: drawing.colors.count)
					}
				}
				.buttonStyle(.quiet)
			}
			.frame(maxWidth: 380)
			.padding(Spacing.margin)
			.frame(maxWidth: .infinity)
		}
	}

	private var viewMode: Binding<Bool> {
		Binding(get: { threeD }, set: { newValue in
			guard newValue != threeD else { return }
			let previous = colors
			colors = otherColors
			otherColors = previous
			threeD = newValue
		})
	}

	private var swatches: some View {
		HStack(spacing: 0) {
			ForEach(Self.swatches, id: \.0) { hex, title in
				let selected = hex == paint
				Button {
					paint = hex
				} label: {
					Circle()
						.fill(TrainerDrawing.color(hex))
						.padding(4)
						.overlay { Circle().strokeBorder(selected ? Palette.text : .clear, lineWidth: 2) }
						.frame(maxWidth: 40, maxHeight: 40)
						.frame(maxWidth: .infinity, minHeight: ControlHeight.compact)
						.contentShape(.rect)
				}
				.buttonStyle(.plain)
				.accessibilityLabel(title)
				.accessibilityAddTraits(selected ? .isSelected : [])
			}
		}
		.sensoryFeedback(.selection, trigger: paint)
	}

	private func canvas(_ drawing: TrainerDrawing) -> some View {
		GeometryReader { proxy in
			drawing
				.contentShape(.rect)
				.gesture(DragGesture(minimumDistance: 0).onChanged { value in
					let side = proxy.size.width
					guard side > 0 else { return }
					let point = CGPoint(x: value.location.x / side, y: value.location.y / side)
					if let index = drawing.layout.tiles.firstIndex(where: { $0.path.contains(point) }) {
						applyPaint(at: index, to: drawing)
					}
				})
				.accessibilityRepresentation {
					ForEach(drawing.colors.indices, id: \.self) { index in
						let hex = drawing.colors[index]
						Button("Sticker \(index + 1)") { applyPaint(at: index, to: drawing) }
							.accessibilityValue(Self.swatches.first { $0.0 == hex }?.1 ?? hex)
					}
				}
		}
		.aspectRatio(1, contentMode: .fit)
		.frame(maxWidth: 320)
	}

	private func applyPaint(at index: Int, to drawing: TrainerDrawing) {
		var updated = colors.count == drawing.colors.count ? colors : drawing.colors
		guard updated[index] != paint else { return }
		updated[index] = paint
		colors = updated
		Haptics.shared.select()
	}
}
