import CubeDeskData
import PhotosUI
import SwiftUI

struct TimerBackgroundRow: View {
	@Environment(AppModel.self) private var model
	@State private var isPicking = false
	@State private var pick: PhotosPickerItem?
	@State private var isSaving = false
	@State private var error: String?
	@State private var thumbnail: Image?

	private var store: TimerBackgroundStore { model.environment.timerBackground }

	var body: some View {
		AdaptiveRow {
			SettingLabel("Timer background", detail: error ?? (store.imageURL == nil ? "Put a photo behind your time." : nil))
		} trailing: {
			if isSaving {
				ProgressView()
			} else if store.imageURL == nil {
				Button("Choose photo") { isPicking = true }
					.buttonStyle(.borderless)
					.foregroundStyle(Palette.text)
			} else {
				menu
			}
		}
		.frame(minHeight: ControlHeight.compact)
		.photosPicker(isPresented: $isPicking, selection: $pick, matching: .images)
		.onChange(of: pick) { save() }
		.loadsThumbnail(of: store.imageURL, into: $thumbnail)
	}

	private var menu: some View {
		Menu {
			Button("Choose another photo", systemImage: "photo") { isPicking = true }
			Button("Remove photo", systemImage: "trash", role: .destructive) { withAnimation { store.removeImage() } }
		} label: {
			(thumbnail ?? Image(systemName: "photo"))
				.resizable()
				.scaledToFill()
				.frame(width: 64, height: 44)
				.clipShape(.rect(cornerRadius: 10, style: .continuous))
				.contentShape(.rect)
		}
		.accessibilityLabel("Change timer background")
	}

	private func save() {
		guard let pick, !isSaving else { return }
		isSaving = true
		error = nil
		Task {
			do {
				guard let data = try await pick.loadTransferable(type: Data.self) else {
					throw TimerBackgroundError.unreadableImage
				}
				try await store.setImage(data)
				Haptics.shared.succeed()
			} catch {
				self.error = TimerBackgroundError.unreadableImage.localizedDescription
				Haptics.shared.fail()
			}
			isSaving = false
			self.pick = nil
		}
	}
}
