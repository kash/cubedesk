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
	private enum Sheet: Identifiable, Hashable {
		case event, session, text, link(URL)
		var id: Self { self }
	}

	let solveID: String
	@Environment(AppModel.self) private var model
	@Environment(\.dismiss) private var dismiss
	@Environment(\.verticalSizeClass) private var verticalSizeClass
	@Environment(\.dynamicTypeSize) private var typeSize
	@State private var drag: CGFloat = 0
	@State private var details: SolveDetails?
	@State private var hasAskedServer = false
	@State private var loads = 0
	@State private var sheet: Sheet?
	@State private var confirmsDelete = false
	@State private var isSharing = false
	@State private var shareError: String?

	var body: some View {
		let solve = model.library.solve(id: solveID)
		GeometryReader { proxy in
			let width = min(proxy.size.width, 780)
			let columns = verticalSizeClass == .compact && width >= 550 && !typeSize.isAccessibilitySize
			ZStack(alignment: .bottom) {
				Color.black.opacity(0.74)
					.ignoresSafeArea()
					.onTapGesture { dismiss() }
					.accessibilityHidden(true)
				VStack(spacing: 0) {
					Capsule().fill(Palette.pressed).frame(width: 36, height: 5)
						.frame(maxWidth: .infinity, minHeight: 24)
						.contentShape(.rect)
						.onTapGesture { dismiss() }
						.gesture(pull)
						.accessibilityLabel("Close solve")
						.accessibilityAddTraits(.isButton)
						.accessibilityAction { dismiss() }
					if let solve {
						content(solve, width: width - 2 * Spacing.margin, columns: columns)
					} else {
						Text("This solve was deleted")
							.foregroundStyle(Palette.secondaryText)
							.padding(.vertical, Spacing.xxl)
					}
				}
				.frame(width: width)
				.accessibilityAddTraits(.isModal)
				.background {
					UnevenRoundedRectangle(topLeadingRadius: 32, topTrailingRadius: 32)
						.fill(Color(hex: 0x1C1C1F))
						.shadow(color: .black.opacity(0.3), radius: 20, y: 6)
						.ignoresSafeArea(edges: .bottom)
				}
				.offset(y: drag)
			}
			.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
		}
		.presentationBackground(.clear)
		.accessibilityAction(.escape) { dismiss() }
		.task(id: isSharing) {
			guard isSharing else { return }
			defer { isSharing = false }
			do {
				let url = try await model.library.shareURL(for: solveID)
				if !Task.isCancelled { sheet = .link(url) }
			} catch APIError.rejected(code: "NOT_FOUND", message: _) {
				shareError = "Sync this solve before sharing a link."
			} catch {
				if !Task.isCancelled { shareError = error.localizedDescription }
			}
		}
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

	private func content(_ solve: Solve, width: CGFloat, columns: Bool) -> some View {
		Group {
			if columns {
				let columnWidth = (width - Spacing.xl) / 2
				HStack(spacing: Spacing.xl) {
					DetailScroll { scroll in
						VStack(spacing: Spacing.m) {
							heading(solve)
							facts(solve, scroll, width: columnWidth)
						}
					}
					DetailScroll { scroll in
						scramble(solve, scroll, width: columnWidth)
					}
				}
			} else {
				VStack(spacing: 0) {
					heading(solve)
						.fixedSize(horizontal: false, vertical: true)
					DetailScroll { scroll in
						VStack(spacing: 0) {
							scramble(solve, scroll, width: width)
								.padding(.top, Spacing.m)
							facts(solve, scroll, width: width)
						}
					}
				}
			}
		}
		.padding(.horizontal, Spacing.margin)
		.padding(.bottom, Spacing.s)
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
			case .link(let url):
				SolveLinkSheet(url: url)
			}
		}
		.alert("Couldn’t share this solve", isPresented: $shareError.isPresent(), presenting: shareError) { _ in
			Button("OK", role: .cancel) {}
		} message: { message in
			Text(message)
		}
		.alert("Delete this solve?", isPresented: $confirmsDelete) {
			Button("Cancel", role: .cancel) {}
			Button("Delete", role: .destructive, action: delete)
		}
	}

	private func scramble(_ solve: Solve, _ scroll: ScrollViewProxy, width: CGFloat) -> some View {
		VStack(spacing: 0) {
			ScrambleSection(solve: solve, typeID: scrambleType(solve), font: font, width: width) {
				withAnimation(Motion.smooth) { scroll.scrollTo(ScrambleSection.movesID, anchor: .top) }
			}
			if solve.isSmartCube {
				smartSection(solve, scroll)
					.padding(.bottom, Spacing.m)
			}
		}
	}

	private func heading(_ solve: Solve) -> some View {
		VStack(spacing: Spacing.m) {
			HStack(spacing: Spacing.m) {
				VStack(alignment: .leading, spacing: Spacing.xs) {
					DetailTime(
						text: TimeFormat.string(solve.time, decimals: decimals), font: font,
						color: solve.dnf ? Palette.danger : Palette.text
					)
					SolveContext(solve: solve, decimals: decimals).text
						.font(.system(.footnote))
						.monospacedDigit()
						.foregroundStyle(Palette.secondaryText)
						.contentTransition(.opacity)
				}
				.frame(maxWidth: .infinity, alignment: .leading)
				share
					.background(Palette.surface, in: .circle)
				more(solve)
					.background(Palette.surface, in: .circle)
			}
			Hairline()
		}
		.contentShape(.rect)
		.simultaneousGesture(pull)
	}

	private func facts(_ solve: Solve, _ scroll: ScrollViewProxy, width: CGFloat) -> some View {
		let stacked = typeSize.isAccessibilitySize
		let layout = stacked ? AnyLayout(VStackLayout(spacing: Spacing.s)) : AnyLayout(HStackLayout(spacing: Spacing.s))
		return VStack(spacing: 0) {
			layout {
				DetailRow(label: "Event", value: model.settings.event(id: solve.eventType)?.name ?? "Deleted event") {
					sheet = .event
				}
				.frame(width: stacked ? nil : width * 0.36)
				DetailRow(
					label: "Session", value: solve.sessionID.flatMap { model.library.session(id: $0)?.displayName } ?? "None"
				) {
					sheet = .session
				}
			}
			.fixedSize(horizontal: false, vertical: true)
			.padding(.bottom, Spacing.xs)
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
	}

	@ViewBuilder private func smartSection(_ solve: Solve, _ scroll: ScrollViewProxy) -> some View {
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

	private static let replayID = "replay"
	private static let notesID = "notes"

	@ViewBuilder private var share: some View {
		if isSharing {
			ProgressView().frame(width: 44, height: 44)
		} else if model.library.hasRemoteDetails {
			Menu {
				Button("Share public link", systemImage: "link") { isSharing = true }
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

private struct SolveLinkSheet: UIViewControllerRepresentable {
	let url: URL

	func makeUIViewController(context: Context) -> UIActivityViewController {
		UIActivityViewController(activityItems: [url], applicationActivities: nil)
	}

	func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}

private struct DetailScroll<Content: View>: View {
	@ViewBuilder let content: (ScrollViewProxy) -> Content
	@State private var height: CGFloat?

	var body: some View {
		ScrollViewReader { scroll in
			ScrollView {
				content(scroll)
					.frame(maxWidth: .infinity)
					.onGeometryChange(for: CGFloat.self, of: \.size.height) { height = $0 }
			}
			.frame(maxHeight: height)
			.scrollDismissesKeyboard(.interactively)
			.scrollIndicators(.hidden)
			.scrollBounceBehavior(.basedOnSize)
		}
	}
}
