import ActivityKit
import Foundation

/// Keeps the Live Activity in step with the music, whenever this app runs.
@MainActor
enum LockScreen {
    static var isWanted: Bool { UserDefaults.standard.object(forKey: "lockscreen") as? Bool ?? true }

    static func show(_ song: Face.Song?) async {
        let now = Activity<NowAttributes>.activities.first
        guard let song, !song.title.isEmpty, isWanted else {
            await now?.end(nil, dismissalPolicy: .immediate)
            return
        }
        // Nobody can tell it what comes after this song while the app sleeps. From then on it says so.
        let end = song.playing && song.length > 0 ? Date(timeIntervalSince1970: song.startedMs / 1000 + song.length + 1) : nil
        let content = ActivityContent(state: song, staleDate: end)
        if let now {
            if now.content.state != song { await now.update(content) }
        } else if song.playing, ActivityAuthorizationInfo().areActivitiesEnabled {
            _ = try? Activity.request(attributes: NowAttributes(), content: content)
        }
    }
}
