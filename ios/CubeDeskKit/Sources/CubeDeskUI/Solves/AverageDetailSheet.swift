import CubeDeskCore
import SwiftUI

struct AverageDetailSheet: View {
	private enum Sheet: Identifiable {
		case solve(String), text

		var isSolve: Bool {
			if case .solve = self { return true }
			return false
		}

		var id: String {
			switch self {
			case .solve(let id): id
			case .text: "text"
			}
		}
	}

	private static let refreshLimit = 10_000
	private static let fewestGraphed = 12

	let title: String
	let time: Double
	let solves: [Solve]
	@Environment(AppModel.self) private var model
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@State private var summary: AverageSummary?
	@State private var sheet: Sheet?

	var body: some View {
		SheetPage(name) {
			ScrollView {
				Group {
					if verticalSizeClass == .compact {
						HStack(alignment: .top, spacing: Spacing.xl) {
							VStack(spacing: Spacing.xl) {
								heading
								graph
							}
							.frame(width: 280)
							rows
						}
					} else {
						VStack(spacing: Spacing.xl) {
							heading
							graph
							rows
						}
					}
				}
				.padding(.horizontal, Spacing.margin)
				.padding(.top, Spacing.l)
				.padding(.bottom, Spacing.xxl)
			}
		} actions: {
			IconButton("Share as text", systemImage: "square.and.arrow.up") { sheet = .text }
		}
		.presentationContentInteraction(.resizes)
		.detailSheet(item: $sheet, isSolve: \.isSolve) { sheet in
			switch sheet {
			case .solve(let id): SolveDetailSheet(solveID: id)
			case .text:
				SolveTextSheet(title: title, time: currentTime, solves: shown, droppedIDs: summary?.droppedIDs ?? [])
			}
		}
		.task(id: model.library.revision) {
			let current = solves.count > Self.refreshLimit
				? solves : solves.map { model.library.solve(id: $0.id) ?? $0 }
			if summary?.solves == current { return }
			let updated = await AverageSummary.make(current, original: solves, time: time)
			if !Task.isCancelled { withAnimation(summary == nil ? nil : Motion.snappy) { summary = updated } }
		}
	}

	private var name: String {
		"\(solves.count == 3 ? "Mean" : "Average") of \(CountText.number(solves.count))"
	}

	private var heading: some View {
		VStack(spacing: Spacing.xs) {
			Text(TimeFormat.string(currentTime, decimals: decimals))
				.numerals(44, relativeTo: .largeTitle)
				.foregroundStyle(currentTime < 0 ? Palette.danger : Palette.text)
				.contentTransition(.numericText())
				.lineLimit(1)
				.minimumScaleFactor(0.5)
			Text(title)
				.font(.system(.subheadline))
				.foregroundStyle(Palette.secondaryText)
			if let date = shown.first?.startedAt {
				Text("\(DayText.title(date)) at \(DayText.time(date))")
					.font(.system(.subheadline))
					.foregroundStyle(Palette.secondaryText)
			}
		}
		.multilineTextAlignment(.center)
		.frame(maxWidth: .infinity)
	}

	@ViewBuilder private var graph: some View {
		if solves.count >= Self.fewestGraphed {
			let trace = summary?.trace ?? []
			ModuleLine(times: trace, low: trace.min() ?? 0, high: trace.max() ?? 1)
				.frame(height: 88)
				.padding(Spacing.l)
				.panel()
				.accessibilityHidden(true)
		}
	}

	private var rows: some View {
		LazyVStack(spacing: 0) {
			ForEach(shown.indices, id: \.self) { index in
				if index > 0 { Hairline() }
				Button { sheet = .solve(shown[index].id) } label: {
					AverageSolveRow(
						solve: shown[index], number: shown.count - index,
						isDropped: summary?.droppedIDs.contains(shown[index].id) == true, decimals: decimals, font: font
					)
				}
				.buttonStyle(PressFadeStyle())
			}
		}
		.padding(.horizontal, Spacing.l)
		.panel()
	}

	private var shown: [Solve] { summary?.solves ?? solves }
	private var currentTime: Double { summary?.time ?? time }
	private var decimals: Int { model.settings.timerDecimalPoints }
	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }
}
