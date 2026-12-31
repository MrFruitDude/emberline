import SwiftUI

struct SensorsSection: View {
    var sensors: [Face.Sensor]

    var body: some View {
        Card(title: "Sensors", aside: "") {
        } content: {
            ForEach(sensors) { sensor in
                if sensor.id != sensors.first?.id { Hairline() }
                ThingRow(name: sensor.name, state: sensor.state, tone: !sensor.reachable ? .down : sensor.moves ? .up : .rest, dim: !sensor.reachable) {
                } aside: {
                }
                .padding(.horizontal, Look.row)
                .padding(.vertical, 12)
                .accessibilityElement(children: .combine)
            }
        }
    }
}
