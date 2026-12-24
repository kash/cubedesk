import CoreGraphics
import Foundation
import ImageIO
import Observation
import UniformTypeIdentifiers

public enum TimerBackgroundError: LocalizedError {
	case unreadableImage

	public var errorDescription: String? { "This image can't be used. Try a different one." }
}

@MainActor
@Observable
public final class TimerBackgroundStore {
	private static let storageURL = URL(string: "https://cdn.cubedesk.io")!

	public private(set) var imageURL: URL?

	@ObservationIgnored private var store: LocalStore?
	@ObservationIgnored private var directory: URL?

	init() {}

	public func setImage(_ data: Data) async throws {
		guard let store, let directory else { return }
		let fileName = "background-\(UUID().uuidString.lowercased()).jpg"
		let url = directory.appending(path: fileName)
		try await Self.writeJPEG(data, to: url)
		guard store === self.store else { return }
		replaceImage(with: url)
		store.submit(.uploadTimerBackground(fileName: fileName))
	}

	public func removeImage() {
		guard imageURL != nil else { return }
		replaceImage(with: nil)
		store?.submit(.deleteTimerBackground)
	}

	func attach(_ store: LocalStore, directory: URL, fileName: String?) {
		self.store = store
		self.directory = directory
		imageURL = fileName.map { directory.appending(path: $0) }
	}

	func integrate(serverPath: String?, client: APIClient) async {
		guard let store, let directory else { return }
		await store.flush()
		let database = store.database
		guard (try? await database.hasUnsentTimerBackground()) == false,
			let savedPath = try? await database.metadata(.backgroundPath) ?? "",
			savedPath != serverPath ?? ""
		else { return }

		var file: URL?
		if let serverPath, !serverPath.isEmpty {
			let url = directory.appending(path: "background-\(UUID().uuidString.lowercased())")
			guard let data = try? await client.download(Self.storageURL.appending(path: serverPath)),
				(try? await Self.write(data, to: url)) != nil
			else { return }
			file = url
		}
		let fileName = file?.lastPathComponent
		_ = try? await store.run { database in
			guard try await !database.hasUnsentTimerBackground() else { return false }
			try await database.setMetadata(.backgroundFile, fileName)
			try await database.setMetadata(.backgroundPath, serverPath)
			return true
		} then: { [weak self] isCurrent in
			if isCurrent, let self, self.store === store { self.replaceImage(with: file) }
		}
	}

	func imageData(_ fileName: String) async -> Data? {
		guard let directory else { return nil }
		return await Self.read(directory.appending(path: fileName))
	}

	private func replaceImage(with url: URL?) {
		if let imageURL { try? FileManager.default.removeItem(at: imageURL) }
		imageURL = url
	}

	private nonisolated static func read(_ url: URL) async -> Data? {
		try? Data(contentsOf: url)
	}

	private nonisolated static func write(_ data: Data, to url: URL) async throws {
		try data.write(to: url, options: .atomic)
	}

	private nonisolated static func writeJPEG(_ data: Data, to url: URL) async throws {
		let options: [CFString: Any] = [
			kCGImageSourceCreateThumbnailFromImageAlways: true,
			kCGImageSourceCreateThumbnailWithTransform: true,
			kCGImageSourceThumbnailMaxPixelSize: 2000,
		]
		guard let source = CGImageSourceCreateWithData(data as CFData, nil),
			let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
			let destination = CGImageDestinationCreateWithURL(
				url as CFURL, UTType.jpeg.identifier as CFString, 1, nil
			)
		else { throw TimerBackgroundError.unreadableImage }
		let quality = [kCGImageDestinationLossyCompressionQuality: 0.85]
		CGImageDestinationAddImage(destination, image, quality as CFDictionary)
		guard CGImageDestinationFinalize(destination) else { throw TimerBackgroundError.unreadableImage }
	}
}
