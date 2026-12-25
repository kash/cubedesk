import Foundation
#if os(iOS)
import UIKit
#endif

@MainActor
enum Clipboard {
	static func copy(_ url: URL) {
		#if os(iOS)
		UIPasteboard.general.url = url
		#endif
	}
}
