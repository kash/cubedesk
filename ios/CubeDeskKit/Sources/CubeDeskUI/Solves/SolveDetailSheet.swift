import CubeDeskCore
import CubeDeskData
import SwiftUI

extension View {
	func detailSheet<Item: Identifiable, Content: View>(
		item: Binding<Item?>, isSolve: @escaping (Item) -> Bool, @ViewBuilder content: @escaping (Item) -> Content
	) -> some View {
		func selection(_ solve: Bool) -> Binding<Item?> {
			Binding {
				guard let value = item.wrappedValue, isSolve(value) == solve else { return nil }
				return value
			} set: { item.wrappedValue = $0 }
		}
		return sheet(item: selection(false), content: content)
			.fullScreenCover(item: selection(true), content: content)
	}
}

struct SolveDetailSheet: View {
	private enum Sheet: Identifiable {
		case event, session, text
		var id: Self { self }
	}

	let solveID: String
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var contentHeight: CGFloat = 550
	@State private var drag: CGFloat = 0
	@State private var details: SolveDetails?
	@State private var hasAskedServer = false
	@State private var loads = 0
	@State private var sheet: Sheet?
	@State private var confirmsDelete = false

	var body: some View {
		let solve = model.library.solve(id: solveID)
		GeometryReader { proxy in
			let width = typeSize.isAccessibilitySize ? proxy.size.width : max(280, proxy.size.width * 0.75)
			ZStack(alignment: .bottom) {
				Color.black.opacity(0.74)
					.ignoresSafeArea()
					.onTapGesture { dismiss() }
					.accessibilityHidden(true)
				VStack(spacing: 0) {
					Capsule().fill(Palette.pressed).frame(width: 36, height: 5)
						.frame(maxWidth: .infinity, minHeight: 30)
						.contentShape(.rect)
						.onTapGesture { dismiss() }
						.gesture(pull)
						.accessibilityLabel("Close solve")
						.accessibilityAddTraits(.isButton)
						.accessibilityAction { dismiss() }
					ScrollViewReader { scroll in
						ScrollView {
							if let solve {
								content(solve, scroll)
									.onGeometryChange(for: CGFloat.self, of: \.size.height) { contentHeight = $0 }
							} else {
								Text("This solve was deleted")
									.foregroundStyle(Palette.secondaryText)
									.padding(.top, 120)
							}
						}
						.scrollDismissesKeyboard(.interactively)
						.scrollIndicators(.hidden)
						.scrollBounceBehavior(.basedOnSize)
					}
				}
				.frame(
					width: min(width, proxy.size.width),
					height: min(contentHeight + 30, 610, proxy.size.height)
				)
				.accessibilityAddTraits(.isModal)
				.background(Palette.sheet)
				.clipShape(.rect(cornerRadius: 32, style: .continuous))
				.overlay {
					RoundedRectangle(cornerRadius: 32, style: .continuous)
						.strokeBorder(Palette.line, lineWidth: 1).allowsHitTesting(false)
				}
				.shadow(color: .black.opacity(0.3), radius: 20, y: 6)
				.offset(y: drag)
			}
		}
		.presentationBackground(.clear)
		.accessibilityAction(.escape) { dismiss() }
		.task(id: loads) {
			let library = model.library
			if details == nil {
				let stored = await library.storedDetails(for: solveID)
				withAnimation(Motion.fade) {
					details = stored
					hasAskedServer = !library.hasRemoteDetails
				}
			}
			guard library.hasRemoteDetails else { return }
			let loaded = try? await library.details(for: solveID)
			withAnimation(Motion.fade) {
				details = loaded ?? details
				hasAskedServer = true
			}
		}
	}

	private var pull: some Gesture {
		DragGesture(minimumDistance: 12, coordinateSpace: .global)
			.onChanged { value in
				if value.translation.height > abs(value.translation.width) { drag = value.translation.height }
			}
			.onEnded { value in
				if drag > 0, value.predictedEndTranslation.height > 140 {
					dismiss()
				} else {
					withAnimation(Motion.snappy) { drag = 0 }
				}
			}
	}

	private func content(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
		Group {
			if verticalSizeClass == .compact {
				HStack(alignment: .top, spacing: Spacing.xxl) {
					VStack(spacing: Spacing.xl) {
						heading(solve)
						facts(solve, scroll)
					}
					VStack(spacing: Spacing.xl) {
						ScrambleSection(solve: solve, typeID: scrambleType(solve), font: font)
						smartSection(solve, scroll)
					}
				}
			} else {
				VStack(spacing: Spacing.m) {
					heading(solve)
					ScrambleSection(solve: solve, typeID: scrambleType(solve), font: font)
					smartSection(solve, scroll)
					facts(solve, scroll)
				}
			}
		}
		.padding(.horizontal, Spacing.l)
		.padding(.bottom, Spacing.l)
		.sheet(item: $sheet) { sheet in
			switch sheet {
			case .event:
				EventPickerSheet(selection: solve.eventType) { event in
					model.library.updateSolve(solveID) { $0.eventType = event.id }
				}
			case .session:
				SessionPickerSheet(selection: solve.sessionID, makesNewCurrent: false, title: "Move to session") { session in
					model.library.updateSolve(solveID) { $0.sessionID = session.id }
				}
			case .text:
				SolveTextSheet(title: "Solve", solves: [solve])
			}
		}
		.alert("Delete this solve?", isPresented: $confirmsDelete) {
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive, action: delete)
		}
	}

	private func heading(_ solve: Solve) -> some View {
		VStack(spacing: Spacing.xs) {
			HStack(spacing: Spacing.xs) {
				share(solve)
				DetailTime(
					text: TimeFormat.string(solve.time, decimals: decimals), font: font,
					color: solve.dnf ? Palette.danger : Palette.text
				)
				more(solve)
			}
			SolveContext(solve: solve, decimals: decimals).text
				.font(.system(.footnote))
				.monospacedDigit()
				.multilineTextAlignment(.center)
				.foregroundStyle(Palette.secondaryText)
				.contentTransition(.opacity)
		}
		.contentShape(.rect)
		.simultaneousGesture(pull)
	}

	private func facts(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
		VStack(spacing: 0) {
			DetailRow(label: "Event", value: model.settings.event(id: solve.eventType)?.name ?? "Deleted event") {
				sheet = .event
			}
			Hairline()
			DetailRow(
				label: "Session", value: solve.sessionID.flatMap { model.library.session(id: $0)?.name } ?? "None"
			) {
				sheet = .session
			}
			Hairline()
			PenaltyPicker(penalty: solve.penalty) { model.library.setPenalty($0, forSolve: solveID) }
			if let inspection = details?.inspectionTime ?? solve.inspectionTime {
				Hairline()
				DetailRow(label: "Inspection", value: TimeFormat.duration(inspection, decimals: 1))
			}
			if let name = details?.smartDeviceName {
				Hairline()
				DetailRow(label: "Smart cube", value: name)
			}
			Hairline()
			NotesField(solve: solve, savedNotes: details?.notes) {
				withAnimation(Motion.smooth) { scroll.scrollTo(Self.notesID, anchor: .center) }
			}
			.id(Self.notesID)
		}
		.padding(.horizontal, Spacing.m)
		.background(Palette.surface, in: .rect(cornerRadius: Radius.card))
	}

	@ViewBuilder private func smartSection(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
		if solve.isSmartCube {
			if let details {
				SmartSolveSection(
					solve: solve, details: details, decimals: decimals, font: font, awaitsSteps: !hasAskedServer
				) {
					withAnimation(Motion.smooth) { scroll.scrollTo(Self.replayID, anchor: .top) }
				} retry: {
					loads += 1
				}
				.id(Self.replayID)
			} else {
				Color.clear.frame(height: 480)
			}
		}
	}

	private static let replayID = "replay"
	private static let notesID = "notes"

	@ViewBuilder private func share(_ solve: Solve) -> some View {
		if let url = details?.shareURL {
			Menu {
				ShareLink("Share link", item: url)
				Button("Share as text", systemImage: "text.alignleft") { sheet = .text }
			} label: {
				IconButtonLabel(systemImage: "square.and.arrow.up")
			}
			.buttonStyle(PressFadeStyle())
			.accessibilityLabel("Share")
		} else {
			IconButton("Share as text", systemImage: "square.and.arrow.up") { sheet = .text }
		}
	}

	private func more(_ solve: Solve) -> some View {
		Menu {
			Button("Copy scramble", systemImage: "doc.on.doc") { UIPasteboard.general.string = solve.scramble }
				.disabled(solve.scramble.isEmpty)
			Button("Delete solve", systemImage: "trash", role: .destructive) {
				if model.settings.confirmDeleteSolve { confirmsDelete = true } else { delete() }
			}
		} label: {
			IconButtonLabel(systemImage: "ellipsis")
		}
		.buttonStyle(PressFadeStyle())
		.accessibilityLabel("More")
	}

	private var font: TimerFont { TimerFont(family: model.settings.device.timerFont) }

	private var decimals: Int { model.settings.timerDecimalPoints }

	private func scrambleType(_ solve: Solve) -> String {
		model.settings.event(id: solve.eventType)?.scramble ?? ""
	}

	private func delete() {
		dismiss()
		model.undo.delete(solveID)
	}
}
