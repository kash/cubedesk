import Foundation

struct Acknowledgement: Identifiable, Hashable {
	let name: String
	let author: String
	let use: String
	let license: String
	let url: URL

	var id: String { name }

	static let software = [
		Acknowledgement(
			name: "TNoodle", author: "World Cube Association",
			use: "Scrambles for 2x2, Pyraminx, Skewb, Square-1 and Megaminx", license: gpl,
			url: URL(string: "https://github.com/thewca/tnoodle-lib")!
		),
		Acknowledgement(
			name: "csTimer", author: "Shuang Chen", use: "Scrambles for 4x4 and details of some smart cubes", license: gpl,
			url: URL(string: "https://github.com/cs0x7f/cstimer")!
		),
		Acknowledgement(
			name: "min2phase", author: "Shuang Chen", use: "Scrambles for 3x3", license: mit("Copyright (c) 2023 Chen Shuang"),
			url: URL(string: "https://github.com/cs0x7f/min2phase.js")!
		),
		Acknowledgement(
			name: "gan-web-bluetooth", author: "Andy Fedotov", use: "Smart cubes and smart timers",
			license: mit("Copyright (c) Andy Fedotov, https://github.com/afedotov"),
			url: URL(string: "https://github.com/afedotov/gan-web-bluetooth")!
		),
		Acknowledgement(
			name: "smartcube-web-bluetooth", author: "Pau Oliva", use: "Details of some smart cubes",
			license: mit(
				"Copyright (c) Pau Oliva, https://github.com/poliva\nCopyright (c) Andy Fedotov, https://github.com/afedotov"
			),
			url: URL(string: "https://github.com/poliva/smartcube-web-bluetooth")!
		),
	]

	static let fonts: [Acknowledgement] = [
		font("Roboto Mono", "https://github.com/googlefonts/robotomono"),
		font("Fira Sans", "https://github.com/mozilla/Fira"),
		font("Fira Mono", "https://github.com/mozilla/Fira"),
		font("JetBrains Mono", "https://github.com/JetBrains/JetBrainsMono"),
		font("Kiwi Maru", "https://github.com/Kiwi-KawagotoKajiru/Kiwi-Maru"),
		font("Montserrat", "https://github.com/JulietaUla/Montserrat"),
		font("Poppins", "https://github.com/itfoundry/Poppins"),
		font("Space Mono", "https://github.com/googlefonts/spacemono"),
	].compactMap(\.self)

	private static func font(_ name: String, _ address: String) -> Acknowledgement? {
		let file = name.replacing(" ", with: "") + "-OFL"
		guard
			let url = URL(string: address),
			let source = Bundle.module.url(forResource: file, withExtension: "txt"),
			let license = try? String(contentsOf: source, encoding: .utf8)
		else { return nil }
		return Acknowledgement(name: name, author: "SIL Open Font License", use: "", license: license, url: url)
	}

	private static let gpl = """
		This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public \
		License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any \
		later version.

		This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied \
		warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

		https://www.gnu.org/licenses/gpl-3.0.html
		"""

	private static func mit(_ copyright: String) -> String {
		"""
		MIT License

		\(copyright)

		Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated \
		documentation files (the "Software"), to deal in the Software without restriction, including without limitation the \
		rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to \
		permit persons to whom the Software is furnished to do so, subject to the following conditions:

		The above copyright notice and this permission notice shall be included in all copies or substantial portions of the \
		Software.

		THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE \
		WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR \
		COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR \
		OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
		"""
	}
}
