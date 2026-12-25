import CubeDeskCore
import CubeDeskSmartCube
import SwiftUI

struct ScrambleArea: View {
	let model: TimerModel
	let layout: TimerLayout

	var body: some View {
		if layout.tucksScrambleActions {
			scramble
				.padding(.horizontal, Spacing.xl)
				.overlay(alignment: model.showsScrambleActions ? .bottom : .bottomTrailing) {
					if !model.settings.focusMode { footer }
				}
				.padding(.bottom, Spacing.s)
		} else {
			VStack(spacing: 0) {
				scramble
				if model.settings.focusMode {
					Color.clear.frame(height: Spacing.xl)
				} else {
					footer.padding(.bottom, layout.isLandscape ? 0 : Spacing.m)
				}
			}
		}
	}

	private var scramble: some View {
		content
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: {
				model.touches.scrambleRegion = $0
			}
	}

	@ViewBuilder
	private var content: some View {
		if model.input == .smartCube, model.cube.isConnected {
			SmartScramble(model: model)
		} else {
			ScrambleText(model: model)
		}
	}

	private var footer: some View {
		ZStack {
			if model.showsScrambleActions {
				ScrambleActions(model: model)
					.transition(.scale(scale: 0.9).combined(with: .opacity))
			} else {
				Button {
					withAnimation(Motion.snappy) { model.showsScrambleActions = true }
				} label: {
					Image(systemName: model.scramble.isLocked ? "lock.fill" : "ellipsis")
						.font(.footnote.weight(.semibold))
						.foregroundStyle(model.scramble.isLocked ? Palette.secondaryText : Palette.tertiaryText)
						.frame(width: layout.tucksScrambleActions ? 30 : 60, height: 30)
						.contentShape(.rect.inset(by: -7))
				}
				.buttonStyle(.plain)
				.accessibilityLabel(model.scramble.isLocked ? "Scramble actions, locked" : "Scramble actions")
				.transition(.opacity)
			}
		}
		.dynamicTypeSize(...DynamicTypeSize.xxLarge)
		.frame(height: 30)
		.zIndex(1)
	}
}
