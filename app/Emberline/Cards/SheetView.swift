import SwiftUI

/// What is inside the open card.
struct SheetView: View {
    var sheet: Sheet
    var store: HomeStore

    var body: some View {
        switch sheet {
        case .now:
            if let now = store.card.now { NowCard(now: now, store: store) }
        case .lamp, .room:
            if let lamp = store.card.lamp { LampCard(card: lamp, ask: store.ask) } else { Gone() }
        case .speaker:
            if let speaker = store.card.speaker { SpeakerCard(card: speaker, ask: store.ask) } else { Gone() }
        case .thermostat:
            if let heater = store.card.thermostat { ThermostatCard(card: heater, ask: store.ask) } else { Gone() }
        case .page(let row):
            PageCard(home: store.address, row: row)
        }
    }
}

private struct Gone: View {
    var body: some View {
        ContentUnavailableView("Not here any more", systemImage: "questionmark", description: Text("This was just removed from your home."))
    }
}
