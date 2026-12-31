import AppIntents
import SwiftUI
import WidgetKit

/// Up to six lights of somebody's choice, each a switch.
struct LightsWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "lights", intent: ChooseLights.self, provider: LightsProvider()) { entry in
            LightsWidgetView(entry: entry).containerBackground(.card, for: .widget)
        }
        .configurationDisplayName("Lights")
        .description("Lights of your choice, each with one touch.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct ChooseLights: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Choose Lights"
    @Parameter(title: "Lights") var lights: [LightEntity]?
}

struct LightsEntry: TimelineEntry {
    var date: Date
    var lamps: [Face.Lamp]
    var reached: Bool
}

struct LightsProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> LightsEntry { LightsEntry(date: .now, lamps: [], reached: true) }
    func snapshot(for choice: ChooseLights, in context: Context) async -> LightsEntry { await look(choice) }
    func timeline(for choice: ChooseLights, in context: Context) async -> Timeline<LightsEntry> {
        Timeline(entries: [await look(choice)], policy: .after(.now.addingTimeInterval(30 * 60)))
    }

    /// Without a choice it shows the rooms.
    @MainActor private func look(_ choice: ChooseLights) async -> LightsEntry {
        guard let lights = try? await HomeOnce().look().lights else { return LightsEntry(date: .now, lamps: [], reached: false) }
        let all = lights.rooms + lights.lamps
        guard let wanted = choice.lights, !wanted.isEmpty else { return LightsEntry(date: .now, lamps: Array((lights.rooms.isEmpty ? lights.lamps : lights.rooms).prefix(6)), reached: true) }
        return LightsEntry(date: .now, lamps: wanted.prefix(6).compactMap { want in all.first { $0.id == want.thing && $0.group == want.isRoom } }, reached: true)
    }
}

struct LightsWidgetView: View {
    var entry: LightsEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        if entry.lamps.isEmpty {
            Text(entry.reached ? "No lights yet" : "Home not reached").font(.footnote).foregroundStyle(.quiet)
        } else {
            let shown = entry.lamps.prefix(family == .systemSmall ? 4 : 6)
            LazyVGrid(columns: Array(repeating: GridItem(spacing: 8), count: family == .systemSmall ? 2 : 3), spacing: 8) {
                ForEach(shown) { lamp in
                    Button(intent: SwitchLight(LightEntity(id: "\(lamp.group ? "room" : "lamp"):\(lamp.id)", name: lamp.name), on: lamp.on != true)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Image(systemName: lamp.on == true ? "lightbulb.fill" : "lightbulb")
                                .foregroundStyle(lamp.on == true ? Color(hex: lamp.colour) : .quiet)
                            Text(lamp.name).font(.caption2.weight(.medium)).lineLimit(1).foregroundStyle(lamp.on == true ? .ground : .ink)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                        .padding(10)
                        .background(lamp.on == true ? Color.ink : .track, in: .rect(cornerRadius: 12))
                    }
                    .buttonStyle(.plain)
                    .accessibilityValue(lamp.state)
                }
            }
        }
    }
}
