import Foundation

/// How long this app has been running, for the checks that measure its start.
@MainActor
enum Measure {
    /// When our own first line ran. Before that, the system loads the app.
    static var ownStart = 0
    static var wanted: Bool { UserDefaults.standard.bool(forKey: "measure") }

    /// How long ago the change in this news happened, by the clock of the server.
    static func lateness(of news: Data) -> Int? {
        struct Change: Decodable { var changed_ms: Double? }
        struct News: Decodable { var items: [Change] }
        guard let at = (try? JSONDecoder().decode(News.self, from: news))?.items.compactMap(\.changed_ms).max() else { return nil }
        return Int(Date.now.timeIntervalSince1970 * 1000 - at)
    }

    static func sinceStart() -> Int {
        var info = kinfo_proc()
        var size = MemoryLayout<kinfo_proc>.stride
        var question = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
        guard sysctl(&question, 4, &info, &size, nil, 0) == 0 else { return -1 }
        let start = info.kp_proc.p_starttime
        return Int((Date.now.timeIntervalSince1970 - Double(start.tv_sec) - Double(start.tv_usec) / 1_000_000) * 1000)
    }
}
