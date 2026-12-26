import Foundation
import UIKit

@MainActor
enum Clipboard {
	static func copy(_ url: URL) {
		UIPasteboard.general.url = url
	}
}
