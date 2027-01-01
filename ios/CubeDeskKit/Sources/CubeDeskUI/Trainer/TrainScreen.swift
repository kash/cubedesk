import CubeDeskData
import SwiftUI

struct TrainScreen: View {
	let timer: TimerModel
	@State private var showsAlgorithms = false
	@State private var path: [AlgorithmPage] = []
	@State private var practice: PracticeSession?
	@Environment(AppModel.self) private var model
	@Environment(\.accessibilityReduceMotion) private var reduceMotion
	@Namespace private var indicator

	var body: some View {
		VStack(spacing: 0) {
			ZStack {
				if !showsAlgorithms {
					NavigationStack {
						Backdrop().navigationTitle("Train")
					}
				}
				if showsAlgorithms || !path.isEmpty {
					NavigationStack(path: $path) {
						AlgorithmsHome(create: created)
							.navigationDestination(for: AlgorithmPage.self) { page in
								switch page {
								case .set(let set):
									AlgorithmSetScreen(set: set, create: created, practice: start) { path.append(.study($0)) }
										.accessibilityHidden(!showsAlgorithms)
								case .study(let id):
									TrainerStudy(id: id, practice: start)
										.accessibilityHidden(!showsAlgorithms)
								}
							}
					}
					.opacity(showsAlgorithms ? 1 : 0)
					.allowsHitTesting(showsAlgorithms)
					.accessibilityHidden(!showsAlgorithms)
				}
			}
			HStack(spacing: 0) {
				sectionButton("Train", algorithms: false)
				sectionButton("Algorithms", algorithms: true)
			}
			.animation(reduceMotion ? nil : Motion.snappy, value: showsAlgorithms)
			.accessibilityElement(children: .contain)
			.accessibilityLabel("Train section")
			.frame(maxWidth: .infinity)
			.background {
				let fadeHeight = Spacing.m
				VStack(spacing: 0) {
					LinearGradient(colors: [.clear, Palette.canvas], startPoint: .top, endPoint: .bottom)
						.frame(height: fadeHeight)
					Palette.canvas
				}
				.padding(.top, -fadeHeight)
				.ignoresSafeArea(edges: .bottom)
				.allowsHitTesting(false)
			}
		}
		.sensoryFeedback(.selection, trigger: showsAlgorithms)
		.fullScreenCover(item: $practice) { PracticeScreen(session: $0, timer: timer) }
		.task(id: showsAlgorithms) {
			if showsAlgorithms { await model.environment.trainer.load() }
		}
	}

	private func sectionButton(_ title: String, algorithms: Bool) -> some View {
		let selected = showsAlgorithms == algorithms
		return Button { showsAlgorithms = algorithms } label: {
			Text(title)
				.font(.body.weight(selected ? .semibold : .medium))
				.foregroundStyle(selected ? Color.white : Palette.secondaryText)
				.padding(.bottom, 7)
				.overlay(alignment: .bottom) {
					if selected {
						Capsule()
							.fill(.white)
							.frame(width: Spacing.xl, height: 3)
							.matchedGeometryEffect(id: "section", in: indicator)
					}
				}
				.padding(.horizontal, Spacing.l)
				.frame(minHeight: ControlHeight.compact)
				.contentShape(.rect)
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityAddTraits(selected ? .isSelected : [])
	}

	private func created(_ id: String) {
		guard let item = model.environment.trainer.caseByID(id) else { return }
		path = [.set(item.set), .study(id)]
	}

	private func start(_ cases: [TrainerCase]) {
		practice = PracticeSession(cases: cases.filter { !$0.setups.isEmpty }, timer: timer)
	}
}

enum AlgorithmPage: Hashable {
	case set(TrainerSet)
	case study(String)
}
