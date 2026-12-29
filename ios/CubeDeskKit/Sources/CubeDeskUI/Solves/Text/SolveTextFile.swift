import CoreTransferable
import Foundation
import UniformTypeIdentifiers

struct SolveTextFile: Transferable {
	enum Format {
		case text, csv
	}

	let source: SolveText
	let options: SolveText.Options
	let format: Format

	static var transferRepresentation: some TransferRepresentation {
		FileRepresentation(exportedContentType: .commaSeparatedText) { try await $0.write() }
			.exportingCondition { $0.format == .csv }
		FileRepresentation(exportedContentType: .plainText) { try await $0.write() }
			.exportingCondition { $0.format == .text }
	}

	private func write() async throws -> SentTransferredFile {
		let directory = URL.temporaryDirectory.appending(path: UUID().uuidString)
		try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
		let url = directory.appending(path: source.fileName + (format == .csv ? ".csv" : ".txt"))
		let content = format == .csv ? source.csv(options) : source.text(options)
		try Data(content.utf8).write(to: url)
		return SentTransferredFile(url)
	}
}
