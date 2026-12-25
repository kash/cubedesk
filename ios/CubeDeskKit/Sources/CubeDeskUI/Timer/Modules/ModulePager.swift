import CubeDeskCore
import SwiftUI

struct ModulePager: View {
	private enum Page: Hashable {
		case device
		case module(DeviceSettings.TimerModule)
	}

	let model: TimerModel
	let showsDevice: Bool
	@AppStorage("timerModule") private var savedModule = DeviceSettings.TimerModule.scramble.rawValue
	@State private var selection: Page?

	var body: some View {
		VStack(spacing: Spacing.s) {
			ScrollView(.horizontal) {
				LazyHStack(spacing: 0) {
					ForEach(pages, id: \.self) { page in
						content(page)
							.containerRelativeFrame(.horizontal)
							.scrollTransition(.interactive, axis: .horizontal) { page, phase in
								page.opacity(phase.isIdentity ? 1 : 0.35)
							}
					}
				}
				.scrollTargetLayout()
			}
			.scrollTargetBehavior(.paging)
			.scrollPosition(id: $selection)
			.scrollIndicators(.hidden)
			.scrollDisabled(!model.showsChrome)
			PageDots(count: pages.count, index: pages.firstIndex(of: current) ?? 0) { index in
				withAnimation(Motion.snappy) { selection = pages[index] }
			}
			.fadesWhileTiming(model)
		}
		.onAppear { selection = current }
		.onChange(of: showsDevice) { selection = showsDevice ? .device : savedPage }
		.onChange(of: selection) { remember() }
	}

	@ViewBuilder
	private func content(_ page: Page) -> some View {
		switch page {
		case .device: DevicePanel(model: model)
		case .module(let module): ModulePage(model: model, module: module).fadesWhileTiming(model)
		}
	}

	private var pages: [Page] {
		var seen: Set<DeviceSettings.TimerModule> = [.none]
		let modules = model.settings.device.timerModules.filter { seen.insert($0).inserted }.map(Page.module)
		return showsDevice ? [.device] + modules : modules
	}

	private var savedPage: Page? {
		DeviceSettings.TimerModule(rawValue: savedModule).map(Page.module)
	}

	private var current: Page {
		let page = selection ?? (showsDevice ? .device : savedPage)
		return page.flatMap { pages.contains($0) ? $0 : nil } ?? pages.first ?? .module(.scramble)
	}

	private func remember() {
		guard case .module(let module) = selection, module.rawValue != savedModule else { return }
		savedModule = module.rawValue
		Haptics.shared.select()
	}
}
