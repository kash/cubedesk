import SwiftUI

struct ScrambleBlock: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		let arrangement = layout.isLandscape
			? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.m))
			: AnyLayout(HStackLayout(spacing: Spacing.m))
		arrangement {
			ScrambleMoves(model: model, columns: layout.scrambleColumns)
				.frame(maxWidth: .infinity, maxHeight: .infinity)
				.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: {
					model.touches.scrambleRegion = $0
				}
			if layout.showsDrawingBesideScramble {
				ScramblePuzzle(model: model)
					.frame(width: layout.drawingSize, height: layout.drawingSize)
					.frame(maxWidth: layout.isLandscape ? .infinity : nil, alignment: .leading)
			}
		}
		.overlay(alignment: .bottom) {
			if model.showsScrambleActions {
				ScrambleActions(model: model)
					.offset(y: ControlHeight.compact - 4)
					.transition(.scale(scale: 0.9, anchor: .top).combined(with: .opacity))
			}
		}
		.zIndex(1)
	}
}
