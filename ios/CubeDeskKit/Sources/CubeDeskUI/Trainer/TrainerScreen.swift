import CubeDeskData
import SwiftUI

struct TrainerScreen: View {
	let timer: TimerModel
	@Environment(AppModel.self) private var model
	@AppStorage("trainerSet") private var setID = "333/OLL"
	@State private var path: [String] = []
	@State private var practice: PracticeSession?
	@State private var showsSets = false
	@State private var isCreating = false
	@State private var isSearching = false
	@State private var query = ""
	@State private var group = ""
	@State private var filter = TrainerFilter.all
	@State private var selection: Set<String> = []
	@State private var isSelecting = false
	@State private var actions = TrainerActions()
	@State private var scroll = ScrollPosition(edge: .top)

	private var store: TrainerStore { model.environment.trainer }

	var body: some View {
		let catalog = TrainerCatalog(store.cases)
		let current = catalog.current(setID)
		NavigationStack(path: $path) {
			Group {
				if let current {
					browser(current, cases: catalog.bySet[current] ?? [])
				} else if store.isLoading {
					ProgressView("Loading cases…")
				} else {
					unavailable
				}
			}
			.frame(maxWidth: .infinity, maxHeight: .infinity)
			.background { Backdrop() }
			.navigationTitle(isSelecting ? "\(selection.count) selected" : "Trainer")
			.navigationBarTitleDisplayMode(isSelecting ? .inline : .large)
			.navigationDestination(for: String.self) { id in
				TrainerStudy(id: id, practice: start)
			}
			.sheet(isPresented: $showsSets) {
				TrainerSetSheet(catalog: catalog, current: current, select: chooseSet)
			}
			.sheet(isPresented: $isCreating) {
				TrainerEditor(eventType: current?.eventType ?? "333") { id in
					guard let item = store.caseByID(id) else { return }
					chooseSet(item.set)
					path = [id]
				}
			}
			.trainerAlerts(actions)
		}
		.fullScreenCover(item: $practice) { PracticeScreen(session: $0, timer: timer) }
		.task { await store.load() }
	}

	private func browser(_ current: TrainerSet, cases: [TrainerCase]) -> some View {
		let groups = Set(cases.map(\.groupName)).subtracting([""]).sorted()
		let term = query.trimmingCharacters(in: .whitespacesAndNewlines)
		let matches = cases.filter { item in
			(group.isEmpty || item.groupName == group) && (term.isEmpty ||
				[item.title, item.groupName, item.solution].contains { $0.localizedCaseInsensitiveContains(term) })
		}
		let visible = matches.filter(filter.includes).sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
		let visibleIDs = Set(visible.map(\.id))
		let selected = isSelecting ? cases.filter { selection.contains($0.id) } : visible
		return ScrollView {
			VStack(spacing: Spacing.l) {
				if let message = store.errorMessage { offline(message) }
				if !isSelecting {
					TrainerFilters(cases: matches, filter: $filter)
						.padding(.horizontal, -Spacing.margin)
					if !group.isEmpty {
						Button { group = "" } label: {
							Label(group, systemImage: "xmark.circle.fill").font(.subheadline)
						}
					}
				}
				if visible.isEmpty {
					ContentUnavailableView {
						Label("No matching cases", systemImage: "square.grid.3x3")
					} description: {
						Text(emptyMessage)
					} actions: {
						Button("Show all cases", action: clearFilters)
					}
				} else {
					TrainerGrid(
						cases: visible, isSelecting: isSelecting, selection: $selection, actions: actions,
						open: { path.append($0) }, practice: start,
						select: { id in
							selection = [id]
							isSelecting = true
						}
					)
				}
			}
			.padding(.horizontal, Spacing.margin)
			.padding(.vertical, Spacing.s)
		}
		.scrollPosition($scroll)
		.scrollDismissesKeyboard(.immediately)
		.refreshable { await store.refresh() }
		.safeAreaInset(edge: .bottom, spacing: 0) {
			if !selected.isEmpty || isSelecting {
				PracticeButton(cases: selected, start: start)
			}
		}
		.searchable(text: $query, isPresented: $isSearching, placement: .navigationBarDrawer, prompt: "Case, group or moves")
		.onChange(of: current) { reset() }
		.onChange(of: filter) { scroll.scrollTo(edge: .top) }
		.onChange(of: query) { scroll.scrollTo(edge: .top) }
		.onChange(of: group) { scroll.scrollTo(edge: .top) }
		.toolbar {
			if isSelecting {
				ToolbarItem(placement: .topBarLeading) {
					let allSelected = visibleIDs.isSubset(of: selection)
					Button(allSelected ? "Deselect all" : "Select all") {
						if allSelected { selection.subtract(visibleIDs) } else { selection.formUnion(visibleIDs) }
					}
					.disabled(visibleIDs.isEmpty)
				}
				ToolbarItem(placement: .topBarTrailing) { Button("Cancel", action: endSelection) }
			} else {
				ToolbarItem(placement: .topBarLeading) {
					Button { showsSets = true } label: {
						HStack(spacing: Spacing.s) {
							EventIcon(event: current.event, size: 25, isLit: true)
							PickerLabel(current.title).font(.system(.subheadline, weight: .semibold))
						}
					}
					.accessibilityLabel("Algorithm set, \(current.title)")
				}
				ToolbarItemGroup(placement: .topBarTrailing) {
					Button("Select cases", systemImage: "checkmark.circle") { isSelecting = true }
						.disabled(visible.isEmpty)
					Menu {
						Button("New case", systemImage: "plus") { isCreating = true }
						Button("Search", systemImage: "magnifyingglass") { isSearching = true }
						if !groups.isEmpty {
							Menu("Group", systemImage: "square.stack") {
								Picker("Group", selection: $group) {
									Text("All groups").tag("")
									ForEach(groups, id: \.self) { Text($0).tag($0) }
								}
								.pickerStyle(.inline)
							}
						}
					} label: {
						Label("More", systemImage: "ellipsis")
					}
				}
			}
		}
	}

	private var emptyMessage: String {
		if !query.isEmpty || !group.isEmpty { return "Try another search or clear your filters." }
		if filter == .favorites { return "Star a case to practice it here." }
		return "Open a case to change its learning status."
	}

	private var unavailable: some View {
		ContentUnavailableView {
			Label("No cases available", systemImage: "square.grid.3x3")
		} description: {
			Text(store.errorMessage ?? "Create a case or refresh the catalog.")
		} actions: {
			Button("Retry") { Task { await store.refresh() } }
			Button("New case") { isCreating = true }
		}
	}

	private func offline(_ message: String) -> some View {
		HStack {
			Text(message).font(.footnote).foregroundStyle(Palette.secondaryText)
			Spacer()
			Button("Retry") { Task { await store.refresh() } }.buttonStyle(.outline)
		}
	}

	private func start(_ cases: [TrainerCase]) {
		guard let session = PracticeSession(cases: cases, timer: timer) else { return }
		isSearching = false
		practice = session
	}

	private func chooseSet(_ set: TrainerSet) {
		setID = set.id
		reset()
	}

	private func reset() {
		endSelection()
		clearFilters()
		scroll.scrollTo(edge: .top)
	}

	private func endSelection() {
		selection = []
		isSelecting = false
	}

	private func clearFilters() {
		filter = .all
		query = ""
		group = ""
		isSearching = false
	}
}

private struct TrainerFilters: View {
	let cases: [TrainerCase]
	@Binding var filter: TrainerFilter

	var body: some View {
		ScrollView(.horizontal) {
			HStack(spacing: Spacing.s) {
				ForEach(TrainerFilter.allCases, id: \.self) { item in
					let count = cases.count(where: item.includes)
					Button { filter = item } label: {
						let favorite = item == .favorites
						Pill(favorite ? "\(count)" : "\(item.rawValue) \(count)",
							systemImage: favorite ? "star.fill" : nil, isSelected: filter == item)
							.frame(minHeight: ControlHeight.compact)
					}
					.buttonStyle(PressFadeStyle())
					.accessibilityLabel("\(item.rawValue), \(count)")
					.accessibilityAddTraits(item == filter ? .isSelected : [])
				}
			}
			.padding(.horizontal, Spacing.margin)
		}
		.scrollIndicators(.hidden)
		.sensoryFeedback(.selection, trigger: filter)
	}
}
