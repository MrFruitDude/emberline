import SwiftUI

struct HeatingSection: View {
    var heating: Face.Heating
    var store: HomeStore

    var body: some View {
        Card(title: "Heating", aside: heating.aside) {
        } content: {
            ForEach(heating.thermostats) { heater in
                if heater.id != heating.thermostats.first?.id { Hairline() }
                HeaterRow(heater: heater) { store.sheet = .thermostat(heater.id) }
            }
            if let challenge = heating.challenge {
                Hairline()
                Text("**Hilo challenge.** \(challenge.about)\(challenge.joined ? "" : ". You are not taking part")").modifier(Told())
            }
            if heating.gatewayLost {
                Hairline()
                Text("Hilo cannot reach its gateway. Check that it has power and internet.").foregroundStyle(.down).modifier(Told())
            }
            if !heating.meter.isEmpty && !heating.power.isEmpty {
                Hairline()
                LinkRow(name: "Power", state: heating.power) { store.sheet = .page("power") }
            } else if !heating.power.isEmpty {
                Hairline()
                Text(heating.power).foregroundStyle(.quiet).modifier(Told())
            }
        }
    }
}

private struct Told: ViewModifier {
    func body(content: Content) -> some View {
        content.font(.footnote).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, Look.row).padding(.vertical, 14)
    }
}
