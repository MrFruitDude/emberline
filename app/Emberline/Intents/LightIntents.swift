import AppIntents

struct SwitchLight: AppIntent {
    static let title: LocalizedStringResource = "Switch a Light"
    static let description = IntentDescription("Turns a lamp, or all lights in a room, on or off.")

    @Parameter(title: "Light") var light: LightEntity
    @Parameter(title: "On", default: true) var on: Bool

    init() {}
    init(_ light: LightEntity, on: Bool) {
        self.light = light
        self.on = on
    }

    static var parameterSummary: some ParameterSummary { Summary("Turn \(\.$light) \(\.$on)") }

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        try await HomeOnce().ask(.init(order: "lamp", id: light.thing, group: light.isRoom, on: on))
        return .result(dialog: "\(light.name) is \(on ? "on" : "off")")
    }
}

struct DimLight: AppIntent {
    static let title: LocalizedStringResource = "Set Brightness"
    static let description = IntentDescription("Sets how bright a lamp or a room is.")

    @Parameter(title: "Light") var light: LightEntity
    @Parameter(title: "Percent", inclusiveRange: (1, 100)) var percent: Int

    static var parameterSummary: some ParameterSummary { Summary("Set \(\.$light) to \(\.$percent) percent") }

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        try await HomeOnce().ask(.init(order: "dim", id: light.thing, group: light.isRoom, number: Double(percent)))
        return .result(dialog: "\(light.name) is at \(percent) percent")
    }
}

struct LightsOff: AppIntent {
    static let title: LocalizedStringResource = "Turn All Lights Off"
    static let description = IntentDescription("Turns off every light that is on.")

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        try await HomeOnce().ask(.init(order: "lights-off"))
        return .result(dialog: "All lights are off")
    }
}

struct PlayScene: AppIntent {
    static let title: LocalizedStringResource = "Set a Scene"
    static let description = IntentDescription("Sets a stored look of the lights.")

    @Parameter(title: "Scene") var scene: SceneEntity

    static var parameterSummary: some ParameterSummary { Summary("Set \(\.$scene)") }

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        try await HomeOnce().ask(.init(order: "scene", id: scene.id))
        return .result(dialog: "\(scene.name) is set")
    }
}
