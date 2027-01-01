import CubeDeskCore
import CubeDeskData
import SwiftUI

struct AlgorithmsHome: View {
	let create: (String) -> Void
	@Environment(AppModel.self) private var model
	@State private var isCreating = false

	private var store: TrainerStore { model.environment.trainer }

	var body: some View {
		let catalog = TrainerCatalog(store.cases)
		let standard = catalog.sets.filter { $0.name != "Custom" }
		let events = standard.map(\.event).reduce(into: [EventType]()) { events, event in
			if events.last != event { events.append(event) }
		}
		ScrollView {
			LazyVStack(alignment: .leading, spacing: Spacing.xl) {
				if let message = store.errorMessage {
					HStack {
						Text(message).font(.footnote).foregroundStyle(Palette.secondaryText)
						Spacer()
						Button("Retry") { Task { await store.refresh() } }.buttonStyle(.outline)
					}
				}
				if catalog.sets.isEmpty && store.isLoading {
					ProgressView("Loading algorithms…").frame(maxWidth: .infinity)
				} else {
					ForEach(events) { event in
						section(event.name, sets: standard.filter { $0.eventType == event.id }, catalog: catalog)
					}
					section("Custom", sets: catalog.sets.filter { $0.name == "Custom" }, catalog: catalog)
				}
			}
			.padding(.horizontal, Spacing.margin)
			.padding(.top, Spacing.s)
			.padding(.bottom, Spacing.xl)
		}
		.background { Backdrop() }
		.navigationTitle("Algorithms")
		.toolbar {
			ToolbarItem(placement: .topBarTrailing) {
				Button("New case", systemImage: "plus") { isCreating = true }
			}
		}
		.refreshable { await store.refresh() }
		.sheet(isPresented: $isCreating) {
			TrainerEditor(eventType: "333", onSave: create)
		}
	}

	private func section(_ title: String, sets: [TrainerSet], catalog: TrainerCatalog) -> some View {
		VStack(alignment: .leading, spacing: Spacing.m) {
			Text(title).font(.title2.bold()).accessibilityAddTraits(.isHeader)
			LazyVGrid(columns: [GridItem(.adaptive(minimum: 320), spacing: Spacing.m)], spacing: Spacing.m) {
				ForEach(sets) { set in
					let cases = catalog.bySet[set] ?? []
					NavigationLink(value: AlgorithmPage.set(set)) {
						card(set, cases: cases)
					}
					.buttonStyle(PressFadeStyle())
					.accessibilityLabel(set.title)
					.accessibilityValue("\(cases.count) cases, \(cases.count { $0.learningState == .learned }) learned")
				}
				if title == "Custom" {
					Button { isCreating = true } label: {
						Label("Create custom case", systemImage: "plus")
							.font(.headline)
							.frame(maxWidth: .infinity, minHeight: 76)
							.overlay {
								RoundedRectangle(cornerRadius: Radius.card)
									.strokeBorder(Palette.border, style: StrokeStyle(lineWidth: 1, dash: [5, 4]))
							}
							.contentShape(.rect)
					}
					.buttonStyle(PressFadeStyle())
				}
			}
		}
	}

	private func card(_ set: TrainerSet, cases: [TrainerCase]) -> some View {
		HStack(spacing: Spacing.l) {
			if let cover = cases.min(by: TrainerCase.precedes) {
				TrainerDiagram(algorithm: cover).frame(width: 72, height: 72)
			}
			VStack(alignment: .leading, spacing: Spacing.xs) {
				HStack {
					Text(set.name == "Custom" ? set.title : set.name).font(.title3.weight(.semibold))
					Spacer()
					Text(cases.count == 1 ? "1 case" : "\(cases.count) cases")
						.font(.caption).foregroundStyle(Palette.secondaryText)
					Image(systemName: "chevron.right").font(.caption.bold()).foregroundStyle(Palette.tertiaryText)
				}
				if let summary = set.summary {
					Text(summary).font(.subheadline).foregroundStyle(Palette.secondaryText)
						.fixedSize(horizontal: false, vertical: true)
				}
				AlgorithmProgress(cases: cases).padding(.top, Spacing.s)
			}
		}
		.foregroundStyle(Palette.text)
		.multilineTextAlignment(.leading)
		.padding(Spacing.l)
		.panel()
		.contentShape(.rect(cornerRadius: Radius.card))
	}
}

struct AlgorithmProgress: View {
	let cases: [TrainerCase]
	var showPercent = true

	var body: some View {
		let learned = cases.count { $0.learningState == .learned }
		let notLearned = cases.count { $0.learningState == .notLearned }
		let total = CGFloat(max(1, cases.count))
		VStack(spacing: 6) {
			HStack(spacing: 3) {
				Text("\(learned)").fontWeight(.semibold).foregroundStyle(Palette.text)
				Text("/ \(cases.count) learned")
				Spacer(minLength: 0)
				if showPercent { Text("\(Int((100 * CGFloat(learned) / total).rounded()))%") }
			}
			.font(.caption.monospacedDigit())
			.foregroundStyle(Palette.secondaryText)
			GeometryReader { proxy in
				HStack(spacing: 0) {
					Palette.chart.frame(width: proxy.size.width * CGFloat(learned) / total)
					Palette.yellow.frame(width: proxy.size.width * CGFloat(notLearned) / total)
				}
			}
			.frame(height: 5)
			.background(Palette.raised)
			.clipShape(.capsule)
		}
		.accessibilityElement(children: .ignore)
		.accessibilityLabel("\(learned) of \(cases.count) learned, \(notLearned) not learned")
	}
}
