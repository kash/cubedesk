import AVFoundation
import Foundation

public actor SoundEffects {
	public enum InspectionCall: String, Sendable {
		case eightSeconds = "inspection-8"
		case twelveSeconds = "inspection-12"
	}

	private struct Voice {
		let player = AVAudioPlayerNode()
		let speed = AVAudioUnitVarispeed()
	}

	public static let shared = SoundEffects()

	private let engine = AVAudioEngine()
	private var voices: [Voice] = []
	private var nextVoice = 0
	private var turns: [AVAudioPCMBuffer] = []
	private var chimePlayer: AVAudioPlayer?
	private var callPlayer: AVAudioPlayer?
	private var lastTurn = -1
	private var isEnabled = !isMutedForTesting

	private init() {}

	private static var isMutedForTesting: Bool {
		#if DEBUG
		ProcessInfo.processInfo.environment["CUBEDESK_MUTED"] == "1"
		#else
		false
		#endif
	}

	public nonisolated func prepare() {
		Task(priority: .userInitiated) { await load() }
	}

	public nonisolated func setEnabled(_ isEnabled: Bool) {
		Task { await updateEnabled(isEnabled) }
	}

	public nonisolated func turn(volume: Float = 0.6, pitch: Float = 1) {
		Task(priority: .high) { await playTurn(volume: volume, pitch: pitch) }
	}

	public nonisolated func chime(volume: Float = 0.7) {
		Task(priority: .high) { await playChime(volume: volume) }
	}

	public nonisolated func inspection(_ call: InspectionCall) {
		Task(priority: .high) { await playInspection(call) }
	}

	public nonisolated func rest() {
		Task { await pauseEngine() }
	}

	private func pauseEngine() {
		engine.pause()
	}

	private func updateEnabled(_ isEnabled: Bool) {
		self.isEnabled = isEnabled
	}

	private func load() {
		guard voices.isEmpty else { return }
		try? AVAudioSession.sharedInstance().setCategory(.ambient, options: .mixWithOthers)
		turns = (1...5).compactMap { Self.buffer(named: "turn-\($0)") }
		guard let format = turns.first?.format else { return }
		for _ in 0..<6 {
			let voice = Voice()
			engine.attach(voice.player)
			engine.attach(voice.speed)
			engine.connect(voice.player, to: voice.speed, format: format)
			engine.connect(voice.speed, to: engine.mainMixerNode, format: format)
			voices.append(voice)
		}
		engine.prepare()
		chimePlayer = Self.player(named: "chime", extension: "m4a")
		chimePlayer?.prepareToPlay()
	}

	private func playTurn(volume: Float, pitch: Float) {
		guard isEnabled else { return }
		load()
		guard !voices.isEmpty, !turns.isEmpty else { return }
		if !engine.isRunning {
			do { try engine.start() } catch { return }
		}
		let candidates = turns.indices.filter { $0 != lastTurn }
		let index = candidates.randomElement() ?? 0
		lastTurn = index
		let voice = voices[nextVoice]
		nextVoice = (nextVoice + 1) % voices.count
		voice.speed.rate = pitch * Float.random(in: 0.96...1.04)
		voice.player.volume = volume
		voice.player.scheduleBuffer(turns[index], at: nil, options: .interrupts)
		voice.player.play()
	}

	private func playChime(volume: Float) {
		guard isEnabled else { return }
		load()
		chimePlayer?.volume = volume
		chimePlayer?.currentTime = 0
		chimePlayer?.play()
	}

	private func playInspection(_ call: InspectionCall) {
		guard isEnabled else { return }
		load()
		callPlayer = Self.player(named: call.rawValue, extension: "mp3")
		callPlayer?.play()
	}

	private static func player(named name: String, extension fileExtension: String) -> AVAudioPlayer? {
		Bundle.module.url(forResource: name, withExtension: fileExtension)
			.flatMap { try? AVAudioPlayer(contentsOf: $0) }
	}

	private static func buffer(named name: String) -> AVAudioPCMBuffer? {
		guard
			let url = Bundle.module.url(forResource: name, withExtension: "wav"),
			let file = try? AVAudioFile(forReading: url),
			let buffer = AVAudioPCMBuffer(
				pcmFormat: file.processingFormat,
				frameCapacity: AVAudioFrameCount(file.length)
			)
		else { return nil }
		do { try file.read(into: buffer) } catch { return nil }
		return buffer
	}
}
