import CubeDeskCore
import SwiftUI

struct ModulePanel: View {
	let model: TimerModel
	let contentHeight: CGFloat
	@AppStorage("timerPanelIsOpen") private var isOpen = false
	@State private var drag: CGFloat = 0
	@Environment(\.accessibilityReduceMotion) private var reduceMotion

	var body: some View {
		VStack(spacing: Spacing.s) {
			if isOpen {
				HStack {
					ModulePicker(model: model)
					Spacer()
					chevron("Hide panel", "chevron.down")
				}
				.padding(.leading, Spacing.margin)
				.padding(.trailing, Spacing.margin - 10)
				.background { Color.clear.contentShape(.rect).gesture(pull).accessibilityHidden(true) }
				ModuleBox(model: model)
					.frame(height: max(contentHeight - drag, 60))
					.padding(.horizontal, Spacing.margin)
					.transition(.opacity)
			} else {
				chevron("Show panel", "chevron.up")
					.frame(maxWidth: .infinity)
					.background { Color.clear.contentShape(.rect).gesture(pull).accessibilityHidden(true) }
			}
		}
		.padding(.bottom, Spacing.s)
	}

	private func chevron(_ title: String, _ symbol: String) -> some View {
		Button { setOpen(!isOpen) } label: {
			Image(systemName: symbol)
				.font(.system(size: 15, weight: .medium))
				.foregroundStyle(Palette.secondaryText)
				.frame(width: ControlHeight.compact, height: ControlHeight.compact)
				.contentShape(.rect.inset(by: -8))
		}
		.buttonStyle(PressFadeStyle())
		.simultaneousGesture(pull)
		.accessibilityLabel(title)
	}

	private var pull: some Gesture {
		DragGesture(minimumDistance: 6)
			.onChanged { value in
				if isOpen {
					drag = max(value.translation.height, -24)
				} else if value.translation.height < -28 {
					setOpen(true)
				}
			}
			.onEnded { value in
				guard isOpen else { return }
				let isClosing = value.predictedEndTranslation.height > contentHeight * 0.45
				withAnimation(motion) {
					drag = 0
					if isClosing { isOpen = false }
				}
			}
	}

	private var motion: Animation { reduceMotion ? Motion.fade : Motion.snappy }

	private func setOpen(_ open: Bool) {
		guard open != isOpen else { return }
		Haptics.shared.select()
		withAnimation(motion) { isOpen = open }
	}
}

struct ModuleColumn: View {
	let model: TimerModel

	var body: some View {
		VStack(alignment: .leading, spacing: Spacing.s) {
			ModulePicker(model: model)
			ModuleBox(model: model)
		}
	}
}

struct ModuleBox: View {
	let model: TimerModel
	@AppStorage("timerModule") private var module = DeviceSettings.TimerModule.history

	var body: some View {
		ModulePage(model: model, module: module)
			.id(module)
			.transition(.opacity)
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.panel()
			.clipShape(.rect(cornerRadius: Radius.card, style: .continuous))
	}
}

struct ModulePicker: View {
	let model: TimerModel
	@AppStorage("timerModule") private var module = DeviceSettings.TimerModule.history

	var body: some View {
		Menu {
			Picker("Show", selection: $module.animation(Motion.fade)) {
				ForEach(DeviceSettings.TimerModule.defaults, id: \.self) { Text($0.title).tag($0) }
			}
			if module == .stats {
				Button("Customize stats", systemImage: "slider.horizontal.3") { model.sheet = .customizeStats }
			}
		} label: {
			PickerLabel(module.title)
		}
		.buttonStyle(.outline)
		.accessibilityLabel("Panel, \(module.title)")
	}
}

extension DeviceSettings.TimerModule {
	var title: String {
		switch self {
		case .history: "Solves"
		case .stats: "Stats"
		case .scramble: "Scramble"
		case .lastSolve: "Last solve"
		case .timeDistribution: "Time distribution"
		case .consistency: "Solves per day"
		case .solveGraph: "Time graph"
		case .none: "Nothing"
		}
	}
}
