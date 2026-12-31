import AppIntents

/// Plays or pauses. It works from a widget, a control and the Lock Screen too.
struct PlayPause: LiveActivityIntent {
    static let title: LocalizedStringResource = "Play or Pause Music"
    static let description = IntentDescription("Pauses the music at home, or goes on with it.")

    @MainActor func perform() async throws -> some IntentResult {
        let home = try HomeOnce()
        let playing = try await home.look().music?.song.playing == true
        try await home.ask(.init(order: "music", word: playing ? "pause" : "play"))
        await home.settle()
        return .result()
    }
}

struct NextSong: LiveActivityIntent {
    static let title: LocalizedStringResource = "Next Song"
    static let description = IntentDescription("Skips to the next song at home.")

    @MainActor func perform() async throws -> some IntentResult {
        let home = try HomeOnce()
        try await home.ask(.init(order: "music", word: "next"))
        await home.settle()
        return .result()
    }
}

struct PlayRadio: AppIntent {
    static let title: LocalizedStringResource = "Play My Radio"
    static let description = IntentDescription("Plays songs you like, with clips between them.")

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        try await HomeOnce().ask(.init(order: "radio", word: "any"))
        return .result(dialog: "My Radio is on")
    }
}

struct SetVolume: AppIntent {
    static let title: LocalizedStringResource = "Set Speaker Volume"
    static let description = IntentDescription("Sets how loud a speaker plays.")

    @Parameter(title: "Speaker") var speaker: SpeakerEntity
    @Parameter(title: "Percent", inclusiveRange: (0, 100)) var percent: Int

    static var parameterSummary: some ParameterSummary { Summary("Set \(\.$speaker) to \(\.$percent) percent") }

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        try await HomeOnce().ask(.init(order: "volume", id: speaker.id, number: Double(percent)))
        return .result(dialog: "\(speaker.name) is at \(percent) percent")
    }
}

struct ChooseSpeaker: AppIntent {
    static let title: LocalizedStringResource = "Choose a Speaker"
    static let description = IntentDescription("Lets a speaker play along, or keeps it quiet.")

    @Parameter(title: "Speaker") var speaker: SpeakerEntity
    @Parameter(title: "Plays along", default: true) var on: Bool

    static var parameterSummary: some ParameterSummary { Summary("Switch \(\.$speaker) \(\.$on)") }

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        try await HomeOnce().ask(.init(order: "speaker", id: speaker.id, on: on))
        return .result(dialog: "\(speaker.name) \(on ? "plays along" : "stays quiet")")
    }
}
