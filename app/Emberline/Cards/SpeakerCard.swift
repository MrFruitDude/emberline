import SwiftUI

struct SpeakerCard: View {
    var card: Face.SpeakerCard
    var ask: (Face.Order) -> Void

    var body: some View {
        let speaker = card.speaker
        CardFrame(title: speaker.name, about: card.about, tone: speaker.playing ? .up : .rest) {
            ThingPicture(kind: speaker.kind, light: speaker.playing ? 1 : 0, width: 250)
                .padding(.top, speaker.kind == "soundbar" ? -56 : 0)
        } controls: {
            if let volume = speaker.volume {
                LevelSlider(name: "Volume", value: volume) { ask(.init(order: "volume", id: speaker.id, number: $0)) }
            } else if speaker.chosen {
                Text("Volume shows once it plays").font(.footnote).foregroundStyle(.quiet).frame(maxWidth: .infinity)
            }
            Toggle("Play here", isOn: Binding { speaker.chosen } set: { ask(.init(order: "speaker", id: speaker.id, on: $0)) })
                .toggleStyle(InkToggle())
                .font(.subheadline.weight(.medium))
            Stepper(value: Binding { card.delay } set: { ask(.init(order: "delay", id: speaker.id, number: $0)) }, in: -500...2500, step: 5) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Timing").font(.subheadline.weight(.medium))
                    Text(card.timing).font(.footnote).monospacedDigit().foregroundStyle(.quiet)
                }
            }
        }
        .presentationDetents([.large])
    }
}
