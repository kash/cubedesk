import SwiftUI

struct ImportExportScreen: View {
	private static let address = URL(string: "https://www.cubedesk.io/settings/data")!
	@Environment(AppModel.self) private var model
	@State private var isCopied = false

	var body: some View {
		ScrollView {
			VStack(alignment: .leading, spacing: Spacing.xl) {
				Image(systemName: "laptopcomputer.and.iphone")
					.font(.system(size: 44, weight: .light))
					.foregroundStyle(Palette.text)
					.accessibilityHidden(true)
				VStack(alignment: .leading, spacing: Spacing.s) {
					Text("Best done on a computer")
						.font(.title2.weight(.semibold))
						.foregroundStyle(Palette.text)
						.accessibilityAddTraits(.isHeader)
					Text("Importing from csTimer or saving a copy of your solves works with files, so it's easier on a bigger screen.")
						.foregroundStyle(Palette.secondaryText)
				}
				VStack(alignment: .leading, spacing: Spacing.l) {
					step(1, model.account.isGuest ? "Create an account here, so your solves can travel." : "Log in at cubedesk.io with this account.")
					step(2, model.account.isGuest ? "On a computer, log in at cubedesk.io." : "Open Settings, then Data.")
					step(3, model.account.isGuest ? "Open Settings, then Data." : "Choose import or export.")
				}
				Text("Everything you import shows up here after the next sync.")
					.foregroundStyle(Palette.secondaryText)
				VStack(spacing: Spacing.m) {
					ShareLink(item: Self.address) { Text("Send the link to your computer") }
						.buttonStyle(.primary)
					Button(isCopied ? "Copied" : "Copy link", action: copy)
						.buttonStyle(.secondary)
						.contentTransition(.opacity)
				}
			}
			.fixedSize(horizontal: false, vertical: true)
			.padding(Spacing.xl)
			.frame(maxWidth: 520)
			.frame(maxWidth: .infinity)
		}
		.background(Palette.canvas)
		.inlineTitle("Import and export")
	}

	private func step(_ number: Int, _ text: String) -> some View {
		HStack(alignment: .firstTextBaseline, spacing: Spacing.m) {
			Text("\(number)")
				.font(TimerFont.robotoMono.font(size: 17, weight: .medium, relativeTo: .body))
				.foregroundStyle(Palette.tertiaryText)
			Text(text).foregroundStyle(Palette.text)
		}
		.accessibilityElement(children: .combine)
	}

	private func copy() {
		Clipboard.copy(Self.address)
		Haptics.shared.succeed()
		withAnimation(Motion.fade) { isCopied = true }
		Task {
			try? await Task.sleep(for: .seconds(2))
			withAnimation(Motion.fade) { isCopied = false }
		}
	}
}
