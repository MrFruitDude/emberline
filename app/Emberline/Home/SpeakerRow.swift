import SwiftUI

struct SpeakerRow: View {
    var speaker: Face.Speaker
    var store: HomeStore

    var body: some View {
        HStack(spacing: 8) {
            Button { store.sheet = .speaker(speaker.id) } label: {
                ThingRow(name: speaker.name, state: speaker.state, tone: speaker.playing ? .up : .rest, dim: !speaker.chosen) {
                    ThingPicture(kind: speaker.kind, light: speaker.playing ? 1 : 0, width: 94)
                        .offset(y: speaker.kind == "soundbar" ? -24 : 0)
                        .frame(width: 72, height: 72)
                } aside: {
                    if let volume = speaker.volume { Meter(value: volume, on: speaker.chosen) }
                }
                .padding(.leading, Look.edge)
                .padding(.vertical, 8)
            }
            .buttonStyle(RowButton())
            .accessibilityValue(speaker.volume.map { "Volume \(Int($0)) percent" } ?? "")
            .accessibilityIdentifier("speaker-\(speaker.id)")
            InkSwitch(name: "Play in \(speaker.name)", on: speaker.chosen) { store.ask(.init(order: "speaker", id: speaker.id, on: $0)) }
                .padding(.trailing, 12)
        }
    }
}
