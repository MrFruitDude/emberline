import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

/// What is playing, on the Lock Screen and in the Dynamic Island.
struct NowActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: NowAttributes.self) { context in
            VStack(spacing: 12) {
                HStack(spacing: 12) {
                    words(context.state, isOld: context.isStale)
                    Spacer(minLength: 0)
                    buttons(context.state)
                }
                if !context.isStale { if !context.isStale { SongLine(song: context.state) } }
            }
            .padding(16)
            .activityBackgroundTint(.card)
            .activitySystemActionForegroundColor(.ink)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Image(systemName: "music.note.house").foregroundStyle(.ember).font(.title2).padding(.leading, 6) }
                DynamicIslandExpandedRegion(.center) { words(context.state, isOld: context.isStale) }
                DynamicIslandExpandedRegion(.trailing) { buttons(context.state) }
                DynamicIslandExpandedRegion(.bottom) { if !context.isStale { SongLine(song: context.state) } }
            } compactLeading: {
                Image(systemName: "music.note.house").foregroundStyle(.ember)
            } compactTrailing: {
                Image(systemName: context.state.playing ? "waveform" : "pause.fill")
            } minimal: {
                Image(systemName: "music.note.house").foregroundStyle(.ember)
            }
        }
    }

    /// After the end of a song nobody has said yet what came next, so it does not pretend to know.
    private func words(_ song: Face.Song, isOld: Bool) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(isOld ? "Music at home" : song.title).font(.headline).lineLimit(1)
            Text(isOld ? "Open Emberline to see what plays" : song.line).font(.subheadline).lineLimit(1).foregroundStyle(.secondary)
        }
    }

    private func buttons(_ song: Face.Song) -> some View {
        HStack(spacing: 14) {
            Button(intent: PlayPause()) { Label(song.playing ? "Pause" : "Play", systemImage: song.playing ? "pause.fill" : "play.fill") }
            Button(intent: NextSong()) { Label("Next", systemImage: "forward.end.fill") }.disabled(!song.canSkip)
        }
        .font(.title3)
        .labelStyle(.iconOnly)
        .buttonStyle(.plain)
    }
}

/// It moves by itself, so nobody has to send anything while a song plays.
private struct SongLine: View {
    var song: Face.Song

    var body: some View {
        if song.length > 0 {
            if song.playing && song.startedMs > 0 {
                let start = Date(timeIntervalSince1970: song.startedMs / 1000)
                ProgressView(timerInterval: start...start.addingTimeInterval(song.length), countsDown: false, label: {}, currentValueLabel: {})
                    .tint(.ember)
            } else {
                ProgressView(value: min(1, song.position / song.length)).tint(.ember)
            }
        }
    }
}
