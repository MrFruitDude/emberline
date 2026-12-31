import AppIntents
import SwiftUI
import WidgetKit

/// For the Control Center, the Lock Screen and the Action button.
struct PlayPauseControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "play", provider: Playing()) { playing in
            ControlWidgetToggle("Music at home", isOn: playing, action: SetPlaying()) { on in
                Label(on ? "Playing" : "Paused", systemImage: on ? "pause.fill" : "play.fill")
            }
        }
        .displayName("Music at home")
        .description("Plays or pauses.")
    }

    struct Playing: ControlValueProvider {
        var previewValue: Bool { true }
        @MainActor func currentValue() async throws -> Bool { try await HomeOnce().look().music?.song.playing == true }
    }
}

struct SetPlaying: SetValueIntent {
    static let title: LocalizedStringResource = "Play or Pause"
    static let isDiscoverable = false
    @Parameter(title: "Playing") var value: Bool

    @MainActor func perform() async throws -> some IntentResult {
        try await HomeOnce().ask(.init(order: "music", word: value ? "play" : "pause"))
        return .result()
    }
}

struct LightControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        AppIntentControlConfiguration(kind: "light", provider: OneLight()) { light in
            ControlWidgetToggle(light.name, isOn: light.on, action: SetLight(light.entity)) { on in
                Label(on ? "On" : "Off", systemImage: on ? "lightbulb.fill" : "lightbulb")
            }
            .tint(.orange)
        }
        .displayName("Light")
        .description("Switches a lamp or a room.")
        .promptsForUserConfiguration()
    }

    struct Shown { var name: String, on: Bool, entity: LightEntity? }

    struct OneLight: AppIntentControlValueProvider {
        func previewValue(configuration: ChooseLight) -> Shown { Shown(name: configuration.light?.name ?? "Light", on: true, entity: configuration.light) }

        @MainActor func currentValue(configuration: ChooseLight) async throws -> Shown {
            guard let light = configuration.light else { return Shown(name: "Light", on: false, entity: nil) }
            let lights = try await HomeOnce().look().lights
            let now = (light.isRoom ? lights?.rooms : lights?.lamps)?.first { $0.id == light.thing }
            return Shown(name: light.name, on: now?.on == true, entity: light)
        }
    }
}

struct ChooseLight: ControlConfigurationIntent {
    static let title: LocalizedStringResource = "Choose a Light"
    @Parameter(title: "Light") var light: LightEntity?
}

struct SetLight: SetValueIntent {
    static let title: LocalizedStringResource = "Switch a Light"
    static let isDiscoverable = false
    @Parameter(title: "Light") var light: LightEntity?
    @Parameter(title: "On") var value: Bool

    init() {}
    init(_ light: LightEntity?) { self.light = light }

    @MainActor func perform() async throws -> some IntentResult {
        guard let light else { return .result() }
        try await HomeOnce().ask(.init(order: "lamp", id: light.thing, group: light.isRoom, on: value))
        return .result()
    }
}

struct LightsOffControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "lights-off") {
            ControlWidgetButton(action: LightsOff()) { Label("All lights off", systemImage: "lightbulb.slash") }
        }
        .displayName("All lights off")
        .description("Turns off every light that is on.")
    }
}
