import AppIntents

struct SetHeat: AppIntent {
    static let title: LocalizedStringResource = "Set Temperature"
    static let description = IntentDescription("Sets a thermostat, between 5 and 30 degrees.")

    @Parameter(title: "Thermostat") var heater: HeaterEntity
    @Parameter(title: "Degrees", inclusiveRange: (5, 30)) var degrees: Double

    static var parameterSummary: some ParameterSummary { Summary("Set \(\.$heater) to \(\.$degrees) degrees") }

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        let screen = try await HomeOnce().ask(.init(order: "heat", id: heater.id, number: degrees))
        return .result(dialog: "\(screen.notice.isEmpty ? "\(heater.name) is set" : screen.notice)")
    }
}

struct WhatIsOn: AppIntent {
    static let title: LocalizedStringResource = "What Is Going On at Home"
    static let description = IntentDescription("Says in one sentence what is on.")

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog & ReturnsValue<String> {
        let sentence = try await HomeOnce().look().sentence
        return .result(value: sentence, dialog: "\(sentence)")
    }
}
