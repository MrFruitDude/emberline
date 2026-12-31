import SwiftUI

/// How far the song is. It counts only while something plays and this card is open.
struct ProgressLine: View {
    var song: Face.Song
    var seek: (Double) -> Void

    @State private var mine: Double?
    @State private var width: CGFloat = 1

    var body: some View {
        if song.length > 0 {
            TimelineView(.animation(minimumInterval: 1, paused: !song.playing)) { time in
                let at = mine ?? song.heard(at: time.date)
                VStack(spacing: 6) {
                    Capsule().fill(.track)
                        .overlay(alignment: .leading) { Capsule().fill(.ink).frame(width: max(6, width * at / song.length)) }
                        .clipShape(.capsule)
                        .frame(height: 6)
                        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
                        .padding(.vertical, 8)
                        .contentShape(.rect)
                        .gesture(drag, isEnabled: song.canSeek)
                    HStack {
                        Text(Self.clock(at))
                        Spacer()
                        Text(Self.clock(song.length))
                    }
                    .font(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.quiet)
                }
                .accessibilityElement()
                .accessibilityLabel("Position")
                .accessibilityValue("\(Self.clock(at)) of \(Self.clock(song.length))")
            }
            .onChange(of: song.startedMs) { mine = nil }
            .onChange(of: song.position) { mine = nil }
        } else if song.source == "station" && song.playing {
            Text("Live").font(.footnote.weight(.medium)).foregroundStyle(.quiet).frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var drag: some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { mine = song.length * min(1, max(0, $0.location.x / width)) }
            .onEnded { _ in mine.map(seek) }
    }

    private static func clock(_ seconds: Double) -> String {
        Duration.seconds(seconds.rounded(.down)).formatted(.time(pattern: seconds >= 3600 ? .hourMinuteSecond : .minuteSecond))
    }
}

extension Face.Song {
    /// Seconds into what is playing.
    func heard(at date: Date) -> Double {
        let at = playing && startedMs > 0 ? date.timeIntervalSince1970 - startedMs / 1000 : position
        return max(0, length > 0 ? min(length, at) : at)
    }
}
