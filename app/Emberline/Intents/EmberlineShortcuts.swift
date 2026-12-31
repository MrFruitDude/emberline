import AppIntents

/// What Siri knows without anybody setting it up.
struct EmberlineShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: LightsOff(), phrases: ["Turn off all lights with \(.applicationName)", "All lights off in \(.applicationName)"], shortTitle: "All lights off", systemImageName: "lightbulb.slash")
        AppShortcut(intent: SwitchLight(), phrases: ["Switch \(\.$light) with \(.applicationName)", "Turn on \(\.$light) with \(.applicationName)"], shortTitle: "Switch a light", systemImageName: "lightbulb")
        AppShortcut(intent: PlayScene(), phrases: ["Set \(\.$scene) with \(.applicationName)"], shortTitle: "Set a scene", systemImageName: "sparkles")
        AppShortcut(intent: PlayPause(), phrases: ["Play or pause with \(.applicationName)", "Pause \(.applicationName)"], shortTitle: "Play or pause", systemImageName: "playpause")
        AppShortcut(intent: PlayRadio(), phrases: ["Play my radio with \(.applicationName)", "Play my radio on \(.applicationName)"], shortTitle: "Play My Radio", systemImageName: "dot.radiowaves.left.and.right")
        AppShortcut(intent: SetHeat(), phrases: ["Set \(\.$heater) with \(.applicationName)"], shortTitle: "Set temperature", systemImageName: "thermometer.medium")
        AppShortcut(intent: WhatIsOn(), phrases: ["What is on in \(.applicationName)", "Ask \(.applicationName) what is going on"], shortTitle: "What is on", systemImageName: "house")
    }
}
