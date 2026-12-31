import SwiftUI

struct HeaterRow: View {
    var heater: Face.Thermostat
    var open: () -> Void

    var body: some View {
        Button(action: open) {
            ThingRow(name: heater.name, state: heater.state, tone: heater.now == nil ? .down : heater.heating ? .up : .rest, dim: heater.now == nil) {
                ThingPicture(kind: "thermostat", light: heater.heating ? 1 : 0, width: 86).frame(width: 72, height: 72)
            } aside: {
                if let now = heater.now {
                    Text("\(now, format: .number.precision(.fractionLength(1)))°")
                        .font(.title2.weight(.medium))
                        .monospacedDigit()
                        .foregroundStyle(.ink)
                        .contentTransition(.numericText(value: now))
                }
                Chevron()
            }
            .padding(.leading, Look.edge)
            .padding(.trailing, 14)
            .padding(.vertical, 8)
        }
        .buttonStyle(RowButton())
        .accessibilityIdentifier("heat-\(heater.id)")
    }
}
