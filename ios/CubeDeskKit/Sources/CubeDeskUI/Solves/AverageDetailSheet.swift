import CubeDeskCore
import SwiftUI

struct AverageDetailSheet: View {
	private enum Sheet: Identifiable {
		case solve(String), text

		var id: String {
			switch self {
			case .solve(let id): id
			case .text: "text"
			}
		}
	}

	private static let refreshLimit = 10_000

	let title: String
	let time: Double
	let solves: [Solve]
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@State private var summary: AverageSummary?
	@State private var sheet: Sheet?
	@State private var isTimeHidden = false

	var body: some View {
		NavigationStack {
			ScrollView {
				if verticalSizeClass == .compact {
					HStack(alignment: .top, spacing: Spacing.xxl) {
						heading.frame(width: 300)
						rows
					}
					.padding(.horizontal, Spacing.margin)
				} else {
					heading.padding(.horizontal, Spacing.margin)
					rows.padding(.horizontal, Spacing.margin).padding(.top, Spacing.l)
				}
			}
			.softTopEdge()
			.contentMargins(.bottom, Spacing.xxl, for: .scrollContent)
			.onScrollGeometryChange(for: Bool.self) {
				$0.contentOffset.y + $0.contentInsets.top > 130
			} action: { _, isHidden in
				withAnimation(Motion.fade) { isTimeHidden = isHidden }
			}
			.background { Backdrop() }
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .cancellationAction) {
					Button("Close", systemImage: "xmark") { dismiss() }
				}
				ToolbarItem(placement: .principal) {
					Text(timeText)
						.font(Numerals.font(size: 28))
						.opacity(isTimeHidden ? 1 : 0)
						.accessibilityHidden(!isTimeHidden)
				}
				ToolbarItem(placement: .primaryAction) {
					Button("Share as text", systemImage: "square.and.arrow.up") { sheet = .text }
				}
			}
			.sheet(item: $sheet) { sheet in
				switch sheet {
				case .solve(let id): SolveDetailSheet(solveID: id)
				case .text:
					SolveTextSheet(title: title, time: currentTime, solves: shown, droppedIDs: summary?.droppedIDs ?? [])
				}
			}
		}
		.presentationBackground(Palette.canvas)
		.task(id: model.library.revision) {
			let current = solves.count > Self.refreshLimit
				? solves : solves.map { model.library.solve(id: $0.id) ?? $0 }
			let updated = await AverageSummary.make(current, original: solves, time: time)
			if !Task.isCancelled { withAnimation(summary == nil ? nil : Motion.snappy) { summary = updated } }
		}
	}

	private var heading: some View {
		VStack(alignment: .leading, spacing: 0) {
			HeroNumeral(timeText, color: currentTime < 0 ? Palette.danger : Palette.text)
			Text(title)
				.font(.system(size: 20, weight: .bold))
				.foregroundStyle(Palette.text)
				.padding(.top, Spacing.l)
			if let date = shown.first?.startedAt {
				Text("\(DayText.title(date)) at \(DayText.time(date))")
					.font(.system(.subheadline, weight: .medium))
					.foregroundStyle(Palette.secondaryText)
					.padding(.top, 2)
			}
			Trace(times: summary?.trace ?? [], style: summary?.isSampled == true ? Self.sampledTrace : Self.trace)
				.frame(height: 72)
				.padding(.top, Spacing.xl)
		}
		.padding(.top, Spacing.l)
	}

	private static let trace = Trace.Style(lineWidth: 2, dotSize: 6, headSize: 10, fades: false)
	private static let sampledTrace = Trace.Style(dotSize: 0, headSize: 9, fades: false)

	private var rows: some View {
		LazyVStack(alignment: .leading, spacing: 0) {
			ForEach(shown.indices, id: \.self) { index in
				let solve = shown[index]
				Button {
					Haptics.shared.select()
					sheet = .solve(solve.id)
				} label: {
					AverageSolveRow(solve: solve, isDropped: summary?.droppedIDs.contains(solve.id) == true, decimals: decimals)
				}
				.buttonStyle(PressFadeStyle())
				if index < shown.count - 1 { Hairline() }
			}
		}
	}

	private var shown: [Solve] { summary?.solves ?? solves }
	private var currentTime: Double { summary?.time ?? time }
	private var timeText: String { TimeFormat.string(currentTime, decimals: decimals) }
	private var decimals: Int { model.settings.timerDecimalPoints }
}
